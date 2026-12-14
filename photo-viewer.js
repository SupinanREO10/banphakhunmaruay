const photoDialog = document.getElementById('photoDialog');
const photoViewport = document.getElementById('photoViewport');
const photoStage = document.getElementById('photoStage');
const photoFull = document.getElementById('photoFull');
const photoCount = document.getElementById('photoCount');
const photoPrevious = document.getElementById('photoPrevious');
const photoNext = document.getElementById('photoNext');
const photoZoomOut = document.getElementById('photoZoomOut');
const photoZoomIn = document.getElementById('photoZoomIn');
const photoReset = document.getElementById('photoReset');
const photoHint = document.getElementById('photoHint');
const photoLoading = document.getElementById('photoLoading');
let viewingProduct;
let photoIndex = 0;
let zoom = 1;
let photoRequest = 0;
let photoController;

function setPhotoZoom(value) {
  const width = photoViewport.clientWidth;
  const height = photoViewport.clientHeight;
  if (!width || !height) return;
  const centerX = (photoViewport.scrollLeft + width / 2) / (width * zoom);
  const centerY = (photoViewport.scrollTop + height / 2) / (height * zoom);
  zoom = Math.max(1, Math.min(4, value));
  photoStage.style.width = width * zoom + 'px';
  photoStage.style.height = height * zoom + 'px';
  photoViewport.scrollLeft = centerX * width * zoom - width / 2;
  photoViewport.scrollTop = centerY * height * zoom - height / 2;
  photoZoomOut.disabled = zoom === 1;
  photoZoomIn.disabled = zoom === 4;
  photoReset.textContent = Math.round(zoom * 100) + '%';
}

function setPhotoLoading(loading) {
  photoLoading.hidden = !loading;
  photoViewport.setAttribute('aria-busy', String(loading));
}

async function loadPhotoSource(url, signal) {
  const source = await resolveProductImage(url, signal);
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.src = source;
  await image.decode();
  return source;
}

async function showProductPhoto(index) {
  const images = viewingProduct.images;
  photoIndex = Math.max(0, Math.min(images.length - 1, index));
  const preview = images[photoIndex];
  const detail = viewingProduct.detailImages?.[photoIndex];
  const request = ++photoRequest;
  photoController?.abort();
  const controller = new AbortController();
  photoController = controller;
  photoFull.alt = viewingProduct.name + ' รูปที่ ' + (photoIndex + 1);
  const help = 'กด + แล้วเลื่อนภาพเพื่อดูเนื้อผ้า';
  photoHint.textContent = help;
  photoFull.removeAttribute('src');
  if (detail && detail !== preview) photoFull.src = preview;
  photoCount.textContent = (photoIndex + 1) + ' / ' + images.length;
  photoPrevious.disabled = photoIndex === 0;
  photoNext.disabled = photoIndex === images.length - 1;
  setPhotoZoom(1);
  setPhotoLoading(true);

  let timer;
  try {
    const source = await Promise.race([
      loadPhotoSource(detail || preview, controller.signal),
      new Promise((resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Photo load timed out'));
        }, 20000);
      })
    ]);
    if (photoDialog.open && request === photoRequest) {
      photoFull.src = source;
      photoHint.textContent = help;
    }
  } catch {
    if (photoDialog.open && request === photoRequest) {
      photoHint.textContent = detail && detail !== preview && photoFull.hasAttribute('src')
        ? 'เปิดภาพความละเอียดสูงไม่ได้ กำลังแสดงภาพย่อ'
        : 'โหลดรูปนี้ไม่ได้ กรุณาลองเปิดรูปอีกครั้ง';
    }
  } finally {
    clearTimeout(timer);
    if (request === photoRequest) setPhotoLoading(false);
  }
}

function openProductPhotos(product, index) {
  viewingProduct = product;
  document.getElementById('photoTitle').textContent = product.name;
  photoDialog.showModal();
  showProductPhoto(index);
}

document.getElementById('photoClose').addEventListener('click', () => photoDialog.close());
photoDialog.addEventListener('close', () => {
  photoRequest++;
  photoController?.abort();
  setPhotoLoading(false);
  photoFull.removeAttribute('src');
});
photoDialog.addEventListener('click', event => {
  if (event.target !== photoDialog) return;
  const bounds = photoDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) photoDialog.close();
});
photoPrevious.addEventListener('click', () => showProductPhoto(photoIndex - 1));
photoNext.addEventListener('click', () => showProductPhoto(photoIndex + 1));
photoZoomOut.addEventListener('click', () => setPhotoZoom(zoom - 0.5));
photoZoomIn.addEventListener('click', () => setPhotoZoom(zoom + 0.5));
photoReset.addEventListener('click', () => setPhotoZoom(1));
photoViewport.addEventListener('dblclick', () => setPhotoZoom(zoom === 1 ? 2 : 1));
photoFull.addEventListener('error', () => {
  if (photoDialog.open && photoFull.hasAttribute('src')) {
    photoFull.removeAttribute('src');
    if (photoLoading.hidden) photoHint.textContent = 'โหลดรูปนี้ไม่ได้ กรุณาลองเปิดรูปอีกครั้ง';
  }
});
window.addEventListener('resize', () => {
  if (photoDialog.open) setPhotoZoom(zoom);
});
for (const eventName of ['contextmenu', 'dragstart']) {
  document.addEventListener(eventName, event => {
    if (event.target.closest('.view-photo, .photo-viewport, .product-grid button img, .product-grid [aria-label^="ดูรูปที่"]')) {
      event.preventDefault();
    }
  });
}
