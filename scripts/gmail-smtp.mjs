// Gmail-only SMTP transport, implicit TLS. No npm packages, no credential logging.
import tls from 'node:tls';
import {createInterface} from 'node:readline';
export async function sendGmail({email,appPassword},code,purpose){
 if(!/^[a-z0-9][a-z0-9._+\-]{0,100}@gmail\.com$/i.test(email)||! /^[a-z0-9]{16}$/i.test(appPassword)||! /^\d{8}$/.test(code))throw Error('EMAIL_CONFIG_INVALID');
 const socket=tls.connect({host:'smtp.gmail.com',port:465,servername:'smtp.gmail.com',rejectUnauthorized:true,minVersion:'TLSv1.2'});
 const lines=createInterface({input:socket,crlfDelay:Infinity});
 const it=lines[Symbol.asyncIterator]();
 let failure;const fail=new Promise((_,reject)=>{failure=reject;});fail.catch(()=>{});
 socket.on('error',()=>failure(Error('EMAIL_NETWORK')));socket.on('close',()=>failure(Error('EMAIL_NETWORK')));
 const timer=setTimeout(()=>{failure(Error('EMAIL_TIMEOUT'));socket.destroy();},25000);
 const read=async expected=>{let n=0;while(n++<100){const {value,done}=await Promise.race([it.next(),fail]);if(done)throw Error('EMAIL_NETWORK');const m=/^(\d{3})([- ])/.exec(value);if(!m)throw Error('EMAIL_PROTOCOL');if(m[2]==='-')continue;const status=Number(m[1]);if(!expected.includes(status)){if(status===534||status===535)throw Error('EMAIL_AUTH');if(status===421||status===450||status===451||status===452||status===454)throw Error('EMAIL_TEMPORARY');throw Error('EMAIL_SMTP_'+status);}return;}throw Error('EMAIL_PROTOCOL');};
 const cmd=async(line,expected)=>{socket.write(line+'\r\n');await read(expected);};
 try{await read([220]);await cmd('EHLO localhost',[250]);await cmd('AUTH PLAIN '+Buffer.from('\0'+email+'\0'+appPassword).toString('base64'),[235]);await cmd('MAIL FROM:<'+email+'>',[250]);await cmd('RCPT TO:<'+email+'>',[250,251]);await cmd('DATA',[354]);const subject=purpose==='setup'?'FINNIE HR - Xac minh email':'FINNIE HR - Khoi phuc mat khau';const text=`FINNIE HR\n\nMa ${purpose==='setup'?'xac minh email':'khoi phuc mat khau'}: ${code}\nMa het han sau 10 phut, chi su dung mot lan.\nKhong chia se ma. Neu ban khong yeu cau, hay bo qua email nay.\n`;
 await cmd(['From: FINNIE HR <'+email+'>','To: '+email,'Subject: '+subject,'Date: '+new Date().toUTCString(),'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',Buffer.from(text).toString('base64').match(/.{1,76}/g).join('\r\n'),'.'].join('\r\n'),[250]);socket.end('QUIT\r\n');
 }finally{clearTimeout(timer);lines.close();socket.destroy();}
}
