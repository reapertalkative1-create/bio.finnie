// Side views and banked turns rendered from articulated 3D models.
// Each atlas starts with a seamless tail cycle, followed by a banked turn.
(() => {
  // The independent ES5 script also works if this file cannot be parsed.
  if (typeof ResizeObserver !== 'function' || typeof IntersectionObserver !== 'function' ||
      typeof matchMedia !== 'function' || typeof requestAnimationFrame !== 'function' ||
      typeof cancelAnimationFrame !== 'function' || typeof Map !== 'function' ||
      (window.CSS && !window.CSS.supports?.('width','1cqw')) ||
      (window.navigator && window.navigator.deviceMemory <= 2)) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const ease = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
  const TAU = Math.PI * 2;
  // Representative body lengths in metres (wingspan for manta), distance
  // from the virtual camera, cruising speed in m/s and tail beats per second.
  // Strokes and banks count authored poses. Mobile sizes are per cell,
  // preserving the sheet grid when decoded at a lower resolution.
  const animals = {
    shark:      { metres:1.58, range:9.0, cruise:.66, beat:.77, turn:1.35, strokes:80, banks:96, cols:11, mobile:[116,44] },
    whale:      { metres:23, range:68, cruise:2.05, beat:.32, turn:2.95, strokes:192, banks:192, cols:12, mobile:[208,76] },
    dolphin:    { metres:2.65, range:13, cruise:1.37, beat:.86, turn:1.45, strokes:80, banks:96, cols:11, mobile:[132,55] },
    manta:      { metres:4.15, range:16.8, cruise:.85, beat:.42, turn:2.48, strokes:160, banks:160, cols:16, mobile:[144,144] },
    tuna:       { metres:1.10, range:9.7, cruise:1.03, beat:1.70, turn:1.15, strokes:56, banks:72, cols:8, mobile:[76,31] },
    clownfish:  { metres:.094, range:1.83, cruise:.058, beat:1.74, turn:.65, strokes:48, banks:48, cols:8, mobile:[44,29] },
    bluetang:   { metres:.23, range:3.02, cruise:.144, beat:1.36, turn:.84, strokes:56, banks:56, cols:8, mobile:[56,33] },
    yellowtang: { metres:.17, range:2.51, cruise:.096, beat:1.31, turn:.83, strokes:56, banks:56, cols:8, mobile:[52,34] },
    butterfly:  { metres:.155, range:2.46, cruise:.081, beat:1.20, turn:.94, strokes:64, banks:64, cols:8, mobile:[48,34] },
    idol:       { metres:.20, range:2.57, cruise:.094, beat:1.05, turn:1.02, strokes:64, banks:64, cols:8, mobile:[56,40] },
    regal:      { metres:.22, range:2.81, cruise:.109, beat:1.27, turn:.91, strokes:56, banks:64, cols:8, mobile:[56,34] },
    anthias:    { metres:.073, range:1.85, cruise:.086, beat:2.04, turn:.55, strokes:40, banks:40, cols:8, mobile:[36,23] },
    gramma:     { metres:.077, range:1.95, cruise:.059, beat:1.81, turn:.62, strokes:48, banks:48, cols:8, mobile:[36,23] }
  };
  // Species, initial X, depth lane, direction, optional mobile lane and X.
  const scenes = [
    { layer: '.cv-sea', paths: [
      ['shark', .075, .18, 1], ['dolphin', .913, .28, -1], ['manta', .91, .62, -1],
      ['clownfish', .069, .81, 1], ['bluetang', .94, .89, -1],
      ['butterfly', .09, .38, -1], ['anthias', .034, .52, 1], ['yellowtang', .90, .105, -1]
    ] },
    { layer: '.hero-sea', paths: [
      ['whale', .39, .135, -1, .123, .36], ['shark', .158, .064, 1, .25, .80],
      ['dolphin', .35, .77, 1, .805, .32], ['manta', .49, .38, -1, .46, .80],
      ['clownfish', .39, .62, -1, .57, .09], ['bluetang', .47, .68, 1, .70, .87],
      ['butterfly', .32, .849, 1, .91, .82], ['anthias', .433, .52, 1, .37, .135]
    ] },
    { layer: '.sea-water', paths: [
      ['whale', .51, .41, 1, .29, .52], ['dolphin', .802, .66, -1, .74, .75],
      ['regal', .414, .79, 1, .62, .34], ['gramma', .644, .85, -1, .40, .90],
      ['yellowtang', .91, .34, -1, .94, .46], ['tuna', .715, .20, 1, .13, .82]
    ] },
    { layer: '.deep-sea', paths: [
      ['shark', .64, .11, 1], ['dolphin', .78, .89, -1],
      ['clownfish', .55, .79, 1], ['idol', .93, .25, -1],
      ['bluetang', .86, .70, -1], ['anthias', .63, .94, 1]
    ] }
  ].map(scene => ({ ...scene, el: document.querySelector(scene.layer), fish: [] }))
   .filter(scene => scene.el);
  if (!scenes.length) return;
  const narrowCV = scenes[0].layer === '.cv-sea' ? matchMedia('(max-width: 989px)') : null;

  if (document.querySelector('canvas[data-fish]') && !document.createElement('canvas').getContext('2d')) return;
  let retired = false;
  function useLite() {
    if (retired) return;
    retired = true;
    cancelAnimationFrame(ticket);
    nearby.disconnect();
    watch.disconnect();
    for (const sheet of sheets.values()) sheet.close?.();
    sheets.clear();
    window.finnieOceanReady = false;
    window.startFinnieLite?.();
  }
  const support = document.querySelector('#chinh-sach');
  const footer = document.querySelector('.footer');
  const sheets = new Map();
  let pointer, ticket = 0, last = 0;
  const watch = new ResizeObserver(entries => {
    if (retired) return;
    for (const {target} of entries) {
      const scene = scenes.find(s => target === s.el || (target === support && s.layer === '.deep-sea'));
      if (scene) layout(scene);
    }
  });

  function layout(scene) {
    const w = scene.el.clientWidth, h = scene.el.clientHeight;
    if (!w || !h) return;
    const small = w <= 650, hero = scene.layer === '.hero-sea';
    const jobs = scene.layer === '.sea-water', deep = scene.layer === '.deep-sea';
    const bedStart = deep && support
      ? Math.max(60, h - support.offsetHeight - (footer?.offsetHeight || 0) + 25) : 0;
    const top = jobs ? (small ? 22 : 60) : bedStart;
    const range = jobs ? (small ? 154 : 195) : deep ? h - bedStart - 16 :
      hero && small ? clamp(w * .76,288,398) * .80 : h;
    const focal = 930 * clamp(w/1360,.53,1.26);
    for (const f of scene.fish) {
      const {model} = f;
      const length = focal * model.metres / model.range;
      const pad = length * .49;
      const lane = small ? f.mobileLane : f.lane;
      let minX = pad, maxX = w-pad;
      // Leave a corridor for the mascot, reserving the edges beside the mobile artwork.
      if (hero && !small) {
        maxX = w * (lane < .16 ? .70 : .57) - pad;
        if (lane > .16 && lane < .72) minX = w*.276 + pad;
      }
      if (hero && small && lane > .18 && lane < .73) {
        if (f.mobileX < .5) maxX = w*.30 - pad;
        else minX = w*.70 + pad;
      }
      if (jobs && !small) minX = w*.28 + pad;
      if (deep && !small && lane < .81) minX = w*.42 + pad;
      const gap = Math.max(0, Math.min(length*.22, range*.17));
      const homeY = top + clamp(lane*range,gap,range-gap);
      const span = Math.min(range*(hero && lane < .16 ? .026 : .077),length*.42+6);
      const initial = small ? f.mobileX : f.start;
      const x = f.bounds && f.bounds.small === small ? f.x / f.bounds.width : initial;
      // Even the largest swimmer has space to complete a turn in a narrow viewport.
      if (maxX-minX < length*.92) {
        const mid = clamp((minX+maxX)*.5, pad+length*.46,w-pad-length*.46);
        minX = mid-length*.46;
        maxX = mid+length*.46;
      }
      const prev=f.bounds;
      f.bounds = {width:w,small,minX,maxX,homeY,span,top,bottom:top+range};
      f.x = clamp(x*w,minX,maxX);
      f.y = homeY + (prev && prev.small===small ? clamp(f.y-prev.homeY,-span,span) : 0);
      f.length=length;
      f.node.style.width = length+'px';
      f.pace=focal*model.cruise/model.range;
      if (!prev || prev.small!==small) {
        // Start inside a bend when a mobile lane begins right at the edge.
        const front=f.direction>0 ? maxX-f.x : f.x-minX;
        const radius=Math.min((maxX-minX)*.31,f.pace*model.turn/Math.PI);
        if (front<radius) {
          f.x-=f.direction*(radius-front);
          f.phase=0;
          f.turn=Number.EPSILON;
          f.arc=radius;
          f.turnTime=model.turn;
        }
      }
    }
  }

  function populate(scene) {
    for (const [name, start, lane, direction, mobileLane = lane, mobileX = start] of scene.paths) {
      const poster = scene.el.querySelector?.('canvas[data-fish="' + name + '"]');
      const node = poster || document.createElement('canvas');
      const ctx = node.getContext('2d');
      if (!ctx) { useLite(); return; }
      if (!poster) {
        node.width = 300;
        node.height = 150;
        scene.el.append(node);
      }
      node.className = 'swimmer swimmer-' + name + (poster ? ' ocean-pose' : '');
      if (!poster || scene.layer === '.deep-sea') node.style.opacity = '0';
      node.style.position = 'absolute';
      node.style.pointerEvents = 'none';
      node.style.height = 'auto';
      const f = {
        name, node, ctx, poster, model:animals[name], start, lane, direction, mobileLane, mobileX,
        phase:0, clock:random(0,8), speed:1, vy:0,
        change:random(3,8), cruise:random(.88,1.12), depth:1, targetDepth:random(.94,1.05),
        seed:random(0,TAU), rhythm:random(.53,1.04), wantsTurn:false,
        heightRatio:name==='manta' ? .53 : name==='whale' ? .21 : node.height / node.width * .67,
        turn:0, escape:0, cooldown:0, drift:0
      };
      scene.fish.push(f);
      loadSheet(name);
    }
    if (retired) return;
    layout(scene);
    watch.observe(scene.el);
    if (scene.layer === '.deep-sea' && support) watch.observe(support);
  }

  // Match the two ends of a bank to the same point in the tail stroke.
  // Reserve a turning radius, but always let the animal travel away from
  // the last bend. Long strokes can otherwise retrigger a turn on the spot.
  function advance(f, speed, beat, dt, burst) {
    const {minX,maxX}=f.bounds;
    if (!f.turn) {
      const front=f.direction>0 ? maxX-f.x : f.x-minX;
      const duration=f.model.turn*(burst ? .82 : 1);
      const radius=Math.min((maxX-minX)*.31,speed*duration/Math.PI);
      const remaining=1-f.phase;
      const lead=Math.max(0,front-radius)/speed;
      const lastStroke = remaining<=dt*beat && lead*beat<.45;
      const bank=f.wantsTurn || lastStroke || lead<=remaining/beat+.075;

      if (bank) {
        // Meet the next beat by coasting into a tight bend, without
        // reversing the tail or striking the edge and waiting there.
        const rate=Math.min(beat*1.32,Math.max(beat,remaining/Math.max(.1,lead)));
        const toStart=remaining/rate;
        const approach=Math.min(speed,front/(toStart+duration/Math.PI));
        const travel=Math.min(toStart,dt);
        f.x+=f.direction*approach*travel;
        f.phase+=rate*travel;
        if (dt<toStart) return;
        f.phase=0;
        f.wantsTurn=false;
        f.turnTime=duration;
        f.arc=Math.min(radius,approach*duration/Math.PI);
        dt-=travel;
        f.turn=Number.EPSILON;
      } else {
        f.phase=(f.phase+dt*beat)%1;
        f.x+=f.direction*speed*dt;
        return;
      }
    }
    // Carry any fraction of a display frame across both seams. The
    // tangent decelerates to zero at the apex, then reverses continuously.
    const next=Math.min(1,f.turn+dt/f.turnTime);
    const dx=f.arc*(Math.sin(Math.PI*next)-Math.sin(Math.PI*f.turn));
    f.x=clamp(f.x+f.direction*dx,minX,maxX);
    if(next<1) {
      f.turn=next;
      return;
    }
    const rest=Math.max(0,dt-(1-f.turn)*f.turnTime);
    f.direction*=-1;
    f.turn=0;
    f.phase=rest*beat;
    // Leave at the speed of the arc, then ease back to cruising speed.
    f.speed=Math.max(.25,Math.PI*f.arc/(f.turnTime*f.pace));
    f.x=clamp(f.x+f.direction*f.pace*f.speed*rest,minX,maxX);
  }

  // Sample the two neighbouring 3D poses in premultiplied alpha. Add the
  // weighted samples instead of drawing one translucent fish over another.
  function paint(f) {
    if (!f.sheet) return;
    const {strokes,banks,cols}=f.model;
    const pose=f.turn ? strokes+f.turn*(banks-1) : f.phase*strokes;
    const frame=Math.floor(pose);
    const mix=pose-frame;
    const next=!f.turn && frame+1===strokes ? 0 : frame+1;
    const {ctx,sheet,node}=f;
    const {width:w,height:h}=node;
    ctx.clearRect(0,0,w,h);
    ctx.globalAlpha=1-mix;
    ctx.drawImage(sheet,frame%cols*w,Math.floor(frame/cols)*h,w,h,0,0,w,h);
    if (mix>0) {
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=mix;
      ctx.drawImage(sheet,next%cols*w,Math.floor(next/cols)*h,w,h,0,0,w,h);
      ctx.globalCompositeOperation='source-over';
    }
    ctx.globalAlpha=1;
    // Only retire the background once this exact canvas has real pixels.
    if (f.poster && !f.painted) {
      node.classList.remove('ocean-pose');
      f.painted = true;
    }
  }

  function step(f,scene,rect,dt,visibility) {
    if (!f.bounds) return;
    const {width,small,minX,maxX,homeY,span,top,bottom}=f.bounds;
    const {length,model}=f, reef=model.metres<.5;
    if (!f.sheet && sheets.has(f.name)) {
      f.sheet = sheets.get(f.name);
      const {cols,strokes,banks} = model;
      const w = f.sheet.width / cols, h = f.sheet.height / ((strokes+banks)/cols);
      if (f.node.width !== w) f.node.width = w;
      if (f.node.height !== h) f.node.height = h;
      if (f.name !== 'manta' && f.name !== 'whale') f.heightRatio = h / w * .67;
    }
    f.clock+=dt;
    f.cooldown-=dt;
    f.change-=dt;
    f.escape=Math.max(0,f.escape-dt);
    const front=f.direction>0 ? maxX-f.x : f.x-minX;
    const behind=maxX-minX-front;
    const dx=pointer ? pointer.x-rect.left-f.x : Infinity;
    const dy=pointer ? pointer.y-rect.top-f.y : Infinity;
    const distance=Math.hypot(Math.max(0,Math.abs(dx)-length*.31),dy);
    // Small fish take cover quickly. A distant whale holds its course.
    if(model.range<20 && visibility>.25 && f.cooldown<=0 && !f.turn && distance<24+length*.13){
      f.cooldown=random(3.6,6);
      f.escape=reef ? 1.36 : 1.8;
      f.drift=(dy>0 ? -1 : 1)*span;
      f.change=random(2,4);
      if(dx*f.direction>=-length*.10 && behind>length*.43)f.wantsTurn=true;
    }
    if(f.change<=0){
      f.change=random(4,10);
      f.cruise=random(.74,1.16);
      f.targetDepth=random(.91,1.06);
      if(!f.escape)f.drift=random(-span,span)*.55;
      if(!f.turn && behind>length && Math.random()<(reef ? .32:.12))f.wantsTurn=true;
    }
    const burst=clamp(f.escape*1.35,0,1);
    const coast=.5+.5*Math.sin(f.clock*f.rhythm+f.seed);
    const targetSpeed=f.cruise*(1-(reef ? .31:.14)*coast)+burst*(reef?1.78:.63);
    f.speed=ease(f.speed,targetSpeed,burst?5.5:1.15,dt);
    f.depth=ease(f.depth,f.targetDepth,.54,dt);
    const beat=model.beat*(.38+.62*f.speed)*(1-coast*(reef ? .23:.17));
    const speed=f.pace*f.speed;
    // Glide with pose zero while the atlas is in flight. Leave enough room
    // to bank so even a failed or delayed download cannot cause a flip.
    if (f.sheet) advance(f,speed,beat,dt,burst);
    else {
      const room = Math.max(0, front - speed * model.turn / Math.PI);
      f.x += f.direction * Math.min(speed, room * 2) * dt;
    }
    const angle=Math.PI*f.turn;
    // Anticipate a crossing, allowing the lanes to separate before noses meet.
    let offset=0;
    for(const other of scene.fish){
      if(other===f || !other.bounds)continue;
      const approach=f.direction*speed-other.direction*other.pace*other.speed;
      const gap=other.x-f.x;
      const closest=gap-approach*clamp(gap/(approach||1),0,.65);
      const clearance=(length+other.length)*.56;
      const proximity=clamp(1-Math.abs(closest)/clearance,0,1);
      if(!proximity)continue;
      const required=.5*(length*f.heightRatio+other.length*other.heightRatio)+6;
      const separation=Math.max(0,required-Math.abs(homeY-other.bounds.homeY));
      offset+=Math.sign(homeY-other.bounds.homeY)*proximity*separation*.7;
    }
    const margin=length*f.heightRatio*.45;
    const glide=.51*Math.sin(f.clock*f.rhythm)+.24*Math.sin(f.clock*.39+f.seed);
    const target=clamp(homeY+clamp(offset,-span*1.5,span*1.5)+f.drift+span*(glide+.44*Math.sin(angle)),top+margin,bottom-margin);
    const climb=(target-f.y)*(burst?2.1:.86);
    f.vy=ease(f.vy,clamp(climb,-speed*.53,speed*.53),reef?3.6:2.05,dt);
    f.y+=f.vy*dt;
    try { paint(f); } catch (error) { useLite(); return; }
    if (!f.placed) {
      f.node.style.left = f.node.style.top = '0';
      f.placed = true;
    }
    const pitch=clamp(Math.atan2(f.vy,speed),-.29,.29)*f.direction*Math.cos(angle);
    const scale=f.depth*(1+.045*Math.sin(angle));
    let shade=1;
    if(scene.layer==='.hero-sea'){
      if(!small && f.lane>.15)shade=clamp((f.x/width-.23)*5,.22,1);
      if(small && f.mobileLane>.86)shade=clamp((f.x/width-.35)*4,.25,1);
    }
    const clarity=1/(1+model.range*.0055);
    f.node.style.opacity=(clarity*shade*visibility*Math.min(1,f.depth)).toFixed(2);
    f.node.style.transform='translate3d('+(f.x-length/2)+'px,'+(f.y-length*f.node.height/(2*f.node.width))+
      'px,0) rotate('+pitch+'rad) scale('+(-f.direction*scale)+','+scale+')';
  }

  function draw(now) {
    ticket = requestAnimationFrame(draw);
    if (now <= last) return;
    const dt = Math.min(.042, (now - last) / 1000);
    last = now;
    // The seabed is fixed behind the other scenes. Don't scare its swimmers
    // through the surface or jobs layer before they come into view.
    const bedTop = support && scenes.some(s => s.near && s.layer === ".deep-sea") ? support.getBoundingClientRect().top : 0;
    const rects = scenes.map(scene => scene.near ? scene.el.getBoundingClientRect() : null);
    for (const [i,scene] of scenes.entries()) {
      const rect = rects[i];
      if (!scene.near || rect.bottom < 0 || rect.top > innerHeight) continue;
      for (const f of scene.fish) {
        if (f.bounds && (rect.top+f.y-f.length*.6>innerHeight || rect.top+f.y+f.length*.6<0)) continue;
        const visibility = scene.layer === '.deep-sea' ? clamp((f.y + f.length * .25 - bedTop) / 80, 0, 1) : 1;
        if (!visibility) {
          if (f.node.style.opacity !== '0') f.node.style.opacity = '0';
          continue;
        }
        step(f, scene, rect, dt, visibility);
        if (retired) return;
      }
    }
  }
  // A fixed seabed is only visible behind the policy section. Observe that
  // section instead of loading every sprite on the first frame.
  const pending = new Map();
  const phone = matchMedia('(max-width: 650px), (max-width: 980px) and (pointer: coarse)');
  async function decodeSheet(name) {
    const revision = ['whale', 'dolphin', 'shark'].includes(name) ? 'anatomy-1' : 'glide-1';
    const path = '/assets/swim-' + name;
    // Size once on first use. Keep the same poses and stroke clock on rotation.
    const compact = phone.matches && animals[name].mobile;
    const url = compact ? path+'-mobile.webp?rev=phone-1' : path+'.webp?rev='+revision;
    if (typeof createImageBitmap === 'function') {
      try {
        const response = await fetch(url,{priority:'low'});
        if (!response.ok) throw Error('Image unavailable');
        const bitmap = await createImageBitmap(await response.blob());
        if (retired) bitmap.close?.();
        else sheets.set(name,bitmap);
        return;
      } catch { /* Use the native image decoder on older mobile browsers. */ }
    }
    const img = new Image();
    img.fetchPriority = 'low';
    await new Promise((resolve,reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    if (!retired) sheets.set(name,img);
  }
  function loadSheet(name) {
    if (!pending.has(name)) {
      pending.set(name,decodeSheet(name).catch(useLite));
    }
    return pending.get(name);
  }
  const nearby = new IntersectionObserver(entries => {
    if (retired) return;
    for (const entry of entries) {
      for (const scene of scenes) {
        if (scene.target !== entry.target) continue;
        scene.near = entry.isIntersecting;
        // An instant jump to the top can skip the final fade on the fixed layer.
        if (!scene.near && scene.layer === '.deep-sea') {
          for (const f of scene.fish) f.node.style.opacity = '0';
        }
      }
    }
    sync();
  },{rootMargin:'100px 0px'});
  function sync() {
    if (retired) return;
    const stop = motion.matches || narrowCV?.matches || document.hidden || document.querySelector('dialog[open]');
    if (stop || !scenes.some(scene=>scene.near && scene.fish.length)) {
      cancelAnimationFrame(ticket);
      ticket=0;
    }
    if (motion.matches || narrowCV?.matches) {
      watch.disconnect();
      for (const scene of scenes) {
        for (const {node,poster,ctx} of scene.fish) {
          if (!poster) { node.remove(); continue; }
          ctx.clearRect(0,0,node.width,node.height);
          node.className = 'ocean-pose';
          for (const key of ['width','top','left','opacity','transform']) node.style.removeProperty(key);
        }
        scene.fish.length = 0;
      }
      return;
    }
    if (stop) return;
    for (const scene of scenes) {
      if (retired) return;
      if (!scene.near) continue;
      if (!scene.fish.length) populate(scene);
    }
    if (retired || ticket || !scenes.some(scene => scene.near && scene.fish.length)) return;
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
  for (const query of [narrowCV, motion]) {
    if (query?.addEventListener) query.addEventListener('change',sync);
    else query?.addListener?.(sync);
  }
  // Observe as soon as the DOM exists. A page transition may overlap I/O.
  for (const scene of scenes) {
    scene.target = scene.layer === '.deep-sea' && support ? support : scene.el;
    nearby.observe(scene.target);
  }
  window.finnieOceanReady = !retired;
  window.finnieRetireOcean = useLite;
})();
