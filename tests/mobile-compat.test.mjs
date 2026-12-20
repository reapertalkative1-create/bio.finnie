import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Mobile compatibility: legacy image load and rounded Canvas paths work without modern browser APIs',async()=>{
 const window={},calls=[];
 const context=new Proxy({roundRect:undefined,font:'20px Arial',measureText(t){const size=+(this.font.match(/(\d+)px/)?.[1]||20);return {width:String(t).length*size*.5,actualBoundingBoxLeft:0,actualBoundingBoxRight:size*.5,actualBoundingBoxAscent:size*.7,actualBoundingBoxDescent:size*.2};},createLinearGradient(){return {addColorStop(){}};},quadraticCurveTo(){calls.push('curve');}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas={getContext:()=>context,width:0,height:0};
 vm.runInNewContext(read('public/js/image-export.js'),{window,document:{createElement:()=>canvas},Intl,Promise});
 const r=window.FinnieImageCV;await r.fontsReady;
 await r.readyImage({complete:true,naturalWidth:100});
 await assert.rejects(r.readyImage({complete:true,naturalWidth:0}),/Ảnh không hợp lệ/);
 const listeners={};const img={complete:false,naturalWidth:0,addEventListener(n,fn){listeners[n]=fn;},removeEventListener(n){delete listeners[n];}};
 const ready=r.readyImage(img);img.complete=true;img.naturalWidth=50;listeners.load();await ready;
 assert.deepEqual(Object.keys(listeners),[]);
 r.render(canvas,{values:{fullname:'Nguyễn Minh An',additionalSkills:'Giao tiếp',introducer:'FINNIE'},languages:[],experiences:[]},null,1);
 assert.ok(calls.length>0);assert.ok(canvas.height>=1280);
});
test('Mobile UI: touch-friendly date selection, deferred preview and refreshed script references',()=>{
 const app=read('public/js/app.js'),layout=read('public/js/layout.js'),html=read('public/index.html');
 assert.match(app,/FinnieCalendar\.mount\(input/);
 assert.match(read("public/js/calendar.js"),/trigger\.addEventListener\('click'/);
 assert.match(app,/if \(previewHidden\(\)\) measuredHeight=renderer\.measure\(model\)\.height/);
 assert.match(layout,/cv-view-changed/);
 assert.match(html,/js\/app\.js\?rev=[\w-]+/);
 for(const page of ['index.html','admin.html','cv-default.html','cv-christmas.html','cv-tet.html']){
  const source=read('public/'+page);
  const scripts=Array.from(source.matchAll(/<script\s+src="([^"]+)"/g),m=>m[1]);
  const required=['js/cv-theme.js',...(page==='cv-default.html'?[]:page==='cv-tet.html'?['js/tet-original.js']:['js/christmas-original.js']),'js/image-export.js'];
  const indexes=required.map(path=>{
   const matches=scripts.map((url,i)=>({url,i})).filter(x=>x.url.split('?')[0]===path);
   assert.equal(matches.length,1,page+': '+path+' must load exactly once');
   assert.match(matches[0].url,/\?rev=.+/);
   return matches[0].i;
  });
  assert.ok(indexes.every((i,n)=>n===0||i>indexes[n-1]),page+': theme scripts must load in dependency order');
 }
 assert.match(html,/mobile-save-help/);
 for(const name of ['index.html','admin.html','login.html'])assert.match(read('public/'+name),/js\/dialog\.js\?rev=mobile-touch/);
});
