import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {christmasAsset,CHRISTMAS_URL,CHRISTMAS_SHA256} from '../src/christmas-asset.mjs';
import {cvTheme} from '../src/cv-theme.mjs';
const parts=Array.from({length:15},(_,i)=>readFileSync(new URL('../public/assets/template/christmas/part-'+String(i).padStart(2,'0')+'.bin',import.meta.url)));
test('Built-in Christmas PNG matches original file bytes and dimensions',async()=>{
 const png=Buffer.concat(parts);assert.equal(png.length,5276554);assert.equal(createHash('sha256').update(png).digest('hex'),CHRISTMAS_SHA256);assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),2559);
 const env={ASSETS:{fetch:async req=>new Response(parts[Number(new URL(req.url).pathname.match(/part-(\d+)/)[1])])}};const r=await christmasAsset(new Request('https://example.test'+CHRISTMAS_URL),env);assert.equal(r.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await r.arrayBuffer()),png);
 const cached=await christmasAsset(new Request('https://example.test'+CHRISTMAS_URL,{headers:{'If-None-Match':r.headers.get('etag')}}),env);assert.equal(cached.status,304);
});
test('Admin can activate built-in Christmas without uploading any image',async()=>{
 let saved;const env={CV_BUCKET:{put:async(k,v)=>{saved=JSON.parse(v);}}};
 const result=await cvTheme(new Request('https://example.test/api/cv-theme',{method:'PUT',body:JSON.stringify({active:'christmas',templates:[]})}),env,async()=>{});
 assert.equal(saved.active,'christmas');assert.equal(result.original,'');
 const req=new Request('https://example.test/api/cv-theme',{method:'PUT',body:JSON.stringify({active:'default',templates:[]})});await assert.rejects(cvTheme(req,env,async()=>{throw Error('unauthorized');}),/unauthorized/);
});
test('Admin has no original upload control and uses the built-in preview',()=>{
 const html=readFileSync(new URL('../public/admin.html',import.meta.url),'utf8');const section=html.match(/<section class="admin-card" id="cvThemeManager"[\s\S]*?<\/section>/)[0];assert.match(section,/data-original-preview/);assert.doesNotMatch(section,/type="file"|data-upload|data-original-file/);
});

const source=readFileSync(new URL('../public/js/christmas-original.js',import.meta.url),'utf8');
test('Approved Christmas PNG alpha mask is present and unchanged',()=>{
 const png=readFileSync(new URL('../public/assets/template/noel-original-photo-mask.png',import.meta.url));
 assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),2559);assert.equal(png[25],6);
 assert.equal(createHash('sha256').update(png).digest('hex'),'1aaced008e9924466f6ab992bfff2ae25fa35d5b293687b8b28f1520739ac736');
 assert.doesNotMatch(source,/new Path2D|FinnieChristmasPortraitFrame|paintBackground/);
});
async function harness(){
 const window={},calls=[],layers=[],requests=[];
 const placeholder={naturalWidth:192,naturalHeight:192},mask={naturalWidth:2048,naturalHeight:2559},photo={naturalWidth:300,naturalHeight:400},background={naturalWidth:2048,naturalHeight:2559};
 class MockImage{set src(url){requests.push(url);Object.assign(this,url.includes('mask.png')?mask:placeholder);this.onload();}}
 const document={createElement(){const canvas={width:0,height:0};const draws=[];const ctx={drawImage(...args){draws.push({mode:this.globalCompositeOperation||'source-over',args});},getImageData(x,y,w,h){const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<data.length;i+=4){data[i]=12;data[i+1]=110;data[i+2]=185;data[i+3]=255;}return {data,width:w,height:h};},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};},putImageData(data){canvas.painted=data;}};canvas.getContext=()=>ctx;layers.push({canvas,draws});return canvas;}};
 runInNewContext(source,{window,document,Image:MockImage});
 await window.FinnieChristmasOriginal.preparePortrait();
 assert.deepEqual(requests,['/assets/template/avatar-noel.webp','/assets/template/noel-original-photo-mask.png']);
 let depth=0;
 const ctx=new Proxy({measureText:t=>({width:t.length*10}),createLinearGradient:()=>({addColorStop(){}}),save(){depth++;},restore(){depth--;},setTransform(){},drawImage(...args){calls.push(args);},fillRect(){},fillText(){}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas={getContext:()=>ctx};
 function render(input,extra,scale){calls.length=0;window.FinnieChristmasOriginal.render(canvas,{values:extra?{gender:'Nam',fullname:'NGUYỄN '.repeat(50)}:{}},input,scale,false,background);assert.equal(depth,0);return layers.at(-1);}
 return {render,calls,layers,photo,background};
}
test('Christmas real and default portraits use PNG alpha, preserve ratio and draw once',async()=>{
 const {render,calls,layers,photo}=await harness();
 for(const extra of [0,69])for(const scale of [1,2,4])for(const input of [photo,null,{naturalWidth:300,naturalHeight:0}]){
  const layer=render(input,extra,scale);
  assert.equal(layer.draws.length,2);
  const [p,m]=layer.draws;
  assert.equal(p.mode,'source-over');assert.equal(m.mode,'destination-in');
  if(input===photo)assert.equal(p.args[0],photo);else assert.equal(p.args[0].naturalWidth,192);
  assert.ok(Math.abs(p.args[3]/p.args[4]-p.args[0].naturalWidth/p.args[0].naturalHeight)<1e-10);
  const maskLayer=layers.find(x=>x.canvas===m.args[0]);assert.ok(maskLayer);
  assert.equal(maskLayer.draws.length,3);const strips=maskLayer.draws.map(d=>d.args);
  for(let i=1;i<strips.length;i++)assert.ok(Math.abs(strips[i-1][6]+strips[i-1][8]-strips[i][6])<1e-8);
  assert.ok(Math.abs(strips[2][6]+strips[2][8]-700*1024/1101*scale)<1e-8);
  assert.equal(calls.filter(a=>a[0]===layer.canvas).length,1);
 }
});
test('Christmas theme waits for the approved mask and both pages load only the original renderer',()=>{
 const theme=readFileSync(new URL('../public/js/cv-theme.js',import.meta.url),'utf8');
 assert.match(theme,/if\(data\.active==='christmas'\)\{\[image\]=await Promise\.all\(\[christmasImage\(\),window\.FinnieChristmasOriginal\?\.preparePortrait\(\)\]/);
 for(const page of ['index.html','admin.html','cv-christmas.html']){
  const html=readFileSync(new URL('../public/'+page,import.meta.url),'utf8');
  assert.doesNotMatch(html,/js\/christmas-portrait-frame\.js/);
  assert.match(html,/js\/christmas-original\.js\?rev=[\w-]+/);
 }
});

test('Noel water seam uses original source pixels and preserves the lower border',async()=>{
 const {render,calls,layers,photo,background}=await harness();
 render(photo,0,1);
 assert.ok(calls.some(a=>a[0]===background&&a[5]===0&&a[6]===690&&a[7]===1101&&a[8]===10));
 assert.equal(layers.filter(l=>l.canvas.painted).length,0);
 render(photo,69,1);
 const patch=layers.find(l=>l.canvas.painted);
 assert.ok(patch,'Expanded area should use a local raster patch');
 const {data,width,height}=patch.canvas.painted;
 assert.equal(width,Math.round(389*background.naturalWidth/1101));
 assert.ok(height>Math.round(20*background.naturalHeight/1376));
 assert.ok(data.every((v,i)=>v===[12,110,185,255][i%4]),'Uniform water should remain unchanged');
 assert.equal(patch.draws.length,2);
 const [native,water]=patch.draws.map(d=>d.args);
 assert.equal(native[0],background);assert.equal(water[0],background);
 assert.equal(water[1],225*background.naturalWidth/1101);
 assert.ok(calls.some(a=>a[0]===patch.canvas&&a[1]===0&&a[2]===680&&a[3]===389&&a[4]>20));
 assert.ok(calls.some(a=>a[0]===background&&a[5]===389&&a[6]>690&&a[7]===712&&a[8]===10));
});
