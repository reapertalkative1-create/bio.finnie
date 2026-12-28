// The dolphin speaks for about 2.7 seconds. Entrances settle early to
// leave the message readable. Only one effect is instantiated per visit.
const enter=(name,duration,...poses)=>[name,duration,poses.concat('none').map((transform,i)=>({
  transform,opacity:i===0?0:1
}))];
const dance=(name,duration,...poses)=>[name,duration,['none',...poses,'none'].map(transform=>({transform}))];
const flip=(name,axis,angle,origin)=>[name,735,[angle,-angle*.15,angle*.045,0].map((a,i)=>({
  transformOrigin:origin,transform:'perspective(420px) rotate'+axis+'('+a+'deg)',opacity:i?1:0
}))];
const reveal=(name,from,to='inset(-40% -24%)')=>[name,625,[{clipPath:from,opacity:.3},{clipPath:to,opacity:1}]];
const light=(name,...filters)=>[name,1900,['none',...filters,'none'].map(filter=>({filter}))];
const sparks=(name,kind,shape,count,palette)=>[name,kind,{shape,count,palette}];
const outline=(name,kind,stroke,count)=>[name,kind,{stroke,count}];

export const moves={
  'Nảy & co giãn':{
    mochiHop:enter('Nảy mochi',720,'translateY(12px) scale(.65,.44)','translateY(-8px) scale(.96,1.08)','scale(1.04,.87)','translateY(-3px)'),
    softLand:enter('Đáp êm',650,'translateY(-22px) scale(.94)','translateY(4px) scale(1.03,.81)','scale(.99,1.04)'),
    gum:enter('Kéo kẹo',760,'scale(.12,.65)','scale(1.06,.8)','scale(.86,1.08)','scale(1.02,.96)'),
    balloon:enter('Bơm phồng',800,'scale(.12)','scale(.65,.74)','scale(.89,1.04)','scale(1.05,.98)'),
    bean:enter('Hạt đậu',680,'rotate(-18deg) scale(.3)','rotate(5deg) scale(1.03)','rotate(-2deg) scale(.95)'),
    jack:enter('Hộp lò xo',790,'translateY(9px) scaleY(.03)','translateY(-9px) scaleY(1.3)','translateY(3px) scaleY(.86)','scaleY(1.09)'),
    jellyWiggle:dance('Thạch rung',1130,'skewX(10deg) scaleY(.89)','skewX(-9deg) scaleY(1.09)','skewX(6deg)','skewX(-3deg)'),
    heartBeat:dance('Nhịp tim',1550,'scale(1.055)','scale(.97)','scale(1.055)','scale(.99)','scale(1)','scale(1.02)'),
    skipping:dance('Nhảy dây',1500,'translateY(-9px)','scale(1.03,.89)','translateY(-13px)','scale(1.04,.9)','translateY(-5px)'),
    pillow:dance('Gối mềm',1800,'scale(1.035,.8)','scale(.95,1.11)','scale(1.02,.91)','scale(.98,1.02)')
  },
  'Đường bay':{
    sailLeft:enter('Buồm trái',700,'translate(-17px,8px) skewX(18deg) scale(.72)','translate(6px,-3px) skewX(-5deg)','translateX(-2px)'),
    sailRight:enter('Buồm phải',700,'translate(17px,8px) skewX(-18deg) scale(.72)','translate(-6px,-3px) skewX(5deg)','translateX(2px)'),
    paperPlane:enter('Máy bay giấy',810,'translate(-18px,-15px) rotate(12deg) scale(.4)','translate(5px,6px) rotate(-6deg)','translate(8px,-2px) rotate(-2deg)'),
    cometTrail:enter('Đuôi sao',660,'translate(16px,-18px) rotate(-13deg) scale(.26)','translate(-6px,5px) rotate(3deg) scale(.93)'),
    boomerang:enter('Bật trở lại',870,'translateX(17px) rotate(15deg) scale(.5)','translate(-10px,-9px) rotate(-7deg)','translate(-5px,4px) rotate(3deg)'),
    leafFall:enter('Lá rơi',990,'translate(4px,-15px) rotate(9deg) scale(.68)','translate(-9px,-9px) rotate(-5deg)','translate(6px,-3px) rotate(4deg)'),
    zigzag:enter('Chữ Z',820,'translate(-15px,-15px) scale(.55)','translate(10px,-10px) scale(.8)','translate(-7px,2px) scale(.94)'),
    smallWhirl:enter('Xoáy nhỏ',840,'rotate(-84deg) scale(.1)','translate(7px,-4px) rotate(-24deg) scale(.67)','rotate(6deg) scale(1.03)'),
    parachute:enter('Mở dù',920,'translateY(-21px) scale(.4,.95)','translateY(-10px) scale(1.04,.7)','translate(-4px,-6px) rotate(3deg)','translate(3px,-3px) rotate(-2deg)'),
    glide:enter('Trượt băng',850,'translateX(-17px) scaleX(.55)','translateX(8px) scaleX(1.02)','translateX(5px) skew(-4deg)')
  },
  'Dưới nước':{
    loop8:dance('Số tám',2340,'translate(-6px,-6px)','translateX(-9px)','translate(-5px,6px)','translate(0,0)','translate(5px,-6px)','translateX(9px)','translate(6px,6px)'),
    whirlpool:dance('Vòng xoáy',2200,'translate(8px,-4px) rotate(3deg)','translate(4px,5px) rotate(4deg)','translate(-6px,4px)','translate(-9px,-5px) rotate(-4deg)','translateY(-7px)'),
    finWave:dance('Vẫy vây',1640,'rotate(-6deg) skewX(-5deg)','rotate(4deg) skewX(8deg)','rotate(-4deg) skewX(-5deg)','rotate(2deg)'),
    seaSwing:dance('Võng biển',2260,'translate(-8px,-6px) rotate(-4deg)','translateY(3px)','translate(8px,-6px) rotate(4deg)'),
    breathing:dance('Hít thở',2360,'translateY(-4px) scale(1.033)','translateY(-6px) scale(1.042)','translateY(-2px) scale(.99)'),
    tideFlow:dance('Thủy triều',2150,'translateX(9px) scaleX(.96)','translateX(5px) scaleX(1.02)','translateX(-10px) scaleX(.96)'),
    swimDive:dance('Cá lặn',1820,'translate(-4px,-6px) rotate(5deg)','translate(7px,8px) scale(.84)','translate(8px,-3px) rotate(-6deg)'),
    rocking:dance('Thuyền nhỏ',2010,'rotate(-4deg) translateY(3px)','translateY(-7px)','rotate(4deg) translateY(3px)','translateY(-4px)'),
    bellPulse:dance('Sứa bơi',1930,'scale(1.04,.79)','translateY(-9px) scale(.94,1.12)','translateY(-5px) scale(1.02,.88)','translateY(-12px) scale(.97,1.05)'),
    bubblesUp:enter('Bọt nổi',980,'translateY(21px) scale(.54)','translate(8px,10px) scale(.75)','translate(-4px,1px) scale(.94)','translate(3px,-5px) scale(1.02)')
  },
  'Gấp & lật':{
    doorL:flip('Cửa bên trái','Y',-82,'left center'),
    doorR:flip('Cửa bên phải','Y',82,'right center'),
    flipUp:flip('Lật từ dưới','X',-86,'center bottom'),
    flipDown:flip('Lật từ trên','X',86,'center top'),
    sign:flip('Biển treo','Z',-16,'15% 0%'),
    handFan:flip('Xòe quạt','Z',19,'94% 96%'),
    swivel:enter('Xoay trục',770,'perspective(380px) rotateY(88deg) scale(.56)','perspective(380px) rotateY(-24deg)','perspective(380px) rotateY(9deg)'),
    origami:enter('Gấp giấy',880,'perspective(360px) rotate3d(1,1,0,88deg) scale(.38)','perspective(360px) rotate3d(1,1,0,-22deg) scale(.89)','perspective(360px) rotate3d(1,1,0,5deg)'),
    book:enter('Mở sách',720,'scaleX(.08) skewY(-10deg)','scaleX(.75) skewY(-6deg)','scaleX(1.01) skewY(2deg)'),
    flipCard:dance('Thẻ 3D',2150,'perspective(440px) rotateY(-21deg) rotateX(11deg)','perspective(440px) rotateX(-15deg)','perspective(440px) rotateY(21deg) rotateX(11deg)')
  },
  'Hé mở':{
    wipeL:reveal('Kéo từ trái','inset(-40% 100% -40% -24%)'),
    wipeR:reveal('Kéo từ phải','inset(-40% -24% -40% 100%)'),
    curtain:reveal('Mở rèm','inset(-40% 50%)'),
    slit:reveal('Khe sáng','inset(50% -24%)'),
    iris:reveal('Ống kính','circle(0% at 50% 50%)','circle(130% at 50% 50%)'),
    diagonal:reveal('Cắt chéo','polygon(-30% -50%,0 -50%,-50% 150%,-60% 150%)','polygon(-30% -50%,180% -50%,130% 150%,-60% 150%)'),
    rhombus:reveal('Kim cương','polygon(50% 50%,50% 50%,50% 50%,50% 50%)','polygon(50% -165%,230% 50%,50% 265%,-130% 50%)'),
    fountain:reveal('Suối phun','ellipse(0% 0% at 50% 100%)','ellipse(118% 210% at 50% 100%)'),
    theater:reveal('Màn nhung','inset(-45% -25% 100%)'),
    roundBox:reveal('Ô cửa tròn','inset(50% 50% round 45%)','inset(-45% -28% round 8%)')
  },
  'Ánh sáng':{
    cotton:light('Hào quang','drop-shadow(0 0 3px white)','drop-shadow(0 0 9px white) drop-shadow(0 0 5px var(--bubble-accent))'),
    candyGlow:light('Sương hồng','drop-shadow(-5px 3px 5px #ff7baf)','drop-shadow(6px -4px 6px #ffd0a5)'),
    neonWave:light('Neon đôi','drop-shadow(4px -2px 0 #40eaff) drop-shadow(-4px 2px 0 #fc6ccc)','drop-shadow(-3px -1px 3px #40eaff) drop-shadow(3px 1px 3px #fc6ccc)'),
    undersea:light('Phát quang','drop-shadow(0 5px 8px #24f6f6)','drop-shadow(0 -4px 6px #4695ff)'),
    magicTint:['Đổi sắc',1900,[{filter:'hue-rotate(0deg)'},{filter:'hue-rotate(360deg)'}]],
    watercolor:light('Màu nước','saturate(.33) brightness(1.08)','saturate(1.85)'),
    warmFilm:light('Phim cổ','sepia(.95) drop-shadow(2px 4px 3px #ffad54)','sepia(.55) contrast(1.28)'),
    coldStars:light('Trăng bạc','grayscale(1) drop-shadow(0 0 6px #fff)','grayscale(.5) drop-shadow(0 0 8px #86b7ff)'),
    outlined:light('In nổi','drop-shadow(0 1px 0 var(--bubble-accent)) drop-shadow(0 3px 0 var(--bubble-accent))','drop-shadow(4px 2px 0 var(--bubble-accent))'),
    spinLight:light('Đèn xoay','drop-shadow(-7px 0 4px #ffdf75)','drop-shadow(0 -6px 5px #ffc78c)','drop-shadow(7px 0 4px #fff1b5)','drop-shadow(0 6px 5px #ffe068)')
  },
  'Pháo hoa':{
    brightPop:sparks('Sao bung','burst','spark',12,'gold'),
    sugarPop:sparks('Cốm màu','spray','dash',16,'candy'),
    silkPetal:sparks('Cánh đào','breeze','petal',12,'pink'),
    bubbles:sparks('Bong bóng xà phòng','float','ring',11,'ocean'),
    twinPop:sparks('Pháo đôi','twins','dot',16,'sunset'),
    colorRain:sparks('Mưa giấy','rain','tile',14,'candy'),
    lotusBloom:sparks('Sen nở','fan','petal',11,'pink'),
    sparkTop:sparks('Tia nắng','fan','ray',13,'gold'),
    fireflies:sparks('Đom đóm','twinkle','glow',10,'lemon'),
    seaSplash:sparks('Nước bắn','spray','drop',14,'ocean')
  },
  'Quỹ đạo':{
    solarOrbit:sparks('Vệ tinh','orbit','glow',4,'gold'),
    cometSpin:sparks('Sao đuổi','train','spark',9,'ice'),
    doubleArc:sparks('Sao đôi','counter','spark',2,'gold'),
    dustMoon:sparks('Vành trăng','orbit','dot',15,'ice'),
    coralSpin:sparks('Rạn xoay','counter','ring',6,'pink'),
    shooting:sparks('Vệt sao','train','dot',13,'sunset'),
    spinRibbon:sparks('Dải lụa','braid','dash',12,'candy'),
    helix:sparks('Xoắn kép','braid','dot',14,'ocean'),
    clock:sparks('Kim giờ','chase','ray',16,'gold'),
    echoRing:sparks('Ngọc chạy','chase','ring',12,'mint')
  },
  'Nhịp viền':{
    sonar: outline('Sóng âm','pulse','solid',3),
    coin: outline('Xu vàng','coin','double',2),
    radar: outline('Ra đa','inward','dashed',2),
    heartRing: outline('Nhịp đôi','heartbeat','solid',2),
    orbitLine: outline('Nét quỹ đạo','spin','dotted',2),
    dashedLight: outline('Chỉ khâu','stitch','dashed',1),
    scanLine: outline('Vẽ đường viền','trace','solid',1),
    echoEdge: outline('Dư âm','echo','solid',3),
    prismEdge: outline('Tách màu','split','solid',2),
    tunnel: outline('Đường hầm','inward','double',3)
  },
  'Thiên nhiên':{
    snowDrift:sparks('Tuyết bay','rain','spark',10,'ice'),
    pollen:sparks('Phấn hoa','float','glow',12,'gold'),
    leaves:sparks('Gió thu','breeze','leaf',9,'sunset'),
    rain:sparks('Mưa rào','rain','ray',14,'ocean'),
    snowballs:sparks('Tuyết tròn','sides','dot',12,'ice'),
    petals:sparks('Lốc hoa','orbit','petal',10,'pink'),
    grass:sparks('Chồi biếc','sprout','leaf',8,'mint'),
    fire:sparks('Đốm lửa','float','drop',11,'sunset'),
    magicRain:sparks('Bụi tiên','twinkle','spark',14,'candy'),
    glint:sparks('Giọt sương','sides','drop',10,'mint')
  }
};

const lookup=Object.assign({},...Object.values(moves));
const palettes={
  gold:['#ffa935','#ffe383','#fffae0'],candy:['#fd73b3','#72e1fd','#ffdc54','#b6a1ff'],
  mint:['#4deba1','#a3f084','#dffff3'],sunset:['#ff7e69','#ffcc66','#ff9847'],
  pink:['#ff9fc1','#ffdded','#ff78ae'],ocean:['#45ddeb','#76bfff','#e7ffff'],
  ice:['#d9ffff','#fff','#89eaff'],lemon:['#ebff7a','#f6ffcf','#aefaaa']
};
const path=(kind,i,n)=>{
  // Coordinates are normalized to the live size, including multi-line phrases.
  const t=i/n, sign=i%2?1:-1, r=(i*7%13)/13, a=2*Math.PI*t;
  const edge=(angle,d=1)=>[50+53*d*Math.cos(angle),50+66*d*Math.sin(angle)];
  const fan=(t,d)=>[50+49*d*Math.sin((t-.5)*2.6),-2-53*d*Math.cos((t-.5)*2.6)];
  switch(kind){
    case 'burst':return [edge(a,.97),edge(a,1.18),edge(a,1.33)];
    case 'fan':return [fan(t,.15),fan(t,.73),fan(t,1.13)];
    case 'twins':return [[50+sign*45,6],[50+sign*52+12*Math.cos(2*a),12+41*Math.sin(2*a)],[50+sign*55+21*Math.cos(2*a),16+60*Math.sin(2*a)]];
    case 'spray':return [[50+sign*40,20],[50+sign*(40+r*11),-14-r*34],[50+sign*(53+13*r),-18],[50+sign*(58+r*12),45+35*r]];
    case 'twinkle':return [edge(a),edge(a+.1,1.07),edge(a+.24,1.11)];
    case 'float':return [[10+81*t,5],[11+81*t+sign*7,-17],[12+78*t,-32-r*36]];
    case 'rain':return [[100*t,-54],[96*t+6,-22],[92*t+8,1]];
    case 'breeze':return [[102*t-22,-12],[102*t-5,-21-r*12],[100*t+14,0]];
    case 'sides':return [[50+sign*(54+r*6),-18],[50+sign*51,43],[50+sign*(58+r*7),110]];
    case 'sprout':return [[8+90*t,103],[9+90*t,115],[8+90*t+sign*6,129]];
    case 'chase':return [edge(a),edge(a,1.12),edge(a,1.03)];
    default:return Array.from({length:25},(_,j)=>{
      const phase=kind==='train'?-.085*i:a;
      const step=j*Math.PI/12*(kind==='counter'?sign:1);
      return edge(phase+step,kind==='braid'?1.06+.065*sign*Math.sin(step*4):1.025);
    });
  }
};
function particles(layer,kind,{shape,count,palette}){
  const colors=palettes[palette];
  const {clientWidth:w,clientHeight:h}=layer;
  for(let i=0;i<count;i++){
    const item=document.createElement('b');
    item.className='spark-'+shape;
    item.style.color=colors[i%colors.length];
    layer.append(item);
    const points=path(kind,i,count),loop=points.length>10;
    const size=kind==='train'?1.18-i/count:.75+(i%4)*.13;
    const frames=points.map(([x,y],j)=>{
      const t=j/(points.length-1),fade=loop?Math.min(1,8*t,8*(1-t)):Math.sin(t*Math.PI);
      const spin=shape==='ray'&&kind==='rain'?14:shape==='drop'?0:kind==='fan'?(i/count-.5)*150:i*47+t*185;
      return {opacity:Math.max(0,fade),
        transform:'translate('+(x*w/100)+'px,'+(y*h/100)+'px) translate(-50%,-50%) rotate('+spin+'deg) scale('+size*(.26+.74*fade)+')'};
    });
    const stagger=kind==='chase'?88:kind==='twinkle'?91:kind==='twins'||kind==='burst'||kind==='fan'?9:54;
    item.animate(frames,{duration:loop?2100:kind==='chase'?780:1070,delay:loop?0:i*stagger,easing:loop?'linear':'ease-out',fill:'both'});
  }
}
function outlines(layer,kind,{stroke,count}){
  for(let i=0;i<count;i++){
    const line=document.createElement('b');
    layer.append(line);
    line.className='echo-line';
    if(stroke==='double')line.style.borderWidth='4px';
    line.style.borderStyle=stroke;
    line.style.borderColor=kind==='coin'?'#ffcd56':kind==='split'?(i?'#fe89b6':'#5ae9fe'):'var(--a)';
    const sign=i%2?1:-1;
    const frames={
      pulse:[{inset:'0px',opacity:0},{inset:'-4px',opacity:.9},{inset:'-17px',opacity:0}],
      coin:[{inset:'-2px',opacity:0},{inset:'-7px',opacity:1},{inset:'-6px',opacity:.55},{inset:'-11px',opacity:0}],
      inward:[{inset:'-18px',opacity:0},{inset:'-10px',opacity:.95},{inset:'0px',opacity:0}],
      heartbeat:[0,7,2,10,4,0].map(n=>({inset:-n+'px',opacity:n/10})),
      spin:[0,1,-1,0].map((n,j)=>({transform:'rotate('+n*sign*6+'deg)',inset:-(i+1)*5+'px',opacity:(j===1||j===2) ? .92 : 0})),
      stitch:[0,1,2,3,4].map(n=>({inset:'-6px',borderRadius:12+5*n+'px',opacity:Math.sin(n*Math.PI/4)})),
      trace:['0 100% 95% 0','0 0 95% 0','0 0 0 0','0 0 0 0'].map((s,j)=>({clipPath:'inset('+s+')',inset:'-6px',opacity:j===3?0:1})),
      echo:[0,1,2].map(n=>({transform:'translate('+n*5+'px,'+n*6+'px)',opacity:n===1 ? .72 : 0})),
      split:[0,1,2,3,4].map(n=>({transform:'translateX('+Math.sin(n*Math.PI/2)*sign*8+'px)',opacity:n%2 ? .95 : 0}))
    }[kind];
    line.animate(frames,{duration:count===1?1800:1340,delay:i*305,fill:'both',easing:'ease-in-out'});
  }
}
export function playMotion(el,id){
  if(!Object.hasOwn(lookup,id))return false;
  const [,type,data]=lookup[id];
  if(typeof type==='number'){
    el.animate(data,{id:'greeting',duration:type,easing:type>1100?'ease-in-out':'ease-out'});
  }else{
    const layer=document.createElement('span');
    layer.className='bubble-fx chibi-fx';
    layer.setAttribute('aria-hidden','true');
    el.append(layer);
    if(data.shape)particles(layer,type,data);
    else outlines(layer,type,data);
  }
  return true;
}
