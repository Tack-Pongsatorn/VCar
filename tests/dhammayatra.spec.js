// ทดสอบหน้าจอ /dhammayatra บนจอมือถือ (Pixel 7) — กดจริงผ่าน <select> / <label> แบบที่ผู้ใช้กด
// ยอดเทียบกับ tests/fare.spec.js (ราคาน้ำมันตรึง 41 หน้านี้ไม่ดึงราคาบางจากแล้ว จึงไม่ต้องต่อเน็ต)
import { test, expect } from '@playwright/test'

const total = page => page.locator('.dy-total__num')
// ชื่อวันย่อ (พฤหัส / พฤ.) ต่างกันตามเบราว์เซอร์ → หาช่องด้วยชื่อกิจกรรมหรือ "N ม.ค."
const stayBox = (page, text) => page.locator('.dy-ask label.dy-check', { hasText: text })

async function pickOrigin(page, province, amphur) {
   await page.locator('select').nth(0).selectOption(province)
   await page.locator('select').nth(1).selectOption(amphur)
}
const pickVehicle = (page, name) => page.locator('label.dy-option', { hasText: name }).click()
const pickMode = (page, name) => page.locator('label.dy-option--pair', { hasText: name }).click()
const pickRound = (page, title) => page.locator('label.dy-option', { hasText: title }).click()

test.beforeEach(async ({ page }) => {
   await page.goto('/dhammayatra')
   await expect(page.locator('h1')).toContainText('คำนวณค่ารถที่เบิกได้', { timeout: 15_000 })
})

test('หัวข้อทั้ง 4 ขั้น และรายการจังหวัด', async ({ page }) => {
   const titles = page.locator('h2.dy-step__title')
   await expect(titles).toHaveText([/จุดออกรถ/, /ประเภทรถ/, /รูปแบบการร่วมกิจกรรม/, /วันที่มาร่วมกิจกรรม/])
   const provinces = await page.locator('select').nth(0).locator('option:not([disabled])').allTextContents()
   expect(provinces).toHaveLength(73)
   for (const p of ['กทม.', 'นนทบุรี', 'ปทุมธานี', 'สมุทรปราการ']) expect(provinces).not.toContain(p)
   expect(provinces).toContain('นครปฐม')
})

test('ประเภทรถไม่โชว์ราคากลาง และปุ่มรูปแบบการร่วมกิจกรรมอยู่ซ้าย-ขวา', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await expect(page.locator('label.dy-option', { hasText: 'รถตู้' })).not.toContainText('ราคากลาง')
   await pickVehicle(page, 'รถตู้')
   const [left, right] = await page.locator('label.dy-option--pair').all()
   await expect(left).toHaveText('ไป-กลับ')
   await expect(right).toHaveText('พักค้าง')
   const a = await left.boundingBox()
   const b = await right.boundingBox()
   expect(Math.abs(a.y - b.y)).toBeLessThan(2)   // แถวเดียวกัน
   expect(b.x).toBeGreaterThan(a.x + a.width - 1)
})

test('ไป-กลับ 6 ม.ค. สองกิจกรรม = 4,556 แยกข้อ 2 / ข้อ 3 ราคาน้ำมัน 41', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'ไป-กลับ')
   await expect(page.locator('.dy-hint--plain')).toHaveText('ร่วมงานแบบไป-กลับ เลือกได้ทีละ 1 วัน และในวันเดียวกันสามารถเลือกได้หลายกิจกรรม')
   const day6 = page.locator('#dy-day-2027-01-06')
   await day6.locator('label', { hasText: 'ตักบาตร' }).click()
   await expect(total(page)).toHaveText('3,760')
   await day6.locator('label', { hasText: 'ต้อนรับพระธรรมยาตรา' }).click()
   await expect(total(page)).toHaveText('4,556')
   await expect(page.locator('.dy-summary')).toContainText('ไป-กลับ (6 ม.ค.) · 2 กิจกรรม')   // บอกวันที่เหมือนพักค้าง (ผู้ขอ 2026-12-25)
   await expect(page.locator('.dy-breakdown')).toContainText('ค่าน้ำมันที่เพิ่มขึ้น')
   await expect(page.locator('.dy-breakdown')).toContainText('ค่าวิ่งรถจากจุดออกรถไปพื้นที่จัดกิจกรรม (กรณีวิ่งไกลขึ้นกว่ามาวัดพระธรรมกาย)')
   await expect(page.locator('.dy-breakdown')).not.toContainText('ส่วนต่างค่าน้ำมัน')
   await expect(page.locator('.dy-source')).toHaveText('คำนวณค่าน้ำมัน(ดีเซล) ที่ราคา 41 บาท/ลิตร')   // ไม่มี "คำนวณเมื่อ"
   // รายละเอียดกิจกรรมแสดงแค่ชื่อสถานที่ ไม่มีกิโลเมตร
   await expect(day6).not.toContainText('กม.')
   // ไม่มีคำอธิบายท้าย "ดูวิธีคำนวณ"
   await expect(page.locator('.dy-details__foot')).toHaveCount(0)
})

test('พักค้างรอบ 5–6 = 5,760 พร้อมชื่อข้อ 5 ใหม่', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'พักค้าง')
   await expect(page.locator('label.dy-option', { hasText: /^รอบ / })).toHaveCount(7)
   await pickRound(page, 'รอบ 5–6 มกราคม')
   await expect(total(page)).toHaveText('5,760')
   await expect(page.locator('.dy-breakdown')).toContainText('ค่าวิ่งรถจากวัดพระธรรมกายไปพื้นที่จัดกิจกรรม')
})

test('รอบ 1–3: เลือกได้ 1+2 · 1+2+3 · 2+3 · ราคากลางตู้ 3,500 ไม่เกินเกณฑ์ ใช้ราคากลางทุกแบบ (ผู้ขอ 2026-12-20)', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'พักค้าง')
   await pickRound(page, 'รอบ 1–3 มกราคม')
   await expect(page.locator('.dy-ask input')).toHaveCount(3)
   await expect(total(page)).toHaveCount(0)

   await stayBox(page, '2 ม.ค.').click()
   await expect(stayBox(page, '3 ม.ค.').locator('input')).toBeChecked()
   await expect(stayBox(page, 'บูชาข้าวพระ').locator('input')).not.toBeChecked()
   await expect(page.locator('.dy-ask__result')).toHaveText('ร่วมกิจกรรมวันที่ 2 และ 3 ม.ค. • พักค้าง 1 คืน')
   await expect(total(page)).toHaveText('5,260')

   await stayBox(page, 'บูชาข้าวพระ').click()
   await expect(page.locator('.dy-ask__result')).toHaveText('ร่วมกิจกรรมวันที่ 1, 2 และ 3 ม.ค. • พักค้าง 2 คืน')
   await expect(total(page)).toHaveText('6,260')
   await expect(page.locator('.dy-breakdown')).not.toContainText('อัตรางานบุญ')

   await stayBox(page, '3 ม.ค.').click()
   await expect(page.locator('.dy-ask__result')).toHaveText('ร่วมกิจกรรมวันที่ 1 และ 2 ม.ค. • พักค้าง 1 คืน')
   await expect(total(page)).toHaveText('4,760')

   // เอา 2 ออก → เหลือ 1 วันเดียว พักค้างไม่ได้ → ล้าง
   await stayBox(page, '2 ม.ค.').click()
   await expect(page.locator('.dy-ask input:checked')).toHaveCount(0)
   await expect(total(page)).toHaveCount(0)
})

test('ไป-กลับ 1 ม.ค.: อัตรางานบุญ', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'ไป-กลับ')
   await page.locator('#dy-day-2027-01-01 label.dy-check').first().click()
   await expect(total(page)).toHaveText('2,000')   // อัตรางานบุญ 2,000 · ไม่มีค่าน้ำมันที่เพิ่มขึ้น
   await expect(page.locator('.dy-breakdown')).toContainText('อัตรางานบุญ')
})

test('รอบ 21–24: 21 และ 22 บังคับคู่กัน · 24 ไม่บังคับ · ครบ 3 คืน = 7,539', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'พักค้าง')
   await pickRound(page, 'รอบ 21–24 มกราคม')
   // หัวข้อ "มาร่วมกิจกรรมอะไร" ซ่อนจากจอ (เหลือให้โปรแกรมอ่านจอ)
   await expect(page.locator('#dy-ask-stay')).toHaveClass(/dy-sr/)
   await expect(page.locator('.dy-ask__hint')).toHaveText('เลือกกิจกรรมที่ต้องการเข้าร่วม (เลือกได้หลายกิจกรรม)')
   await expect(total(page)).toHaveCount(0)

   await stayBox(page, 'จุดประทีป').click()
   await expect(stayBox(page, 'ตักบาตร').locator('input')).toBeChecked()
   await expect(stayBox(page, 'ต้อนรับพระธรรมยาตรา').locator('input')).not.toBeChecked()
   await expect(total(page)).toHaveText('5,539')

   await stayBox(page, 'ต้อนรับพระธรรมยาตรา').click()
   await expect(total(page)).toHaveText('7,539')
   await expect(page.locator('.dy-ask__result')).toHaveText('ร่วมกิจกรรมวันที่ 21, 22 และ 24 ม.ค. • พักค้าง 3 คืน')
   await expect(page.locator('.dy-breakdown')).toContainText('รวมวันพัก 23 ม.ค. 70 ไม่มีกิจกรรม')

   // เอา 24 ออก → เหลือ 21, 22
   await stayBox(page, 'ต้อนรับพระธรรมยาตรา').click()
   await expect(total(page)).toHaveText('5,539')
   // เอา 22 ออก → 21 ออกด้วย · กด 22 → 21 ติ๊กให้
   await stayBox(page, 'ตักบาตร').click()
   await expect(page.locator('.dy-ask input:checked')).toHaveCount(0)
   await expect(total(page)).toHaveCount(0)
   await stayBox(page, 'ตักบาตร').click()
   await expect(stayBox(page, 'จุดประทีป').locator('input')).toBeChecked()
   await expect(stayBox(page, 'ต้อนรับพระธรรมยาตรา').locator('input')).not.toBeChecked()
   await expect(total(page)).toHaveText('5,539')
})

test('รอบ 21–24 ติ๊ก 24 อย่างเดียว → บอกให้เลือกไป-กลับ → กดไป-กลับแล้วติ๊ก 24 ให้', async ({ page }) => {
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'พักค้าง')
   await pickRound(page, 'รอบ 21–24 มกราคม')
   await stayBox(page, 'ต้อนรับพระธรรมยาตรา').click()
   await expect(page.locator('.dy-ask__hint')).toContainText('เป็นแบบ ไป-กลับ')
   await expect(total(page)).toHaveCount(0)

   await pickMode(page, 'ไป-กลับ')
   const day24 = page.locator('#dy-day-2027-01-24')
   await expect(day24.locator('input')).toBeChecked()
   await expect(day24).toBeInViewport()
   await expect(total(page)).toHaveText('3,760')
})

test('จังหวัดพักค้างเท่านั้น: ไป-กลับมีให้เลือกแค่ 1 และ 24 ม.ค.', async ({ page }) => {
   await pickOrigin(page, 'เชียงราย', 'เวียงแก่น')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'ไป-กลับ')
   await expect(page.locator('.dy-day__date')).toHaveText(['วันศุกร์ที่ 1 มกราคม 2570', 'วันอาทิตย์ที่ 24 มกราคม 2570'])
})

test('จังหวัดที่เดิมไป-กลับเท่านั้น: เลือกพักค้างได้แล้ว (ผู้ขอ 2026-12-20)', async ({ page }) => {
   await pickOrigin(page, 'สุพรรณบุรี', 'สองพี่น้อง')
   await pickVehicle(page, 'รถตู้')
   await expect(page.locator('label.dy-option--pair')).toHaveText(['ไป-กลับ', 'พักค้าง'])
})

test('กาญจนบุรี/ทองผาภูมิ เลือกได้ทั้งไป-กลับและพักค้าง', async ({ page }) => {
   await pickOrigin(page, 'กาญจนบุรี', 'ทองผาภูมิ')
   await pickVehicle(page, 'รถตู้')
   await expect(page.locator('label.dy-option--pair')).toHaveText(['ไป-กลับ', 'พักค้าง'])
   await pickMode(page, 'พักค้าง')
   await expect(page.locator('label.dy-option', { hasText: /^รอบ / })).toHaveCount(7)
})

test('ไม่มี error ใน console', async ({ page }) => {
   const errors = []
   page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
   page.on('pageerror', e => errors.push(e.message))
   await page.reload()
   await pickOrigin(page, 'ชัยนาท', 'เนินขาม')
   await pickVehicle(page, 'รถตู้')
   await pickMode(page, 'พักค้าง')
   await pickRound(page, 'รอบ 5–6 มกราคม')
   await expect(total(page)).toHaveText('5,760')
   expect(errors).toEqual([])
})
