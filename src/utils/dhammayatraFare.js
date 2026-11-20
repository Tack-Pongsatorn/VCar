// ตัวคำนวณค่ารถงานธรรมยาตรา — pure functions ไม่แตะ Vue/store ทดสอบด้วย node ได้ตรง ๆ
// (import แบบ relative + นามสกุล .js เพื่อให้ node รันได้โดยไม่ต้องผ่าน Vite)
//
// ไป-กลับ : ผู้ใช้ติ๊กกิจกรรมจาก BOOKABLE_ACTIVITIES ได้วันเดียว
// พักค้าง  : ผู้ใช้เลือกรอบจาก OVERNIGHT_ROUNDS (+ มาถึง/อยู่ถึงวันไหน ถ้ารอบนั้นมีวันไม่บังคับ)
//           → ถือว่าร่วมทุกกิจกรรมจัดรถในวันที่พัก
//
// องค์ประกอบค่ารถ (เลขข้อตามเอกสาร):
//   1 ราคากลาง                 ต่อเที่ยว จุดออกรถ ↔ วัดพธก.
//   2 ค่าน้ำมันที่เพิ่มขึ้น          ต่อเที่ยว จากระยะทางมาวัดพธก.
//   3 ค่าวิ่งรถออกนอกพื้นที่        ต่อเที่ยว — ไป-กลับ (3.1): (ไปที่จัดงานไกลสุดของวัน − มาวัด) × 2
//                               พักค้าง (3.2): (ไปที่จัดงาน + ที่จัดงานมาวัด − มาวัด) ไม่คูณ 2 ใช้พื้นที่จัดงานของวันแรกในรอบ
//                               — ไม่คิดใน NO_OUT_OF_AREA_PROVINCES, กิจกรรมในวัด = 0
//   4 ค่าพักค้าง                 ต่อคืน (พักค้าง) จำนวนคืน = จำนวนวันในรอบที่พัก − 1 (วันติดกันตามปฏิทิน)
//   5 ค่าวิ่ง วัดพธก. → ที่จัดงาน    เหมาครั้งเดียวต่อรอบ (พักค้าง) ถ้ารอบนั้นมีกิจกรรมนอกวัด — ไม่ใช่ต่อวัน (2026-11-13)
//   6 ร่วม 2 กิจกรรมในวันเดียว      ต่อวันที่มีตั้งแต่ 2 กิจกรรม (ไป-กลับ: ที่ติ๊ก / พักค้าง: ในตาราง)
//
// ผู้ขอฟีเจอร์กำหนด 2026-11-13: "รถไป-กลับ ค่ารถประกอบด้วยข้อ 1, 2 และ 3 / รถพักค้าง ข้อ 1, 2, 3, 4, 5 และ 6"
// แล้วแก้ทีหลังวันเดียวกัน: "รถไปกลับ ถ้าไป 2 กิจกรรม จะได้ค่าร่วมงาน 2 กิจกรรมด้วย"
// ไป-กลับ : เลือกได้ ROUND_TRIP_MAX_DAYS (1) วัน = 1 เที่ยว → 1 + 2 + 3 (+ 6 ถ้าติ๊ก 2 กิจกรรมในวันนั้น)
// พักค้าง  : มาเที่ยวเดียวแล้วพักที่วัดพธก. → 1 + 2 + 3 + 4 × คืน + 5 + 6 × วันที่มี 2 กิจกรรม
//           ข้อ 3 คิดครั้งเดียวต่อเที่ยว (เหมือนข้อ 1, 2) จากพื้นที่จัดงานของวันแรกในรอบ (ผู้ขอกำหนด 2026-11-20)

import {
   FUEL_RATES,
   calculateExtraFuelCost,
   calculateFullFuelCost,
} from './fuel.js'
import {
   BOOKABLE_ACTIVITIES,
   FLAT_RATES,
   FUEL_BASE_PRICE,
   NO_OUT_OF_AREA_PROVINCES,
   NO_OUT_OF_AREA_VENUES,
   OUT_OF_AREA_FUEL_PRICE_MODE,
   OVERNIGHT_ROUNDS,
   ROUND_TRIP_MAX_DAYS,
   STANDARD_PRICE_COLUMN,
   STANDARD_PRICE_LIMIT,
   VEHICLE_CLASS,
   VENUES,
   VENUE_AT_WAT,
   VENUE_DISTANCE_FROM,
   VENUE_TO_WAT_KM,
} from '../config/dhammayatra.js'

export const MODE_ROUND_TRIP = 'roundtrip'
export const MODE_OVERNIGHT = 'overnight'

export const VENUE_KEYS = Object.keys(VENUES)

export function vehicleClassOf(vehicleType) {
   const cls = VEHICLE_CLASS[vehicleType]
   if (!cls) {
      throw new Error(`ประเภทรถไม่ถูกต้อง: ${vehicleType}`)
   }
   return cls
}

/**
 * รวมข้อมูล 2 ไฟล์เป็นรายการจุดออกรถ — 1 แถวต่อ 1 จุดออกรถในไฟล์ราคากลาง
 * ระยะทางมาวัด: ใช้ของไฟล์ราคากลางก่อน (ละเอียดถึงระดับจุด และเป็นฐานของราคากลาง) ไม่มีค่อยใช้ไฟล์ระยะทาง
 * ระยะทางไปพื้นที่จัดงาน: มีแค่ในไฟล์ระยะทาง (ระดับอำเภอ) — อำเภอที่ไม่มีในไฟล์นั้นจะเป็น null
 */
export function buildOrigins(priceRows, distanceRows) {
   const byAmphur = new Map(distanceRows.map(d => [`${d.province}|${d.amphur}`, d]))
   return priceRows.map(p => {
      const d = byAmphur.get(`${p.province}|${p.amphur}`)
      const origin = {
         province: p.province,
         amphur: p.amphur,
         point: p.point,
         prices: Object.fromEntries(Object.entries(STANDARD_PRICE_COLUMN).map(([type, col]) => [type, p[col] ?? null])),
         toWat: p.toWat ?? d?.toWat ?? null,
      }
      // สถานที่ใน VENUE_DISTANCE_FROM ยืมระยะทางของอีกแห่ง (เช่น วัดสองพี่น้อง ใช้ของโลตัสแลนด์)
      VENUE_KEYS.forEach(v => { origin[v] = d?.[VENUE_DISTANCE_FROM[v] ?? v] ?? null })
      return origin
   })
}

// ราคากลางของจุดออกรถตามประเภทรถ — null = ไม่มีข้อมูล
export function findStandardPrice(origin, vehicleType) {
   vehicleClassOf(vehicleType) // ตรวจว่าประเภทรถถูกต้อง
   const price = origin?.prices?.[vehicleType]
   return Number.isFinite(price) ? price : null
}

// 'unknown' = ไม่มีราคากลาง (ให้เลือกเองได้), 'choose' = ไม่เกินเกณฑ์, 'forced' = เกินเกณฑ์ บังคับพักค้าง
export function eligibilityOf(standardPrice, vehicleType) {
   if (standardPrice === null) return 'unknown'
   return standardPrice > STANDARD_PRICE_LIMIT[vehicleClassOf(vehicleType)] ? 'forced' : 'choose'
}

export function formatThaiDate(isoDate) {
   return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
      .format(new Date(`${isoDate}T00:00:00`))
}

// จัดกิจกรรมที่เลือกเป็นรายวัน [{ date, activities }] เรียงตามวันที่
// (ตัด id ที่ซ้ำ / ไม่มีในตาราง / เป็นกิจกรรมที่ไม่จัดรถ ทิ้ง)
export function groupByDay(activityIds) {
   const days = new Map()
   BOOKABLE_ACTIVITIES.filter(a => activityIds.includes(a.id)).forEach(a => {
      if (!days.has(a.date)) days.set(a.date, [])
      days.get(a.date).push(a)
   })
   return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, activities]) => ({ date, activities }))
}

// ---------- รอบพักค้าง ----------

export function findRound(roundId) {
   return OVERNIGHT_ROUNDS.find(r => r.id === roundId) || null
}

// ตัวเลือก "มาถึงวันไหน" = วันที่มาก่อนได้ + วันแรกที่บังคับ (เรียงตามวัน)
export function roundStartOptions(round) {
   return round ? [...round.optionalBefore, round.days[0]] : []
}

// ตัวเลือก "อยู่ถึงวันไหน" = วันสุดท้ายที่บังคับ + วันที่อยู่ต่อได้ (เรียงตามวัน)
export function roundEndOptions(round) {
   return round ? [round.days[round.days.length - 1], ...round.optionalAfter] : []
}

// วันที่พักทั้งหมด (ต่อเนื่องตามปฏิทิน) ตั้งแต่ startDay ถึง endDay
// ค่าว่าง/ไม่อยู่ในตัวเลือก = ใช้วันแรก/วันสุดท้ายที่บังคับ
export function roundStayDays(round, startDay = null, endDay = null) {
   if (!round) return []
   const all = [...round.optionalBefore, ...round.days, ...round.optionalAfter]
   const start = roundStartOptions(round).includes(startDay) ? startDay : round.days[0]
   const end = roundEndOptions(round).includes(endDay) ? endDay : round.days[round.days.length - 1]
   return all.slice(all.indexOf(start), all.indexOf(end) + 1)
}

// id กิจกรรมจัดรถทั้งหมดในวันที่พัก
export function roundActivityIds(round, startDay = null, endDay = null) {
   const stay = roundStayDays(round, startDay, endDay)
   return BOOKABLE_ACTIVITIES.filter(a => stay.includes(a.date)).map(a => a.id)
}

// คืนข้อความ error ภาษาไทย หรือ null ถ้าเลือกครบ
//   ไป-กลับ ใช้ activityIds · พักค้าง ใช้ roundId (+ roundStartDay / roundEndDay)
export function validateSelection({ mode, activityIds, roundId, roundStartDay = null, roundEndDay = null }) {
   if (!mode) return 'กรุณาเลือกแบบการร่วมงาน'
   if (mode === MODE_OVERNIGHT) {
      const round = findRound(roundId)
      if (!round) return 'กรุณาเลือกรอบพักค้าง'
      if (roundStartDay && !roundStartOptions(round).includes(roundStartDay)) return 'วันที่มาถึงไม่อยู่ในรอบนี้'
      if (roundEndDay && !roundEndOptions(round).includes(roundEndDay)) return 'วันที่อยู่ถึงไม่อยู่ในรอบนี้'
      return null
   }
   const known = (activityIds || []).filter(id => BOOKABLE_ACTIVITIES.some(a => a.id === id))
   if (known.length === 0) return 'กรุณาเลือกกิจกรรมอย่างน้อย 1 กิจกรรม'
   const dayCount = groupByDay(known).length
   if (dayCount > ROUND_TRIP_MAX_DAYS) {
      return `ไป-กลับเลือกได้ ${ROUND_TRIP_MAX_DAYS} วัน (ตอนนี้เลือกไว้ ${dayCount} วัน) — แตะกิจกรรมของวันที่ต้องการ`
   }
   return null
}

function fmt(n) {
   return Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })
}

const isAtWat = a => a.venue === VENUE_AT_WAT
// ข้อ 5: กิจกรรมที่ต้องวิ่งรถจากวัดออกไป — ไม่นับวัดพระธรรมกาย และสถานที่ใน NO_OUT_OF_AREA_VENUES (ถนนสีขาว)
const needsWatToVenue = a => !isAtWat(a) && !NO_OUT_OF_AREA_VENUES.includes(a.venue)

// ข้อ 3 ของ 1 เที่ยว: ค่าน้ำมันของระยะที่วิ่งเกินวัดพธก. ไปยังสถานที่ที่ไกลที่สุดในกิจกรรมที่ให้มา
// (ไป-กลับ = กิจกรรมของวันที่เลือก, พักค้าง = กิจกรรมทุกวันในรอบที่พัก)
function outOfAreaLine(when, activities, origin, vehicleType, fuelPrice) {
   const venueNames = [...new Set(activities.map(a => VENUES[a.venue]))].join(' + ')
   const label = `ค่าวิ่งรถออกนอกพื้นที่ — ${when} (${venueNames})`
   // สถานที่ที่ไม่คิดข้อ 3: วัดพระธรรมกาย + NO_OUT_OF_AREA_VENUES (ถนนสีขาว)
   const exempt = [...new Set(activities.filter(a => !isAtWat(a) && NO_OUT_OF_AREA_VENUES.includes(a.venue)).map(a => a.venue))]
   const outside = [...new Set(activities.filter(a => !isAtWat(a) && !exempt.includes(a.venue)).map(a => a.venue))]
   if (outside.length === 0) {
      const formula = exempt.length === 0
         ? 'ไม่มีค่าวิ่งรถออกนอกพื้นที่ เนื่องจากจัดที่วัดพระธรรมกาย'
         : `ไม่มีค่าวิ่งรถออกนอกพื้นที่ สำหรับกิจกรรมที่${[
            ...(activities.some(isAtWat) ? [VENUES[VENUE_AT_WAT]] : []),
            ...exempt.map(v => VENUES[v]),
         ].join(' และ')}`
      return { no: 3, label, amount: 0, formula }
   }
   const venueKms = outside.map(v => origin[v])
   if (origin.toWat === null || venueKms.some(km => km === null || km === undefined)) {
      const missing = outside.filter(v => origin[v] === null || origin[v] === undefined).map(v => VENUES[v])
      return {
         no: 3,
         label,
         amount: null,
         formula: origin.toWat === null
            ? 'ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้'
            : `ไม่มีข้อมูลระยะทางไป${missing.join(', ')}จากจุดออกรถนี้`,
      }
   }
   if (fuelPrice === null) {
      return { no: 3, label, amount: null, formula: 'ยังไม่ได้ราคาน้ำมัน' }
   }
   const venueKm = Math.max(...venueKms)
   const extraKm = venueKm - origin.toWat
   // มีหลายสถานที่ → บอกว่าใช้ที่ไหน (ที่ไกลที่สุด) · ถ้ายืมระยะทางของที่อื่น บอกไว้ด้วยให้ตรวจได้
   const farVenue = outside[venueKms.indexOf(venueKm)]
   const borrowed = VENUE_DISTANCE_FROM[farVenue] ? ` (ใช้ระยะทางของ${VENUES[VENUE_DISTANCE_FROM[farVenue]]})` : ''
   const farthest = outside.length > 1 ? `ไกลสุดคือ ${VENUES[farVenue]}${borrowed} · `
      : borrowed ? `${VENUES[farVenue]}${borrowed} · ` : ''
   if (extraKm <= 0) {
      // ข้อความตามที่ผู้ขอฟีเจอร์กำหนด (2026-11-13) + ตัวเลขระยะทางในวงเล็บ
      return {
         no: 3,
         label,
         amount: 0,
         formula: `${farthest}ไม่มีค่าวิ่งรถออกนอกพื้นที่ เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงาน (${fmt(venueKm)} กม.)`
            + ` ไม่มากกว่าระยะทางจากจุดออกรถไปวัดพระธรรมกาย (${fmt(origin.toWat)} กม.)`,
      }
   }
   const kmL = FUEL_RATES[vehicleType]
   const full = OUT_OF_AREA_FUEL_PRICE_MODE === 'full'
   const amount = full
      ? calculateFullFuelCost(vehicleType, extraKm, fuelPrice)
      : calculateExtraFuelCost(vehicleType, extraKm, fuelPrice, FUEL_BASE_PRICE)
   const priceText = full ? `${fmt(fuelPrice)}` : `(${fmt(fuelPrice)} − ${FUEL_BASE_PRICE})`
   return {
      no: 3,
      label,
      amount,
      formula: `${farthest}(${fmt(venueKm)} − ${fmt(origin.toWat)}) กม. × 2 ÷ ${kmL} กม./ลิตร × ${priceText} บาท`,
   }
}

// ระยะจากพื้นที่จัดงานมาวัดพธก. (สถานที่ที่ยืมระยะของที่อื่น เช่น วัดสองพี่น้อง ใช้ของโลตัสแลนด์ด้วย)
function venueToWatKm(venue) {
   const km = VENUE_TO_WAT_KM[VENUE_DISTANCE_FROM[venue] ?? venue]
   return Number.isFinite(km) ? km : null
}

// ค่าน้ำมันของระยะทางเที่ยวเดียว (ไม่คูณ 2) ตาม OUT_OF_AREA_FUEL_PRICE_MODE
function oneWayFuelCost(vehicleType, km, fuelPrice) {
   const perLiter = OUT_OF_AREA_FUEL_PRICE_MODE === 'full' ? fuelPrice : fuelPrice - FUEL_BASE_PRICE
   if (perLiter <= 0) return 0
   return Math.ceil(km / FUEL_RATES[vehicleType] * perLiter)
}

// ข้อ 3 ของพักค้าง (เอกสารข้อ 3.2, ผู้ขอฟีเจอร์ส่งมา 2026-11-20):
//   (จุดออกรถ → พื้นที่จัดงาน + พื้นที่จัดงาน → วัดพธก. − จุดออกรถ → วัดพธก.) ÷ กม./ลิตร × ราคาน้ำมัน (ไม่คูณ 2)
//   = ระยะที่อ้อมไปพื้นที่จัดงานก่อนเข้าวัด (มาเที่ยวเดียวแล้วพักที่วัด ขากลับออกจากวัดตรงอยู่ในราคากลางแล้ว)
//   activities = กิจกรรมของวันแรกในรอบเท่านั้น (ผู้ขอกำหนด 2026-11-20 "คิดข้อ 3 ครั้งเดียวจากพื้นที่จัดงานในวันแรก")
//   ถ้าวันแรกมีหลายพื้นที่จัดงาน ใช้แห่งที่อ้อมมากที่สุด (ตอนนี้ไม่มีรอบไหนที่วันแรกมี 2 กิจกรรม)
function overnightOutOfAreaLine(when, activities, origin, vehicleType, fuelPrice) {
   const venueNames = [...new Set(activities.map(a => VENUES[a.venue]))].join(' + ')
   const label = `ค่าวิ่งรถออกนอกพื้นที่ — ${when} (${venueNames})`
   const exempt = [...new Set(activities.filter(a => !isAtWat(a) && NO_OUT_OF_AREA_VENUES.includes(a.venue)).map(a => a.venue))]
   const outside = [...new Set(activities.filter(a => !isAtWat(a) && !exempt.includes(a.venue)).map(a => a.venue))]
   if (outside.length === 0) {
      const formula = exempt.length === 0
         ? 'ไม่มีค่าวิ่งรถออกนอกพื้นที่ เนื่องจากจัดที่วัดพระธรรมกาย'
         : `ไม่มีค่าวิ่งรถออกนอกพื้นที่ สำหรับกิจกรรมที่${[
            ...(activities.some(isAtWat) ? [VENUES[VENUE_AT_WAT]] : []),
            ...exempt.map(v => VENUES[v]),
         ].join(' และ')}`
      return { no: 3, label, amount: 0, formula }
   }
   if (origin.toWat === null) {
      return { no: 3, label, amount: null, formula: 'ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้' }
   }
   const missingVenue = outside.filter(v => origin[v] === null || origin[v] === undefined).map(v => VENUES[v])
   if (missingVenue.length) {
      return { no: 3, label, amount: null, formula: `ไม่มีข้อมูลระยะทางไป${missingVenue.join(', ')}จากจุดออกรถนี้` }
   }
   const missingBack = outside.filter(v => venueToWatKm(v) === null).map(v => VENUES[v])
   if (missingBack.length) {
      return { no: 3, label, amount: null, formula: `ไม่มีข้อมูลระยะทางจาก${missingBack.join(', ')}มาวัดพธก.` }
   }
   if (fuelPrice === null) {
      return { no: 3, label, amount: null, formula: 'ยังไม่ได้ราคาน้ำมัน' }
   }
   const options = outside.map(v => ({ v, there: origin[v], back: venueToWatKm(v), detour: origin[v] + venueToWatKm(v) - origin.toWat }))
   const best = options.reduce((a, b) => (b.detour > a.detour ? b : a))
   const borrowed = VENUE_DISTANCE_FROM[best.v] ? ` (ใช้ระยะทางของ${VENUES[VENUE_DISTANCE_FROM[best.v]]})` : ''
   const which = outside.length > 1 ? `คิดจาก ${VENUES[best.v]}${borrowed} ซึ่งอ้อมมากที่สุดในวันนั้น · `
      : borrowed ? `${VENUES[best.v]}${borrowed} · ` : ''
   const parts = `(${fmt(best.there)} + ${fmt(best.back)} − ${fmt(origin.toWat)}) กม.`
   if (best.detour <= 0) {
      return {
         no: 3,
         label,
         amount: 0,
         formula: `${which}ไม่มีค่าวิ่งรถออกนอกพื้นที่ เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงานแล้วมาวัด ${parts}`
            + ' ไม่มากกว่าระยะทางจากจุดออกรถมาวัดพระธรรมกาย',
      }
   }
   const priceText = OUT_OF_AREA_FUEL_PRICE_MODE === 'full' ? `${fmt(fuelPrice)}` : `(${fmt(fuelPrice)} − ${FUEL_BASE_PRICE})`
   return {
      no: 3,
      label,
      amount: oneWayFuelCost(vehicleType, best.detour, fuelPrice),
      formula: `${which}${parts} ÷ ${FUEL_RATES[vehicleType]} กม./ลิตร × ${priceText} บาท`,
   }
}

/**
 * @param origin      จุดออกรถ 1 รายการจาก buildOrigins()
 * @param vehicleType key ใน FUEL_RATES
 * @param fuelPrice   ราคาน้ำมันต่อลิตร หรือ null ถ้ายังดึงไม่ได้
 * @param mode        MODE_ROUND_TRIP | MODE_OVERNIGHT
 * @param activityIds ไป-กลับ: id ของกิจกรรมที่ติ๊ก
 * @param roundId     พักค้าง: id ใน OVERNIGHT_ROUNDS
 * @param roundStartDay พักค้าง: มาถึงวันไหน (null = วันแรกที่บังคับ)
 * @param roundEndDay   พักค้าง: อยู่ถึงวันไหน (null = วันสุดท้ายที่บังคับ)
 */
export function calculateFare({
   origin, vehicleType, fuelPrice, mode, activityIds = [], roundId = null, roundStartDay = null, roundEndDay = null,
}) {
   const cls = vehicleClassOf(vehicleType)
   const round = mode === MODE_OVERNIGHT ? findRound(roundId) : null
   const stayDays = round ? roundStayDays(round, roundStartDay, roundEndDay) : []
   const days = groupByDay(round ? roundActivityIds(round, roundStartDay, roundEndDay) : activityIds)
   const trips = mode === MODE_ROUND_TRIP ? days.length : 1
   const standardPrice = findStandardPrice(origin, vehicleType)
   const lines = []
   const perTrip = trips > 1 ? ` × ${trips} เที่ยว` : ''

   // ข้อ 1 ราคากลาง
   lines.push({
      no: 1,
      label: 'ราคากลาง',
      amount: standardPrice === null ? null : standardPrice * trips,
      formula: standardPrice === null ? 'ยังไม่มีข้อมูลราคากลางของจุดออกรถนี้' : `${fmt(standardPrice)} บาท${perTrip}`,
   })

   // ข้อ 2 ค่าน้ำมันที่เพิ่มขึ้น
   if (origin.toWat === null) {
      lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: null, formula: 'ไม่มีข้อมูลระยะทางมาวัดพธก.' })
   } else if (fuelPrice === null) {
      lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: null, formula: 'ยังไม่ได้ราคาน้ำมัน' })
   } else {
      const oneTrip = calculateExtraFuelCost(vehicleType, origin.toWat, fuelPrice, FUEL_BASE_PRICE)
      lines.push({
         no: 2,
         label: 'ค่าน้ำมันที่เพิ่มขึ้น',
         amount: oneTrip * trips,
         formula: fuelPrice <= FUEL_BASE_PRICE
            ? `ราคาน้ำมัน ${fmt(fuelPrice)} ไม่เกินราคาฐาน ${FUEL_BASE_PRICE} บาท`
            : `${fmt(origin.toWat)} กม. × 2 ÷ ${FUEL_RATES[vehicleType]} กม./ลิตร × (${fmt(fuelPrice)} − ${FUEL_BASE_PRICE}) บาท`
               + (trips > 1 ? ` = ${fmt(oneTrip)}${perTrip}` : ''),
      })
   }

   // ข้อ 3 ค่าวิ่งรถออกนอกพื้นที่ — ทั้งไป-กลับและพักค้าง
   if (NO_OUT_OF_AREA_PROVINCES.includes(origin.province)) {
      // กทม./ปริมณฑล ไม่คิดข้อ 3 — แสดงบรรทัดเดียวพร้อมเหตุผล ให้ผู้ใช้รู้ว่าไม่ได้ตกหล่น
      lines.push({
         no: 3,
         label: 'ค่าวิ่งรถออกนอกพื้นที่',
         amount: 0,
         formula: `ไม่คิดสำหรับจุดออกรถใน ${NO_OUT_OF_AREA_PROVINCES.join(' ')}`,
      })
   } else if (mode === MODE_ROUND_TRIP) {
      // 1 บรรทัดต่อวัน (ไป-กลับเลือกได้วันเดียว จึงมีบรรทัดเดียว)
      days.forEach(day => lines.push(outOfAreaLine(formatThaiDate(day.date), day.activities, origin, vehicleType, fuelPrice)))
   } else if (days.length) {
      // พักค้าง: มาเที่ยวเดียว → คิดครั้งเดียว ตามสูตรข้อ 3.2 จากพื้นที่จัดงานของวันแรกในรอบ (ผู้ขอกำหนด 2026-11-20)
      // = รถแวะพื้นที่จัดงานวันแรกก่อนเข้าพักที่วัด วันต่อ ๆ ไปออกจากวัด (ข้อ 5) · days เรียงตามวันและมีแต่วันที่มีกิจกรรม
      // จึงไม่นับวันเดินทางมาถึงที่ไม่มีกิจกรรม (รอบ 2–3 มาตั้งแต่ 1 ม.ค. → วันแรกคือ 2 ม.ค.)
      const firstDay = days[0]
      lines.push(overnightOutOfAreaLine(`วันแรกของรอบ ${formatThaiDate(firstDay.date)}`, firstDay.activities, origin, vehicleType, fuelPrice))
   }

   let nights = 0
   if (mode === MODE_OVERNIGHT) {
      // ข้อ 4 ค่าพักค้าง: จำนวนคืน = จำนวนวันในรอบที่พัก − 1 (ผู้ขอยืนยัน "วัน − 1" 2026-11-12; วันในรอบติดกันตามปฏิทิน
      // จึงเท่ากับคืนจริง — นับรวมวันที่ไม่มีกิจกรรม เช่น 1 ม.ค. วันเดินทางมาถึง และ 23 ม.ค. วันว่าง)
      nights = Math.max(stayDays.length - 1, 0)
      if (nights > 0) {
         lines.push({
            no: 4,
            label: 'ค่าพักค้าง',
            amount: FLAT_RATES.overnight[cls] * nights,
            formula: `${fmt(FLAT_RATES.overnight[cls])} บาท × ${nights} คืน`,
         })
      }
      // ข้อ 5 ค่าวิ่งจากวัดพธก. ไปที่จัดงาน — เหมาครั้งเดียวต่อรอบ ถ้ารอบนั้นมีกิจกรรมนอกวัด
      // (ถนนสีขาวไม่นับ → รอบ 30–31 ไม่ได้ข้อ 5 ผู้ขอฟีเจอร์ยืนยัน 2026-11-13)
      // (ผู้ขอฟีเจอร์แจ้ง 2026-11-13: "500 บาท ไม่ใช่ 500 บาท × 2 วัน")
      if (days.some(d => d.activities.some(needsWatToVenue))) {
         lines.push({
            no: 5,
            label: 'ค่าวิ่งรถ วัดพธก. → ที่จัดงาน',
            amount: FLAT_RATES.watToVenue[cls],
            formula: `${fmt(FLAT_RATES.watToVenue[cls])} บาท`,
         })
      }
   }

   // ข้อ 6 วันที่มีตั้งแต่ 2 กิจกรรม — ไป-กลับ: กิจกรรมที่ติ๊กในวันนั้น
   // (ผู้ขอฟีเจอร์แจ้ง 2026-11-13 "รถไปกลับ ถ้าไป 2 กิจกรรม จะได้ค่าร่วมงาน 2 กิจกรรมด้วย")
   // · พักค้าง: กิจกรรมจัดรถทั้งหมดในตารางของวันที่พัก (ถือว่าร่วมทุกกิจกรรม)
   const multiDays = days.filter(d => d.activities.length >= 2)
   if (multiDays.length) {
      lines.push({
         no: 6,
         label: 'ค่าร่วมงาน 2 กิจกรรมในวันเดียวกัน',
         amount: FLAT_RATES.twoActivitiesSameDay[cls] * multiDays.length,
         // วันเดียวเขียนแค่ "500 บาท (6 ม.ค. 70)" ไม่มี "× 1 วัน" (ผู้ขอฟีเจอร์แจ้ง 2026-11-13)
         formula: `${fmt(FLAT_RATES.twoActivitiesSameDay[cls])} บาท`
            + (multiDays.length > 1 ? ` × ${multiDays.length} วัน` : '')
            + ` (${multiDays.map(d => formatThaiDate(d.date)).join(', ')})`,
      })
   }

   const missing = lines.filter(l => l.amount === null)
   return {
      lines,
      total: lines.reduce((sum, l) => sum + (l.amount ?? 0), 0),
      complete: missing.length === 0,
      missing,
      standardPrice,
      eligibility: eligibilityOf(standardPrice, vehicleType),
      trips,
      nights,
      days,
      stayDays,
      activityCount: days.reduce((n, d) => n + d.activities.length, 0),
   }
}
