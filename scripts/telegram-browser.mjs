// Local browser login coordinator. OTP and 2FA stay in memory; never log or persist them.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const fail=(status,message)=>Object.assign(new Error(message),{status,safeDiagnostic:true});
// Only expose known safe diagnostic codes, never raw errors that may contain secrets.
const diagnostics=[
 ['SMS_CODE_CREATE_FAILED|SmsCodeCreateFailed','CODE_DELIVERY','Telegram không cấp được mã đăng nhập. Có thể thử đăng nhập QR bằng ứng dụng Telegram đã đăng nhập.'],
 ['AUTH_RESTART|AuthRestart','AUTH_RESTART','Telegram yêu cầu bắt đầu xác thực lại. Hủy và thử lại một lần.'],
 ['PHONE_NUMBER_APP_SIGNUP_FORBIDDEN|PhoneNumberAppSignupForbidden','ACCOUNT_REQUIRED','Số này không được phép đăng ký qua ứng dụng. Hãy kiểm tra tài khoản Telegram hiện có.'],
 ['ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|ERR_REQUIRE_ESM|Invalid library exports','LOCAL_LIBRARY','Không tải được thư viện Telegram. Kiểm tra cài đặt Node.js và npm.'],
 ['AUTH_KEY_DUPLICATED|AuthKeyDuplicated|SESSION_EXPIRED|SessionExpired','SESSION_INVALID','Phiên Telegram đã hết hạn hoặc bị thu hồi. Kết nối lại với cấu hình đã lưu.'],
 ['UPDATE_APP_TO_LOGIN|APP_VERSION_OUTDATED|UpdateAppToLogin|AppVersionOutdated','CLIENT_OUTDATED','Telegram yêu cầu phiên bản thư viện mới hơn. Cần cập nhật FINNIE.'],
 ['RESTART_AUTH_WITH_QR|RestartAuthWithQr|QR auth failed','QR_REQUIRED','Telegram yêu cầu xác thực QR. Bản này chưa hỗ trợ luồng QR; kiểm tra phương thức đăng nhập trên Telegram chính thức.'],
 ['PHONE_CODE_HASH|Failed to retrieve phone code hash|SentCodePaymentRequired|PAYMENT_REQUIRED','CODE_DELIVERY','Telegram chưa cấp mã đăng nhập phù hợp cho ứng dụng này. Kiểm tra thông báo trên Telegram chính thức.'],
 ['API_ID_INVALID|API_ID_PUBLISHED_FLOOD|ApiIdInvalid|ApiIdPublishedFlood','API_ID_INVALID','API ID/API Hash không hợp lệ hoặc bị Telegram giới hạn. Kiểm tra lại ứng dụng tại my.telegram.org.'],
 ['PHONE_NUMBER_INVALID|PhoneNumberInvalid','PHONE_NUMBER_INVALID','Số điện thoại không hợp lệ. Dùng mã quốc gia, ví dụ +84912345678.'],
 ['PHONE_NUMBER_BANNED|PhoneNumberBanned','PHONE_NUMBER_BANNED','Telegram từ chối số điện thoại này. Kiểm tra tài khoản trong ứng dụng Telegram chính thức.'],
 ['PHONE_NUMBER_UNOCCUPIED|PhoneNumberUnoccupied','PHONE_NUMBER_UNOCCUPIED','Số này chưa có tài khoản Telegram. FINNIE không đăng ký tài khoản mới.'],
 ['PHONE_CODE_INVALID|PHONE_CODE_EMPTY|PhoneCodeInvalid|PhoneCodeEmpty','PHONE_CODE_INVALID','Mã đăng nhập không đúng. Kiểm tra mã mới nhất trong Telegram rồi nhập lại.'],
 ['PHONE_CODE_EXPIRED|PHONE_CODE_HASH_EMPTY|PhoneCodeExpired|PhoneCodeHashEmpty','PHONE_CODE_EXPIRED','Mã đăng nhập đã hết hạn. Kết nối lại để yêu cầu mã mới.'],
 ['PASSWORD_HASH_INVALID|PasswordHashInvalid','PASSWORD_HASH_INVALID','Mật khẩu xác minh hai bước không đúng. Nhập lại mật khẩu Telegram.'],
 ['EMAIL_VERIFY_EXPIRED|EMAIL_HASH_EXPIRED|EmailVerifyExpired|EmailHashExpired','EMAIL_VERIFY_EXPIRED','Mã xác thực email hết hạn. Kết nối lại.'],
 ['EMAIL_INVALID|EMAIL_NOT_ALLOWED|EmailInvalid|EmailNotAllowed','EMAIL_INVALID','Telegram không chấp nhận email này. Kiểm tra lại địa chỉ.'],
 ['CODE_INVALID|CodeInvalid','CODE_INVALID','Mã xác thực không đúng. Nhập lại mã mới nhất.'],
 ['FLOOD_WAIT|FLOOD_PREMIUM_WAIT|FloodWait|FloodPremiumWait|PHONE_NUMBER_FLOOD|PhoneNumberFlood|PHONE_PASSWORD_FLOOD','FLOOD_WAIT','Telegram giới hạn số lần xác thực. Dừng thử lại và chờ theo yêu cầu Telegram.'],
 ['SESSION_REVOKED|AUTH_KEY_UNREGISTERED|SessionRevoked|AuthKeyUnregistered','SESSION_INVALID','Phiên Telegram không còn hợp lệ. Kết nối lại.'],
 ['RECAPTCHA|Recaptcha|Captcha','CAPTCHA_REQUIRED','Telegram yêu cầu xác minh bổ sung. Hoàn thành trong ứng dụng chính thức nếu được yêu cầu; FINNIE chưa hỗ trợ CAPTCHA.'],
 ['ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH|ENOTFOUND|EAI_AGAIN|Timeout|timed out|connection|connect failed|socket','NETWORK_ERROR','Không kết nối được máy chủ Telegram. Kiểm tra mạng, tường lửa và thử lại.']
];
export function describeTelegramError(e){
 const chain=[];for(let x=e,i=0;x&&i<4;i++,x=x.cause)chain.push(x);
 const raw=chain.flatMap(x=>[x?.code,x?.errorMessage,x?.name,x?.constructor?.name,x?.message,typeof x==='string'?x:null]).filter(x=>typeof x==='string').join(' ');
 for(const [pattern,code,message] of diagnostics){if(new RegExp(pattern,'i').test(raw))return {code,message};}
 if(e?.safeDiagnostic===true&&typeof e.message==='string')return {code:'LOCAL_SETUP',message:e.message};
 const rpc=chain.map(x=>x?.code).find(x=>Number.isInteger(x)&&x>=300&&x<=599);
 return {code:'AUTH_UNKNOWN',message:'Không hoàn tất xác thực. Cấu hình API vẫn được lưu. Thử QR hoặc gửi mã lỗi theo bước đang hiển thị.',rpc:rpc||null};
}
const cwd=fileURLToPath(new URL('../telegram-local/',import.meta.url));
export function installTelegram(){return new Promise((resolve,reject)=>{
 const win=process.platform==='win32';
 const p=spawn(win?'cmd.exe':'npm',win?['/d','/s','/c','npm install --omit=dev --ignore-scripts --no-audit --no-fund']:['install','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd,stdio:'ignore',windowsHide:true});
 const timer=setTimeout(()=>{p.kill();reject(fail(503,'Cài Telegram quá thời gian. Kiểm tra Internet rồi thử lại.'));},180000);timer.unref();
 p.once('error',()=>{clearTimeout(timer);reject(fail(503,'Không chạy được npm. Kiểm tra Node.js/npm.'));});
 p.once('exit',code=>{clearTimeout(timer);code===0?resolve():reject(fail(503,'Không cài được thư viện Telegram. Kiểm tra Internet/npm.'));});
 });}
export function createBrowserLogin({makeClient,library,credentials,appConfig,install=installTelegram,makeQr,timeout=300000}){
 let job=null;
 const status=()=>job?{phase:job.phase,prompt:job.prompt||null,message:job.message||'',active:job.active,code:job.code||'',step:job.step||'',mode:job.mode||'phone',qr:job.active&&job.phase==='qr'?job.qr||null:null,qrExpires:job.active&&job.phase==='qr'?job.qrExpires||null:null}:{phase:'idle',prompt:null,message:'',active:false};
 function stop(j,timedOut=false){j.cancelled=true;j.controller?.abort();j.qr=null;j.active=false;j.phase=timedOut?'error':'cancelled';j.code=timedOut?'AUTH_TIMEOUT':'';j.prompt=null;j.message=timedOut?'Hết thời gian xác thực. Kiểm tra mạng rồi kết nối lại.':'Đã hủy kết nối.';j.wait?.reject(Error('AUTH_USER_CANCEL'));j.wait=null;clearTimeout(j.timer);if(j.client)void j.client.disconnect().catch(()=>{});}
 function ask(j,prompt){if(j.cancelled)throw Error('AUTH_USER_CANCEL');j.phase='input';j.qr=null;j.prompt=prompt;j.step=prompt;if(!j.code)j.message=({code:'Kiểm tra tin nhắn đăng nhập trong Telegram hoặc phương thức Telegram thông báo.',password:'Nhập mật khẩu xác minh hai bước của tài khoản Telegram.',email:'Telegram yêu cầu xác thực email.',emailCode:'Nhập mã xác thực gửi đến email.'})[prompt];return new Promise((resolve,reject)=>{j.wait={resolve,reject};});}
 async function work(j,config,savedWrite){try{
  if(savedWrite)await savedWrite;
  const check=()=>{library();if(j.mode==='qr'&&typeof makeQr!=='function')throw fail(503,'Thiếu bộ tạo QR.');};
  j.step='library';try{check();}catch{j.phase='installing';j.step='install';j.message='Đang cài thư viện Telegram lần đầu…';await install();check();}
  if(j.cancelled)return;j.phase='connecting';j.step='client';j.message='Đang khởi tạo Telegram…';const c=j.client=makeClient(config);let errors=0,fatal=null;
  const onError=async(e)=>{if(j.cancelled)throw Error('AUTH_USER_CANCEL');const d=describeTelegramError(e);j.code=d.code==='AUTH_UNKNOWN'?'AUTH_'+String(j.step).toUpperCase()+(d.rpc?'_RPC_'+d.rpc:''):d.code;j.message=d.message;if(!['PHONE_CODE_INVALID','PASSWORD_HASH_INVALID','CODE_INVALID','EMAIL_INVALID'].includes(d.code)||++errors>=3){fatal=e;throw e;}return false;};
  if(j.mode==='qr'){
    j.step='network';await c.connect();if(j.cancelled)return;j.step='qr_request';j.message='Đang yêu cầu mã QR từ Telegram…';
    await c.signInUserWithQrCode({apiId:config.apiId,apiHash:config.apiHash},{abortSignal:j.controller.signal,password:()=>ask(j,'password'),onError,qrCode:async({token,expires})=>{if(j.cancelled)return;const png=await makeQr('tg://login?token='+Buffer.from(token).toString('base64url'));if(j.cancelled||j.prompt)return;j.qr=png;j.qrExpires=expires;j.phase='qr';j.step='qr_scan';j.code='';j.message='Mở Telegram trên điện thoại, vào Cài đặt → Thiết bị → Liên kết thiết bị máy tính rồi quét mã.';}});
  }else{
    j.step='network';if(typeof c.connect==='function')await c.connect();if(j.cancelled)return;j.step='send_code';j.message='Đang yêu cầu mã đăng nhập từ Telegram…';
    await c.start({phoneNumber:async()=>config.phone,phoneCode:()=>ask(j,'code'),password:()=>ask(j,'password'),emailAddress:()=>ask(j,'email'),emailVerification:()=>ask(j,'emailCode'),firstAndLastNames:()=>{throw fail(400,'Số điện thoại chưa có tài khoản. FINNIE không tạo tài khoản Telegram mới.');},reCaptchaCallback:()=>{throw fail(400,'Telegram yêu cầu CAPTCHA; FINNIE chưa hỗ trợ bước này.');},onError});
  }
  if(fatal)throw fatal;j.qr=null;
  if(j.cancelled)return;j.step='verify';j.phase='connecting';j.message='Đang kiểm tra tài khoản và lưu phiên…';const me=await c.getMe(),session=await c.session.save();if(!me||me.bot||typeof session!=='string'||!session)throw fail(503,'Không nhận được phiên đăng nhập cá nhân hợp lệ. Kết nối lại.');if(j.cancelled)return;
  await credentials.write({apiId:config.apiId,apiHash:config.apiHash,session,account:me.username?'@'+me.username:'Tài khoản Telegram cá nhân'});if(j.cancelled){await credentials.remove();return;}j.phase='success';j.code='';j.step='saved';j.message='Đã kết nối và tự lưu phiên đăng nhập mã hóa tại máy chủ kết nối.';
 }catch(e){if(!j.cancelled){j.phase='error';const d=describeTelegramError(e);if(d.code!=='AUTH_UNKNOWN'||!j.code){j.code=d.code==='AUTH_UNKNOWN'?'AUTH_'+String(j.step||'connect').toUpperCase()+(d.rpc?'_RPC_'+d.rpc:''):d.code;j.message=d.message;}j.qr=null;}}
 finally{clearTimeout(j.timer);j.wait=null;j.prompt=null;j.qr=null;if(j.client)await j.client.disconnect().catch(()=>{});j.active=false;j.settled=true;}}
 return {status,start(b){if(job&&!job.settled)throw fail(409,'Đang kết thúc hoặc kết nối Telegram. Thử lại sau khi hoàn tất.');const saved=b?.useSaved===true?appConfig?.read(null):null;if(b?.useSaved===true&&!saved)throw fail(400,'Chưa có cấu hình Telegram đã lưu.');const mode=b?.mode==='qr'?'qr':'phone';const apiId=Number(saved?.apiId??b?.apiId),apiHash=String(saved?.apiHash??b?.apiHash??'').trim(),phone=String(b?.phone||saved?.phone||'').trim().replace(/[\s()-]/g,'').replace(/^00/,'+');if(!Number.isSafeInteger(apiId)||apiId<=0||apiId>2147483647||!(/^[a-f0-9]{32}$/i.test(apiHash))||(mode==='phone'&&!(/^\+[1-9]\d{6,14}$/.test(phone)))||(phone&&!(/^\+[1-9]\d{6,14}$/.test(phone))))throw fail(400,'API ID, API Hash hoặc số điện thoại quốc tế không hợp lệ.');const savedWrite=appConfig?.write({apiId,apiHash,phone});const j=job={mode,controller:new AbortController(),phase:'connecting',active:true,step:'connect',message:'Đang chuẩn bị kết nối…'};j.timer=setTimeout(()=>stop(j,true),timeout);j.timer.unref();void work(j,{apiId,apiHash,phone},savedWrite);return status();},answer(b){const j=job;if(!j?.active||!j.wait||b?.prompt!==j.prompt)throw fail(409,'Không có yêu cầu xác thực phù hợp.');const value=b?.value;if(typeof value!=='string'||!value.trim()||value.length>512)throw fail(400,'Thông tin xác thực không hợp lệ.');const w=j.wait;j.wait=null;j.prompt=null;j.phase='connecting';j.code='';j.message='Đang xác thực…';w.resolve(b.prompt==='password'?value:value.trim());return status();},cancel(){if(job?.active)stop(job);return status();}};
}
