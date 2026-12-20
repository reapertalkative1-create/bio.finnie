import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Education native picker contains every grade 1/12–12/12 plus college and university; data and HTML agree',()=>{
 const window={};vm.runInNewContext(read('public/js/data.js'),{window});
 const html=read('public/index.html'),app=read('public/js/app.js');
 const select=html.match(/<select[^>]*id="degree"[^>]*>[\s\S]*?<\/select>/)[0];
 const options=[...select.matchAll(/<option value="([^"]*)">/g)].map(m=>m[1]);
 assert.deepEqual(options,['','Đại học','Cao đẳng',...Array.from({length:12},(_,i)=>`${12-i}/12`)]);
 assert.deepEqual(options.slice(1),Array.from(window.APP_DATA.degrees));
 assert.match(app,/degreeInput\.addEventListener\("change", \(\) => \{ syncEducation\(\); scheduleSync\(\); \}\)/);
 assert.match(app,/function advancedEducation\(\) \{ return \["Đại học", "Cao đẳng"\]\.includes\(selects.degree.value\); \}/);
 assert.match(app,/selects.degree.setValue\(degree\)/);
});
test('Canvas shows each education grade and school type and suppresses university-only fields',()=>{
 const painted=[]; const ctx=new Proxy({font:'20px Arial',measureText(t){return {width:String(t).length*10};},fillText(t){painted.push(String(t));},createLinearGradient(){return {addColorStop(){}};}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas={width:0,height:0,getContext:()=>ctx},window={};
 vm.runInNewContext(read('public/js/image-export.js'),{window,document:{createElement:()=>canvas},Intl,Promise});
 for(let i=1;i<=12;i++){painted.length=0; const degree=`${i}/12`;window.FinnieImageCV.render(canvas,{values:{degree,school:'Trường Demo',major:'HIDE-MAJOR',classification:'HIDE-CLASS',fromYear:'2018',toYear:'2022'},experiences:[],languages:[]},null,1);assert.ok(painted.includes(degree),degree);assert.ok(painted.includes('TRƯỜNG DEMO'));assert.ok(painted.includes((i<=5?'TRƯỜNG TIỂU HỌC':i<=9?'TRƯỜNG THCS':'TRƯỜNG THPT')+':'));assert.doesNotMatch(painted.join(' '),/HIDE-/);}
});

test('All education grades require a school and the degree itself is mandatory',()=>{
 const html=read('public/index.html'),app=read('public/js/app.js');
 assert.match(html,/<select[^>]*id="degree"[^>]*required/);
 assert.match(app,/school.required = true; school.disabled = false;/);
 assert.match(app,/if \(!v.degree\) fail\(degreeInput,/);
 assert.match(app,/else if \(!v.school\) fail\(/);
 assert.match(app,/school: selects.degree.value \? uppercaseVN\(val\("school"\)\) : ""/);
});

test('School field is visible and required in initial HTML, even before app initialization',()=>{
 const html=read('public/index.html'),app=read('public/js/app.js');
 assert.match(html,/<div class="education-details" id="educationDetails">/);
 assert.match(html,/<input[^>]*id="school"[^>]*required/);
 assert.doesNotMatch(html,/<input[^>]*id="school"[^>]*disabled/);
 assert.equal([...html.matchAll(/data-advanced-education hidden>/g)].length,3);
 assert.match(app,/group.hidden = false;/);
 assert.match(app,/degreeInput.addEventListener\("input"/);
 assert.doesNotMatch(app,/window.FinnieImageCV.schoolLabel/);
});


test('Education text is uppercase in both editors, restored drafts and backend',async()=>{
 const app=read('public/js/app.js'),admin=read('public/js/admin-edit.js');
 assert.match(app,/\["school","major"\]\.forEach\(id => window\.FinnieTextFormat\.bindUppercase/);
 assert.match(admin,/if\(name==='school'\|\|name==='major'\)window\.FinnieTextFormat\.bindUppercase/);
 assert.match(app,/uppercaseVN\(clean\(raw.fields.school\)\)/);
 assert.match(app,/uppercaseVN\(clean\(raw.fields.major\)\)/);
 const {validateModel}=await import('../src/cv-model.mjs');
 const exp={fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 2',toYear:'2022',companyName:'Demo',positionAgo:'HR',desPositionAgo:'Mô tả công việc. '.repeat(12)};
 const data={values:{fullname:'Demo',position:'HR',birthdate:'01/01/2000',gender:'Nam',country:'Việt Nam',folk:'Kinh',phone:'0901234567',email:'demo@example.invalid',address:'Hà Nội',degree:'Đại học',school:'đại học văn lang',major:'công nghệ thông tin',fromYear:'2018',toYear:'2022',classification:'Khá'},experiences:[exp,exp],languages:[],avatar:'data:image/jpeg;base64,/9j/2Q=='};
 const result=validateModel(data,(_code,msg)=>Error(msg),()=>true);
 assert.equal(result.values.school,'ĐẠI HỌC VĂN LANG');assert.equal(result.values.major,'CÔNG NGHỆ THÔNG TIN');assert.equal(result.values.degree,'Đại học');assert.equal(result.values.classification,'Khá');
});
