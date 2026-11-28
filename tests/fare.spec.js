// ทดสอบตัวคำนวณค่ารถธรรมยาตรา (src/utils/dhammayatraFare.js) — ไม่เปิดเบราว์เซอร์
// ยอดที่ใช้เทียบมาจาก CLAUDE.md หัวข้อ "แก้ตามผู้ขอ 2026-11-27" (ราคาน้ำมันตรึง 39.99)
// ถ้าผู้ขอเปลี่ยนกติกาแล้วยอดเปลี่ยน ให้แก้ตัวเลขที่นี่และใน CLAUDE.md พร้อมกัน
import { test, expect } from '@playwright/test'
import standardPrices from '../src/stores/dhammayatraStandardPrice.js'
import distances from '../src/stores/dhammayatraDistance.js'
import { FIXED_FUEL_PRICE, OVERNIGHT_ROUNDS, BOOKABLE_ACTIVITIES, DHAMMAYATRA_FUEL_RATES } from '../src/config/dhammayatra.js'
import { FUEL_RATES } from '../src/utils/fuel.js'
import {
   buildOrigins,
   calculateFare,
   choiceDates,
   eligibilityOf,
   findRound,
   MODE_OVERNIGHT,
   MODE_ROUND_TRIP,
   isRoundTripChoiceSet,
   isValidChoiceSet,
   roundChoiceActivities,
   roundEndOptions,
   roundStayForDates,
   roundTripDaysFor,
   toggleChoiceDate,
   validateSelection,
} from '../src/utils/dhammayatraFare.js'

const VAN = 'รถตู้'
const FAN = 'รถบัสพัดลม'
const AIR1 = 'รถบัสแอร์1 ชั้น'
const AIR2 = 'รถบัสแอร์2 ชั้น'
const VEHICLES = [VAN, FAN, AIR1, AIR2]

const origins = buildOrigins(standardPrices, distances)
const originOf = (province, amphur) => {
   const o = origins.find(x => x.province === province && x.amphur === amphur)
   if (!o) throw new Error(`ไม่พบจุดออกรถ ${province}/${amphur}`)
   return o
}
const CHAINAT = originOf('ชัยนาท', 'เนินขาม')

const jan = d => `2027-01-${String(d).padStart(2, '0')}`
const activityIds = (day, nameIncludes = '') =>
   BOOKABLE_ACTIVITIES.filter(a => a.date === jan(day) && a.name.includes(nameIncludes)).map(a => a.id)

const roundTrip = (origin, vehicleType, ids) =>
   calculateFare({ origin, vehicleType, fuelPrice: FIXED_FUEL_PRICE, mode: MODE_ROUND_TRIP, activityIds: ids })

// พักค้างรอบปกติ: ร่วมทุกวันในรอบ
const overnight = (origin, vehicleType, roundId) => {
   const r = findRound(roundId)
   return calculateFare({
      origin, vehicleType, fuelPrice: FIXED_FUEL_PRICE, mode: MODE_OVERNIGHT, roundId,
      roundStartDay: r.days[0], roundEndDay: r.days[r.days.length - 1],
   })
}

// พักค้างรอบที่ให้ติ๊กกิจกรรม (2–3, 21–24): days = วันที่ติ๊ก
const overnightTicked = (origin, vehicleType, roundId, days) => {
   const r = findRound(roundId)
   const ids = roundChoiceActivities(r).filter(a => days.map(jan).includes(a.date)).map(a => a.id)
   const stay = roundStayForDates(r, choiceDates(r, ids))
   const sel = { mode: MODE_OVERNIGHT, roundId, activityIds: ids, roundStartDay: stay?.start, roundEndDay: stay?.end }
   return { error: validateSelection(sel), stay, ...calculateFare({ origin, vehicleType, fuelPrice: FIXED_FUEL_PRICE, ...sel }) }
}

test.describe('ไป-กลับ (ส่วนต่างค่าน้ำมัน ราคา 39.99)', () => {
   test('ยอดตัวอย่าง ชัยนาท/เนินขาม รถตู้', () => {
      expect(roundTrip(CHAINAT, VAN, activityIds(6)).total).toBe(4000)            // ตักบาตร + ต้อนรับฯ คิดจากกิจกรรมแรก (โลตัส ส่วนต่าง 0) + ข้อ 6
      expect(roundTrip(CHAINAT, VAN, activityIds(6, 'ตักบาตร')).total).toBe(3500) // โลตัสใกล้กว่าวัด ส่วนต่าง 0
      expect(roundTrip(CHAINAT, VAN, activityIds(9)).total).toBe(4015)
      expect(roundTrip(CHAINAT, VAN, activityIds(16)).total).toBe(3823)
      expect(roundTrip(CHAINAT, VAN, activityIds(12)).total).toBe(3500)
      for (const d of [2, 22, 24, 30]) expect(roundTrip(CHAINAT, VAN, activityIds(d)).total).toBe(3727)
   })

   test('วันที่มี 2 กิจกรรม ส่วนต่างค่าน้ำมันคิดจากกิจกรรมแรก', () => {
      const diffLine = day => roundTrip(CHAINAT, VAN, activityIds(day)).lines.find(l => l.groupLabel === 'ส่วนต่างค่าน้ำมัน')
      expect(diffLine(6).formula).toContain('คิดจากกิจกรรมแรก โลตัสแลนด์')
      expect([6, 10, 13, 17].map(d => roundTrip(CHAINAT, VAN, activityIds(d)).total)).toEqual([4000, 4515, 4000, 4323])
   })

   test('เพดานราคากลางไป-กลับ ตู้ 3,500 / บัส 13,000 · พักค้างใช้ราคาเต็ม', () => {
      const wk = originOf('เชียงราย', 'เวียงแก่น')
      const rt = v => roundTrip(wk, v, activityIds(24)).lines.find(l => l.no === 1)
      expect(rt(VAN).amount).toBe(3500)
      expect(rt(VAN).formula).toContain('ราคากลาง 11,000 บาท เกิน 3,500 บาท')
      for (const v of [FAN, AIR1, AIR2]) expect(rt(v).amount).toBe(13000)
      expect(roundTrip(wk, AIR2, activityIds(24)).total).toBe(16443)
      expect(overnight(wk, AIR2, 'r05').lines.find(l => l.no === 1).amount).toBe(38000)
      // ไม่เกินเพดาน = ราคาเดิม
      expect(roundTrip(CHAINAT, AIR2, activityIds(24)).lines.find(l => l.no === 1).amount).toBe(10000)
      for (const o of origins) {
         for (const v of VEHICLES) {
            const amt = roundTrip(o, v, activityIds(24)).lines.find(l => l.no === 1).amount
            if (amt !== null) expect(amt).toBeLessThanOrEqual(v === VAN ? 3500 : 13000)
         }
      }
   })

   test('ไม่ขึ้นกับราคาน้ำมันที่ส่งเข้าไป (ตรึง 39.99)', () => {
      const ids = activityIds(6)
      const a = calculateFare({ origin: CHAINAT, vehicleType: VAN, fuelPrice: 45, mode: MODE_ROUND_TRIP, activityIds: ids })
      expect(a.total).toBe(4000)
   })

   test('ตัวอย่างในคู่มือส่วนต่างต้นทุนค่าน้ำมัน', () => {
      const diff = (origin, vehicleType, day) =>
         roundTrip(origin, vehicleType, activityIds(day)).lines.find(l => l.groupLabel === 'ส่วนต่างค่าน้ำมัน').amount
      const kan = originOf('กาญจนบุรี', 'เมืองกาญจนบุรี')
      for (const v of VEHICLES) expect(diff(kan, v, 5)).toBe(0)
      const skm = originOf('สมุทรสงคราม', 'เมืองสมุทรสงคราม')
      expect([diff(skm, VAN, 5), diff(skm, AIR2, 5), diff(skm, AIR1, 5)]).toEqual([143, 447, 340])
      const lao = originOf('กาญจนบุรี', 'เลาขวัญ')
      expect([diff(lao, VAN, 9), diff(lao, AIR2, 9), diff(lao, AIR1, 9)]).toEqual([264, 825, 629])
   })

   test('เลือกได้วันเดียว', () => {
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: [...activityIds(5), ...activityIds(9)] })).toMatch(/1 วัน/)
   })
})

test.describe('พักค้าง (ราคา 39.99)', () => {
   test('รอบปกติ ชัยนาท/เนินขาม รถตู้', () => {
      expect(overnight(CHAINAT, VAN, 'r05').total).toBe(5927)
      expect(overnight(CHAINAT, VAN, 'r09').total).toBe(6183)
      expect(overnight(CHAINAT, VAN, 'r12').total).toBe(5927)
      expect(overnight(CHAINAT, VAN, 'r16').total).toBe(5987)
      expect(overnight(CHAINAT, VAN, 'r30').total).toBe(4727)
   })

   test('รอบ 30–31 ไม่มีค่าวิ่งรถจากวัด (ถนนสีขาว)', () => {
      expect(overnight(CHAINAT, VAN, 'r30').lines.map(l => l.no)).not.toContain(5)
   })

   test('เชียงราย/เวียงแก่น บัสแอร์2 รอบ 5–6', () => {
      expect(overnight(originOf('เชียงราย', 'เวียงแก่น'), AIR2, 'r05').total).toBe(47406)
   })

   test('รอบ 2–3 ติ๊กกิจกรรม', () => {
      expect(overnightTicked(CHAINAT, VAN, 'r02', [2, 3])).toMatchObject({ error: null, total: 5227, nights: 1 })
      expect(overnightTicked(CHAINAT, VAN, 'r02', [1, 2, 3])).toMatchObject({ error: null, total: 6227, nights: 2 })
   })

   test('รอบ 21–24 ติ๊กกิจกรรม', () => {
      expect(overnightTicked(CHAINAT, VAN, 'r21', [21, 22])).toMatchObject({ error: null, total: 5499, nights: 1 })
      expect(overnightTicked(CHAINAT, VAN, 'r21', [22])).toMatchObject({ error: null, total: 5499, nights: 1 })
      expect(overnightTicked(CHAINAT, VAN, 'r21', [22, 24])).toMatchObject({ error: null, total: 6499, nights: 2 })
      expect(overnightTicked(CHAINAT, VAN, 'r21', [21, 22, 24])).toMatchObject({ error: null, total: 7499, nights: 3 })
   })

   test('ค่าพักค้างบอกวันพัก 23 ม.ค.', () => {
      const r = overnightTicked(CHAINAT, VAN, 'r21', [22, 24])
      expect(r.lines.find(l => l.no === 4).formula).toContain('รวมวันพัก 23 ม.ค. 70 ไม่มีกิจกรรม')
   })

   test('24 ม.ค. อย่างเดียว = ไป-กลับ ไม่ใช่พักค้าง', () => {
      const r = findRound('r21')
      expect(isRoundTripChoiceSet(r, [jan(24)])).toBe(true)
      expect(overnightTicked(CHAINAT, VAN, 'r21', [24]).error).not.toBeNull()
   })

   test('ทุกจุด × รถ × รอบ: ไม่ error ไม่มียอดติดลบ', () => {
      // เก็บรายการที่ผิดแล้ว expect ครั้งเดียว (expect ทีละบรรทัดหลายแสนครั้งช้ามาก)
      const bad = []
      for (const o of origins) {
         for (const v of VEHICLES) {
            for (const r of OVERNIGHT_ROUNDS) {
               const pairs = r.stays.length ? r.stays.map(s => [s.start, s.end]) : roundEndOptions(r).map(e => [r.days[0], e])
               for (const [s, e] of pairs) {
                  const res = calculateFare({
                     origin: o, vehicleType: v, fuelPrice: FIXED_FUEL_PRICE, mode: MODE_OVERNIGHT,
                     roundId: r.id, roundStartDay: s, roundEndDay: e,
                  })
                  for (const l of res.lines) {
                     if (l.amount !== null && l.amount < 0) bad.push(`${o.province}/${o.amphur}/${o.point} ${v} ${r.id} ข้อ ${l.no} = ${l.amount}`)
                  }
               }
            }
         }
      }
      expect(bad).toEqual([])
   })
})

test.describe('คำตอบผู้ขอ 2026-11-27', () => {
   test('บูชาข้าวพระจัดที่วัด: วันแรกของรอบ 2–3 → ค่าวิ่งรถออกนอกพื้นที่ 0', () => {
      const r = overnightTicked(CHAINAT, VAN, 'r02', [1, 2, 3])
      const item3 = r.lines.find(l => l.no === 3)
      expect(item3.amount).toBe(0)
      expect(item3.label).toContain('1 ม.ค. 70')
      expect(item3.formula).toContain('จัดที่วัดพระธรรมกาย')
   })

   test('7 จุดบนเกาะไม่มีข้อมูลระยะทาง → แสดงเป็น 0 ยอดครบ', () => {
      const islands = ['เกาะสีชัง', 'เกาะกูด', 'เกาะช้าง', 'เกาะลันตา', 'เกาะยาว', 'เกาะสมุย', 'บ้านตาขุน']
      for (const amphur of islands) {
         const o = origins.find(x => x.amphur === amphur)
         for (const res of [overnight(o, VAN, 'r05'), roundTrip(o, VAN, activityIds(5))]) {
            expect(res.complete, amphur).toBe(true)
            expect(res.lines.every(l => l.amount !== null), amphur).toBe(true)
         }
      }
      expect(overnight(originOf('ตราด', 'เกาะช้าง'), VAN, 'r05').total).toBe(7000)
      expect(roundTrip(originOf('ตราด', 'เกาะช้าง'), VAN, activityIds(5)).total).toBe(3500) // ราคากลาง 5,000 → เพดานไป-กลับ 3,500
   })

   test('รถบัสพัดลม 5.2 กม./ลิตร ทั้งหน้าธรรมยาตราและหน้า /', () => {
      expect(DHAMMAYATRA_FUEL_RATES[FAN]).toBe(5.2)
      expect(FUEL_RATES[FAN]).toBe(5.2)
      expect(roundTrip(CHAINAT, FAN, activityIds(6)).total).toBe(8500)
      const on = overnight(CHAINAT, FAN, 'r05')
      expect(on.total).toBe(13321)
      expect(on.lines.find(l => l.no === 2).formula).toContain('÷ 5.2 กม./ลิตร')
   })
})

test.describe('ติ๊กกิจกรรมพักค้าง (ติ๊กอัตโนมัติ + ชุดที่ใช้ได้)', () => {
   const days = ds => ds.map(jan)
   const click = (roundId, cur, day, checked) => toggleChoiceDate(findRound(roundId), days(cur), jan(day), checked)

   test('รอบ 2–3', () => {
      expect(click('r02', [], 1, true)).toEqual(days([1, 2, 3]))
      expect(click('r02', [], 2, true)).toEqual(days([2, 3]))
      expect(click('r02', [], 3, true)).toEqual(days([2, 3]))
      expect(click('r02', [1, 2, 3], 1, false)).toEqual(days([2, 3]))
      expect(click('r02', [1, 2, 3], 2, false)).toEqual([])   // เหลือ 1,3 พักค้างไม่ได้ → ล้าง
      expect(click('r02', [2, 3], 2, false)).toEqual([])      // เหลือ 3 อย่างเดียว → ล้าง
   })

   test('รอบ 21–24', () => {
      expect(click('r21', [], 21, true)).toEqual(days([21, 22]))
      expect(click('r21', [], 22, true)).toEqual(days([22, 24]))
      expect(click('r21', [], 24, true)).toEqual(days([24]))  // ไป-กลับ หน้าจอบอกให้เลือกไป-กลับ
      expect(click('r21', [21, 22], 21, false)).toEqual(days([22]))
      expect(click('r21', [21, 22], 22, false)).toEqual([])
      expect(click('r21', [21, 22, 24], 22, false)).toEqual(days([24]))
   })

   test('กดอะไรก็ได้จากทุกสถานะ ผลต้องเป็นชุดที่ใช้ได้ ชุดไป-กลับ หรือว่าง', () => {
      for (const id of ['r02', 'r21']) {
         const r = findRound(id)
         const all = [...new Set(roundChoiceActivities(r).map(a => a.date))]
         const seen = new Set([''])
         const queue = [[]]
         while (queue.length) {
            const cur = queue.shift()
            for (const d of all) {
               const next = toggleChoiceDate(r, cur, d, !cur.includes(d))
               const ok = next.length === 0 || isValidChoiceSet(r, next) || isRoundTripChoiceSet(r, next)
               expect(ok, `${id} {${cur}} กด ${d} → {${next}}`).toBe(true)
               if (!seen.has(next.join())) { seen.add(next.join()); queue.push(next) }
            }
         }
      }
   })
})

test.describe('รูปแบบการร่วมกิจกรรมตามจังหวัด', () => {
   test('แบ่งจังหวัด', () => {
      expect(eligibilityOf(originOf('สุพรรณบุรี', 'สองพี่น้อง'))).toBe('roundTripOnly')
      expect(eligibilityOf(CHAINAT)).toBe('choose')
      expect(eligibilityOf(originOf('เชียงราย', 'เวียงแก่น'))).toBe('limited')
   })

   test('จังหวัดพักค้างเท่านั้น ไป-กลับได้เฉพาะ 24 ม.ค.', () => {
      const o = originOf('เชียงราย', 'เวียงแก่น')
      expect(roundTripDaysFor(o)).toEqual([jan(24)])
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: activityIds(2), allowedDays: roundTripDaysFor(o) })).not.toBeNull()
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: activityIds(24), allowedDays: roundTripDaysFor(o) })).toBeNull()
   })
})
