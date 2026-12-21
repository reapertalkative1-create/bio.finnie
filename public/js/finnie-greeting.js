// Project the supplied Finnie artwork onto the swimming rig. At rest every
// vertex maps to its original pixel, including the face and the mushroom cap.
(() => {
  'use strict';
  const hero=document.querySelector('.hero');
  if(!hero) return;
  const {sin,cos,PI,max,min}=Math, tau=PI*2;
  const clamp=x=>max(0,min(1,x));
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const W=1536,H=1072,frameW=1840,frameH=1392;
  // Outline follows the brim across the former coral and the gap between
  // the flukes. Isolate the rear flipper so it can wave behind the cheek.
  const hull=new Path2D(`M235 524
    Q211 514 184 482 C126 450 93 396 103 343 Q106 319 138 289
    Q143 244 194 210 Q216 167 251 151 Q308 101 396 123
    Q418 125 454 145 L487 134 Q523 104 579 97
    Q620 80 660 79 Q696 69 762 93
    C852 119 920 186 959 283 C975 314 1039 345 1053 404
    Q1062 402 1072 447 Q1080 476 1072 491
    C1088 572 1031 630 932 646
    C1022 667 1112 616 1175 546
    C1100 507 1075 417 1104 350 Q1129 292 1150 338
    C1178 385 1246 371 1264 445
    C1321 392 1376 415 1433 383 Q1486 351 1473 411
    C1450 515 1367 572 1266 576 Q1244 579 1237 600
    C1172 767 1072 866 940 924
    C1006 1017 886 1023 757 958
    Q488 944 344 768 C255 684 193 579 235 524 Z`);
  const farFin=new Path2D(`M227 572 C136 537 59 521 84 602
    C120 702 235 767 348 768 Q235 644 227 572 Z`);
  function skin(source){
    const sheet=document.createElement('canvas');
    sheet.width=W; sheet.height=H;
    const c=sheet.getContext('2d');
    c.save();
    c.clip(hull);
    c.drawImage(source,0,0);
    c.restore();
    // Reserve the transparent lower-left corner of the atlas for the fin.
    c.translate(-50,254);
    const extension=c.createLinearGradient(245,571,318,760);
    extension.addColorStop(0,'#77c8ff');
    extension.addColorStop(.78,'#4477b5');
    extension.addColorStop(1,'#a5bcc9');
    c.fillStyle=extension;
    c.fill(new Path2D('M216 569 Q310 586 355 701 L344 763 Q232 670 216 569 Z'));
    c.clip(farFin);
    c.drawImage(source,0,0);
    return sheet;
  }

  // Each vertex carries depth and local joint weights. Vertical fluke
  // strokes trail the peduncle, while the two pectoral fins pivot separately.
  function meshRenderer(canvas,sheet){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
    if(!gl) return null;
    const program=gl.createProgram();
    function compile(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER,`
      attribute vec3 point;
      uniform vec4 swim;
      uniform vec2 head;
      varying vec2 uv;
      mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        vec2 p=point.xy;
        bool fin=point.z>0.;
        uv=(p+(fin?vec2(-50.,254.):vec2(0.)))/vec2(1536.,1072.);
        vec2 radial=(p-vec2(558.,504.))/vec2(520.,502.);
        float z=265.*sqrt(max(.025,1.-dot(radial,radial)));
        if(fin){
          z=-60.;
          p=vec2(332.,747.)+turn(swim.x)*(p-vec2(332.,747.));
        }else{
          float tail=smoothstep(962.,1210.,p.x);
          float reach=clamp((p.x-970.)/480.,0.,1.);
          float pump=swim.z*tail;
          z-=tail*(85.+125.*reach);
          p=vec2(940.,747.)+turn(pump)*(p-vec2(940.,747.));
          vec2 joint=vec2(940.,747.)+turn(pump)*vec2(269.,-187.);
          p=joint+turn(swim.w*smoothstep(1120.,1285.,point.x))*(p-joint);
          float front=smoothstep(755.,958.,point.y)*smoothstep(628.,722.,point.x)
            *(1.-smoothstep(891.,980.,point.x-(point.y-840.)*.50));
          z+=front*130.;
          p=vec2(748.,823.)+turn(swim.y*front)*(p-vec2(748.,823.));
        }
        vec3 v=vec3(p-vec2(768.,536.),z-120.);
        v.xz=turn(head.x)*v.xz;
        v.yz=turn(head.y)*v.yz;
        gl_Position=vec4(v.xy/vec2(920.,-696.),0.,1.);
      }`);
    compile(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 uv;
      uniform sampler2D atlas;
      void main(){
        gl_FragColor=texture2D(atlas,uv);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const verts=[],triangles=[];
    function grid(x,y,w,h,cols,rows,fin){
      const first=verts.length/3;
      for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
        const ix=verts.length/3;
        verts.push(x+w*i/cols,y+h*j/rows,fin);
        if(i<cols && j<rows){
          if(!fin && x+w*i/cols<336 && y+h*j/rows>=784) continue;
          const k=ix+cols+1;
          triangles.push(ix,ix+1,k,ix+1,k+1,k);
        }
      }
    }
    grid(54,531,326,247,16,12,1);
    grid(0,0,W,H,96,67,0);
    function buffer(target,data){
      gl.bindBuffer(target,gl.createBuffer());
      gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    buffer(gl.ARRAY_BUFFER,new Float32Array(verts));
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles));
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,3,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const swim=gl.getUniformLocation(program,'swim'),head=gl.getUniformLocation(program,'head');
    return state=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4fv(swim,state.swim);
      gl.uniform2fv(head,state.head);
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
    };
  }

  // Same source for software rendering. Keep the flipper in its own plane
  // and pivot the flukes behind the narrowest section of the tail.
  function softwareRenderer(canvas,sheet){
    const c=canvas.getContext('2d');
    if(!c)throw Error('Canvas unavailable');
    const tail=new Path2D('M1086 0 H1536 V785 L1086 492 Z');
    const trunk=new Path2D('M0 0 H1086 V490 L1536 783 V1072 H336 V784 H0 Z');
    return state=>{
      c.setTransform(canvas.width/frameW,0,0,canvas.height/frameH,0,0);
      c.clearRect(0,0,frameW,frameH);
      c.translate((frameW-W)/2,(frameH-H)/2);
      c.imageSmoothingQuality='high';
      const pivot=(x,y,a)=>{c.translate(x,y);c.rotate(a);c.translate(-x,-y);};
      c.save();
      pivot(332,747,state.swim[0]);
      c.drawImage(sheet,4,785,326,247,54,531,326,247);
      c.restore();
      c.save();
      // Project an oscillating fluke with the hinge line held fixed at
      // y = 490 + (x - 1086) * 293/450. Its root meets the body at every angle.
      const a=state.swim[2]+.65*state.swim[3],s=sin(a),d=cos(a)-1;
      const nx=.5456,ny=-.8380,dx=nx*d-ny*s,dy=ny*d+nx*s;
      c.translate(1086,490);
      c.transform(1+nx*dx,nx*dy,ny*dx,1+ny*dy,0,0);
      c.translate(-1086,-490);
      c.clip(tail);
      c.drawImage(sheet,0,0);
      c.restore();
      c.save();
      c.clip(trunk);
      c.drawImage(sheet,0,0);
      c.restore();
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
  const arrive=deck(5,'in'), greet=deck(6,'pose'), depart=deck(4,'out');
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
    const at=ease(t/1.78), away=ease((t-4.37)/1.85);
    const g=clamp((t-1.76)/2.51);
    const pulse=sin(PI*g)**2;
    const beat=tau*pace*t;
    const wave=(1-cos(3*tau*g))*.5*pulse;
    const glide=(1-at)+away;
    const stroke=.42+.58*glide;
    let x=0,y=0,roll=0,zoom=0,yaw=0,nod=0;
    let far=.044+.04*sin(beat), near=.055*cos(beat);
    switch(gesture){
      case 0: far+=.37*wave; roll=.115*pulse;break;
      case 1: far+=.31*wave;near-=.134*wave; y=-.038*wave;break;
      case 2: nod=.16*pulse*sin(2*tau*g); roll=-.16*pulse; y=.055*pulse; break;
      case 3: roll=.128*pulse*sin(tau*2*g);far+=.36*wave;near-=.12*(pulse-wave);break;
      case 4: zoom=.088*pulse;near-=.13*wave;y=-.04*pulse; yaw=.12*pulse;break;
      case 5: roll=.15*pulse;far+=.39*pulse;near-=.14*pulse;nod=-.09*pulse;break;
    }
    const arc=sin(PI*at),start=1-at;
    switch(entrance){
      case 0:x=1.5*start;y+=.18*arc;roll-=.24*arc;break;
      case 1:x=.32*start;y+=1.3*start-.065*arc;roll+=.57*start;break;
      case 2:x=1.39*start;y+=-.97*start+.17*arc;roll-=.36*start;break;
      case 3:x=.22*start;y+=-1.2*start+.09*arc;roll-=.65*start;break;
      case 4:x=1.22*start;y+=1.12*start-.12*arc;roll+=.32*arc;break;
    }
    const leaving=sin(PI*away);
    switch(exit){
      case 0:x-=.27*away;y-=1.25*away;roll+=.71*away;break;
      case 1:x-=.15*away;y+=1.27*away;roll-=.96*away;break;
      case 2:x-=.58*away;y-=1.24*away-.15*leaving;roll+=.56*leaving;break;
      case 3:x+=.53*away-.17*leaving;y+=1.47*away;roll-=1.62*away;break;
    }
    return {
      x,y:y+.017*sin(3*t),size:1+zoom-.47*start-.49*away,
      roll:roll+.029*sin(beat*.62),
      head:[yaw+.045*sin(beat*.54),nod+.028*cos(beat*.6)],
      swim:[far,near,.18*stroke*sin(beat),.20*stroke*sin(beat-1.18)],
      speak:ease((t-1.44)/.34)*(1-ease((t-3.94)/.31)),
      opacity:ease(t/.62)*(1-ease((t-5.05)/.95))
    };
  }
  let render,active,frame=0,began=0,last=0,armed=true,dim;
  function measure(surface=canvas){
    const width=hero.clientWidth,small=width<=650;
    const h=small?min(420,max(340,width*.85)):hero.clientHeight-32;
    const w=small?min(width*1.066,h*1.39):min(width*(width<1120 ? .53:.596),h*1.46);
    const height=w*frameH/frameW;
    const ratio=min(2,window.devicePixelRatio||1,frameW/w);
    dim={w,height,cx:width*(small ? .49:width<1120 ? .746:.719),cy:small?h*.45:h*.483,small,width};
    surface.width=Math.round(w*ratio);
    surface.height=Math.round(height*ratio);
    surface.style.width=w+'px';
    surface.style.height=height+'px';
    if(active)active.label=bubble.offsetWidth;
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
    canvas.style.transform='translate3d('+(x-w/2)+'px,'+(y-height/2)+'px,0) rotate('+state.roll+'rad) scale('+size+')';
    canvas.style.opacity=state.opacity;
    render(state);
    const labelX=max(8,min(width-active.label-16,cx+height*(small ? .10:.19)));
    const labelY=max(12,cy-height*(small ? .47:.448)+sin(t*3)*3);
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

  // Reuse the exact same silhouette when motion is disabled. No WebGL or
  // animation loop is needed to display the still pose.
  const portrait=document.createElement('canvas');
  portrait.className='finnie-portrait';
  portrait.setAttribute('aria-hidden','true');
  let sheet,drawStill;
  function rest(){
    measure(portrait);
    portrait.style.transform='translate('+(dim.cx-dim.w/2)+'px,'+(dim.cy-dim.height/2)+'px)';
    drawStill({swim:[0,0,0,0]});
  }
  function initialise(){
    stop();
    if(!sheet)return;
    try{
      if(motion.matches){
        drawStill??=softwareRenderer(portrait,sheet);
        rest();
        hero.append(portrait);
        hero.classList.add('finnie-rest');
        return;
      }
      portrait.remove();
      hero.classList.remove('finnie-rest');
      render??=meshRenderer(canvas,sheet)||softwareRenderer(canvas,sheet);
      hero.classList.remove('finnie-still');
      armed=true;
      position();
    }catch(e){
      hero.classList.add('finnie-still');
      console.warn('FINNIE',e);
    }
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
  motion.addEventListener('change',initialise);
  new ResizeObserver(()=>{
    if(active)measure();
    else if(portrait.isConnected)rest();
  }).observe(hero);
  stage.hidden=true;
  const source=new Image();
  source.src='/assets/finnie-reference.webp';
  source.decode().then(()=>{
    sheet=skin(source);
    initialise();
  }).catch(()=>hero.classList.add('finnie-still'));
})();
