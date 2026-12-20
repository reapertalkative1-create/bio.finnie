// Owner-run desktop OAuth. Never print credentials or overwrite Drive configuration.
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile,rename} from 'node:fs/promises';
const scope='https://www.googleapis.com/auth/gmail.send';
async function request(url,opts){const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Google API HTTP '+r.status+'; kiểm tra API, test user và quyền OAuth.');return r.json();}
async function main(){
 const file=process.argv[2];if(!file)throw Error('Dùng: npm run gmail:setup -- client_secret_gmail.json');
 const client=JSON.parse(await readFile(file,'utf8')).installed;if(!client?.client_id||!client?.client_secret)throw Error('Cần OAuth client loại Desktop app.');
 let existing;try{existing=JSON.parse(await readFile('secrets.local.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(existing?.GOOGLE_CLIENT_ID===client.client_id)throw Error('Hãy dùng OAuth client Gmail riêng, không dùng client Drive.');
 const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
 let finish,fail;const received=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/plain; charset=utf-8');if(req.method!=='GET'||u.pathname!=='/oauth'||u.searchParams.get('state')!==state){res.statusCode=400;res.end('Invalid OAuth state');return;}if(u.searchParams.has('error')){res.end('Authorization denied');fail(Error('Google từ chối xác thực.'));return;}const code=u.searchParams.get('code');if(!code){res.statusCode=400;res.end('Missing code');return;}res.end('Đã nhận mã xác thực. Quay lại CMD để xem kết quả.');finish(code);});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const redirect_uri=`http://127.0.0.1:${server.address().port}/oauth`,url=new URL('https://accounts.google.com/o/oauth2/v2/auth');url.search=new URLSearchParams({client_id:client.client_id,redirect_uri,response_type:'code',scope:`openid email ${scope}`,access_type:'offline',prompt:'consent select_account',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
 console.log('Mở URL trên cùng máy và chọn Gmail gửi mã của FINNIE:\n'+url.href);
 const timeout=setTimeout(()=>fail(Error('Hết thời gian xác thực. Chạy lại.')),600000);let code;try{code=await received;}finally{clearTimeout(timeout);server.close();server.closeAllConnections?.();}
 const t=await request('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:client.client_id,client_secret:client.client_secret,code,code_verifier:verifier,redirect_uri,grant_type:'authorization_code'})});
 if(!t.refresh_token||!t.access_token||!String(t.scope||'').split(/\s+/).includes(scope))throw Error('Không nhận đủ refresh token/quyền gmail.send. Chạy lại và cấp quyền gửi mail.');
 const profile=await request('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+t.access_token}});
 if(profile.email_verified!==true||!(/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/i.test(profile.email||'')))throw Error('Cần Gmail cá nhân đã xác minh.');
 const path='gmail.secrets.local.json',tmp=path+'.tmp';
 await writeFile(tmp,JSON.stringify({GMAIL_CLIENT_ID:client.client_id,GMAIL_CLIENT_SECRET:client.client_secret,GMAIL_REFRESH_TOKEN:t.refresh_token,GMAIL_SENDER:profile.email.toLowerCase()},null,2),{mode:0o600});await rename(tmp,path);
 console.log('Gmail OAuth thành công. Đã tạo gmail.secrets.local.json (không đưa lên GitHub). Chưa gửi email thật.');
 console.log('Chạy: npx wrangler secret bulk gmail.secrets.local.json');
}
try{await main();}catch(e){console.error('Không hoàn tất thiết lập Gmail. '+(e.message.startsWith('Google API HTTP ')||/^(Dùng:|Cần |Hãy dùng |Google từ chối|Hết thời gian|Không nhận đủ)/.test(e.message)?e.message:'Kiểm tra file OAuth, quyền truy cập và mạng.'));process.exitCode=1;}
