import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTelegramChat} from '../scripts/telegram-chat.mjs';
import {createBridgeHandler} from '../scripts/bridge-server.mjs';
import {attachBridge} from '../src/bridge.mjs';
import http from 'node:http';
test('existing dialogs only, bounded message history, plain text, no credentials',async()=>{
 const sent=[], entity={accessHash:'must-not-leak'}, user={id:123,title:'HR',isUser:true,entity,inputEntity:entity,unreadCount:2,message:{id:4,message:'hello',date:123,out:false}};
 const channel={id:'-100456',title:'News',isChannel:true,entity};
 const chat=createTelegramChat({getDialogs:async opts=>{assert.equal(opts.limit,50);return [user,channel];},getMessages:async(e,opts)=>{assert.equal(e,entity);assert.equal(opts.limit,40);return [{id:4,message:'latest',date:123},{id:3,message:'older',date:122}];},sendMessage:async(e,opts)=>{sent.push(opts);return {id:5,message:opts.message,date:124,out:true};}});
 const list=await chat.dialogs();assert.equal(list.dialogs[0].id,'123');assert.equal(list.dialogs[1].canReply,false);assert.ok(!JSON.stringify(list).includes('must-not-leak'));
 assert.deepEqual((await chat.messages('123')).messages.map(x=>x.id),['3','4']);
 await assert.rejects(chat.reply('-100456','hello'),e=>e.status===403);await assert.rejects(chat.reply('999','hello'),e=>e.status===404);await assert.rejects(chat.reply('123',' '),e=>e.status===400);
 assert.equal((await chat.reply('123',' hello ')).message.text,'hello');assert.deepEqual(sent,[{message:'hello',parseMode:null,linkPreview:false}]);
});
test('connector chat routes require bearer, pass only selected peer and text',async()=>{
 const token='a'.repeat(64),seen=[],tg={chatDialogs:async()=>({dialogs:[]}),chatMessages:async id=>({id}),chatReply:async(id,text)=>{seen.push([id,text]);return {message:{id:'1'}};}};
 const srv=http.createServer(createBridgeHandler({token,tg}));await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));try{const url='http://127.0.0.1:'+srv.address().port;assert.equal((await fetch(url+'/internal/telegram/chat/dialogs',{method:'POST',body:'{}'})).status,403);const e=attachBridge({BRIDGE_URL:'https://example.test',BRIDGE_TOKEN:token},(u,o)=>fetch(url+u.pathname,o));assert.deepEqual(await e.TELEGRAM.chatDialogs(),{dialogs:[]});assert.deepEqual(await e.TELEGRAM.chatMessages('123'),{id:'123'});await e.TELEGRAM.chatReply('123','demo');assert.deepEqual(seen,[['123','demo']]);}finally{srv.close();}
});
