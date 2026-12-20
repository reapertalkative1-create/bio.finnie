/* FINNIE — Christmas ocean animation for editor and live preview; no export changes. */
(function(){'use strict';
 const paper=document.getElementById('capture-cv'),wrap=document.getElementById('paperWrap'),toggle=document.getElementById('christmasMotionToggle');
 if(!paper||!wrap||!toggle)return;
 const scroller=wrap.parentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)'),small=matchMedia('(max-width: 640px)');
 const layer=document.createElement('div');layer.className='christmas-motion';layer.hidden=true;layer.setAttribute('aria-hidden','true');wrap.appendChild(layer);
 const ocean=document.createElement('div');ocean.className='christmas-ocean';ocean.hidden=true;ocean.setAttribute('aria-hidden','true');document.body.prepend(ocean);
 let enabled=true,inView=true,populated=false,oceanPopulated=false,frame=0;
 function oceanNode(name,vars={}){const node=document.createElement('i');node.className=name;for(const [key,value] of Object.entries(vars))node.style.setProperty('--'+key,value);ocean.appendChild(node);return node;}
 function populateOcean(){
   if(oceanPopulated)return;oceanPopulated=true;
   oceanNode('co-rays');oceanNode('co-caustics');oceanNode('co-floor');
   const compact=small.matches;
   for(let i=0;i<(compact?12:26);i++){
     const edge=i%2?96-(i%5)*2:2+(i%5)*2;
     oceanNode('co-bubble',{x:edge+'%',y:(i*29%101)+'%',size:(5+(i*7)%19)+'px',duration:(13+i%9)+'s',delay:(-i*1.93)+'s',sway:(i%2?-26:26)+'px'});
   }
   for(let i=0;i<(compact?14:28);i++)oceanNode('co-snow',{x:((i*37+9)%100)+'%',y:((i*23)%100)+'%',size:(2+i%4)+'px',duration:(11+i%13)+'s',delay:(-i*1.57)+'s',sway:(i%2?-36:36)+'px'});
   for(let i=0;i<(compact?3:6);i++)oceanNode('co-fish',{y:(25+i*11)+'%',size:(28+i%3*13)+'px',duration:(26+i*6)+'s',delay:(-i*8.1)+'s'});
   for(let i=0;i<(compact?5:10);i++)oceanNode('co-star',{x:(i%2?93-(i%3)*2:3+(i%3)*2)+'%',y:(8+i*9)+'%',size:(7+i%3*4)+'px',duration:(4+i%4)+'s',delay:(-i*1.2)+'s'});
 }
 const make=(className,vars={})=>{const el=document.createElement('i');el.className=className;for(const [key,value] of Object.entries(vars))el.style.setProperty('--'+key,value);layer.appendChild(el);};
 function populate(){
   if(populated)return;populated=true;
   make('cm-rays');make('cm-halo');
   const compact=small.matches,n=compact?10:18;
   for(let i=0;i<n;i++){
     const side=i%2,x=side?94+(i%3)*1.5:1+(i%3)*1.5;
     make('cm-bubble',{x:x+'%',y:(6+(i*37)%91)+'%',size:(6+(i*7)%11)+'px',duration:(8+(i*3)%7)+'s',delay:(-i*1.73)+'s',sway:((side?-1:1)*(5+i%5*3))+'px'});
   }
   for(let i=0;i<(compact?7:12);i++){
     const x=i<4?12+i*24:(i%2?96:2);
     make('cm-snow',{x:x+'%',y:(i<4?2+(i%2)*3:8+(i*29)%82)+'%',size:(2+i%3)+'px',duration:(9+i%5)+'s',delay:(-i*2.3)+'s',sway:((i%2?1:-1)*12)+'px'});
   }
   const points=[[5,4],[24,2],[76,3],[96,11],[3,24],[97,35],[2,51],[97,64],[3,80],[96,87],[24,96],[49,97],[75,95]];
   for(const [i,[x,y]] of points.entries()){
     if(compact&&i%2)continue;
     make('cm-glint',{x:x+'%',y:y+'%',size:(8+i%3*4)+'px',duration:(4+i%4)+'s',delay:(-i*.83)+'s',glow:i%3===0?'#ffe29b':'#e7faff'});
   }
 }
 function update(){
   frame=0;
   const active=window.FinnieCVTheme?.active,christmas=active==='christmas',tet=active==='tet',allow=christmas&&!reduced.matches,allowTet=tet&&!reduced.matches;
   document.body.classList.toggle('christmas-editor',christmas);
   document.body.classList.toggle('tet-editor',tet);
   document.body.classList.toggle('tet-animated',allowTet&&enabled&&!document.hidden);
   document.body.classList.toggle('christmas-animated',allow&&enabled&&!document.hidden);
   ocean.hidden=!christmas;
   if(christmas)populateOcean();
   ocean.toggleAttribute('data-paused',!allow||!enabled||document.hidden);
   toggle.hidden=!(allow||allowTet);
   toggle.setAttribute('aria-pressed',String(enabled));
   toggle.textContent=(tet?'✿ ':'❄ ')+'Hiệu ứng: '+(enabled?'Bật':'Tắt');
   toggle.title=(enabled?'Tắt':'Bật')+' hiệu ứng '+(tet?'Tết':'Giáng sinh')+' toàn trang';
   scroller.classList.toggle('christmas-water',christmas);
   const w=paper.offsetWidth,h=paper.offsetHeight,show=allow&&enabled&&w>0&&h>0&&paper.height>200;
   layer.hidden=!show;
   if(show){populate();layer.style.left=paper.offsetLeft+'px';layer.style.top=paper.offsetTop+'px';layer.style.width=w+'px';layer.style.height=h+'px';}
   layer.toggleAttribute('data-paused',!show||!inView||document.hidden);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 toggle.addEventListener('click',()=>{enabled=!enabled;schedule();});
 for(const e of ['resize','cv-preview-rendered','cv-view-changed'])window.addEventListener(e,schedule);
 document.addEventListener('visibilitychange',schedule);
 const listen=(mq,fn)=>{if(mq.addEventListener)mq.addEventListener('change',fn);else mq.addListener?.(fn);};
 listen(reduced,schedule);listen(small,()=>{layer.replaceChildren();for(const node of Array.from(ocean.children)){if(node.tagName==='I')node.remove();}populated=false;oceanPopulated=false;schedule();});
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(schedule);observer.observe(paper);observer.observe(wrap);}
 if(typeof IntersectionObserver!=='undefined'){const observer=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??true;schedule();});observer.observe(paper);}
 window.FinnieCVTheme?.ready?.then(schedule,schedule);schedule();
})();
