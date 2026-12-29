import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnifiedWorker} from '../src/unified-router.mjs';
const env={DB:{prepare:()=>({first:async()=>null})},ASSETS:{fetch:async r=>new Response(r.method==='HEAD'?null:new URL(r.url).pathname,{headers:{'Content-Type':'text/plain'}})}};
const cv={fetch:async r=>new Response('CV '+r.method+' '+new URL(r.url).pathname+new URL(r.url).search),scheduled:(event,e,c)=>[event,e,c]};
const app=createUnifiedWorker(cv);
const req=(p,method='GET')=>app.fetch(new Request('https://bio.example'+p,{method}),env,{});
test('homepage is separate from CV, with CSP',async()=>{const r=await req('/');assert.equal(await r.text(),'/home.html');assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(await (await req('/index.html')).text(),'/home.html');assert.equal(await (await req('/home.js')).text(),'/home.js');});
test('typing canonical paths and assets',async()=>{assert.equal((await req('/typing?x=1')).headers.get('Location'),'/typing/?x=1');assert.equal(await (await req('/typing/')).text(),'/typing/index.html');assert.equal(await (await req('/typing/assets/ocean-4k.webp')).text(),'/typing/assets/ocean-4k.webp');assert.equal((await req('/typing/','POST')).status,405);assert.equal(await (await req('/typing/','HEAD')).text(),'');});
test('CV entry points embed ONTOP without forwarding search params or accepting CV data',async()=>{
  for (const path of ['/cv','/cv/','/cv-default.html','/cv-tet.html','/cv-christmas.html']) {
    const r=await req(path+'?private=abc');
    assert.equal(r.status,200);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
    assert.ok(r.headers.get('Content-Security-Policy').endsWith('; frame-src https://hr.ontop-system.site'));
    const html=await r.text();
    assert.ok(html.includes('<iframe src="https://hr.ontop-system.site/r/VdVzVFxlNm"'));
    assert.doesNotMatch(html,/class="actions"|id="expand"|href="https:\/\/hr\.ontop-system\.site/);
    assert.doesNotMatch(html,/private=abc|<form /);
  }
  const head=await req('/cv','HEAD');
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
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

test('only successful static resources are reused between public pages',async()=>{
  for (const path of ['/assets/finnie-reef.webp','/assets/fonts/Nunito_Sans-200-3.BhFYcaJr.woff2','/typing/assets/finnie-hr-1280.webp','/typing/assets/ocean-1920.webp']) {
    const r=await req(path);
    assert.equal(r.headers.get('cache-control'),'public, max-age=86400');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  }
  for (const path of ['/js/finnie-nav.js','/css/ocean-theme.css?rev=1','/css/ocean-poses.css?rev=phone-1','/home.js','/typing/app.js']) {
    assert.equal((await req(path)).headers.get('cache-control'),'public, max-age=300');
  }
  for (const path of ['/','/typing/','/typing/index.html','/cv','/go/telegram/hr']) {
    assert.equal((await req(path)).headers.get('cache-control'),'no-store');
  }
  for (const path of ['/api/jobs','/api/greetings','/api/benefits','/api/telegram-links','/admin/jobs','/js/admin-jobs.js']) {
    assert.equal(await (await req(path)).text(),'CV GET '+path);
  }
  for (const response of [new Response(null,{status:404}), new Response(null,{headers:{'Set-Cookie':'test=1'}})]) {
    const r=await app.fetch(new Request('https://bio.example/assets/finnie-test.webp'),{...env,ASSETS:{fetch:async()=>response}},{});
    assert.equal(r.headers.has('cache-control'),false);
  }
});
