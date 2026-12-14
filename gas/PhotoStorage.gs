/**
 * Deploy in a separate Apps Script project as a web app, Execute as me,
 * access Anyone. Set SHOP_API_URL and PHOTO_FOLDER_ID in Script Properties.
 */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const request = JSON.parse(e.postData.contents);
    if (typeof request.token !== 'string' || !request.token) throw new Error('กรุณาเข้าสู่ระบบหลังบ้าน');
    const response = UrlFetchApp.fetch(props.getProperty('SHOP_API_URL'), {
      method: 'post',
      contentType: 'text/plain',
      payload: JSON.stringify({action: 'data.listAll', token: request.token}),
      muteHttpExceptions: true
    });
    if (!JSON.parse(response.getContentText()).ok) throw new Error('กรุณาเข้าสู่ระบบหลังบ้านใหม่');
    const image = request.image;
    const match = typeof image === 'string' && image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/);
    if (!match || match[2].length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) throw new Error('ไฟล์รูปใหญ่เกินกำหนดหรือเปิดไม่ได้');
    const bytes = Utilities.base64Decode(match[2]);
    if (bytes.length > MAX_PHOTO_BYTES) throw new Error('ไฟล์รูปใหญ่เกินกำหนด');
    const type = match[1];
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
    const name = Utilities.base64EncodeWebSafe(digest) + '.' + type.split('/')[1];
    const folder = DriveApp.getFolderById(props.getProperty('PHOTO_FOLDER_ID'));
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const existing = folder.getFilesByName(name);
      const file = existing.hasNext() ? existing.next() : folder.createFile(Utilities.newBlob(bytes, type, name));
      return photoJson({ok: true, id: file.getId()});
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return photoJson({ok: false, message: err.message});
  }
}

function doGet(e) {
  try {
    const id = e.parameter.photo;
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('ไม่พบรูป');
    const folderId = PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID');
    const file = DriveApp.getFileById(id);
    const parents = file.getParents();
    let inPhotoFolder = false;
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) inPhotoFolder = true;
    }
    if (!inPhotoFolder || file.isTrashed() || !PHOTO_TYPES.includes(file.getMimeType()) || file.getSize() > MAX_PHOTO_BYTES) {
      throw new Error('ไม่พบรูป');
    }
    return photoJson({ok: true, image: 'data:' + file.getMimeType() + ';base64,' + Utilities.base64Encode(file.getBlob().getBytes())});
  } catch (err) {
    return photoJson({ok: false, message: 'ไม่พบรูป'});
  }
}

function photoJson(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
