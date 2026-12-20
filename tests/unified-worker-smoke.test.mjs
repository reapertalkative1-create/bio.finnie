import app from '../src/unified-worker.mjs';
import assert from 'node:assert/strict';
const seen=[];
const ASSETS={fetch:async r=>{seen.push(new URL(r.url).pathname);return new Response(new URL(r.url).pathname)}};
let active='default';
const CV_BUCKET={get:async key=>key==='settings/cv-theme-v1.json'?{text:async()=>JSON.stringify({active,templates:[]})}:null};
const env={ASSETS,CV_BUCKET,LOCAL_FAST:true};
const get=path=>app.fetch(new Request('https://finnie.example'+path),env,{});
for(const [path,want] of [['/','/home.html'],['/typing/','/typing/index.html'],['/cv','/cv-default.html'],['/css/style.css','/css/style.css']]){const r=await get(path);assert.equal(r.status,200);assert.equal(await r.text(),want)}
active='christmas';assert.equal(await (await get('/cv')).text(),'/cv-christmas.html');
active='tet';assert.equal(await (await get('/cv')).text(),'/cv-tet.html');
const theme=await get('/api/cv-theme');assert.equal(theme.status,200);assert.equal((await theme.json()).active,'tet');
console.log('PASS real Worker: home, typing, 3 CV themes, CSS and CV theme API');
