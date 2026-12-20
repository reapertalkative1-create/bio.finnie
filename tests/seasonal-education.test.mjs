import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const name of ['christmas','tet'])test(name+' education: labels, long content and measured height agree',async()=>{
 const events=[],window={};let depth=0;
 const g={addColorStop(){}};
 const ctx=new Proxy({font:'20px Arial',measureText(t){const n=+(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1]||20);return {width:[...String(t)].length*n*.53,actualBoundingBoxLeft:0,actualBoundingBoxRight:n,actualBoundingBoxAscent:n*.7,actualBoundingBoxDescent:n*.2};},createLinearGradient(){return g;},createRadialGradient(){return g;},fillText(...a){events.push(a);},save(){depth++},restore(){depth--},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(128)};},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){}},{get(o,k){return k in o?o[k]:()=>{};}});
 const document={createElement(){return {width:0,height:0,getContext:()=>ctx};}};
 class Image{set src(url){Object.assign(this,url.includes('tet-portrait')?{naturalWidth:740,naturalHeight:780}:url.includes('mask')?{naturalWidth:2048,naturalHeight:2559}:{naturalWidth:192,naturalHeight:192});this.onload();}}
 runInNewContext(read('public/js/'+name+'-original.js'),{window,document,Image});
 const renderer=name==='tet'?window.FinnieTetOriginal:window.FinnieChristmasOriginal;
 await renderer.preparePortrait();
 for(const degree of ['1/12','5/12','6/12','9/12','10/12','12/12','Cao đẳng','Đại học'])for(const long of [false,true]){
  const m={values:{fullname:'NGUYỄN VĂN A',degree,school:long?'TRƯỜNG '.repeat(40):'TRƯỜNG A',major:long?'CÔNG NGHỆ THÔNG TIN '.repeat(12):'KẾ TOÁN',classification:'Giỏi',fromYear:'2020',toYear:'2024',introducer:'FINNIE'},experiences:[],languages:[]};
  const cv={width:0,height:0,getContext:()=>ctx},image={naturalWidth:2048,naturalHeight:2559};
  const measured=renderer.render(cv,m,null,1,true,image);events.length=0;
  const out=renderer.render(cv,m,{naturalWidth:400,naturalHeight:500},1,false,image);
  assert.equal(measured.height,out.height);assert.equal(depth,0);
  const labels=events.map(e=>String(e[0])),label=degree.includes('/')?(parseInt(degree)<=5?'TRƯỜNG TIỂU HỌC':parseInt(degree)<=9?'TRƯỜNG THCS':'TRƯỜNG THPT'):'TRƯỜNG HỌC';
  assert.ok(labels.includes(label+':'));assert.ok(labels.includes('TRÌNH ĐỘ HỌC VẤN:'));
  assert.equal(labels.includes('CHUYÊN NGÀNH:'),!degree.includes('/'));
 }
});
test('Admin renders with one selected theme and prefers HD within the 5 MB limit',async()=>{
 const a=read('public/js/admin-edit.js'),start=a.indexOf('async function render(m)'),end=a.indexOf('function show(blob)',start),helper=a.slice(start,end);
 const theme={active:'tet',image:{}},m={avatar:'test',values:{}};
 for(const mode of ['hd','large','verylong']){
  const calls=[],renderer={maskedModel(m,mode){assert.equal(mode,'admin');return m},fontsReady:Promise.resolve(),measure(m,t){assert.equal(t,theme);return {height:1500}},fits(h,s){return mode!=='verylong'||s===1},async createBlob(m,i,type,s,q,t){assert.equal(t,theme);assert.equal(type,'jpg');calls.push([s,q]);return {size:mode==='large'&&q===.94?6*1024*1024:1024}}};
  const render=runInNewContext(helper+';render',{renderer,editTheme:theme,Image:class{}});
  const blob=await render(m);assert.ok(blob.size<=5*1024*1024);
  assert.deepEqual(calls,mode==='hd'?[[2,.94]]:mode==='large'?[[2,.94],[2,.88]]:[[1,.94]]);
 }
 assert.match(read('public/css/admin-edit.css'),/cv-edit-preview-scroll #cvEditPreview\{[^}]*height:auto;max-height:none/);
});
