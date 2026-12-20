import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveCVPage} from '../src/cv-page.mjs';
import {cvTheme} from '../src/cv-theme.mjs';
import {buildCVPage} from '../scripts/cv-pages.mjs';
const env=()=>{let value;return {CV_BUCKET:{get:async()=>value?{text:async()=>value}:null,put:async(k,v)=>{value=v;}}};};
test('Server selects the independent page immediately after admin saves',async()=>{
 const e=env();assert.equal(await resolveCVPage(e),'/cv-default.html');
 for(const active of ['christmas','tet','default','christmas']){
  await cvTheme(new Request('https://example.test/api/cv-theme',{method:'PUT',body:JSON.stringify({active,templates:[]})}),e,async()=>{});
  assert.equal(await resolveCVPage(e),'/cv-'+active+'.html');
 }
});
test('Invalid saved theme falls back; legacy custom remains supported',async()=>{
 assert.equal(await resolveCVPage({CV_BUCKET:{get:async()=>({text:async()=>JSON.stringify({active:'constructor'})})}}),'/cv-default.html');
 const active='custom-12345678-1234-1234-1234-123456789abc';
 assert.equal(await resolveCVPage({CV_BUCKET:{get:async()=>({text:async()=>JSON.stringify({active,templates:[{id:active}]})})}}),'/index.html');
});
test('Standalone entry pages have only their own theme scripts',()=>{
 const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
 for(const id of ['default','christmas','tet']){
  const html=read('cv-'+id+'.html');
  assert.equal(html,buildCVPage(read('index.html'),id));
  assert.ok(html.includes('data-cv-theme="'+id+'"'));
  assert.ok(html.includes('id="cvForm"')&&html.includes('id="capture-cv"'));
  assert.equal(html.includes('js/christmas-original.js'),id==='christmas');
  assert.equal(html.includes('js/noel-layers.js'),id==='christmas');
  assert.equal(html.includes('js/tet-original.js'),id==='tet');
  assert.equal(html.includes('js/tet-page-motion.js'),id==='tet');
 }
});
