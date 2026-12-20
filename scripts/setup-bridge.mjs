import {readFile,writeFile} from 'node:fs/promises';import {randomBytes} from 'node:crypto';
const url=process.argv[2];let u;try{u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error();}catch{console.error('Usage: npm run bridge:setup -- https://connector.example.com');process.exit(1);}
let s;try{s=JSON.parse(await readFile('secrets.local.json','utf8'));}catch{throw Error('Run npm run secrets first; keep this file private.');}
if(!/^[a-f0-9]{64}$/.test(s.DATA_KEY||''))throw Error('Invalid DATA_KEY');
if(s.BRIDGE_TOKEN&&!/^[a-f0-9]{64}$/.test(s.BRIDGE_TOKEN))throw Error('Invalid existing BRIDGE_TOKEN');s.BRIDGE_TOKEN||=randomBytes(32).toString('hex');s.BRIDGE_URL=u.origin;
let old='';try{old=await readFile('bridge.local.env','utf8');}catch(e){if(e.code!=='ENOENT')throw e;}if(old&&!old.includes('BRIDGE_TOKEN='+s.BRIDGE_TOKEN+'\n'))throw Error('Existing bridge.local.env differs; check manually, do not rotate by accident.');
await writeFile('secrets.local.json',JSON.stringify(s,null,2)+'\n',{mode:0o600});if(!old)await writeFile('bridge.local.env','BRIDGE_TOKEN='+s.BRIDGE_TOKEN+'\nBRIDGE_PORT=8788\n',{mode:0o600,flag:'wx'});console.log('Connector configured. Transfer bridge.local.env securely to the connector host; never commit it.');
