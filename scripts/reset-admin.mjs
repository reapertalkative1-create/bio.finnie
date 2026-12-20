// Owner-only recovery; never exposed as a web API. Preserves all CV and Telegram data.
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const root=fileURLToPath(new URL('../',import.meta.url));
const user='finn',pass=randomBytes(18).toString('base64url'),salt=randomBytes(16),verifier='600000:'+salt.toString('hex')+':'+pbkdf2Sync(pass,salt,600000,32,'sha256').toString('hex');
const sql=`INSERT INTO admin_security(id,username,verifier,updated_at) VALUES(1,'${user}','${verifier}',datetime('now')) ON CONFLICT(id) DO UPDATE SET username=excluded.username,verifier=excluded.verifier,totp=NULL,last_step=-1,recovery='[]',revision=admin_security.revision+1,updated_at=excluded.updated_at;\nDELETE FROM sessions WHERE role='admin';\nDELETE FROM attempts;\nINSERT INTO security_audit(event,created_at) VALUES('Chủ máy chủ đặt lại tài khoản',datetime('now'));\n`;
if(process.argv.includes('--cloud')){const out=resolve(root,'admin-reset.local.sql');writeFileSync(out,sql,{mode:0o600,flag:'wx'});console.log('Run remote D1 migration 0002 first, then apply admin-reset.local.sql using wrangler d1 execute finnie-hr-v6 --remote --file admin-reset.local.sql. Delete this SQL file afterward.');}else{const path=resolve(root,'private-data/fast-local/local.sqlite');if(!existsSync(path))throw Error('No Quick Local database. Run MO_TOOL_LOCAL.cmd first.');const db=new DatabaseSync(path);try{db.exec('PRAGMA busy_timeout=5000;');db.exec(readFileSync(resolve(root,'migrations/0002_security.sql'),'utf8'));db.exec('BEGIN IMMEDIATE;');try{db.exec(sql);db.exec('COMMIT;');}catch(e){db.exec('ROLLBACK;');throw e;}}finally{db.close();}console.log('Local admin reset. CV data and encryption keys unchanged.');}
console.log(`Username: ${user}\nTemporary password: ${pass}\nSave privately, log in, then change password and create new recovery codes.`);
