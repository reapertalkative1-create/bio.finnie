// Finnie is drawn with local parametric meshes. Coordinates use +Y up, +Z towards the viewer.
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const {sin,cos,PI,hypot,abs,max,min} = Math;
  const tau = 2*PI;
  const clamp = n => min(1,max(0,n));
  const ease = n => (n=clamp(n), n*n*(3-2*n));
  const mix = (a,b,t) => a+(b-a)*t;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  // Cubic lofts for the body, cap, and each pair of fins.
  function geometry() {
    const vertices = [], faces = [];
    function section(rows, t) {
      const p = clamp(t)*(rows.length-1);
      const i = min(Math.floor(p), rows.length-2);
      const u = p-i, a=rows[max(0,i-1)], b=rows[i], c=rows[i+1], d=rows[min(i+2,rows.length-1)];
      return b.map((v,k) => mix(v,c[k],ease(u)) + .5*u*(1-u)*((1-u)*(c[k]-a[k])-u*(d[k]-v)));
    }
    function mesh(type,rows,cols,point) {
      const offset=vertices.length/7;
      for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
        const t=i/rows, a=j*tau/cols;
        const p=point(t,a), p1=point(min(1,t+.001),a), p2=point(max(0,t-.001),a);
        const q=point(t,a+.001), r=point(t,a-.001);
        const [x,y,z]=p1.map((v,k)=>v-p2[k]), [u,v,w]=q.map((n,k)=>n-r[k]);
        const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u, s=hypot(nx,ny,nz)||1;
        vertices.push(...p,nx/s,ny/s,nz/s,type);
        if(i && j) {
          const k=offset+i*(cols+1)+j;
          faces.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
        }
      }
    }
    const spine = [
      [1.09,-.16,.003,.003],[1.055,-.15,.28,.24],[.97,-.11,.48,.43],
      [.85,-.06,.64,.62],[.65,-.03,.82,.78],[.36,-.02,.96,.91],
      [.04,-.04,1,.96],[-.34,-.09,.95,.93],[-.66,-.18,.86,.82],
      [-1,-.28,.73,.665],[-1.38,-.34,.58,.51],[-1.76,-.32,.425,.37],
      [-2.08,-.21,.29,.255],[-2.36,-.035,.187,.185],[-2.63,.16,.118,.138],
      [-2.79,.27,.06,.06],[-2.82,.30,.002,.002]
    ];
    mesh(0,78,96,(t,a)=>{
      const [z,y,rx,ry]=section(spine,t);
      const x=rx*cos(a), h=y+ry*sin(a);
      const bump=Math.exp(-((x/.43)**2+((h+.145)/.24)**2))*ease(z/.8);
      return [x,h,z+.117*bump];
    });
    for(const side of [-1,1]) {
      const fin=[[.69,-.35,-.09,.04,.07],[.84,-.42,-.045,.177,.245],
        [1.02,-.50,-.02,.205,.225],[1.26,-.61,-.04,.165,.185],
        [1.46,-.69,-.095,.092,.116],[1.55,-.71,-.15,.003,.003]];
      mesh(side<0?1:2,26,28,(t,a)=>{
        const [x,y,z,h,w]=section(fin,t);
        return [side*x,y+h*cos(a),z+w*sin(a)];
      });
      const fluke=[[0,.21,-2.71,.074,.115],[.18,.27,-2.83,.12,.24],
        [.4,.33,-2.95,.105,.25],[.65,.43,-3.07,.08,.17],[.82,.52,-3.18,.003,.005]];
      mesh(3,23,24,(t,a)=>{
        const [x,y,z,h,w]=section(fluke,t);
        return [side*x,y+h*cos(a),z+w*sin(a)];
      });
    }
    const brim=[[.01,1.31],[.32,1.285],[.63,1.20],[.90,1.04],[1.09,.84],
      [1.235,.655],[1.30,.545],[1.285,.47],[1.20,.39],[1.04,.355],[.8,.42],[.48,.75],[.005,.81]];
    mesh(4,62,112,(t,a)=>{
      const [radius,y]=section(brim,t);
      const wave=.065*sin(a*5+.6)+.042*cos(3*a)+.023*sin(a*8);
      const r=radius*(1+.016*sin(5*a));
      return [1.044*r*cos(a),y+wave*(radius/1.3)**3+.162*max(0,sin(a))**4*radius/1.3,1.055*r*sin(a)-.075];
    });
    return {vertices:new Float32Array(vertices),faces:new Uint16Array(faces)};
  }

  const vertex = `
    attribute vec3 position, normal;
    attribute float kind;
    uniform vec4 pose, stroke;
    varying vec3 local, nrm;
    varying float part;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position, n=normal;
      local=p;part=kind;
      if(kind==1. || kind==2.){
        float side=kind==1.?-1.:1.;
        vec2 pivot=vec2(.79*side,-.41);
        mat2 wave=rot(side*(kind==1.?stroke.y:stroke.z));
        p.xy=pivot+wave*(p.xy-pivot);n.xy=wave*n.xy;
        p.z+=.17*smoothstep(.82,1.4,abs(position.x));
      }
      if(kind==0. || kind==3.){
        float tail=smoothstep(.55,3.15,-p.z);
        float beat=stroke.x+p.z*1.65;
        p.y+=tail*(.48+.425*sin(beat));p.x+=tail*(.17*cos(beat)+stroke.w);
        n.yz=rot(tail*(.27+.32*cos(beat)))*n.yz;
      }
      if(kind>=4.){
        float rock=.032*sin(stroke.x*.48)+pose.w;
        p.xy=rot(rock)*(p.xy-vec2(0.,.7))+vec2(0.,.7); n.xy=rot(rock)*n.xy;
      }
      p.xz=rot(-pose.x)*p.xz; n.xz=rot(-pose.x)*n.xz;
      p.yz=rot(pose.y)*p.yz; n.yz=rot(pose.y)*n.yz;
      p.xy=rot(pose.z)*p.xy; n.xy=rot(pose.z)*n.xy;
      nrm=n;
      float perspective=1.-p.z*.048;
      gl_Position=vec4(p.x/3.55,(p.y-.32)/2.14,-p.z*.14,perspective);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 nrm,local;
    varying float part;
    uniform vec3 expression;
    const vec3 white=vec3(1.,.987,.971), blue=vec3(.105,.565,.98);
    float disc(vec2 v,float r){return 1.-smoothstep(r-.007,r+.006,length(v));}
    float sq(float x){return x*x;}
    vec3 face(vec3 c){
      vec2 p=vec2(abs(local.x),local.y);
      float side=sign(local.x);
      float eyeOpen=local.x<0.?expression.x:expression.y;
      vec2 d=p-vec2(.445,.065);
      d.y+=.045*(1.-eyeOpen)+.1*d.x;
      float brow=.434-sq((p.x-.468)*1.6)-.24*(p.x-.47)+.024*expression.z;
      float width=1.-smoothstep(.02,.15,abs(p.x-.46));
      c=mix(c,vec3(.063,.185,.38),width*(1.-smoothstep(.018,.038,abs(p.y-brow))));
      if(eyeOpen<.15){
        float arc=abs(d.y-.038+3.1*d.x*d.x);
        c=mix(c,vec3(.03,.08,.2),(1.-smoothstep(.012,.031,arc))*(1.-smoothstep(.126,.16,abs(d.x))));
      }else{
        d.y/=eyeOpen;
        float border=length(d/vec2(.189,.236));
        float iris=length((d+vec2(.011,-.003))/vec2(.157,.215));
        vec3 eye=mix(white,vec3(.64,.74,.87),smoothstep(.43,1.,border));
        vec3 sea=mix(vec3(.05,.74,1.),vec3(.012,.057,.18),smoothstep(-.22,.08,d.y));
        sea+=vec3(.04,.09,.13)*sq(sin(atan(d.y,d.x)*9.+.2))*smoothstep(.67,.84,iris);
        sea=mix(sea,vec3(.03,.064,.155),smoothstep(.86,1.,iris));
        sea=mix(sea,vec3(.012,.04,.12),1.-smoothstep(.60,.69,length((d+vec2(.019,-.037))/vec2(.156,.211))));
        eye=mix(eye,sea,1.-smoothstep(.963,1.,iris));
        eye=mix(eye,vec3(.015,.063,.15),smoothstep(.87,.943,border)*smoothstep(-.12,.12,d.y));
        eye=mix(eye,vec3(1.),disc(d-vec2(-.047*side,.106),.044));
        eye=mix(eye,vec3(1.),disc(d-vec2(-.094*side,.044),.013));
        c=mix(c,eye,1.-smoothstep(.987,1.025,border));
      }
      float lip=-.162+.096*exp(-sq(p.x*6.))-.034*sin(p.x*5.);
      float cheek=-.174+.028*exp(-sq((p.x-.59)*6.));
      float edge=mix(lip,cheek,smoothstep(.26,.48,p.x))-.24*smoothstep(.62,.94,p.x);
      c=mix(c,white,1.-smoothstep(edge-.012,edge+.016,p.y));
      c=mix(c,vec3(1.,.55,.59),.78*exp(-sq((p.x-.605)*6.)-sq((p.y+.263)*11.)));
      float x=p.x/.283, top=lip-.069;
      float bottom=mix(-.518-.042*expression.z,top,pow(min(1.,x),2.65));
      float mouth=smoothstep(bottom-.011,bottom+.006,p.y)*(1.-smoothstep(top-.006,top+.009,p.y))*(1.-smoothstep(.965,1.02,x));
      vec3 smile=mix(vec3(.19,.024,.07),vec3(.53,.10,.16),smoothstep(.0,.32,top-p.y));
      smile=mix(smile,vec3(1.,.395,.48),disc(vec2(p.x,(p.y+.503)*1.15),.184));
      c=mix(c,smile,mouth);
      return c;
    }
    void main(){
      vec3 n=normalize(nrm);if(n.z<0.) n=-n;
      float light=max(0.,dot(n,normalize(vec3(-.49,.84,.62))));
      float rim=pow(1.-max(0.,n.z),2.65);
      float shine=pow(max(0.,dot(n,normalize(vec3(-.29,.58,.82)))),13.);
      vec3 c=blue;
      if(part<.5){
        c=mix(white,blue,smoothstep(-.40,-.35,local.y+.06*local.z));
        if(local.z>.3)c=mix(c,face(blue),smoothstep(.3,.47,local.z));
      }else if(part>3.5){
        float a=atan(local.x,local.z+.075), r=length((local.xz+vec2(0.,.075))/1.05);
        float wave=.065*sin(5.*(1.570796-a)+.6)+.042*cos(3.*(1.570796-a))+.023*sin(8.*(1.570796-a));
        float y=local.y-wave*pow(r/1.3,3.)-.145*pow(max(0.,cos(a)),4.)*r/1.3;
        c=mix(vec3(.81,.036,.091),vec3(1.,.155,.145),smoothstep(.47,1.29,y));
        float angle=a+.045;
        vec2 spot=vec2(1.17*asin(sin(angle*4.)*.999)/4.,(y-.873)*1.44);
        float dots=disc(spot,.165);
        dots=max(dots,disc(vec2(.67*asin(sin((angle+.22)*5.)*.999)/5.,(y-1.19)*1.95),.12));
        c=mix(c,vec3(1.,.952,.825),dots);
        if(y<.495 || (r<1.095 && y<.74)){
          c=vec3(1.,.835,.684)*(.92+.08*cos(a*42.));
        }
      }
      else c=mix(blue,vec3(.36,.824,1.),smoothstep(.87,1.6,abs(local.x)));
      float ao=part<.5?1.-.40*smoothstep(.27,.78,local.y):1.;
      vec3 shaded=c*(vec3(.65,.69,.81)+light*vec3(.52,.46,.36))*ao;
      shaded+=vec3(.12,.15,.18)*shine+vec3(.46,.8,.95)*rim*(.29+.78*max(n.y,0.));
      float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(shaded+(grain-.5)*.028,1.);
    }`;

  function renderer(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!gl) return null;
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const {vertices,faces}=geometry();
    for(const [target,data] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,faces]]){
      gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    for(const [name,count,offset] of [['position',3,0],['normal',3,12],['kind',1,24]]){
      const location=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,count,gl.FLOAT,false,28,offset);
    }
    const [pose,stroke,expression]=['pose','stroke','expression'].map(k=>gl.getUniformLocation(program,k));
    gl.enable(gl.DEPTH_TEST);
    return state=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4fv(pose,state.pose);gl.uniform4fv(stroke,state.stroke);gl.uniform3fv(expression,state.expression);
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
    };
  }
  // Each return draws from three independent shuffled decks. The next round
  // never starts with the last pose, even after a same-tab navigation.
  const pick = n => Math.floor(Math.random()*n);
  function deck(size,key) {
    let left=[], last=-1;
    const name='finnie.greeting.'+key;
    try {last=Number(sessionStorage.getItem(name)??-1);} catch {}
    return () => {
      if (!left.length) {
        left=Array.from({length:size},(_,i)=>i);
        for (let i=size-1;i>0;i--) {
          const j=pick(i+1);
          [left[i],left[j]]=[left[j],left[i]];
        }
        if (left[left.length-1]===last) [left[0],left[size-1]]=[left[size-1],left[0]];
      }
      last=left.pop();
      try {sessionStorage.setItem(name,String(last));} catch {}
      return last;
    };
  }
  const arrive=deck(5,'in'), greet=deck(6,'pose'), depart=deck(4,'out'), clip=deck(3,'clip');
  const greetings=['Xin chào!', 'Chào bạn!', 'Finnie chào bạn!', 'Rất vui gặp bạn!'];
  const saying=deck(greetings.length,'text');
  const stage=document.createElement('div');
  stage.className='finnie-visit';
  stage.setAttribute('aria-hidden','true');
  const canvas=document.createElement('canvas'), bubble=document.createElement('span');
  bubble.className='finnie-hello';
  stage.append(canvas,bubble);
  hero.append(stage);
  const foam=Array.from({length:13},()=>{
    const b=document.createElement('i');
    stage.append(b);
    return b;
  });

  function poseAt(t,visit) {
    const {entrance,gesture,exit,pace}=visit;
    const at=ease(t/1.75), out=ease((t-4.38)/1.84);
    const g=clamp((t-1.35)/3.12), envelope=Math.sin(PI*g)**2;
    const beat=t*tau*pace, bob=sin(t*3.36);
    const wave=sin(g*tau*2.6);
    let yaw=-.53+.145*sin(t*2.13), pitch=-.035+.045*bob, roll=-.10+.068*sin(t*3);
    let left=.26+.10*sin(beat), right=.22-.13*sin(beat);
    let lift=0, tilt=0, size=1;
    const blink=1-ease(1-abs(t-1.29)/.155)-ease(1-abs(t-4.62)/.19);
    let eyeL=blink, eyeR=blink;
    switch (gesture) {
      case 0: // Wave and wink
        left+=envelope*(1.02+.55*wave);eyeR-=ease(1-abs(t-2.95)/.34);
        roll+=.17*envelope;
        break;
      case 1: // Double flipper greeting
        left+=envelope*(1+.47*wave);right+=envelope*(1+.47*wave);
        lift+=envelope*.07*sin(g*tau*2);yaw+=.33*envelope;
        eyeL=eyeR=blink-ease(1-abs(t-3.31)/.26);
        break;
      case 2: // Nod and tip the mushroom cap
        pitch+=.37*envelope*sin(g*tau*1.8);tilt=-.24*envelope;
        right+=1.17*envelope;roll-=.18*envelope;
        eyeL-=ease(1-abs(t-2.53)/.26);
        break;
      case 3: // Rock from one fin to the other
        left+=envelope*(.55+.74*wave);right+=envelope*(.55-.74*wave);
        yaw+=envelope*(.38+.40*sin(g*tau));roll+=.31*envelope*wave;
        break;
      case 4: // An excited hop towards the camera
        lift+=.082*envelope*cos(g*tau*2);size+=.105*envelope;
        yaw+=.59*envelope;right+=envelope*(1.15+.42*wave);
        pitch+=.13*envelope*sin(g*tau*2);eyeL-=ease(1-abs(t-3.19)/.31);
        break;
      case 5: // Peek, lean in, and stretch out both flippers
        roll+=.36*envelope;tilt+=.14*envelope;
        yaw+=.66*envelope;left+=.86*envelope;right+=.57*envelope;
        eyeR-=ease(1-abs(t-2.71)/.35);
        break;
    }
    const angleIn=1-at, arch=sin(at*PI);
    let x=0,y=0;
    switch (entrance) {
      case 0: x=1.54*angleIn;y=.24*arch;pitch-=.21*arch;break;
      case 1: x=.26*angleIn;y=1.23*angleIn-.085*arch;pitch-=.68*angleIn;break;
      case 2: x=1.26*angleIn;y=-.88*angleIn+.21*arch;roll+=.58*angleIn;break;
      case 3: x=.14*angleIn;y=-1.19*angleIn+.10*arch;pitch+=.6*angleIn;roll-=.62*arch;break;
      case 4: x=1.28*angleIn;y=.94*angleIn-.14*arch;roll-=.44*arch;break;
    }
    const leave=sin(out*PI);
    if(exit===0){x+=1.53*out;y-=.24*leave;pitch-=.26*leave;}
    if(exit===1){x+=.27*out;y+=1.36*out-.09*leave;pitch+=out*.68;}
    if(exit===2){x+=.48*out;y-=1.37*out;pitch-=.72*out;roll+=.52*leave;}
    if(exit===3){x+=1.47*out;y+=.69*out+.15*leave;roll-=.38*leave;}
    yaw=mix(-1.22,yaw,ease(t/1.92));
    yaw=mix(yaw,exit===1?-.98:1.19,ease((t-4.12)/1.36));
    if(entrance===2) yaw-=tau*(1-ease((t-.23)/1.45));
    const fins=ease((t-.8)/.85)*(1-ease((t-4.11)/.68));
    const cruise=.16+.21*sin(beat);
    return {
      x,y:y+lift+.023*bob, size:size*(.53+.47*at-.48*out),
      pose:[yaw,pitch,roll,tilt],
      stroke:[beat,mix(cruise,left,fins),mix(cruise,right,fins),.16*sin(t*2)+.42*leave],
      expression:[clamp(eyeL),clamp(eyeR),.56+.44*sin(t*8)],
      speak:ease((t-1.36)/.37)*(1-ease((t-3.97)/.35))
    };
  }

  let render, active, frame=0, began=0, last=0, armed=true, dim, baked=false;
  function measure() {
    const width=hero.clientWidth, small=width<=650;
    const h=small?min(420,max(340,width*.85)):hero.clientHeight-32;
    const height=small?min(h*.94,width*.84):min(h,width*.43);
    const w=height*7.1/4.28;
    const ratio=min(1.55,window.devicePixelRatio||1,1170/w);
    dim={w,height,cx:small?width*.46:width*.717,cy:small?h*.444:h*.485,small,width};
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(height*ratio);
    canvas.style.width=w+'px';
    canvas.style.height=height+'px';
  }
  function stop() {
    cancelAnimationFrame(frame);
    stage.hidden=true;
    active=null;
  }
  function tick(now) {
    if (!active) return;
    if (!began) began=now;
    const t=(now-began)*.001*active.speed;
    if (t>6.24) {stop();return;}
    frame=requestAnimationFrame(tick);
    if(now-last<1000/42) return;
    last=now;
    const state=poseAt(t,active);
    const {w,height,cx,cy,small,width}=dim;
    const x=cx+height*state.x, y=cy+height*state.y;
    const size=state.size;
    canvas.style.transform='translate3d('+(x-w/2)+'px,'+(y-height/2)+'px,0) scale('+size+')';
    render(state,t);
    const labelX=min(width-active.label-9,cx+height*(small?.18:.21));
    const labelY=max(10,cy-height*(small?.39:.35)+sin(t*3)*4);
    bubble.style.opacity=state.speak;
    bubble.style.transform='translate3d('+labelX+'px,'+labelY+'px,0) scale('+(state.speak*.3+.7)+')';
    foam.forEach((b,i)=>{
      const u=(t*.49+i*.31)%1, side=i%2?-1:1;
      const radius=(.23+.22*u)*height;
      const dx=side*radius*(.64+.5*sin(i*5.57+u*1.1));
      const dy=height*(.34-.73*u);
      b.style.opacity=sin(u*PI)*.8*ease(t)*(1-ease((t-4.7)/1.1));
      b.style.transform='translate3d('+(x+dx)+'px,'+(y+dy)+'px,0) scale('+(u*.62+.25+(i%4)*.23)+')';
    });
  }
  function play() {
    if (motion.matches || document.hidden || !render) return;
    stop();
    measure();
    active={entrance:arrive(),gesture:greet(),exit:depart(),pace:.72+Math.random()*.36,speed:.94+Math.random()*.16};
    if(baked){
      active.clip=clip();
      active.gesture=[0,2,3][active.clip];
    }
    bubble.style.opacity=0;
    bubble.textContent=greetings[saying()];
    stage.hidden=false;
    active.label=bubble.offsetWidth;
    began=last=0;
    frame=requestAnimationFrame(tick);
  }
  function position() {
    if (scrollY>8) {
      armed=true;
      if (active && scrollY>hero.offsetHeight*.52) stop();
    } else if (scrollY<=3 && armed && !document.hidden && render) {
      armed=false;
      play();
    }
  }
  // On devices without WebGL, play poses rendered from the same rig.
  async function fallback() {
    try {
      const ctx=canvas.getContext('2d');
      if(!ctx) throw Error('Canvas unavailable');
      const sheets=await Promise.all([0,1,2,3].map(async i=>{
        const img=new Image();
        img.src='/assets/finnie-pose-'+i+'.webp';
        await img.decode();
        return img;
      }));
      render=(state,t)=>{
        let index;
        if (t<1.04) index=Math.floor(t*10.8);
        else if(t<1.78) index=12+Math.min(7,Math.floor((t-1.04)*8/.74));
        else if(t<4.11) index=20+12*active.clip+Math.round(11*clamp((t-1.78)/2.32));
        else if(t<5.5) index=56+Math.min(7,Math.floor((t-4.11)*8/1.39));
        else index=Math.floor((t-5.5)*11);
        const w=canvas.width,h=canvas.height;
        ctx.clearRect(0,0,w,h);
        ctx.save();
        ctx.translate(w/2,h/2);
        ctx.rotate(.06*sin(4*t)+(active.entrance===2?.55*sin(PI*clamp(t/1.8)):0));
        if(t>=5.5)ctx.scale(-1,1);
        ctx.drawImage(sheets[index>>4],(index%4)*384,Math.floor((index%16)/4)*232,384,232,-w/2,-h/2,w,h);
        ctx.restore();
      };
      baked=true;
      armed=true;
      position();
    } catch {hero.classList.add('finnie-still');}
  }
  function initialise() {
    stop();
    if(motion.matches) return;
    try {render=renderer(canvas);} catch(e) {console.warn('FINNIE',e);}
    if(!render){fallback();return;}
    hero.classList.remove('finnie-still');
    armed=true;
    position();
  }
  document.addEventListener('click',e=>{
    if(e.defaultPrevented || e.button!==0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
    const link=e.target.closest('a[href="/"],a[href="#home"]');
    if(!link || link.target || link.hasAttribute('download')) return;
    e.preventDefault();
    if(location.hash) history.replaceState(history.state,'',location.pathname+location.search);
    if(scrollY<=3){armed=false;play();}
    else armed=true;
    window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});
  });
  window.addEventListener('scroll',position,{passive:true});
  window.addEventListener('pageshow',e=>{if(e.persisted){armed=true;position();}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {if(active)armed=true;stop();}
    else position();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stop();render=null;hero.classList.add('finnie-still');
  });
  canvas.addEventListener('webglcontextrestored',initialise);
  motion.addEventListener('change',()=>{
    if(motion.matches) stop();
    else if(render){armed=true;position();}
    else initialise();
  });
  new ResizeObserver(()=>{if(active)measure();}).observe(hero);
  initialise();
})();
