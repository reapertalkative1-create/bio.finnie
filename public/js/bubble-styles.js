import {collections} from './chibi-styles.js';
import {moves, playMotion} from './greeting-effects.js';
// Shared catalog for the admin, the homepage and the settings validator.
// Each preset supplies its own ink, background and accent until overridden.
export const designs = {
  classic: ['Cơ bản','ffffff','142230','c7dce9'],
  pearl: ['Ngọc trai','f6fdff','0d4d68','84e6ed'],
  lagoon: ['Đầm xanh','066380','ffffff','47f7e5'],
  coral: ['San hô','fff0ea','902c41','fc766e'],
  night: ['Trăng non','182951','fff5d7','ffdb76'],
  candy: ['Kẹo ngọt','ffe4f2','791446','ef66a4'],
  comic: ['Truyện tranh','ffe577','261946','261946'],
  leaf: ['Lá non','d5fbe5','124a3e','239c70'],
  cloud: ['Mây bông','ffffff','3b4d83','b6ccff'],
  neon: ['Neon','111b41','ccffff','41fce7'],
  stamp: ['Bưu thiếp','fff8e7','75402b','c97946'],
  royal: ['Hoàng gia','53297c','fff4d1','ffda83'],
  ice: ['Băng lam','e3f5ff','08468b','46b0fa'],
  sunset: ['Hoàng hôn','ffcd94','68203e','fa7196'],
  orbit: ['Quỹ đạo','24205f','faf8ff','c6a2ff'],
  note: ['Ghi chú','fff4b0','694308','f1b840'],
  pixel: ['Điểm ảnh','c7ffe9','15454f','167275'],
  ribbon: ['Ruy băng','ad2953','ffffff','ffb8c1'],
  petal: ['Cánh hoa','f8e8ff','61257f','b669dc'],
  ocean: ['Sóng biển','ccfafa','174465','1eb5c4'],
  music: ['Giai điệu','ffe6ee','622055','bf4298'],
  comet: ['Sao băng','174483','ffffff','81d6ff'],
  ink: ['Nét mực','faf7ed','24334b','293750'],
  flame: ['Rực rỡ','bd3b18','fff8df','ffcd4d']
};
export const effects = {
  none:'Tĩnh', pop:'Bật nảy', drift:'Bồng bềnh', shimmer:'Lấp lánh',
  ripple:'Gợn sóng', swing:'Đung đưa', rise:'Nổi lên', zoom:'Phóng gần',
  turn:'Lật mở', wave:'Lướt sóng', bloom:'Tỏa sáng', spring:'Co giãn', fall:'Thả nhẹ'
};
export const designGroups={'Mẫu gốc':Object.keys(designs)};
export const effectGroups={'Cơ bản':Object.keys(effects)};
for(const [name,group] of Object.entries(collections)){
  designGroups[name]=Object.keys(group);
  Object.assign(designs,group);
}
for(const [name,group] of Object.entries(moves)){
  effectGroups[name]=Object.keys(group);
  for(const [id,entry] of Object.entries(group))effects[id]=entry[0];
}

// The stored text stays editable. Strip complete emoji sequences, including
// keycaps, flags and joined families, without losing numbers or accents.
export function greetingText(text){
  return text.replace(/[0-9#*]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0E\uFE0F\u{E0020}-\u{E007F}]/gu,'')
    .replace(/\s+([,.!?…])/gu,'$1').replace(/\s+/gu,' ').trim();
}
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
export function decorate(el,style) {
  const {design,colors}=style;
  el.dataset.design=design;
  el.toggleAttribute('data-custom',!!Object.keys(colors).length);
  for(const [key,value] of Object.entries(colorsFor(style))) el.style.setProperty('--bubble-'+key,value);
  const [,,,,frame,trim,print,tail]=designs[design];
  el.querySelector('.bubble-trim')?.remove();
  for(const [key,value] of Object.entries({frame,trim,print,tail})){
    if(value)el.dataset[key]=value;
    else delete el.dataset[key];
  }
  if(trim && trim!=='none'){
    const edge=document.createElement('span');
    edge.className='bubble-trim';
    edge.setAttribute('aria-hidden','true');
    el.prepend(edge);
  }
}
// Keep the positioning translate independent of the animated transform.
const motion={
  pop:[{scale:.45,opacity:0},{scale:1.09,opacity:1},{scale:.96},{scale:1}],
  drift:[{transform:'translate(0,2px)'},{transform:'translate(0,-5px)'},{transform:'translate(0,2px)'}],
  swing:[{rotate:'0deg'},{rotate:'-5deg'},{rotate:'4deg'},{rotate:'-2deg'},{rotate:'0deg'}],
  rise:[{transform:'translate(0,18px)',opacity:0},{transform:'translate(0,-3px)',opacity:1},{transform:'translate(0,0)'}],
  zoom:[{scale:.63,filter:'blur(6px)',opacity:0},{scale:1,filter:'blur(0)',opacity:1}],
  turn:[{rotate:'x -88deg',opacity:0},{rotate:'x 18deg',opacity:1},{rotate:'x 0deg'}],
  wave:[{transform:'translate(-18px,7px)',rotate:'-6deg',opacity:0},{transform:'translate(3px,-5px)',rotate:'3deg',opacity:1},{transform:'translate(0,0)',rotate:'0deg'}],
  bloom:[{filter:'drop-shadow(0 0 0 transparent)'},{filter:'drop-shadow(0 0 10px var(--bubble-accent))'},{filter:'drop-shadow(0 0 0 transparent)'}],
  spring:[{scale:'.45 1.1',opacity:0},{scale:'1.07 .89',opacity:1},{scale:'.96 1.06'},{scale:1}],
  fall:[{transform:'translate(0,-14px)',opacity:0},{transform:'translate(0,4px)',opacity:1},{transform:'translate(0,-2px)'},{transform:'translate(0,0)'}]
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
  if(playMotion(el,effect))return;
  const loop=effect==='drift'||effect==='bloom';
  el.animate(motion[effect],{id:'greeting',duration:loop?1330:effect==='swing'?900:540,iterations:loop?2:1,easing:'ease-out'});
}
