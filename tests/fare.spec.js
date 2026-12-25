// ทดสอบตัวคำนวณค่ารถธรรมยาตรา (src/utils/dhammayatraFare.js) — ไม่เปิดเบราว์เซอร์
// ยอดที่ใช้เทียบมาจาก CLAUDE.md หัวข้อ "แก้ตามผู้ขอ 2026-11-27" (ราคาน้ำมันตรึง 41)
// ถ้าผู้ขอเปลี่ยนกติกาแล้วยอดเปลี่ยน ให้แก้ตัวเลขที่นี่และใน CLAUDE.md พร้อมกัน
import { test, expect } from '@playwright/test'
import standardPrices from '../src/stores/dhammayatraStandardPrice.js'
import distances from '../src/stores/dhammayatraDistance.js'
import { FIXED_FUEL_PRICE, OVERNIGHT_ROUNDS, BOOKABLE_ACTIVITIES, DHAMMAYATRA_FUEL_RATES, FUEL_DIFF_PROVINCES } from '../src/config/dhammayatra.js'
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

test.describe('ไป-กลับ (ข้อ 1 + 2 + 3 ราคา 41)', () => {
   test('ยอดตัวอย่าง ชัยนาท/เนินขาม รถตู้', () => {
      expect(roundTrip(CHAINAT, VAN, activityIds(6)).total).toBe(4556)            // ตักบาตร + ต้อนรับฯ: 3,500 + ข้อ 2 260 + ข้อ 3 296 (บางนางแท่นไกลกว่า) + ข้อ 6 500
      expect(roundTrip(CHAINAT, VAN, activityIds(6, 'ตักบาตร')).total).toBe(3760) // โลตัสใกล้กว่าวัด ข้อ 3 = 0 (ชัยนาทไม่อยู่ใน 7 จังหวัดส่วนต่าง จึงยังได้ข้อ 2)
      expect(roundTrip(CHAINAT, VAN, activityIds(9)).total).toBe(4056)              // ข้อ 3 บางนางแท่น (198 − 162) × 2 ÷ 10 × 41 = 295.2 → 296
      expect(roundTrip(CHAINAT, VAN, activityIds(16)).total).toBe(3859)
      expect(roundTrip(CHAINAT, VAN, activityIds(12)).total).toBe(3760)
      for (const d of [2, 22, 24, 30]) expect(roundTrip(CHAINAT, VAN, activityIds(d)).total).toBe(3760)
   })

   test('แยกข้อ 2 ค่าน้ำมันที่เพิ่มขึ้น และข้อ 3 ค่าวิ่งไกลขึ้น (คิดจากพื้นที่จัดงานที่ไกลกว่า)', () => {
      const r = roundTrip(CHAINAT, VAN, activityIds(6))
      expect(r.lines.map(l => l.no)).toEqual([1, 2, 3, 6])
      expect(r.lines.find(l => l.no === 2).label).toBe('ค่าน้ำมันที่เพิ่มขึ้น')
      expect(r.lines.find(l => l.no === 3).formula).toContain('คิดจากอนุสรณ์สถานคลองบางนางแท่น')   // โลตัสแลนด์ ชัยนาทเบิกไม่ได้
      const lop = roundTrip(originOf('ลพบุรี', 'เมืองลพบุรี'), VAN, activityIds(6))   // จังหวัดที่เบิกได้ทั้งสองแห่ง
      expect(lop.lines.find(l => l.no === 3).formula).toContain('คิดจากพื้นที่จัดงานที่ไกลกว่า อนุสรณ์สถานคลองบางนางแท่น')
      expect(r.lines.some(l => l.groupLabel)).toBe(false)
      expect([6, 10, 13, 17].map(d => roundTrip(CHAINAT, VAN, activityIds(d)).total)).toEqual([4556, 4556, 4359, 4159])   // 17 ม.ค. ข้อ 6 = 300
   })

   test('ร่วม 2 กิจกรรมในวันเดียวได้ไม่น้อยกว่าร่วม 1 กิจกรรม ทุกจุดออกรถ ทุกประเภทรถ', () => {
      const bad = []
      for (const o of origins) {
         for (const v of VEHICLES) {
            for (const d of [6, 10, 13, 17]) {
               const both = roundTrip(o, v, activityIds(d)).total
               for (const id of activityIds(d)) if (roundTrip(o, v, [id]).total > both) bad.push([o.province, o.amphur, v, d])
            }
         }
      }
      expect(bad).toEqual([])
      expect(roundTrip(originOf('นครสวรรค์', 'แม่วงก์'), AIR2, activityIds(6)).total).toBe(17150)
   })

   test('เพดานราคากลางไป-กลับ ตู้ 3,500 / บัส 13,000 · พักค้างใช้ราคาเต็ม', () => {
      const wk = originOf('เชียงราย', 'เวียงแก่น')
      const rt = v => roundTrip(wk, v, activityIds(9)).lines.find(l => l.no === 1)
      expect(rt(VAN).amount).toBe(3500)
      expect(rt(VAN).formula).toContain('ราคากลาง 11,000 บาท เกิน 3,500 บาท')
      for (const v of [FAN, AIR1, AIR2]) expect(rt(v).amount).toBe(13000)
      expect(overnight(wk, AIR2, 'r05').lines.find(l => l.no === 1).amount).toBe(38000)
      // ไม่เกินเพดาน = ราคาเดิม
      expect(roundTrip(CHAINAT, AIR2, activityIds(9)).lines.find(l => l.no === 1).amount).toBe(10000)
      for (const o of origins) {
         for (const v of VEHICLES) {
            const amt = roundTrip(o, v, activityIds(9)).lines.find(l => l.no === 1).amount
            if (amt !== null) expect(amt).toBeLessThanOrEqual(v === VAN ? 3500 : 13000)
         }
      }
   })

   test('ราคากลางเกินเพดาน + ระยะมาวัดเกิน 220 กม.: ข้อ 2 คิดจาก 220 · ข้อ 3 = ระยะไปพื้นที่จัดงาน − ระยะมาวัด', () => {
      const line = (r, no) => r.lines.find(l => l.no === no)
      const pb = originOf('เพชรบูรณ์', 'เมืองเพชรบูรณ์') // มาวัดเกิน 220 กม. ไม่อยู่ใน 7 จังหวัดส่วนต่างค่าน้ำมัน
      expect(pb.toWat).toBeGreaterThan(220)
      const r = roundTrip(pb, VAN, activityIds(9))
      expect(line(r, 2).amount).toBe(352)                     // 220 × 2 ÷ 10 × 8 = 352
      expect(line(r, 3).amount).toBe(Math.ceil((pb.bangnangtaen - pb.toWat) * 2 / 10 * 41))
      expect(line(r, 3).formula).toContain(`(${pb.bangnangtaen} − ${pb.toWat})`)
      const kl = originOf('นครสวรรค์', 'เก้าเลี้ยว') // มาวัด 228 กม. บางนางแท่น 293 กม.
      expect(roundTrip(kl, VAN, activityIds(9)).lines.map(l => l.amount)).toEqual([3500, 365, 533])   // ราคากลาง 3,500 ไม่เกินเพดาน → 228 กม. เต็ม
      // 7 จังหวัดส่วนต่างค่าน้ำมัน ใช้ระยะจริง ไม่ใช้ 220
      const sk = originOf('กาญจนบุรี', 'สังขละบุรี')
      expect(sk.toWat).toBeGreaterThan(220)
      expect(line(roundTrip(sk, VAN, activityIds(9)), 2).amount).toBe(Math.ceil((sk.bangnangtaen * 41 - sk.toWat * 33) * 2 / 10))
      // ถนนสีขาว: ข้อ 3 = 0
      expect(line(roundTrip(originOf('เชียงราย', 'เวียงแก่น'), VAN, activityIds(30)), 3).amount).toBe(0)
      // ไม่เกิน 220 = เหมือนเดิม
      expect(line(roundTrip(originOf('ลพบุรี', 'เมืองลพบุรี'), VAN, activityIds(9)), 2).formula).not.toContain('220')
      // พักค้างไม่เกี่ยว (ข้อ 2 ใช้ระยะเต็ม)
      expect(overnight(kl, VAN, 'r05').lines.find(l => l.no === 2).formula).toContain('228 กม.')
   })

   test('เพดาน 220 กม. ขึ้นกับราคากลางของประเภทรถ: ไม่เกิน ตู้ 3,500 / บัส 13,000 ใช้ระยะมาวัดเต็ม (ผู้ขอ 2026-12-16)', () => {
      const nb = originOf('นครสวรรค์', 'หนองบัว') // มาวัด 228 กม. · ตู้ 4,000 (เกิน) · แอร์1 13,000 พอดี (ไม่เกิน) · แอร์2 เกิน
      const fuel = v => roundTrip(nb, v, activityIds(5)).lines[1]
      expect([VAN, FAN, AIR1, AIR2].map(v => fuel(v).amount)).toEqual([352, 702, 869, 1100])
      expect(fuel(AIR1).formula).toContain('228 กม.')
      expect(fuel(AIR1).formula).not.toContain('220')
      expect(fuel(VAN).formula).toContain('ราคากลางเกิน 3,500 บาท ไป-กลับคิดไม่เกิน 220 กม.')
      expect(roundTrip(originOf('อุทัยธานี', 'ลานสัก'), VAN, activityIds(5)).total).toBe(3888)   // 242 กม. ราคากลาง 3,500
   })

   test('ไป-กลับ 24 ม.ค.: ราคากลางปกติ · ข้อ 2 จากระยะมาวัดเต็ม · ข้อ 3 = 0', () => {
      const line = (r, no) => r.lines.find(l => l.no === no)
      const wk = originOf('เชียงราย', 'เวียงแก่น') // มาวัด 808 กม. (ผู้ขอกำหนด 2026-12-15)
      const van = roundTrip(wk, VAN, activityIds(24))
      expect([line(van, 1).amount, line(van, 2).amount, line(van, 3).amount, van.total]).toEqual([11000, 1293, 0, 12293])
      expect(line(van, 2).formula).toContain('808 กม.')
      expect(line(van, 3).formula).toContain('จัดที่วัดพระธรรมกาย')
      expect(roundTrip(wk, AIR2, activityIds(24)).total).toBe(42040)
      expect(roundTrip(CHAINAT, VAN, activityIds(24)).total).toBe(3760)
   })

   test('ราคากลางรถตู้ที่ปรับ 2026-11-28', () => {
      const van = (p, a) => originOf(p, a).prices[VAN]
      for (const o of origins.filter(x => x.province === 'ร้อยเอ็ด')) expect(o.prices[VAN]).toBe(6500)
      for (const o of origins.filter(x => x.province === 'พิจิตร')) expect(o.prices[VAN]).toBe(4000)
      for (const o of origins.filter(x => x.province === 'อุตรดิตถ์')) expect(o.prices[VAN]).toBe(6000)
      expect(van('แม่ฮ่องสอน', 'สบเมย')).toBe(10500)
      expect(van('แม่ฮ่องสอน', 'เมืองแม่ฮ่องสอน')).not.toBe(10500)
   })

   test('ไม่ขึ้นกับราคาน้ำมันที่ส่งเข้าไป (ตรึง 41)', () => {
      const ids = activityIds(6)
      const a = calculateFare({ origin: CHAINAT, vehicleType: VAN, fuelPrice: 45, mode: MODE_ROUND_TRIP, activityIds: ids })
      expect(a.total).toBe(4556)
   })

   test('ข้อ 2 + ข้อ 3 แยกบรรทัด (เลาขวัญ → บางนางแท่น กาญจนบุรีเบิกไม่ได้ / เมืองกาญจนบุรี → โลตัส ใกล้กว่า)', () => {
      const items = (origin, vehicleType, day) =>
         roundTrip(origin, vehicleType, activityIds(day)).lines.filter(l => l.no === 2 || l.no === 3).map(l => l.amount)
      const lao = originOf('กาญจนบุรี', 'เลาขวัญ')
      // เดิมข้อ 3 = 66 / 205 / 157 — กติกา 9 ธ.ค. 69 กาญจนบุรีเบิกค่าวิ่งไกลขึ้นไม่ได้
      expect([items(lao, VAN, 9), items(lao, AIR2, 9), items(lao, AIR1, 9)]).toEqual([[295, 0], [920, 0], [701, 0]])
      const kan = originOf('กาญจนบุรี', 'เมืองกาญจนบุรี')
      expect(items(kan, VAN, 5)).toEqual([0, 0])     // 99 × 41 < 145 × 33
      expect(items(kan, VAN, 9)).toEqual([85, 0])    // (127 × 41 − 145 × 33) × 2 ÷ 10 = 84.4
   })

   test('พื้นที่จัดงานจังหวัดเดียวกับจุดออกรถ + 1 กิจกรรม: ราคากลางไม่เกิน ตู้ 2,000 / บัส 6,000 ไม่มีข้อ 2', () => {
      const amounts = r => r.lines.map(l => [l.no, l.amount])
      const sp = originOf('สุพรรณบุรี', 'สองพี่น้อง')
      const np = originOf('นครปฐม', 'เมืองนครปฐม')
      expect(amounts(roundTrip(sp, VAN, activityIds(5)))).toEqual([[1, 2000], [2, 0], [3, 0]])   // โลตัสแลนด์
      expect(roundTrip(sp, VAN, activityIds(5)).lines[1].formula).toContain('จังหวัดเดียวกับพื้นที่จัดงาน')
      expect(roundTrip(sp, VAN, activityIds(6, 'ตักบาตร')).total).toBe(2000)
      expect(roundTrip(sp, AIR2, activityIds(5)).total).toBe(6000)
      // ราคากลางเดิมต่ำกว่า 6,000 ใช้ราคาเดิม (ผู้ขอ 2026-12-15)
      expect(roundTrip(np, FAN, activityIds(9)).total).toBe(4500)                               // บางนางแท่น
      expect(roundTrip(np, AIR1, activityIds(9)).total).toBe(5000)
      expect(roundTrip(np, AIR2, activityIds(9)).total).toBe(6000)
      expect(roundTrip(sp, FAN, activityIds(5)).total).toBe(5500)
      expect(roundTrip(np, VAN, activityIds(21)).total).toBe(2000)                              // บางปลา
      // 2 กิจกรรม / จังหวัดไม่ตรง → ปกติ
      expect(amounts(roundTrip(sp, VAN, activityIds(6)))).toEqual([[1, 2500], [2, 71], [3, 0], [6, 500]])
      expect(roundTrip(sp, VAN, activityIds(6, 'ต้อนรับ')).total).toBe(2571)                    // บางนางแท่น = นครปฐม
      expect(roundTrip(np, VAN, activityIds(5)).total).toBe(2200)                              // โลตัส 60 × 41 < วัด 99.8 × 33 → ไม่มีข้อ 2
      // พักค้างไม่เกี่ยว
      expect(overnight(np, VAN, 'r09').lines.find(l => l.no === 1).amount).toBe(2200)
   })

   test('จังหวัดนอก 7 จังหวัด: ข้อ 2 คิดจากระยะมาวัดอย่างเดียว แม้พื้นที่จัดงานใกล้กว่ามาก (ผู้ขอ 2026-12-15)', () => {
      const bad = []
      for (const o of origins.filter(x => !FUEL_DIFF_PROVINCES.includes(x.province) && x.toWat !== null)) for (const v of VEHICLES) {
         const km = o.prices[v] > (v === VAN ? 3500 : 13000) ? Math.min(o.toWat, 220) : o.toWat
         const want = Math.ceil(km * 2 / DHAMMAYATRA_FUEL_RATES[v] * 8)
         for (const d of [5, 9, 12, 16, 21]) {
            const two = roundTrip(o, v, activityIds(d)).lines[1]
            if (two.formula.includes('จังหวัดเดียวกับพื้นที่จัดงาน')) continue
            if (two.amount !== want) bad.push(`${o.province}/${o.amphur} ${v} ${d}: ${two.amount} ≠ ${want}`)
         }
      }
      expect(bad).toEqual([])
   })

   test('7 จังหวัด: ข้อ 2 = ค่าน้ำมันไปพื้นที่จัดงาน × 41 − มาวัด × 33 · ข้อ 3 = 0 กันจ่ายซ้ำ (ผู้ขอ 2026-12-15)', () => {
      expect([...FUEL_DIFF_PROVINCES].sort()).toEqual(
         ['กาญจนบุรี', 'เพชรบุรี', 'ราชบุรี', 'สมุทรสงคราม', 'สมุทรสาคร', 'นครปฐม', 'สุพรรณบุรี'].sort())
      const days = { 5: 'lotusland', 9: 'bangnangtaen', 12: 'lotusland', 16: 'watbotbon', 21: 'bangpla' }
      const bad = []
      let checked = 0
      for (const o of origins.filter(x => FUEL_DIFF_PROVINCES.includes(x.province))) for (const v of VEHICLES) {
         for (const [d, col] of Object.entries(days)) {
            const [, two, three] = roundTrip(o, v, activityIds(Number(d))).lines
            if (two.formula.includes('จังหวัดเดียวกับพื้นที่จัดงาน')) continue
            const diff = (o[col] * 41 - o.toWat * 33) * 2 / DHAMMAYATRA_FUEL_RATES[v]
            const want = Math.max(0, Math.ceil(Math.round(diff * 1e6) / 1e6))
            checked++
            if (two.amount !== want || three.amount !== 0) bad.push(`${o.province}/${o.amphur} ${v} ${d}: ${two.amount} ≠ ${want}`)
         }
      }
      expect(bad).toEqual([])
      expect(checked).toBeGreaterThan(700)
      // ติดลบ = 0 พร้อมเหตุผล
      expect(roundTrip(originOf('กาญจนบุรี', 'เมืองกาญจนบุรี'), VAN, activityIds(5)).lines[1].formula).toContain('น้อยกว่าค่าน้ำมันมาวัดพระธรรมกาย')
      // กิจกรรมที่วัด / ถนนสีขาว และพักค้าง คิดแบบเดิม (ทองผาภูมิ มาวัด 292 กม.)
      const tp = originOf('กาญจนบุรี', 'ทองผาภูมิ')
      expect([2, 24, 30].map(d => roundTrip(tp, VAN, activityIds(d)).lines[1].amount)).toEqual([352, 468, 352])
      expect(overnight(tp, VAN, 'r09').lines[1].amount).toBe(468)
   })

   test('เลือกได้วันเดียว', () => {
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: [...activityIds(5), ...activityIds(9)] })).toMatch(/1 วัน/)
   })
})

test.describe('กติกาฉบับ 9 ธ.ค. 69', () => {
   const item = (r, no) => r.lines.find(l => l.no === no)

   test('ข้อ 5: ร่วม 2 กิจกรรม 17 ม.ค. ตู้ 300 / บัส 500 · วันอื่น 500 / 1,000', () => {
      const wk = originOf('เชียงราย', 'เวียงแก่น')
      for (const v of VEHICLES) {
         const [low, normal] = v === VAN ? [300, 500] : [500, 1000]
         expect([6, 10, 13, 17].map(d => item(roundTrip(CHAINAT, v, activityIds(d)), 6).amount)).toEqual([normal, normal, normal, low])
         expect(['r05', 'r09', 'r12', 'r16'].map(id => item(overnight(wk, v, id), 6).amount)).toEqual([normal, normal, normal, low])
      }
      expect(item(roundTrip(CHAINAT, VAN, activityIds(17)), 6).formula).toBe('300 บาท (17 ม.ค. 70)')
   })

   test('ข้อ 6: จังหวัดที่เบิกค่าวิ่งไกลขึ้นไม่ได้ ทุกจุด ทั้งไป-กลับและพักค้าง', () => {
      const lotus = ['ชัยนาท', 'นครปฐม', 'สมุทรสงคราม', 'ราชบุรี', 'เพชรบุรี', 'สุพรรณบุรี', 'กาญจนบุรี', 'นครสวรรค์', 'อุทัยธานี']
      const nang = ['นครปฐม', 'สมุทรสงคราม', 'สมุทรสาคร', 'ราชบุรี', 'เพชรบุรี', 'กาญจนบุรี']
      const botPla = [...nang, 'สุพรรณบุรี']
      const cases = [[lotus, [3, 5, 12], ['r05', 'r12']], [nang, [9], ['r09']], [botPla, [16, 21, 22], ['r16']]]
      for (const [provinces, days, rounds] of cases) {
         for (const o of origins.filter(x => provinces.includes(x.province))) {
            for (const d of days) expect(item(roundTrip(o, AIR2, activityIds(d)), 3).amount).toBe(0)
            for (const id of rounds) {
               expect(item(overnight(o, AIR2, id), 3).amount).toBe(0)
               expect(item(overnight(o, AIR2, id), 5).amount).toBe(1000)   // ค่าวิ่งรถจากวัดยังได้
            }
         }
      }
   })

   test('จังหวัดนอกรายชื่อคิดตามเดิม', () => {
      // ตัวอย่างในกติกา: เมืองเพชรบูรณ์ รถตู้ รอบ 5–6 (กติกา 7,009 ที่ราคา 39.99)
      expect(overnight(originOf('เพชรบูรณ์', 'เมืองเพชรบูรณ์'), VAN, 'r05').total).toBe(7085)
   })
})

test.describe('พักค้าง (ราคา 41)', () => {
   test('รอบปกติ ชัยนาท/เนินขาม รถตู้', () => {
      expect(overnight(CHAINAT, VAN, 'r05').total).toBe(5760)   // ชัยนาทเบิกค่าวิ่งไกลขึ้นที่โลตัสไม่ได้
      expect(overnight(CHAINAT, VAN, 'r09').total).toBe(6228)
      expect(overnight(CHAINAT, VAN, 'r12').total).toBe(5760)
      expect(overnight(CHAINAT, VAN, 'r16').total).toBe(5827)
      expect(overnight(CHAINAT, VAN, 'r30').total).toBe(4760)
   })

   test('รอบ 30–31 ไม่มีค่าวิ่งรถจากวัด (ถนนสีขาว)', () => {
      expect(overnight(CHAINAT, VAN, 'r30').lines.map(l => l.no)).not.toContain(5)
   })

   test('เชียงราย/เวียงแก่น บัสแอร์2 รอบ 5–6', () => {
      expect(overnight(originOf('เชียงราย', 'เวียงแก่น'), AIR2, 'r05').total).toBe(47771)
   })

   test('รอบ 1–3 ติ๊กกิจกรรม (ผู้ขอ 2026-12-20: 1+2 · 1+2+3 · 2+3)', () => {
      expect(overnightTicked(CHAINAT, VAN, 'r01', [2, 3])).toMatchObject({ error: null, total: 5260, nights: 1 })   // ราคากลางปกติเหมือนเดิม
      expect(overnightTicked(CHAINAT, VAN, 'r01', [1, 2])).toMatchObject({ error: null, nights: 1 })
      expect(overnightTicked(CHAINAT, VAN, 'r01', [1, 2, 3])).toMatchObject({ error: null, nights: 2 })
      for (const ds of [[1], [2], [3], [1, 3]]) {
         expect(overnightTicked(CHAINAT, VAN, 'r01', ds).error, `{${ds}}`).not.toBeNull()
      }
      // ผู้ขอแก้รอบ 2 (2026-12-20): 1+2 ใช้อัตรางานบุญเฉพาะเมื่อราคากลางเกิน ตู้ 3,500 / บัส 13,000 · 1+2+3 และ 2+3 ราคากลางปกติ
      // (2026-12-24 เคยเปลี่ยนเป็นทุกราคากลาง แล้วผู้ขอสั่งให้กลับเป็นแบบนี้)
      const l1 = (o, v, ds) => overnightTicked(o, v, 'r01', ds).lines.find(l => l.no === 1).amount
      expect(l1(CHAINAT, VAN, [1, 2])).toBe(CHAINAT.prices[VAN])   // 3,500 ไม่เกิน → ราคากลาง
      for (const o of origins) {
         for (const v of VEHICLES) {
            const std = o.prices[v]
            if (!Number.isFinite(std)) continue
            const over = std > (v === VAN ? 3500 : 13000)
            const boon = v === VAN ? Math.min(Math.round(o.prices[AIR2] / 5), 4000) : Math.min(std, 14000)
            const tag = `${o.province}/${o.amphur} ${v}`
            expect(l1(o, v, [1, 2]), tag).toBe(over && Number.isFinite(boon) ? boon : std)
            const fuel12 = overnightTicked(o, v, 'r01', [1, 2]).lines.find(l => l.no === 2)
            if (over && Number.isFinite(boon)) expect(fuel12.amount, tag).toBe(0)   // ใช้อัตรางานบุญ → ไม่มีค่าน้ำมันที่เพิ่มขึ้น
            expect(l1(o, v, [1, 2, 3]), tag).toBe(std)
            expect(l1(o, v, [2, 3]), tag).toBe(std)
         }
      }
      // 1+2 อยู่ในวัดทั้งสองวัน → ไม่มีข้อ 5 · 1+2+3 มีโลตัสแลนด์ → มีข้อ 5
      expect(overnightTicked(CHAINAT, VAN, 'r01', [1, 2]).lines.map(l => l.no)).not.toContain(5)
      expect(overnightTicked(CHAINAT, VAN, 'r01', [1, 2, 3]).lines.map(l => l.no)).toContain(5)
   })

   test('รอบ 21–24 ติ๊กกิจกรรม', () => {
      expect(overnightTicked(CHAINAT, VAN, 'r21', [21, 22])).toMatchObject({ error: null, total: 5539, nights: 1 })
      expect(overnightTicked(CHAINAT, VAN, 'r21', [21, 22, 24])).toMatchObject({ error: null, total: 7539, nights: 3 })
      // 21 และ 22 บังคับทั้งสองวัน (ผู้ขอ 2026-12-16)
      for (const ds of [[21], [22], [21, 24], [22, 24]]) {
         expect(overnightTicked(CHAINAT, VAN, 'r21', ds).error, `{${ds}}`).not.toBeNull()
      }
   })

   test('ค่าพักค้างบอกวันพัก 23 ม.ค.', () => {
      const r = overnightTicked(CHAINAT, VAN, 'r21', [21, 22, 24])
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
   test('6 จุดบนเกาะไม่มีข้อมูลระยะทาง → แสดงเป็น 0 ยอดครบ', () => {
      const islands = ['เกาะสีชัง', 'เกาะกูด', 'เกาะช้าง', 'เกาะลันตา', 'เกาะยาว', 'เกาะสมุย']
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

   test('สุราษฎร์ธานี/บ้านตาขุน ระยะไปพื้นที่จัดงานที่ผู้ขอส่งมา 2026-12-15', () => {
      const o = originOf('สุราษฎร์ธานี', 'บ้านตาขุน') // มาวัด 725 · โลตัส 704 บางนางแท่น 674 โบสถ์บน 677 บางปลา 685
      const item3 = r => r.lines.find(l => l.no === 3).amount
      expect(['r05', 'r09', 'r12', 'r16'].map(id => item3(overnight(o, VAN, id)))).toEqual([292, 111, 292, 21])
      expect(item3(overnightTicked(o, VAN, 'r21', [21, 22]))).toBe(115)  // (685 + 68 − 725) ÷ 10 × 41
      expect(overnight(o, VAN, 'r05').total).toBe(12952)
      expect(overnight(o, AIR2, 'r05').total).toBe(45535)
   })

   test('ระยะทาง 4 จุดที่แก้จากค่าพิมพ์ผิด (ผู้ขอ 2026-12-15)', () => {
      const item3 = r => r.lines.find(l => l.no === 3).amount
      expect(item3(overnight(originOf('เชียงราย', 'พาน'), VAN, 'r16'))).toBe(365)                       // (744 + 53 − 708) ÷ 10 × 41
      expect(item3(overnight(originOf('มหาสารคาม', 'บรบือ'), VAN, 'r16'))).toBe(423)                    // (451 + 53 − 401)
      expect(item3(overnight(originOf('ปัตตานี', 'แม่ลาน'), VAN, 'r05'))).toBe(308)                      // (1082 + 92 − 1099)
      expect(item3(overnight(originOf('ปัตตานี', 'แม่ลาน'), VAN, 'r12'))).toBe(308)
      expect(item3(overnightTicked(originOf('ลำปาง', 'เมืองลำปาง'), VAN, 'r21', [21, 22]))).toBe(328)   // (578 + 68 − 566)
   })

   test('ระยะทางที่แก้จากค่าพิมพ์ผิด ชุดที่ 2 (ผู้ขอ 2026-12-15)', () => {
      const item = (r, no) => r.lines.find(l => l.no === no).amount
      expect(item(overnight(originOf('เพชรบูรณ์', 'วิเชียรบุรี'), VAN, 'r05'), 3)).toBe(570)   // (259 + 92 − 212) ÷ 10 × 41 = 569.9
      expect(item(overnight(originOf('ขอนแก่น', 'หนองนาคำ'), VAN, 'r16'), 3)).toBe(394)       // (469 + 53 − 426) = 96 → 393.6
      expect(item(overnight(originOf('อุบลราชธานี', 'สำโรง'), VAN, 'r09'), 3)).toBe(599)      // (601 + 78 − 533) = 146 → 598.6
      expect(item(overnight(originOf('อุบลราชธานี', 'สำโรง'), VAN, 'r16'), 3)).toBe(398)      // (577 + 53 − 533) = 97 → 397.7
      expect(item(roundTrip(originOf('กาญจนบุรี', 'ไทรโยค'), VAN, activityIds(5)), 2)).toBe(0) // 120 × 41 < 198 × 33
   })

   test('รถบัสพัดลม 5.2 กม./ลิตร ทั้งหน้าธรรมยาตราและหน้า /', () => {
      expect(DHAMMAYATRA_FUEL_RATES[FAN]).toBe(5.2)
      expect(FUEL_RATES[FAN]).toBe(5.2)
      expect(roundTrip(CHAINAT, FAN, activityIds(6)).total).toBe(9567)
      const on = overnight(CHAINAT, FAN, 'r05')
      expect(on.total).toBe(12999)
      expect(on.lines.find(l => l.no === 2).formula).toContain('÷ 5.2 กม./ลิตร')
   })
})

test.describe('ติ๊กกิจกรรมพักค้าง (ติ๊กอัตโนมัติ + ชุดที่ใช้ได้)', () => {
   const days = ds => ds.map(jan)
   const click = (roundId, cur, day, checked) => toggleChoiceDate(findRound(roundId), days(cur), jan(day), checked)

   test('รอบ 1–3', () => {
      expect(click('r01', [], 1, true)).toEqual(days([1, 2]))
      expect(click('r01', [], 2, true)).toEqual(days([2, 3]))
      expect(click('r01', [], 3, true)).toEqual(days([2, 3]))
      expect(click('r01', [2, 3], 1, true)).toEqual(days([1, 2, 3]))
      expect(click('r01', [1, 2], 3, true)).toEqual(days([1, 2, 3]))
      expect(click('r01', [1, 2, 3], 1, false)).toEqual(days([2, 3]))
      expect(click('r01', [1, 2, 3], 3, false)).toEqual(days([1, 2]))
      expect(click('r01', [1, 2, 3], 2, false)).toEqual([])   // เหลือ 1+3 ใช้ไม่ได้ → ล้าง
      expect(click('r01', [1, 2], 2, false)).toEqual([])
      expect(click('r01', [2, 3], 3, false)).toEqual([])
   })

   test('รอบ 21–24', () => {
      expect(click('r21', [], 21, true)).toEqual(days([21, 22]))
      expect(click('r21', [], 22, true)).toEqual(days([21, 22]))
      expect(click('r21', [], 24, true)).toEqual(days([24]))  // ไป-กลับ หน้าจอบอกให้เลือกไป-กลับ
      expect(click('r21', [24], 21, true)).toEqual(days([21, 22, 24]))
      expect(click('r21', [24], 22, true)).toEqual(days([21, 22, 24]))
      expect(click('r21', [21, 22], 24, true)).toEqual(days([21, 22, 24]))
      expect(click('r21', [21, 22, 24], 24, false)).toEqual(days([21, 22]))
      expect(click('r21', [21, 22], 21, false)).toEqual([])   // 21 และ 22 บังคับทั้งคู่
      expect(click('r21', [21, 22], 22, false)).toEqual([])
      expect(click('r21', [21, 22, 24], 21, false)).toEqual(days([24]))
      expect(click('r21', [21, 22, 24], 22, false)).toEqual(days([24]))
   })

   test('กดอะไรก็ได้จากทุกสถานะ ผลต้องเป็นชุดที่ใช้ได้ ชุดไป-กลับ หรือว่าง', () => {
      for (const id of ['r01', 'r21']) {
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
      expect(eligibilityOf(originOf('สุพรรณบุรี', 'สองพี่น้อง'))).toBe('choose') // ทุกจังหวัดพักค้างได้ (2026-12-20)
      expect(eligibilityOf(CHAINAT)).toBe('choose')
      expect(eligibilityOf(originOf('เชียงราย', 'เวียงแก่น'))).toBe('limited')
      // กาญจนบุรีเลือกได้ทั้งสองแบบทุกอำเภอแล้ว (2026-12-20)
      expect(eligibilityOf(originOf('กาญจนบุรี', 'เมืองกาญจนบุรี'))).toBe('choose')
      for (const a of ['ทองผาภูมิ', 'ศรีสวัสดิ์', 'สังขละบุรี']) {
         expect(eligibilityOf(originOf('กาญจนบุรี', a))).toBe('choose')
         expect(roundTripDaysFor(originOf('กาญจนบุรี', a))).toBeNull()
      }
   })

   test('จังหวัดพักค้างเท่านั้น ไป-กลับได้เฉพาะ 1 และ 24 ม.ค.', () => {
      const o = originOf('เชียงราย', 'เวียงแก่น')
      expect(roundTripDaysFor(o)).toEqual([jan(1), jan(24)])
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: activityIds(1), allowedDays: roundTripDaysFor(o) })).toBeNull()
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: activityIds(2), allowedDays: roundTripDaysFor(o) })).not.toBeNull()
      expect(validateSelection({ mode: MODE_ROUND_TRIP, activityIds: activityIds(24), allowedDays: roundTripDaysFor(o) })).toBeNull()
   })
})

test.describe('อัตรางานบุญ 1 ม.ค. (ผู้ขอ 2026-12-20)', () => {
   test('ไป-กลับ 1 ม.ค. ข้อ 1 = อัตรางานบุญ ทุกจุด × รถ', () => {
      for (const o of origins) {
         for (const v of VEHICLES) {
            const l1 = roundTrip(o, v, activityIds(1)).lines.find(l => l.no === 1)
            const base = v === VAN ? o.prices[AIR2] : o.prices[v]
            if (!Number.isFinite(base)) { expect(l1.amount).toBeNull(); continue }
            const want = v === VAN ? Math.min(Math.round(base / 5), 4000) : Math.min(base, 14000)
            expect(l1.amount, `${o.province}/${o.amphur} ${v}`).toBe(want)
         }
      }
   })

   test('ไป-กลับ 1 ม.ค. ไม่มีค่าน้ำมันที่เพิ่มขึ้น (ผู้ขอ 2026-12-20) และข้อ 3 = 0 (จัดที่วัด)', () => {
      const o = originOf('เชียงราย', 'เวียงแก่น')
      const r = roundTrip(o, AIR2, activityIds(1))
      for (const x of origins) for (const v of VEHICLES) expect(roundTrip(x, v, activityIds(1)).lines.find(l => l.no === 2).amount).toBe(0)
      expect(r.lines.find(l => l.no === 3).amount).toBe(0)
      expect(r.lines.find(l => l.no === 1).amount).toBe(14000)   // ราคากลางบัสแอร์ 2 ชั้นเวียงแก่นเกิน 14,000
   })

   test('วันอื่นไม่เปลี่ยน', () => {
      expect(roundTrip(CHAINAT, VAN, activityIds(2)).lines.find(l => l.no === 1).amount).toBe(CHAINAT.prices[VAN])
   })
})

test('พักค้าง 1+2 ข้อความราคากลางตามผู้ขอ (กระบี่/เมืองกระบี่ ตู้)', () => {
   const o = originOf('กระบี่', 'เมืองกระบี่')
   const r = overnightTicked(o, VAN, 'r01', [1, 2])
   expect(r.lines[0].formula).toBe(`ราคากลาง ${o.prices[VAN].toLocaleString('th-TH')} บาท เกิน 3,500 บาท • เบิกได้อัตรางานบุญบูชาข้าวพระ คือ 4,000 บาท`)
   expect(r.lines.find(l => l.no === 2).amount).toBe(0)
})
