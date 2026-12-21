import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptDriveConfigured,driveConfigured,scriptDriveConnection,scriptDriveRequest,scriptDriveGoogle,scriptDriveUpload} from '../src/drive-script.mjs';
const e={FINNIE_DRIVE_URL:'https://script.google.com/macros/s/TEST/exec',FINNIE_DRIVE_TOKEN:'a'.repeat(64),GOOGLE_FOLDER_ID:'folder_123456789'};
const t=scriptDriveConnection(e),id='record_123456789';
const result=(status,data)=>new Response(JSON.stringify({status,data}));
test('Drive configuration requires exact trusted URL, secret and private folder; original OAuth stays compatible',()=>{
 assert(scriptDriveConfigured(e)); assert(driveConfigured(e));
 assert(!scriptDriveConfigured({...e,FINNIE_DRIVE_URL:'https://evil.test/macros/s/TEST/exec'}));
 assert(!scriptDriveConfigured({...e,FINNIE_DRIVE_TOKEN:'bad'}));
 assert(!scriptDriveConfigured({...e,GOOGLE_FOLDER_ID:''}));
 assert(driveConfigured({GOOGLE_CLIENT_ID:'id',GOOGLE_CLIENT_SECRET:'secret',GOOGLE_REFRESH_TOKEN:'refresh',GOOGLE_FOLDER_ID:'folder'}));
});
test('secret sent only in POST to Apps Script, never forwarded to content redirect',async()=>{
 const calls=[];
 const r=await scriptDriveRequest(t,{op:'health'},async(url,init)=>{
  calls.push([url,init]);return calls.length===1?new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?test=1'}}):result(200,{folder:t.folder});
 });
 assert.equal(r.status,200);assert.equal((await r.json()).folder,t.folder);
 assert.equal(JSON.parse(calls[0][1].body).token,t.token);
 assert.equal(calls[1][1].method,'GET');assert(!calls[1][1].body);assert(!calls[1][1].headers);
 await assert.rejects(scriptDriveRequest(t,{op:'health'},async()=>new Response(null,{status:302,headers:{Location:'https://evil.test'}})),/REDIRECT/);
});
test('generate, metadata, media and deletion are restricted to known routes',async()=>{
 const calls=[];
 const transport=async(url,init)=>{let q=JSON.parse(init.body);calls.push(q);return q.op==='read'?result(200,'AAH/'):q.op==='delete'?result(204,null):result(200,{id});};
 const base='https://www.googleapis.com/drive/v3/files';
 assert.equal((await scriptDriveGoogle(t,base+'/generateIds?count=1&space=drive&type=files',{},transport)).status,200);
 assert.equal((await scriptDriveGoogle(t,base+'/'+id+'?fields=id,size,sha256Checksum,trashed,parents,appProperties',{},transport)).status,200);
 assert.deepEqual(new Uint8Array(await (await scriptDriveGoogle(t,base+'/'+id+'?alt=media',{},transport)).arrayBuffer()),new Uint8Array([0,1,255]));
 assert.equal((await scriptDriveGoogle(t,base+'/'+id,{method:'DELETE'},transport)).status,204);
 assert.deepEqual(calls.map(q=>q.op),['generate','meta','read','delete']);
 await assert.rejects(scriptDriveGoogle(t,'https://evil.test/drive/v3/files/'+id,{},transport),/PATH/);
 await assert.rejects(scriptDriveGoogle(t,base+'/'+id+'?fields=name',{},transport),/OPERATION/);
});
test('archive sends encrypted bytes unchanged, bounds folder and retains errors',async()=>{
 const bytes=Uint8Array.from({length:50001},(_,i)=>i%256);
 const meta={id,name:'CV-2026-12-21-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg.enc',parents:[t.folder],appProperties:{finnieId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'}};
 const r=await scriptDriveUpload(t,meta,bytes,async(url,init)=>{
  const q=JSON.parse(init.body);assert.equal(q.op,'upload');assert.equal(q.finnieId,meta.appProperties.finnieId);assert.deepEqual(Buffer.from(q.data,'base64'),Buffer.from(bytes));return result(409,null);
 });
 assert.equal(r.status,409);
 await assert.rejects(scriptDriveUpload(t,{...meta,parents:['another-folder']},bytes),/FOLDER/);
 assert.equal((await scriptDriveRequest(t,{op:'meta',id},async()=>result(404,null))).status,404);
});
