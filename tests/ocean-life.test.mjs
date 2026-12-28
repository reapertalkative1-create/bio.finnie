import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../public/js/ocean-life.js', import.meta.url), 'utf8');

// Exercise the real animation loop with a deterministic clock and canvas spy.
async function sceneAt(width, reduced = false) {
  const frames = new Set(), nodes = new Set(), sheets = new Map();
  const events = {};
  let now = 0, seed = 3691;
  const math = Object.create(Math);
  math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const motion = {matches: reduced, addEventListener: (_, fn) => events.change = fn};
  const scene = {
    clientWidth:width, clientHeight:560, classList:{add(){}, remove(){}},
    getBoundingClientRect: () => ({top:0, bottom:560, left:0}),
    append: node => nodes.add(node)
  };
  const layers = {'.hero-sea':{...scene}, '.sea-water':{...scene}, '.deep-sea':{...scene}};
  const document = {
    querySelector: q => layers[q] ?? null,
    addEventListener(type, fn) { events[type] = fn; },
    createElement() {
      const node = {style:{}, poses:new Set(), samples:[], remove:() => nodes.delete(node)};
      node.getContext = () => ({
        clearRect(){ node.samples=[]; },
        drawImage(sheet, x, y, w, h) {
          assert.equal(sheet.width % w, 0);
          assert.equal(sheet.height % h, 0);
          assert.ok(x >= 0 && x + w <= sheet.width && y >= 0 && y + h <= sheet.height);
          const pose=x/w+(sheet.width/w)*y/h;
          node.poses.add(pose);
          node.samples.push([pose,this.globalAlpha]);
        }
      });
      return node;
    }
  };
  runInNewContext(source, {
    Math:math, document, window:{addEventListener(){}}, innerHeight:810,
    matchMedia: () => motion, performance:{now:() => now},
    requestAnimationFrame(fn){ frames.add(fn); return fn; },
    cancelAnimationFrame(fn){ frames.delete(fn); },
    ResizeObserver:class {observe(){} disconnect(){}},
    IntersectionObserver:class {
      constructor(fn) { this.emit = fn; events.leaveBed = () => fn([{target:layers['.deep-sea'], isIntersecting:false}]); }
      observe(target) { this.emit([{target, isIntersecting:true}]); }
    },
    async fetch(url) {
      assert.ok(!sheets.has(url), 'shared sheets load once');
      const file = readFileSync(new URL('../public'+url.split('?')[0], import.meta.url));
      assert.equal(file.toString('ascii',8,16),'WEBPVP8X');
      const size = {width:file.readUIntLE(24,3)+1,height:file.readUIntLE(27,3)+1};
      assert.ok(size.width<=4096 && size.height<=4096);
      sheets.set(url, size);
      return {ok:true, blob:()=>size};
    },
    createImageBitmap: async size => size
  });
  function tick(elapsed = 1000/30) {
    now += elapsed;
    for (const fn of [...frames]) { frames.delete(fn); fn(now); }
  }
  tick();
  await new Promise(resolve => setImmediate(resolve));
  return {events, motion, document, frames, sheets, nodes, tick};
}

test('All 13 marine species have valid poses, can bank and keep their relative scale', async () => {
  const {sheets, nodes, tick, events} = await sceneAt(1366);
  assert.equal(sheets.size,13);
  assert.equal(nodes.size,20);
  for (let i=0;i<1350;i++) tick();
  const widths = {};
  for (const node of nodes) {
    assert.doesNotMatch(node.style.transform,/NaN|Infinity/);
    assert.ok(node.poses.size >= 32, node.className);
    assert.ok([...node.poses].some(n => n>=32), node.className);
    widths[node.className.split('-')[1]] = parseFloat(node.style.width);
  }
  for (const [big,small] of [['whale','manta'],['manta','dolphin'],['dolphin','shark'],
    ['shark','tuna'],['tuna','regal'],['regal','clownfish'],['clownfish','gramma']]) {
    assert.ok(widths[big]>widths[small], big);
  }
  events.leaveBed();
  tick();
  assert.equal([...nodes].filter(n=>n.style.opacity === '0').length, 6);
});

test('Reduced motion prevents downloads and hidden tabs stop the swimming loop', async () => {
  const {events,motion,document,frames,sheets,nodes,tick} = await sceneAt(390,true);
  assert.equal(sheets.size,0);
  motion.matches=false;
  events.change();
  await new Promise(resolve => setImmediate(resolve));
  tick();
  assert.equal(nodes.size,20);
  document.hidden=true;
  events.visibilitychange();
  assert.equal(frames.size,0);
  document.hidden=false;
  events.visibilitychange();
  assert.equal(frames.size,1);
  motion.matches=true;
  events.change();
  assert.equal(nodes.size,0);
  assert.equal(frames.size,0);
});

test('Whale and manta sample every refresh and leave each turn before banking again', async () => {
  const {nodes,tick} = await sceneAt(1440);
  const focus = [...nodes].filter(n=>/swimmer-(whale|manta)$/.test(n.className));
  assert.equal(focus.length,3);
  const state = focus.map(()=>({straight:0,turns:0}));
  for (let i=0; i<1800; i++) {
    tick(i<600 ? 1000/120 : 1000/60);
    for (const [j,node] of focus.entries()) {
      const s=state[j], threshold=node.className.endsWith('whale') ? 192 : 160;
      const [[pose,alpha],[second,weight]=[0,0]]=node.samples;
      assert.ok(Math.abs(alpha+weight-1)<1e-6);
      assert.notEqual(pose+':'+alpha,s.last, node.className+' repeated a pose');
      s.last=pose+':'+alpha;
      if (weight) assert.equal(second,pose===threshold-1?0:pose+1);
      if (pose<threshold) s.straight++;
      else {
        if (!s.banking) {
          if (s.turns) assert.ok(s.straight>15, node.className+' immediately turned again');
          s.turns++;
        }
        s.straight=0;
      }
      s.banking=pose>=threshold;
    }
  }
  for (const s of state) assert.ok(s.turns>0);
});
