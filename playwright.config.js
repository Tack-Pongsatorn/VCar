// ทดสอบด้วย Playwright — รัน `npm test`
//   tests/fare.spec.js        ตัวคำนวณค่ารถธรรมยาตรา (pure functions ไม่เปิดเบราว์เซอร์)
//   tests/dhammayatra.spec.js หน้าจอ /dhammayatra บนจอมือถือ (ผู้ใช้หลักเปิดจาก LINE)
// Playwright build แล้วเปิด `vite preview` ให้เอง (พอร์ต 5287) — ทดสอบบันเดิลเดียวกับที่ deploy
import { defineConfig, devices } from '@playwright/test'

// พอร์ตแปลก ๆ กันชนกับ dev server ของโปรเจกต์อื่นในเครื่อง (เคยชน 5199 แล้วไปทดสอบหน้าของโปรเจกต์อื่น)
const PORT = 5287

export default defineConfig({
   testDir: './tests',
   fullyParallel: true,
   reporter: [['list'], ['html', { open: 'never' }]],
   use: {
      baseURL: `http://localhost:${PORT}`,
      locale: 'th-TH',
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
   },
   projects: [
      { name: 'mobile', use: { ...devices['Pixel 7'] } },
   ],
   webServer: {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/dhammayatra`,
      reuseExistingServer: false, // ไม่ใช้ server ที่เปิดค้าง — กันไปเจอ server ของโปรเจกต์อื่นที่ใช้พอร์ตเดียวกัน
      timeout: 180_000,
   },
})
