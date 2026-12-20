import {test} from 'node:test';import assert from 'node:assert/strict';import {createBrowserLogin} from '../scripts/telegram-browser.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
test('Browser setup: automatic dependency install, code, 2FA, save session only, cancellation',async()=>{let installed=false,saved=null,closed=0;
 const login=createBrowserLogin({library(){if(!installed)throw Error('missing');},install:async()=>{installed=true;},credentials:{write(v){saved=v;}},makeClient(){return {async start(o){assert.equal(await o.phoneNumber(),'+84912345678');assert.equal(await o.phoneCode(),'12345');assert.equal(await o.password(),'fake-test-password');},async getMe(){return {username:'test'};},session:{save:()=> 'fake-session'},async disconnect(){closed++;}};}});
 assert.throws(()=>login.start({apiId:0}),/không hợp lệ/);const data={apiId:123,apiHash:'a'.repeat(32),phone:'+84912345678'};login.start(data);await tick();assert.equal(login.status().prompt,'code');assert.throws(()=>login.answer({prompt:'password',value:'12345'}));login.answer({prompt:'code',value:'12345'});await tick();assert.equal(login.status().prompt,'password');login.answer({prompt:'password',value:'fake-test-password'});await tick();assert.equal(login.status().phase,'success');assert.equal(login.status().active,false);assert.deepEqual(saved,{apiId:123,apiHash:'a'.repeat(32),session:'fake-session',account:'@test'});assert.equal(closed,1);login.start(data);await tick();login.cancel();await tick();assert.equal(login.status().phase,'cancelled');assert.equal(login.status().active,false);assert.equal(saved.session,'fake-session');});

test('Login diagnoses Telegram rejection without exposing raw credentials; retry code and save',async()=>{
 const secret='PRIVATE_TEST_SECRET';let saved=null;
 const data={apiId:123,apiHash:'a'.repeat(32),phone:'00 84 912 345 678'};
 const opts={library(){},credentials:{write(v){saved=v;}},makeClient(){return {async start(o){assert.equal(await o.phoneNumber(),'+84912345678');await o.onError(Error('API_ID_INVALID '+secret));},async disconnect(){}};}};
 const first=createBrowserLogin(opts);first.start(data);await tick();assert.equal(first.status().phase,'error');assert.equal(first.status().code,'API_ID_INVALID');assert.ok(!JSON.stringify(first.status()).includes(secret));assert.equal(saved,null);
 const retry=createBrowserLogin({...opts,makeClient(){return {async start(o){assert.equal(await o.phoneCode(),'11111');await o.onError(Error('PHONE_CODE_INVALID '+secret));assert.equal(await o.phoneCode(),'22222');},async getMe(){return {username:'verified'};},session:{save:()=> 'saved-session'},async disconnect(){}};}});
 retry.start(data);await tick();retry.answer({prompt:'code',value:'11111'});await tick();assert.equal(retry.status().phase,'input');assert.equal(retry.status().code,'PHONE_CODE_INVALID');assert.ok(!JSON.stringify(retry.status()).includes(secret));retry.answer({prompt:'code',value:'22222'});await tick();assert.equal(retry.status().phase,'success');assert.equal(saved.session,'saved-session');assert.equal(retry.status().code,'');
});

test('V6.8: encrypted API configuration survives failure, restart and disconnect; no secret returned',async()=>{
 const {mkdtempSync,rmSync,readFileSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {encryptedStore,createTelegramService}=await import('../scripts/telegram-local.mjs');
 const dir=mkdtempSync(join(tmpdir(),'finnie68-'));const key='a'.repeat(64),data={apiId:123,apiHash:'b'.repeat(32),phone:'+84912345678'};
 try{
  let first=createTelegramService(dir,key,{loginOptions:{library(){},makeClient(){return {async start(){throw Object.assign(Error('unknown'),{cause:Error('API_ID_INVALID')});},async disconnect(){}};}}});
  first.startLogin(data);await tick();let s=first.status();assert.equal(s.configured,false);assert.equal(s.appConfigured,true);assert.equal(s.login.code,'API_ID_INVALID');assert.ok(!JSON.stringify(s).includes(data.apiHash));assert.ok(!readFileSync(join(dir,'telegram-app-config.enc')).includes(data.apiHash));
  const second=createTelegramService(dir,key,{loginOptions:{library(){},makeClient(cfg){assert.deepEqual(cfg,data);return {async start(o){assert.equal(await o.phoneNumber(),data.phone);assert.equal(await o.phoneCode(),'12345');},getMe:async()=>({username:'verified'}),session:{save:()=> 'session-secret'},async disconnect(){}};}}});
  assert.equal(second.status().appConfigured,true);second.startLogin({useSaved:true});await tick();assert.equal(second.status().login.prompt,'code');second.answerLogin({prompt:'code',value:'12345'});await tick();assert.equal(second.status().configured,true);assert.equal(second.status().login.phase,'success');assert.ok(!JSON.stringify(second.status()).includes('session-secret'));assert.equal(createTelegramService(dir,key).status().configured,true);second.disconnect();assert.equal(second.status().configured,false);assert.equal(second.status().appConfigured,true);assert.deepEqual(encryptedStore(dir,key,'telegram-app-config').read(null),data);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('V6.9 QR: saved API without phone, QR rotation, 2FA, cancellation and session persistence',async()=>{
 const data={apiId:123,apiHash:'a'.repeat(32),phone:''};let saved,qrText,abort,app;
 const login=createBrowserLogin({library(){},appConfig:{read:()=>app,write:v=>app=v},credentials:{write:v=>saved=v},makeQr:async text=>{qrText=text;return 'data:image/png;base64,FAKE';},makeClient(){return {async connect(){},async signInUserWithQrCode(cfg,o){assert.equal(cfg.apiId,123);abort=o.abortSignal;await o.qrCode({token:Buffer.from('mock-token'),expires:2000000000});assert.equal(await o.password(),'fake-password');},async getMe(){return {username:'qrtest'};},session:{save:()=> 'qr-session'},async disconnect(){}};}});
 login.start({...data,mode:'qr'});await tick();assert.equal(qrText,'tg://login?token='+Buffer.from('mock-token').toString('base64url'));assert.equal(login.status().prompt,'password');assert.equal(login.status().qr,null);login.answer({prompt:'password',value:'fake-password'});await tick();assert.equal(saved.session,'qr-session');assert.equal(app.phone,'');assert.equal(login.status().phase,'success');
 login.start({useSaved:true,mode:'qr'});await tick();login.cancel();await tick();assert.ok(abort.aborted);assert.equal(login.status().qr,null);
});

test('V6.9 QR token visible only while active, unknown error retains stage and RPC code',async()=>{
 let finish;const data={apiId:123,apiHash:'b'.repeat(32),phone:'+84912345678'};
 const login=createBrowserLogin({library(){},credentials:{write(){}},makeQr:async()=> 'data:image/png;base64,FAKE',makeClient(){return {async connect(){},async signInUserWithQrCode(_,o){await o.qrCode({token:Buffer.from('sensitive'),expires:2000000000});await new Promise(r=>finish=r);throw Object.assign(Error('SECRET_RAW_VALUE'),{code:400});},async disconnect(){}};}});
 login.start({...data,mode:'qr'});await tick();assert.equal(login.status().phase,'qr');assert.equal(login.status().qr,'data:image/png;base64,FAKE');assert.ok(!JSON.stringify(login.status()).includes('sensitive'));finish();await tick();assert.equal(login.status().code,'AUTH_QR_SCAN_RPC_400');assert.equal(login.status().qr,null);assert.ok(!JSON.stringify(login.status()).includes('SECRET_RAW_VALUE'));
 const phone=createBrowserLogin({library(){},credentials:{write(){}},makeClient(){return {async connect(){},async start(o){await o.onError(Error('SECRET_RAW_VALUE'));},async disconnect(){}};}});phone.start(data);await tick();assert.equal(phone.status().code,'AUTH_SEND_CODE');assert.ok(!JSON.stringify(phone.status()).includes('SECRET_RAW_VALUE'));
});
