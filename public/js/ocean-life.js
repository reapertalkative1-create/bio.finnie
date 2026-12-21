// Decorative swimmers. Each WebP is an 8 x 8 sheet rendered from a bending
// 3D spine: 40 frames per tail cycle and 24 frames for a banked U-turn.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const animals = {
    shark:   { size: 183, pace: 44, beat: .66, turn: .84 },
    whale:   { size: 246, pace: 28, beat: .40, turn: 1.18 },
    dolphin: { size: 153, pace: 58, beat: .85, turn: .69 }
  };
  const scenes = [
    { layer: '.hero-sea', paths: [['shark', .22, .10, 1], ['whale', .46, .46, -1], ['dolphin', .34, .78, 1]] },
    { layer: '.sea-water', paths: [['whale', .59, .42, 1], ['dolphin', .83, .74, -1]] },
    { layer: '.deep-sea', paths: [['shark', .64, .18, 1], ['dolphin', .83, .86, -1]] }
  ].map(scene => ({ ...scene, el: document.querySelector(scene.layer), fish: [] }))
   .filter(scene => scene.el);
  if (!scenes.length) return;

  const support = document.querySelector('#chinh-sach');
  const sheets = new Map();
  let pointer, ticket = 0, last = 0;
  const watch = new ResizeObserver(entries => {
    for (const {target} of entries) layout(scenes.find(s => s.el === target));
  });

  function layout(scene) {
    const w = scene.el.clientWidth, h = scene.el.clientHeight;
    if (!w || !h) return;
    const small = w <= 650;
    const hero = scene.layer === '.hero-sea', jobs = scene.layer === '.sea-water';
    const art = small ? clamp(w * .85, 340, 420) : h;
    for (const f of scene.fish) {
      const length = f.model.size * clamp(w / 1360, .53, 1.23);
      const pad = length * .43;
      // Keep the hero mascot clear and the job swimmers above the search bar.
      const minX = Math.max(pad, jobs && !small ? w * .34 : 0);
      const maxX = hero && !small ? w * (f.lane < .15 ? .68 : .55) - pad : w - pad;
      const top = jobs ? (small ? 25 : 84) : hero ? 0 : 60;
      const range = jobs ? (small ? 135 : 160) : hero ? art : h - 75;
      const lane = hero && small ? [.09, .79, 1.02][f.index] : f.lane;
      const homeY = top + range * lane;
      const initial = hero && small && f.index === 2 ? .68 : f.start;
      const x = f.bounds ? f.x / f.bounds.width : initial;
      f.bounds = {width:w, minX, maxX, homeY, span:range * (hero ? (small || lane < .15 ? .035 : .085) : .13)};
      f.x = clamp(x * w, minX, maxX);
      f.y = homeY;
      f.length = length;
      f.node.style.width = length + 'px';
      f.pace = f.model.pace * clamp(w / 1300, .59, 1.35);
    }
  }

  function populate(scene) {
    for (const [index, [name, start, lane, direction]] of scene.paths.entries()) {
      const sheet = sheets.get(name);
      if (!sheet) continue;
      const node = document.createElement('canvas');
      node.width = 288;
      node.height = 144;
      node.className = 'swimmer swimmer-' + name;
      node.style.cssText = 'position:absolute;top:0;left:0;height:auto;pointer-events:none;transform-origin:center;opacity:0';
      const ctx = node.getContext('2d');
      if (!ctx) continue;
      scene.el.append(node);
      scene.fish.push({
        node, ctx, sheet, model:animals[name], index, start, lane, direction,
        phase:random(0,1), clock:random(0,8), frame:-1, speed:1, vy:0,
        change:random(3,8), cruise:random(.85,1.17), depth:random(.85,1),
        turn:0, escape:0, cooldown:0, drift:0
      });
    }
    layout(scene);
    watch.observe(scene.el);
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
    const target = homeY + f.drift + span * .50 * Math.sin(f.clock * .76) + Math.sin(angle) * span * .49;
    const vy = clamp((target - f.y) * (burst ? 3 : 1), -f.pace * .65, f.pace * .65);
    f.vy += (vy - f.vy) * (1 - Math.exp(-dt * 4));
    f.y += f.vy * dt;
    f.x = clamp(f.x + f.direction * f.pace * f.speed * Math.cos(angle) * dt, minX, maxX);
    const frame = f.turn ? 40 + Math.round(f.turn * 23) : Math.floor(f.phase * 40);
    if (frame !== f.frame) {
      f.ctx.clearRect(0,0,288,144);
      f.ctx.drawImage(f.sheet, frame % 8 * 288, Math.floor(frame / 8) * 144, 288,144,0,0,288,144);
      f.frame = frame;
    }
    const pitch = clamp(f.vy / (f.pace * f.speed), -.27, .27) * f.direction * Math.cos(angle);
    const scale = .91 + .09 * Math.sin(.42 * f.clock) + .06 * Math.sin(angle);
    const shade = scene.layer === '.hero-sea' && width > 650 && f.lane > .15
      ? clamp((f.x / width - .25) * 5, .28, 1) : 1;
    f.node.style.opacity = (.96 * shade * f.depth * visibility).toFixed(2);
    f.node.style.transform = 'translate3d(' + (f.x - length/2) + 'px,' + (f.y - length/4) +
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
      if (rect.bottom < 0 || rect.top > innerHeight) continue;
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
  function sync() {
    cancelAnimationFrame(ticket);
    ticket = 0;
    if (motion.matches) {
      watch.disconnect();
      for (const scene of scenes) {
        for (const f of scene.fish) f.node.remove();
        scene.fish.length = 0;
      }
      return;
    }
    if (document.hidden) return;
    if (!sheets.size) {
      for (const name of Object.keys(animals)) {
        const img = new Image();
        img.src = '/assets/swim-' + name + '.webp';
        sheets.set(name,img);
      }
      Promise.allSettled([...sheets.values()].map(img => img.decode())).then(() => {
        for (const [name,img] of sheets) if (!img.naturalWidth) sheets.delete(name);
        if (sheets.size) sync();
      });
      return;
    }
    if (![...sheets.values()].every(img => img.complete)) return;
    for (const scene of scenes) if (!scene.fish.length) populate(scene);
    last = performance.now();
    ticket = requestAnimationFrame(draw);
  }
  window.addEventListener('pointermove', e => {
    pointer = e.pointerType === 'touch' ? null : {x:e.clientX, y:e.clientY};
  }, {passive:true});
  window.addEventListener('pointerout', e => { if (!e.relatedTarget) pointer = null; });
  window.addEventListener('blur', () => { pointer = null; });
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  sync();
})();
