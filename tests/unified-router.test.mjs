import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnifiedWorker} from '../src/unified-router.mjs';
const env={DB:{prepare:()=>({first:async()=>null})},ASSETS:{fetch:async r=>new Response(r.method==='HEAD'?null:new URL(r.url).pathname,{headers:{'Content-Type':'text/plain'}})}};
const cv={fetch:async r=>new Response('CV '+r.method+' '+new URL(r.url).pathname+new URL(r.url).search),scheduled:(event,e,c)=>[event,e,c]};
const app=createUnifiedWorker(cv);
const req=(p,method='GET')=>app.fetch(new Request('https://bio.example'+p,{method}),env,{});
test('homepage is separate from CV, with CSP',async()=>{const r=await req('/');assert.equal(await r.text(),'/home.html');assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(await (await req('/index.html')).text(),'/home.html');assert.equal(await (await req('/home.js')).text(),'/home.js');});
test('typing canonical paths and assets',async()=>{assert.equal((await req('/typing?x=1')).headers.get('Location'),'/typing/?x=1');assert.equal(await (await req('/typing/')).text(),'/typing/index.html');assert.equal(await (await req('/typing/assets/ocean-4k.webp')).text(),'/typing/assets/ocean-4k.webp');assert.equal((await req('/typing/','POST')).status,405);assert.equal(await (await req('/typing/','HEAD')).text(),'');});
test('Old CV entry points redirect without sending form bodies or search params',async()=>{
  assert.equal((await req('/cv?theme=test','HEAD')).headers.get('Location'),'https://hr.ontop-system.site/r/VdVzVFxlNm');
  assert.equal((await req('/cv','POST')).status,405);
  for(const p of ['/api/records','/api/records/id/image','/api/maintenance','/api/cv/access','/api/cv-theme','/api/stats','/api/telegram/send'])
    for(const method of ['GET','POST','DELETE'])assert.equal((await req(p,method)).status,410);
});
test('Jobs replace CV admin while authentication and bridge remain available',async()=>{
  for(const p of ['/admin','/admin.html','/admin/'])assert.equal(await (await req(p)).text(),'CV GET /admin/jobs');
  for(const p of ['/login.html','/internal/bridge-state/test'])assert.equal(await (await req(p)).text(),'CV GET '+p);
  assert.equal(await (await req('/api/login','POST')).text(),'CV POST /api/login');
  assert.equal(app.scheduled({cron:'*/5 * * * *'},env,'ctx'),undefined);
  const event={cron:'* * * * *'};
  assert.deepEqual(app.scheduled(event,env,'ctx'),[event,env,'ctx']);
});
