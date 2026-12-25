<template>
  <v-app>
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "App",
});
</script>
<style>
@import url("https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@100;200;300;400;500;600;700;800;900&display=swap");
* {
  font-family: "Noto Sans Thai", sans-serif !important;
}

/* ล็อกขนาดตัวอักษรของทั้งเว็บ ไม่ให้ขยายตามการตั้งค่าตัวหนังสือใหญ่ของเครื่อง/เบราว์เซอร์ (ผู้ขอฟีเจอร์ขอ 2026-11-13)
   - font-size 16px: Vuetify ตั้ง html เป็น 1rem ซึ่งตามค่าเริ่มต้นของเบราว์เซอร์ (ขยายได้) → ตั้งเป็น px ตายตัว
     ใช้ :root เพื่อให้ชนะ selector `html` ของ Vuetify โดยไม่ต้อง !important — ข้อความที่ใช้ rem จะคงที่ตาม
   - text-size-adjust 100%: ปิดการขยายตัวหนังสืออัตโนมัติของมือถือ (iOS ตอนหมุนจอ, Chrome/WebView Android รวม LINE)
   - ใช้คู่กับ <meta name="text-scale" content="scale"> ใน index.html
   ยังซูมด้วยสองนิ้วได้ตามปกติ (ไม่ได้ปิด user-scalable — iOS ไม่ยอมให้ปิดอยู่แล้ว และผู้ใช้สูงวัยต้องใช้) */
:root {
  font-size: 16px;
  -webkit-text-size-adjust: 100%;
  -moz-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
</style>
