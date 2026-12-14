const ADMIN_CATEGORIES = [];
const ADMIN_PRODUCTS = [];
const ADMIN_ORDERS = [];
const ADMIN_PROMOTIONS = [];
const ADMIN_SALES_7D = [];
const ADMIN_SALES_6M = [];
const ADMIN_OPERATING_COSTS = [];
const ADMIN_CONTENT_LOG = [];
const ADMIN_NOTIFICATION_LOG = [];

// Match complete identifiers from the original seed. Keep real records with reused IDs.
const seedOrders = new Set([
  "ORD-1042|N-PSILK-0001|8500|2026-07-03",
  "ORD-1041|N-DRESS-0004|5200|2026-07-02",
  "ORD-1040|U-SILK-0015|2500|2026-06-30",
  "ORD-1039|N-SILK-0001|3900|2026-06-28",
  "ORD-1038|U-SHIRT-0006|1650|2026-06-27",
  "ORD-1037|N-SKIRT-0007|3200|2026-06-24",
  "ORD-1036|U-DRESS-0021|1800|2026-06-20",
]);

const seedCosts = new Set([
  "OPEX001|LINE OA แพ็กเกจ Basic|1280|2026-07-01",
  "OPEX002|ค่าโดเมน khunmaruay.com|450|2026-01-15",
  "OPEX003|Cloudinary แพ็กเกจใช้งาน|0|2026-07-01",
  "OPEX004|ถุง/กล่องพัสดุ + ค่าส่งเฉลี่ยต่อออเดอร์|65|2026-07-01",
  "OPEX005|ยิงโฆษณาเฟซบุ๊กช่วงเปิดตัว LINE OA|1500|2026-06-20",
  "OPEX006|ค่าธรรมเนียมโอนเงิน/PromptPay|120|2026-07-01",
]);

const seedContent = new Set([
  "2026-07-02 18:30|line|412|58",
  "2026-07-02 18:31|fb1|960|74",
  "2026-07-01 09:00|line|498|121",
  "2026-06-30 20:00|fb2|640|52",
  "2026-06-29 12:00|web|210|9",
  "2026-06-28 08:15|line|1|1",
  "2026-06-27 19:00|fb1|1120|96",
  "2026-06-24 10:00|fb2|530|41",
  "2026-06-20 21:00|line|380|33",
  "2026-06-18 17:45|web|180|7",
]);

const seedNotifications = new Set([
  "ORD-1040|2026-06-30 14:20|แจ้งเลขพัสดุ",
  "ORD-1039|2026-06-28 08:15|แจ้งเลขพัสดุ",
  "ORD-1036|2026-06-23 10:05|ขอรีวิวสินค้า",
]);

function logTime(value) {
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d/.test(value)) return value.slice(0, 16);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
}

function buildSales(orders, products, now = new Date()) {
  const today = new Date(shopDate(now) + 'T00:00:00Z');
  const days = new Map();
  const months = new Map();
  const byCode = new Map(products.map(p => [p.code, p.mainCat]));
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(today.getTime() - offset * 86400000);
    days.set(shopDate(date), {
      day: date.toLocaleDateString('th-TH', { day:'numeric', month:'short', timeZone:'UTC' }),
      value: 0
    });
  }
  for (let offset = 5; offset >= 0; offset--) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - offset, 1));
    months.set(shopDate(date).slice(0, 7), {
      month: date.toLocaleDateString('th-TH', { month:'short', year:'2-digit', timeZone:'UTC' }),
      newAmount: 0, secondAmount: 0, otherAmount: 0
    });
  }
  for (const order of orders) {
    if (order.status === 'ยกเลิก') continue;
    const date = shopDate(order.date);
    const day = days.get(date);
    if (day) day.value += order.amount;
    const month = months.get(date.slice(0, 7));
    if (!month) continue;
    const cat = byCode.get(order.productCode) || order.mainCat;
    if (cat === 'second') month.secondAmount += order.amount;
    else if (cat === 'new') month.newAmount += order.amount;
    else month.otherAmount += order.amount;
  }
  return { sales7d: [...days.values()], sales6m: [...months.values()] };
}

function cleanAdminData(data) {
  const products = catalogProducts(data.products);
  const orders = (data.orders || []).map(o => ({
    ...o, amount: Number(o.amount) || 0, date: shopDate(o.date)
  })).filter(o => !seedOrders.has([o.orderId, o.productCode, o.amount, o.date].join('|')));
  const operatingCosts = (data.operatingCosts || []).filter(c =>
    !seedCosts.has([c.code, c.item, c.amount, shopDate(c.date)].join('|')));
  const contentLog = (data.contentLog || []).filter(c =>
    !seedContent.has([logTime(c.date), c.channel, c.reach, c.engagement].join('|')));
  const notificationLog = (data.notificationLog || []).filter(n =>
    !seedNotifications.has([n.orderId, logTime(n.date), n.type].join('|')));
  return {
    products, orders, operatingCosts, contentLog, notificationLog,
    promotions: catalogPromotions(data.promotions), categories: data.categories || [],
    ...buildSales(orders, products)
  };
}
