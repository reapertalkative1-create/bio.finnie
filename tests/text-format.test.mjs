import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const window={};vm.runInNewContext(readFileSync(new URL('../public/js/text-format.js',import.meta.url),'utf8'),{window});
const {format,bind}=window.FinnieTextFormat;
const f=(s,mode,complete=false)=>format(s,s.length,s.length,mode,complete);
test('Education capitalizes completed words with accents, preserves acronyms and unfinished words',()=>{
 assert.equal(f('trường thpt nguyễn du ','education').value,'Trường THPT Nguyễn Du ');
 assert.equal(f('công nghệ thông tin','education').value,'Công Nghệ Thông tin');
 assert.equal(f('công nghệ thông tin','education',true).value,'Công Nghệ Thông Tin');
});
test('Skills sentence capitalization, comma spacing, pasted decimals and caret',()=>{
 for(const [input,expected] of [['giao tiếp tốt,làm việc nhóm.tin học.','Giao tiếp tốt, làm việc nhóm. Tin học. '],['đọc,  viết','Đọc, viết'],['đọc\nviết','Đọc\nViết'],['điểm 8.5, tốt','Điểm 8.5, tốt'],['giao tiếp.','Giao tiếp. ']]){const r=f(input,'skills');assert.equal(r.value,expected);assert.equal(r.start,expected.length);}
 const r=format('abc,def',4,4,'skills');assert.equal(r.value,'Abc, def');assert.equal(r.start,5);
});
test('Composition is deferred, deletion allowed, and untouched admin values preserved',()=>{
 const events={};const el={value:'nguyễn',selectionStart:6,selectionEnd:6,maxLength:700,addEventListener(n,fn){events[n]=fn;},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}};
 bind(el,'education');events.blur();assert.equal(el.value,'nguyễn');events.compositionstart();el.value='nguyễn ';events.input({isComposing:true});assert.equal(el.value,'nguyễn ');events.compositionend();assert.equal(el.value,'Nguyễn ');
 const skills={...el,value:'giao tiếp.',addEventListener(n,fn){events[n]=fn;}};bind(skills,'skills');events.input({inputType:'deleteContentBackward'});assert.equal(skills.value,'giao tiếp.');
});

test('Description formatting includes bullet lines and punctuation, with matching backend count',async()=>{
 const {descriptionLength:server}=await import('../src/cv-model.mjs');
 const client=window.FinnieTextFormat.descriptionLength;
 for(const [input,expected] of [['tư vấn,quản lý.hỗ trợ.','Tư vấn, quản lý. Hỗ trợ. '],['- hỗ trợ\n- tư vấn,giải đáp.','- Hỗ trợ\n- Tư vấn, giải đáp. '],['chăm sóc,','Chăm sóc, '],['- điểm 8.5','- Điểm 8.5']]){const r=f(input,'description');assert.equal(r.value,expected);assert.equal(r.start,expected.length);}
 for(const s of ['', '  a  ', 'a'.repeat(99),'a'.repeat(100),'  - \n -  ','a\u0301'.repeat(100)])assert.equal(client(s),server(s));
 assert.equal(client('a'.repeat(99)+'   '),99);assert.equal(client('a'.repeat(100)),100);assert.equal(client('  - \n -  '),0);assert.equal(client('a\u0301'.repeat(100)),100);
});

 test('Experience uppercase handles initial values, IME, accents, paste and caret',()=>{
 const events={};const el={value:'công ty ánh',selectionStart:3,selectionEnd:3,selectionDirection:'none',setAttribute(){},addEventListener(n,fn){events[n]=fn;},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}};
 let last;window.FinnieTextFormat.bindUppercase(el,()=>last=el.value);assert.equal(last,'CÔNG TY ÁNH');assert.equal(el.selectionStart,3);
 events.compositionstart();el.value='đặng';events.input({isComposing:true});assert.equal(el.value,'đặng');events.compositionend();assert.equal(last,'ĐẶNG');
 el.value='aßb';el.selectionStart=el.selectionEnd=2;events.input({inputType:'insertFromPaste'});assert.equal(last,'ASSB');assert.equal(el.selectionStart,3);
 el.value='';events.input({inputType:'deleteContentBackward'});assert.equal(last,'');
 });

test('Minimum description: 99 rejected and 100 accepted in client and server, for each experience',async()=>{
 const {validateModel}=await import('../src/cv-model.mjs');
 const {MIN_DESCRIPTION,bindDescription}=window.FinnieTextFormat;
 assert.equal(MIN_DESCRIPTION,100);
 const events={},attrs={};let validity='',complete=false;
 const el={value:'a'.repeat(99),maxLength:4000,getAttribute(k){return attrs[k]||null;},setAttribute(k,v){attrs[k]=v;},addEventListener(k,fn){(events[k]??=[]).push(fn);},setCustomValidity(v){validity=v;},setSelectionRange(){}};
 const counter={classList:{toggle(k,v){complete=v;}}};
 bindDescription(el,counter);assert.match(validity,/100 ký tự/);assert.match(counter.textContent,/99\/100/);assert.equal(complete,false);
 el.value='a'.repeat(100);for(const fn of events.input)fn({});assert.equal(validity,'');assert.match(counter.textContent,/100\/100/);assert.equal(complete,true);
 const exp={fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 2',toYear:'2022',companyName:'Demo',positionAgo:'HR',desPositionAgo:'a'.repeat(100)};
 const model={values:{fullname:'Demo',position:'HR',birthdate:'01/01/2000',gender:'Nam',country:'Việt Nam',folk:'Kinh',phone:'0901234567',email:'demo@example.invalid',address:'Hà Nội',degree:'12/12',school:'THPT Demo',introducer:'FINNIE'},experiences:[exp,exp],languages:[],avatar:'data:image/jpeg;base64,/9j/2Q=='};
 for(const allowHR of [false,true]){
   const check=m=>validateModel(m,(_code,msg)=>Error(msg),()=>true,{allowHR});
   assert.equal(check(model).experiences.length,2);
   for(const i of [0,1]){const copy=structuredClone(model);copy.experiences[i].desPositionAgo='a'.repeat(99);assert.throws(()=>check(copy),/100 ký tự/);}
 }
});
