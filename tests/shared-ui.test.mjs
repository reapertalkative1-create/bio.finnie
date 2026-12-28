import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('Both editors load the shared picker exactly once before use', () => {
  for (const [page, consumer] of [['index.html', 'app.js'], ['admin.html', 'admin-edit.js']]) {
    const html = read('public/' + page);
    assert.equal((html.match(/js\/multiselect\.js/g) || []).length, 1);
    assert.ok(html.indexOf('js/multiselect.js') < html.indexOf('js/' + consumer));
    assert.match(read('public/js/' + consumer), /FinnieMultiselect\.create/);
  }
});

test('Shared picker preserves selection, removes duplicates and rejects unknown options', () => {
  const install = (window, document) => vm.runInNewContext(read('public/js/multiselect.js'), {window, document});
  class Element {
    constructor() {
      this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
      const classes = new Set();
      this.classList = { add: c => classes.add(c), contains: c => classes.has(c),
        toggle: (c, on) => on ? classes.add(c) : classes.delete(c) };
    }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.append(child); return child; }
    replaceChildren(...children) { this.children = children; }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(k, fn) { this.listeners[k] = fn; }
    focus() {}
  }
  const window = {}, document = {createElement: () => new Element()};
  install(window, document);
  const host = new Element(), changes = [];
  let opened = 0;
  const picker = window.FinnieMultiselect.create(host, ['A', 'B'], v => changes.push(Array.from(v)), {
    toggleId: 'picker', panelId: 'options', chevron: '', onOpen: () => opened++
  });
  picker.value = ['B', 'B', 'invalid'];
  assert.deepEqual(Array.from(picker.value), ['B']);
  assert.deepEqual(changes.at(-1), ['B']);
  assert.equal(host.children[0].children[1].id, 'picker');
  host.children[0].listeners.click();
  assert.equal(opened, 1);
  assert.ok(host.classList.contains('open'));
  picker.close();
  assert.equal(host.classList.contains('open'), false);
  host.children[1].children[0].listeners.click();
  assert.deepEqual(Array.from(picker.value), ['B', 'A']);
});

test('FINNIE header keeps logout and motion controls in CV themes', () => {
  const html = read('public/index.html');
  const css = read('public/css/christmas-motion.css');
  const js = read('public/js/christmas-motion.js');
  const worker = read('src/worker.mjs');
  const headers = html.match(/<header class="pu-header[\s\S]*?<\/header>/g);
  assert.equal(headers.length, 1);
  assert.match(headers[0], /assets\/finnie-logo\.webp/);
  assert.match(headers[0], /FINNIE <b>HR<\/b>/);
  assert.match(headers[0], /aria-current="page">.*Tạo CV<\/a>/);
  for (const id of ['christmasMotionToggle','logoutBtn']) assert.ok(headers[0].includes('id="' + id + '"'));
  assert.doesNotMatch(html, /nh103-|NH103_|noel-header\/integrate/);
  assert.doesNotMatch(worker, /renderHeaderPage/);
  assert.match(css, /\.cv-editor\.christmas-editor \.pu-header\s*\{/);
  assert.match(js, /toggle\.hidden=!\(allow\|\|allowTet\)/);
  assert.doesNotMatch(js, /nh103-animated/);
});

test('All public FINNIE pages use the same logo, navigation and correct active route', () => {
  for (const [page, current] of [['home','/'], ['typing/index','/typing/'], ...['index','cv-default','cv-christmas','cv-tet'].map(name=>[name,'/cv'])]) {
    const html = read('public/'+page+'.html');
    const headers = html.match(/<header class="[^"]*fn-header">[\s\S]*?<\/header>/g);
    assert.equal(headers?.length,1,page);
    const bar=headers[0];
    assert.doesNotMatch(bar,/href="\/admin|id="adminLink"|>Admin<\/a>/,page);
    assert.match(bar,/class="fn-brand" href="\/".*<img src="\/assets\/finnie-logo.webp"/);
    assert.match(html,/rel="icon" type="image\/webp" href="\/assets\/finnie-logo.webp"/);
    assert.match(html,/href="\/css\/finnie-nav.css"/);
    assert.match(html,/src="\/js\/finnie-nav.js"/);
    const oceanPage=current!=='/cv';
    const links=['/#jobs','/typing/','/cv'];
    if(oceanPage)links.push('#phuc-loi',page==='home'?'#chinh-sach':'/#chinh-sach');
    else links.unshift('/');
    assert.deepEqual([...bar.matchAll(/class="fn-link [^"]+" href="([^"]+)"/g)].map(m=>m[1]),links);
    assert.equal((bar.match(/aria-current="page"/g)||[]).length,1);
    assert.ok(bar.includes('href="'+current+'" aria-current="page"'));
    if(oceanPage) {
      assert.doesNotMatch(bar,/class="fn-link fn-home"/);
      assert.match(bar,/id="ocean-toggle" type="button" role="switch"/);
      for(const resource of ['js/ocean-theme.js','css/ocean-theme.css','js/benefits.js','css/benefits.css']){
        assert.equal(html.split('/'+resource).length,2,resource);
      }
      if(page==='home')assert.match(html,/class="shortcut benefit-card".*Chế độ phúc lợi/);
    } else assert.match(bar,/fn-home.*Trang chủ<\/a>/);
    assert.equal((bar.match(/id="fn-more"/g)||[]).length,1);
    if (current==='/cv') for (const id of ['christmasMotionToggle','logoutBtn']) assert.ok(bar.includes('id="'+id+'"'));
    if (current==='/typing/') {
      assert.doesNotMatch(bar,/id="motionToggle"/);
      assert.match(html,/<section class="settings"[^>]*>[^]*?id="refresh"[^]*?id="motionToggle"/);
    }
  }
});

test('Home and typing headers match except for the current page and the policy destination', () => {
  function header(file){
    return read('public/'+file).match(/<header class="fn-header">[\s\S]*?<\/header>/)[0]
      .replace(' aria-current="page"','')
      .replace('href="/#chinh-sach"','href="#chinh-sach"');
  }
  assert.equal(header('typing/index.html'),header('home.html'));
});

test('Home groups the four FINNIE support topics and retains the HR contact links', () => {
  const html = read('public/home.html');
  const block = html.match(/<section [^>]*id="chinh-sach"[\s\S]*?<\/section>/)?.[0];
  assert.ok(block);
  assert.deepEqual([...block.matchAll(/<details name="support" id="([^"]+)"/g)].map(m => m[1]),
    ['ung-vien', 'nhan-vien', 'huong-dan', 'contact']);
  assert.match(block, /href="\/go\/telegram\/hr"/);
  assert.match(block, /href="\/go\/telegram\/channel"/);
  assert.match(block, /href="\/cv"/);
  assert.doesNotMatch(block, /8k/i);
  for (const file of ['assets/finnie-shield.webp', 'css/support.css', 'js/support.js']) {
    assert.ok(html.includes('/' + file));
    assert.ok(readFileSync(new URL('../public/' + file, import.meta.url)).length);
  }
});

test('Homepage footer keeps recruitment, support and contact shortcuts connected', () => {
  const html = read('public/home.html');
  const block = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  assert.ok(block);
  const links = [...block.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links, ['/', '#jobs', '/cv', '/typing/', '#huong-dan', '#phuc-loi',
    '#chinh-sach', '/go/telegram/hr', '/go/telegram/channel', '#home']);
  for (const route of links.filter(link => link.startsWith('#') && link !== '#phuc-loi')) {
    assert.ok(html.includes('id="' + route.slice(1) + '"'), route);
  }
  assert.equal((block.match(/aria-haspopup="dialog"/g) || []).length, 2);
  assert.match(block, /id="foot-openings" hidden/);
  assert.match(block, /id="foot-copy"/);
  assert.match(block, /id="foot-manual" hidden/);
});

test('Full homepage articles have working local contents links and keep all four outlines', () => {
  const html = read('public/home.html');
  const articles = [...html.matchAll(/<article class="guide-copy" data-topic="([^"]+)"[\s\S]*?<\/article>/g)];
  const outlines = {'ung-vien':[6,8], 'nhan-vien':[5,3], 'huong-dan':[8,0], contact:[6,0]};
  assert.equal(articles.length,4);
  for (const [article,id] of articles) {
    const headings = [...article.matchAll(/<h([45]) id="([^"]+)"/g)];
    assert.deepEqual(['4','5'].map(level=>headings.filter(h=>h[1]===level).length), outlines[id]);
    const keys = headings.map(h=>h[2]);
    assert.equal(new Set(keys).size,keys.length);
    assert.deepEqual([...article.matchAll(/class="to-h[45]"><a href="#([^"]+)"/g)].map(x=>x[1]),keys);
    assert.ok(keys.every(key=>key.startsWith(id+'-')));
    assert.doesNotMatch(article,/8k|tuyendung8|s\.w\.org|niga|bavet|mộc bài/i);
    if (id === 'huong-dan') {
      const steps = [...article.matchAll(/<h4 [^>]*>Bước (\d+) – [^<]+<\/h4>\s*<p>(.*?)<\/p>/g)];
      const expected = [/gửi CV cho HR/, /treo hồ sơ/, /thông báo bảo mật/, /Telegram.*xóa CV/,
        /cam kết theo mã báo danh/, /kinh nghiệm.*BPPV.*vòng 2/, /trả kết quả theo mã báo danh/, /ngày nhận việc.*Telegram OA/];
      assert.deepEqual(steps.map(s=>Number(s[1])),[1,2,3,4,5,6,7,8]);
      steps.forEach((step,i)=>assert.match(step[2],expected[i]));
      assert.match(article,/href="\/cv"/);
      assert.match(article,/href="\/go\/telegram\/hr"/);
    } else {
      assert.ok(article.replace(/<[^>]+>/g,'').length > 3000);
    }
  }
  assert.ok(readFileSync(new URL('../public/assets/finnie-guide.webp',import.meta.url)).length);
});

test('Homepage uses SVG shortcut icons and an instant, dark search without a submit button', () => {
  const html = read('public/home.html');
  const controls = read('public/css/home-controls.css');
  const form = html.match(/<form class="filters"[\s\S]*?<\/form>/)[0];
  assert.doesNotMatch(form,/Tìm việc|type="submit"/);
  assert.match(form,/id="query"[^>]*autocomplete="off"/);
  assert.match(form,/id="clear-query" type="button" aria-label="Xóa từ khóa"/);
  assert.match(controls,/:autofill/);
  assert.equal((html.match(/<span class="shortcut-ico" aria-hidden="true"><svg/g)||[]).length,4);
  assert.match(html,/class="shield-light"/);
  assert.doesNotMatch(html,/[▤⌨⌕×✈]/);
});

test('Admin toolbars have no manual refresh button or listener', () => {
  for (const name of ['admin', 'admin-jobs']) {
    assert.doesNotMatch(read('public/'+name+'.html'), /id="refresh"/);
    assert.doesNotMatch(read('public/js/'+name+'.js'), /['"]#?refresh['"]/);
  }
});

test('Public navigation transitions respect motion preferences and reuse the optimized typing logo',()=>{
  const css=read('public/css/finnie-nav.css');
  assert.match(css,/@media\s*\(prefers-reduced-motion:no-preference\)\s*\{\s*@view-transition\s*\{\s*navigation:auto/);
  for (const path of ['public/home.html','public/typing/index.html','src/cv-frame.mjs']) {
    assert.match(read(path),/href="\/css\/finnie-nav.css"/);
  }
  const page=read('public/typing/index.html');
  const motion=read('public/typing/motion.css');
  assert.doesNotMatch(page+motion,/finnie-hr-2k\.svg|brand-new\.svg/);
  assert.match(page,/src="assets\/finnie-hr-1280.webp"/);
  assert.match(motion,/mask-image:url\('assets\/finnie-hr-1280.webp'\)/);
  for (const file of ['finnie-hr-1280.webp','ocean-1920.webp']) {
    const image=readFileSync(new URL('../public/typing/assets/'+file,import.meta.url));
    assert.equal(image.toString('ascii',8,12),'WEBP');
    assert.ok(image.length < 256 * 1024);
  }
});
