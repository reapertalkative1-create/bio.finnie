import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../public/js/app.js',import.meta.url),'utf8');
test('Uppercase Vietnamese input preserves accents and caret',()=>{
 const source=app.slice(app.indexOf('  const uppercaseVN'),app.indexOf('  const touchLayout'));
 const fn=vm.runInNewContext(source+'\nuppercaseInput');
 for(const [value,expected,start,expectedStart] of [['nguyễn thị ánh','NGUYỄN THỊ ÁNH',3,3],['đặng','ĐẶNG',2,2],['aßb','ASSB',2,3],['','',0,0]]){
  const el={value,selectionStart:start,selectionEnd:start,selectionDirection:'none',setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}};
  fn(el);assert.equal(el.value,expected);assert.equal(el.selectionStart,expectedStart);
 }
 assert.match(app,/fullname: uppercaseVN\(val\("fullname"\)\)/);
 assert.match(app,/get: \(\) => uppercaseVN\(input.value.trim\(\)\)/);
 assert.match(app,/if \(!e.isComposing\) uppercaseInput/);
 assert.match(app,/k === "fullname" \? uppercaseVN\(clean\(raw.fields\[k\]\)\)/);
});
