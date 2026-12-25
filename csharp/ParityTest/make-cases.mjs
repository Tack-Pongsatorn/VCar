// สร้างชุดทดสอบเทียบผล JS ↔ C# — รัน: node csharp/ParityTest/make-cases.mjs <ไฟล์ผลลัพธ์.jsonl>
// แต่ละบรรทัด = 1 กรณี พร้อมผลที่ฝั่ง JS คำนวณได้ (exp) แล้ว ParityTest (C#) คำนวณซ้ำและเทียบ
import { createWriteStream } from 'node:fs'
import { createHash } from 'node:crypto'
import priceRows from '../../src/stores/dhammayatraStandardPrice.js'
import distanceRows from '../../src/stores/dhammayatraDistance.js'
import { VEHICLE_TYPES } from '../../src/utils/fuel.js'
import { BOOKABLE_ACTIVITIES, OVERNIGHT_ROUNDS, ROUND_TRIP_OPEN_DAYS, FIXED_FUEL_PRICE } from '../../src/config/dhammayatra.js'
import * as F from '../../src/utils/dhammayatraFare.js'

const out = createWriteStream(process.argv[2])
let count = 0
const emit = c => { out.write(JSON.stringify(c) + '\n'); count++ }

const origins = F.buildOrigins(priceRows, distanceRows)
const sha1 = s => createHash('sha1').update(s, 'utf8').digest('hex')
const lineText = l => [l.no, l.label, l.amount === null ? 'null' : String(l.amount), l.formula, !!l.noData, !!l.quietZero].join('|')

function calc(o, vt, mode, ids, round, start, end, fp) {
   const r = F.calculateFare({ origin: origins[o], vehicleType: vt, fuelPrice: fp, mode, activityIds: ids, roundId: round, roundStartDay: start, roundEndDay: end })
   emit({
      k: 'calc', o, vt, mode, ids, round, start, end, fp,
      exp: {
         total: r.total, complete: r.complete, sp: r.standardPrice, trips: r.trips, nights: r.nights, ac: r.activityCount,
         stay: r.stayDays.join(','), days: r.days.map(d => d.date + ':' + d.activities.map(a => a.id).join('+')).join(','),
         elig: r.eligibility, amounts: r.lines.map(l => `${l.no}:${l.amount}`).join(','),
         h: sha1(r.lines.map(lineText).join('\n')), text: r.lines.map(lineText).join('\n'),
      },
   })
}

const byDate = new Map()
BOOKABLE_ACTIVITIES.forEach(a => { if (!byDate.has(a.date)) byDate.set(a.date, []); byDate.get(a.date).push(a.id) })
const rtSelections = [
   ...BOOKABLE_ACTIVITIES.map(a => [a.id]),
   ...[...byDate.values()].filter(ids => ids.length > 1),
   [], // ไม่ได้ติ๊ก
]

origins.forEach((_, o) => {
   VEHICLE_TYPES.forEach(vt => {
      rtSelections.forEach(ids => calc(o, vt, F.MODE_ROUND_TRIP, ids, null, null, null, FIXED_FUEL_PRICE))
      OVERNIGHT_ROUNDS.forEach(round => {
         if (!round.stays.length) {
            calc(o, vt, F.MODE_OVERNIGHT, [], round.id, null, null, FIXED_FUEL_PRICE)
            return
         }
         const choices = F.roundChoiceActivities(round)
         round.choiceSets.forEach(set => {
            const ids = choices.filter(a => set.includes(a.date)).map(a => a.id)
            const st = F.roundStayForDates(round, set)
            calc(o, vt, F.MODE_OVERNIGHT, ids, round.id, st.start, st.end, FIXED_FUEL_PRICE)
         })
      })
      if (o % 10 === 0) {
         // ราคาน้ำมันอื่น / ยังไม่ได้ราคา / ราคาต่ำกว่าฐาน
         calc(o, vt, F.MODE_OVERNIGHT, [], 'r05', null, null, null)
         calc(o, vt, F.MODE_OVERNIGHT, [], 'r09', null, null, 39.99)
         calc(o, vt, F.MODE_OVERNIGHT, [], 'r16', null, null, 30)
         calc(o, vt, F.MODE_OVERNIGHT, ['a01', 'a02'], 'r01', '2027-01-01', '2027-01-02', 40.79)
         calc(o, vt, F.MODE_OVERNIGHT, ['a02', 'a03'], 'r01', null, null, FIXED_FUEL_PRICE) // ไม่ส่งช่วงวัน
         calc(o, vt, F.MODE_OVERNIGHT, [], 'r05', '2027-01-04', '2027-01-07', FIXED_FUEL_PRICE) // วันนอกตัวเลือก
         calc(o, vt, F.MODE_ROUND_TRIP, ['a05', 'a07'], null, null, null, FIXED_FUEL_PRICE) // 2 วัน
         calc(o, vt, F.MODE_ROUND_TRIP, ['a05', 'a05', 'zzz'], null, null, null, FIXED_FUEL_PRICE)
      }
   })
   emit({ k: 'elig', o, exp: F.eligibilityOf(origins[o]), days: (F.roundTripDaysFor(origins[o]) || []).join(',') })
})

// ติ๊ก / เอาติ๊กออก ทุกสถานะ ของรอบที่มี stays
const subsets = arr => arr.reduce((acc, x) => acc.concat(acc.map(s => [...s, x])), [[]])
OVERNIGHT_ROUNDS.filter(r => r.stays.length).forEach(round => {
   const dates = [...new Set(F.roundChoiceActivities(round).map(a => a.date))]
   subsets(dates).forEach(cur => {
      emit({ k: 'stay', round: round.id, dates: cur, exp: (s => (s ? `${s.start}|${s.end}` : null))(F.roundStayForDates(round, cur)) })
      emit({ k: 'valid', round: round.id, dates: cur, exp: F.isValidChoiceSet(round, cur), rt: F.isRoundTripChoiceSet(round, cur) })
      dates.forEach(d => [true, false].forEach(checked => {
         emit({ k: 'toggle', round: round.id, cur, date: d, checked, exp: F.toggleChoiceDate(round, cur, d, checked) })
      }))
   })
   subsets(F.roundChoiceActivities(round).map(a => a.id)).forEach(ids => {
      emit({ k: 'cdates', round: round.id, ids, exp: F.choiceDates(round, ids) })
   })
})

// ตรวจการเลือก
const allIds = BOOKABLE_ACTIVITIES.map(a => a.id)
const rtIdSets = [[], ['zzz'], ...allIds.map(id => [id]), ['a05', 'a06'], ['a05', 'a07'], ['a01', 'a18'], ['a18'], allIds]
for (const allowed of [null, ROUND_TRIP_OPEN_DAYS]) {
   rtIdSets.forEach(ids => emit({ k: 'validate', mode: F.MODE_ROUND_TRIP, ids, round: null, start: null, end: null, allowed,
      exp: F.validateSelection({ mode: F.MODE_ROUND_TRIP, activityIds: ids, allowedDays: allowed }) }))
}
emit({ k: 'validate', mode: null, ids: [], round: null, start: null, end: null, allowed: null, exp: F.validateSelection({ mode: null }) })
const dayOpts = [null, '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06', '2027-01-21', '2027-01-22', '2027-01-24']
for (const round of [null, 'xx', ...OVERNIGHT_ROUNDS.map(r => r.id)]) {
   for (const start of dayOpts) for (const end of dayOpts) {
      for (const ids of [[], ['a01'], ['a02', 'a03'], ['a01', 'a02'], ['a16', 'a17'], ['a18'], ['a16', 'a17', 'a18']]) {
         emit({ k: 'validate', mode: F.MODE_OVERNIGHT, ids, round, start, end, allowed: null,
            exp: F.validateSelection({ mode: F.MODE_OVERNIGHT, activityIds: ids, roundId: round, roundStartDay: start, roundEndDay: end }) })
      }
   }
}

// วันที่ไทย + ตัวเลข
for (let d = 1; d <= 31; d++) emit({ k: 'date', iso: `2027-01-${String(d).padStart(2, '0')}`, exp: F.formatThaiDate(`2027-01-${String(d).padStart(2, '0')}`) })
emit({ k: 'date', iso: '2026-12-31', exp: F.formatThaiDate('2026-12-31') })
const fmt = n => Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })
const nums = [0, 1, 1.005, 2.675, 1234.565, 0.125, 1e-7, 123456789.995, 1583.6, 1069.2, 5.2, 40.79, 39.99, -3.5]
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let i = 0; i < 5000; i++) nums.push(Math.round(rnd() * 900) * 2 / [10, 5.2, 4.2, 3.2][i % 4] * [41, 33, 39.99][i % 3])
nums.forEach(n => emit({ k: 'fmt', n, exp: fmt(n) }))

out.end(() => console.log(`เขียน ${count} กรณี`))
