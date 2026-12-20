import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/js/app.js',import.meta.url),'utf8');
test('removed manual address inputs; remaining address controls are preserved',()=>{
  assert.doesNotMatch(html,/\b(?:id|name|for)="street"|Số nhà, đường, ấp\/khu phố/);
  assert.doesNotMatch(js,/\b(?:val\("street"\)|"street")/);
  assert.doesNotMatch(html,/addressOverride|Địa chỉ hiện hành/);
  assert.doesNotMatch(js,/addressOverride/);
  for(const name of ['city','district','ward'])assert.ok(html.includes(`data-select="${name}"`));
  assert.match(js,/const parts = \[selects\.ward\.value, selects\.district\.value, selects\.city\.value\]/);
  assert.match(js,/address: parts\.join\(", "\)/);
});
