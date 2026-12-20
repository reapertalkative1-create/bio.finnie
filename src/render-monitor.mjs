// Render monitoring is optional and independent of the CV archive / local mode.
import {bridgeConfigured} from './bridge.mjs';
export const LIMIT_GB=5;
export const EXHAUSTED='Render đã dùng hết 5 GB băng thông miễn phí tháng này. Kiểm tra Billing trên Render hoặc chuyển máy chủ; các chức năng cần Connector có thể tạm ngừng.';
const month=t=>new Date(t).toISOString().slice(0,7);
const key='_finnie/system/render-usage.json';
export const renderEnabled=e=>e.LOCAL_FAST!==true&&e.RENDER_KEEPALIVE==='1';
export function due(t){return Number.isFinite(t)&&Math.floor(t/60000)%14===0;}
export async function usageSnapshot(e,t=Date.now()){
 if(!renderEnabled(e))return null;
 try{const o=await e.CV_BUCKET.get(key);if(!o)return null;const s=JSON.parse(await o.text());return s.month===month(t)&&Number.isFinite(s.gb)&&s.gb>=0?s:null;}catch{return null;}
}
export async function bandwidthNotice(e){const s=await usageSnapshot(e);return {exhausted:!!s&&s.gb>=LIMIT_GB};}
// Render reports hourly usage by resource, not an instantaneous workspace billing total.
export function sumBandwidth(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('Missing bandwidth metrics');
 let total=0,points=0;for(const row of rows){const unit=String(row.unit||'').toLowerCase();const factor=unit==='gb'?1:unit==='mb'?1e-3:unit==='bytes'||unit==='b'?1e-9:null;if(factor===null||!Array.isArray(row.values))throw Error('Unexpected metric unit');const seen=new Set();for(const p of row.values){if(typeof p.timestamp!=='string'||!Number.isFinite(Date.parse(p.timestamp))||typeof p.value!=='number'||!Number.isFinite(p.value)||p.value<0||seen.has(p.timestamp))throw Error('Invalid metric');seen.add(p.timestamp);total+=p.value*factor;points++;}}
 if(!points)throw Error('No completed bandwidth samples');return total;
}
export async function refreshUsage(e,t=Date.now(),transport=fetch){
 if(!renderEnabled(e)||!e.RENDER_API_KEY)return null;
 const ids=[...new Set(String(e.RENDER_SERVICE_IDS||'').split(',').map(x=>x.trim()).filter(Boolean))];if(!ids.length||ids.length>50||ids.some(x=>!/^srv-[a-zA-Z0-9]+$/.test(x)))return null;
 const d=new Date(t),start=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
 const u=new URL('https://api.render.com/v1/metrics/bandwidth');u.searchParams.set('startTime',start.toISOString());u.searchParams.set('endTime',d.toISOString());for(const id of ids)u.searchParams.append('resource',id);
 const r=await transport(u,{headers:{Authorization:'Bearer '+e.RENDER_API_KEY,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Render metrics unavailable');const gb=sumBandwidth(await r.json());const s={month:month(t),gb,checkedAt:t};await e.CV_BUCKET.put(key,JSON.stringify(s));return s;
}
export async function renderTick(e,t=Date.now(),transport=fetch){
 if(!renderEnabled(e))return;
 // Epoch-minute modulo gives a true 14-minute interval, including hour boundaries.
 // Check metrics hourly, independently of the health request and CV maintenance.
 if(Math.floor(t/60000)%60===0)try{await refreshUsage(e,t,transport);}catch{console.warn('FINNIE: Render bandwidth metrics unavailable; check Billing.');}
 if(!due(t)||!bridgeConfigured(e))return;
 const s=await usageSnapshot(e,t);if(s&&s.gb>=LIMIT_GB)return;
 try{const r=await transport(new URL('/internal/health',e.BRIDGE_URL),{method:'POST',headers:{Authorization:'Bearer '+e.BRIDGE_TOKEN,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error();await r.body?.cancel();}catch{console.warn('FINNIE: Connector health request failed.');}
}
