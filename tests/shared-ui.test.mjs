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

test('One original FINNIE header for all themes, Christmas changes colors only', () => {
  const html = read('public/index.html');
  const css = read('public/css/christmas-motion.css');
  const js = read('public/js/christmas-motion.js');
  const worker = read('src/worker.mjs');
  const headers = html.match(/<header class="pu-header[\s\S]*?<\/header>/g);
  assert.equal(headers.length, 1);
  assert.match(headers[0], /assets\/finn-mascot\.svg/);
  assert.match(headers[0], /FINNIE HR<\/span>/);
  assert.match(headers[0], /CREATE-CV<\/span>/);
  for (const id of ['christmasMotionToggle','adminLink','logoutBtn']) assert.ok(headers[0].includes('id="' + id + '"'));
  assert.doesNotMatch(html, /nh103-|NH103_|noel-header\/integrate/);
  assert.doesNotMatch(worker, /renderHeaderPage/);
  assert.match(css, /\.cv-editor\.christmas-editor \.pu-header\s*\{/);
  assert.match(js, /toggle\.hidden=!\(allow\|\|allowTet\)/);
  assert.doesNotMatch(js, /nh103-animated/);
});
