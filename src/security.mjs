// Shared Workers / Quick Local account security. No external dependencies.
export function createSecurity({one,run,all,stmt,error,json,cookie,session,auth,hashString,passwordHash,seal,unseal,bounded,equal,localFast,TTL}) {
 const enc=new TextEncoder(),dec=new TextDecoder();
 const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const base32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
 function decode32(s){let acc=0,bits=0,out=[];for(const c of s){const v=base32.indexOf(c);if(v<0)throw error(400,'Khóa xác thực không hợp lệ.');acc=(acc<<5)|v;bits+=5;if(bits>=8){bits-=8;out.push((acc>>bits)&255);}}return new Uint8Array(out);}
 async function totpStep(secret,code){if(!/^\d{6}$/.test(code||''))return -1;const k=await crypto.subtle.importKey('raw',decode32(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);const now=Math.floor(Date.now()/30000);for(const step of [now,now-1,now+1]){const data=new ArrayBuffer(8);new DataView(data).setBigUint64(0,BigInt(step));const h=new Uint8Array(await crypto.subtle.sign('HMAC',k,data)),o=h[19]&15;const v=((h[o]&127)<<24)|(h[o+1]<<16)|(h[o+2]<<8)|h[o+3];if(equal(String(v%1000000).padStart(6,'0'),code))return step;}return -1;}
 function password(v){if(typeof v!=='string'||v.length<8||v.length>200||v.trim()!==v)throw error(400,'Mật khẩu mới cần 8–200 ký tự, không có khoảng trắng ở đầu hoặc cuối.');return v;}
 async function derive(e,p,salt,n){
  if(e.PASSWORD_HASH)return e.PASSWORD_HASH(p,salt,n);
  // Workers Free cannot reliably run 600000 iterations within its CPU budget.
  // Local and explicitly configured higher-CPU runtimes may retain native/portable PBKDF2.
  if(n===600000&&!localFast(e)&&e.PBKDF2_LOCAL_FALLBACK!=='1'){
   const invalid=[];
   try{const u=new URL(e.BRIDGE_URL);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)invalid.push('BRIDGE_URL');}catch{invalid.push('BRIDGE_URL');}
   if(!/^[a-f0-9]{64}$/i.test(e.BRIDGE_TOKEN||''))invalid.push('BRIDGE_TOKEN');
   throw error(503,'Cần kiểm tra Runtime variables and secrets: '+(invalid.join(', ')||'BRIDGE_URL, BRIDGE_TOKEN')+'. Dịch vụ xác thực Render chưa được cấu hình đúng.');
  }
  try{return await passwordHash(p,salt,n);}catch(ex){if(ex.name==='NotSupportedError')throw error(503,'Cần cấu hình dịch vụ xác thực trước khi đổi mật khẩu hoặc đăng nhập.');throw ex;}
 }
 async function verifier(e,p){const salt=randomHex(16);return '600000:'+salt+':'+await derive(e,p,salt,600000);}
 async function verify(e,p,cred){if(typeof p!=='string'||p.length>200)return false;const m=/^(?:(600000):)?([a-f0-9]{32}):([a-f0-9]{64})$/.exec(cred||'');if(!m)return false;return equal(await derive(e,p,m[2],m[1]?600000:100000),m[3]);}
 async function account(e){let a=await one(e,'SELECT * FROM admin_security WHERE id=1');if(!a&&/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(e.ADMIN_VERIFIER||'')){await run(e,"INSERT OR IGNORE INTO admin_security(id,username,verifier,updated_at) VALUES(1,'finn',?,?)",e.ADMIN_VERIFIER,new Date().toISOString());a=await one(e,'SELECT * FROM admin_security WHERE id=1');}return a;}
 async function audit(e,event){await run(e,'INSERT INTO security_audit(event,created_at) VALUES(?,?)',event,new Date().toISOString());await run(e,'DELETE FROM security_audit WHERE id NOT IN (SELECT id FROM security_audit ORDER BY id DESC LIMIT 100)');}
 async function throttle(req,e,kind){const id=await hashString(kind+':'+(req.headers.get('CF-Connecting-IP')||'local')),bucket=Math.floor(Date.now()/900000);const a=await one(e,`INSERT INTO attempts(ip,bucket,count) VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket RETURNING count`,id,bucket);if(a.count>8)throw error(429,'Quá nhiều lần thử. Thử lại sau 15 phút.');return id;}
 async function body(req){try{return JSON.parse(await(await bounded(req,8192)).text());}catch(x){if(x.status)throw x;throw error(400,'Dữ liệu không hợp lệ.');}}
 async function secret(e,a){return dec.decode(await unseal(e,un64(a.totp),'admin-totp'));}
 async function confirm(req,e,a,b){const id=await throttle(req,e,'security');if(!await verify(e,b.currentPassword,a.verifier))throw error(400,'Mật khẩu hiện tại không đúng.');if(a.totp){const step=await totpStep(await secret(e,a),b.code);if(step<=a.last_step)throw error(400,'Mã xác thực không đúng hoặc đã dùng.');const r=await run(e,'UPDATE admin_security SET last_step=? WHERE id=1 AND revision=? AND last_step<?',step,a.revision,step);if(!r.meta.changes)throw error(409,'Mã đã dùng hoặc tài khoản vừa thay đổi.');}await run(e,'DELETE FROM attempts WHERE ip=?',id);}
 async function login(req,e){const ip=await throttle(req,e,'login');const b=await body(req),u=typeof b.user==='string'?b.user.trim().toLowerCase():'',p=b.password;const a=await account(e);const role=a&&u===a.username?'admin':u==='staff'?'staff':null;const cred=role==='admin'?a.verifier:role==='staff'?e.STAFF_VERIFIER:null;const ok=await verify(e,p,cred||'0'.repeat(32)+':'+ '0'.repeat(64));if(!role||!cred||!ok||(!localFast(e)&&p==='finn123'))throw error(401,'Sai tài khoản hoặc mật khẩu.');if(role==='admin'&&a.totp){if(!b.code)return json({requires2FA:true});const step=await totpStep(await secret(e,a),b.code);if(step<=a.last_step)throw error(401,'Mã xác thực không đúng hoặc đã dùng.');const r=await run(e,'UPDATE admin_security SET last_step=? WHERE id=1 AND revision=? AND last_step<?',step,a.revision,step);if(!r.meta.changes)throw error(401,'Mã xác thực đã dùng.');}const old=await session(req,e);if(old)await run(e,'DELETE FROM sessions WHERE token=?',old.token);const t=randomHex(32),h=await hashString(t);const res=role==='admin'?await run(e,"INSERT INTO sessions SELECT ?, 'admin', ? WHERE EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=?)",h,Date.now()+TTL,a.revision):await run(e,'INSERT INTO sessions VALUES(?,?,?)',h,role,Date.now()+TTL);if(!res.meta.changes)throw error(409,'Tài khoản vừa thay đổi.');await run(e,'DELETE FROM attempts WHERE ip=?',ip);if(role==='admin')await audit(e,'Đăng nhập quản trị');return json({role},200,{'Set-Cookie':cookie(t,TTL/1000,e)});}

 // Email recovery uses the local or authenticated online connector transport.
 const emailEnabled=e=>typeof e.EMAIL_SEND==='function'&&(localFast(e)||e.EMAIL_MODE==='gmail-api');
 const apiMail=e=>e.EMAIL_MODE==='gmail-api';
 const emailRow=e=>one(e,'SELECT * FROM local_email_recovery WHERE id=1');
 const emailConfig=async(e,v)=>JSON.parse(dec.decode(await unseal(e,un64(v),'local-email-config')));
 const normalizeEmail=v=>typeof v==='string'?v.trim().toLowerCase():'';
 const validEmail=v=>/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/.test(v);
 const recoveryConfig=async(e,r)=>apiMail(e)?{email:normalizeEmail(e.GMAIL_SENDER)}:r?.active_config?await emailConfig(e,r.active_config):null;
 const matchesRecoveryEmail=(b,config)=>!!config&&validEmail(normalizeEmail(b.email))&&normalizeEmail(b.email)===normalizeEmail(config.email);
 const code8=()=>{let v;do{v=crypto.getRandomValues(new Uint32Array(1))[0];}while(v>=4200000000);return String(v%100000000).padStart(8,'0');};
 async function emailHash(e,purpose,code){const k=await crypto.subtle.importKey('raw',enc.encode(e.DATA_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',k,enc.encode('email:'+purpose+':'+code)));}
 function mailError(x){const m=String(x.message);if(m.startsWith('EMAIL_API_'))return error(503,m==='EMAIL_API_AUTH'?'Gmail API từ chối xác thực. Kiểm tra OAuth và quyền gmail.send.':m==='EMAIL_API_NETWORK'?'Không kết nối được Gmail API. Thử lại sau.':m==='EMAIL_API_LIMIT'?'Gmail đang giới hạn gửi thư. Thử lại sau.':'Gmail API chưa chấp nhận gửi thư. Kiểm tra cấu hình.');return error(503,m==='EMAIL_AUTH'?'Gmail từ chối xác thực. Kiểm tra mật khẩu ứng dụng 16 ký tự.':m==='EMAIL_TIMEOUT'||m==='EMAIL_NETWORK'?'Không kết nối được Gmail SMTP. Kiểm tra Internet và cổng 465.':'Gmail chưa chấp nhận gửi thư. Kiểm tra cấu hình và thử lại.');}
 async function emailRoute(req,e,p,m){if(!emailEnabled(e))throw error(503,'Khôi phục qua email chưa được bật trong chế độ này.');if(m!=='POST')throw error(404,'Không tìm thấy.');const b=await body(req);let a=await account(e),r=await emailRow(e);const now=Date.now();
  if(p==='/api/security/email/request'){
   await throttle(req,e,'email-request');
   const generic=json({ok:true,message:'Nếu Gmail đúng với tài khoản đã thiết lập, mã sẽ được gửi. Kiểm tra hộp thư và Spam.'});
   const config=await recoveryConfig(e,r);
   // Empty production DB: only the existing server-pinned recovery mailbox
   // can initialise the account. A locked verifier never passes verify().
   if ((!a||!r) && !localFast(e) && apiMail(e) && matchesRecoveryEmail(b,config)) {
    await e.DB.batch([
     stmt(e,"INSERT OR IGNORE INTO admin_security(id,username,verifier,updated_at) VALUES(1,'finn','locked',?)",new Date(now).toISOString()),
     e.DB.prepare('INSERT OR IGNORE INTO local_email_recovery(id) VALUES(1)')
    ]);
    a=await account(e);
    r=await emailRow(e);
   }
   if(!a||!r||!matchesRecoveryEmail(b,config)||now-r.reset_sent<60000)return generic;
   const email=normalizeEmail(config.email),code=code8(),h=await emailHash(e,'reset:'+email,code);
   const lock=await run(e,'UPDATE local_email_recovery SET reset_hash=?,reset_expires=?,reset_revision=?,reset_sent=? WHERE id=1 AND reset_sent<=? AND active_config IS ? AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=?)',h,now+600000,a.revision,now,now-60000,r.active_config,a.revision);
   if(lock.meta.changes){try{await e.EMAIL_SEND(config,code,'reset');}catch(x){await run(e,'UPDATE local_email_recovery SET reset_hash=NULL,reset_expires=0 WHERE id=1 AND reset_hash=?',h);console.warn('FINNIE Gmail recovery delivery failed:',/^EMAIL_[A-Z0-9_]+$/.test(x?.message||'')?x.message:'EMAIL_SEND_FAILED');}}
   return generic;
  }
  if(p==='/api/security/email/reset'){
   await throttle(req,e,'email-reset');
   const config=await recoveryConfig(e,r);
   if(!a||!r||!matchesRecoveryEmail(b,config)||!/^[0-9]{8}$/.test(b.emailCode||'')||r.reset_revision!==a.revision||r.reset_expires<=now)throw error(400,'Mã email không đúng, hết hạn hoặc đã dùng.');
   const h=await emailHash(e,'reset:'+normalizeEmail(config.email),b.emailCode);
   if(!equal(h,r.reset_hash||''))throw error(400,'Mã email không đúng, hết hạn hoặc đã dùng.');
   const v=await verifier(e,password(b.newPassword));
   const result=await e.DB.batch([stmt(e,"UPDATE admin_security SET verifier=?,totp=NULL,last_step=-1,recovery='[]',revision=revision+1,updated_at=? WHERE id=1 AND revision=? AND EXISTS (SELECT 1 FROM local_email_recovery WHERE id=1 AND reset_hash=? AND reset_revision=? AND reset_expires>? AND active_config IS ?)",v,new Date().toISOString(),a.revision,h,a.revision,Date.now(),r.active_config),stmt(e,"DELETE FROM sessions WHERE role='admin' AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=? AND verifier=?)",a.revision+1,v),stmt(e,'UPDATE local_email_recovery SET reset_hash=NULL,reset_expires=0 WHERE id=1 AND reset_hash=? AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=? AND verifier=?)',h,a.revision+1,v)]);
   if(!result[0].meta.changes)throw error(409,'Mã không còn hiệu lực.');
   await audit(e,'Khôi phục mật khẩu qua Gmail');return json({ok:true,username:a.username},200,{'Set-Cookie':cookie('',0,e)});
  }
  // Online uses only the Gmail identity explicitly configured in Worker secrets.
  if(!localFast(e))throw error(404,'Không tìm thấy.');
  const s=await auth(req,e,true);if(!a)throw error(503,'Chưa cấu hình tài khoản.');
  if(p.endsWith('/start')){if(now-r.setup_sent<60000)throw error(429,'Đợi 60 giây trước khi gửi lại mã.');const email=String(b.email||'').trim().toLowerCase(),appPassword=String(b.appPassword||'').replace(/\s/g,'');if(!/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/.test(email)||(!apiMail(e)&&!/^[a-z0-9]{16}$/i.test(appPassword)))throw error(400,apiMail(e)?'Nhập địa chỉ Gmail hợp lệ.':'Nhập địa chỉ Gmail và mật khẩu ứng dụng 16 ký tự.');const mailConfig=apiMail(e)?{email}:{email,appPassword};await confirm(req,e,a,b);const code=code8(),h=await emailHash(e,'setup',code),config=b64(await seal(e,enc.encode(JSON.stringify(mailConfig)),'local-email-config'));const result=await run(e,'UPDATE local_email_recovery SET pending_config=?,setup_hash=?,setup_expires=?,setup_revision=?,setup_session=?,setup_sent=? WHERE id=1 AND setup_sent<=?',config,h,now+600000,a.revision,s.token,now,now-60000);if(!result.meta.changes)throw error(429,'Đợi 60 giây trước khi gửi lại mã.');try{await e.EMAIL_SEND(mailConfig,code,'setup');}catch(x){await run(e,'UPDATE local_email_recovery SET pending_config=NULL,setup_hash=NULL,setup_expires=0 WHERE id=1 AND setup_hash=?',h);throw mailError(x);}return json({ok:true,email});}
  if(p.endsWith('/verify')){await throttle(req,e,'email-verify');const h=await emailHash(e,'setup',String(b.emailCode||''));if(!/^\d{8}$/.test(b.emailCode||'')||r.setup_session!==s.token||r.setup_revision!==a.revision||r.setup_expires<=now||!equal(h,r.setup_hash||''))throw error(400,'Mã xác minh không đúng hoặc hết hạn.');const result=await run(e,'UPDATE local_email_recovery SET active_config=pending_config,pending_config=NULL,setup_hash=NULL,setup_expires=0,reset_hash=NULL,reset_expires=0 WHERE id=1 AND setup_hash=? AND setup_session=? AND setup_revision=? AND setup_expires>? AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=?)',h,s.token,a.revision,now,a.revision);if(!result.meta.changes)throw error(409,'Phiên xác minh đã thay đổi.');await audit(e,'Xác minh email khôi phục');return json({ok:true});}
  if(p.endsWith('/remove')){await confirm(req,e,a,b);await run(e,'UPDATE local_email_recovery SET active_config=NULL,pending_config=NULL,setup_hash=NULL,setup_expires=0,reset_hash=NULL,reset_expires=0 WHERE id=1 AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=?)',a.revision);await audit(e,'Gỡ email khôi phục');return json({ok:true});}
  throw error(404,'Không tìm thấy.');}
 async function route(req,e,p,m){
  if(p.startsWith('/api/security/email/'))return emailRoute(req,e,p,m);
  if(!((p==='/api/security'&&m==='GET')||(p==='/api/security/change'&&m==='POST')))throw error(404,'Không tìm thấy.');
  await auth(req,e,true);const a=await account(e);if(!a)throw error(503,'Chưa cấu hình tài khoản.');
  if(m==='GET'){const config=await recoveryConfig(e,await emailRow(e));return json({username:a.username,email:config?.email||'',twoFactor:!!a.totp});}
  const b=await body(req),user=typeof b.username==='string'?b.username.trim().toLowerCase():'';
  if(!/^[a-z0-9_.-]{3,32}$/.test(user)||user==='staff')throw error(400,'Tên đăng nhập từ 3–32 ký tự, chỉ dùng chữ, số, dấu . _ -, không dùng staff.');
  const newPass=b.newPassword?password(b.newPassword):null;
  await confirm(req,e,a,b);if(user===a.username&&!newPass)throw error(400,'Chưa có thay đổi.');
  const v=newPass?await verifier(e,newPass):a.verifier;
  const result=await e.DB.batch([stmt(e,'UPDATE admin_security SET username=?,verifier=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=?',user,v,new Date().toISOString(),a.revision),stmt(e,"DELETE FROM sessions WHERE role='admin' AND EXISTS (SELECT 1 FROM admin_security WHERE id=1 AND revision=? AND username=? AND verifier=?)",a.revision+1,user,v)]);
  if(!result[0].meta.changes)throw error(409,'Tài khoản vừa thay đổi. Đăng nhập lại.');await audit(e,'Cập nhật tài khoản');return json({ok:true,reauth:true},200,{'Set-Cookie':cookie('',0,e)});
 }
 return {login,route};
}
