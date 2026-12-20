// Keep existing secrets, never print secret values. Safe to rerun with the same Worker origin.
import {readFile,writeFile} from 'node:fs/promises';import {randomBytes} from 'node:crypto';
let u;try{u=new URL(process.argv[2]);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error();}catch{console.error('Usage: npm run render:setup -- https://YOUR-WORKER.workers.dev');process.exit(1);}
const p='secrets.local.json',envPath='render.local.env';let s;try{s=JSON.parse(await readFile(p,'utf8'));}catch{throw Error('Run npm run secrets first; keep secrets.local.json private.');}
if(!/^[a-f0-9]{64}$/i.test(s.DATA_KEY||''))throw Error('Invalid DATA_KEY; do not regenerate an existing data key.');
let old;try{old=await readFile(envPath,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
const previous=old?Object.fromEntries(old.trim().split(/\r?\n/).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1)])):{};
const hex=x=>/^[a-f0-9]{64}$/i.test(x||'');if(s.BRIDGE_TOKEN&&!hex(s.BRIDGE_TOKEN))throw Error('Invalid BRIDGE_TOKEN');
if(old&&(!hex(previous.BRIDGE_TOKEN)||!hex(previous.BRIDGE_STATE_KEY)||previous.BRIDGE_STATE_URL!==u.origin||(s.BRIDGE_TOKEN&&s.BRIDGE_TOKEN!==previous.BRIDGE_TOKEN)))throw Error('Existing render.local.env differs. Do not rotate or overwrite automatically.');
s.BRIDGE_TOKEN||=previous.BRIDGE_TOKEN||randomBytes(32).toString('hex');const key=previous.BRIDGE_STATE_KEY||randomBytes(32).toString('hex');
await writeFile(p,JSON.stringify(s,null,2)+'\n',{mode:0o600});if(!old)await writeFile(envPath,`BRIDGE_RENDER=1\nBRIDGE_TOKEN=${s.BRIDGE_TOKEN}\nBRIDGE_STATE_KEY=${key}\nBRIDGE_STATE_URL=${u.origin}\n`,{mode:0o600,flag:'wx'});
console.log('Render configuration prepared. Keep render.local.env private. Copy its values ONLY to Render Environment Variables.');
