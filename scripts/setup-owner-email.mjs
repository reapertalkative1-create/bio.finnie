// Owner-only bootstrap. Uses the Gmail identity verified by setup-gmail.mjs.
// No public endpoint can enroll a recovery email without administrator credentials.
import {createCipheriv,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export function ownerEmailSql(dataKey,email){
 if(!/^[a-f0-9]{64}$/i.test(dataKey||'')||!/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/i.test(email||''))throw Error('Invalid DATA_KEY or verified Gmail.');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',Buffer.from(dataKey,'hex'),iv);cipher.setAAD(Buffer.from('local-email-config'));
 const sealed=Buffer.concat([iv,cipher.update(JSON.stringify({email:email.toLowerCase()}),'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64');
 // Never overwrite an already enrolled email or alter credentials/2FA/CV records.
 return `UPDATE local_email_recovery SET active_config='${sealed}',pending_config=NULL,setup_hash=NULL,setup_expires=0,setup_revision=NULL,setup_session=NULL,setup_sent=0,reset_hash=NULL,reset_expires=0,reset_revision=NULL,reset_sent=0 WHERE id=1 AND active_config IS NULL;\nINSERT INTO security_audit(event,created_at) SELECT 'Chủ hệ thống thiết lập email khôi phục bằng Gmail OAuth',datetime('now') WHERE changes()=1;\n`;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const root=fileURLToPath(new URL('../',import.meta.url));const read=n=>JSON.parse(readFileSync(resolve(root,n),'utf8'));const local=read('secrets.local.json'),gmail=read('gmail.secrets.local.json');if(!gmail.GMAIL_CLIENT_ID||!gmail.GMAIL_CLIENT_SECRET||!gmail.GMAIL_REFRESH_TOKEN)throw Error('Gmail OAuth missing');const sql=ownerEmailSql(local.DATA_KEY,gmail.GMAIL_SENDER);writeFileSync(resolve(root,'owner-email.local.sql'),sql,{mode:0o600,flag:'wx'});console.log('Đã tạo owner-email.local.sql cho Gmail đã xác thực OAuth. Không ghi đè email đã đăng ký. Không đưa SQL lên GitHub.');console.log('npx wrangler d1 execute finnie-hr-v6 --remote --file owner-email.local.sql');}catch(e){console.error('Không tạo được cấu hình. Kiểm tra Gmail OAuth, secrets.local.json và file owner-email.local.sql đã tồn tại hay chưa.');process.exitCode=1;}
}
