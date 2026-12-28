// Decorative swimmers. Each WebP is an 8 x 8 sheet rendered from a bending
// 3D spine: 40 frames per tail cycle and 24 frames for a banked U-turn.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const animals = {
    shark:   { size: 183, pace: 44, beat: .66, turn: .84 },
    whale:   { size: 246, pace: 28, beat: .40, turn: 1.18 },
    dolphin:    { size: 153, pace: 58, beat: .85, turn: .69 },
    clownfish:  { size:  72, pace: 31, beat: 1.45, turn: .50 },
    bluetang:   { size:  92, pace: 49, beat: 1.10, turn: .58 },
    yellowtang: { size:  82, pace: 37, beat: 1.27, turn: .54 },
    butterfly:  { size:  76, pace: 32, beat: 1.12, turn: .57 },
    idol:       { size:  95, pace: 34, beat: 1.06, turn: .64 },
    regal:      { size:  82, pace: 39, beat: 1.14, turn: .61 },
    anthias:    { size:  63, pace: 52, beat: 1.64, turn: .42 },
    gramma:     { size:  68, pace: 41, beat: 1.37, turn: .49 },
    manta:      { size: 158, pace: 32, beat: .49, turn: 1.11 },
    tuna:       { size: 125, pace: 70, beat: 1.33, turn: .65 }
  };
  // Species, start X, swim lane, heading, optional narrow-screen lane and X.
  const scenes = [
    { layer: '.cv-sea', paths: [
      ['shark', .079, .22, 1], ['dolphin', .91, .29, -1], ['manta', .95, .59, -1],
      ['clownfish', .069, .75, 1], ['bluetang', .954, .84, -1],
      ['butterfly', .13, .39, -1], ['anthias', .034, .49, 1], ['yellowtang', .90, .11, -1]
    ] },
    { layer: '.hero-sea', paths: [
      ['shark', .22, .10, 1, .09], ['whale', .46, .46, -1, .79],
      ['dolphin', .34, .78, 1, 1.02, .68], ['manta', .52, .18, -1, .13, .82],
      ['clownfish', .405, .61, -1, .61, .08], ['bluetang', .51, .74, -1, .68, .87],
      ['butterfly', .17, .845, 1, .91, .83], ['anthias', .38, .26, 1, .20, .07]
    ] },
    { layer: '.sea-water', paths: [
      ['whale', .59, .42, 1, .33, .52], ['dolphin', .83, .74, -1, .91, .85],
      ['regal', .39, .68, 1, .68, .65], ['gramma', .69, .86, -1, .23, .73],
      ['yellowtang', .91, .32, 1, .49, .81], ['tuna', .75, .18, -1, .21, .23]
    ] },
    { layer: '.deep-sea', paths: [
      ['shark', .64, .18, 1], ['dolphin', .83, .86, -1],
      ['clownfish', .51, .78, 1], ['idol', .93, .16, -1],
      ['bluetang', .76, .07, -1], ['anthias', .63, .91, 1]
    ] }
  ].map(scene => ({ ...scene, el: document.querySelector(scene.layer), fish: [] }))
   .filter(scene => scene.el);
  if (!scenes.length) return;
  const narrowCV = scenes[0].layer === '.cv-sea' ? matchMedia('(max-width: 989px)') : null;

  const support = document.querySelector('#chinh-sach');
  const footer = document.querySelector('.footer');
  const sheets = new Map();
  let pointer, ticket = 0, last = 0;
  const watch = new ResizeObserver(entries => {
    for (const {target} of entries) {
      const scene = scenes.find(s => target === s.el || (target === support && s.layer === '.deep-sea'));
      if (scene) layout(scene);
    }
  });

  function layout(scene) {
    const w = scene.el.clientWidth, h = scene.el.clientHeight;
    if (!w || !h) return;
    const small = w <= 650;
    const hero = scene.layer === '.hero-sea', jobs = scene.layer === '.sea-water';
    // When the last section is shorter than the viewport, its top cannot
    // reach the header. Fit the seabed lanes into the remaining scroll range.
    const bedStart = !hero && !jobs && support
      ? Math.max(60, h - support.offsetHeight - (footer?.offsetHeight || 0) + 25) : 60;
    const art = small ? clamp(w * .85, 340, 420) : h;
    for (const f of scene.fish) {
      const length = f.model.size * clamp(w / 1360, .53, 1.23);
      const pad = length * .43;
      const lane = small ? f.mobileLane : f.lane;
      // The narrow layout puts the mascot in the centre. Keep its face clear.
      let minX = pad, maxX = w - pad;
      if (hero && !small) maxX = w * (lane < .15 ? .68 : .55) - pad;
      if (hero && small && lane > .15 && lane < .7) {
        if (f.mobileX < .5) maxX = w * .29 - pad;
        else minX = w * .71 + pad;
      }
      if (jobs && (!small || lane > .40)) minX = Math.max(pad, w * (small ? .64 : .34));
      if (scene.layer === '.deep-sea' && !small && lane < .8) minX = w * .46 + pad;
      const top = scene.layer === '.cv-sea' ? 0 : jobs ? (small ? 25 : 84) : hero ? 0 : bedStart;
      const range = scene.layer === '.cv-sea' ? h : jobs ? (small ? 135 : 160) : hero ? art : h - bedStart - 15;
      const homeY = top + range * lane;
      const initial = small ? f.mobileX : f.start;
      const x = f.bounds && (f.bounds.width <= 650) === small ? f.x / f.bounds.width : initial;
      const span = hero ? range * (small || lane < .15 || lane > .8 ? .034 : .058) : range * .10;
      f.bounds = {width:w, minX, maxX, homeY, span};
      f.x = clamp(x * w, minX, maxX);
      f.y = homeY;
      f.length = length;
      f.node.style.width = length + 'px';
      f.pace = f.model.pace * clamp(w / 1300, .59, 1.35);
    }
  }

  function populate(scene) {
    for (const [name, start, lane, direction, mobileLane = lane, mobileX = start] of scene.paths) {
      const sheet = sheets.get(name);
      if (!sheet) continue;
      const node = document.createElement('canvas');
      node.width = sheet.width / 8;
      node.height = sheet.height / 8;
      node.className = 'swimmer swimmer-' + name;
      node.style.cssText = 'position:absolute;top:0;left:0;height:auto;pointer-events:none;transform-origin:center;opacity:0';
      const ctx = node.getContext('2d');
      if (!ctx) continue;
      scene.el.append(node);
      scene.fish.push({
        node, ctx, sheet, model:animals[name], start, lane, direction, mobileLane, mobileX,
        phase:random(0,1), clock:random(0,8), frame:-1, speed:1, vy:0,
        change:random(3,8), cruise:random(.85,1.17), depth:random(.85,1),
        turn:0, escape:0, cooldown:0, drift:0
      });
    }
    // Replace the old repeating school only when the interactive fish are ready.
    if (scene.fish.length) scene.el.querySelector('.sea-shoal')?.style.setProperty('display','none');
    layout(scene);
    watch.observe(scene.el);
    if (scene.layer === '.deep-sea' && support) watch.observe(support);
  }

  function step(f, scene, rect, dt, visibility) {
    if (!f.bounds) return;
    const { width, minX, maxX, homeY, span } = f.bounds;
    const { length, model } = f;
    f.clock += dt;
    f.escape = Math.max(0, f.escape - dt);
    f.cooldown = Math.max(0, f.cooldown - dt);
    f.change -= dt;
    const front = f.direction > 0 ? maxX - f.x : f.x - minX;
    const behind = maxX - minX - front;
    const dx = pointer ? pointer.x - rect.left - f.x : Infinity;
    const dy = pointer ? pointer.y - rect.top - f.y : Infinity;
    // Capsule instead of a point hit test, so the nose and tail are responsive.
    const near = visibility > .25 && Math.hypot(Math.max(0, Math.abs(dx) - length * .34), dy) < 32 + length * .12;
    if (near && !f.cooldown && !f.turn) {
      f.escape = 1.65;
      f.cooldown = 2.15;
      f.drift = (dy > 0 ? -1 : 1) * span;
      f.change = random(2.2,3.8);
      // Turn away from a head-on approach. If chased from the tail, dash ahead.
      if (dx * f.direction >= -length * .13 && behind > 10) f.turn = .001;
    }
    if (!f.turn && (front < f.pace * .25 || (f.change < 0 && !f.escape && behind > length && Math.random() < .36))) {
      f.turn = .001;
    }
    if (f.change < 0) {
      f.change = random(4,9);
      f.cruise = random(.71,1.29);
      f.depth = random(.76,1);
      if (!f.escape) f.drift = random(-span,span) * .64;
    }
    const burst = Math.min(1, f.escape * 1.3);
    f.speed += (f.cruise + burst * 2.85 - f.speed) * (1 - Math.exp(-dt * 5));
    f.phase = (f.phase + dt * model.beat * (.58 + f.speed * .42)) % 1;
    if (f.turn) {
      f.turn += dt / (model.turn * (burst ? .52 : 1));
      if (f.turn >= 1) {
        f.direction *= -1;
        f.turn = 0;
        f.phase = 0;
        f.change = f.escape ? random(2,3) : random(4,10);
      }
    }
    const angle = Math.PI * f.turn;
    // Steer vertically as neighbours cross, without snapping between lanes.
    let separate = 0;
    for (const other of scene.fish) {
      if (other === f || !other.bounds) continue;
      const clearance = (length + other.length) * .4;
      const proximity = 1 - Math.abs(f.x - other.x) / clearance;
      const gap = clearance * .42 - Math.abs(f.y - other.y);
      if (proximity > 0 && gap > 0) {
        separate += Math.sign(homeY - other.bounds.homeY) * proximity * gap;
      }
    }
    const target = homeY + clamp(separate, -span, span) + f.drift + span * .50 * Math.sin(f.clock * .76) + Math.sin(angle) * span * .49;
    const vy = clamp((target - f.y) * (burst ? 3 : 1), -f.pace * .65, f.pace * .65);
    f.vy += (vy - f.vy) * (1 - Math.exp(-dt * 4));
    f.y += f.vy * dt;
    f.x = clamp(f.x + f.direction * f.pace * f.speed * Math.cos(angle) * dt, minX, maxX);
    const frame = f.turn ? 40 + Math.round(f.turn * 23) : Math.floor(f.phase * 40);
    if (frame !== f.frame) {
      const {width:w, height:h} = f.node;
      f.ctx.clearRect(0,0,w,h);
      f.ctx.drawImage(f.sheet, frame % 8 * w, Math.floor(frame / 8) * h, w,h,0,0,w,h);
      f.frame = frame;
    }
    const pitch = clamp(f.vy / (f.pace * f.speed), -.27, .27) * f.direction * Math.cos(angle);
    const scale = .91 + .09 * Math.sin(.42 * f.clock) + .06 * Math.sin(angle);
    let shade = 1;
    if (scene.layer === '.hero-sea') {
      if (width > 650 && f.lane > .15) shade = clamp((f.x / width - .25) * 5, .28, 1);
      if (width <= 650 && f.mobileLane > .83) shade = clamp((f.x / width - .45) * 4, .25, 1);
    }
    f.node.style.opacity = (.96 * shade * f.depth * visibility).toFixed(2);
    f.node.style.transform = 'translate3d(' + (f.x - length/2) + 'px,' + (f.y - length * f.node.height / (2 * f.node.width)) +
      'px,0) rotate(' + pitch + 'rad) scale(' + (-f.direction * scale) + ',' + scale + ')';
  }

  function draw(now) {
    ticket = requestAnimationFrame(draw);
    if (now - last < 1000 / 36) return;
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    // The seabed is fixed behind the other scenes. Don't scare its swimmers
    // through the surface or jobs layer before they come into view.
    const bedTop = support ? support.getBoundingClientRect().top : 0;
    const rects = scenes.map(scene => scene.el.getBoundingClientRect());
    for (const [i,scene] of scenes.entries()) {
      const rect = rects[i];
      if (!scene.near || rect.bottom < 0 || rect.top > innerHeight) continue;
      for (const f of scene.fish) {
        const visibility = scene.layer === '.deep-sea' ? clamp((f.y + f.length * .25 - bedTop) / 80, 0, 1) : 1;
        if (!visibility) {
          if (f.node.style.opacity !== '0') f.node.style.opacity = '0';
          continue;
        }
        step(f, scene, rect, dt, visibility);
      }
    }
  }
  // A fixed seabed is only visible behind the policy section. Observe that
  // section instead of loading every sprite on the first frame.
  const pending = new Map();
  async function decodeSheet(name) {
    const url = '/assets/swim-' + name + '.webp';
    // Materialize each atlas off the drawing path. Repeated drawImage calls
    // otherwise risk decoding a full 64-frame WebP during a canvas commit.
    if (typeof createImageBitmap === 'function') {
      const response = await fetch(url,{priority:'low'});
      if (!response.ok) return;
      try {
        sheets.set(name,await createImageBitmap(await response.blob()));
        return;
      } catch { /* Some engines support ImageBitmap but not WebP blobs. */ }
    }
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = url;
    await img.decode();
    sheets.set(name,img);
  }
  function loadSheet(name) {
    if (!pending.has(name)) {
      pending.set(name,decodeSheet(name).catch(() => {}));
    }
    return pending.get(name);
  }
  function activate(scene) {
    if (scene.ready || scene.loading) return;
    scene.loading = true;
    Promise.all(scene.paths.map(([name]) => loadSheet(name))).then(() => {
      scene.ready = true;
      sync();
    });
  }
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      for (const scene of scenes) if (scene.target === entry.target) scene.near = entry.isIntersecting;
    }
    sync();
  },{rootMargin:'100px 0px'});
  function sync() {
    cancelAnimationFrame(ticket);
    ticket = 0;
    if (motion.matches || narrowCV?.matches) {
      watch.disconnect();
      for (const scene of scenes) {
        for (const f of scene.fish) f.node.remove();
        scene.fish.length = 0;
        scene.el.querySelector('.sea-shoal')?.style.removeProperty('display');
      }
      return;
    }
    if (document.hidden || document.querySelector('dialog[open]')) return;
    for (const scene of scenes) {
      if (!scene.near) continue;
      if (!scene.ready) activate(scene);
      else if (!scene.fish.length) populate(scene);
    }
    if (!scenes.some(scene => scene.near && scene.fish.length)) return;
    last = performance.now();
    ticket = requestAnimationFrame(draw);
  }
  window.addEventListener('pointermove', e => {
    pointer = e.pointerType === 'touch' ? null : {x:e.clientX, y:e.clientY};
  }, {passive:true});
  window.addEventListener('pointerout', e => { if (!e.relatedTarget) pointer = null; });
  window.addEventListener('blur', () => { pointer = null; });
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('toggle',event => {
    if (event.target.tagName === 'DIALOG') sync();
  },true);
  narrowCV?.addEventListener('change',sync);
  motion.addEventListener('change',sync);
  requestAnimationFrame(async () => {
    await window.finnieSceneReady;
    for (const scene of scenes) {
      scene.target = scene.layer === '.deep-sea' && support ? support : scene.el;
      nearby.observe(scene.target);
    }
  });
})();
