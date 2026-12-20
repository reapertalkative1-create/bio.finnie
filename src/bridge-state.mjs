const names=new Set(['telegram-session','telegram-app-config','telegram-settings']);
export const STATE_LIMIT=2*1024*1024;
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
const reply=(status,body=null)=>new Response(body,{status,headers:{'Cache-Control':'no-store','Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','X-Finnie-Bridge-State':'1'}});
export async function bridgeState(req,e){
 if(e.LOCAL_FAST===true||e.BRIDGE_REMOTE_STATE!=='1'||! /^[a-f0-9]{64}$/i.test(e.BRIDGE_TOKEN||'')||!equal(req.headers.get('Authorization')||'','Bearer '+e.BRIDGE_TOKEN))return reply(403);
 const name=new URL(req.url).pathname.split('/').pop();if(!names.has(name)||new URL(req.url).pathname!=='/internal/bridge-state/'+name)return reply(404);
 const key='_finnie/bridge/'+name+'.enc';
 if(req.method==='GET'){const obj=await e.CV_BUCKET.get(key);return obj?reply(200,obj.body):reply(404);}
 if(req.method==='DELETE'){await e.CV_BUCKET.delete(key);return reply(204);}
 if(req.method!=='PUT')return reply(405);
 if(Number(req.headers.get('Content-Length'))>STATE_LIMIT||!req.body)return reply(413);
 const reader=req.body.getReader(),chunks=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>STATE_LIMIT){await reader.cancel();return reply(413);}chunks.push(value);}}finally{reader.releaseLock();}
 if(n<29)return reply(400);const data=new Uint8Array(n);let at=0;for(const c of chunks){data.set(c,at);at+=c.length;}await e.CV_BUCKET.put(key,data);return reply(204);
}
