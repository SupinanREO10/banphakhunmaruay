// Ignore original seed rows still returned by older spreadsheets. A code alone can be reused.
const seedProducts = new Set([
  "N-PSILK-0001|ผ้าไหมพรีเมี่ยมยกดอก ทอมือแท้ 100%|8500",
  "N-PSILK-0002|ผ้าไหมพรีเมี่ยมมัดหมี่ ลายราชสำนัก|9900",
  "N-SILK-0001|ผ้าไหมมัดหมี่ลายโบราณ สีทองอิฐ|3900",
  "N-DRESS-0004|เดรสผ้าไหมทรงสุภาพ สีเบจนวล|5200",
  "N-SHIRT-0012|เสื้อผ้าไหมแขนสามส่วน ปักลายไทย|2450",
  "N-SKIRT-0007|ผ้าถุงไหมทอมือ ลายดอกพิกุล|3200",
  "U-SILK-0015|ผ้าไหมมือสอง ลายโบราณหายาก|2500",
  "U-DRESS-0021|เดรสผ้าไทยมือสอง สภาพดี ทรงคลาสสิก|1800",
  "U-SHIRT-0006|เสื้อคลุมผ้าไหมมือสอง สีม่วงเปลือกมังคุด|1650",
]);

const seedPromotions = new Set([
  "PROMO001|ลดต้อนรับสมาชิกใหม่|2026-07-01|2026-07-31",
  "PROMO002|Flash Sale ผ้าไหมพรีเมี่ยม|2026-07-03|2026-07-03",
  "PROMO003|ส่งฟรีทั่วประเทศ|2026-06-15|2026-07-15",
  "PROMO004|ลดล้างสต็อกสินค้ามือสอง|2026-05-01|2026-05-31",
]);

function shopDate(value) {
  const raw = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return raw;
  return new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

function parseCell(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}

function channelList(value) {
  const parsed = parseCell(value);
  const items = Array.isArray(parsed) ? parsed : String(parsed ?? '').split(/[,;|]+/);
  return items.map(item => String(item).trim()).filter(Boolean);
}

function catalogProducts(rows) {
  if (!Array.isArray(rows)) throw new Error('ไม่ได้รับรายการสินค้าจากระบบร้าน');
  return rows.filter(Boolean).map(row => {
    const spec = parseCell(row.spec ?? row.specJson ?? row.spec_json);
    const product = {
      ...row,
      code: String(row.code ?? '').trim(),
      name: String(row.name ?? '').trim(),
      mainCat: String(row.mainCat ?? row.main_cat ?? '').trim(),
      type: String(row.type ?? '').trim(),
      status: String(row.status ?? '').trim(),
      price: Number(String(row.price ?? 0).replace(/,/g, '')),
      highlight: ['true', '1', 'ใช่'].includes(String(row.highlight).toLowerCase()),
      spec: spec && typeof spec === 'object' ? spec : {}
    };
    const channels = row.publishedTo ?? row.published_to;
    if (channels != null) product.publishedTo = channelList(channels);
    return product;
  }).filter(p => (p.code || p.name) && !seedProducts.has([p.code, p.name, p.price].join('|')));
}

function catalogPromotions(rows) {
  return (rows || []).filter(p => !seedPromotions.has(
    [p.code, p.name, shopDate(p.start), shopDate(p.end)].join('|')
  ));
}

async function getStorefront() {
  const response = await fetch(API_BASE_URL, {
    method: 'POST', cache: 'no-store', body: JSON.stringify({action: 'storefront.get'})
  });
  const result = await response.json();
  if (!result.ok) throw new Error(result.message || result.error || 'โหลดหน้าร้านไม่สำเร็จ');
  const data = result.data;
  return {
    products: catalogProducts(data.products).filter(p => p.status !== 'ขายแล้ว'
      && (p.publishedTo == null || p.publishedTo.some(c => c.toLowerCase() === 'web' || c === 'เว็บแคตตาล็อก'))),
    categories: data.categories || [],
    promotions: catalogPromotions(data.promotions)
  };
}

function productImage(product) {
  const url = product.spec?.imageUrl || product.imageUrl || product.image_url || product.images?.[0];
  return typeof url === 'string' && /^https:\/\//i.test(url) ? url : '';
}
