import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {validateModel} from '../src/cv-model.mjs';
const exp={fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 2',toYear:'2022',companyName:'Demo',positionAgo:'HR',desPositionAgo:'a'.repeat(100)};
const ongoing={...exp,toMonth:'',toYear:'Hiện tại'};
const model=experiences=>({values:{fullname:'Demo',position:'HR',birthdate:'01/01/2000',gender:'Nam',country:'Việt Nam',folk:'Kinh',phone:'0901234567',email:'demo@example.invalid',address:'Hà Nội',degree:'12/12',school:'THPT Demo',introducer:'FINNIE'},experiences,languages:[],avatar:'data:image/jpeg;base64,/9j/2Q=='});
const check=(experiences,allowHR=false)=>validateModel(model(experiences),(_code,msg)=>Error(msg),()=>true,{allowHR});
test('Present is accepted from experience 2, never experience 1, for public and admin',()=>{
 for(const admin of [false,true]){
  assert.equal(check([exp,ongoing,ongoing],admin).experiences[2].toYear,'Hiện tại');
  assert.equal(check([exp,{...ongoing,toMonth:'Tháng 5'}],admin).experiences[1].toMonth,'');
  assert.equal(check([exp,exp],admin).experiences[1].toYear,'2022');
  assert.throws(()=>check([ongoing,exp],admin));
  assert.throws(()=>check([exp,{...exp,toMonth:''}],admin));
  assert.throws(()=>check([exp,{...ongoing,fromYear:'2100'}],admin));
  assert.throws(()=>check([exp,{...ongoing,fromMonth:''}],admin));
  assert.throws(()=>check([exp,{...ongoing,desPositionAgo:'a'.repeat(99)}],admin));
 }
});
test('CV image prints a present period without a fake month or numeric end year',()=>{
 const painted=[];
 const ctx=new Proxy({font:'20px Arial',measureText(t){return {width:String(t).length*8};},fillText(t){painted.push(String(t));},createLinearGradient(){return {addColorStop(){}};}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas={width:0,height:0,getContext:()=>ctx},window={};
 vm.runInNewContext(readFileSync(new URL('../public/js/image-export.js',import.meta.url),'utf8'),{window,document:{createElement:()=>canvas},Intl,Promise});
 window.FinnieImageCV.render(canvas,model([exp,ongoing]),null,1);
 const output=painted.join(' ');
 assert.match(output,/01\/2020\s*-\s*Hiện tại/);
 assert.match(output,/02\/2022/);
});
