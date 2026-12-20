/* Keep source bytes separately from the cropped CV portrait. */
(function(){'use strict';
 const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/bmp':'bmp'};
 const limit=5*1024*1024;
 function nameFor(name,type){const ext=types[type];const base=String(name||'anh-chan-dung').replace(/[^\p{L}\p{N} ._()-]/gu,'_').replace(/\.[^.]+$/,'').trim().slice(0,150)||'anh-chan-dung';return base+'.'+ext;}
 function read(file){if(!types[file.type]||!file.size||file.size>limit)return Promise.reject(Error('Chọn ảnh JPG, PNG, WEBP, GIF hoặc BMP tối đa 5 MB.'));return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({data:String(r.result),name:nameFor(file.name,file.type)});r.onerror=()=>reject(Error('Không thể đọc ảnh gốc.'));r.readAsDataURL(file);});}
 function valid(o){return !!o&&typeof o.name==='string'&&typeof o.data==='string'&&/^data:image\/(jpeg|png|webp|gif|bmp);base64,/.test(o.data)&&o.data.length<=Math.ceil(limit/3)*4+40;}
 function download(o){if(!valid(o))throw Error('Không có ảnh gốc.');const [head,body]=o.data.split(','),type=head.slice(5,-7);const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type}));const a=document.createElement('a');a.href=url;a.download=nameFor(o.name,type);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 window.FinniePortrait={read,valid,download};
})();
