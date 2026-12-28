// Shared catalog for the admin, the homepage and the settings validator.
// Each preset supplies its own ink, background and accent until overridden.
export const designs = {
  classic: ['Cơ bản','ffffff','142230','c7dce9'],
  pearl: ['Ngọc trai','f6fdff','0d4d68','84e6ed'],
  lagoon: ['Đầm xanh','066380','ffffff','47f7e5','wave'],
  coral: ['San hô','fff0ea','902c41','fc766e','heart'],
  night: ['Trăng non','182951','fff5d7','ffdb76','moon'],
  candy: ['Kẹo ngọt','ffe4f2','791446','ef66a4'],
  comic: ['Truyện tranh','ffe577','261946','261946','bolt'],
  leaf: ['Lá non','d5fbe5','124a3e','239c70','leaf'],
  cloud: ['Mây bông','ffffff','3b4d83','b6ccff'],
  neon: ['Neon','111b41','ccffff','41fce7'],
  stamp: ['Bưu thiếp','fff8e7','75402b','c97946','mail'],
  royal: ['Hoàng gia','53297c','fff4d1','ffda83','crown'],
  ice: ['Băng lam','e3f5ff','08468b','46b0fa','snow'],
  sunset: ['Hoàng hôn','ffcd94','68203e','fa7196','sun'],
  orbit: ['Quỹ đạo','24205f','faf8ff','c6a2ff','planet'],
  note: ['Ghi chú','fff4b0','694308','f1b840'],
  pixel: ['Điểm ảnh','c7ffe9','15454f','167275','pixel'],
  ribbon: ['Ruy băng','ad2953','ffffff','ffb8c1'],
  petal: ['Cánh hoa','f8e8ff','61257f','b669dc','flower'],
  ocean: ['Sóng biển','ccfafa','174465','1eb5c4'],
  music: ['Giai điệu','ffe6ee','622055','bf4298','music'],
  comet: ['Sao băng','174483','ffffff','81d6ff','star'],
  ink: ['Nét mực','faf7ed','24334b','293750'],
  flame: ['Rực rỡ','bd3b18','fff8df','ffcd4d','flame']
};
export const effects = {
  none:'Tĩnh', pop:'Bật nảy', drift:'Bồng bềnh', shimmer:'Lấp lánh',
  ripple:'Gợn sóng', swing:'Đung đưa', rise:'Nổi lên', zoom:'Phóng gần',
  turn:'Lật mở', wave:'Lướt sóng', bloom:'Tỏa sáng', spring:'Co giãn', fall:'Thả nhẹ'
};
export const initial = {design:'classic',effect:'none',randomDesign:false,randomEffect:false,colors:{}};
export function validStyle(s) {
  return !!s && typeof s.design==='string' && Object.hasOwn(designs,s.design) &&
    typeof s.effect==='string' && Object.hasOwn(effects,s.effect) &&
    typeof s.randomDesign==='boolean' && typeof s.randomEffect==='boolean' &&
    !!s.colors && typeof s.colors==='object' && !Array.isArray(s.colors) &&
    Object.entries(s.colors).every(([k,v])=>['fill','ink','accent'].includes(k) &&
      typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v)) &&
    Object.keys(s).every(key=>Object.hasOwn(initial,key));
}
export function colorsFor({design,colors}) {
  const [,fill,ink,accent]=designs[design];
  return {fill:'#'+fill,ink:'#'+ink,accent:'#'+accent,...colors};
}
const paths={
  heart:'M12 21 3.5 12.5C-2 6 6 0 12 7 18 0 26 6 20.5 12.5Z',
  wave:'M2 8Q5 5 9 8T16 8T23 8M2 13Q5 10 9 13T16 13T23 13M2 18Q5 15 9 18T16 18T23 18',
  moon:'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12ZM17 2v7m-3.5-3.5h7',
  bolt:'M14 2 4 14h7l-1 8L21 9h-8Z',
  leaf:'M21 3C19 7 4 2 4 14c0 9 16 10 17-11ZM2 22 15 10',
  mail:'M2 5h20v14H2ZM2 6l10 8L22 6',
  crown:'M2 6l5 5 5-8 5 8 5-5-3 11H5ZM6 21h12',
  snow:'M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4m10-12-1 4 4 1',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  planet:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM5 11c-12 12 21 0 17-4q-1-1-4 0',
  pixel:'M2 6h3V3h5v3h4V3h5v3h3v7h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2Z',
  flower:'M12 7C7-4 0 8 7 9c-11 1-4 13 1 7-4 10 12 10 8 0 5 6 12-6 1-7 7-1 0-13-5-2ZM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  music:'M8 18V6l12-3v13M8 10l12-3M8 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  star:'M11 3 9 10l-7 2 7 2 2 7 2-7 7-2-7-2ZM19 2v5m-2.5-2.5h5',
  flame:'M11 2c2 7-7 8-7 13 0 10 16 10 16 0q0-5-3-7 0 4-2 4 2-6-4-10Z'
};
export function decorate(el,style) {
  const {design,colors}=style;
  el.dataset.design=design;
  el.toggleAttribute('data-custom',!!Object.keys(colors).length);
  for(const [key,value] of Object.entries(colorsFor(style))) el.style.setProperty('--bubble-'+key,value);
  el.querySelector('svg')?.remove();
  const icon=designs[design][4];
  if(!icon)return;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[icon]);
  svg.append(path);
  el.prepend(svg);
}
// Individual transforms preserve the outer translation set by the dolphin rig.
const motion={
  pop:[{scale:.45,opacity:0},{scale:1.09,opacity:1},{scale:.96},{scale:1}],
  drift:[{translate:'0 2px'},{translate:'0 -5px'},{translate:'0 2px'}],
  swing:[{rotate:'0deg'},{rotate:'-5deg'},{rotate:'4deg'},{rotate:'-2deg'},{rotate:'0deg'}],
  rise:[{translate:'0 18px',opacity:0},{translate:'0 -3px',opacity:1},{translate:'0 0'}],
  zoom:[{scale:.63,filter:'blur(6px)',opacity:0},{scale:1,filter:'blur(0)',opacity:1}],
  turn:[{rotate:'x -88deg',opacity:0},{rotate:'x 18deg',opacity:1},{rotate:'x 0deg'}],
  wave:[{translate:'-18px 7px',rotate:'-6deg',opacity:0},{translate:'3px -5px',rotate:'3deg',opacity:1},{translate:'0 0',rotate:'0deg'}],
  bloom:[{filter:'drop-shadow(0 0 0 transparent)'},{filter:'drop-shadow(0 0 10px var(--bubble-accent))'},{filter:'drop-shadow(0 0 0 transparent)'}],
  spring:[{scale:'.45 1.1',opacity:0},{scale:'1.07 .89',opacity:1},{scale:'.96 1.06'},{scale:1}],
  fall:[{translate:'0 -14px',opacity:0},{translate:'0 4px',opacity:1},{translate:'0 -2px'},{translate:'0 0'}]
};
export function resetEffect(el) {
  el.getAnimations().filter(a=>a.id==='greeting').forEach(a=>a.cancel());
  el.querySelector('.bubble-fx')?.remove();
}
export function animateBubble(el,effect) {
  resetEffect(el);
  if(effect==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(effect==='shimmer'||effect==='ripple'){
    const fx=document.createElement('span');
    fx.className='bubble-fx '+effect;
    fx.setAttribute('aria-hidden','true');
    if(effect==='shimmer')for(let i=0;i<5;i++)fx.append(document.createElement('b'));
    el.append(fx);
    return;
  }
  const loop=effect==='drift'||effect==='bloom';
  el.animate(motion[effect],{id:'greeting',duration:loop?1330:effect==='swing'?900:540,iterations:loop?2:1,easing:'ease-out'});
}
