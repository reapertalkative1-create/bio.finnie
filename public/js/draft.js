/* FINNIE — device-local drafts, no password, 24-hour expiration. */
(function () {
  'use strict';
  const KEY='finnie.cv.draft.local', OLD='finnie.cv.draft.v4', LEGACY='pu88.cv.draft.v1', TTL=24*60*60*1000;
  function storage(){return window.localStorage;}
  // Full-size photos exceed localStorage quotas; keep them in IndexedDB, still device-local.
  function db(){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('Trình duyệt không hỗ trợ lưu ảnh gốc.'));return;}const req=window.indexedDB.open('finnie-draft-photos',1);req.onupgradeneeded=()=>req.result.createObjectStore('photos');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Không mở được kho ảnh bản nháp.'));req.onblocked=()=>reject(Error('Kho ảnh bản nháp đang bận.'));});}
  async function photoStore(mode,action){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('photos',mode),req=action(tx.objectStore('photos'));tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(Error('Không xử lý được ảnh gốc trong bản nháp.'));});}finally{d.close();}}
  const removePhoto=key=>key?photoStore('readwrite',s=>s.delete(key)).catch(()=>{}):Promise.resolve();
  function cleanupExpired(){if(!window.indexedDB)return;void photoStore('readwrite',s=>{const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(c){if(c.value.expires<=Date.now())c.delete();c.continue();}};return q;}).catch(()=>{});}

  function read(){
    const store=storage(), raw=store.getItem(KEY);
    if(!raw)return null;
    let item;try{item=JSON.parse(raw);}catch(_){throw new Error('Bản nháp bị hỏng. Hãy xóa bản nháp.');}
    if(!item||item.version!==5||!Number.isFinite(item.expires)||!item.data||typeof item.data!=='object')throw new Error('Bản nháp không hợp lệ.');
    if(item.expires<=Date.now()){store.removeItem(KEY);void removePhoto(item.photoKey);return null;}
    return item;
  }
  function protectedOld(){
    const store=storage(),raw=store.getItem(OLD);if(!raw)return false;
    try{const item=JSON.parse(raw);if(Number.isFinite(item?.expires)&&item.expires<=Date.now()){store.removeItem(OLD);return false;}}catch(_){}
    return true;
  }
  function status(){try{const item=read();return {available:true,exists:!!item,legacy:!!storage().getItem(LEGACY),protectedOld:protectedOld(),expires:item?.expires};}catch(_){return {available:false,exists:false,legacy:false,protectedOld:false};}}
  async function save(data){
    if(!data||typeof data!=='object')throw new Error('Bản nháp không hợp lệ.');
    const store=storage();let old;try{old=read();}catch(_){}const expires=Date.now()+TTL;let photoKey;const copy={...data};
    try{if(copy.originalPortrait){photoKey=window.crypto.randomUUID();await photoStore('readwrite',s=>s.put({original:copy.originalPortrait,expires},photoKey));delete copy.originalPortrait;}store.setItem(KEY,JSON.stringify({version:5,expires,data:copy,...(photoKey?{photoKey}:{})}));}catch(_){await removePhoto(photoKey);throw new Error('Không thể lưu bản nháp. Kiểm tra dung lượng hoặc quyền lưu trữ của trình duyệt.');}
    await removePhoto(old?.photoKey);
    store.removeItem(OLD);store.removeItem(LEGACY);
  }
  async function restore(){const item=read();if(!item)throw new Error('Bản nháp không còn hoặc đã hết hạn.');if(item.photoKey){const photo=await photoStore('readonly',s=>s.get(item.photoKey));if(!photo||photo.expires<=Date.now())throw Error('Ảnh gốc trong bản nháp không còn.');return {...item.data,originalPortrait:photo.original};}return item.data;}
  function restoreLegacy(){const raw=JSON.parse(storage().getItem(LEGACY));if(!raw||raw.version!==1)throw new Error('Bản nháp cũ không hợp lệ.');return raw;}
  function clear(){const store=storage();let key;try{key=JSON.parse(store.getItem(KEY))?.photoKey;}catch(_){}store.removeItem(KEY);void removePhoto(key);store.removeItem(OLD);store.removeItem(LEGACY);}
  cleanupExpired();window.FinnieDraft={status,save,restore,restoreLegacy,clear};
})();
