import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const path='secrets.local.json';let secrets={};try{secrets=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
const rotate=process.argv.includes('--rotate-passwords');
for(const [name,key] of [['finn','ADMIN_VERIFIER'],['staff','STAFF_VERIFIER']]){if(!secrets[key]||rotate){const pass=randomBytes(18).toString('base64url'),salt=randomBytes(16);secrets[key]=salt.toString('hex')+':'+pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex');console.log(`${name}: ${pass}  (lưu riêng mật khẩu này ngay)`);}}
secrets.DATA_KEY ||=randomBytes(32).toString('hex');await writeFile(path,JSON.stringify(secrets,null,2),{mode:0o600});console.log('Đã tạo/cập nhật secrets.local.json. Không đưa file lên GitHub. Không đổi DATA_KEY của kho đang hoạt động.');if(rotate)console.log('Lưu ý: ADMIN_VERIFIER chỉ dùng khởi tạo. Nếu admin_security đã có tài khoản, dùng scripts/reset-admin.mjs --cloud để khôi phục admin. Đăng xuất phiên staff sau khi đổi secret.');
