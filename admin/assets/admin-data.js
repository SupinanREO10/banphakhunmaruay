const ADMIN_CATEGORIES = [];
const ADMIN_PRODUCTS = [];
const ADMIN_ORDERS = [];
const ADMIN_PROMOTIONS = [];
const ADMIN_SALES_7D = [];
const ADMIN_SALES_6M = [];
const ADMIN_OPERATING_COSTS = [];
const ADMIN_CONTENT_LOG = [];
const ADMIN_NOTIFICATION_LOG = [];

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
  }));
  return {
    products, orders,
    operatingCosts: data.operatingCosts || [],
    contentLog: (data.contentLog || []).map(entry => ({
      ...entry, channel: entry.channel === 'fb2' ? 'fb1' : entry.channel
    })),
    notificationLog: data.notificationLog || [],
    promotions: (data.promotions || []).map(promotion => ({
      ...promotion,
      channel: [...new Set(String(promotion.channel || '').split(' + ')
        .map(channel => channel === 'เพจไหมใหม่ไม่ใหม่' ? 'เพจบ้านผ้าคุณมารวย' : channel))].join(' + ')
    })),
    categories: data.categories || [],
    ...buildSales(orders, products)
  };
}
