import {test} from 'node:test';import assert from 'node:assert/strict';import {attachGmail,sendGmailApi} from '../src/gmail-api.mjs';
const env={GMAIL_API_ENABLED:'1',GMAIL_CLIENT_ID:'client',GMAIL_CLIENT_SECRET:'secret',GMAIL_REFRESH_TOKEN:'refresh',GMAIL_SENDER:'sender@gmail.com'};
test('Gmail API HTTPS: dedicated token, RFC MIME, recipient and OTP; no SMTP',async()=>{const calls=[];const fetcher=async(url,o)=>{calls.push({url,o});if(calls.length===1){assert.equal(o.body.get('refresh_token'),'refresh');return Response.json({access_token:'access'});}assert.equal(o.headers.Authorization,'Bearer access');const raw=JSON.parse(o.body).raw;assert.match(raw,/^[A-Za-z0-9_-]+$/);const mime=Buffer.from(raw,'base64url').toString();assert.match(mime,/To: owner@gmail.com\r\n/);assert.match(mime,/From: FINNIE HR <sender@gmail.com>/);assert.match(Buffer.from(mime.split('\r\n\r\n')[1],'base64').toString(),/01234567/);assert.ok(!mime.includes('secret'));return Response.json({id:'msg'});};const e=attachGmail({...env,EMAIL_SEND:()=>{throw Error('SMTP should not run');}},fetcher);await e.EMAIL_SEND({email:'owner@gmail.com'},'01234567','setup');assert.equal(calls.length,2);assert.equal(calls[1].url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');});
test('Gmail API fails closed, rejects header injection and preserves old SMTP mode',async()=>{const smtp=()=>{};assert.equal(attachGmail({EMAIL_SEND:smtp}).EMAIL_SEND,smtp);assert.equal(attachGmail({GMAIL_API_ENABLED:'1',EMAIL_SEND:smtp}).EMAIL_SEND,undefined);let n=0;const fail=async()=>{n++;return new Response('private response',{status:400});};await assert.rejects(sendGmailApi(env,{email:'owner@gmail.com\r\nBcc:other@gmail.com'},'01234567','setup',fail),/EMAIL_API_CONFIG/);assert.equal(n,0);await assert.rejects(sendGmailApi(env,{email:'owner@gmail.com'},'01234567','reset',fail),/^Error: EMAIL_API_AUTH$/);assert.equal(n,1);await assert.rejects(sendGmailApi(env,{email:'owner@gmail.com'},'01234567','reset',async()=>{throw Error('sensitive');}),/^Error: EMAIL_API_NETWORK$/);});

import {sendAppsScript,scriptMailConfigured} from '../src/gmail-api.mjs';
const scriptEnv={FINNIE_MAIL_PROVIDER:'apps-script',FINNIE_MAIL_URL:'https://script.google.com/macros/s/test_id/exec',FINNIE_MAIL_TOKEN:'a'.repeat(64),GMAIL_SENDER:'owner@gmail.com'};
test('Apps Script sends OTP to pinned mailbox; redirect GET does not forward token or OTP',async()=>{
 const calls=[];const transport=async(url,init)=>{calls.push({url,init});return calls.length===1?new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?user_content_key=test'}}):Response.json({ok:true});};
 assert.equal(scriptMailConfigured(scriptEnv),true);
 const e=attachGmail(scriptEnv,transport);assert.equal(e.EMAIL_MODE,'gmail-api');await e.EMAIL_SEND({email:'owner@gmail.com'},'01234567','reset');
 assert.deepEqual(JSON.parse(calls[0].init.body),{token:'a'.repeat(64),code:'01234567'});assert.equal(calls[0].init.redirect,'manual');assert.equal(calls[1].init.method,'GET');assert.equal(calls[1].init.body,undefined);assert.equal(calls[1].init.headers,undefined);
});
test('Apps Script fails closed for missing secret, mismatched email, invalid response, or untrusted redirects',async()=>{
 assert.equal(attachGmail({...scriptEnv,FINNIE_MAIL_TOKEN:'',EMAIL_SEND:()=>{}}).EMAIL_SEND,undefined);
 let n=0;const no=async()=>{n++;throw Error('unexpected');};
 await assert.rejects(sendAppsScript(scriptEnv,{email:'other@gmail.com'},'01234567','reset',no),/EMAIL_SCRIPT_CONFIG/);assert.equal(n,0);
 await assert.rejects(sendAppsScript(scriptEnv,{email:'owner@gmail.com'},'01234567','reset',async()=>Response.json({ok:false,error:'Unauthorized'})),/EMAIL_SCRIPT_AUTH/);
 await assert.rejects(sendAppsScript(scriptEnv,{email:'owner@gmail.com'},'01234567','reset',async()=>new Response(null,{status:307,headers:{Location:'https://script.googleusercontent.com/macros/echo'}})),/EMAIL_SCRIPT_SEND/);
 await assert.rejects(sendAppsScript(scriptEnv,{email:'owner@gmail.com'},'01234567','reset',async()=>{n++;return new Response(null,{status:302,headers:{Location:'https://example.com/'}});}),/EMAIL_SCRIPT_RESPONSE/);assert.equal(n,1);
});
