// Server-to-server Drive transport. Google OAuth credentials never leave Apps Script.
const urlPattern=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const tokenPattern=/^[a-f0-9]{64}$/i;
const idPattern=/^[A-Za-z0-9_-]{10,160}$/;
const MAX=24*1024*1024;
const base='https://www.googleapis.com/drive/v3/files';
export const scriptDriveConfigured=e=>urlPattern.test(e.FINNIE_DRIVE_URL||'')&&tokenPattern.test(e.FINNIE_DRIVE_TOKEN||'')&&idPattern.test(e.GOOGLE_FOLDER_ID||'');
export const driveConfigured=e=>scriptDriveConfigured(e)||Boolean(e.GOOGLE_CLIENT_ID&&e.GOOGLE_CLIENT_SECRET&&e.GOOGLE_REFRESH_TOKEN&&e.GOOGLE_FOLDER_ID);
export const scriptDriveConnection=e=>({url:e.FINNIE_DRIVE_URL,token:e.FINNIE_DRIVE_TOKEN,folder:e.GOOGLE_FOLDER_ID});
function encode(bytes){
 const b=new Uint8Array(bytes);
 if(b.length>MAX)throw Error('DRIVE_SCRIPT_SIZE');
 if(typeof b.toBase64==='function') return b.toBase64();
 const chunks=[]; // Multiple of 3 to avoid padding in the middle.
 for(let i=0;i<b.length;i+=24576)chunks.push(btoa(String.fromCharCode(...b.subarray(i,i+24576))));
 return chunks.join('');
}
function decode(s){
 if(typeof s!=='string'||s.length>Math.ceil(MAX/3)*4)throw Error('DRIVE_SCRIPT_SIZE');
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);
 const raw=atob(s),b=new Uint8Array(raw.length);
 for(let i=0;i<b.length;i++)b[i]=raw.charCodeAt(i);
 return b;
}
export async function scriptDriveRequest(t,fields,transport=fetch){
 if(!urlPattern.test(t?.url||'')||!tokenPattern.test(t?.token||'')||!idPattern.test(t?.folder||''))throw Error('DRIVE_SCRIPT_CONFIG');
 const signal=AbortSignal.timeout(45000);
 const req=(url,init)=>transport(url,{...init,signal,redirect:'manual'});
 let r=await req(t.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,token:t.token})});
 if([301,302,303].includes(r.status)){
  let dest;try{dest=new URL(r.headers.get('Location'));}catch{throw Error('DRIVE_SCRIPT_REDIRECT');}
  if(dest.origin!=='https://script.googleusercontent.com'||dest.username||dest.password)throw Error('DRIVE_SCRIPT_REDIRECT');
  r=await req(dest.href,{method:'GET'});
 }
 if(!r.ok)throw Error('DRIVE_SCRIPT_HTTP');
 const out=await r.json();
 if(!Number.isInteger(out?.status)||out.status<200||out.status>599)throw Error('DRIVE_SCRIPT_RESPONSE');
 if(out.status===204)return new Response(null,{status:204});
 if(fields.op==='read'&&out.status===200)return new Response(decode(out.data),{status:200});
 return new Response(JSON.stringify(out.data??null),{status:out.status,headers:{'Content-Type':'application/json'}});
}
export async function scriptDriveGoogle(t,url,opts={},transport=fetch){
 if(url===base+'/generateIds?count=1&space=drive&type=files'&&(!opts.method||opts.method==='GET'))return scriptDriveRequest(t,{op:'generate'},transport);
 const u=new URL(url),match=/^\/drive\/v3\/files\/([A-Za-z0-9_-]{10,160})$/.exec(u.pathname);
 if(u.origin!=='https://www.googleapis.com'||!match)throw Error('DRIVE_SCRIPT_PATH');
 const id=match[1],method=opts.method||'GET';
 if(method==='DELETE'&&!u.search)return scriptDriveRequest(t,{op:'delete',id},transport);
 if(method==='GET'&&u.search==='?alt=media')return scriptDriveRequest(t,{op:'read',id},transport);
 if(method==='GET'&&u.search==='?fields=id,size,sha256Checksum,trashed,parents,appProperties')return scriptDriveRequest(t,{op:'meta',id},transport);
 throw Error('DRIVE_SCRIPT_OPERATION');
}
export async function scriptDriveUpload(t,meta,bytes,transport=fetch){
 if(!idPattern.test(meta.id||'')||meta.parents?.length!==1||meta.parents[0]!==t.folder)throw Error('DRIVE_SCRIPT_FOLDER');
 return scriptDriveRequest(t,{op:'upload',id:meta.id,name:meta.name,finnieId:meta.appProperties.finnieId,data:encode(bytes)},transport);
}
