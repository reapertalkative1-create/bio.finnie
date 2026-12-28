// Finnie is modeled facing +Z, with the flukes along -Z. All surfaces share
// one indexed mesh and one shader so the rig only needs one draw per frame.
const {PI,sin,cos,exp,abs}=Math;
const tau=PI*2, bell=x=>exp(-x*x);
export const padding=1.39;
function ease(x){
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}
// Tail beats are slower during a glide. Rolls turn around the longitudinal
// axis, while the banking and steering joints are phased along the spine.
export function swim3D(t,v,beat,cruise,wave,far,near,yaw,nod,small){
  const entry=ease((t-.26)/1.54),exit=ease((t-4.37)/1.48);
  const a=sin(PI*entry)**2,b=sin(PI*exit)**2;
  const s=sin(tau*entry),k=sin(tau*exit);
  let heading=-.425-.69*cruise+.048*sin(.58*beat)+yaw*.64;
  let pitch=.075+.074*cos(beat-.56)+nod*.53;
  let bank=-.136+.045*sin(beat-.76);
  let steering=.40-.41*cruise+.064*sin(.51*beat+v.phase);
  let dx=0,dy=0,distance=0;
  const turn=v.trick;
  // Use signed whole turns, with zero angular velocity at the greeting.
  switch(turn){
    case 0: // corkscrew in
      bank+=tau*entry;pitch+=.13*s;distance=.075*a;dy=.077*s;
      break;
    case 1: // carve a widening S
      heading+=.39*s-.33*k;steering+=.29*(k-s);bank+=.42*(s-k);
      dy=.071*s;pitch+=.17*(a-b);distance=.13*b;
      break;
    case 2: // tuck into a turn and coast back out
      heading-=tau*entry;steering+=.47*a;bank+=.21*s;
      pitch+=.14*a;dx=.074*s;dy=-.068*a;distance=.16*a;
      break;
    case 3: // bank on arrival, barrel roll away
      bank+=.48*a-tau*exit;heading+=.22*a;dy=.073*a;pitch-=.11*s;
      break;
    case 4: // dip one shoulder and swing the tail to the other side
      bank-=.54*s+.27*k;pitch+=.19*s;steering+=.35*(s-k);
      heading+=.23*a;distance=.23*a+.09*b;dy=-.061*a;
      break;
    case 5: // a broad spiralling glide
      bank-=tau*entry;pitch-=.16*s;steering+=.14*s;
      heading+=.18*a;distance=.14*a;dy=-.062*s;
      break;
    case 6: // turn away from the camera
      heading+=tau*exit;bank+=.31*a-.34*b;pitch+=.16*a;
      dx=-.08*k;distance=.21*b;dy=.077*s;steering-=.42*b;
      break;
    case 7: // weave in with two quick beats, straighten for the salute
      steering-=.22*sin(tau*entry*2);pitch+=.13*s;
      bank+=.46*s+.35*k;heading+=.28*k;dy=.062*s;
      break;
  }
  if(v.entrance==='top')pitch-=.31*(1-entry);
  if(v.exit==='top')pitch+=.26*exit;
  const effort=.45+.55*cruise;
  const drive=beat-.55;
  const flapL=.06+.085*sin(beat-.54)+.85*far-.28*cruise;
  const flapR=-.67+.112*cos(beat-.74)+near+.36*cruise+.06*wave;
  const tail=.16+.265*effort*sin(drive-1.21);
  const flukes=.25+.44*effort*sin(drive-2.31);
  const size=(small ? .25 : .265)*(1-distance);
  const center=size*.89*sin(heading);
  return {
    dx,dy,turn:[heading,pitch,bank,.114*sin(drive-1.41)+.088*(1-cruise)],
    flap:[flapL,flapR,tail,flukes],
    bend:[steering,.033+.165*effort*sin(drive),size,center]
  };
}

// Project the tail joint into the banner for the wake, including full turns.
export function tailPoint(pose){
  const [yaw,pitch,bank,counter]=pose.turn;
  const [steer,bow,size,center]=pose.bend;
  let x=0,y=.24,z=-2.54;
  const rotate=(a,b,t)=>[a*cos(t)-b*sin(t),a*sin(t)+b*cos(t)];
  [y,z]=rotate(y+.17,z+1.37,pose.flap[2]);y-=.17;z-=1.37;
  [y,z]=rotate(y,z+.35,bow);z-=.35;
  [x,z]=rotate(x,z+.45,steer+counter);z-=.45;
  [x,y]=rotate(x,y,bank);
  [y,z]=rotate(y,z,-pitch);
  [x,z]=rotate(x,z,-yaw);
  const projected=size/(1-z*.049);
  return [center+x*projected,.034-y*projected];
}

function geometry(){
  const vertices=[],indices=[];
  // Keep the local coordinates for facial shading independent of the pose.
  function surface(part,cols,rows,point,reverse=false){
    const base=vertices.length/9;
    const delta=.0001;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows;
      const p=point(u,v);
      const t=Math.max(delta,Math.min(1-delta,v));
      const a=point(u+delta,t),b=point(u-delta,t);
      const c=point(u,t+delta*.5),d=point(u,t-delta*.5);
      const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];
      const l=c[0]-d[0],m=c[1]-d[1],n=c[2]-d[2];
      const nx=y*n-z*m,ny=z*l-x*n,nz=x*m-y*l;
      const f=(reverse?-1:1)/(Math.hypot(nx,ny,nz)||1);
      vertices.push(...p,nx*f,ny*f,nz*f,u,v,part);
      if(i<cols && j<rows){
        const k=base+j*(cols+1)+i,r=k+cols+1;
        indices.push(k,r,k+1,k+1,r,r+1);
      }
    }
  }
  const body=(u,v)=>{
    const a=tau*u, t=PI*v, h=cos(t);
    const aft=Math.max(0,-h), front=Math.max(0,h);
    const z=.12+front-2.68*aft;
    const taper=1-.86*aft**1.36;
    const radius=sin(t)*taper+.1*aft**6*(1-aft**135);
    const x=.97*radius*sin(a);
    const y=radius*cos(a)-.62*aft+.88*aft**3.6-.10*front**2;
    // Sculpt a short rounded beak, smiling cheeks and a soft chin.
    const beak=.19*bell(x/.285)*bell((y+.137)/.145);
    const cheek=.118*bell((abs(x)-.43)/.24)*bell((y+.36)/.198);
    const chin=.11*bell(x/.38)*bell((y+.49)/.20);
    return [x,y,z+front*(beak+cheek+chin)];
  };
  surface(0,96,68,body);
  // Soft mushroom cap. A rolled lip joins the fluted underside to the dome.
  const cap=(u,v)=>{
    const a=tau*u,t=v*PI*.5;
    const r=sin(t)*(1+.028*cos(6*a+.2)+.024*sin(3*a));
    const wave=.071*cos(6*a+.3)+.036*sin(4*a)+.047*cos(a);
    return [1.24*r*sin(a),.515+.79*cos(t)+wave*r**3-.045*sin(a)*r, .1+1.19*r*cos(a)];
  };
  surface(1,96,22,cap,true);
  surface(2,128,16,(u,v)=>{
    const a=tau*u,[x,y,z]=cap(u,1);
    const r=1-.43*v*v;
    return [x*r,y-.118*sin(v*PI*.87)-.008*(1-cos(a*42))*sin(PI*v),.1+(z-.1)*r];
  },true);
  // Cream spots follow the curvature of the dome, with individual rounded rims.
  for(const [az,ring,radius] of [
    [.05,.65,.165],[.142,.46,.184],[.245,.73,.15],[.33,.42,.13],
    [.415,.65,.167],[.53,.41,.17],[.61,.7,.145],[.724,.5,.18],
    [.814,.72,.167],[.905,.45,.18],[.974,.77,.117],[.85,.155,.128],[.35,.17,.11]
  ]){
    surface(3,22,7,(u,v)=>{
      const a=tau*u,r=sin(v*PI*.5)*radius*1.13;
      const [x,y,z]=cap(az+cos(a)*r/(tau*1.22*sin(ring*PI*.5)),ring+sin(a)*r/1.56);
      const bump=.056*cos(v*PI*.55);
      return [x*(1+bump),y+(y-.52)*1.4*bump,.1+(z-.1)*(1+bump)];
    });
  }
  for(const side of [-1,1]){
    // The inner lobe stays well inside the torso at every shoulder angle.
    surface(side===-1?4:5,30,24,(u,v)=>{
      const a=tau*u,r=sin(PI*v)**.50*(1.04-.34*v);
      return [side*(.57+1.13*v),-.37+.07*v*v+.24*r*sin(a),.39-.13*v+.196*r*cos(a)];
    },side===1);
    surface(6,28,24,(u,v)=>{
      const a=tau*u,r=sin(PI*v)**.53*(1.19-.52*v);
      return [side*(.91*v-.084),.247+.43*v**1.46+.14*r*sin(a),-2.58-.48*v**1.46+.365*r*cos(a)];
    },side===1);
  }
  surface(7,24,14,(u,v)=>{
    const a=tau*u,r=sin(PI*v)**.63;
    return [.10*r*sin(a),.24+.56*v,-1.21-.58*v*v+.34*r*cos(a)];
  });
  return [new Float32Array(vertices),new Uint16Array(indices)];
}

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 info;
uniform vec4 angle; // yaw, pitch, bank, counter-turn
uniform vec4 stroke; // flippers, tail and delayed fluke
uniform vec4 sway; // sideways bend, delayed vertical bow, size, center
uniform float aspect;
out vec3 obj;
out vec3 N;
out vec3 pos;
out vec2 uv;
flat out int part;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vec3 q=p,n=normal;
  part=int(info.z+.5);obj=p;uv=info.xy;
  if(part==4||part==5){
    float side=part==4?-1.:1.;
    vec3 root=vec3(.69*side,-.37,.34);
    q-=root;
    float tip=info.y*info.y;
    mat2 sweep=rot((part==4?-.57:.29)+.105*stroke.z*tip);
    q.xz=sweep*q.xz;n.xz=sweep*n.xz;
    mat2 flap=rot(side*(part==4?stroke.x:stroke.y)+.095*stroke.w*tip);
    q.xy=flap*q.xy;n.xy=flap*n.xy;
    q+=root;
  }
  // A traveling dorsal/ventral stroke with a delayed fluke and lateral steering.
  if(part==0||part>=6){
    float a=smoothstep(.18,1.59,-p.z),b=smoothstep(1.18,2.63,-p.z);
    float flex=smoothstep(1.98,2.43,-p.z);
    mat2 end=rot((stroke.w+.21)*flex);
    q.yz=vec2(.24,-2.53)+end*(q.yz-vec2(.24,-2.53));n.yz=end*n.yz;
    mat2 twist=rot(b*(-.05+.275*stroke.z));
    q.xy=vec2(0,.18)+twist*(q.xy-vec2(0,.18));n.xy=twist*n.xy;
    mat2 bend=rot(stroke.z*b);
    q.yz=vec2(-.17,-1.37)+bend*(q.yz-vec2(-.17,-1.37));n.yz=bend*n.yz;
    mat2 arc=rot(sway.y*a);
    q.yz=vec2(0,-.35)+arc*(q.yz-vec2(0,-.35));n.yz=arc*n.yz;
    mat2 turn=rot(a*sway.x+b*angle.w);
    q.xz=vec2(0,-.45)+turn*(q.xz-vec2(0,-.45));n.xz=turn*n.xz;
  }
  mat2 roll=rot(angle.z),pitch=rot(-angle.y),yaw=rot(-angle.x);
  q.xy=roll*q.xy;n.xy=roll*n.xy;
  q.yz=pitch*q.yz;n.yz=pitch*n.yz;
  q.xz=yaw*q.xz;n.xz=yaw*n.xz;
  N=n;pos=q;
  float lens=1.-q.z*.049;
  vec2 screen=q.xy*sway.z+vec2(sway.w,-.034)*lens;
  gl_Position=vec4(screen*vec2(2./aspect,2.)/${padding},-q.z*.14,lens);
}`;

const fragment=`#version 300 es
precision highp float;
in vec3 obj;
in vec3 N;
in vec3 pos;
in vec2 uv;
flat in int part;
uniform vec3 expression;
out vec4 color;
const vec3 cream=vec3(1.,.978,.974);
const vec3 navy=vec3(.029,.082,.18);
const vec3 blue=vec3(.060,.498,.953);
float disc(float d,float r){return 1.-smoothstep(r-.012,r+.012,d);}
float soft(float d){return exp(-d*d);}
float grain(vec3 v){
  vec3 p=fract(v*.1031);
  p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);
}
vec3 face(vec3 col,vec2 p,float light){
  float x=abs(p.x),y=p.y;
  vec2 cheek=vec2((x-.533)/.123,(y+.262)/.084);
  col=mix(col,vec3(1.,.5,.557),.74*soft(length(cheek)));
  // The curved upper lip stays still as the lower jaw opens and closes.
  float w=.268;
  float k=min(1.,x/w);
  float top=-.164-.069*soft((x-.224)/.093);
  float gap=(.324-.237*expression.z)*pow(max(0.,1.-k*k),.79);
  float edge=max(x-w,max(y-top,top-gap-y));
  col*=1.-.12*soft((edge-.01)/.017);
  float tongue=length(vec2((x-.012)/.175,(y-top+gap-.015)/(.115-.067*expression.z)));
  vec3 mouth=mix(vec3(.26,.048,.106),vec3(.61,.17,.232),clamp((top-y)*3.,0.,1.));
  mouth=mix(mouth,vec3(.99,.444,.504)-.14*tongue,disc(tongue,1.));
  col=mix(col,mouth,disc(edge,0.));
  float brow=(x-.417)/.129;
  float blink=p.x<0.?expression.x:expression.y;
  float curve=.31-.049*brow*brow-.024*brow+.035*blink;
  col=mix(col,vec3(.056,.153,.327),disc(abs(y-curve),.021-.015*brow*brow)*disc(abs(brow),1.));
  // Oversized glass eyes with a recessed iris, cyan lower rim and twin catchlights.
  vec2 e=vec2(x-.402,y-.036);
  vec2 q=e/vec2(.197,.229);
  float radius=length(q);
  float lid=.17-.34*q.x*q.x;
  float open=1.-blink;
  float mask=max(radius-1.,abs(q.y-lid*blink)-open*1.19);
  float shut=abs(q.y-lid)-.062;
  float line=mix(mask,max(shut,abs(q.x)-.94),smoothstep(.73,1.,blink));
  float edgeWidth=.038;
  if(radius<1.35){
    float shadow=soft((radius-1.)/.18);
    col*=1.-.19*shadow*open;
    col=mix(col,navy,(1.-smoothstep(.01,.088,line))*(.87+.13*q.y));
    vec2 z=vec2((e.x+.034)/.159,(e.y-.006)/.20);
    float r=length(z);
    float bottom=smoothstep(-.2,1.,-z.y);
    vec3 iris=mix(vec3(.039,.13,.32),vec3(.08,.86,1.),bottom);
    iris+=.055*sin(atan(z.y,z.x)*28.)*bottom;
    iris=mix(iris,navy,smoothstep(.79,1.,r));
    iris=mix(iris,mix(vec3(.012,.036,.116),vec3(.082,.19,.41),bottom),1.-smoothstep(.58,.69,length(z-vec2(-.03,.14))));
    iris+=vec3(.07,.25,.35)*soft(length(z-vec2(.59,-.25))/.22);
    iris+=vec3(.28,.39,.42)*soft(length(z-vec2(.05,.72))/.55);
    vec2 h=vec2(sign(p.x)*z.x,z.y);
    iris=mix(iris,vec3(1.),disc(length(h-vec2(-.22,.50)),.186));
    iris=mix(iris,vec3(.94,.97,1.),disc(length(h-vec2(-.47,.29)),.067));
    iris=mix(iris,vec3(.56,.9,1.),disc(length(h-vec2(.3,-.68)),.064));
    vec3 eye=mix(vec3(1.,.995,1.)-.19*smoothstep(.64,1.,radius),iris,disc(r,.986));
    eye*=.93+.095*light;
    col=mix(col,eye,(1.-smoothstep(-edgeWidth,.015,mask))*smoothstep(.02,.19,open));
  }
  return col;
}
void main(){
  vec3 n=normalize(N),V=normalize(vec3(0,0,20)-pos);
  vec3 L=normalize(vec3(-.41,.79,.49));
  float key=clamp(.5+.5*dot(n,L),0.,1.);
  float rim=pow(clamp(1.-dot(n,V),0.,1.),2.8);
  float gloss=pow(max(0.,dot(n,normalize(V+L))),24.);
  float top=clamp(n.y*.66+.5,0.,1.);
  float glint=smoothstep(.54,1.,dot(n,normalize(vec3(.59,.7,-.46))));
  vec3 light=vec3(.44,.49,.575)+vec3(.665,.63,.535)*key+vec3(.016,.06,.09)*top;
  vec3 base=blue;
  float ao=1.,noise=.014,shine=.12;
  if(part==0){
    float x=abs(obj.x), y=obj.y;
    float beak=smoothstep(.42,.96,obj.z);
    float cheek=-.41+.258*soft((x-.41)/.30)+.234*soft(x/.195);
    float lip=mix(-.54+.53*max(0.,-obj.z-1.18),cheek,beak);
    float belly=smoothstep(-.024,.016,lip-y);
    base=mix(blue,cream,belly);
    ao*=1.-.48*smoothstep(.16,.53,y)*smoothstep(-1.38,-.5,obj.z);
    ao*=1.-.24*soft(length(vec3(x-.81,y+.44,obj.z-.38))/.29);
    base=mix(base,vec3(.20,.70,1.),.45*max(0.,-obj.z-.38)*key*key);
  }else if(part==1){
    base=vec3(.954,.199,.196);
    noise=.042;
    shine=.059;
    ao*=1.-.16*pow(uv.y,6.);
  }else if(part==2){
    base=vec3(1.05,.89,.76);
    ao=(.84+.09*cos(uv.x*263.89)*sin(uv.y*3.142))*(1.-.37*uv.y);
    shine=.025;
  }else if(part==3){
    base=vec3(1.,.91,.785);
    ao=1.-.13*uv.y*uv.y;
    shine=.062;
  }else{
    base=mix(blue,vec3(.16,.62,.994),.28+.6*uv.y);
    ao=.64+.36*smoothstep(.12,.52,uv.y);
  }
  vec3 c=base*light*ao;
  c+=gloss*shine+vec3(.19,.4,.44)*glint;
  c+=rim*mix(vec3(.05,.12,.20),vec3(.65,.97,1.),top)*.54;
  if(part==0&&obj.z>.51)c=face(c,obj.xy,key);
  c+=(grain(floor(obj*475.))-.5)*noise;
  color=vec4(c,1.);
}`;

export function createDolphin(canvas){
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
  for(let k=0;k<3;k++){
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,k*12);
  }
  const [angle,stroke,sway,aspect,expression]=['angle','stroke','sway','aspect','expression'].map(name=>gl.getUniformLocation(program,name));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const count=i.length;
  return ({turn,flap,bend,face})=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4fv(angle,turn); gl.uniform4fv(stroke,flap);gl.uniform4fv(sway,bend);
    gl.uniform3fv(expression,face);
    gl.uniform1f(aspect,canvas.width/canvas.height);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  };
}
