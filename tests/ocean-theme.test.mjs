import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const script = readFileSync(new URL('../public/js/ocean-theme.js',import.meta.url),'utf8');
function openPage(localStorage) {
  const events = {}, root = {dataset:{}};
  const listen = (name,handler) => events[name] = handler;
  const toggle = {hidden:true,addEventListener:listen,setAttribute(name,value){this[name]=value;}};
  const document = {documentElement:root,addEventListener:listen,getElementById:()=>toggle,querySelector:()=>({})};
  runInNewContext(script,{document,localStorage,window:{addEventListener:listen}});
  const beforeReady = root.dataset.ocean;
  events.DOMContentLoaded();
  assert.equal(toggle.hidden,false);
  return {events,toggle,beforeReady,root};
}
test('Ocean switch restores the saved light before rendering, including after tab changes', () => {
  const store = new Map();
  const storage = {getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
  const first = openPage(storage);
  assert.equal(first.beforeReady,'day');
  first.events.click();
  assert.equal(first.toggle['aria-checked'],'true');
  const second = openPage(storage);
  assert.equal(second.beforeReady,'night');
  second.events.click();
  first.events.storage({key:'finnie.ocean.theme'});
  assert.equal(first.root.dataset.ocean,'day');
  assert.equal(first.toggle['aria-checked'],'false');
});
test('Disabling local storage does not disable the ocean switch', () => {
  const deny = () => { throw Error('Storage disabled'); };
  const page = openPage({getItem:deny,setItem:deny});
  page.events.click();
  assert.equal(page.root.dataset.ocean,'night');
  page.events.click();
  assert.equal(page.root.dataset.ocean,'day');
});
