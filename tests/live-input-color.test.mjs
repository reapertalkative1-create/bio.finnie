import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Live colour uses every input event, clears on empty, and is independent of validity',()=>{
 const app=read('public/js/app.js'), css=read('public/css/style.css'), html=read('public/index.html');
 const source=app.slice(app.indexOf('  function refreshInputColour(el)'),app.indexOf('  function refreshInputColours()'));
 const fn=vm.runInNewContext(source+'\nrefreshInputColour');
 const flags=new Set(), pos=new Set();
 const toggle=set=>({toggle:(name,on)=>on?set.add(name):set.delete(name)});
 const el={value:'',disabled:false,classList:toggle(flags),closest:()=>({classList:toggle(pos)})};
 for(const [value,expected] of [['',false],['N',true],['Ng',true],['Nguyễn',true],['N',true],[' ',false],['',false]]){
   el.value=value;fn(el);assert.equal(flags.has('has-content'),expected);assert.equal(pos.has('has-content'),expected);
 }
 el.value='N';el.disabled=true;fn(el);assert.equal(flags.has('has-content'),false);
 assert.match(app,/addEventListener\("input", \(e\) => \{\s*if \(e.target.matches\(liveInputs\)\) refreshInputColour\(e.target\)/);
 assert.match(app,/function sync\(\) \{\s*refreshInputColours\(\)/);
 assert.match(css,/\.cv-input\.has-content/);assert.match(css,/\[aria-invalid="true"\].*outline: 2px solid #dc2626/);
 assert.match(html,/style\.css\?rev=description-150/);
});
