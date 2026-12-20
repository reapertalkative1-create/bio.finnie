// No npm dependencies. Node >=22.13; loopback development only.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync, unlinkSync } from 'node:fs';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { execFile } from 'node:child_process';
import worker from '../src/unified-worker.mjs';
import {sendGmail} from './gmail-smtp.mjs';
import {createTelegramService} from './telegram-local.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=resolve(root,'private-data','fast-local');
const objects=resolve(dir,'images');
mkdirSync(objects,{recursive:true,mode:0o700});
const keyPath=resolve(dir,'data-key.txt');
const dbPath=resolve(dir,'local.sqlite');
if(!existsSync(keyPath)){
 if(existsSync(dbPath))throw Error('Missing local encryption key. Restore data-key.txt from your backup.');
 writeFileSync(keyPath,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});
}
const DATA_KEY=readFileSync(keyPath,'utf8').trim();
if(!/^[a-f0-9]{64}$/.test(DATA_KEY))throw Error('Invalid local encryption key.');
const db=new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
db.exec(readFileSync(resolve(root,'migrations/0001_init.sql'),'utf8'));
db.exec(readFileSync(resolve(root,'migrations/0002_security.sql'),'utf8'));
if(!db.prepare('PRAGMA table_info(records)').all().some(c=>c.name==='object_key'))db.exec(readFileSync(resolve(root,'migrations/0005_cv_edit.sql'),'utf8'));
db.exec(readFileSync(resolve(root,'scripts/local-share.sql'),'utf8'));
db.exec(readFileSync(resolve(root,'scripts/local-email.sql'),'utf8'));
// A restart clears the local-only login throttle; saved CVs and keys remain intact.
db.exec('DELETE FROM attempts; UPDATE maintenance SET owner=NULL,expires=0 WHERE id=1;');
const wrap=(sql,args=[])=>({bind(...v){return wrap(sql,v);},first(){return db.prepare(sql).get(...args)||null;},all(){return {results:db.prepare(sql).all(...args)};},run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};}});
const DB={prepare:sql=>wrap(sql),batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>s.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
const objectPath=id=>{if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid object key');return resolve(objects,id+'.enc');};
const CV_BUCKET={async put(id,bytes){const p=objectPath(id),tmp=p+'.'+randomBytes(6).toString('hex')+'.tmp';writeFileSync(tmp,bytes,{mode:0o600});renameSync(tmp,p);},async get(id){const p=objectPath(id);try{const b=readFileSync(p);return {arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};}catch(e){if(e.code==='ENOENT')return null;throw e;}},async delete(id){try{unlinkSync(objectPath(id));}catch(e){if(e.code!=='ENOENT')throw e;}}};
const publicDir=resolve(root,'public');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const ASSETS={async fetch(req){const pathname=new URL(req.url).pathname;const file=resolve(publicDir,'.'+pathname);if(!file.startsWith(publicDir+sep))return new Response('Not found',{status:404});try{return new Response(req.method==='HEAD'?null:readFileSync(file),{headers:{'Content-Type':mime[extname(file)]||'application/octet-stream'}});}catch(e){if(e.code==='ENOENT'||e.code==='EISDIR'||e.code==='ENOTDIR')return new Response('Not found',{status:404});throw e;}}};
const salt=randomBytes(16);const ADMIN_VERIFIER=salt.toString('hex')+':'+pbkdf2Sync('finn123',salt,100000,32,'sha256').toString('hex');
const env={DB,CV_BUCKET,ASSETS,DATA_KEY,ADMIN_VERIFIER,LOCAL_FAST:true,EMAIL_SEND:sendGmail,TELEGRAM:createTelegramService(dir,DATA_KEY),RECENT_LIMIT:'100',MAX_R2_BYTES:'1000000000'};
const port=Number(process.env.FINNIE_LOCAL_PORT||8787);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');
const allowed=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
const pending=new Set();const ctx={waitUntil(p){const job=Promise.resolve(p);pending.add(job);job.catch(e=>console.error('Local maintenance:',e.message)).finally(()=>pending.delete(job));}};
const server=http.createServer(async(req,res)=>{try{
 if(!allowed.has(req.headers.host)||!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(403).end('Local only');return;}
 const u=new URL(req.url,`http://${req.headers.host}`);if(!allowed.has(u.host)){res.writeHead(403).end('Local only');return;}
 const options={method:req.method,headers:req.headers};if(!['GET','HEAD'].includes(req.method)){options.body=Readable.toWeb(req);options.duplex='half';}
 const response=await worker.fetch(new Request(u,options),env,ctx);res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body&&req.method!=='HEAD')Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch(e){console.error('Local request:',e.message);if(!res.headersSent)res.writeHead(500);res.end('Local server error');}});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 8787 is already in use. Close the old local server first.':e.message);db.close();process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{const url=`http://127.0.0.1:${port}`;console.log('\nFINNIE HR - QUICK LOCAL\n'+url+'\n'+(db.prepare('SELECT username FROM admin_security WHERE id=1').get()?'Admin: saved account settings':'First login: finn / finn123')+'\nNo npm install, no Cloudflare, no Google Drive.\nKeep this window open. Ctrl+C to stop.\n');if(process.argv.includes('--open')&&process.platform==='win32')execFile('cmd.exe',['/d','/c','start','',url+'/admin'],()=>{});});
