import {skin,W,H} from './finnie-skin.js';
import {initial,validStyle,designs,effects,decorate,resetEffect,animateBubble} from './bubble-styles.js';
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
  const frameW=1840,frameH=1392;
  // Animate the lids and jaw on a small local texture in the same UV space
  // as the head. Never repaint the reference artwork or the static portrait.
  function expressionPainter(sheet,upload){
    const patch=document.createElement('canvas');
    const x0=256,y0=368;
    patch.width=512;patch.height=368;
    const c=patch.getContext('2d');
    c.translate(-x0,-y0);
    function ramp(x,y,x1,y1,...colors){
      const grad=c.createLinearGradient(x,y,x1,y1);
      colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
      return grad;
    }
    const eyes=[
      {
        area:new Path2D('M269 514 C269 437 304 384 349 377 C391 371 391 422 369 475 Q346 488 337 523 Q309 532 269 514Z'),
        skin:ramp(272,440,377,472,'#acdafa','#72b8f8','#4ca1ee'),
        open:[271,514,288,420,375,340,379,427],
        closed:[282,491,299,453,337,436,362,456],
        floor:[270,519,292,529,321,530,341,524]
      },{
        area:new Path2D('M578 566 C565 492 616 437 685 456 C755 477 772 569 710 629 Q688 625 658 619 Q620 606 578 574Z'),
        skin:ramp(586,555,738,507,'#2084e4','#1471cf','#1254ae'),
        open:[579,558,577,403,790,449,728,597],
        closed:[590,554,627,502,688,525,719,586],
        floor:[575,570,611,604,651,627,717,632]
      }
    ];
    function blink(eye,amount){
      if(amount<.002)return;
      const {area,skin,open,closed,floor}=eye;
      const line=open.map((v,i)=>v+(closed[i]-v)*amount);
      const lower=floor.map((v,i)=>v+(closed[i]-v)*amount);
      c.save();
      c.clip(area);
      c.globalAlpha=min(1,amount*5);
      c.fillStyle=skin;
      // Upper lid travels farther than the lower lid. At closure the
      // two edges meet on the same curved lash, with no white seam.
      const cover=(p,top)=>{
        c.beginPath();
        c.moveTo(250,top?340:660);
        c.lineTo(250,p[1]);c.lineTo(p[0],p[1]);
        c.bezierCurveTo(...p.slice(2));
        c.lineTo(775,p[7]);c.lineTo(775,top?340:660);
        c.closePath();c.fill();
      };
      cover(line,true);cover(lower,false);
      if(amount>.94)c.fill(area);
      c.restore();
      c.save();
      c.globalAlpha=min(1,amount*4);
      c.strokeStyle='#102447';c.lineWidth=9+3*amount;
      c.filter='blur(1.5px)';
      c.lineCap='round';c.shadowColor='#08245199';c.shadowBlur=5;
      c.beginPath();c.moveTo(line[0],line[1]);c.bezierCurveTo(...line.slice(2));c.stroke();
      c.restore();
    }
    const chin=ramp(382,732,511,610,'#e2dad8','#efe6e4','#e1dadc','#c8c1c6');
    const inside=ramp(400,549,439,691,'#873a44','#4c1220','#863740');
    function jaw(close){
      if(close<.002)return;
      c.save();
      c.globalAlpha=ease(close/.24);
      const h=1-close;
      // Feather the rim into the cheek while retaining the fixed upper lip.
      const outside=new Path2D('M348 555 C393 508 448 600 541 595 C507 689 467 728 393 705 C365 694 354 655 348 555Z');
      c.filter='blur(7px)';c.fillStyle=chin;c.fill(outside);
      c.filter='blur(2px)';
      c.fill(new Path2D('M352 559 C394 518 446 606 536 596 C500 678 462 722 397 700 C367 690 360 641 352 559Z'));
      const mouth=new Path2D();
      mouth.moveTo(355,559);
      mouth.bezierCurveTo(396,514+6*close,444,611,532,598);
      mouth.bezierCurveTo(478,621+64*h,423,600+139*h,387,580+108*h);
      mouth.quadraticCurveTo(366,570+86*h,355,559);
      mouth.closePath();
      c.shadowColor='#884a5288';c.shadowBlur=6;c.shadowOffsetY=4;
      c.fillStyle=inside;c.fill(mouth);c.shadowBlur=0;c.shadowOffsetY=0;
      c.clip(mouth);
      const lift=close*34;
      c.fillStyle=ramp(445,609-lift,430,706-lift,'#963743','#d2626c','#fb9190');
      c.beginPath();c.moveTo(378,703-lift);
      c.bezierCurveTo(371,625-lift,417,599-lift,444,621-lift);
      c.quadraticCurveTo(477,612-lift,509,638-lift);
      c.lineTo(500,721);c.lineTo(379,721);c.fill();
      c.restore();
    }
    let neutral=true;
    return face=>{
      const [left,right,close]=face||[0,0,0];
      const idle=max(left,right,close)<.002;
      if(idle && neutral)return;
      c.clearRect(x0,y0,patch.width,patch.height);
      c.drawImage(sheet,x0,y0,patch.width,patch.height,x0,y0,patch.width,patch.height);
      blink(eyes[0],left);
      blink(eyes[1],right);
      jaw(close);
      upload(patch,x0,y0);
      neutral=idle;
    };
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
      attribute vec2 point;
      uniform vec4 swim;
      uniform vec2 head;
      varying vec2 uv;
      mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        vec2 p=point.xy;
        uv=p/vec2(1536.,1072.);
        vec2 radial=(p-vec2(558.,504.))/vec2(520.,502.);
        float z=265.*sqrt(max(.025,1.-dot(radial,radial)));
        // Fade the stroke into a fixed shoulder. No second mesh can
        // drift away from the cheek when the head turns in depth.
        float span=min(0.,p.x-201.-.59*(p.y-570.))*smoothstep(528.,540.,p.y);
        // Turn the outer flipper as a unit so its rounded tip keeps its shape.
        if(span<0.){
          vec2 shoulder=vec2(246.,617.);
          vec2 raised=shoulder+turn(.72*swim.x)*(p-shoulder)-vec2(37.,28.)*swim.x;
          p=mix(p,raised,min(-span/82.,1.));
        }
        {
          // Keep the mushroom brim still above the moving tail.
          float tail=smoothstep(962.,1210.,p.x)*
            max(smoothstep(1076.,1090.,p.x),smoothstep(581.,659.,p.y));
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
    function grid(x,y,w,h,cols,rows){
      const first=verts.length/2;
      for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
        const ix=verts.length/2;
        verts.push(x+w*i/cols,y+h*j/rows);
        if(i<cols && j<rows){
          const k=ix+cols+1;
          triangles.push(ix,ix+1,k,ix+1,k+1,k);
        }
      }
    }
    grid(0,0,W,H,96,67);
    function buffer(target,data){
      gl.bindBuffer(target,gl.createBuffer());
      gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    buffer(gl.ARRAY_BUFFER,new Float32Array(verts));
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles));
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const swim=gl.getUniformLocation(program,'swim'),head=gl.getUniformLocation(program,'head');
    const paint=expressionPainter(sheet,(patch,x,y)=>{
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,patch);
    });
    return state=>{
      paint(state.face);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4fv(swim,state.swim);
      gl.uniform2fv(head,state.head);
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
    };
  }

  // Canvas fallback uses the same shoulder line and stroke as WebGL.
  function softwareRenderer(canvas,sheet){
    const c=canvas.getContext('2d');
    if(!c)throw Error('Canvas unavailable');
    const tail=new Path2D('M1086 0 H1536 V785 L1086 492 Z');
    // A narrow overlap along the stationary hinge covers subpixel antialiasing.
    // Approximate the bend with adjoining bands. The outer band translates
    // with the tip while the inside edge stays on the original shoulder line.
    const bands=[[0,48,0,48],[48,98,48,86],[98,160,86,104]].map(([start,end,lift,tip])=>{
      const a=179.4-start,b=175.4-end;
      const clip=new Path2D(`M${a} 530 l159.3 270 H${b+159.3} L${b} 530 Z`);
      return {clip,start,lift,slope:(tip-lift)/(end-start)};
    });
    const trunk=new Path2D('M0 0 H1086 V490 L1536 783 V1072 H495.18 L175.4 530 H0 Z');
    let overlay;
    const paint=expressionPainter(sheet,(patch,x,y)=>{overlay={patch,x,y};});
    return state=>{
      paint(state.face);
      c.setTransform(canvas.width/frameW,0,0,canvas.height/frameH,0,0);
      c.clearRect(0,0,frameW,frameH);
      c.translate((frameW-W)/2,(frameH-H)/2);
      c.imageSmoothingQuality='high';
      const stroke=state.swim[0];
      const reach=stroke*(stroke>0 ? .19 : -.18);
      for(const {clip,start,lift,slope} of bands){
        const dy=stroke*slope*1.32,dx=reach*slope;
        c.save();
        c.translate(201-start-reach*lift,570-1.32*lift*stroke);
        c.transform(1+dx,dy,-.59*dx,1-.59*dy,0,0);
        c.translate(start-201,-570);
        c.clip(clip);
        c.drawImage(sheet,0,530,350,270,0,530,350,270);
        c.restore();
      }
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
      if(overlay && state.face && max(...state.face)>.002)
        c.drawImage(overlay.patch,overlay.x,overlay.y);
      c.restore();
    };
  }
  // Draw the route and greeting from independent shuffled decks. The next round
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
  // Each leg meets a real edge of the banner. A through route keeps the
  // snout ahead of the tail without flipping the character mid-stroke.
  const routes=[
    ['left','right'],['right','left'],['top','left'],
    ['top','right'],['left','top'],['right','top']
  ];
  const route=deck(routes.length,'route'),greet=deck(10,'pose'),bend=deck(4,'curve');
  const header=document.querySelector('.fn-header');
  let phrases=['Xin chào!', 'Chào bạn!', 'Finnie chào bạn!', 'Rất vui gặp bạn!'];
  let saying=deck(phrases.length,'text');
  const shapes=Object.keys(designs), moves=Object.keys(effects).filter(key=>key!=='none');
  const nextShape=deck(shapes.length,'shape'),nextMove=deck(moves.length,'move');
  let style=initial, effect='none', seen=-1;
  function pickStyle(){
    const design=style.randomDesign?shapes[nextShape()]:style.design;
    effect=style.randomEffect?moves[nextMove()]:style.effect;
    decorate(bubble,{...style,design});
  }
  function refreshSettings(){return fetch('/api/greetings',{cache:'no-store'}).then(async response=>{
    if(!response.ok)return;
    const data=await response.json();
    if(!Array.isArray(data.phrases)||!data.phrases[data.selected])return;
    if(data.version<=seen)return;
    seen=data.version;
    style=validStyle(data.style)?data.style:initial;
    phrases=data.phrases;
    saying=data.random?deck(phrases.length,'text'):()=>data.selected;
    // A slow connection may finish after the first swim starts.
    if(!stage.hidden){
      const phrase=data.random && phrases.includes(bubble.textContent)?bubble.textContent:phrases[saying()];
      if(active)active.phrase=phrase;
      showGreeting(phrase,facingRight);
      if(active?.talking)animateBubble(bubble,effect);
    }
  }).catch(()=>{});}
  const settings=refreshSettings();
  window.addEventListener('storage',e=>{if(e.key==='finnie.greetings.version')refreshSettings();});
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

  function visit(){
    const [entrance,exit]=routes[route()];
    return {entrance,exit,gesture:greet(),curve:bend(),phrase:phrases[saying()],
      pace:.91+Math.random()*.26,speed:.955+Math.random()*.095,
      phase:tau*Math.random(),depth:.48+Math.random()*.18,
      blinkAt:1.12+Math.random()*.34,winkAt:2.8+Math.random()*.62};
  }

  function expression(t,v){
    // Short downstroke and slower reopening, with a separate goodbye blink.
    const blink=(start,hold)=>ease((t-start)/.095)*(1-ease((t-start-.095-hold)/.16));
    const both=max(blink(v.blinkAt,.042),blink(4.16,.052));
    const wink=blink(v.winkAt,.135);
    const side=v.gesture%3;
    const left=max(both,side===0?0:wink),right=max(both,side===1?0:wink);
    const count=max(2,min(6,v.phrase.split(/\s+/).length));
    const syllable=(t-1.69)*(count===2?2.36:2.68);
    const talk=ease((t-1.49)/.19)*(1-ease((syllable-count)/.40));
    const gap=cos(PI*clamp(syllable/count)*count)**2;
    const laugh=.52*blink(3.63,.03);
    return [left,right,max(.876*talk*gap,laugh)];
  }

  function poseAt(t,v,box,trail=false){
    const {entrance,exit,curve,gesture,pace,phase,depth}=v;
    const {cx,cy,width,height}=box;
    const mirror=entrance==='left'||exit==='right'?-1:1;
    const u=clamp(t/1.86),r=clamp((t-4.37)/1.87);
    const start=(1-u)**2*(1+.56*u),away=r*r*(1.56-.56*r);
    const glide=start+away;
    const fly=clamp((t-1.86)/2.46);
    const pulse=sin(PI*fly)**2;
    // Accelerate before leaving, glide between strokes and let the tail
    // tips lag the root. Keep the pitch and the fin beat out of phase.
    const cruise=1-ease((t-1.02)/.95)+ease((t-3.91)/1.02);
    const beat=phase+tau*pace*(t+.17*sin(1.13*t)+.48*r*r);
    const kick=sin(beat)+.14*sin(2*beat-.6);
    const wave=(1-cos(3*tau*fly))*.5*pulse;
    let x=0,lift=0,roll=0,zoom=0,yaw=0,nod=0;
    // Every pose gets three full waves. Fade only the entry and release,
    // otherwise the first and last strokes disappear under the body bob.
    const envelope=ease(fly/.14)*ease((1-fly)/.14);
    const phaseShift=.22*sin(tau*fly+phase);
    const salute=.12-(.56+.026*sin(beat*.43))*cos(3*tau*fly+phaseShift);
    const far=(.058+.052*sin(beat-.64))*(1-envelope)+salute*envelope;
    let near=.065*cos(beat-.76);
    switch(gesture){
      case 0:roll=.12*pulse;break;
      case 1:near-=.145*wave;lift=.046*wave;break;
      case 2:nod=.16*pulse*sin(2*tau*fly);roll=-.16*pulse;lift=.033*pulse;break;
      case 3:roll=.16*pulse*sin(tau*2*fly);near-=.12*(pulse-wave);break;
      case 4:zoom=.079*pulse;near-=.13*wave;lift=.036*pulse;yaw=.12*pulse;break;
      case 5:roll=.17*pulse;near-=.14*pulse;nod=-.09*pulse;break;
      case 6:x=.049*sin(tau*fly)*pulse;roll=.22*sin(tau*fly)*pulse;break;
      case 7:zoom=-.095*pulse;lift=.058*wave;nod=-.13*wave;break;
      case 8:roll=.19*pulse*cos(tau*fly);near-=.12*pulse;yaw=-.11*pulse;break;
      case 9:zoom=.061*wave;lift=.056*pulse;roll=-.12*wave;break;
    }

    // Distances use the actual hero bounds rather than a fixed offset. The
    // whole silhouette clears the chosen edge even on ultrawide screens.
    const edgeX=side=>side==='left'?-cx/height-.43:(width-cx)/height+.43;
    const edgeY=cy/height+.40;
    const bendIn=sin(PI*start),bendOut=sin(PI*away);
    const amplitude=[.046,.119,.076,.15][curve];
    if(entrance==='top'){
      x+=mirror*(.13+.055*curve)*bendIn;
      lift+=edgeY*start;
      roll-=.70*start+.20*bendIn;
    }else{
      x+=edgeX(entrance)*start;
      lift+=amplitude*bendIn*(1+.33*cos(PI*curve*start))+.025*start;
      roll+=.17*bendIn*cos(PI*start*1.5);
    }
    if(exit==='top'){
      x-=mirror*(.085+.047*curve)*bendOut;
      lift+=edgeY*away;
      roll+=1.09*ease(r);
    }else{
      x+=edgeX(exit)*away;
      lift+=(.048+amplitude)*away;
      roll+=(.10+.04*curve)*bendOut;
    }
    const bob=.014*(1+sin(beat-.42))+.009*(1+sin(t*2.15+phase));
    // Ease into a level or rising departure. No route uses the bottom.
    const atRest=.014*(1+sin(phase+tau*pace*(4.37+.17*sin(1.13*4.37))-.42))
      +.009*(1+sin(4.37*2.15+phase));
    const y=-lift-(r?atRest:bob);
    const strength=.50+.48*cruise;
    return {
      x,y,mirror,size:1+zoom-(1-depth)*glide-.043*bendOut,
      roll:mirror*(roll+.048*sin(beat-1.3)+.018*sin(2.16*t)),
      head:[yaw+.063*sin(beat*.53),nod+.049*cos(beat*.6)],
      swim:[far,near,.19*strength*kick,.229*strength*sin(beat-1.28)],
      greeting:u===1 && r===0,
      face:trail?null:expression(t,v)
    };
  }
  let render,active,frame=0,began=0,last=0,armed=true,dim;
  let nextVisit=null,facingRight=false;
  const artHeight=width=>min(420,max(340,width*.85));
  function measure(surface=canvas){
    const width=hero.clientWidth,small=width<=650;
    const h=small?artHeight(width):hero.clientHeight-32;
    const w=small?min(width*1.066,h*1.39):min(width*(width<1120 ? .53:.596),h*1.46);
    const height=w*frameH/frameW;
    const ratio=min(2,window.devicePixelRatio||1,frameW/w);
    dim={w,height,cx:width*(small ? .49:width<1120 ? .746:.719),cy:small?h*.45:h*.483,small,width};
    surface.width=Math.round(w*ratio);
    surface.height=Math.round(height*ratio);
    surface.style.width=w+'px';
    surface.style.height=height+'px';
    placeGreeting();
  }
  // The callout belongs to the hero. Scrolling selects a different anchor
  // only when the current one would collide with the header or viewport edge.
  function placeGreeting(){
    if(!dim || stage.hidden)return;
    const {width,height,cx,cy,small}=dim;
    const box=stage.getBoundingClientRect();
    const top=max(0,(header?.getBoundingClientRect().bottom||0)-box.top);
    if(motion.matches)stage.style.visibility=top>visitLimit()?'hidden':'visible';
    const w=bubble.offsetWidth,h=bubble.offsetHeight;
    dim.offset=small ? min(30,max(0,h-56)*.55) : 0;
    const minX=small?14:width*.51,maxX=width-w-14;
    const bound=x=>max(minX,min(maxX,x));
    const dir=facingRight?1:-1;
    const limit=small ? box.height*.82-10 : box.height-68;
    const above=max(24,cy-height*.33-h-14);
    const below=min(limit-h,cy+height*.32);
    const middle=cy-h/2;
    const fits=y=>y>=top+12 && y+h<=innerHeight-box.top-12;
    let side,x,y,target;
    if(fits(above)){
      side='above';
      target=cx-dir*height*.13;
      x=bound(target-(facingRight?w-20:20));
      y=above;
    }else if(fits(below)){
      side='below';
      target=cx+dir*height*.19;
      x=bound(target-(facingRight?20:w-20));
      y=below;
    }else{
      // Short landscape viewports may only have space next to the dolphin.
      side=facingRight?'left':'right';
      x=facingRight?minX:maxX;
      // Even on very short screens jump between fixed positions in the
      // artwork instead of pinning the label under the navigation bar.
      const step=max(1,min(64,innerHeight-box.top-top-h-24));
      const next=Math.ceil((top+12)/step)*step;
      y=fits(middle)?middle:min(next,box.height-h-8,visitLimit()+12);
      target=x+w/2;
    }
    bubble.dataset.side=side;
    bubble.style.setProperty('--pointer',Math.round(max(12,min(w-12,target-x)))+'px');
    bubble.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
  }
  function showGreeting(phrase,right){
    facingRight=right;
    resetEffect(bubble);
    bubble.textContent=phrase;
    pickStyle();
    stage.hidden=false;
    placeGreeting();
  }
  function stop() {
    clearTimeout(nextVisit);
    nextVisit=null;
    cancelAnimationFrame(frame);
    stage.hidden=true;
    resetEffect(bubble);
    bubble.style.visibility='';
    stage.style.visibility='';
    active=null;
  }
  function tick(now) {
    if (!active) return;
    if (!began) began=now;
    const t=(now-began)*.001*active.speed;
    if (t>6.24) {stop();position();return;}
    frame=requestAnimationFrame(tick);
    if(now-last<1000/42) return;
    last=now;
    const state=poseAt(t,active,dim);
    const {w,height,cx,cy,small,width}=dim;
    const x=cx+height*state.x, y=cy+height*state.y+dim.offset;
    const size=state.size;
    canvas.style.transform='translate3d('+(x-w/2)+'px,'+(y-height/2)+'px,0) rotate('+state.roll+'rad) scale('+(state.mirror*size)+','+size+')';
    // Swim behind the copy without obscuring the job links.
    const contrast=small?1:.46+.54*ease((x/width-.39)/.23);
    canvas.style.opacity=contrast;
    render(state);
    // Use the same arrival and departure as the swimmer, even at varied speeds.
    if(state.greeting!==active.talking){
      active.talking=state.greeting;
      bubble.style.visibility=state.greeting?'':'hidden';
      if(state.greeting)animateBubble(bubble,effect);
      else resetEffect(bubble);
    }
    // Advect small bubbles from earlier positions of the tail, so they
    // trail the swimmer rather than remaining glued to its face.
    foam.forEach((b,i)=>{
      const period=.87+.12*(i%5);
      const age=(t+i*.271)%period;
      const u=age/period;
      const past=poseAt(max(0,t-age),active,dim,true);
      const theta=past.roll;
      const tx=.387*past.mirror*past.size;
      const ty=(-.048+.155*past.swim[2])*past.size;
      const dx=past.x+tx*cos(theta)-ty*sin(theta)+.037*sin(7*i+3*u);
      const dy=past.y+ty*cos(theta)+tx*sin(theta)-u*(.21+.048*(i%4))+.053*cos(i*3);
      const scale=(.12+.2*u+.16*(i%4))*past.size;
      b.style.opacity=.78*sin(PI*u)*ease((t-age)*3)*(1-ease((t-5.45)/.7));
      b.style.transform='translate3d('+(cx+dx*height)+'px,'+(cy+dy*height+dim.offset)+'px,0) scale('+scale+')';
    });
  }
  function play() {
    if (motion.matches || document.hidden || !render) return;
    stop();
    measure();
    active=visit();
    canvas.style.opacity=0;
    // Keep the text measurable for placement without flashing on the first frame.
    bubble.style.visibility='hidden';
    showGreeting(active.phrase,active.entrance==='left'||active.exit==='right');
    began=last=0;
    frame=requestAnimationFrame(tick);
  }
  function visitLimit(){
    const width=hero.clientWidth;
    return width<=650 ? artHeight(width)-148 : hero.offsetHeight*.52;
  }
  function position() {
    placeGreeting();
    if (scrollY>8) armed=true;
    if (motion.matches || document.hidden || !render) return;
    if (scrollY>visitLimit()) {
      if (active || nextVisit!==null) stop();
    } else if (scrollY<=3 && armed) {
      armed=false;
      play();
    } else if (!active && nextVisit===null) {
      // Start one fresh pause after each swim. A manual greeting cancels it.
      nextVisit=setTimeout(()=>{
        nextVisit=null;
        if (scrollY<=visitLimit()) play();
      },5000+pick(5001));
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
        showGreeting(phrases[saying()],false);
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
    if(document.hidden) {if(active)armed=true;if(!motion.matches)stop();}
    else position();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stop();render=null;hero.classList.add('finnie-still');
  });
  canvas.addEventListener('webglcontextrestored',initialise);
  motion.addEventListener('change',initialise);
  new ResizeObserver(placeGreeting).observe(bubble);
  window.addEventListener('resize',placeGreeting);
  new ResizeObserver(()=>{
    if(active)measure();
    else if(portrait.isConnected)rest();
  }).observe(hero);
  stage.hidden=true;
  const source=new Image();
  source.src='/assets/finnie-reference.webp';
  Promise.all([source.decode(),Promise.race([settings,new Promise(resolve=>setTimeout(resolve,1200))])]).then(()=>{
    sheet=skin(source);
    initialise();
  }).catch(()=>hero.classList.add('finnie-still'));
})();
