<template>
   <div class="dy">
      <header class="dy-header">
         <div class="dy-wrap">
            <p class="dy-badge">งาน{{ LEAD_PARTS[0] }}</p>
            <!-- แบ่งคำเป็นก้อน ให้จอแคบตัดบรรทัดตรงรอยต่อ ไม่เหลือ "ได้" ตกบรรทัดเดียว -->
            <h1 class="dy-title"><span class="dy-keep">คำนวณค่ารถ</span><span class="dy-keep">ที่เบิกได้</span></h1>
            <p class="dy-lead">{{ LEAD_PARTS[1] }}</p>
         </div>
      </header>

      <main class="dy-wrap dy-main">
         <!-- 1. จุดออกรถ -->
         <section class="dy-step" :class="{ 'is-done': origin }">
            <h2 class="dy-step__title">
               <span class="dy-step__no" aria-hidden="true">
                  <i v-if="origin" class="mdi mdi-check"></i><template v-else>1</template>
               </span>
               จุดออกรถ
            </h2>

            <label class="dy-field">
               <span class="dy-field__label">จังหวัด</span>
               <span class="dy-select">
                  <select v-model="provinceSelect">
                     <option :value="null" disabled>แตะเพื่อเลือกจังหวัด</option>
                     <option v-for="p in provinces" :key="p" :value="p">{{ p }}</option>
                  </select>
                  <i class="mdi mdi-chevron-down" aria-hidden="true"></i>
               </span>
            </label>

            <!-- กทม.: ช่องนี้รวมจุดออกรถทุกเขตไว้เลย ไม่ต้องเลือกเขตก่อนแล้วค่อยเลือกจุด -->
            <label v-if="provinceSelect && pointFirst" class="dy-field">
               <span class="dy-field__label">
                  เขต / จุดออกรถ <span class="dy-muted">({{ points.length }} จุด)</span>
               </span>
               <span class="dy-select">
                  <select v-model="pointKeySelect">
                     <option :value="null" disabled>แตะเพื่อเลือกจุดออกรถ</option>
                     <option v-for="p in points" :key="p.key" :value="p.key">{{ p.label }}</option>
                  </select>
                  <i class="mdi mdi-chevron-down" aria-hidden="true"></i>
               </span>
            </label>

            <!-- จังหวัดอื่น: เลือกอำเภอ แล้วถ้าอำเภอนั้นมีหลายจุดค่อยเลือกจุด (จุดเดียวเลือกให้อัตโนมัติ) -->
            <template v-if="provinceSelect && !pointFirst">
               <label class="dy-field">
                  <span class="dy-field__label">อำเภอ</span>
                  <span class="dy-select">
                     <select v-model="amphurSelect">
                        <option :value="null" disabled>แตะเพื่อเลือกอำเภอ</option>
                        <option v-for="a in amphurs" :key="a" :value="a">{{ a }}</option>
                     </select>
                     <i class="mdi mdi-chevron-down" aria-hidden="true"></i>
                  </span>
               </label>

               <label v-if="points.length > 1" class="dy-field">
                  <span class="dy-field__label">
                     จุดออกรถ <span class="dy-muted">(อำเภอนี้มี {{ points.length }} จุด)</span>
                  </span>
                  <span class="dy-select">
                     <select v-model="pointKeySelect">
                        <option :value="null" disabled>แตะเพื่อเลือกจุดออกรถ</option>
                        <option v-for="p in points" :key="p.key" :value="p.key">{{ p.label }}</option>
                     </select>
                     <i class="mdi mdi-chevron-down" aria-hidden="true"></i>
                  </span>
               </label>
            </template>
         </section>

         <!-- 2. ประเภทรถ -->
         <section class="dy-step" :class="{ 'is-done': vehicleTypeSelect, 'is-waiting': !origin }">
            <h2 class="dy-step__title">
               <span class="dy-step__no" aria-hidden="true">
                  <i v-if="vehicleTypeSelect" class="mdi mdi-check"></i><template v-else>2</template>
               </span>
               ประเภทรถ
            </h2>
            <p v-if="!origin" class="dy-hint">เลือกจุดออกรถในข้อ 1 ก่อน</p>
            <div v-else class="dy-options dy-options--grid" role="radiogroup" aria-label="ประเภทรถ">
               <label v-for="v in VEHICLE_TYPES" :key="v" class="dy-option"
                  :class="{ 'is-selected': vehicleTypeSelect === v }">
                  <input v-model="vehicleTypeSelect" type="radio" name="vehicle" :value="v" class="dy-sr">
                  <span class="dy-option__title">
                     <i class="mdi" :class="v === 'รถตู้' ? 'mdi-van-passenger' : 'mdi-bus'" aria-hidden="true"></i>
                     {{ vehicleLabel(v) }}
                  </span>
               </label>
            </div>
         </section>

         <!-- 3. รูปแบบการร่วมงาน -->
         <section class="dy-step" :class="{ 'is-done': effectiveMode, 'is-waiting': !vehicleTypeSelect }">
            <h2 class="dy-step__title">
               <span class="dy-step__no" aria-hidden="true">
                  <i v-if="effectiveMode" class="mdi mdi-check"></i><template v-else>3</template>
               </span>
               รูปแบบการร่วมกิจกรรม
            </h2>
            <p v-if="!origin || !vehicleTypeSelect" class="dy-hint">เลือกประเภทรถในข้อ 2 ก่อน</p>

            <div v-else-if="eligibility === 'roundTripOnly'" class="dy-note dy-note--info">
               <i class="mdi mdi-information-outline" aria-hidden="true"></i>
               <span>
                  จุดออกรถใน{{ origin.province }} ร่วมงานแบบ <strong>ไป-กลับ</strong> เท่านั้น
                  — เลือกกิจกรรมในข้อ 4
               </span>
            </div>

            <template v-else>
               <!-- ปุ่มซ้าย-ขวา ไม่มีคำอธิบาย (ผู้ขอ 2026-11-27 "ปรับให้เป็นปุ่ม ซ้ายขวา ... และไม่ต้องบอกรายละเอียดอะไร")
                    จังหวัดพักค้างเท่านั้นยังเลือกไป-กลับได้ แต่ข้อ 4 จะมีให้เลือกเฉพาะวันที่ใน ROUND_TRIP_OPEN_DAYS -->
               <div class="dy-options dy-options--pair" role="radiogroup" aria-label="รูปแบบการร่วมกิจกรรม">
                  <label class="dy-option dy-option--pair" :class="{ 'is-selected': modeSelect === MODE_ROUND_TRIP }">
                     <input v-model="modeSelect" type="radio" name="mode" :value="MODE_ROUND_TRIP" class="dy-sr">
                     <span class="dy-option__title">ไป-กลับ</span>
                  </label>
                  <label class="dy-option dy-option--pair" :class="{ 'is-selected': modeSelect === MODE_OVERNIGHT }">
                     <input v-model="modeSelect" type="radio" name="mode" :value="MODE_OVERNIGHT" class="dy-sr">
                     <span class="dy-option__title">พักค้าง</span>
                  </label>
               </div>
            </template>
         </section>

         <!-- 4. ไป-กลับ: เลือกกิจกรรมวันเดียว / พักค้าง: เลือกรอบพักค้าง -->
         <section class="dy-step" :class="{ 'is-done': result, 'is-waiting': !effectiveMode }">
            <h2 class="dy-step__title">
               <span class="dy-step__no" aria-hidden="true">
                  <i v-if="result" class="mdi mdi-check"></i><template v-else>4</template>
               </span>
               {{ effectiveMode === MODE_OVERNIGHT ? 'เลือกรอบพักค้าง' : 'วันที่มาร่วมกิจกรรม' }}
            </h2>
            <p v-if="!effectiveMode" class="dy-hint">เลือกรูปแบบการร่วมกิจกรรมในข้อ 3 ก่อน</p>

            <!-- พักค้าง: เลือกรอบ (ร่วมทุกกิจกรรมในวันที่พัก) -->
            <template v-else-if="effectiveMode === MODE_OVERNIGHT">
               <div class="dy-options" role="radiogroup" aria-label="รอบพักค้าง">
                  <template v-for="r in roundViews" :key="r.id">
                     <label class="dy-option" :class="{ 'is-selected': roundSelect === r.id }">
                        <input v-model="roundSelect" type="radio" name="round" :value="r.id" class="dy-sr">
                        <span class="dy-option__title">{{ r.title }}</span>
                        <span v-for="line in r.lines" :key="line.date" class="dy-option__desc dy-round__line">
                           <strong>{{ line.dateLabel }}</strong> {{ line.text }}
                        </span>
                        <span v-if="r.optionalNote" class="dy-option__desc dy-round__optional">{{ r.optionalNote }}</span>
                     </label>

                     <!-- คำถามวันที่ของรอบที่เลือก: ขึ้นต่อจากการ์ดรอบนั้นทันที (เดิมอยู่ท้ายรายการ 7 รอบ ผู้ใช้อาจไม่เลื่อนลงไปเห็น)
                          และต้องเลือกเอง ไม่มีค่าเริ่ม — ผู้ขอ: "มองไม่ชัดนึกว่าไม่ใช่หัวข้อ คนอาจจะลืมเลือกได้" -->
                     <div v-if="roundSelect === r.id && selectedRound.optionalBefore.length" class="dy-ask"
                        :class="{ 'is-pending': !effectiveRoundStart }">
                        <p id="dy-ask-start" class="dy-ask__title">มาถึงวัดวันไหน</p>
                        <p v-if="!effectiveRoundStart" class="dy-ask__hint">ยังไม่ได้เลือก — เลือก 1 ข้อ ระบบจึงจะคำนวณค่ารถให้</p>
                        <div class="dy-options" role="radiogroup" aria-labelledby="dy-ask-start">
                           <label v-for="st in roundStartOptionsView" :key="st.date" class="dy-option"
                              :class="{ 'is-selected': effectiveRoundStart === st.date }">
                              <input v-model="roundStartSelect" type="radio" name="round-start" :value="st.date" class="dy-sr">
                              <span class="dy-option__title">{{ st.title }}</span>
                              <span class="dy-option__desc">{{ st.desc }}</span>
                           </label>
                        </div>
                     </div>

                     <!-- รอบที่มี stays (2–3, 21–24): ติ๊กกิจกรรมที่มาร่วม เลือกได้หลายอัน แล้วระบบหาวันมาถึง/วันกลับเอง
                          (ผู้ขอ 2026-11-27: แบบเลือกช่วงวัน "ดูยาก" → "มาร่วมกิจกรรมอะไรของแต่ละวัน ก็เลือกได้หลายอัน") -->
                     <div v-if="roundSelect === r.id && selectedRound.stays.length" class="dy-ask"
                        :class="{ 'is-pending': !selectedStay || stayIsRoundTrip }">
                        <!-- หัวข้อ "มาร่วมกิจกรรมอะไร" เอาออกตามผู้ขอ 2026-11-27 — เก็บไว้ให้โปรแกรมอ่านจอเท่านั้น -->
                        <p id="dy-ask-stay" class="dy-sr">มาร่วมกิจกรรมอะไร</p>
                        <p v-if="stayIsRoundTrip" class="dy-ask__hint">
                           มาวันที่ {{ stayActivitySelect.length ? dayNum(choiceDates(selectedRound, stayActivitySelect)[0]) : '' }} ม.ค. วันเดียว เป็นแบบ <span class="dy-keep">ไป-กลับ</span> <span class="dy-keep">ไม่ใช่พักค้าง</span>
                           — เลือก "ไป-กลับ" ในข้อ 3
                        </p>
                        <p v-else-if="!selectedStay" class="dy-ask__hint">เลือกกิจกรรมที่ต้องการเข้าร่วม (เลือกได้หลายกิจกรรม)</p>
                        <div class="dy-ask__checks" role="group" aria-labelledby="dy-ask-stay">
                           <label v-for="a in stayChoicesView" :key="a.id" class="dy-check"
                              :class="{ 'is-selected': stayActivitySelect.includes(a.id) }">
                              <input type="checkbox" :value="a.id" class="dy-sr" :checked="stayActivitySelect.includes(a.id)"
                                 @change="toggleStayActivity(a, $event.target.checked)">
                              <span class="dy-check__box" aria-hidden="true"><i class="mdi mdi-check"></i></span>
                              <span class="dy-check__text">
                                 <span class="dy-check__desc dy-check__date">{{ a.dateLabel }}</span>
                                 <span class="dy-check__title">{{ a.name }}</span>
                                 <span v-if="a.place" class="dy-check__desc">{{ a.place }}</span>
                              </span>
                           </label>
                        </div>
                        <p v-if="selectedStay && !stayIsRoundTrip" class="dy-ask__result">
                           ร่วมกิจกรรมวันที่ {{ stayDaysText }} ม.ค. • พักค้าง {{ stayNights }} คืน
                        </p>
                     </div>

                     <!-- รอบที่อยู่ต่อได้: ถามว่าอยู่ถึงวันไหน (รอบ 21–22 ต่อถึง 24 ได้) -->
                     <div v-if="roundSelect === r.id && selectedRound.optionalAfter.length" class="dy-ask"
                        :class="{ 'is-pending': !effectiveRoundEnd }">
                        <p id="dy-ask-end" class="dy-ask__title">อยู่ถึงวันไหน</p>
                        <p v-if="!effectiveRoundEnd" class="dy-ask__hint">ยังไม่ได้เลือก — เลือก 1 ข้อ ระบบจึงจะคำนวณค่ารถให้</p>
                        <div class="dy-options" role="radiogroup" aria-labelledby="dy-ask-end">
                           <label v-for="(end, k) in roundEndOptionsView" :key="end.date" class="dy-option"
                              :class="{ 'is-selected': effectiveRoundEnd === end.date }">
                              <input v-model="roundEndSelect" type="radio" name="round-end" :value="end.date" class="dy-sr">
                              <span class="dy-option__title">{{ end.title }}</span>
                              <span class="dy-option__desc">{{ k === 0 ? 'มาเฉพาะวันที่บังคับ' : end.desc }}</span>
                           </label>
                        </div>
                     </div>
                  </template>
               </div>
            </template>

            <!-- ไป-กลับ: ติ๊กกิจกรรมได้วันเดียว -->
            <template v-else>
               <p class="dy-hint dy-hint--plain">
                  ร่วมงานแบบไป-กลับ เลือกได้ทีละ 1 วัน และในวันเดียวกันสามารถเลือกได้หลายกิจกรรม
               </p>
               <div v-for="day in scheduleByDay" :key="day.date" :id="`dy-day-${day.date}`" class="dy-day">
                  <p class="dy-day__date">
                     {{ formatFullDate(day.date) }}
                     <span v-if="DAY_NOTES[day.date]" class="dy-day__note">{{ DAY_NOTES[day.date] }}</span>
                  </p>
                  <label v-for="a in day.activities" :key="a.id" class="dy-check"
                     :class="{ 'is-selected': activitySelect.includes(a.id) }">
                     <input type="checkbox" :value="a.id" class="dy-sr" :checked="activitySelect.includes(a.id)"
                        @change="toggleActivity(a, $event.target.checked)">
                     <span class="dy-check__box" aria-hidden="true"><i class="mdi mdi-check"></i></span>
                     <span class="dy-check__text">
                        <span class="dy-check__title">{{ a.name }}</span>
                        <span class="dy-check__desc">{{ VENUES[a.venue] }}</span>
                     </span>
                  </label>
               </div>
            </template>

            <p v-if="selectionError" class="dy-note dy-note--error" role="alert">
               <i class="mdi mdi-alert-circle-outline" aria-hidden="true"></i>
               <span>{{ selectionError }}</span>
            </p>
         </section>

         <!-- ผลลัพธ์ -->
         <section v-if="result" ref="resultEl" class="dy-result" aria-live="polite">
            <h2 class="dy-result__heading">ค่ารถที่เบิกได้</h2>
            <p class="dy-total">
               <span class="dy-total__num">{{ money(result.total) }}</span>
               <span class="dy-total__unit">บาท</span>
            </p>
            <p v-if="!result.complete" class="dy-incomplete">
               ยอดนี้ยังไม่รวม{{ missingLabels }} เพราะไม่มีข้อมูล
            </p>
            <p class="dy-summary">{{ originLabel }} · {{ vehicleLabel(vehicleTypeSelect) }} · {{ modeSummary }}</p>

            <table class="dy-breakdown">
               <tbody>
                  <tr v-for="g in groups" :key="g.no">
                     <th scope="row">
                        {{ g.label }}
                        <span v-if="g.note" class="dy-breakdown__note">{{ g.note }}</span>
                     </th>
                     <td :class="{ 'is-missing': g.amount === null }">
                        {{ g.amount === null ? 'ไม่มีข้อมูล' : money(g.amount) }}
                     </td>
                  </tr>
               </tbody>
               <tfoot>
                  <tr>
                     <th scope="row">รวม</th>
                     <td>{{ money(result.total) }}</td>
                  </tr>
               </tfoot>
            </table>

            <details class="dy-details">
               <summary>
                  <span>ดูวิธีคำนวณ</span>
                  <i class="mdi mdi-chevron-down" aria-hidden="true"></i>
               </summary>
               <ol class="dy-details__list">
                  <li v-for="(line, i) in result.lines" :key="i">
                     <span class="dy-details__label">{{ line.label }}</span>
                     <span class="dy-details__formula">{{ line.formula }}</span>
                     <span class="dy-details__amount">{{ line.amount === null ? '—' : `${money(line.amount)} บาท` }}</span>
                  </li>
               </ol>
            </details>

            <p class="dy-source">
               คำนวณค่าน้ำมัน(ดีเซล) ที่ราคา {{ FIXED_FUEL_PRICE }} บาท/ลิตร
            </p>

            <button type="button" class="dy-btn dy-btn--ghost dy-btn--block" @click="resetAll">
               <i class="mdi mdi-restart" aria-hidden="true"></i> เริ่มคำนวณใหม่
            </button>
         </section>
      </main>

      <!-- แถบยอดรวมด้านล่าง: โชว์เมื่อคำนวณได้แล้วแต่ผลลัพธ์ยังไม่อยู่ในจอ -->
      <div v-if="result && !resultInView" class="dy-sticky">
         <div class="dy-wrap dy-sticky__inner">
            <span class="dy-sticky__text">ค่ารถที่เบิกได้ <strong>{{ money(result.total) }}</strong> บาท</span>
            <button type="button" class="dy-btn dy-btn--primary" @click="scrollToResult">ดูรายละเอียด</button>
         </div>
      </div>
   </div>
</template>

<script setup>
import {
   BOOKABLE_ACTIVITIES,
   DAY_NOTES,
   EXCLUDED_PROVINCES,
   FUEL_BASE_PRICE,
   OVERNIGHT_ROUNDS,
   POINT_FIRST_PROVINCES,
   ROUND_TRIP_FUEL_PRICE,
   FIXED_FUEL_PRICE,
   SCHEDULE_TITLE,
   VENUES,
   EXTRA_DAY_ACTIVITIES,
} from '@/config/dhammayatra'
import distances from '@/stores/dhammayatraDistance'
import standardPrices from '@/stores/dhammayatraStandardPrice'
import {
   MODE_OVERNIGHT,
   MODE_ROUND_TRIP,
   buildOrigins,
   calculateFare,
   eligibilityOf,
   isRestDay,
   roundTripDaysFor,
   findRound,
   findStandardPrice,
   roundEndOptions,
   roundStartOptions,
   roundStayDays,
   roundStayForDates,
   roundChoiceActivities,
   choiceDates,
   toggleChoiceDate,
   isRoundTripChoiceSet,
   validateSelection,
   OUT_OF_AREA_NAME,
} from '@/utils/dhammayatraFare'
import { VEHICLE_TYPES } from '@/utils/fuel'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const PAGE_TITLE = 'คำนวณค่ารถงานธรรมยาตรา'
// "ธรรมยาตราปีที่ 15" (ป้ายสีดาวเรือง) | "วันที่ 2–31 มกราคม 2570" (บรรทัดวันที่ใต้หัวเรื่อง)
const LEAD_PARTS = SCHEDULE_TITLE.split(/ (?=วันที่)/)

// ชื่อหัวข้อในตารางผลลัพธ์ (ตามเลขข้อในตัวคำนวณ) — ใช้คำที่ผู้ใช้อ่านเข้าใจ ไม่อ้างเลขข้อของเอกสาร
const GROUP_LABELS = {
   1: 'ราคากลาง',
   2: 'ค่าน้ำมันที่เพิ่มขึ้น',
   3: OUT_OF_AREA_NAME, // ใช้คำเดียวกับหน้าค่ารถใน mbus (ผู้ขอ 2026-12-16 — เดิม ค่าวิ่งไกลขึ้น)
   4: 'ค่าพักค้าง',
   5: 'ค่าวิ่งรถจากวัดพระธรรมกายไปพื้นที่จัดกิจกรรม',
   6: 'ค่าร่วมงาน 2 กิจกรรมในวันเดียว',
}
// ข้อที่วิธีคิดสั้นพอจะโชว์ใต้หัวข้อได้เลย (ข้อ 2, 3 ยาว ดูใน "วิธีคำนวณ")
// ข้อ 3 ที่เป็น 0 ก็ไม่โชว์คำอธิบายใต้หัวข้อ — ผู้ขอให้อธิบายใน "ดูวิธีคำนวณ" (2026-11-13)
const SHORT_FORMULA_GROUPS = [1, 4, 5, 6]


const provinceSelect = ref(null)
const amphurSelect = ref(null)
const pointKeySelect = ref(null)    // `${อำเภอ}|${จุดออกรถ}` — ชื่อจุดอย่างเดียวอาจซ้ำข้ามอำเภอได้
const vehicleTypeSelect = ref(null)
const modeSelect = ref(null)        // เลือกเองได้เมื่อราคากลางไม่เกินเกณฑ์ (หรือไม่มีราคากลาง)
const activitySelect = ref([])      // ไป-กลับ: id กิจกรรมที่ติ๊ก (วันเดียว)
const roundSelect = ref(null)       // พักค้าง: id รอบใน OVERNIGHT_ROUNDS
const roundStartSelect = ref(null)  // พักค้าง: มาถึงวันไหน (เฉพาะรอบที่มาก่อนได้; null = วันแรกที่บังคับ)
const roundEndSelect = ref(null)    // พักค้าง: อยู่ถึงวันไหน (เฉพาะรอบที่อยู่ต่อได้; null = วันสุดท้ายที่บังคับ)
const stayActivitySelect = ref([])  // พักค้าง: รอบที่มี stays — กิจกรรมที่ติ๊กในคำถาม "มาร่วมกิจกรรมอะไร"
const resultEl = ref(null)
const resultInView = ref(false)

// กทม. และปริมณฑล (EXCLUDED_PROVINCES) ไม่มีให้เลือก
const origins = buildOrigins(standardPrices, distances).filter(o => !EXCLUDED_PROVINCES.includes(o.province))

const byThai = (a, b) => a.localeCompare(b, 'th')
const provinces = [...new Set(origins.map(o => o.province))].sort(byThai)

const amphurs = computed(() => {
   if (!provinceSelect.value) return []
   return [...new Set(origins.filter(o => o.province === provinceSelect.value).map(o => o.amphur))].sort(byThai)
})

// จังหวัดใน POINT_FIRST_PROVINCES (กทม.): ช่องที่สองรวมจุดออกรถทุกเขต ไม่ต้องเลือกเขตก่อน
const pointFirst = computed(() => POINT_FIRST_PROVINCES.includes(provinceSelect.value))

const pointKey = (o) => `${o.amphur}|${o.point}`

// ชื่อจุดที่ไม่ได้บอกเขตไว้ (เช่น "สวนหลวง ร.9") เติมชื่อเขตต่อท้าย เพราะรายการรวมทุกเขต
function pointFirstLabel(o) {
   if (o.point.includes(o.amphur) || o.point.includes('เขต')) return o.point
   return `${o.point} (เขต${o.amphur})`
}

// กทม.: จุดออกรถทั้งจังหวัด / จังหวัดอื่น: จุดออกรถของอำเภอที่เลือก
const points = computed(() => {
   if (!provinceSelect.value) return []
   if (pointFirst.value) {
      return origins
         .filter(o => o.province === provinceSelect.value)
         .map(o => ({ key: pointKey(o), label: pointFirstLabel(o) }))
         .sort((a, b) => byThai(a.label, b.label))
   }
   if (!amphurSelect.value) return []
   return origins
      .filter(o => o.province === provinceSelect.value && o.amphur === amphurSelect.value)
      .map(o => ({ key: pointKey(o), label: o.point }))
      .sort((a, b) => byThai(a.label, b.label))
})

const origin = computed(() =>
   origins.find(o => o.province === provinceSelect.value && pointKey(o) === pointKeySelect.value) || null
)

const originLabel = computed(() => {
   if (!origin.value) return ''
   const { province, amphur, point } = origin.value
   return point === amphur ? `${province} / ${amphur}` : `${province} / ${amphur} / ${point}`
})


// ราคาน้ำมันตรึง FIXED_FUEL_PRICE (41) ทั้งไป-กลับและพักค้าง (ผู้ขอ 2026-12-15 เปลี่ยนจาก 40) — ไม่ดึงราคาบางจากแล้ว
const fuelPrice = computed(() => FIXED_FUEL_PRICE)

const standardPrice = computed(() =>
   origin.value && vehicleTypeSelect.value ? findStandardPrice(origin.value, vehicleTypeSelect.value) : null
)

const eligibility = computed(() =>
   origin.value && vehicleTypeSelect.value ? eligibilityOf(origin.value) : null
)

// รูปแบบที่ใช้คำนวณจริง — จังหวัดที่กำหนดไว้แบบเดียวใช้แบบนั้นเลย (ROUND_TRIP_ONLY / OVERNIGHT_ONLY_PROVINCES)
const effectiveMode = computed(() => {
   if (!eligibility.value) return null
   if (eligibility.value === 'roundTripOnly') return MODE_ROUND_TRIP
   return modeSelect.value
})

// วันที่มาแบบไป-กลับได้ (จังหวัดพักค้างเท่านั้น = 24 ม.ค.) · null = ทุกวัน
const allowedRoundTripDays = computed(() => (origin.value ? roundTripDaysFor(origin.value) : null))

const scheduleByDay = computed(() => {
   const days = new Map()
   const allowed = allowedRoundTripDays.value
   BOOKABLE_ACTIVITIES.filter(a => !allowed || allowed.includes(a.date)).forEach(a => {
      if (!days.has(a.date)) days.set(a.date, [])
      days.get(a.date).push(a)
   })
   return [...days.entries()].map(([date, activities]) => ({ date, activities }))
})

const activityDate = Object.fromEntries(BOOKABLE_ACTIVITIES.map(a => [a.id, a.date]))

// ติ๊ก/เอาออก — ไป-กลับเลือกได้วันเดียว: ติ๊กกิจกรรมวันอื่น = เปลี่ยนเป็นวันนั้น (ล้างวันเดิมให้เลย ไม่ต้องไปยกเลิกเอง)
function toggleActivity(a, checked) {
   let next = activitySelect.value.filter(id => id !== a.id)
   if (checked) {
      next.push(a.id)
      if (effectiveMode.value === MODE_ROUND_TRIP) {
         next = next.filter(id => activityDate[id] === a.date)
      }
   }
   activitySelect.value = next
}

// ---------- รอบพักค้าง ----------
const dayNum = (iso) => Number(iso.slice(8))
const shortDay = (iso) => new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })
   .format(new Date(`${iso}T00:00:00`))

// กิจกรรมจัดรถของแต่ละวัน เป็นข้อความสั้น เช่น "ตักบาตร (โลตัสแลนด์) · ต้อนรับพระธรรมยาตรา (วัดหอมเกร็ด – ...)"
// แสดงแค่ชื่อสถานที่ ไม่แสดงเส้นทาง/ระยะเดิน (ผู้ขอ 2026-11-27 "รายละเอียดให้แจ้งแค่สถานที่ และเอากิโลเมตรออก")
// วันแรกของรอบที่ไม่มีกิจกรรม = วันเดินทางมาถึง (เช่น 1 ม.ค.)
function dayActivityText(iso, isArrival = false) {
   const acts = BOOKABLE_ACTIVITIES.filter(a => a.date === iso)
   const extra = EXTRA_DAY_ACTIVITIES[iso] // 1 ม.ค. บูชาข้าวพระ ที่วัดพระธรรมกาย
   if (!acts.length && extra) return `${extra.name} (${VENUES[extra.venue]})`
   if (!acts.length) return isArrival ? 'เดินทางมาถึงวัด' : 'พักที่วัด (ไม่มีกิจกรรม)'
   return acts.map(a => `${a.name} (${VENUES[a.venue]})`).join(' · ')
}

const roundViews = OVERNIGHT_ROUNDS.map(r => {
   const first = r.days[0]
   const last = r.days[r.days.length - 1]
   const notes = []
   if (r.optionalBefore.length) notes.push(`มาก่อนได้ตั้งแต่ ${dayNum(r.optionalBefore[0])} ม.ค. (ไม่บังคับ)`)
   if (r.stays.length) {
      const extra = r.stays.map(st => st.start).filter(d => d < first)
      if (extra.length) notes.push(extra.map(d => `${dayNum(d)} ม.ค. ${dayActivityText(d, true)}`).join(' · '))
   }
   if (r.optionalAfter.length) {
      const ends = roundEndOptions(r).slice(1)
      const rests = r.optionalAfter.filter(isRestDay)
      notes.push(`อยู่ต่อถึง ${ends.map(dayNum).join(', ')} ม.ค. ได้`
         + (rests.length ? ` (พักวันที่ ${rests.map(dayNum).join(', ')} ไม่มีกิจกรรม)` : '') + ' · ไม่บังคับ')
   }
   return {
      id: r.id,
      title: `รอบ ${dayNum(first)}–${dayNum(last)} มกราคม`,
      lines: r.days.map((d, i) => ({ date: d, dateLabel: shortDay(d), text: dayActivityText(d, i === 0) })),
      optionalNote: notes.join(' · ') || null,
   }
})

const selectedRound = computed(() => (roundSelect.value ? findRound(roundSelect.value) : null))

// รอบที่มี stays (2–3, 22–24): ตัวเลือก "มาร่วมกิจกรรมอะไร" แต่ละข้อ = ช่วงวันที่มา พร้อมกิจกรรมรายวัน
const selectedStay = computed(() =>
   roundStayForDates(selectedRound.value, choiceDates(selectedRound.value, stayActivitySelect.value))
)
// ติ๊กกิจกรรม → ติ๊กกิจกรรมของวันใน round.autoTick ให้ด้วย (เช่น รอบ 21–24 ติ๊ก 21 หรือ 22 → ได้ทั้งสองวัน)
// เอาติ๊กออกแล้วเหลือชุดที่พักค้างไม่ได้ → ปรับเป็นชุดที่ใช้ได้ (round.choiceSets, ดู toggleChoiceDate)
function toggleStayActivity(a, checked) {
   const round = selectedRound.value
   const dates = toggleChoiceDate(round, choiceDates(round, stayActivitySelect.value), a.date, checked)
   stayActivitySelect.value = stayChoicesView.value.filter(x => dates.includes(x.date)).map(x => x.id)
}
// ติ๊กชุดที่เป็นแบบไป-กลับ (รอบ 21–24 ติ๊ก 24 อย่างเดียว) → บอกให้เลือกไป-กลับ ไม่คำนวณ
// วันที่ติ๊กกิจกรรม เช่น "21, 22 และ 24" (ผู้ขอ 2026-12-15 แทน "มาถึงวัดวันที่ X · กลับวันที่ Y")
const stayDaysText = computed(() => {
   const nums = [...choiceDates(selectedRound.value, stayActivitySelect.value)].sort().map(dayNum)
   return nums.length > 1 ? `${nums.slice(0, -1).join(', ')} และ ${nums[nums.length - 1]}` : nums.join('')
})
const stayIsRoundTrip = computed(() =>
   isRoundTripChoiceSet(selectedRound.value, choiceDates(selectedRound.value, stayActivitySelect.value))
)
const stayNights = computed(() =>
   selectedStay.value ? roundStayDays(selectedRound.value, selectedStay.value.start, selectedStay.value.end).length - 1 : 0
)
const stayChoicesView = computed(() => roundChoiceActivities(selectedRound.value).map(a => ({
   id: a.id,
   date: a.date,
   dateLabel: shortDay(a.date),
   name: a.name,
   place: a.venue ? VENUES[a.venue] : null,
})))
// วันมาถึง / วันกลับ: รอบที่มีวันไม่บังคับ ต้องให้ผู้ใช้เลือกเอง (null = ยังไม่เลือก → ยังไม่คำนวณ)
// รอบที่ไม่มีวันไม่บังคับ ใช้วันแรก/วันสุดท้ายที่บังคับเลย
const effectiveRoundStart = computed(() => {
   const r = selectedRound.value
   if (!r) return null
   if (r.stays.length) return selectedStay.value?.start ?? null
   const opts = roundStartOptions(r)
   if (opts.includes(roundStartSelect.value)) return roundStartSelect.value
   return r.optionalBefore.length ? null : opts[opts.length - 1]
})
const roundStartOptionsView = computed(() => {
   const opts = roundStartOptions(selectedRound.value)
   return opts.map((d, k) => ({
      date: d,
      title: `มาถึงวันที่ ${dayNum(d)} มกราคม`,
      desc: k === opts.length - 1
         ? 'มาเฉพาะวันที่บังคับ'
         : `มาก่อน ${opts.length - 1 - k} คืน · ${dayActivityText(d, true)}`,
   }))
})
const effectiveRoundEnd = computed(() => {
   const r = selectedRound.value
   if (!r) return null
   if (r.stays.length) return selectedStay.value?.end ?? null
   const opts = roundEndOptions(r)
   if (opts.includes(roundEndSelect.value)) return roundEndSelect.value
   return r.optionalAfter.length ? null : opts[0]
})

// พักค้างที่ยังไม่ได้ตอบคำถามวันมาถึง/วันกลับ → ยังไม่คำนวณ
const roundDayPending = computed(() =>
   effectiveMode.value === MODE_OVERNIGHT && !!selectedRound.value
   && (!effectiveRoundStart.value || !effectiveRoundEnd.value || stayIsRoundTrip.value)
)
const roundEndOptionsView = computed(() => {
   const r = selectedRound.value
   const all = r ? [...r.days, ...r.optionalAfter] : []
   const opts = roundEndOptions(r)
   return opts.map((d, k) => {
      // วันพักที่ไม่มีกิจกรรมระหว่างตัวเลือกก่อนหน้ากับวันนี้ (เช่น 23 ม.ค.) บอกไว้ให้เห็น
      const rests = k === 0 ? [] : all.slice(all.indexOf(opts[k - 1]) + 1, all.indexOf(d)).filter(isRestDay)
      return {
         date: d,
         title: `ถึงวันที่ ${dayNum(d)} มกราคม`,
         desc: (rests.length ? `พักวันที่ ${rests.map(dayNum).join(', ')} (ไม่มีกิจกรรม) · ` : '') + dayActivityText(d),
      }
   })
})

// เปลี่ยนรอบ → ล้างคำตอบวันมาถึง/วันกลับ (รอบที่มีวันไม่บังคับต้องเลือกใหม่)
watch(roundSelect, () => {
   roundStartSelect.value = null
   roundEndSelect.value = null
   stayActivitySelect.value = []
})

const selectionError = computed(() => {
   // ยังไม่เริ่มเลือก ไม่ต้องขึ้น error — ตัวเลือกบนจอบอกอยู่แล้วว่าต้องทำอะไร
   if (!effectiveMode.value) return null
   if (effectiveMode.value === MODE_OVERNIGHT) return null // เลือกจาก radio เลยผิดไม่ได้
   if (activitySelect.value.length === 0) return null
   return validateSelection({ mode: effectiveMode.value, activityIds: activitySelect.value, allowedDays: allowedRoundTripDays.value })
})

const selection = computed(() => ({
   mode: effectiveMode.value,
   // เปลี่ยนจุดออกรถเป็นจังหวัดที่ไป-กลับได้บางวัน → ไม่นับกิจกรรมวันอื่นที่ติ๊กค้างไว้
   // พักค้างรอบที่มี stays ใช้กิจกรรมที่ติ๊กในคำถาม "มาร่วมกิจกรรมอะไร"
   activityIds: effectiveMode.value === MODE_OVERNIGHT ? stayActivitySelect.value
      : activitySelect.value.filter(id =>
         !allowedRoundTripDays.value || allowedRoundTripDays.value.includes(activityDate[id])),
   roundId: roundSelect.value,
   roundStartDay: effectiveRoundStart.value,
   roundEndDay: effectiveRoundEnd.value,
}))

const result = computed(() => {
   if (!origin.value || !vehicleTypeSelect.value || !effectiveMode.value) return null
   if (roundDayPending.value) return null
   if (validateSelection(selection.value)) return null
   return calculateFare({
      origin: origin.value,
      vehicleType: vehicleTypeSelect.value,
      fuelPrice: fuelPrice.value,
      ...selection.value,
   })
})

// รวมบรรทัดย่อย (เช่น ข้อ 3 รายวัน) เป็นหัวข้อเดียวต่อเลขข้อ
const groups = computed(() => {
   if (!result.value) return []
   const map = new Map()
   result.value.lines.forEach(line => {
      if (!map.has(line.no)) map.set(line.no, { no: line.no, label: line.groupLabel ?? GROUP_LABELS[line.no], amount: 0, lines: [] })
      const g = map.get(line.no)
      g.lines.push(line)
      g.amount = g.amount === null || line.amount === null ? null : g.amount + line.amount
   })
   return [...map.values()].map(g => {
      let note = null
      if (g.amount === null) note = g.lines.find(l => l.amount === null).formula
      // ยอด 0 ที่อธิบายยาว (ข้อ 3) โชว์ 0 เฉย ๆ คำอธิบายอยู่ใน "ดูวิธีคำนวณ"
      else if (g.amount === 0 && g.no !== 3 && !g.lines[0].quietZero) note = g.lines[0].formula
      // โชว์วิธีคิดสั้น ๆ เฉพาะเมื่อมีอะไรมากกว่ายอด (เช่น "× 1 คืน", "(6 ม.ค. 70)") — ถ้าเป็นแค่ "500 บาท" ซ้ำกับยอดอยู่แล้ว
      else if (SHORT_FORMULA_GROUPS.includes(g.no) && /[×(]|อัตรางานบุญ/.test(g.lines[0].formula)) note = g.lines[0].formula // อัตรางานบุญ 1 ม.ค. (2026-12-20)
      return { ...g, note }
   })
})

const missingLabels = computed(() => groups.value.filter(g => g.amount === null).map(g => g.label).join(' และ'))

const modeSummary = computed(() => {
   const r = result.value
   if (!r) return ''
   // ไป-กลับบอกวันที่ด้วยเหมือนพักค้าง (ผู้ขอ 2026-12-25) — เลือกได้วันเดียว
   if (effectiveMode.value === MODE_ROUND_TRIP) return `ไป-กลับ (${dayNum(r.days[0].date)} ม.ค.) · ${r.activityCount} กิจกรรม`
   const first = dayNum(r.stayDays[0])
   const last = dayNum(r.stayDays[r.stayDays.length - 1])
   return `พักค้าง ${r.nights} คืน (${first}–${last} ม.ค.) · ${r.activityCount} กิจกรรม`
})

// มีตัวเลือกเดียวเลือกให้อัตโนมัติ ไม่งั้นล้างค่าเดิม
const autoPoint = () => (points.value.length === 1 ? points.value[0].key : null)
watch(provinceSelect, () => {
   amphurSelect.value = !pointFirst.value && amphurs.value.length === 1 ? amphurs.value[0] : null
   pointKeySelect.value = autoPoint()
})
watch(amphurSelect, () => {
   pointKeySelect.value = autoPoint()
})

// ติดตามว่าผลลัพธ์อยู่ในจอหรือยัง เพื่อซ่อน/โชว์แถบยอดรวมด้านล่าง
let observer = null
watch(resultEl, (el, oldEl) => {
   if (!observer) return
   if (oldEl) observer.unobserve(oldEl)
   if (el) observer.observe(el)
   else resultInView.value = false
})

// พักค้างติ๊กชุดที่เป็นไป-กลับ (รอบ 21–24 ติ๊ก 24 อย่างเดียว) แล้วผู้ใช้กดเปลี่ยนเป็น "ไป-กลับ" ในข้อ 3
// → ติ๊กกิจกรรมวันนั้นในรายการไป-กลับให้เลย แล้วเลื่อนลงไปที่วันนั้น (ผู้ขอ 2026-11-27)
watch(modeSelect, async (mode) => {
   if (mode !== MODE_ROUND_TRIP || !stayIsRoundTrip.value) return
   const dates = choiceDates(selectedRound.value, stayActivitySelect.value)
   activitySelect.value = BOOKABLE_ACTIVITIES.filter(a => dates.includes(a.date)).map(a => a.id)
   await nextTick()
   document.getElementById(`dy-day-${dates[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
})

function scrollToResult() {
   resultEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function resetAll() {
   provinceSelect.value = null
   vehicleTypeSelect.value = null
   modeSelect.value = null
   activitySelect.value = []
   roundSelect.value = null
   nextTick(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
}

let previousTitle = ''
onMounted(() => {
   previousTitle = document.title
   document.title = PAGE_TITLE
   if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => { resultInView.value = entry.isIntersecting }, { threshold: 0.15 })
      if (resultEl.value) observer.observe(resultEl.value)
   } else {
      resultInView.value = true // เบราว์เซอร์เก่า: ไม่โชว์แถบลอย
   }
})
onBeforeUnmount(() => {
   document.title = previousTitle
   observer?.disconnect()
})

const VEHICLE_LABELS = {
   'รถตู้': 'รถตู้',
   'รถบัสพัดลม': 'รถบัสพัดลม',
   'รถบัสแอร์1 ชั้น': 'รถบัสแอร์ 1 ชั้น',
   'รถบัสแอร์2 ชั้น': 'รถบัสแอร์ 2 ชั้น',
}
const vehicleLabel = (v) => VEHICLE_LABELS[v] || v

const money = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('th-TH'))

const formatFullDate = (isoDate) => new Intl.DateTimeFormat('th-TH', {
   weekday: 'long',
   day: 'numeric',
   month: 'long',
   year: 'numeric',
}).format(new Date(`${isoDate}T00:00:00`))
</script>

<style scoped>
/* ออกแบบสำหรับผู้ใช้วัย 50+ บนมือถือ: ตัวหนังสือใหญ่ คอนทราสต์สูง ปุ่มแตะง่าย (สูง ≥ 56px)
   ธีมฟ้า-ขาวไล่เฉด (ผู้ขอฟีเจอร์ขอ 2026-11-12) — สีเข้มสุดของทุก gradient ที่มีตัวหนังสือขาวทับต้องผ่าน 4.5:1 */
.dy {
   --ink: #102a43;
   --muted: #44546a;
   --surface: #ffffff;
   --line: #c9ddf2;
   --accent: #1565c0;
   --accent-dark: #0d47a1;
   --accent-ink: #ffffff;
   --accent-tint: #e3f2fd;
   --sky-top: #d6ebff;
   --sky-bottom: #ffffff;
   --good: #0d47a1;
   --warn-bg: #fff5dc;
   --warn-line: #e3be5c;
   --warn-ink: #6e4b00;
   --info-bg: #eef3f8;
   --info-line: #a9c0d8;
   --err-bg: #fdeceb;
   --err-line: #e2a19c;
   --err: #a3221b;

   min-height: 100vh;
   padding-bottom: 96px;
   background: linear-gradient(180deg, var(--sky-top) 0%, #eef6ff 35%, var(--sky-bottom) 100%);
   color: var(--ink);
   font-size: 18px;
   line-height: 1.6;
}

.dy-wrap {
   max-width: 640px;
   margin: 0 auto;
   padding: 0 16px;
}

/* หัวหน้า: จัดกลาง ไล่เฉดจากบนลงล่างแบบจาง ๆ — ป้ายสีดาวเรือง + หัวเรื่องใหญ่ + บรรทัดวันที่ (ไม่มีภาพ/ไอคอน/animation)
   ประวัติ 2026-11-13: animation 4 แบบ ("ตลกๆ") → ภาพถ่าย ("layout แปลกๆ") → "เอาภาพออก ปรับที่หัวข้อแทน"
   → "เอาไว้กลาง แล้วเฉดไล่จากบนลงล่าง เอาไอคอนปฏิทินออก และดอกไม้ออก" (น้ำเงินเข้ม ตัวหนังสือขาว)
   → "ขอเฉดจางกว่านี้แบบเนียนๆ" = แบบนี้: ฟ้าอ่อนด้านบน → โปร่งใสด้านล่าง กลืนกับพื้นหลังหน้าแบบไม่มีรอยต่อ
   พื้นจางแล้วตัวหนังสือขาวอ่านไม่ออก จึงเปลี่ยนเป็นตัวหนังสือน้ำเงินเข้ม
   คอนทราสต์ (ตรวจแล้ว): หัวเรื่อง #0d47a1 บนพื้นสว่างสุดของจุดที่มีตัวหนังสือ ≥ 6:1 · บรรทัดวันที่ #1e4f8a ≥ 6:1
   · ป้าย #3e2100 บน #ffc107 > 10:1 — ถ้าจะทำพื้นเข้มขึ้น ต้องเช็กคอนทราสต์ตัวหนังสือเข้มใหม่ */
.dy-header {
   /* ล่างสุดจางเป็นโปร่งใส ให้พื้นหลังของหน้า (.dy ไล่ #d6ebff → ขาว) โผล่มาแทน — ต่อกันเนียนทุกความสูงหน้า
      (ถ้าจบด้วยสีทึบ #d6ebff จะเห็นรอยต่อจาง ๆ เพราะพื้นหน้าตรงนั้นสว่างกว่าเล็กน้อยแล้ว) */
   background: linear-gradient(180deg, #90caf9 0%, #bbdefb 48%, rgba(187, 222, 251, 0) 100%);
   color: var(--accent-dark);
   text-align: center;
   padding: 24px 0 26px;
}

/* ป้ายชื่องาน: พื้นสีดาวเรือง ตัวหนังสือน้ำตาลเข้ม (คอนทราสต์สูงกว่า 10:1) */
.dy-badge {
   display: inline-block;
   margin: 0 0 10px;
   padding: 3px 16px;
   border-radius: 999px;
   background: #ffc107;
   color: #3e2100;
   font-size: 16px;
   font-weight: 700;
}

.dy-title {
   margin: 0 0 6px;
   font-size: 30px;
   font-weight: 800;
   line-height: 1.25;
}

.dy-lead {
   margin: 0;
   color: #1e4f8a;
   font-weight: 600;
}

/* ก้อนคำที่ห้ามตัดกลาง — ตัดบรรทัดได้แค่ระหว่างก้อน */
.dy-keep {
   display: inline-block;
}

/* จอแคบมาก: ยอมให้ก้อนคำตัดบรรทัดตามปกติ กันข้อความล้นจอ */
@media (max-width: 359px) {
   .dy-keep {
      display: inline;
   }
}

.dy-main {
   padding-top: 16px;
}

/* ขั้นตอน */
.dy-step {
   margin-top: 16px;
   padding: 18px 16px 20px;
   background: var(--surface);
   border: 1px solid var(--line);
   border-radius: 12px;
}

.dy-step.is-waiting .dy-step__title {
   color: var(--muted);
}

.dy-step__title {
   display: flex;
   align-items: center;
   gap: 12px;
   margin: 0 0 14px;
   font-size: 22px;
   font-weight: 700;
   line-height: 1.35;
}

.dy-step__no {
   flex: 0 0 auto;
   display: inline-flex;
   align-items: center;
   justify-content: center;
   width: 36px;
   height: 36px;
   border: 2px solid var(--accent);
   border-radius: 50%;
   color: var(--accent);
   font-size: 18px;
   font-weight: 700;
}

.dy-step.is-waiting .dy-step__no {
   border-color: var(--line);
   color: var(--muted);
}

.dy-step.is-done .dy-step__no {
   background: var(--accent);
   color: var(--accent-ink);
}

.dy-step__no .mdi {
   font-size: 22px;
   line-height: 1;
}

.dy-hint {
   margin: 0;
   color: var(--muted);
}

.dy-hint--plain {
   margin-bottom: 10px;
}

.dy-muted {
   color: var(--muted);
   font-weight: 400;
}

/* ช่องเลือก (select ของระบบ — มือถือจะเปิดตัวเลือกแบบเต็มจอที่ผู้ใช้คุ้นเคย) */
.dy-field {
   display: block;
   margin-top: 14px;
}

.dy-field:first-of-type {
   margin-top: 0;
}

.dy-field__label {
   display: block;
   margin-bottom: 6px;
   font-weight: 600;
}

.dy-select {
   position: relative;
   display: block;
}

.dy-select select {
   width: 100%;
   min-height: 56px;
   padding: 12px 48px 12px 14px;
   border: 2px solid var(--line);
   border-radius: 8px;
   background: var(--surface);
   color: var(--ink);
   font-size: 19px;
   appearance: none;
   cursor: pointer;
}

.dy-select select:focus-visible {
   outline: 3px solid var(--accent);
   outline-offset: 2px;
   border-color: var(--accent);
}

.dy-select .mdi {
   position: absolute;
   top: 50%;
   right: 12px;
   transform: translateY(-50%);
   font-size: 28px;
   color: var(--muted);
   pointer-events: none;
}

/* ตัวเลือกแบบการ์ด (radio) */
.dy-options {
   display: grid;
   gap: 10px;
}

.dy-options--grid {
   grid-template-columns: 1fr 1fr;
}

/* รูปแบบการร่วมกิจกรรม: ปุ่มซ้าย-ขวาเสมอ แม้จอแคบ (ไม่ยุบเป็นแถวเดียวแบบ --grid) */
.dy-options--pair {
   grid-template-columns: 1fr 1fr;
}

.dy-option--pair {
   align-items: center;
   text-align: center;
}

.dy-option {
   display: flex;
   flex-direction: column;
   justify-content: center;
   min-height: 64px;
   padding: 12px 14px;
   border: 2px solid var(--line);
   border-radius: 8px;
   background: var(--surface);
   cursor: pointer;
}

.dy-option.is-selected {
   border-color: var(--accent);
   background: var(--accent-tint);
   box-shadow: inset 0 0 0 1px var(--accent);
}

.dy-option:focus-within {
   outline: 3px solid var(--accent);
   outline-offset: 2px;
}

.dy-option__title {
   font-size: 19px;
   font-weight: 700;
   line-height: 1.4;
}

.dy-option__title .mdi {
   margin-right: 4px;
   color: var(--accent);
}

.dy-option__desc {
   color: var(--muted);
   font-size: 16px;
   line-height: 1.5;
}

/* รายการวัน (checkbox) */
.dy-check {
   display: flex;
   align-items: center;
   gap: 14px;
   min-height: 60px;
   padding: 10px 14px;
   border: 2px solid var(--line);
   border-radius: 8px;
   background: var(--surface);
   cursor: pointer;
}

.dy-check + .dy-check {
   margin-top: 8px;
}

.dy-check.is-selected {
   border-color: var(--accent);
   background: var(--accent-tint);
}

.dy-day + .dy-day {
   margin-top: 16px;
}

.dy-day__date {
   margin: 0 0 6px;
   font-weight: 700;
}

.dy-day__note {
   margin-left: 6px;
   padding: 0 8px;
   border: 1px solid var(--line);
   border-radius: 4px;
   color: var(--muted);
   font-size: 15px;
   font-weight: 600;
}

.dy-check__desc {
   color: var(--muted);
   font-size: 16px;
}

/* คำถามย่อยของรอบที่เลือก (มาถึงวัดวันไหน): กล่องเยื้องใต้การ์ดรอบ หัวข้อใหญ่ — ยังไม่เลือกเป็นสีเหลืองเตือน */
.dy-ask {
   margin: -2px 0 4px 16px;
   padding: 14px 14px 16px;
   border: 2px solid var(--accent);
   border-radius: 10px;
   background: var(--accent-tint);
}

.dy-ask.is-pending {
   border-color: #e0a800;
   background: var(--warn-bg);
}

.dy-ask__title {
   margin: 0;
   color: var(--ink);
   font-size: 21px;
   font-weight: 800;
   line-height: 1.35;
}

.dy-ask__hint {
   margin: 2px 0 0;
   color: var(--warn-ink);
   font-size: 16px;
   font-weight: 600;
}

.dy-check__date {
   color: var(--ink);
   font-weight: 700;
}

.dy-ask__checks {
   display: grid;
   gap: 10px;
   margin-top: 10px;
}

.dy-ask__result {
   margin: 12px 0 0;
   color: var(--ink);
   font-size: 17px;
   font-weight: 600;
}

.dy-ask .dy-options {
   margin-top: 10px;
}

.dy-round__line strong {
   color: var(--ink);
   font-weight: 600;
}

.dy-round__optional {
   margin-top: 2px;
   font-style: italic;
}

.dy-check.is-disabled {
   opacity: 0.45;
   cursor: not-allowed;
}

.dy-check:focus-within {
   outline: 3px solid var(--accent);
   outline-offset: 2px;
}

.dy-check__box {
   flex: 0 0 auto;
   display: inline-flex;
   align-items: center;
   justify-content: center;
   width: 30px;
   height: 30px;
   border: 2px solid var(--muted);
   border-radius: 6px;
   background: var(--surface);
   color: transparent;
}

.dy-check.is-selected .dy-check__box {
   border-color: var(--accent);
   background: var(--accent);
   color: var(--accent-ink);
}

.dy-check__box .mdi {
   font-size: 22px;
   line-height: 1;
}

.dy-check__text {
   display: flex;
   flex-direction: column;
}

.dy-check__title {
   font-weight: 600;
}

/* กล่องข้อความ */
.dy-note {
   display: flex;
   align-items: flex-start;
   gap: 10px;
   margin: 12px 0 0;
   padding: 12px 14px;
   border: 1px solid;
   border-radius: 8px;
   font-size: 17px;
}

.dy-note .mdi {
   font-size: 24px;
   line-height: 1.2;
}

.dy-note--warn {
   background: var(--warn-bg);
   border-color: var(--warn-line);
   color: var(--warn-ink);
}

.dy-note--info {
   background: var(--info-bg);
   border-color: var(--info-line);
   color: var(--ink);
}

.dy-note--info .mdi {
   color: var(--accent);
}

.dy-note--error {
   background: var(--err-bg);
   border-color: var(--err-line);
   color: var(--err);
}

.dy-main > .dy-note:first-child {
   margin-top: 0;
}

/* ผลลัพธ์ */
.dy-result {
   margin-top: 24px;
   padding: 20px 16px;
   background: linear-gradient(180deg, var(--accent-tint) 0%, var(--surface) 160px);
   border: 2px solid var(--accent);
   border-radius: 12px;
   scroll-margin-top: 12px;
}

.dy-result > .dy-note:first-child {
   margin: 0 0 14px;
}

.dy-result__heading {
   margin: 0;
   font-size: 20px;
   font-weight: 600;
   color: var(--muted);
}

.dy-total {
   margin: 0;
   color: var(--good);
   line-height: 1.2;
}

.dy-total__num {
   font-size: 48px;
   font-weight: 700;
   font-variant-numeric: tabular-nums;
}

.dy-total__unit {
   margin-left: 6px;
   font-size: 24px;
   font-weight: 600;
}

.dy-incomplete {
   margin: 6px 0 0;
   color: var(--err);
   font-weight: 600;
}

.dy-summary {
   margin: 8px 0 0;
   color: var(--muted);
}

.dy-breakdown {
   width: 100%;
   margin-top: 16px;
   border-collapse: collapse;
}

.dy-breakdown th,
.dy-breakdown td {
   padding: 12px 0;
   border-top: 1px solid var(--line);
   vertical-align: top;
}

.dy-breakdown th {
   text-align: left;
   font-weight: 600;
}

.dy-breakdown td {
   padding-left: 12px;
   text-align: right;
   white-space: nowrap;
   font-weight: 700;
   font-variant-numeric: tabular-nums;
}

.dy-breakdown td.is-missing {
   color: var(--err);
   font-weight: 600;
}

.dy-breakdown__note {
   display: block;
   color: var(--muted);
   font-size: 16px;
   font-weight: 400;
}

.dy-breakdown tfoot th,
.dy-breakdown tfoot td {
   border-top: 2px solid var(--ink);
   font-size: 20px;
   font-weight: 700;
}

.dy-details {
   margin-top: 16px;
   border: 1px solid var(--line);
   border-radius: 8px;
}

.dy-details summary {
   display: flex;
   align-items: center;
   justify-content: space-between;
   min-height: 52px;
   padding: 0 14px;
   color: var(--accent);
   font-weight: 600;
   list-style: none;
   cursor: pointer;
}

.dy-details summary::-webkit-details-marker {
   display: none;
}

.dy-details summary .mdi {
   font-size: 26px;
   transition: transform 0.15s;
}

.dy-details[open] summary .mdi {
   transform: rotate(180deg);
}

.dy-details summary:focus-visible {
   outline: 3px solid var(--accent);
   outline-offset: 2px;
}

.dy-details__list {
   margin: 0;
   padding: 0 14px 4px 34px;
}

.dy-details__list li {
   padding: 8px 0;
   border-top: 1px solid var(--line);
}

.dy-details__label,
.dy-details__formula,
.dy-details__amount {
   display: block;
}

.dy-details__formula {
   color: var(--muted);
   font-size: 16px;
}

.dy-details__amount {
   font-weight: 700;
}

.dy-details__foot {
   margin: 0;
   padding: 10px 14px 14px;
   color: var(--muted);
   font-size: 16px;
}

.dy-source {
   margin: 16px 0 0;
   color: var(--muted);
   font-size: 16px;
}

.dy-source a {
   color: var(--accent);
   font-weight: 600;
}

/* ปุ่ม */
.dy-btn {
   display: inline-flex;
   align-items: center;
   justify-content: center;
   gap: 6px;
   min-height: 52px;
   padding: 10px 20px;
   border: 2px solid var(--accent);
   border-radius: 8px;
   font-size: 18px;
   font-weight: 700;
   cursor: pointer;
}

.dy-btn:focus-visible {
   outline: 3px solid var(--accent);
   outline-offset: 2px;
}

.dy-btn--primary {
   border-color: var(--accent-dark);
   background: linear-gradient(180deg, #1976d2 0%, var(--accent-dark) 100%);
   color: var(--accent-ink);
}

.dy-btn--ghost {
   background: var(--surface);
   color: var(--accent);
}

.dy-btn--small {
   min-height: 40px;
   margin-left: 8px;
   padding: 4px 14px;
   border-color: var(--err);
   background: var(--surface);
   color: var(--err);
   font-size: 16px;
}

.dy-btn--block {
   width: 100%;
   margin-top: 18px;
}

/* แถบยอดรวมลอยด้านล่าง */
.dy-sticky {
   position: fixed;
   left: 0;
   right: 0;
   bottom: 0;
   z-index: 1010;
   padding: 10px 0 calc(10px + env(safe-area-inset-bottom));
   background: linear-gradient(180deg, var(--accent-tint) 0%, var(--surface) 100%);
   border-top: 2px solid var(--accent);
}

.dy-sticky__inner {
   display: flex;
   align-items: center;
   justify-content: space-between;
   gap: 12px;
}

.dy-sticky .dy-btn {
   flex-shrink: 0;
   white-space: nowrap;
}

.dy-sticky__text strong {
   color: var(--good);
   font-size: 24px;
}

/* ซ่อนจากสายตาแต่ยังโฟกัสด้วยคีย์บอร์ด/โปรแกรมอ่านจอได้ */
.dy-sr {
   position: absolute;
   width: 1px;
   height: 1px;
   margin: -1px;
   overflow: hidden;
   clip: rect(0 0 0 0);
   white-space: nowrap;
   border: 0;
}

@media (max-width: 380px) {
   .dy-options--grid {
      grid-template-columns: 1fr;
   }

   .dy-total__num {
      font-size: 42px;
   }
}
</style>
