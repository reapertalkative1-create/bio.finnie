import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {tetAsset,TET_URL,TET_SHA256} from '../src/tet-asset.mjs';
import {cvTheme} from '../src/cv-theme.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
test('Tet original 2K bytes and route',async()=>{
 const parts=Array.from({length:16},(_,i)=>read('public/assets/template/tet/part-'+String(i).padStart(2,'0')+'.bin'));
 const png=Buffer.concat(parts);assert.equal(png.length,5433255);assert.equal(createHash('sha256').update(png).digest('hex'),TET_SHA256);
 assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),2559);
 const env={ASSETS:{fetch:async req=>new Response(parts[Number(new URL(req.url).pathname.match(/part-(\d+)/)[1])])}};
 const r=await tetAsset(new Request('https://example.test'+TET_URL),env);assert.deepEqual(Buffer.from(await r.arrayBuffer()),png);
});
test('Tet activation preserves existing options and requires admin',async()=>{
 let saved;const env={CV_BUCKET:{put:async(k,v)=>{saved=JSON.parse(v)}}};
 for(const active of ['tet','christmas','default']){const req=new Request('https://example.test/api/cv-theme',{method:'PUT',body:JSON.stringify({active,templates:[]})});await cvTheme(req,env,async()=>{});assert.equal(saved.active,active);}
 await assert.rejects(cvTheme(new Request('https://example.test/api/cv-theme',{method:'PUT',body:'{}'}),env,async()=>{throw Error('unauthorized')}),/unauthorized/);
});
test('Three built-in theme options, separate renderer and motion',()=>{
 const html=read('public/admin.html').toString();for(const id of ['default','christmas','tet'])assert.match(html,new RegExp('data-theme-choice="'+id+'"'));
 const source=read('public/js/image-export.js').toString();assert.match(source,/active==='tet'&&theme.image/);assert.match(source,/active==='christmas'&&theme.image/);
 assert.doesNotMatch(read('public/js/tet-original.js').toString(),/Path2D/);
 assert.match(read('public/js/tet-original.js').toString(),/destination-in/);
 const mask=read('public/assets/template/tet-portrait-alpha.png');
 assert.equal(mask.readUInt32BE(16),740);assert.equal(mask.readUInt32BE(20),780);
 assert.equal(createHash('sha256').update(mask).digest('hex'),'89e65343dd673c432e2292afa7e8caf4042629ade42e9a07854610805258837c');
 assert.match(read('public/js/christmas-motion.js').toString(),/tet-animated/);
});

test('Tet keeps the original portrait geometry fixed when personal fields expand',async()=>{
 const window={},draws=[],image={naturalWidth:2048,naturalHeight:2559},photo={naturalWidth:400,naturalHeight:500};
 const c=new Proxy({measureText(t){return {width:[...String(t)].length*7};},createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},drawImage(...a){draws.push(a);}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas={width:0,height:0,getContext:()=>c};
 const layers=[];
 class Image{set src(url){assert.equal(url,'/assets/template/tet-portrait-alpha.png');this.naturalWidth=740;this.naturalHeight=780;this.onload();}}
 const document={createElement(){const list=[],ctx={setTransform(){},drawImage(...args){list.push({mode:this.globalCompositeOperation||'source-over',args});},getImageData(x,y,w,h){const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<data.length;i+=4){data[i]=12;data[i+1]=110;data[i+2]=185;data[i+3]=255;}return {data,width:w,height:h};},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};},putImageData(data){this.painted=data;}};const layer={width:0,height:0,getContext:()=>ctx};layers.push({layer,list});return layer;}};
 runInNewContext(read('public/js/tet-original.js').toString(),{window,Image,document});
 const renderer=window.FinnieTetOriginal;await renderer.preparePortrait();
 function render(values){draws.length=0;const m={values,experiences:[],languages:[]};const q=renderer.render(canvas,m,photo,1,true,image);const r=renderer.render(canvas,m,photo,1,false,image);assert.equal(q.height,r.height);const {layer,list}=layers.at(-1);assert.equal(list.length,2);assert.equal(list[0].args[0],photo);assert.equal(list[1].mode,'destination-in');assert.equal(list[1].args[0].naturalWidth,740);return {height:r.height,photo:list[0].args.slice(1),left:draws.find(a=>a[0]===image&&a[5]===0&&a[6]===150).slice(1),placement:draws.find(a=>a[0]===layer).slice(1)};}
 const initial=render({fullname:'NGUYỄN VĂN A',folk:'Kinh'});
 const empty=render({fullname:'NGUYỄN VĂN A',folk:''});
 const long=render({fullname:'NGUYỄN '.repeat(100),folk:'Ra Glai',address:'Địa chỉ thử nghiệm '.repeat(30)});
 assert.equal(initial.height,empty.height);assert.ok(long.height>initial.height);
 assert.deepEqual(initial.photo,empty.photo);assert.deepEqual(initial.photo,long.photo);
 assert.deepEqual(initial.left,long.left);assert.deepEqual(initial.placement,long.placement);
 assert.ok(layers.some(l=>l.list.some(d=>d.args[0]===image&&Math.abs(d.args[2]-260*image.naturalHeight/825)<1e-8)),'Water texture must be sampled from clear original artwork');
 assert.doesNotMatch(read('public/js/tet-original.js').toString(),/crop\(0,374,230,1,/);
});

test('Tet glow is deterministic and limited to the inserted water',()=>{
 const source=read('public/js/tet-original.js').toString();
 const helper=source.slice(source.indexOf(' function addTetAmbientGlow('),source.indexOf(' function render('));
 const glow=runInNewContext(helper+'\naddTetAmbientGlow');
 const collect=extra=>{const events=[];const ctx=new Proxy({createRadialGradient(...args){events.push(['glow',...args]);return {addColorStop(){}};},rect(...args){events.push(['clip',...args]);}},{get(o,k){return k in o?o[k]:()=>{};}});glow(ctx,extra);return events;};
 assert.deepEqual(collect(0),[]);
 const a=collect(134);assert.deepEqual(a,collect(134));assert.deepEqual(a[0],['clip',7,389,216,113]);
 assert.ok(a.filter(e=>e[0]==='glow').length>5);
 assert.ok(collect(350).length>a.length);
});
