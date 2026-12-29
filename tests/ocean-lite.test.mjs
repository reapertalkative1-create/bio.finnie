import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createUnifiedWorker} from '../src/unified-router.mjs';

const raw = file => readFileSync(new URL('../'+file,import.meta.url));
const lite = raw('public/js/ocean-lite.js').toString();
const full = raw('public/js/ocean-life.js').toString();
const home = raw('public/home.html').toString();

test('The standalone renderer works without observers, Canvas, WebP or animation frames',()=>{
  const events={}, motion={matches:false, addListener(fn){events.motion=fn;}};
  const nodes=[...home.split('class="hero-sea sea-scene"')[1].split('</section>')[0]
    .matchAll(/<canvas class="ocean-pose" data-fish="([^"]+)".*?style="([^"]+)"/g)]
    .map(([,name,style])=>({style:{},getAttribute:key=>key==='data-fish'?name:style}));
  assert.equal(nodes.length,8);
  let next=null,now=1000;
  const hero={clientWidth:1366,clientHeight:570,querySelectorAll:()=>nodes,
    getBoundingClientRect:()=>({top:64,bottom:634})};
  const listen=(key,fn)=>events[key]=fn;
  const window={innerHeight:768,matchMedia:()=>motion,addEventListener:listen,
    setTimeout(fn){next=fn;return 1;},clearTimeout(){next=null;}};
  const document={documentElement:{setAttribute(){}},addEventListener:listen,
    querySelector:key=>key==='.hero-sea'?hero:null};
  const context={window,document,Date:{now:()=>now}};
  runInNewContext(full,context);
  runInNewContext(lite,context);
  const poses=nodes.map(()=>new Set()), positions=nodes.map(()=>new Set());
  for(let step=0;step<1200;step++){
    now+=40;
    next();
    nodes.forEach(({style},i)=>{
      assert.equal(style.display,'block');
      assert.doesNotMatch(style.transform,/NaN|Infinity/);
      poses[i].add(style.backgroundPosition);
      positions[i].add(style.transform);
    });
  }
  assert.ok(poses.every(set=>set.size>=16));
  assert.ok(positions.every(set=>set.size>1100));
  motion.matches=true;
  events.motion();
  assert.equal(next,null);
  motion.matches=false;
  events.motion();
  assert.ok(next);
  document.hidden=true;
  events.visibilitychange();
  assert.equal(next,null);
  document.hidden=false;
  hero.clientWidth=390;
  events.resize();
  assert.ok(next);
  assert.ok(nodes.every(node=>!node.style.transform.includes('NaN')));
});

test('All 13 species and their turn frames fit inside the compact PNG',()=>{
  const png=raw('public/assets/swim-lite.png');
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.ok(png.length<350*1024);
  const tiles=runInNewContext('('+lite.split('var tiles = ')[1].split(';')[0]+')');
  const models=runInNewContext('('+full.split('const animals = ')[1].split(';')[0]+')');
  assert.deepEqual(Object.keys(tiles).sort(),Object.keys(models).sort());
  let end=0;
  for(const [name,[width,height,top,frames]] of Object.entries(tiles)){
    assert.equal(top,end);
    assert.deepEqual([width,height],Array.from(models[name].mobile));
    assert.ok((width+2)*8<=png.readUInt32BE(16));
    end=top+(height+2)*frames*2/8;
  }
  assert.equal(end,png.readUInt32BE(20));
});

test('Home and CV share the compatibility layer, and only its named assets are routed',async()=>{
  const app=createUnifiedWorker({fetch:()=>new Response('other')});
  const env={ASSETS:{fetch:r=>new Response(new URL(r.url).pathname)}};
  for(const html of [home,raw('src/cv-frame.mjs').toString()]){
    assert.match(html,/defer src="\/js\/ocean-life\.js[^"]*"><\/script>\s*<script defer src="\/js\/ocean-lite\.js/);
  }
  for(const path of ['js/ocean-lite.js','assets/swim-lite.png','assets/finnie-lite.png',
    'assets/finnie-reef-lite.jpg','assets/finnie-seabed-lite.jpg','assets/swim-school-lite.png',
    'assets/finnie-logo-lite.png','assets/finnie-shield-lite.png']){
    assert.ok(raw('public/'+path).length);
    const res=await app.fetch(new Request('https://test.example/'+path+'?rev=1'),env);
    assert.equal(await res.text(),'/'+path);
  }
  assert.equal(await (await app.fetch(new Request('https://test.example/assets/swim-private.png'),env)).text(),'other');
});
