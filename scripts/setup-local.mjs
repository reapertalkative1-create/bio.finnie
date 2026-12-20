import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../local/',import.meta.url));
await mkdir(dir,{recursive:true});
const dest=new URL('../local/.dev.vars',import.meta.url);
let previous='';
try {previous=await readFile(dest,'utf8');} catch(e){if(e.code!=='ENOENT')throw e;}
const rotate=process.argv.includes('--rotate-passwords');
const value=k=>previous.match(new RegExp('^'+k+'="?([^"\r\n]+)"?$','m'))?.[1];
const dataKey=value('DATA_KEY');
if(previous&&!/^[a-f0-9]{64}$/.test(dataKey||''))throw Error('Invalid local DATA_KEY. Restore local/.dev.vars from backup.');
const vars={DATA_KEY:dataKey||randomBytes(32).toString('hex')};
for(const [name,k] of [['finn','ADMIN_VERIFIER'],['staff','STAFF_VERIFIER']]){
 const old=value(k);
 if(old&&!rotate){if(!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(old))throw Error('Invalid '+k);vars[k]=old;continue;}
 const pass=randomBytes(18).toString('base64url'),salt=randomBytes(16);
 vars[k]=salt.toString('hex')+':'+pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex');
 console.log(`LOCAL ${name}: ${pass} (save this password)`);
}
await writeFile(dest,Object.entries(vars).map(([k,v])=>`${k}="${v}"`).join('\n')+'\n',{mode:0o600});
console.log('Local configuration ready. Do not upload local/.dev.vars.');
