import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
test('All application pages load shared dialogs before handlers; no native JS popup calls',()=>{
  for(const page of ['index.html','admin.html','login.html']){
    const html=read(page);
    assert.match(html,/href="css\/dialog\.css(?:\?[^"]+)?"/);
    assert.ok(html.indexOf('src="js/dialog.js')>=0);
    assert.ok(html.indexOf('src="js/dialog.js')<html.indexOf('src="js/api.js'));
    assert.doesNotMatch(html,/(?<![\w.])(?:alert|confirm|prompt)\s*\(/);
  }
  for(const name of readdirSync(new URL('../public/js/',import.meta.url)).filter(n=>n.endsWith('.js'))){
    const code=read('js/'+name);
    assert.doesNotMatch(code,/(?<![\w.])(?:alert|confirm|prompt)\s*\(|\b(?:window|globalThis|self)\s*\.\s*(?:alert|confirm|prompt)\s*\(/,name);
  }
});

test('Recovery UI requires only Gmail then OTP and new password; security button is text-only and Telegram remains available in records',()=>{
 const login=read('login.html'),form=login.match(/<form id="recoverForm"[\s\S]*?<\/form>/)[0];
 assert.doesNotMatch(form,/recoverUser|recoverBackup|recoverEmail|recoverCode|Mã dự phòng|Mật khẩu hiện tại/);
 for(const id of ['recoverMailAddress','recoverSendMail','recoverMailCode','recoverPassword','recoverConfirm'])assert.ok(form.includes('id="'+id+'"'));
 const admin=read('admin.html'),nav=admin.match(/<nav class="admin-nav">[\s\S]*?<\/nav>/)[0];
 assert.match(nav,/<button class="v5-nav" id="securityNav" type="button">Bảo mật<\/button>/);assert.doesNotMatch(nav,/Telegram|tgNav|<svg|<img/);assert.match(admin,/id="tgAdmin"/);assert.match(admin,/id="tgSendOpen"/);assert.match(admin,/id="securityDialog"/);assert.doesNotMatch(read('js/admin-telegram.js'),/tgNav/);
});
