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
  return [...new Set(items.map(item => String(item).trim()).filter(Boolean)
    .map(channel => channel === 'fb2' ? 'fb1' : channel))];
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
  }).filter(p => p.code || p.name);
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
    promotions: data.promotions || []
  };
}

function productImages(product) {
  const spec = product.spec || {};
  const cover = spec.imageUrl || product.imageUrl || product.image_url;
  const photos = spec.photos || product.images || [];
  const sources = [cover, ...(Array.isArray(photos) ? photos : [])];
  return [...new Set(sources.filter(src => typeof src === 'string' &&
    (/^https:\/\//i.test(src) || /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/i.test(src))))];
}

function productDetailImages(product) {
  const links = product.spec?.detailImageUrls;
  return Array.isArray(links) ? links.filter(url => typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url)) : [];
}

function orderedProductPhotos(product) {
  const previews = productImages(product);
  const details = productDetailImages(product);
  const photos = Array.from({ length: Math.max(previews.length, details.length) }, (_, index) => ({
    index, preview: previews[index] || details[index], detail: details[index] || ''
  }));
  const stored = product.spec?.photoOrder;
  const order = Array.isArray(stored) ? stored : [];
  const byIndex = new Map(photos.map(photo => [photo.index, photo]));
  const ordered = [];
  for (const index of order) {
    if (!byIndex.has(index)) continue;
    ordered.push(byIndex.get(index));
    byIndex.delete(index);
  }
  return ordered.concat([...byIndex.values()]);
}

function productGallery(product) {
  return orderedProductPhotos(product).map(photo => photo.preview);
}

async function resolveProductImage(url, signal) {
  if (typeof PHOTO_STORAGE_URL === 'undefined' || !PHOTO_STORAGE_URL ||
      !url.startsWith(PHOTO_STORAGE_URL + '?photo=')) return url;
  const response = await fetch(url, {signal});
  const data = await response.json();
  if (!data.ok || !/^data:image\/(?:jpeg|png|webp);base64,/.test(data.image)) {
    throw new Error('เปิดไฟล์ภาพความละเอียดสูงไม่ได้');
  }
  return data.image;
}
