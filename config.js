/* ==========================================================================
   config.js — ตั้งค่า URL ของ Google Apps Script Web App ที่นี่ที่เดียว
   ใช้ร่วมกันทั้งเว็บหน้าร้าน (index.html) และระบบหลังบ้าน (admin/*.html)
   วิธีหา URL: Apps Script → Deploy → New deployment → Web app → คัดลอกลิงก์ที่ลงท้าย /exec
   (ดูขั้นตอนเต็มในคู่มือติดตั้ง docs/คู่มือติดตั้ง.md ข้อ 2)
   ========================================================================== */
const API_BASE_URL = "https://script.google.com/macros/s/AKfycbwzvDKvgKmGFQlIt_-daqQJ_cbl9QJYBAYWlI2nadLlAON-7Ia_OMzSw9Wdt4pEEctN/exec";

// Optional Apps Script product photo service. Set after deploying gas/PhotoStorage.gs.
const PHOTO_STORAGE_URL = 'https://script.google.com/macros/s/AKfycbz4zQzNfZ70rZvGoFTIZ7Mabah1vxYDP1qoL18O8SIzalWkGvbtdjnubXJH6yx3AikauA/exec';
