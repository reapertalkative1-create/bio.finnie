// Cloud-only Gmail transport. Credentials stay in Worker secrets, never in the browser.
const emailPattern=/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/i;
const tokenUrl='https://oauth2.googleapis.com/token';
const sendUrl='https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const fields=['GMAIL_CLIENT_ID','GMAIL_CLIENT_SECRET','GMAIL_REFRESH_TOKEN','GMAIL_SENDER'];
export const gmailConfigured=e=>fields.every(k=>typeof e[k]==='string'&&e[k].trim()&&e[k]===e[k].trim())&&emailPattern.test(e.GMAIL_SENDER);
const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const b64url=s=>b64(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function sendGmailApi(e,{email},code,purpose,transport=fetch){
 if(!gmailConfigured(e)||!emailPattern.test(email||'')||!/^\d{8}$/.test(code||'')||!['setup','reset'].includes(purpose))throw Error('EMAIL_API_CONFIG');
 const request=async(url,init)=>{try{return await transport(url,{...init,redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw Error('EMAIL_API_NETWORK');}};
 const token=await request(tokenUrl,{method:'POST',body:new URLSearchParams({client_id:e.GMAIL_CLIENT_ID,client_secret:e.GMAIL_CLIENT_SECRET,refresh_token:e.GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'})});
 if(!token.ok)throw Error(token.status===400||token.status===401?'EMAIL_API_AUTH':'EMAIL_API_SEND');
 let t;try{t=await token.json();}catch{throw Error('EMAIL_API_AUTH');}if(typeof t.access_token!=='string'||!t.access_token)throw Error('EMAIL_API_AUTH');
 const subject=purpose==='setup'?'FINNIE HR - Xác minh email':'FINNIE HR - Khôi phục mật khẩu';
 const message=`Mã ${purpose==='setup'?'xác minh email':'khôi phục mật khẩu'} FINNIE của bạn: ${code}\r\nMã có hiệu lực trong 10 phút và chỉ sử dụng một lần. Không chia sẻ mã này.\r\nNếu bạn không yêu cầu, hãy bỏ qua email.`;
 const raw=b64url([`From: FINNIE HR <${e.GMAIL_SENDER}>`,`To: ${email}`,`Subject: =?UTF-8?B?${b64(subject)}?=`,`Date: ${new Date().toUTCString().replace('GMT','+0000')}`,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',b64(message)].join('\r\n'));
 const r=await request(sendUrl,{method:'POST',headers:{Authorization:'Bearer '+t.access_token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
 if(!r.ok)throw Error(r.status===401||r.status===403?'EMAIL_API_AUTH':r.status===429?'EMAIL_API_LIMIT':'EMAIL_API_SEND');
 let result;try{result=await r.json();}catch{throw Error('EMAIL_API_SEND');}if(!result?.id)throw Error('EMAIL_API_SEND');
}
// Apps Script is an alternative HTTPS mail transport. The Web App pins the
// destination to the owner's Gmail, and the Worker must match that address.
const scriptUrlPattern=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
export const scriptMailConfigured=e=>scriptUrlPattern.test(e.FINNIE_MAIL_URL||'')&&/^[a-f0-9]{64}$/i.test(e.FINNIE_MAIL_TOKEN||'')&&emailPattern.test(e.GMAIL_SENDER||'');
export async function sendAppsScript(e,{email},code,purpose,transport=fetch){
 if(!scriptMailConfigured(e)||email!==e.GMAIL_SENDER.toLowerCase()||!/^[0-9]{8}$/.test(code||'')||purpose!=='reset')throw Error('EMAIL_SCRIPT_CONFIG');
 const signal=AbortSignal.timeout(25000);
 const request=async(url,init)=>{try{return await transport(url,{...init,redirect:'manual',signal});}catch{throw Error('EMAIL_SCRIPT_NETWORK');}};
 let r=await request(e.FINNIE_MAIL_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:e.FINNIE_MAIL_TOKEN,code})});
 // ContentService sends a one-time redirect. Never forward the OTP or secret
 // to a redirected host, and do not follow login or arbitrary redirects.
 if([301,302,303].includes(r.status)){
  let dest;try{dest=new URL(r.headers.get('Location'));}catch{throw Error('EMAIL_SCRIPT_RESPONSE');}
  if(dest.origin!=='https://script.googleusercontent.com'||dest.username||dest.password)throw Error('EMAIL_SCRIPT_RESPONSE');
  r=await request(dest.href,{method:'GET'});
 }
 if(!r.ok)throw Error('EMAIL_SCRIPT_SEND');
 let result;try{result=await r.json();}catch{throw Error('EMAIL_SCRIPT_RESPONSE');}
 if(result?.ok!==true)throw Error(result?.error==='Unauthorized'?'EMAIL_SCRIPT_AUTH':'EMAIL_SCRIPT_SEND');
}
export function attachGmail(e,transport=fetch){
 if(e.FINNIE_MAIL_PROVIDER==='apps-script')return {...e,EMAIL_MODE:'gmail-api',EMAIL_SEND:scriptMailConfigured(e)?(config,code,purpose)=>sendAppsScript(e,config,code,purpose,transport):undefined};
 if(e.GMAIL_API_ENABLED!=='1')return e;
 return {...e,EMAIL_MODE:'gmail-api',EMAIL_SEND:gmailConfigured(e)?(config,code,purpose)=>sendGmailApi(e,config,code,purpose,transport):undefined};
}
