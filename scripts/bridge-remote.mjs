// Remote storage transfers only ciphertext. Never upload the encryption key.
import {writeFileSync,existsSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
const names=['telegram-session','telegram-app-config','telegram-settings'];
export function createRemoteState({url,token,dir,transport=fetch}){
 const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/'||! /^[a-f0-9]{64}$/i.test(token||''))throw Error('Invalid BRIDGE_STATE_URL or BRIDGE_TOKEN');
 const request=async(name,method,body)=>{if(!names.includes(name))throw Error('Invalid state name');return transport(new URL('/internal/bridge-state/'+name,u),{method,body,headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},redirect:'error',signal:AbortSignal.timeout(20000)});};
 return {async restore(){for(const name of names){const r=await request(name,'GET');const path=resolve(dir,name+'.enc');if(r.headers.get('X-Finnie-Bridge-State')!=='1')throw Error('Unexpected remote state endpoint');if(r.status===404){if(existsSync(path))unlinkSync(path);continue;}if(!r.ok)throw Error('Remote bridge state unavailable');const b=Buffer.from(await r.arrayBuffer());if(b.length<29||b.length>2*1024*1024)throw Error('Invalid remote bridge state');writeFileSync(path,b,{mode:0o600});}},async persist(name,bytes){const r=await request(name,bytes===null?'DELETE':'PUT',bytes===null?undefined:bytes);if(!r.ok||r.headers.get('X-Finnie-Bridge-State')!=='1')throw Error('Remote bridge state write failed');}};
}
