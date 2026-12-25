// ตัวคำนวณค่ารถงานธรรมยาตรา — pure functions ไม่แตะ Vue/store ทดสอบด้วย node ได้ตรง ๆ
// (import แบบ relative + นามสกุล .js เพื่อให้ node รันได้โดยไม่ต้องผ่าน Vite)
//
// ไป-กลับ : ผู้ใช้ติ๊กกิจกรรมจาก BOOKABLE_ACTIVITIES ได้วันเดียว
// พักค้าง  : ผู้ใช้เลือกรอบจาก OVERNIGHT_ROUNDS (+ มาถึง/อยู่ถึงวันไหน ถ้ารอบนั้นมีวันไม่บังคับ)
//           → ถือว่าร่วมทุกกิจกรรมจัดรถในวันที่พัก
//
// องค์ประกอบค่ารถ (เลขข้อตามเอกสาร):
//   1 ราคากลาง                 ต่อเที่ยว จุดออกรถ ↔ วัดพธก.
//   2 ค่าน้ำมันที่เพิ่มขึ้น          ต่อเที่ยว จากระยะทางมาวัดพธก. (ไป-กลับและพักค้าง)
//                               ไป-กลับ: FUEL_DIFF_PROVINCES = ส่วนต่างค่าน้ำมัน (ติดลบ = 0)
//   3 ค่าวิ่งไกลขึ้น        พักค้าง สูตร 3.2: (ไปที่จัดงาน + ที่จัดงานมาวัด − มาวัด) ไม่คูณ 2 ใช้พื้นที่จัดงานของวันแรกในรอบ
//                               ไป-กลับ สูตร 3.1: (ไปที่จัดงาน − มาวัด) × 2 ใช้พื้นที่จัดงานที่ไกลที่สุดของวัน
//                               — ไม่คิดใน NO_OUT_OF_AREA_PROVINCES, กิจกรรมในวัด/ถนนสีขาว = 0
//   (2026-11-26 ถึง 11-28 ไป-กลับรวมข้อ 2 + 3 เป็น "ส่วนต่างค่าน้ำมัน" — ผู้ขอให้แยกกลับ)
//   4 ค่าพักค้าง                 ต่อคืน (พักค้าง) จำนวนคืน = จำนวนวันในรอบที่พัก − 1 (วันติดกันตามปฏิทิน)
//   5 ค่าวิ่ง วัดพธก. → ที่จัดงาน    เหมาครั้งเดียวต่อรอบ (พักค้าง) ถ้ารอบนั้นมีกิจกรรมนอกวัด — ไม่ใช่ต่อวัน (2026-11-13)
//   6 ร่วม 2 กิจกรรมในวันเดียว (17 ม.ค. อัตราต่ำกว่าวันอื่น)      ต่อวันที่มีตั้งแต่ 2 กิจกรรม (ไป-กลับ: ที่ติ๊ก / พักค้าง: ในตาราง)
//
// ผู้ขอฟีเจอร์กำหนด 2026-11-13: "รถไป-กลับ ค่ารถประกอบด้วยข้อ 1, 2 และ 3 / รถพักค้าง ข้อ 1, 2, 3, 4, 5 และ 6"
// แล้วแก้ทีหลังวันเดียวกัน: "รถไปกลับ ถ้าไป 2 กิจกรรม จะได้ค่าร่วมงาน 2 กิจกรรมด้วย"
// ไป-กลับ : เลือกได้ ROUND_TRIP_MAX_DAYS (1) วัน = 1 เที่ยว → 1 + 2 + 3 (+ 6 ถ้าติ๊ก 2 กิจกรรมในวันนั้น)
// พักค้าง  : มาเที่ยวเดียวแล้วพักที่วัดพธก. → 1 + 2 + 3 + 4 × คืน + 5 + 6 × วันที่มี 2 กิจกรรม
//           ข้อ 3 คิดครั้งเดียวต่อเที่ยว (เหมือนข้อ 1, 2) จากพื้นที่จัดงานของวันแรกในรอบ (ผู้ขอกำหนด 2026-11-20)

import {
   DHAMMAYATRA_FUEL_RATES as FUEL_RATES, // อัตราสิ้นเปลืองของหน้าธรรมยาตรา (ตอนนี้เท่ากับ fuel.js)
   BOOKABLE_ACTIVITIES,
   BOON_RATE_CAP,
   BOON_RATE_DAYS,
   BOON_RATE_OVERNIGHT_OVER,
   BOON_RATE_OVERNIGHT_STAY,
   BOON_RATE_VAN_DIVISOR,
   BOON_RATE_VAN_FROM,
   FLAT_RATES,
   TWO_ACTIVITIES_RATE_BY_DAY,
   FUEL_BASE_PRICE,
   FUEL_DIFF_PROVINCES,
   NO_OUT_OF_AREA_BY_VENUE,
   NO_OUT_OF_AREA_PROVINCES,
   NO_OUT_OF_AREA_VENUES,
   OUT_OF_AREA_FUEL_PRICE_MODE,
   OVERNIGHT_ROUNDS,
   ROUND_TRIP_FUEL_PRICE,
   SAME_PROVINCE_STANDARD_PRICE,
   VENUE_PROVINCE,
   ROUND_TRIP_MAX_DAYS,
   STANDARD_PRICE_COLUMN,
   OVERNIGHT_ONLY_PROVINCES,
   BOTH_MODES_AMPHURS,
   ROUND_TRIP_OPEN_DAYS,
   VEHICLE_CLASS,
   ROUND_TRIP_STANDARD_PRICE_CAP,
   ROUND_TRIP_BASE_KM_CAP,
   ROUND_TRIP_NO_CAP_DAYS,
   VENUES,
   VENUE_AT_WAT,
   VENUE_DISTANCE_FROM,
   VENUE_TO_WAT_KM,
   EXTRA_DAY_ACTIVITIES,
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

// อัตรางานบุญ (ใช้แทนราคากลางเฉพาะ BOON_RATE_DAYS — ผู้ขอ 2026-12-20) → { price, formula } หรือ null ถ้าไม่มีราคากลาง
//   รถตู้ = ราคากลางรถบัสแอร์ 2 ชั้น ÷ 5 (ปัดเป็นบาท) ไม่เกิน 4,000 · รถบัส = ราคากลางประเภทนั้น ไม่เกิน 14,000
export function boonRatePrice(origin, vehicleType) {
   const cls = vehicleClassOf(vehicleType)
   const cap = BOON_RATE_CAP[cls]
   if (cls === 'van') {
      const base = findStandardPrice(origin, BOON_RATE_VAN_FROM)
      if (base === null) return null
      const raw = Math.round(base / BOON_RATE_VAN_DIVISOR)
      const price = Math.min(raw, cap)
      return {
         price,
         formula: `อัตรางานบุญ = ราคากลางรถบัสแอร์ 2 ชั้น ${fmt(base)} ÷ ${BOON_RATE_VAN_DIVISOR} = ${fmt(raw)} บาท`
            + (raw > cap ? ` เกิน ${fmt(cap)} บาท ปรับเป็น ${fmt(cap)} บาท` : ''),
      }
   }
   const base = findStandardPrice(origin, vehicleType)
   if (base === null) return null
   const price = Math.min(base, cap)
   return {
      price,
      formula: `อัตรางานบุญ = ราคากลาง ${fmt(base)} บาท` + (base > cap ? ` เกิน ${fmt(cap)} บาท ปรับเป็น ${fmt(cap)} บาท` : ''),
   }
}

// แบบการร่วมงานที่จุดออกรถนี้เลือกได้ — ตามจังหวัด (ผู้ขอฟีเจอร์ส่งมา 2026-11-26 แทนเกณฑ์ราคากลางเดิม)
// 'roundTripOnly' = ไป-กลับเท่านั้น (ไม่มีจังหวัดไหนได้ค่านี้แล้วตั้งแต่ 2026-12-20)
// 'limited'       = พักค้าง หรือไป-กลับเฉพาะ ROUND_TRIP_OPEN_DAYS (2, 24 ม.ค.) — จังหวัดพักค้างเท่านั้น (แก้ 2026-11-27)
// 'choose'        = เลือกได้ทั้งสองแบบ ไป-กลับได้ทุกวัน (รวมอำเภอใน BOTH_MODES_AMPHURS)
export function eligibilityOf(origin) {
   if (BOTH_MODES_AMPHURS[origin?.province]?.includes(origin?.amphur)) return 'choose'
   // 16 จังหวัดไป-กลับเท่านั้น (ROUND_TRIP_ONLY_PROVINCES) เลือกพักค้างได้ด้วยแล้ว (ผู้ขอ 2026-12-20 "ให้ทุกจังหวัดเลือกร่วมกิจกรรมแบบพักค้างได้") → 'choose'
   if (OVERNIGHT_ONLY_PROVINCES.includes(origin?.province)) return 'limited'
   return 'choose'
}

// วันที่มาแบบไป-กลับได้ของจุดออกรถนี้ — null = ทุกวันที่มีกิจกรรม
export function roundTripDaysFor(origin) {
   return eligibilityOf(origin) === 'limited' ? ROUND_TRIP_OPEN_DAYS : null
}

// วันที่ไม่มีกิจกรรมจัดรถ (วันพัก / วันเดินทางมาถึง)
export function isRestDay(iso) {
   return !BOOKABLE_ACTIVITIES.some(a => a.date === iso)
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

// ตัวเลือก "อยู่ถึงวันไหน" = วันสุดท้ายที่บังคับ + วันที่อยู่ต่อได้ที่มีกิจกรรม (เรียงตามวัน)
// วันที่ไม่มีกิจกรรม (เช่น 23 ม.ค.) เป็นแค่วันพัก เลือกเป็นวันกลับไม่ได้ (ผู้ขอกำหนด 2026-11-27: รอบ 21 กลับ 22 หรือ 24)
export function roundEndOptions(round) {
   return round ? [round.days[round.days.length - 1], ...round.optionalAfter.filter(d => !isRestDay(d))] : []
}

// ตัวเลือกช่วงวันที่มาได้ของรอบที่กำหนด stays ไว้ (รอบ 2–3, 22–24) → ถาม "มาร่วมกิจกรรมอะไร" แทนวันมาถึง/วันกลับ
export function roundStayOptions(round) {
   return round ? round.stays : []
}

function isStayOption(round, startDay, endDay) {
   return round.stays.some(s => s.start === startDay && s.end === endDay)
}

// วันที่ต่อเนื่องตามปฏิทินตั้งแต่ start ถึง end (YYYY-MM-DD)
function datesBetween(start, end) {
   const out = []
   for (let d = new Date(`${start}T00:00:00Z`); d <= new Date(`${end}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
      out.push(d.toISOString().slice(0, 10))
   }
   return out
}

// รอบที่มี stays: ผู้ใช้ติ๊กกิจกรรมที่มาร่วม (เลือกได้หลายอัน — ผู้ขอ 2026-11-27 "มาร่วมกิจกรรมอะไรของแต่ละวัน ก็เลือกได้หลายอัน")
// แล้วระบบหาช่วงวันพักจาก stays: ต้องครอบวันแรก–วันสุดท้ายที่ติ๊ก · เลือกช่วงที่มาถึงวันเดียวกับกิจกรรมแรกก่อน แล้วสั้นที่สุด
//   รอบ 2–3:   {2,3}→2–3 · {1,2,3}→1–3 (2 และ 3 บังคับ — ผู้ขอ 2026-12-17)
//   รอบ 21–24: {21,22}→21–22 · {21,22,24}→21–24 (21 และ 22 บังคับ — ผู้ขอ 2026-12-16)
export function roundStayForDates(round, dates) {
   if (!round || !round.stays.length || !dates || !dates.length) return null
   const sorted = [...dates].sort()
   const lo = sorted[0]
   const hi = sorted[sorted.length - 1]
   const len = st => datesBetween(st.start, st.end).length
   const cover = round.stays.filter(st => st.start <= lo && st.end >= hi)
   cover.sort((a, b) => Number(b.start === lo) - Number(a.start === lo) || len(a) - len(b))
   return cover[0] || null
}

// กิจกรรมให้ติ๊กของรอบที่มี stays: กิจกรรมจัดรถ + EXTRA_DAY_ACTIVITIES (id = "extra-YYYY-MM-DD") ในช่วงวันของ stays
export function roundChoiceActivities(round) {
   if (!round || !round.stays.length) return []
   const from = round.stays.reduce((m, st) => (st.start < m ? st.start : m), round.stays[0].start)
   const to = round.stays.reduce((m, st) => (st.end > m ? st.end : m), round.stays[0].end)
   const range = datesBetween(from, to)
   const extras = Object.entries(EXTRA_DAY_ACTIVITIES)
      .filter(([date]) => range.includes(date))
      .map(([date, x]) => ({ id: `extra-${date}`, date, name: x.name, venue: x.venue, extra: true }))
   return [...extras, ...BOOKABLE_ACTIVITIES.filter(a => range.includes(a.date))]
      .sort((a, b) => a.date.localeCompare(b.date))
}

// ชุดวันที่ติ๊กได้ของรอบ (round.choiceSets) — ไม่กำหนด = ทุกชุดที่หาช่วงพักได้
export function isValidChoiceSet(round, dates) {
   if (!round) return false
   const key = [...new Set(dates)].sort().join(',')
   if (!round.choiceSets.length) return !!roundStayForDates(round, dates)
   return round.choiceSets.some(set => [...set].sort().join(',') === key)
}

// ชุดที่ติ๊กแล้วเป็นแบบไป-กลับ (round.roundTripSets เช่น รอบ 21–24 ติ๊ก 24 อย่างเดียว) — หน้าจอบอกให้เลือกไป-กลับ ไม่คำนวณ
export function isRoundTripChoiceSet(round, dates) {
   if (!round || !dates.length) return false
   const key = [...new Set(dates)].sort().join(',')
   return round.roundTripSets.some(set => [...set].sort().join(',') === key)
}

// ติ๊ก/เอาติ๊กออกหนึ่งวัน แล้วคืนชุดวันที่ใช้ได้ (หรือชุดไป-กลับใน roundTripSets ซึ่งหน้าจอจะบอกให้เลือกไป-กลับ)
//   ติ๊ก: เพิ่มวันนั้น + autoTick ถ้ายังไม่ใช่ชุดที่ใช้ได้ ใช้ชุดเล็กสุดที่ครอบ
//   เอาออก: ถ้าที่เหลือไม่ใช่ชุดที่ใช้ได้ ใช้ชุดใหญ่สุดที่อยู่ในที่เหลือ ไม่มีเลย = ล้างทั้งหมด
export function toggleChoiceDate(round, currentDates, date, checked) {
   const cur = new Set(currentDates)
   const sets = [...round.choiceSets, ...round.roundTripSets]
   const ok = ds => isValidChoiceSet(round, ds) || isRoundTripChoiceSet(round, ds)
   if (checked) {
      cur.add(date)
      ;(round.autoTick[date] || []).forEach(d => cur.add(d))
      if (!round.choiceSets.length || ok([...cur])) return [...cur].sort()
      const cover = sets.filter(set => [...cur].every(d => set.includes(d))).sort((a, b) => a.length - b.length)
      return cover.length ? [...cover[0]].sort() : [...cur].sort()
   }
   cur.delete(date)
   if (!round.choiceSets.length || !cur.size || ok([...cur])) return [...cur].sort()
   const inside = sets.filter(set => set.every(d => cur.has(d))).sort((a, b) => b.length - a.length)
   return inside.length ? [...inside[0]].sort() : []
}

// วันที่ของกิจกรรมที่ติ๊ก (รวม extra)
export function choiceDates(round, activityIds) {
   const byId = new Map(roundChoiceActivities(round).map(a => [a.id, a.date]))
   return [...new Set((activityIds || []).map(id => byId.get(id)).filter(Boolean))]
}

// วันที่พักทั้งหมด (ต่อเนื่องตามปฏิทิน) ตั้งแต่ startDay ถึง endDay
// ค่าว่าง/ไม่อยู่ในตัวเลือก = ใช้วันแรก/วันสุดท้ายที่บังคับ (รอบที่มี stays: ทั้งคู่ต้องตรงกับตัวเลือกหนึ่ง)
export function roundStayDays(round, startDay = null, endDay = null) {
   if (!round) return []
   let start = round.days[0]
   let end = round.days[round.days.length - 1]
   if (round.stays.length) {
      if (isStayOption(round, startDay, endDay)) [start, end] = [startDay, endDay]
   } else {
      if (roundStartOptions(round).includes(startDay)) start = startDay
      if (roundEndOptions(round).includes(endDay)) end = endDay
   }
   return datesBetween(start, end)
}

// id กิจกรรมจัดรถทั้งหมดในวันที่พัก
export function roundActivityIds(round, startDay = null, endDay = null) {
   const stay = roundStayDays(round, startDay, endDay)
   return BOOKABLE_ACTIVITIES.filter(a => stay.includes(a.date)).map(a => a.id)
}

// คืนข้อความ error ภาษาไทย หรือ null ถ้าเลือกครบ
//   ไป-กลับ ใช้ activityIds · พักค้าง ใช้ roundId (+ roundStartDay / roundEndDay)
//   allowedDays = วันที่ไป-กลับได้ (จาก roundTripDaysFor) — null = ทุกวัน
export function validateSelection({ mode, activityIds, roundId, roundStartDay = null, roundEndDay = null, allowedDays = null }) {
   if (!mode) return 'กรุณาเลือกแบบการร่วมงาน'
   if (mode === MODE_OVERNIGHT) {
      const round = findRound(roundId)
      if (!round) return 'กรุณาเลือกรอบพักค้าง'
      if (round.stays.length) {
         if ((roundStartDay || roundEndDay) && !isStayOption(round, roundStartDay, roundEndDay)) return 'ช่วงวันที่ไม่อยู่ในรอบนี้'
         if (activityIds && activityIds.length && !isValidChoiceSet(round, choiceDates(round, activityIds))) {
            return 'กิจกรรมที่เลือกพักค้างแบบนี้ไม่ได้'
         }
         return null
      }
      if (roundStartDay && !roundStartOptions(round).includes(roundStartDay)) return 'วันที่มาถึงไม่อยู่ในรอบนี้'
      if (roundEndDay && !roundEndOptions(round).includes(roundEndDay)) return 'วันที่อยู่ถึงไม่อยู่ในรอบนี้'
      return null
   }
   const known = (activityIds || []).filter(id => BOOKABLE_ACTIVITIES.some(a => a.id === id))
   if (known.length === 0) return 'กรุณาเลือกกิจกรรมอย่างน้อย 1 กิจกรรม'
   if (allowedDays && groupByDay(known).some(d => !allowedDays.includes(d.date))) {
      return `จุดออกรถนี้มาแบบไป-กลับได้เฉพาะ ${allowedDays.map(formatThaiDate).join(' และ ')}`
   }
   const dayCount = groupByDay(known).length
   if (dayCount > ROUND_TRIP_MAX_DAYS) {
      return `ไป-กลับเลือกได้ ${ROUND_TRIP_MAX_DAYS} วัน (ตอนนี้เลือกไว้ ${dayCount} วัน) — แตะกิจกรรมของวันที่ต้องการ`
   }
   return null
}

// ไม่มีข้อมูลระยะทาง (จุดออกรถบนเกาะ 6 จุด) → แสดงเป็น 0 ไม่ใช่ "ไม่มีข้อมูล" สีแดง (ผู้ขอตอบ 2026-11-27 "แสดงเป็น 0")
const NO_DATA_NOTE = ' จึงไม่คิดในข้อนี้'

function fmt(n) {
   return Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })
}

const isAtWat = a => a.venue === VENUE_AT_WAT
// ข้อ 5: กิจกรรมที่ต้องวิ่งรถจากวัดออกไป — ไม่นับวัดพระธรรมกาย และสถานที่ใน NO_OUT_OF_AREA_VENUES (ถนนสีขาว)
const needsWatToVenue = a => !isAtWat(a) && !NO_OUT_OF_AREA_VENUES.includes(a.venue)

// ชื่อข้อ 3 ที่ผู้ใช้เห็น ทั้งหัวข้อและคำอธิบาย (ผู้ใช้ขอ 2026-12-16 ใช้คำนี้แทน "ค่าวิ่งไกลขึ้น" ทุกจุด)
export const OUT_OF_AREA_NAME = 'ค่าวิ่งรถจากจุดออกรถไปพื้นที่จัดกิจกรรม (กรณีวิ่งไกลขึ้นกว่ามาวัดพระธรรมกาย)'

// กติกา 9 ธ.ค. 69 ข้อ 6: จังหวัดนี้เบิกค่าวิ่งไกลขึ้นของพื้นที่จัดงานนี้ไม่ได้
const cannotClaim = (origin, venue) => (NO_OUT_OF_AREA_BY_VENUE[venue] || []).includes(origin.province)
const cannotClaimText = (origin, venues) =>
   `จ.${origin.province} เบิก${OUT_OF_AREA_NAME} ไม่ได้ สำหรับกิจกรรมที่${venues.map(v => VENUES[v]).join(' และ')}`

function fmt2(n) {
   return Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ข้อ 2 ของไป-กลับ เฉพาะ FUEL_DIFF_PROVINCES: ส่วนต่างค่าน้ำมัน (ผู้ขอ 2026-12-15) — จังหวัดอื่นคิดจากระยะมาวัดอย่างเดียว
//   ค่าน้ำมันไปพื้นที่จัดงานที่ราคาปัจจุบัน < ค่าน้ำมันมาวัดที่ราคาฐาน 33 (รวมในราคากลางแล้ว) → ไม่มีค่าน้ำมันที่เพิ่มขึ้น
//   ร่วม 2 กิจกรรม เทียบจากแห่งที่ไกลกว่า · วัด/ถนนสีขาว = ระยะมาวัด · ใช้ระยะจริงทั้งคู่ (ไม่ใช้เพดาน 220 กม.)
//   ไม่มีข้อมูลระยะทางแห่งใดแห่งหนึ่ง = เทียบไม่ได้ → คิดข้อ 2 ตามปกติ
// คืน { far, venueCost, watCost } (ไม่ปัดเศษ) หรือ null ถ้าเทียบไม่ได้
function venueFuelCompare(activities, origin, vehicleType, fuelPrice) {
   const trips = activities.map(a => ({ venue: a.venue, km: (needsWatToVenue(a) ? origin[a.venue] : origin.toWat) ?? null }))
   if (!trips.length || origin.toWat === null || trips.some(t => t.km === null)) return null
   const far = trips.reduce((best, t) => (t.km > best.km ? t : best))
   const rate = FUEL_RATES[vehicleType]
   const venueCost = far.km * 2 / rate * fuelPrice
   const watCost = origin.toWat * 2 / rate * FUEL_BASE_PRICE
   return { far, venueCost, watCost }
}

// ข้อความเหตุผลที่ไม่ได้ข้อ 2 หรือ null ถ้ายังได้
function nearVenueNoFuelText(cmp, origin, vehicleType, fuelPrice) {
   if (!cmp || cmp.venueCost >= cmp.watCost) return null
   const { far, venueCost, watCost } = cmp
   const rate = FUEL_RATES[vehicleType]
   return `ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจากค่าน้ำมันไป${VENUES[far.venue]} (${fmt(far.km)} กม. × 2 ÷ ${rate} กม./ลิตร × ${fmt(fuelPrice)} บาท = ${fmt(venueCost)} บาท)`
      + ` น้อยกว่าค่าน้ำมันมาวัดพระธรรมกาย (${fmt(origin.toWat)} กม. × 2 ÷ ${rate} กม./ลิตร × ${FUEL_BASE_PRICE} บาท = ${fmt(watCost)} บาท)`
}

// จังหวัดใน FUEL_DIFF_PROVINCES ที่ไปพื้นที่จัดงานนอกวัด → ข้อ 2 คิดจากส่วนต่างค่าน้ำมัน (กิจกรรมในวัด/ถนนสีขาวคิดแบบเดิม)
const usesFuelDiff = (origin, activities) => FUEL_DIFF_PROVINCES.includes(origin.province) && activities.some(needsWatToVenue)

// ข้อ 3 ของไป-กลับ (เอกสารข้อ 3.1): (ระยะจุดออกรถ → พื้นที่จัดงาน − ระยะจุดออกรถ → วัดพธก.) × 2 ÷ กม./ลิตร × ราคาน้ำมันเต็ม
//   ร่วม 2 กิจกรรม ใช้พื้นที่จัดงานที่ไกลกว่า (ผู้ขอ 2026-12-15 — เดิม 2026-11-27 ใช้กิจกรรมแรกของวัน) · ใกล้กว่าวัด = 0 (ไม่หักคืน)
//   หักระยะมาวัดเต็มเสมอ แม้เกิน 220 กม. (ผู้ขอแก้ 2026-11-29 — วันที่ 28 เคยหักแค่ 220)
//   วัดพธก. / NO_OUT_OF_AREA_VENUES (ถนนสีขาว) = 0 เสมอ แม้ระยะมาวัดเกิน 220 (ผู้ขอยืนยัน 2026-11-28)
//   NO_OUT_OF_AREA_PROVINCES = 0
// (2026-11-26 ถึง 11-28 ไป-กลับใช้ "ส่วนต่างค่าน้ำมัน" แทนข้อ 2 + 3 — ผู้ขอให้แยกกลับเหมือนพักค้าง)
function roundTripOutOfAreaLine(when, activities, origin, vehicleType, fuelPrice) {
   const venueNames = [...new Set(activities.map(a => VENUES[a.venue]))].join(' + ')
   const label = `${OUT_OF_AREA_NAME} — ${when} (${venueNames})`
   // กิจกรรมที่พื้นที่จัดงานไกลจากจุดออกรถที่สุด (วัด/ถนนสีขาว/จังหวัดที่เบิกไม่ได้ = ระยะมาวัด, ไม่มีข้อมูล = ใกล้สุด, เท่ากัน = กิจกรรมแรกตามปฏิทิน)
   const kmOf = a => (needsWatToVenue(a) && !cannotClaim(origin, a.venue) ? origin[a.venue] : origin.toWat) ?? -1
   const farthest = [...activities]
      .sort((x, y) => BOOKABLE_ACTIVITIES.indexOf(x) - BOOKABLE_ACTIVITIES.indexOf(y))
      .reduce((best, a) => (kmOf(a) > kmOf(best) ? a : best))
   const v = farthest.venue
   const multi = new Set(activities.map(a => a.venue)).size > 1
   const borrowed = VENUE_DISTANCE_FROM[v] ? ` (ใช้ระยะทางของ${VENUES[VENUE_DISTANCE_FROM[v]]})` : ''
   const blocked = [...new Set(activities.map(a => a.venue).filter(x => cannotClaim(origin, x)))]
   const which = multi && blocked.length ? `คิดจาก${VENUES[v]}${borrowed} (${cannotClaimText(origin, blocked)}) · `
      : multi ? `คิดจากพื้นที่จัดงานที่ไกลกว่า ${VENUES[v]}${borrowed} · ` : borrowed ? `${VENUES[v]}${borrowed} · ` : ''
   if (NO_OUT_OF_AREA_PROVINCES.includes(origin.province)) {
      return { no: 3, label, amount: 0, formula: `ไม่คิดสำหรับจุดออกรถใน ${NO_OUT_OF_AREA_PROVINCES.join(' ')}` }
   }
   if (blocked.length && activities.every(a => blocked.includes(a.venue) || !needsWatToVenue(a))) {
      return { no: 3, label, amount: 0, formula: cannotClaimText(origin, blocked) }
   }
   const atWat = isAtWat(farthest) || NO_OUT_OF_AREA_VENUES.includes(v)
   const atWatText = isAtWat(farthest) ? 'จัดที่วัดพระธรรมกาย' : `${VENUES[v]} นับเหมือนจัดที่วัด`
   if (atWat) {
      return { no: 3, label, amount: 0, formula: `${which}ไม่มี${OUT_OF_AREA_NAME} เนื่องจาก${atWatText}` }
   }
   if (origin.toWat === null) {
      return { no: 3, label, amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้${NO_DATA_NOTE}` }
   }
   const baseKm = origin.toWat
   const venueKm = origin[v]
   if (venueKm === null || venueKm === undefined) {
      return { no: 3, label, amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางไป${VENUES[v]}จากจุดออกรถนี้${NO_DATA_NOTE}` }
   }
   const extra = venueKm - baseKm
   if (extra <= 0) {
      return {
         no: 3,
         label,
         amount: 0,
         formula: `${which}ไม่มี${OUT_OF_AREA_NAME} เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงาน (${fmt(venueKm)} กม.)`
            + ` ไม่มากกว่าระยะทางจากจุดออกรถไปวัดพระธรรมกาย (${fmt(origin.toWat)} กม.)`,
      }
   }
   // จังหวัดเดียวกับพื้นที่จัดงาน + 1 กิจกรรม ไม่มีข้อ 2 จึงยังคิดข้อ 3 ตามปกติ
   const sameProvinceSingle = activities.length === 1 && VENUE_PROVINCE[v] === origin.province
   if (usesFuelDiff(origin, activities) && !sameProvinceSingle) {
      return { no: 3, label, amount: 0, formula: 'ไม่คิดซ้ำ เนื่องจากระยะที่ไกลกว่ามาวัดพระธรรมกาย รวมอยู่ในค่าน้ำมันที่เพิ่มขึ้นแล้ว' }
   }
   const priceText = OUT_OF_AREA_FUEL_PRICE_MODE === 'full' ? `${fmt(fuelPrice)}` : `(${fmt(fuelPrice)} − ${FUEL_BASE_PRICE})`
   return {
      no: 3,
      label,
      amount: oneWayFuelCost(vehicleType, Math.round(extra * 2 * 1e6) / 1e6, fuelPrice),
      formula: `${which}(${fmt(venueKm)} − ${fmt(baseKm)}) กม. × 2 ÷ ${FUEL_RATES[vehicleType]} กม./ลิตร × ${priceText} บาท`,
   }
}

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
   const label = `${OUT_OF_AREA_NAME} — ${when} (${venueNames})`
   const exempt = [...new Set(activities.filter(a => !isAtWat(a) && NO_OUT_OF_AREA_VENUES.includes(a.venue)).map(a => a.venue))]
   const away = [...new Set(activities.filter(a => !isAtWat(a) && !exempt.includes(a.venue)).map(a => a.venue))]
   const outside = away.filter(v => !cannotClaim(origin, v))
   if (away.length && outside.length === 0) {
      return { no: 3, label, amount: 0, formula: cannotClaimText(origin, away) }
   }
   if (outside.length === 0) {
      const formula = exempt.length === 0
         ? `ไม่มี${OUT_OF_AREA_NAME} เนื่องจากจัดที่วัดพระธรรมกาย`
         : `ไม่มี${OUT_OF_AREA_NAME} สำหรับกิจกรรมที่${[
            ...(activities.some(isAtWat) ? [VENUES[VENUE_AT_WAT]] : []),
            ...exempt.map(v => VENUES[v]),
         ].join(' และ')}`
      return { no: 3, label, amount: 0, formula }
   }
   if (origin.toWat === null) {
      return { no: 3, label, amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้${NO_DATA_NOTE}` }
   }
   const missingVenue = outside.filter(v => origin[v] === null || origin[v] === undefined).map(v => VENUES[v])
   if (missingVenue.length) {
      return { no: 3, label, amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางไป${missingVenue.join(', ')}จากจุดออกรถนี้${NO_DATA_NOTE}` }
   }
   const missingBack = outside.filter(v => venueToWatKm(v) === null).map(v => VENUES[v])
   if (missingBack.length) {
      return { no: 3, label, amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางจาก${missingBack.join(', ')}มาวัดพธก.${NO_DATA_NOTE}` }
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
         formula: `${which}ไม่มี${OUT_OF_AREA_NAME} เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงานแล้วมาวัด ${parts}`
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
   origin, vehicleType, fuelPrice: givenFuelPrice, mode, activityIds = [], roundId = null, roundStartDay = null, roundEndDay = null,
}) {
   // ไป-กลับใช้ราคาตรึง ROUND_TRIP_FUEL_PRICE เสมอ (ไม่ขึ้นกับราคาที่ส่งเข้ามา)
   const fuelPrice = mode === MODE_ROUND_TRIP ? ROUND_TRIP_FUEL_PRICE : givenFuelPrice
   const cls = vehicleClassOf(vehicleType)
   const round = mode === MODE_OVERNIGHT ? findRound(roundId) : null
   const stayDays = round ? roundStayDays(round, roundStartDay, roundEndDay) : []
   // รอบที่มี stays นับเฉพาะกิจกรรมที่ติ๊ก (ในวันที่พัก) · รอบอื่นถือว่าร่วมทุกกิจกรรมในวันที่พัก
   const days = groupByDay(!round ? activityIds
      : round.stays.length ? activityIds.filter(id => BOOKABLE_ACTIVITIES.some(a => a.id === id && stayDays.includes(a.date)))
         : roundActivityIds(round, roundStartDay, roundEndDay))
   const trips = mode === MODE_ROUND_TRIP ? days.length : 1
   const fullStandardPrice = findStandardPrice(origin, vehicleType)
   // ไป-กลับ: ราคากลางเกินเพดาน (ตู้ 3,500 / บัส 13,000) ปรับลงเป็นเพดาน
   // ไป-กลับวันที่อยู่ใน ROUND_TRIP_NO_CAP_DAYS (24 ม.ค.) ไม่ใช้เพดานราคากลาง และไม่ใช้เพดาน 220 กม. ของข้อ 2
   // อัตรางานบุญแทนราคากลาง (ผู้ขอ 2026-12-20): ไป-กลับ 1 ม.ค. เสมอ
   // พักค้างเฉพาะช่วง 1–2 ม.ค. และราคากลางเกิน ตู้ 3,500 / บัส 13,000 · 1+2+3 และ 2+3 ใช้ราคากลางปกติ (ผู้ขอแก้รอบ 2 วันเดียวกัน)
   const boonDay = mode === MODE_ROUND_TRIP
      ? days.length > 0 && days.every(d => BOON_RATE_DAYS.includes(d.date))
      : stayDays.join() === BOON_RATE_OVERNIGHT_STAY.join()
         && fullStandardPrice !== null && fullStandardPrice > BOON_RATE_OVERNIGHT_OVER[cls]
   const boon = boonDay ? boonRatePrice(origin, vehicleType) : null
   // ไป-กลับอัตรางานบุญไม่ใช้เพดานราคากลางไป-กลับ และข้อ 2 คิดระยะมาวัดเต็ม เหมือน 24 ม.ค.
   const noCapDay = mode === MODE_ROUND_TRIP && days.length > 0
      && days.every(d => ROUND_TRIP_NO_CAP_DAYS.includes(d.date) || BOON_RATE_DAYS.includes(d.date))
   const cap = mode === MODE_ROUND_TRIP && !noCapDay ? ROUND_TRIP_STANDARD_PRICE_CAP[cls] : undefined
   const capped = fullStandardPrice !== null && cap !== undefined && fullStandardPrice > cap
   // ไป-กลับ 1 กิจกรรม ที่พื้นที่จัดงานในจังหวัดเดียวกับจุดออกรถ → ราคากลางไม่เกิน ตู้ 2,000 / บัส 6,000 + ไม่มีข้อ 2
   // (ผู้ขอ 2026-12-14 · แก้ 2026-12-15: ราคากลางเดิมต่ำกว่า ใช้ราคาเดิม)
   const sameVenue = mode === MODE_ROUND_TRIP && days.length === 1 && days[0].activities.length === 1
      && VENUE_PROVINCE[days[0].activities[0].venue] === origin.province ? days[0].activities[0].venue : null
   const sameNote = sameVenue
      ? `จุดออกรถอยู่จังหวัดเดียวกับพื้นที่จัดงาน (${VENUES[sameVenue]} จ.${VENUE_PROVINCE[sameVenue]}) และร่วม 1 กิจกรรม` : ''
   const basePrice = boonDay ? (boon ? boon.price : null) : fullStandardPrice
   const standardPrice = sameVenue && basePrice !== null ? Math.min(basePrice, SAME_PROVINCE_STANDARD_PRICE[cls])
      : capped ? cap : basePrice
   const lines = []
   const perTrip = trips > 1 ? ` × ${trips} เที่ยว` : ''

   // ข้อ 1 ราคากลาง
   lines.push({
      no: 1,
      label: boonDay ? 'ราคากลาง (อัตรางานบุญ)' : 'ราคากลาง',
      amount: standardPrice === null ? null : standardPrice * trips,
      formula: standardPrice === null ? 'ยังไม่มีข้อมูลราคากลางของจุดออกรถนี้'
         // พักค้าง 1+2: ข้อความตามที่ผู้ขอเขียน (2026-12-20) "ราคากลาง 13,000 บาท เกิน 3,500 บาท • เบิกได้อัตรางานบุญบูชาข้าวพระ คือ 4,000 บาท"
         : boonDay && mode === MODE_OVERNIGHT ? `ราคากลาง ${fmt(fullStandardPrice)} บาท เกิน ${fmt(BOON_RATE_OVERNIGHT_OVER[cls])} บาท • เบิกได้อัตรางานบุญบูชาข้าวพระ คือ ${fmt(standardPrice)} บาท`
         : boonDay ? `${boon.formula}` + (sameVenue && standardPrice < boon.price ? ` · ${sameNote} ปรับเป็น ${fmt(standardPrice)} บาท` : '')
         : sameVenue && standardPrice < fullStandardPrice ? `${fmt(standardPrice)} บาท (ราคากลาง ${fmt(fullStandardPrice)} บาท · ${sameNote} ปรับเป็น ${fmt(standardPrice)} บาท)`
         : capped ? `${fmt(standardPrice)} บาท${perTrip} (ราคากลาง ${fmt(fullStandardPrice)} บาท เกิน ${fmt(cap)} บาท ไป-กลับปรับเป็น ${fmt(cap)} บาท)`
            : `${fmt(standardPrice)} บาท${perTrip}`,
   })

   {
      // ข้อ 2 ค่าน้ำมันที่เพิ่มขึ้น — ไป-กลับและพักค้างใช้สูตรเดียวกัน
      // (ไป-กลับเคยรวมข้อ 2 + 3 เป็น "ส่วนต่างค่าน้ำมัน" 2026-11-26 — ผู้ขอให้แยกกลับเหมือนพักค้าง 2026-11-28)
      const dayActivities = days.flatMap(d => d.activities)
      const cmp = mode === MODE_ROUND_TRIP && fuelPrice !== null && usesFuelDiff(origin, dayActivities)
         ? venueFuelCompare(dayActivities, origin, vehicleType, fuelPrice) : null
      const nearText = nearVenueNoFuelText(cmp, origin, vehicleType, fuelPrice)
      if (boonDay) {
         // ใช้อัตรางานบุญ = ไม่มีค่าน้ำมันที่เพิ่มขึ้น (ผู้ขอ 2026-12-20): พักค้าง 1+2 ที่ราคากลางเกินเกณฑ์ และไป-กลับ 1 ม.ค.
         lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: 0, formula: 'ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจากเบิกอัตรางานบุญบูชาข้าวพระ' })
      } else if (sameVenue) {
         lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: 0, quietZero: true, formula: `ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจาก${sameNote}` })
      } else if (origin.toWat === null) {
         lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: 0, noData: true, quietZero: true, formula: `ไม่มีข้อมูลระยะทางมาวัดพธก.${NO_DATA_NOTE}` })
      } else if (fuelPrice === null) {
         lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: null, formula: 'ยังไม่ได้ราคาน้ำมัน' })
      } else if (nearText) {
         lines.push({ no: 2, label: 'ค่าน้ำมันที่เพิ่มขึ้น', amount: 0, quietZero: true, formula: nearText })
      } else if (cmp) {
         // จังหวัดใน FUEL_DIFF_PROVINCES: ส่วนต่างค่าน้ำมัน ใช้ระยะจริง (ไม่ใช้เพดาน 220 กม.)
         const rate = FUEL_RATES[vehicleType]
         lines.push({
            no: 2,
            label: 'ค่าน้ำมันที่เพิ่มขึ้น',
            amount: Math.ceil(Math.round((cmp.venueCost - cmp.watCost) * 1e6) / 1e6),
            formula: `ค่าน้ำมันไป${VENUES[cmp.far.venue]} (${fmt(cmp.far.km)} กม. × 2 ÷ ${rate} กม./ลิตร × ${fmt(fuelPrice)} บาท = ${fmt(cmp.venueCost)} บาท)`
               + ` − ค่าน้ำมันมาวัดพระธรรมกาย (${fmt(origin.toWat)} กม. × 2 ÷ ${rate} กม./ลิตร × ${FUEL_BASE_PRICE} บาท = ${fmt(cmp.watCost)} บาท)`,
         })
      } else {
         // ไป-กลับ: ระยะมาวัดเกิน 220 กม. คิดจาก 220 กม. เฉพาะเมื่อราคากลางเกินเพดาน (ตู้ 3,500 / บัส 13,000)
         // ราคากลางไม่เกินเพดาน = ระยะมาวัดเต็ม (ผู้ขอ 2026-12-16 — เดิมใช้ 220 ทุกจุด)
         const km2 = capped ? Math.min(origin.toWat, ROUND_TRIP_BASE_KM_CAP) : origin.toWat
         const oneTrip = Math.ceil(km2 * 2 / FUEL_RATES[vehicleType] * Math.max(0, fuelPrice - FUEL_BASE_PRICE))
         lines.push({
            no: 2,
            label: 'ค่าน้ำมันที่เพิ่มขึ้น',
            amount: oneTrip * trips,
            formula: fuelPrice <= FUEL_BASE_PRICE
               ? `ราคาน้ำมัน ${fmt(fuelPrice)} ไม่เกินราคาฐาน ${FUEL_BASE_PRICE} บาท`
               : `${fmt(km2)} กม. × 2 ÷ ${FUEL_RATES[vehicleType]} กม./ลิตร × (${fmt(fuelPrice)} − ${FUEL_BASE_PRICE}) บาท`
                  + (km2 < origin.toWat ? ` (ระยะมาวัด ${fmt(origin.toWat)} กม. ราคากลางเกิน ${fmt(cap)} บาท ไป-กลับคิดไม่เกิน ${ROUND_TRIP_BASE_KM_CAP} กม.)` : '')
                  + (trips > 1 ? ` = ${fmt(oneTrip)}${perTrip}` : ''),
         })
      }

   }

   if (mode === MODE_ROUND_TRIP) {
      // ข้อ 3 ไป-กลับ (สูตร 3.1): (ระยะไปพื้นที่จัดงาน − ระยะมาวัด) × 2 ÷ กม./ลิตร × ราคาน้ำมันเต็ม
      // ร่วม 2 กิจกรรม ใช้พื้นที่จัดงานที่ไกลกว่า (ผู้ขอ 2026-12-15) · เลือกได้วันเดียว
      days.forEach(day => lines.push(roundTripOutOfAreaLine(formatThaiDate(day.date), day.activities, origin, vehicleType, fuelPrice)))
   } else {
      // ข้อ 3 ค่าวิ่งไกลขึ้น (พักค้าง)
      // วันแรก = วันแรกที่มีกิจกรรม · กิจกรรมเสริมที่ติ๊ก (บูชาข้าวพระ 1 ม.ค. ที่วัด) นับเป็นวันแรกได้ถ้ามาก่อนกิจกรรมจัดรถ
      const extras = round && round.stays.length
         ? roundChoiceActivities(round).filter(a => a.extra && activityIds.includes(a.id) && stayDays.includes(a.date))
         : []
      const firstExtra = extras.length && (!days.length || extras[0].date < days[0].date)
         ? { date: extras[0].date, activities: extras.filter(a => a.date === extras[0].date) }
         : null
      const firstDay = firstExtra || days[0] || null
      if (NO_OUT_OF_AREA_PROVINCES.includes(origin.province)) {
         // กทม./ปริมณฑล ไม่คิดข้อ 3 — แสดงบรรทัดเดียวพร้อมเหตุผล ให้ผู้ใช้รู้ว่าไม่ได้ตกหล่น
         lines.push({
            no: 3,
            label: OUT_OF_AREA_NAME,
            amount: 0,
            formula: `ไม่คิดสำหรับจุดออกรถใน ${NO_OUT_OF_AREA_PROVINCES.join(' ')}`,
         })
      } else if (firstDay) {
         // พักค้าง: มาเที่ยวเดียว → คิดครั้งเดียว ตามสูตรข้อ 3.2 จากพื้นที่จัดงานของวันแรกในรอบ (ผู้ขอกำหนด 2026-11-20)
         // = รถแวะพื้นที่จัดงานวันแรกก่อนเข้าพักที่วัด วันต่อ ๆ ไปออกจากวัด (ข้อ 5) · days เรียงตามวันและมีแต่วันที่มีกิจกรรม
         // จึงไม่นับวันเดินทางมาถึงที่ไม่มีกิจกรรม (รอบ 2–3 มาตั้งแต่ 1 ม.ค. → วันแรกคือ 2 ม.ค.)
         lines.push(overnightOutOfAreaLine(`วันแรกของรอบ ${formatThaiDate(firstDay.date)}`, firstDay.activities, origin, vehicleType, fuelPrice))
      }
   }

   let nights = 0
   if (mode === MODE_OVERNIGHT) {
      // ข้อ 4 ค่าพักค้าง: จำนวนคืน = จำนวนวันในรอบที่พัก − 1 (ผู้ขอยืนยัน "วัน − 1" 2026-11-12; วันในรอบติดกันตามปฏิทิน
      // จึงเท่ากับคืนจริง — นับรวมวันที่ไม่มีกิจกรรม เช่น 1 ม.ค. วันเดินทางมาถึง และ 23 ม.ค. วันว่าง)
      nights = Math.max(stayDays.length - 1, 0)
      // ไม่นับวันแรก (วันเดินทางมาถึง) และวันสุดท้าย (วันกลับ เช่น รอบ 22–23 กลับวันที่ 23)
      const restDays = stayDays.filter((d, i) => i > 0 && i < stayDays.length - 1 && isRestDay(d))
      if (nights > 0) {
         lines.push({
            no: 4,
            label: 'ค่าพักค้าง',
            amount: FLAT_RATES.overnight[cls] * nights,
            // วันพักที่ไม่มีกิจกรรม (ไม่นับวันแรก ซึ่งเป็นวันเดินทางมาถึง) บอกไว้ให้เห็น — ผู้ขอกำหนด 2026-11-27
            formula: `${fmt(FLAT_RATES.overnight[cls])} บาท × ${nights} คืน`
               + (restDays.length ? ` (รวมวันพัก ${restDays.map(formatThaiDate).join(', ')} ไม่มีกิจกรรม)` : ''),
         })
      }
      // ข้อ 5 ค่าวิ่งจากวัดพธก. ไปที่จัดงาน — เหมาครั้งเดียวต่อรอบ ถ้ารอบนั้นมีกิจกรรมนอกวัด
      // (ถนนสีขาวไม่นับ → รอบ 30–31 ไม่ได้ข้อ 5 ผู้ขอฟีเจอร์ยืนยัน 2026-11-13)
      // (ผู้ขอฟีเจอร์แจ้ง 2026-11-13: "500 บาท ไม่ใช่ 500 บาท × 2 วัน")
      if (days.some(d => d.activities.some(needsWatToVenue))) {
         lines.push({
            no: 5,
            label: 'ค่าวิ่งรถจากวัดพระธรรมกายไปพื้นที่จัดกิจกรรม',
            amount: FLAT_RATES.watToVenue[cls],
            formula: `${fmt(FLAT_RATES.watToVenue[cls])} บาท`,
         })
      }
   }

   // ข้อ 6 วันที่มีตั้งแต่ 2 กิจกรรม — ไป-กลับ: กิจกรรมที่ติ๊กในวันนั้น
   // (ผู้ขอฟีเจอร์แจ้ง 2026-11-13 "รถไปกลับ ถ้าไป 2 กิจกรรม จะได้ค่าร่วมงาน 2 กิจกรรมด้วย")
   // · พักค้าง: กิจกรรมจัดรถทั้งหมดในตารางของวันที่พัก (ถือว่าร่วมทุกกิจกรรม)
   const twoActivitiesRate = date => (TWO_ACTIVITIES_RATE_BY_DAY[date] || FLAT_RATES.twoActivitiesSameDay)[cls]
   const multiDays = days.filter(d => d.activities.length >= 2)
   if (multiDays.length) {
      lines.push({
         no: 6,
         label: 'ค่าร่วมงาน 2 กิจกรรมในวันเดียวกัน',
         // อัตราขึ้นกับวัน (17 ม.ค. ตู้ 300 / บัส 500) · เขียน "500 บาท (6 ม.ค. 70)" ไม่มี "× 1 วัน" (ผู้ขอฟีเจอร์แจ้ง 2026-11-13)
         amount: multiDays.reduce((sum, d) => sum + twoActivitiesRate(d.date), 0),
         formula: multiDays.map(d => `${fmt(twoActivitiesRate(d.date))} บาท (${formatThaiDate(d.date)})`).join(' + '),
      })
   }

   const missing = lines.filter(l => l.amount === null)
   return {
      lines,
      total: lines.reduce((sum, l) => sum + (l.amount ?? 0), 0),
      complete: missing.length === 0,
      missing,
      standardPrice,
      eligibility: eligibilityOf(origin),
      trips,
      nights,
      days,
      stayDays,
      activityCount: days.reduce((n, d) => n + d.activities.length, 0),
   }
}
