// Finnie is modeled facing +Z, with the flukes along -Z. All surfaces share
// one indexed mesh and one shader so the rig only needs one draw per frame.
const {PI,sin,cos}=Math;
const tau=PI*2;
const bell=x=>Math.exp(-x*x);
export const padding=1.39;
function ease(x){
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}
// Tail beats are slower during a glide. Apply pitch and yaw in the
// dolphin's local frame so steering doesn't reverse halfway into a roll.
export function swim3D(t,v,beat,cruise,wave,far,near,yaw,nod,small){
  const entry=ease((t-.26)/1.54),exit=ease((t-4.37)/1.48);
  const a=sin(PI*entry)**2,b=sin(PI*exit)**2;
  const s=sin(tau*entry),k=sin(tau*exit);
  let heading=-.145*cruise+.015*sin(.58*beat)+yaw*.36;
  let pitch=.021*cos(beat-.56)+nod*.32;
  const neutralBank=.034*sin(beat-.76);
  let bank=neutralBank;
  let steering=-.085*cruise+.036*sin(.51*beat+v.phase);
  let dx=0,dy=0,distance=0;
  const turn=v.trick;
  // Use signed whole turns, with zero angular velocity at the greeting.
  switch(turn){
    case 0: // corkscrew in
      bank+=tau*entry;pitch+=.13*s;distance=.075*a;dy=.077*s;
      break;
    case 1: // carve a widening S
      heading+=.133*s-.13*k;steering+=.20*(k-s);bank+=.42*(s-k);
      dy=.071*s;pitch+=.17*(a-b);distance=.13*b;
      break;
    case 2: // tuck into a turn and coast back out
      bank-=tau*entry;steering+=.26*a;heading+=.19*a;
      pitch+=.09*a;dx=.14*s;dy=-.095*a;distance=.29*a;
      break;
    case 3: // bank on arrival, barrel roll away
      bank+=.48*a-tau*exit;heading+=.22*a;dy=.073*a;pitch-=.11*s;
      break;
    case 4: // dip one shoulder and swing the tail to the other side
      bank-=.54*s+.27*k;pitch+=.19*s;steering+=.19*(s-k);
      heading+=.23*a;distance=.23*a+.09*b;dy=-.061*a;
      break;
    case 5: // a broad spiralling glide
      bank-=tau*entry;pitch-=.16*s;steering+=.14*s;
      heading+=.18*a;distance=.14*a;dy=-.062*s;
      break;
    case 6: // spiral away on a smaller arc
      bank+=tau*exit+.31*a-.24*b;heading+=.16*b;pitch+=.10*a;
      dx=-.10*k;distance=.29*b;dy=.077*s;steering-=.17*b;
      break;
    case 7: // weave in with two quick beats, straighten for the salute
      steering-=.22*sin(tau*entry*2);pitch+=.13*s;
      bank+=.46*s+.35*k;heading+=.12*k;dy=.062*s;
      break;
  }
  if(v.entrance==='top')pitch-=.135*(1-entry);
  if(v.exit==='top')pitch+=.14*exit;
  // Keep both shoulders in view even when banking and diving together.
  const tilt=Math.hypot(heading,pitch);
  const lean=1/Math.sqrt(1+(tilt/.133)**2);
  heading*=lean;
  pitch*=lean;
  const effort=.45+.55*cruise;
  const drive=beat-.55;
  const flapL=.042*sin(beat-.54)+.76*far-.22*cruise;
  const flapR=.031*cos(beat-.74)+.56*near+.11*cruise+.029*wave;
  const tail=.174*effort*sin(drive-1.21);
  const flukes=.29*effort*sin(drive-2.31);
  const size=(small ? .247 : 350/1392)*(1-distance-.113*sin(bank)**2);
  // Follow the center of mass rather than pivoting around the snout.
  const center=size*(-.603*cos(bank)+.29*sin(heading));
  dy+=.586*size*(sin(bank)-sin(neutralBank));
  return {
    dx,dy,turn:[heading,pitch,bank,.105*effort*sin(drive-1.41)],
    flap:[flapL,flapR,tail,flukes],
    bend:[steering,.118*effort*sin(drive),size,center]
  };
}

// Coordinates of the original 1536 × 1072 artwork in the bind camera.
// For each section: X, upper contour, lower contour, depth and half-thickness.
// The rings wrap all the way around the animal; no camera-facing planes.
const sections=[
  [ // melon, cheeks, abdomen and peduncle
    [222,570,570,166,0],[227,536,608,163,50],[238,517,640,152,93],
    [249,508,662,147,116],[282,426,707,129,179],[324,363,750,100,231],
    [360,328,787,79,266],[430,290,845,42,309],[501,277,889,15,333],
    [568,259,919,-15,350],[647,287,943,-63,340],[728,335,957,-131,297],
    [782,384,958,-182,255],[836,441,952,-242,212],[876,515,945,-299,178],
    [895,588,940,-330,155],[925,631,930,-372,143],[968,648,912,-426,127],
    [1025,642,880,-493,112],[1079,624,839,-558,96],[1134,594,781,-617,76],
    [1176,545,723,-665,62],[1208,507,664,-696,52],[1240,481,599,-726,39],
    [1257,511,566,-718,30],[1266,538,538,-711,0]
  ],
  [ // mushroom crown, rolled edge and pleated underside
    [101,358,358,-15,0],[107,332,389,-11,77],[118,311,418,-9,120],
    [137,289,446,-4,162],[142,267,451,4,174],[169,224,475,16,219],
    [191,207,494,26,254],[214,176,513,42,278],[239,155,525,57,306],
    [260,143,489,66,325],[313,117,389,83,376],[355,110,347,93,415],
    [395,119,320,96,447],[450,143,300,100,479],[484,136,289,107,487],
    [516,113,285,115,498],[568,98,310,117,510],[631,81,322,123,514],
    [667,77,322,121,509],[717,77,339,107,495],[762,92,368,79,480],
    [809,108,422,40,456],[867,151,533,-17,411],[886,170,605,-26,393],[903,193,636,-47,383],
    [927,224,644,-68,365],[960,288,641,-108,328],[1004,329,622,-147,263],
    [1046,389,583,-183,187],[1067,437,551,-201,124],[1076,476,515,-211,70],
    [1078,496,496,-216,0]
  ],
  [ // far flipper; its shoulder remains buried even at the top of a wave
    [78,574,574,-53,0],[83,558,602,-54,22],[101,545,642,-55,43],
    [127,544,674,-58,57],[177,552,720,-64,72],[229,571,746,-79,77],
    [291,596,764,-91,71],[350,623,768,-83,64],[404,655,743,-68,44],[432,692,692,-55,0]
  ],
  [ // near flipper
    [611,780,780,68,0],[636,767,798,142,34],[651,767,807,190,42],
    [659,766,829,224,49],[678,754,862,241,57],[711,748,907,256,74],
    [750,751,949,275,89],[799,766,976,298,91],[849,799,995,320,87],
    [897,850,1002,343,70],[936,917,996,359,41],[957,952,982,371,18],[960,969,969,373,0]
  ],
  [ // far and near flukes
    [1091,413,413,-878,0],[1096,371,451,-865,20],[1107,341,479,-850,39],
    [1128,319,508,-832,49],[1142,322,519,-823,51],[1162,351,535,-807,50],
    [1208,373,555,-773,42],[1248,403,523,-745,28],[1266,454,485,-730,18],[1269,486,486,-716,0]
  ],
  [
    [1169,553,553,-697,0],[1187,519,565,-686,21],[1220,474,586,-676,35],
    [1251,457,582,-663,44],[1294,421,575,-648,50],[1344,403,565,-632,55],
    [1396,395,539,-617,48],[1440,379,490,-604,37],[1463,372,445,-598,25],
    [1475,391,411,-596,9],[1476,401,401,-596,0]
  ]
];

function ring(rows,t){
  const i=Math.min(rows.length-2,Math.floor(t));
  const [a,b,c,d]=[rows[i-1]??rows[i],rows[i],rows[i+1],rows[i+2]??rows[i+1]];
  const f=t-i;
  return b.map((v,k)=>v+.5*f*((c[k]-a[k])+f*((2*a[k]-5*v+4*c[k]-d[k])+f*(3*(v-c[k])+d[k]-a[k]))));
}

export function geometry(){
  const vertices=[],indices=[];
  for(const [part,rows] of sections.entries()){
    const around=part<2?96:40;
    const length=(rows.length-1)*4;
    const start=vertices.length/6;
    for(let j=0;j<=length;j++){
      const [x,top,bottom,z0,depth]=ring(rows,j/4);
      for(let i=0;i<=around;i++){
        const angle=tau*i/around;
        const y=top+(bottom-top)*(.5-.5*cos(angle));
        const front=Math.max(0,sin(angle));
        let z=z0+depth*sin(angle);
        if(part===0){
          // Projecting onto actual contours keeps the muzzle above the cheek.
          const cheek=bell((x-677)/118)*bell((y-675)/96)+bell((x-277)/80)*bell((y-565)/102);
          const nose=bell((x-414)/145)*bell((y-520)/85);
          const mouth=bell((x-441)/91)*bell((y-619)/63);
          const eye=bell((x-658)/90)*bell((y-539)/82)+bell((x-335)/62)*bell((y-466)/80);
          z+=front*(50*cheek+95*nose-34*mouth+25*eye);
        }
        if(part===1){
          const spot=bell((x-680)/80)*bell((y-177)/55)+bell((x-946)/45)*bell((y-357)/58);
          z+=front*(21*spot+3*sin(x*.093)*Math.max(0,-cos(angle)));
        }
        vertices.push(x,y,z,part,sin(angle),cos(angle));
        if(i<around&&j<length){
          const k=start+j*(around+1)+i;
          indices.push(k,k+1,k+around+1,k+1,k+around+2,k+around+1);
        }
      }
    }
  }
  return [new Float32Array(vertices),new Uint16Array(indices)];
}

// Track the fluke hinge in the same articulated coordinate space as the mesh.
export function tailPoint({turn,flap,bend}){
  const [yaw,pitch,bank,counter]=turn;
  const [steer,bow,size,center]=bend;
  let x=1.88,y=.06,z=-2.03;
  const rot=(x,y,r)=>[x*cos(r)-y*sin(r),x*sin(r)+y*cos(r)];
  [y,z]=rot(y+.38,z+1.16,flap[2]);y-=.38;z-=1.16;
  [y,z]=rot(y+.28,z+.57,bow);y-=.28;z-=.57;
  [x,z]=rot(x-.43,z+.57,steer+counter);x+=.43;z-=.57;
  [y,z]=rot(y,z,-pitch);
  [x,z]=rot(x,z,-yaw);
  [x,y]=rot(x,y,bank);
  return [center+x*size,(24/350-y)*size];
}

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 info;
uniform vec4 angle;
uniform vec4 stroke;
uniform vec4 sway;
uniform float aspect;
out vec3 rest;
out vec3 pos;
out vec2 radial;
flat out int part;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  part=int(info.x+.5);
  rest=p;
  radial=info.yz;
  vec3 q=(p-vec3(557,560,0))*vec3(1,-1,1)/350.;
  if(part==2 || part==3){
    bool farFin=part==2;
    // Skin the flippers from a stationary, embedded shoulder out to the tip.
    vec3 root=farFin?vec3(-.73,-.31,-.20):vec3(.35,-.687,.68);
    float weight=farFin?1.-smoothstep(152.,303.,p.x):smoothstep(678.,821.,p.x);
    float swing=(farFin?-stroke.x:stroke.y)*weight;
    q-=root;
    q.xz=rot(-swing*.21)*q.xz;
    q.xy=rot(swing)*q.xy;
    q+=root;
  }
  if(part==0||part>=4){
    float a=smoothstep(690.,1120.,p.x),b=smoothstep(915.,1200.,p.x);
    if(part>=4){a=1.;b=1.;}
    vec3 tail=vec3(1.88,.06,-2.03);
    vec3 f=q-tail;
    float hinge=part>=4?1.:smoothstep(1175.,1240.,p.x);
    f.yz=rot(stroke.w*hinge)*f.yz;
    f.xy=rot(.44*stroke.w*hinge)*f.xy;
    q=tail+f;
    q.yz=vec2(-.38,-1.16)+rot(b*stroke.z)*(q.yz-vec2(-.38,-1.16));
    q.yz=vec2(-.28,-.57)+rot(a*sway.y)*(q.yz-vec2(-.28,-.57));
    q.xz=vec2(.43,-.57)+rot(a*sway.x+b*angle.w)*(q.xz-vec2(.43,-.57));
  }
  q.yz=rot(-angle.y)*q.yz;
  q.xz=rot(-angle.x)*q.xz;
  q.xy=rot(angle.z)*q.xy;
  pos=q;
  vec2 screen=q.xy*sway.z+vec2(sway.w,-24./350.*sway.z);
  gl_Position=vec4(screen*vec2(2./aspect,2.)/${padding},-q.z*.2,1.);
}`;

const fragment=`#version 300 es
precision highp float;
in vec3 rest;
in vec3 pos;
in vec2 radial;
flat in int part;
uniform sampler2D artwork;
uniform sampler2D regions;
out vec4 color;
float oval(vec2 uv,vec2 center,vec2 radius){
  return 1.-smoothstep(.95,1.05,length((uv-center)/radius));
}
void main(){
  vec2 uv=rest.xy/vec2(1536.,1072.);
  vec4 ref=texture(artwork,uv);
  vec3 cover=texture(regions,uv).rgb;
  // Masks select a material only. Cutting fragments here opens holes when
  // the fins lift and exposes a second silhouette behind the shoulder.
  float area=1.;
  if(part==0)area=1.-smoothstep(.005,.47,max(cover.b,cover.g));
  if(part==2)area=smoothstep(.51,.98,cover.b);
  if(part==3)area=smoothstep(.31,.68,cover.g);
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  vec3 r=normalize(cross(dFdx(rest*vec3(1,-1,1)),dFdy(rest*vec3(1,-1,1))));
  vec3 sun=normalize(vec3(-.38,.79,.45));
  float change=dot(n-r,sun);
  float key=dot(n,sun)*.5+.5;
  float rim=pow(1.-abs(n.z),3.);
  float belly=smoothstep(.5,.72,-radial.y);
  vec3 base=mix(vec3(.084,.47,.86),vec3(.93,.93,.91),belly);
  if(part==1){
    float spots=oval(rest.xy,vec2(680,176),vec2(83,55))+oval(rest.xy,vec2(926,309),vec2(47,68))
      +oval(rest.xy,vec2(337,171),vec2(76,47))+oval(rest.xy,vec2(514,122),vec2(40,30))
      +oval(rest.xy,vec2(192,293),vec2(34,56))+oval(rest.xy,vec2(829,156),vec2(42,31));
    base=mix(vec3(.94,.19,.22),vec3(1.,.91,.78),min(1.,spots));
    if(radial.y<-.27)base=vec3(.96,.83,.73)*(.92+.05*cos(rest.x*.105));
  }else if(part>=2){
    base=mix(vec3(.12,.55,.96),vec3(.42,.8,1.),.52*key+belly*.39);
  }

  vec3 shaded=base*(vec3(.52,.56,.66)+vec3(.63,.57,.47)*key);
  shaded+=vec3(.18,.38,.44)*rim*(.31+.69*key);
  if(part==0 && max(cover.g,cover.b)>0.){
    // Continue the curved blue/ivory boundary behind the near flipper.
    // Light falls off towards the tail and at the shoulder socket.
    float x=rest.x-735.;
    float edge=750.+.95*x-.0019*x*x;
    float ivory=smoothstep(-6.,7.,rest.y-edge);
    float side=smoothstep(650.,950.,rest.x);
    float bottom=smoothstep(847.,961.,rest.y);
    vec3 chest=mix(vec3(.625,.68,.78),vec3(.56,.565,.58),smoothstep(720.,817.,rest.y));
    chest+=bottom*vec3(-.05,.04,.04);
    vec3 white=mix(chest,vec3(.34,.526,.65)+bottom*vec3(.12,.09,0.),side);
    vec3 blue=mix(vec3(.02,.39,.74),vec3(.01,.35,.655),smoothstep(755.,863.,rest.y));
    vec2 joint=(rest.xy-vec2(696.,802.))/vec2(84.,74.);
    float occlusion=1.-.18*exp(-dot(joint,joint));
    vec3 skin=mix(blue,white,ivory)*occlusion;
    if(cover.b>0.)skin=mix(vec3(.96,.93,.95),vec3(.736,.744,.775),smoothstep(565.,788.,rest.y));
    shaded=skin*(1.+.22*change);
  }else if(part==2||part==3){
    float light=smoothstep(-.8,1.,radial.y);
    vec3 upper=part==2?vec3(.31,.68,.98):vec3(.16,.52,.88);
    shaded=mix(vec3(.13,.345,.58),upper,light)*(1.+.22*change);
  }
  // The supplied view is the bind-pose texture. Only the unseen side and
  // occluded joints use reconstructed materials.
  float visible=smoothstep(-.38,-.09,radial.x);
  vec3 original=ref.rgb*(1.+.26*change);
  color=vec4(mix(shaded,original,area*visible*smoothstep(.02,.84,ref.a)),1.);
}`;

// Occlusion contours are defined in the source camera, independently of the
// animated pose. The same masks work for every camera angle.
function coverage(){
  const map=document.createElement('canvas');
  map.width=1536;map.height=1072;
  const c=map.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,map.width,map.height);
  // Feather the seam in bind space once, before any fin motion.
  c.filter='blur(9px)';
  c.fillStyle='lime';
  c.fill(new Path2D('M656 792 C661 733 730 734 809 771 Q876 805 944 926L990 1030H798 L757 958 C719 928 659 864 656 792Z'));
  c.fillStyle='blue';
  c.fill(new Path2D('M50 520L222 567C220 625 270 703 344 769L352 793L45 729Z'));
  return map;
}

export function createDolphin(canvas,sheet,expressionPainter){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,vertex);
  compile(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const [v,i]=geometry();
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW);
  for(let k=0;k<2;k++){
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,k*12);
  }
  const [angle,stroke,sway,aspect]=['angle','stroke','sway','aspect'].map(name=>gl.getUniformLocation(program,name));
  function texture(name,unit,source){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.uniform1i(gl.getUniformLocation(program,name),unit);
  }
  texture('regions',1,coverage());
  // Extend edge texels under the silhouette so turning a rounded surface
  // never samples transparent black along its rim.
  const padded=document.createElement('canvas');
  padded.width=sheet.width; padded.height=sheet.height;
  const ctx=padded.getContext('2d');
  ctx.filter='blur(8px)';
  ctx.drawImage(sheet,0,0);
  ctx.filter='none';
  ctx.drawImage(sheet,0,0);
  texture('artwork',0,padded);
  const paint=expressionPainter(sheet,(patch,x,y)=>{
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,patch);
  });
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const count=i.length;
  return ({turn,flap,bend,face})=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4fv(angle,turn); gl.uniform4fv(stroke,flap);gl.uniform4fv(sway,bend);
    paint(face);
    gl.uniform1f(aspect,canvas.width/canvas.height);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  };
}
