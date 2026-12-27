import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import worker,{maintain,passwordHash,seal,unseal} from '../src/worker.mjs';
const sql=readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8');const origFetch=globalThis.fetch;
const hash=async b=>Buffer.from(await crypto.subtle.digest('SHA-256',b)).toString('hex');
function fixture(){const db=new DatabaseSync(':memory:');db.exec(sql);db.exec(readFileSync(new URL('../migrations/0005_cv_edit.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('../migrations/0002_security.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('../scripts/local-share.sql',import.meta.url),'utf8'));const wrap=(q,params=[])=>({bind(...v){return wrap(q,v);},async first(){return db.prepare(q).get(...params)||null;},async all(){return {results:db.prepare(q).all(...params)};},async run(){return {meta:{changes:Number(db.prepare(q).run(...params).changes)}};}});const r2=new Map(),drive=new Map();let fail=false,badHash=false,loseResponse=false,idSeq=0;const env={DB:{prepare:q=>wrap(q),async batch(stmts){db.exec('BEGIN');try{const out=[];for(const st of stmts)out.push(await st.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}},CV_BUCKET:{async put(k,v){r2.set(k,Uint8Array.from(v));},async get(k){const v=r2.get(k);return v?{arrayBuffer:async()=>v.slice().buffer}:null;},async delete(k){r2.delete(k);}},PBKDF2_LOCAL_FALLBACK:'1',DATA_KEY:'a'.repeat(64),GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',GOOGLE_REFRESH_TOKEN:'test',GOOGLE_FOLDER_ID:'folder',RECENT_LIMIT:'100'};
 globalThis.fetch=async(url,opts={})=>{const u=new URL(url);if(u.hostname==='oauth2.googleapis.com')return Response.json({access_token:'token'});if(fail)return new Response('',{status:503});if(u.pathname.endsWith('/generateIds'))return Response.json({ids:['drive-'+(++idSeq)]});if(u.pathname==='/upload/drive/v3/files'){const b=Buffer.from(await opts.body.arrayBuffer()),boundary=opts.headers['Content-Type'].split('boundary=')[1];const start=b.indexOf('\r\n\r\n')+4,end=b.indexOf('\r\n--'+boundary,start),m=JSON.parse(b.subarray(start,end).toString());if(drive.has(m.id))return new Response('',{status:409});const mediaStart=b.indexOf('\r\n\r\n',end)+4,mediaEnd=b.indexOf('\r\n--'+boundary,mediaStart),bytes=b.subarray(mediaStart,mediaEnd);drive.set(m.id,{m,bytes,sha:await hash(bytes)});if(loseResponse){loseResponse=false;throw Error('network interrupted after commit');}return Response.json({id:m.id});}const id=u.pathname.split('/').at(-1),f=drive.get(id);if(!f)return new Response('',{status:404});if(opts.method==='DELETE'){drive.delete(id);return new Response(null,{status:204});}if(u.searchParams.get('alt')==='media')return new Response(f.bytes);return Response.json({...f.m,size:String(f.bytes.length),sha256Checksum:badHash?'0'.repeat(64):f.sha,trashed:false});};
 return {env,db,r2,drive,setFail:v=>fail=v,setBadHash:v=>badHash=v,lose:()=>loseResponse=true,close(){globalThis.fetch=origFetch;db.close();}};}
async function seed(f,n){for(let i=1;i<=n;i++){const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0'),b=await seal(f.env,new Uint8Array([255,216,...Array(30).fill(i%256),255,217]),id+':image');await f.env.CV_BUCKET.put(id,b);f.db.prepare('INSERT INTO records(id,created_at,fullname,position,introducer,search_text,meta,bytes,sha256,storage) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,'2026-01-01T00:00:00Z','Candidate '+i,'HR','','candidate '+i,'unused',b.length,await hash(b),'r2');}}
function completeForm(form){const v=JSON.parse(form.get('metadata'));v.fullname=v.fullname.toLocaleUpperCase('vi-VN');v.position=v.position.toLocaleUpperCase('vi-VN');form.set('metadata',JSON.stringify(v));form.set('model',JSON.stringify({values:{...v,folk:'Kinh',address:'Hà Nội',degree:'12/12',school:'THPT minh họa',additionalSkills:''},experiences:[{fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 2',toYear:'2021',companyName:'Demo',positionAgo:'HR',desPositionAgo:'Mô tả công việc minh họa. '.repeat(7).trim()},{fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 2',toYear:'2021',companyName:'Demo 2',positionAgo:'HR',desPositionAgo:'Mô tả công việc minh họa. '.repeat(7).trim()}],languages:[],avatar:'data:image/jpeg;base64,/9j/2Q==',originalPortrait:{data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',name:'anh-goc.png'}}));return form;}
const id1='00000000-0000-4000-8000-000000000001';
test('FIFO: 100/101/102; retry failure, verify hash, idempotent upload, delete',async()=>{const f=fixture();try{await seed(f,100);assert.equal((await maintain(f.env)).moved,0);assert.equal(f.r2.size,100);await seedExtra(101);f.setFail(true);assert.ok((await maintain(f.env)).error);assert.equal(f.r2.size,101);assert.equal(f.drive.size,0);f.setFail(false);f.lose();assert.ok((await maintain(f.env)).error);assert.equal(f.drive.size,1);assert.equal(f.r2.size,101);f.setBadHash(true);assert.ok((await maintain(f.env)).error);assert.equal(f.r2.size,101);f.setBadHash(false);assert.equal((await maintain(f.env)).moved,1);assert.equal(f.r2.size,100);assert.equal(f.drive.size,1);assert.equal(f.db.prepare('SELECT storage FROM records WHERE id=?').get(id1).storage,'drive');await seedExtra(102);await Promise.all([maintain(f.env),maintain(f.env)]);assert.equal(f.r2.size,100);assert.equal(f.drive.size,2);f.db.prepare('UPDATE records SET deleted=1 WHERE id=?').run(id1);await maintain(f.env);assert.equal(f.drive.size,1);assert.equal(f.db.prepare('SELECT * FROM records WHERE id=?').get(id1),undefined);
async function seedExtra(i){const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0'),b=await seal(f.env,new Uint8Array([255,216,...Array(30).fill(i),255,217]),id+':image');await f.env.CV_BUCKET.put(id,b);f.db.prepare('INSERT INTO records(id,created_at,fullname,position,introducer,search_text,meta,bytes,sha256,storage) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,'2026-01-01T00:00:00Z','Candidate '+i,'HR','','candidate '+i,'unused',b.length,await hash(b),'r2');}}finally{f.close();}});
test('API: admin/staff, CSRF, required fields, encrypted image, paginated archive, session',async()=>{const f=fixture();try{const salt='b'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.env.RECENT_LIMIT='1';const pending=[];const ctx={waitUntil(p){pending.push(p);}};const drain=async()=>{await Promise.all(pending.splice(0));};const req=(p,options={})=>worker.fetch(new Request('https://example.test'+p,{...options,headers:{'X-Finnie-Request':'1',...options.headers}}),f.env,ctx);async function login(user){const r=await req('/api/login',{method:'POST',body:JSON.stringify({user,password:pw}),headers:{'Content-Type':'application/json'}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}const admin=await login('finn'),staff=await login('staff');assert.equal((await req('/api/records',{headers:{Cookie:staff}})).status,403);const data={fullname:'Phạm Thị Nguyệt',birthdate:'13/10/1998',position:'HR',introducer:'FINNIE',gender:'Nam',country:'Việt Nam',identify:'ID-TEST-123',email:'test@example.com',phone:'0912345678'};const sample=new Uint8Array([255,216,...Array(30).fill(123),255,217]);async function save(meta,cookie=staff){const form=new FormData();form.append('metadata',JSON.stringify(meta));form.append('image',new Blob([sample],{type:'image/jpeg'}),'cv.jpg');return req('/api/records',{method:'POST',headers:cookie?{Cookie:cookie}:{},body:completeForm(form)});}assert.equal((await req('/api/records')).status,401);assert.equal((await save({...data,birthdate:''})).status,400);assert.equal((await save({...data,birthdate:'31/02/1998'})).status,400);assert.equal((await save({...data,gender:''})).status,400);assert.equal((await save({...data,country:''})).status,400);const a=await save(data);assert.equal(a.status,201);const first=await a.json();assert.equal((await save(data)).status,201);await drain();await maintain(f.env);assert.equal(f.drive.size,1);const list=await (await req('/api/records?scope=archive&q=nguyet',{headers:{Cookie:admin}})).json();assert.equal(list.items[0].id,first.id);assert.equal(list.items[0].email,undefined);const detail=await (await req('/api/records/'+first.id,{headers:{Cookie:admin}})).json();assert.equal(detail.identify,undefined);const storedMeta=JSON.parse(new TextDecoder().decode(await unseal(f.env,new Uint8Array(Buffer.from(f.db.prepare("SELECT meta FROM records WHERE id=?").get(first.id).meta,"base64")),first.id+":meta")));assert.equal(storedMeta.identify,undefined);assert.equal(detail.birthdate,data.birthdate);const download=await req('/api/records/'+first.id+'/image?download=1',{headers:{Cookie:admin}});assert.equal(download.status,200);assert.equal(decodeURIComponent(download.headers.get('content-disposition').split("filename*=UTF-8''")[1]),'PHẠM THỊ NGUYỆT - FINNIE - 13-10-1998.jpg');assert.deepEqual(new Uint8Array(await download.arrayBuffer()),sample);const recent=await (await req('/api/records?scope=recent',{headers:{Cookie:admin}})).json();const rd=await req('/api/records/'+recent.items[0].id+'/image?download=1',{headers:{Cookie:admin}});assert.equal(decodeURIComponent(rd.headers.get('content-disposition').split("filename*=UTF-8''")[1]),'PHẠM THỊ NGUYỆT - FINNIE - 13-10-1998.jpg');const img=await req('/api/records/'+first.id+'/image',{headers:{Cookie:admin}});assert.equal(img.status,200);assert.deepEqual(new Uint8Array(await img.arrayBuffer()),sample);assert.ok(!JSON.stringify(f.db.prepare('SELECT * FROM records').all()).includes(data.identify));assert.equal((await req('/api/records/'+first.id+'/image',{headers:{Cookie:staff}})).status,403);assert.equal((await req('/api/records/'+first.id,{method:'DELETE',headers:{Cookie:admin,Origin:'https://evil.test'}})).status,403);assert.equal((await req('/api/records/'+first.id,{method:'DELETE',headers:{Cookie:admin}})).status,200);await drain();await maintain(f.env);assert.equal(f.drive.size,0);assert.equal((await req('/api/records/'+first.id,{headers:{Cookie:admin}})).status,404);assert.equal((await req('/api/session')).status,401);}finally{f.close();}});

// Optional Telegram path uses real Worker API + local encrypted store, mocked transport.
test('Telegram local: auth, saved recipients, single photo+caption, manual resend, fail safely',async()=>{
 const {mkdtempSync,rmSync,readFileSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');const {encryptedStore,createTelegramService}=await import('../scripts/telegram-local.mjs');
 const f=fixture(),dir=mkdtempSync(join(tmpdir(),'finnie-tg-')),calls=[];let failSend=false,clock=Date.now();const now=()=>clock;try{
 const salt='b'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.env.LOCAL_FAST=true;
 encryptedStore(dir,f.env.DATA_KEY,'telegram-session').write({apiId:1,apiHash:'test-api-hash',session:'TEST-SESSION-SECRET',account:'@test_account'});
 const connect=async()=>({async send(username,photo,caption){calls.push({username,photo,caption});if(failSend)throw Error('network timeout');return {id:123};},async close(){}});f.env.TELEGRAM=createTelegramService(dir,f.env.DATA_KEY,{connect,now});const ctx={waitUntil(){}},req=(path,options={})=>worker.fetch(new Request('http://localhost:8787'+path,{...options,headers:{'X-Finnie-Request':'1',...options.headers}}),f.env,ctx);
 async function login(user){const r=await req('/api/login',{method:'POST',body:JSON.stringify({user,password:pw}),headers:{'Content-Type':'application/json'}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}
 const admin=await login('finn'),staff=await login('staff'),h={Cookie:admin};
 assert.equal((await req('/api/telegram/status')).status,401);assert.equal((await req('/api/telegram/status',{headers:{Cookie:staff}})).status,403);f.env.LOCAL_FAST=false;assert.equal((await req('/api/telegram/status',{headers:h})).status,404);f.env.LOCAL_FAST=true;
 const set=list=>req('/api/telegram/recipients',{method:'PUT',headers:h,body:JSON.stringify({recipients:list})});assert.equal((await set(['@a_hr01','@A_HR01'])).status,400);assert.equal((await set(['@a_hr01','@b_hr02','@c_hr03'])).status,200);assert.deepEqual(f.env.TELEGRAM.status().recipients,['@a_hr01','@b_hr02','@c_hr03']);assert.ok(!readFileSync(join(dir,'telegram-session.enc')).includes('TEST-SESSION-SECRET'));assert.ok(!readFileSync(join(dir,'telegram-settings.enc')).includes('@a_hr01'));
 const form=new FormData();const sample=new Uint8Array([255,216,...Array(30).fill(123),255,217]);form.append('metadata',JSON.stringify({fullname:'Phạm Thị Nguyệt',position:'HR',birthdate:'13/10/1998',gender:'Nữ',country:'Việt Nam',introducer:'Finnie',identify:'TEST-ID',email:'test@example.com',phone:'0912345678'}));form.append('image',new Blob([sample],{type:'image/jpeg'}),'cv.jpg');const share=new Uint8Array([255,216,...Array(30).fill(45),255,217]);form.append('share',new Blob([share],{type:'image/jpeg'}),'share.jpg');const saved=await req('/api/records',{method:'POST',body:completeForm(form),headers:h});assert.equal(saved.status,201);const {id}=await saved.json();
 const send=async (list,caption)=>req('/api/telegram/send',{method:'POST',headers:h,body:JSON.stringify({id,recipients:list,caption})});
 assert.deepEqual(new Uint8Array(await (await req('/api/telegram/photo/'+id,{headers:h})).arrayBuffer()),share);assert.equal((await req('/api/telegram/photo/'+id,{headers:{Cookie:staff}})).status,403);assert.equal(f.db.prepare('SELECT photo FROM local_share WHERE id=?').get(id),undefined);assert.ok(!Buffer.from(f.r2.get(id)).includes(Buffer.from(share)));  
 assert.equal((await send(['@a_hr01'],'   ')).status,400);assert.equal((await send(['@a_hr01'],'x'.repeat(1025))).status,400);assert.equal((await send(['@a_hr01'],123)).status,400);assert.equal(calls.length,0);assert.equal((await send(['@unknown'])).status,400);const a=await send(['@a_hr01','@b_hr02']);assert.equal(a.status,200);assert.deepEqual((await a.json()).results.map(x=>x.status),['sent','sent']);assert.equal(calls.length,2);assert.equal(calls[0].caption,'PHẠM THỊ NGUYỆT - FINNIE - 13/10/1998');assert.deepEqual(calls[0].photo,share);
 const extra=new FormData();extra.append('metadata',form.get('metadata'));extra.append('image',form.get('image'),'cv.jpg');extra.append('share',form.get('share'),'share.jpg');const saved2=await req('/api/records',{method:'POST',headers:h,body:completeForm(extra)});assert.equal(saved2.status,201);const id2=(await saved2.json()).id;const edited='Caption đã chỉnh\nPhỏng vấn 14:00';const result=await req('/api/telegram/send',{method:'POST',headers:h,body:JSON.stringify({id:id2,recipients:['@b_hr02'],caption:edited})});assert.equal(result.status,200);assert.equal((await result.json()).results[0].status,'sent');assert.equal(calls.pop().caption,edited);
 f.env.TELEGRAM=createTelegramService(dir,f.env.DATA_KEY,{connect,now});assert.equal((await send(['@a_hr01'])).status,429);assert.equal((await send(['@a_hr01','@c_hr03'])).status,429);assert.equal(calls.length,2);assert.equal(f.env.TELEGRAM.status().cooldowns.find(h=>h.recordId===id&&h.username==='@a_hr01').until,clock+60000);clock+=59999;assert.equal((await send(['@a_hr01'])).status,429);clock+=1;assert.deepEqual((await (await send(['@a_hr01'])).json()).results.map(x=>x.status),['sent']);assert.equal(calls.length,3);
 failSend=true;const custom='PHẠM THỊ NGUYỆT - FINNIE - 13/10/1998\nPhỏng vấn lúc 14:00';assert.deepEqual((await (await send(['@c_hr03'],custom)).json()).results.map(x=>x.status),['uncertain']);failSend=false;assert.equal((await send(['@c_hr03'])).status,429);clock+=60000;assert.deepEqual((await (await send(['@c_hr03'])).json()).results.map(x=>x.status),['sent']);assert.equal(calls.length,5);assert.equal(calls[3].caption,custom);assert.equal(f.env.TELEGRAM.status().history.filter(h=>h.recordId===id&&h.username==='@a_hr01'&&h.status==='sent').length,2);
 assert.equal((await set(['@a_hr01','@new_hr'])).status,200);assert.deepEqual(f.env.TELEGRAM.status().recipients,['@a_hr01','@new_hr']);assert.equal((await req('/api/telegram/disconnect',{method:'POST',headers:h})).status,200);assert.equal(f.env.TELEGRAM.status().configured,false);assert.equal((await send(['@new_hr'])).status,503);
 }finally{f.close();rmSync(dir,{recursive:true,force:true});}
});

test('Simple account settings require admin session and current password; old recovery routes remain removed',async()=>{const f=fixture();try{
 const salt='a'.repeat(32),pw='strong-demo-password',newPw='demopass';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.db.exec(readFileSync(new URL('../migrations/0003_email.sql',import.meta.url),'utf8'));
 const req=(p,b,c)=>worker.fetch(new Request('https://finnie.test'+p,{method:b===undefined?'GET':'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json',...(c?{Cookie:c}:{})},...(b===undefined?{}:{body:JSON.stringify(b)})}),f.env,{});
 const login=(user,password)=>req('/api/login',{user,password});const cookie=r=>r.headers.get('set-cookie').split(';')[0];const c=cookie(await login('finn',pw)),staff=cookie(await login('staff',pw));
 assert.equal((await req('/api/security')).status,401);assert.equal((await req('/api/security',undefined,staff)).status,403);const info=await (await req('/api/security',undefined,c)).json();assert.deepEqual(info,{username:'finn',email:'',twoFactor:false});
 const change={username:'finn-new',currentPassword:pw,newPassword:newPw};assert.equal((await req('/api/security/change',{...change,newPassword:'seven77'},c)).status,400);assert.equal((await req('/api/security/change',change,staff)).status,403);assert.equal((await req('/api/security/change',{...change,currentPassword:'wrong'},c)).status,400);assert.equal((await req('/api/security/change',{...change,username:'staff'},c)).status,400);
 for(const path of ['revoke','codes','totp/start','totp/enable','totp/disable','recover'])assert.equal((await req('/api/security/'+path,{currentPassword:pw},c)).status,404);
 assert.equal((await req('/api/security/change',change,c)).status,200);assert.equal((await req('/api/session',undefined,c)).status,401);assert.equal((await login('finn',pw)).status,401);assert.equal((await login('finn-new',newPw)).status,200);assert.equal((await req('/api/session',undefined,staff)).status,200);
}finally{f.close();}});

test('Local Gmail recovery: authorization, verify ownership, encrypted credentials, rate limit, reset single use and remove old 2FA after verified code',async()=>{const f=fixture();try{
 f.db.exec(readFileSync(new URL('../scripts/local-email.sql',import.meta.url),'utf8'));f.env.LOCAL_FAST=true;const sent=[];let fail=false;f.env.EMAIL_SEND=async(config,code,purpose)=>{if(fail)throw Error('EMAIL_AUTH');sent.push({config,code,purpose});};const pw='Test-Password-2026!',newPw='New-Password-2026!',salt='a'.repeat(32);f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;
 const req=(p,b,c)=>worker.fetch(new Request('http://localhost:8787'+p,{method:b===undefined?'GET':'POST',headers:{'X-Finnie-Request':'1',...(c?{Cookie:c}:{}),'Content-Type':'application/json'},...(b===undefined?{}:{body:JSON.stringify(b)})}),f.env,{});const login=async(user,password)=>req('/api/login',{user,password});const cookie=r=>r.headers.get('set-cookie').split(';')[0];const admin=cookie(await login('finn',pw)),staff=cookie(await login('staff',pw)),cfg={email:'demo@gmail.com',appPassword:'abcdefghijklmnop',currentPassword:pw};const start='/api/security/email/start',verify='/api/security/email/verify',request='/api/security/email/request',reset='/api/security/email/reset';
 assert.equal((await req(start,cfg,staff)).status,403);assert.equal((await req(start,{...cfg,currentPassword:'wrong'},admin)).status,400);fail=true;let r=await req(start,cfg,admin);assert.equal(r.status,503);assert.match((await r.json()).error,/16 ký tự/);f.db.exec('UPDATE local_email_recovery SET setup_sent=0');fail=false;assert.equal((await req(start,cfg,admin)).status,200);assert.equal((await req(start,cfg,admin)).status,429);assert.equal(f.db.prepare('SELECT active_config FROM local_email_recovery').get().active_config,null);const code=sent.at(-1).code;assert.equal((await req(verify,{emailCode:code==='00000000'?'00000001':'00000000'},admin)).status,400);assert.equal((await req(verify,{emailCode:code},admin)).status,200);assert.equal((await req(verify,{emailCode:code},admin)).status,400);const active=f.db.prepare('SELECT active_config FROM local_email_recovery').get().active_config;assert.equal(JSON.parse(new TextDecoder().decode(await unseal(f.env,Buffer.from(active,'base64'),'local-email-config'))).email,cfg.email);assert.ok(!JSON.stringify(f.db.prepare('SELECT * FROM local_email_recovery').get()).includes(cfg.appPassword));assert.ok(!JSON.stringify(f.db.prepare('SELECT * FROM local_email_recovery').get()).includes(code));
 await req(request,{email:'other@gmail.com'});assert.equal(sent.length,1);await req(request,{email:cfg.email});assert.equal(sent.length,2);await req(request,{email:cfg.email});assert.equal(sent.length,2);const resetCode=sent.at(-1).code;f.db.exec('UPDATE local_email_recovery SET reset_expires=0');assert.equal((await req(reset,{email:cfg.email,emailCode:resetCode,newPassword:newPw})).status,400);f.db.exec('UPDATE local_email_recovery SET reset_sent=0');await req(request,{email:cfg.email});const resetCode2=sent.at(-1).code;const body={email:cfg.email,emailCode:resetCode2,newPassword:newPw};assert.equal((await req(reset,body)).status,200);assert.equal((await req(reset,body)).status,400);assert.equal((await req('/api/session',undefined,admin)).status,401);assert.equal((await login('finn',pw)).status,401);const admin2=cookie(await login('finn',newPw));assert.ok(f.db.prepare('SELECT active_config FROM local_email_recovery').get().active_config);
 // Only a successful Gmail reset retires the legacy second factor.
 f.db.exec("UPDATE admin_security SET totp='preserve-this-test-value',last_step=123");f.db.exec('UPDATE local_email_recovery SET reset_sent=0');await req(request,{email:cfg.email});assert.equal((await req(reset,{email:cfg.email,emailCode:sent.at(-1).code,newPassword:pw})).status,200);assert.equal(f.db.prepare('SELECT totp,last_step FROM admin_security').get().totp,null);assert.equal(f.db.prepare('SELECT last_step FROM admin_security').get().last_step,-1);assert.equal(f.env.DATA_KEY,'a'.repeat(64));
}finally{f.close();}});

test('Cloud mode: connector login, staff share upload, archive both images, admin send',async()=>{const f=fixture();try{f.db.exec(readFileSync(new URL('../migrations/0003_email.sql',import.meta.url),'utf8'));const salt='a'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.env.BRIDGE_URL='https://bridge.example.test';f.env.BRIDGE_TOKEN='b'.repeat(64);f.env.RECENT_LIMIT='1';const calls=[],google=globalThis.fetch;globalThis.fetch=async(url,o)=>{const u=new URL(url);if(u.hostname!=='bridge.example.test')return google(url,o);assert.equal(o.headers.Authorization,'Bearer '+f.env.BRIDGE_TOKEN);const b=JSON.parse(o.body);calls.push({path:u.pathname,b});if(u.pathname.endsWith('/security/hash'))return Response.json({hash:await passwordHash(b.password,b.salt,b.iterations)});if(u.pathname.endsWith('/telegram/status'))return Response.json({configured:true});if(u.pathname.endsWith('/telegram/send'))return Response.json({results:[{username:'@demo_hr',status:'sent'}]});if(u.pathname.endsWith('/email/send'))return Response.json({ok:true});return Response.json({ok:true});};const pending=[];const drain=()=>Promise.all(pending.splice(0));const req=(p,opts={})=>worker.fetch(new Request('https://finnie.test'+p,{...opts,headers:{'X-Finnie-Request':'1',...opts.headers}}),f.env,{waitUntil(p){pending.push(p);}});const post=(p,b,c)=>req(p,{method:'POST',headers:{Cookie:c||'','Content-Type':'application/json'},body:JSON.stringify(b)});const login=async(user,password=pw)=>{const r=await post('/api/login',{user,password});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/Secure/);return r.headers.get('set-cookie').split(';')[0];};let admin=await login('finn');const staff=await login('staff');assert.deepEqual(await(await req('/api/session',{headers:{Cookie:staff}})).json(),{role:'staff',telegram:false,shareUpload:true});assert.equal((await req('/api/telegram/status',{headers:{Cookie:staff}})).status,403);const image=new Uint8Array([255,216,...Array(31).fill(1),255,217]),share=new Uint8Array([255,216,...Array(31).fill(2),255,217]);const form=()=>{const f=new FormData();f.append('metadata',JSON.stringify({fullname:'Demo',position:'HR',birthdate:'01/01/2000',gender:'Nữ',country:'Việt Nam',introducer:'FINNIE',identify:'',email:'demo@example.invalid',phone:'0900000000'}));f.append('image',new Blob([image],{type:'image/jpeg'}),'cv.jpg');f.append('share',new Blob([share],{type:'image/jpeg'}),'share.jpg');return f;};const save=async()=>{const r=await req('/api/records',{method:'POST',headers:{Cookie:staff},body:completeForm(form())});assert.equal(r.status,201);return (await r.json()).id;};const id=await save();await save();await drain();const moved=await maintain(f.env);assert.ok(!moved.error,JSON.stringify(moved));assert.equal(f.r2.size,1);assert.equal(f.drive.size,1);assert.equal(f.db.prepare('SELECT storage FROM records WHERE id=?').get(id).storage,'drive');assert.equal(f.db.prepare('SELECT COUNT(*) n FROM local_share').get().n,0);assert.deepEqual(new Uint8Array(await(await req('/api/records/'+id+'/image',{headers:{Cookie:admin}})).arrayBuffer()),image);assert.deepEqual(new Uint8Array(await(await req('/api/telegram/photo/'+id,{headers:{Cookie:admin}})).arrayBuffer()),share);assert.equal((await(await req('/api/records/'+id,{headers:{Cookie:admin}})).json()).shareAvailable,true);assert.equal((await post('/api/telegram/send',{id,recipients:['@demo_hr'],caption:'custom caption'},staff)).status,403);assert.equal((await post('/api/telegram/send',{id,recipients:['@demo_hr'],caption:'custom caption'},admin)).status,200);const sent=calls.find(x=>x.path.endsWith('/telegram/send')).b;assert.deepEqual(new Uint8Array(Buffer.from(sent.photo,'base64')),share);assert.equal(sent.caption,'custom caption');assert.equal((await req('/api/records/'+id,{method:'DELETE',headers:{Cookie:admin}})).status,200);await drain();await maintain(f.env);assert.equal(f.drive.size,0);}finally{f.close();}});

test('Cloud Gmail only: no username, no enrollment, wrong address and OTP rejected, reset once, sessions revoked',async()=>{
 const f=fixture();try{f.db.exec(readFileSync(new URL('../migrations/0003_email.sql',import.meta.url),'utf8'));
 const salt='a'.repeat(32),pw='unknown-password-demo',next='87654321';Object.assign(f.env,{ADMIN_VERIFIER:salt+':'+await passwordHash(pw,salt),BRIDGE_URL:'https://bridge.example.test',BRIDGE_TOKEN:'b'.repeat(64),GMAIL_API_ENABLED:'1',GMAIL_CLIENT_ID:'mail-client',GMAIL_CLIENT_SECRET:'mail-secret',GMAIL_REFRESH_TOKEN:'mail-refresh',GMAIL_SENDER:'owner@gmail.com'});
 const sent=[];let hashCalls=0,failMail=false;const fallback=globalThis.fetch;globalThis.fetch=async(url,o)=>{const u=new URL(url);if(u.hostname==='bridge.example.test'){assert.ok(u.pathname.endsWith('/security/hash'));hashCalls++;const b=JSON.parse(o.body);return Response.json({hash:await passwordHash(b.password,b.salt,b.iterations)});}if(u.hostname==='oauth2.googleapis.com')return Response.json({access_token:'mail-access'});if(u.hostname==='gmail.googleapis.com'){if(failMail)return new Response('',{status:403});const mime=Buffer.from(JSON.parse(o.body).raw,'base64url').toString();assert.match(mime,/To: owner@gmail.com\r\n/);sent.push(Buffer.from(mime.split('\r\n\r\n')[1],'base64').toString().match(/\b\d{8}\b/)[0]);return Response.json({id:'message'});}return fallback(url,o);};
 const req=(p,b,c)=>worker.fetch(new Request('https://finnie.test'+p,{method:b===undefined?'GET':'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json',...(c?{Cookie:c}:{})},...(b===undefined?{}:{body:JSON.stringify(b)})}),f.env,{}),prefix='/api/security/email/';
 const login=await req('/api/login',{user:'finn',password:pw});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal(f.db.prepare('SELECT active_config FROM local_email_recovery').get().active_config,null);
 f.db.exec("UPDATE admin_security SET totp='legacy',last_step=123,recovery='[\"old-hash\"]'");const before=hashCalls;
 const wrong=await req(prefix+'request',{email:'other@gmail.com'});assert.equal(wrong.status,200);assert.equal(sent.length,0);const good=await req(prefix+'request',{email:'OWNER@gmail.com'});assert.deepEqual(await good.json(),await wrong.json());assert.equal(sent.length,1);assert.equal(hashCalls,before);
 await req(prefix+'request',{email:'owner@gmail.com'});assert.equal(sent.length,1);
 const body={email:'owner@gmail.com',emailCode:sent[0],newPassword:next};assert.equal((await req(prefix+'reset',{...body,email:'other@gmail.com'})).status,400);assert.equal((await req(prefix+'reset',{...body,emailCode:sent[0]==='00000000'?'00000001':'00000000'})).status,400);
 assert.equal((await req(prefix+'start',{email:'other@gmail.com'},cookie)).status,404);
 assert.equal((await req(prefix+'reset',{...body,newPassword:'seven77'})).status,400);const result=await req(prefix+'reset',body);assert.equal(result.status,200);assert.equal((await result.json()).username,'finn');assert.equal((await req(prefix+'reset',body)).status,400);assert.equal((await req('/api/session',undefined,cookie)).status,401);assert.deepEqual({...f.db.prepare('SELECT totp,last_step,recovery FROM admin_security').get()},{totp:null,last_step:-1,recovery:'[]'});
 assert.equal((await req('/api/login',{user:'finn',password:pw})).status,401);assert.equal((await req('/api/login',{user:'finn',password:next})).status,200);
 f.db.exec('UPDATE local_email_recovery SET reset_sent=0');failMail=true;await req(prefix+'request',{email:'owner@gmail.com'});assert.equal(f.db.prepare('SELECT reset_hash FROM local_email_recovery').get().reset_hash,null);
 }finally{f.close();}
});


test('Public CV form and anonymous write-only submissions; admin remains protected and guest throttling works',async()=>{
 const f=fixture();try{
  f.env.ASSETS={fetch:async r=>new Response(new URL(r.url).pathname)};
  f.env.LOCAL_FAST=true;f.env.TELEGRAM={};
  const salt='b'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;
  const req=(path,o={})=>worker.fetch(new Request('https://example.test'+path,{...o,headers:{'X-Finnie-Request':'1',...o.headers}}),f.env,{});
  for(const path of ['/','/index.html']){const r=await req(path);assert.equal(r.status,200);assert.equal(await r.text(),'/cv-default.html');}
  for(const path of ['/admin','/admin.html']){const r=await req(path);assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/login.html');}
  assert.deepEqual(await (await req('/api/cv/access')).json(),{role:'guest',shareUpload:true,editableModel:true});
  assert.equal((await req('/api/session')).status,401);
  const form=()=>{const b=new FormData();b.append('metadata',JSON.stringify({fullname:'Test',position:'HR',birthdate:'13/10/1998',gender:'Nam',country:'Việt Nam',introducer:'ATTEMPTED-OVERRIDE',identify:'TEST',email:'test@example.com',phone:'0912345678'}));const photo=new Blob([new Uint8Array([255,216,...Array(30).fill(123),255,217])],{type:'image/jpeg'});b.append('image',photo,'cv.jpg');b.append('share',photo,'share.jpg');return b;};
  assert.equal((await req('/api/records',{method:'POST',headers:{Origin:'https://evil.test'},body:completeForm(form())})).status,403);
  const saved=await req('/api/records',{method:'POST',body:completeForm(form())});assert.equal(saved.status,201);const {id}=await saved.json();
  assert.equal(f.db.prepare('SELECT introducer FROM records WHERE id=?').get(id).introducer,'FINNIE');
  for(const path of ['/api/records','/api/records/'+id,'/api/records/'+id+'/image','/api/stats','/api/telegram/status','/api/security'])assert.equal((await req(path)).status,401,path);
  assert.equal((await req('/api/records/'+id,{method:'DELETE'})).status,401);
  assert.equal((await req('/api/telegram/send',{method:'POST',body:'{}'})).status,401);
  const login=await req('/api/login',{method:'POST',body:JSON.stringify({user:'finn',password:pw})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await req('/admin',{headers:{Cookie:cookie}})).status,200);
  assert.equal((await req('/api/records/'+id,{headers:{Cookie:cookie}})).status,200);
  assert.equal((await req('/api/telegram/photo/'+id,{headers:{Cookie:cookie}})).status,200);
  f.db.prepare('UPDATE attempts SET count=30 WHERE bucket=?').run(Math.floor(Date.now()/900000));
  assert.equal((await req('/api/records',{method:'POST',body:completeForm(form())})).status,429);
  assert.equal((await req('/api/records',{method:'POST',headers:{Cookie:cookie},body:completeForm(form())})).status,201);
 }finally{f.close();}
});

test('Editable CV: encrypted complete model, admin-only, Drive archive, atomic edit/restore, stale version and failed write',async()=>{
 const f=fixture();try{
 const salt='b'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.env.RECENT_LIMIT='1';
 const req=(path,opts={})=>worker.fetch(new Request('https://example.test'+path,{...opts,headers:{'X-Finnie-Request':'1',...opts.headers}}),f.env,{});
 const login=async user=>{const r=await req('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,password:pw})});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
 const admin=await login('finn'),staff=await login('staff'),values={fullname:'NGUYỄN THỊ AN',position:'NHÂN VIÊN HR',birthdate:'15/06/2000',gender:'Nữ',country:'Việt Nam',folk:'Kinh',phone:'0901234567',email:'demo@example.invalid',address:'Hà Nội',degree:'12/12',school:'THPT Demo',additionalSkills:'Kỹ năng minh họa',introducer:'FINNIE'};
 const model={values,experiences:[{fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 5',toYear:'2023',companyName:'Công ty minh họa',positionAgo:'HR',desPositionAgo:'a'.repeat(100)},{fromMonth:'Tháng 1',fromYear:'2020',toMonth:'Tháng 5',toYear:'2023',companyName:'Công ty minh họa 2',positionAgo:'HR',desPositionAgo:'a'.repeat(100)}],languages:['Tiếng Anh'],avatar:'data:image/jpeg;base64,/9j/2Q==',originalPortrait:{data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',name:'anh-goc.png'}};
 const img=n=>new Uint8Array([255,216,...Array(30).fill(n),255,217]);const addImg=(fd,k,n)=>fd.append(k,new Blob([img(n)],{type:'image/jpeg'}),'cv.jpg');
 const create=async m=>{const fd=new FormData();fd.append('metadata',JSON.stringify(m.values));fd.append('model',JSON.stringify(m));addImg(fd,'image',1);return req('/api/records',{method:'POST',body:fd});};
 const missing=new FormData();missing.append('metadata',JSON.stringify(model.values));addImg(missing,'image',1);assert.equal((await req('/api/records',{method:'POST',body:missing})).status,409);assert.equal(f.db.prepare('SELECT COUNT(*) n FROM records').get().n,0);assert.equal((await create({...model,experiences:model.experiences.slice(0,1)})).status,400);assert.equal((await create({...model,experiences:[]})).status,400);assert.equal((await create({...model,experiences:[model.experiences[0],{...model.experiences[1],companyName:""}]})).status,400);assert.equal((await create({...model,experiences:[model.experiences[0],{...model.experiences[1],desPositionAgo:'a'.repeat(99)}]})).status,400);const a=await create(model);assert.equal(a.status,201,await a.clone().text());const {id,createdAt,editable}=await a.json();assert.equal(editable,true);const path='/api/records/'+id;
 assert.equal((await req(path+'/edit')).status,401);assert.equal((await req(path+'/edit',{headers:{Cookie:staff}})).status,403);
 const get=async()=>{const r=await req(path+'/edit',{headers:{Cookie:admin}});assert.equal(r.status,200,await r.clone().text());return r.json();};
 const first=await get();assert.equal(first.model.values.introducer,'FINNIE');const forged=await create({...model,values:{...values,introducer:'OTHER'}});assert.equal(forged.status,201);const forgedId=(await forged.json()).id;assert.equal(f.db.prepare('SELECT introducer FROM records WHERE id=?').get(forgedId).introducer,'FINNIE');const forgedModel=await (await req('/api/records/'+forgedId+'/edit',{headers:{Cookie:admin}})).json();assert.equal(forgedModel.model.values.introducer,'FINNIE');assert.equal((await req('/api/records/'+forgedId,{method:'DELETE',headers:{Cookie:admin}})).status,200);assert.equal(first.model.values.school,values.school.toLocaleUpperCase("vi-VN"));assert.equal(first.model.avatar,model.avatar);assert.deepEqual(first.model.originalPortrait,model.originalPortrait);assert.equal((await create({...model,originalPortrait:null})).status,409);assert.equal((await create({...model,originalPortrait:{...model.originalPortrait,data:"data:image/png;base64,AAAA"}})).status,400);assert.deepEqual(first.model.experiences,model.experiences.map(e=>({...e,companyName:e.companyName.toLocaleUpperCase('vi-VN'),positionAgo:e.positionAgo.toLocaleUpperCase('vi-VN')}))); assert.deepEqual(first.model.languages,model.languages);for(const [k,v] of Object.entries(model.values))assert.equal(first.model.values[k],k==='school'?v.toLocaleUpperCase('vi-VN'):v);assert.equal(first.legacy,false);assert.equal(first.hasPrevious,false);assert.ok(!Buffer.from(f.r2.get(id)).includes(Buffer.from(values.school)));
 assert.equal((await create({...model,values:{...values,school:''}})).status,400);assert.equal((await create(model)).status,201);await maintain(f.env);assert.equal(f.db.prepare('SELECT storage FROM records WHERE id=?').get(id).storage,'drive');
 const m2={...model,languages:['Tiếng Anh','Tiếng Trung'],values:{...values,school:'THPT ĐÃ SỬA',fullname:'NGUYỄN THỊ ÁNH',phone:'0912345678',introducer:'HR LINH'}};
 const edit=async(version,m=m2,cookie=admin)=>{const fd=new FormData();fd.append('version',version);fd.append('model',JSON.stringify(m));addImg(fd,'image',2);addImg(fd,'share',2);return req(path+'/edit',{method:'POST',headers:{Cookie:cookie},body:fd});};
 assert.equal((await edit(first.version,m2,staff)).status,403);assert.equal((await edit('stale')).status,409);assert.equal((await edit(first.version,{...m2,experiences:m2.experiences.slice(0,1)})).status,400);assert.equal((await edit(first.version,{...m2,experiences:[m2.experiences[0],{...m2.experiences[1],desPositionAgo:'- '}]})).status,400);assert.equal((await edit(first.version,{...m2,values:{...m2.values,introducer:'  '}})).status,400);
 const put=f.env.CV_BUCKET.put;f.env.CV_BUCKET.put=async()=>{throw Error('failed write');};assert.equal((await edit(first.version)).status,500);f.env.CV_BUCKET.put=put;assert.equal((await get()).model.values.fullname,values.fullname);
 const edited=await edit(first.version);assert.equal(edited.status,200,await edited.clone().text());const second=await get();assert.deepEqual(second.model.languages,m2.languages);assert.equal(second.model.values.school,m2.values.school);assert.equal(second.model.values.introducer,'HR LINH');assert.equal(f.db.prepare('SELECT introducer FROM records WHERE id=?').get(id).introducer,'HR LINH');assert.deepEqual(second.model.originalPortrait,model.originalPortrait);assert.equal((await edit(second.version,{...m2,originalPortrait:null})).status,409);assert.equal(second.hasPrevious,true);assert.notEqual(second.version,first.version);assert.equal((await edit(first.version)).status,409);
 const detail=await (await req(path,{headers:{Cookie:admin}})).json();assert.equal(detail.createdAt,createdAt);assert.equal(detail.phone,m2.values.phone);assert.equal(detail.introducer,'HR LINH');assert.equal(detail.fullname,m2.values.fullname);assert.deepEqual(new Uint8Array(await (await req(path+'/image',{headers:{Cookie:admin}})).arrayBuffer()),img(2));assert.equal(f.db.prepare('SELECT COUNT(*) n FROM records WHERE deleted=0').get().n,2);
 await maintain(f.env);assert.equal(f.db.prepare('SELECT storage FROM records WHERE id=?').get(id).storage,'drive');
 const restored=await req(path+'/restore',{method:'POST',headers:{Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify({version:second.version})});assert.equal(restored.status,200,await restored.clone().text());assert.deepEqual((await get()).model.languages,model.languages);assert.equal((await get()).model.values.fullname,values.fullname);assert.equal((await get()).model.values.introducer,'FINNIE');assert.equal(f.db.prepare('SELECT introducer FROM records WHERE id=?').get(id).introducer,'FINNIE');assert.deepEqual((await get()).model.originalPortrait,model.originalPortrait);assert.deepEqual(new Uint8Array(await (await req(path+'/image',{headers:{Cookie:admin}})).arrayBuffer()),img(1));
 assert.equal((await req(path,{method:'DELETE',headers:{Cookie:admin}})).status,200);await maintain(f.env,{max:10});assert.equal(f.db.prepare('SELECT COUNT(*) n FROM cv_revisions WHERE record_id=?').get(id).n,0);assert.equal((await req(path+'/edit',{headers:{Cookie:admin}})).status,404);
 }finally{f.close();}
});

test('Admin with an existing 600000-round verifier can log in when Web Crypto caps PBKDF2',async t=>{
 const {pbkdf2Sync}=await import('node:crypto');
 const f=fixture();
 t.after(()=>f.close());
 const pw='Mật khẩu thử 🐬',salt='0123456789abcdef'.repeat(2);
 const reference=(p,s)=>'600000:'+s+':'+pbkdf2Sync(p,Buffer.from(s,'hex'),600000,32,'sha256').toString('hex');
 const stored=reference(pw,salt);
 f.db.prepare("INSERT INTO admin_security(id,username,verifier,updated_at) VALUES(1,'demo',?,?)").run(stored,new Date().toISOString());
 const account=()=>f.db.prepare('SELECT * FROM admin_security WHERE id=1').get();
 const original=account();
 const post=(path,body,cookie)=>worker.fetch(new Request('https://finnie.test/api/'+path,{
  method:'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},
  body:JSON.stringify(body)
 }),f.env,{});
 const login=password=>post('login',{user:'demo',password});
 const deriveBits=crypto.subtle.deriveBits.bind(crypto.subtle);
 const cap=t.mock.method(crypto.subtle,'deriveBits',async (algorithm,...args)=>{
  if(algorithm.name==='PBKDF2'&&algorithm.iterations>100000)
   throw new DOMException('PBKDF2 iteration limit','NotSupportedError');
  return deriveBits(algorithm,...args);
 });
 const ok=await login(pw);
 assert.equal(ok.status,200);
 const cookie=ok.headers.get('set-cookie').split(';')[0];
 const wrong=await login(pw+'!');
 assert.equal(wrong.status,401);
 assert.equal(wrong.headers.has('set-cookie'),false);
 assert.deepEqual(account(),original);
 assert.equal(f.r2.size,0);
 const newPassword='Thử đổi mật khẩu 🐬';
 assert.equal((await post('security/change',{username:'demo',currentPassword:pw,newPassword},cookie)).status,200);
 const next=account().verifier;
 assert.equal(next,reference(newPassword,next.split(':')[1]));
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0);
 assert.deepEqual(cap.mock.calls.map(c=>c.arguments[0].iterations),[600000,600000,600000,600000]);
});

test('PBKDF2 propagates unexpected Web Crypto failures',async t=>{
 const failure=new DOMException('operation failed','OperationError');
 t.mock.method(crypto.subtle,'deriveBits',async()=>{throw failure;});
 await assert.rejects(passwordHash('demo','cd'.repeat(16),600000),e=>e===failure);
});

test('Admin hash matches Node even if both native PBKDF2 implementations cap iterations',async t=>{
 const {default:nodeCrypto}=await import('node:crypto');
 const salt='ba'.repeat(16),password='Đăng nhập 🐬';
 const expected=nodeCrypto.pbkdf2Sync(password,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
 t.mock.method(crypto.subtle,'deriveBits',async()=>{throw new DOMException('PBKDF2 iteration limit','NotSupportedError');});
 const native=t.mock.method(nodeCrypto,'pbkdf2',(_p,_s,_n,_length,_digest,cb)=>{
  cb(new Error('Pbkdf2 failed: iteration counts above 100000 are not supported (requested 600000).'));
 });
 assert.equal(await passwordHash(password,salt,600000),expected);
 assert.equal(native.mock.callCount(),1);
});

test('Admin login prefers the authenticated Node connector and never retries a rejected token locally',async t=>{
 const {createServer}=await import('node:http');
 const {createBridgeHandler}=await import('../scripts/bridge-server.mjs');
 const {pbkdf2Sync}=await import('node:crypto');
 const f=fixture(),token='d'.repeat(64),pw='Thử Connector 🐬',salt='ab'.repeat(16);
 t.after(()=>f.close());
 const verifier='600000:'+salt+':'+pbkdf2Sync(pw,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
 f.db.prepare("INSERT INTO admin_security(id,username,verifier,updated_at) VALUES(1,'demo',?,?)").run(verifier,new Date().toISOString());
 const server=createServer(createBridgeHandler({token}));
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 Object.assign(f.env,{BRIDGE_URL:'https://connector.example.test',BRIDGE_TOKEN:token});
 const requests=[];
 globalThis.fetch=async(url,opts)=>{
  requests.push([url.href,opts.redirect,JSON.parse(opts.body).iterations]);
  return origFetch('http://127.0.0.1:'+server.address().port+url.pathname,opts);
 };
 const local=t.mock.method(crypto.subtle,'deriveBits');
 const login=()=>worker.fetch(new Request('https://finnie.test/api/login',{
  method:'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json'},
  body:JSON.stringify({user:'demo',password:pw})
 }),f.env,{});
 assert.equal((await login()).status,200);
 f.env.BRIDGE_TOKEN='f'.repeat(64);
 const rejected=await login();
 assert.equal(rejected.status,503);
 assert.equal(rejected.headers.has('set-cookie'),false);
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,1);
 assert.equal(local.mock.callCount(),0);
 assert.deepEqual(requests,Array(2).fill(['https://connector.example.test/internal/security/hash','error',600000]));
});

test('Workers with no connector fail clearly before spending CPU on a 600000-round hash',async t=>{
 const {pbkdf2Sync}=await import('node:crypto');
 const f=fixture();
 t.after(()=>f.close());
 const pw='test-only-password',salt='bf'.repeat(16);
 const stored='600000:'+salt+':'+pbkdf2Sync(pw,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
 f.db.prepare("INSERT INTO admin_security(id,username,verifier,updated_at) VALUES(1,'demo',?,?)").run(stored,new Date().toISOString());
 delete f.env.PBKDF2_LOCAL_FALLBACK;
 const hash=t.mock.method(crypto.subtle,'deriveBits');
 const login=()=>worker.fetch(new Request('https://finnie.test/api/login',{method:'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json'},body:JSON.stringify({user:'demo',password:pw})}),f.env,{});
 const cases=[
  [{},/BRIDGE_URL.*BRIDGE_TOKEN/],
  [{BRIDGE_URL:'https://connector.example.test'},/BRIDGE_TOKEN/],
  [{BRIDGE_URL:'https://connector.example.test',BRIDGE_TOKEN:'invalid'},/BRIDGE_TOKEN/]
 ];
 for(const [vars,message] of cases){
  Object.assign(f.env,vars);
  const response=await login();
  assert.equal(response.status,503);
  assert.match((await response.json()).error,message);
  assert.equal(response.headers.has('set-cookie'),false);
 }
 assert.equal(hash.mock.callCount(),0);
 assert.equal(f.db.prepare('SELECT verifier FROM admin_security WHERE id=1').get().verifier,stored);
});

test('Telegram inbox routes protect admin session and CSRF; send only selected existing peer',async()=>{
 const f=fixture();try{const salt='b'.repeat(32),pw='strong-demo-password';f.env.ADMIN_VERIFIER=salt+':'+await passwordHash(pw,salt);f.env.STAFF_VERIFIER=f.env.ADMIN_VERIFIER;f.env.LOCAL_FAST=true;const sent=[];f.env.TELEGRAM={chatDialogs:async()=>({dialogs:[]}),chatMessages:async id=>({id}),chatReply:async(id,text)=>{sent.push([id,text]);return {message:{id:'1'}};}};
 const req=(path,b,headers={})=>worker.fetch(new Request('http://localhost:8787'+path,{method:'POST',headers:{'X-Finnie-Request':'1',...headers},body:JSON.stringify(b)}),f.env,{waitUntil(){}});
 const login=async user=>(await req('/api/login',{user,password:pw})).headers.get('set-cookie').split(';')[0];const admin=await login('finn'),staff=await login('staff');
 assert.equal((await req('/api/telegram/chat/dialogs',{})).status,401);assert.equal((await req('/api/telegram/chat/dialogs',{},{Cookie:staff})).status,403);assert.equal((await req('/api/telegram/chat/reply',{id:'123',text:'hi'},{Cookie:admin,Origin:'https://evil.test'})).status,403);
 assert.deepEqual(await (await req('/api/telegram/chat/dialogs',{},{Cookie:admin})).json(),{dialogs:[]});assert.equal((await req('/api/telegram/chat/reply',{id:'bad',text:'hi'},{Cookie:admin})).status,400);assert.equal((await req('/api/telegram/chat/reply',{id:'123',text:'hi'},{Cookie:admin})).status,200);assert.deepEqual(sent,[['123','hi']]);
 }finally{f.close();}
});

test('After clearing D1, only the configured mailbox can set the first admin password',async()=>{
 const f=fixture();
 try{
  f.db.exec(readFileSync(new URL('../migrations/0003_email.sql',import.meta.url),'utf8'));
  f.db.exec('DELETE FROM local_email_recovery; DELETE FROM admin_security;');
  const email='owner@gmail.com', password='first-password-test', sent=[];
  Object.assign(f.env,{FINNIE_MAIL_PROVIDER:'apps-script',FINNIE_MAIL_URL:'https://script.google.com/macros/s/test_id/exec',FINNIE_MAIL_TOKEN:'c'.repeat(64),GMAIL_SENDER:email});
  globalThis.fetch=async(url,opts)=>{
   assert.equal(url,f.env.FINNIE_MAIL_URL);
   sent.push(JSON.parse(opts.body).code);
   return Response.json({ok:true});
  };
  const post=(p,b)=>worker.fetch(new Request('https://finnie.test/api/'+p,{method:'POST',headers:{'X-Finnie-Request':'1','Content-Type':'application/json'},body:JSON.stringify(b)}),f.env,{});
  const ask=address=>post('security/email/request',{email:address});
  const reset=(emailCode,address=email)=>post('security/email/reset',{email:address,emailCode,newPassword:password});
  const login=()=>post('login',{user:'finn',password});
  const bad=await ask('other@gmail.com');
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_security').get().n,0);
  assert.equal(sent.length,0);
  assert.deepEqual(await (await ask(email)).json(),await bad.json());
  assert.equal(sent.length,1);
  assert.equal((await login()).status,401);
  assert.equal((await reset(sent[0],'other@gmail.com')).status,400);
  assert.equal((await reset('invalid')).status,400);
  assert.equal((await reset(sent[0])).status,200);
  assert.equal((await reset(sent[0])).status,400);
  assert.equal((await login()).status,200);
  assert.match(f.db.prepare('SELECT verifier FROM admin_security').get().verifier,/^600000:/);
 }finally{f.close()}
});
