import app from '../src/unified-worker.mjs';
import assert from 'node:assert/strict';
const ASSETS={fetch:async r=>new Response(new URL(r.url).pathname)};
const env={ASSETS,DB:{prepare:()=>({first:async()=>null})},LOCAL_FAST:true};
const get=path=>app.fetch(new Request('https://finnie.example'+path),env,{});
for(const [path,want] of [['/','/home.html'],['/typing/','/typing/index.html'],['/css/style.css','/css/style.css']]){
  const r=await get(path);assert.equal(r.status,200);assert.equal(await r.text(),want);
}
const cv=await get('/cv');
assert.equal(cv.status,200);
assert.ok((await cv.text()).includes('<iframe src="https://hr.ontop-system.site/r/VdVzVFxlNm"'));
assert.equal((await get('/admin')).headers.get('Location'),'/login.html');
assert.equal((await get('/api/cv-theme')).status,410);
