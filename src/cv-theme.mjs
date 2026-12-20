/* Shared CV theme settings. Images are decorative backgrounds, not flattened CVs. */
const KEY='settings/cv-theme-v1.json';
const fail=(status,message)=>Object.assign(new Error(message),{status});
export async function readCVTheme(env){
 const obj=await env.CV_BUCKET?.get(KEY);
 return obj?JSON.parse(await obj.text()):{active:'default',templates:[]};
}
export async function cvTheme(req,env,admin){
 const bucket=env.CV_BUCKET;
 if(req.method==='GET')return readCVTheme(env);
 await admin();
 if(req.method!=='PUT')throw fail(405,'Phương thức không hợp lệ.');
 const reader=req.body?.getReader();if(!reader)throw fail(400,'Thiếu dữ liệu.');
 let length=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>10000000){await reader.cancel();throw fail(413,'Kho mẫu vượt 10 MB.');}parts.push(value);}}finally{reader.releaseLock();}
 let data;try{data=JSON.parse(await new Blob(parts).text());}catch{throw fail(400,'Dữ liệu không hợp lệ.');}
 if(!Array.isArray(data.templates)||data.templates.length>5)throw fail(400,'Tối đa 5 mẫu.');
 const ids=new Set(['default','christmas','tet']);
 const templates=data.templates.map(t=>{
  if(typeof t.id!=='string'||!/^custom-[a-f0-9-]{36}$/.test(t.id)||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>60||typeof t.image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(t.image)||t.image.length>1400000)throw fail(400,'Mẫu ảnh không hợp lệ.');
  ids.add(t.id);return {id:t.id,name:t.name.trim(),image:t.image};
 });
 if(!ids.has(data.active))throw fail(400,'Không tìm thấy mẫu.');
 const original=data.original||'';if(typeof original!=='string'||original.length>4000000||(original&&!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(original)))throw fail(400,'Ảnh mẫu PNG không hợp lệ.');const result={active:data.active,templates,original};await bucket.put(KEY,JSON.stringify(result));return result;
}
