/* Small decorative layer, mounted only on Tet; animation state shared with existing toggle. */
(function(){
 'use strict';
 const body=document.body;let stage;
 function mount(){if(stage||!body.classList.contains('tet-editor'))return;
  stage=document.createElement('div');stage.className='tet-stage';stage.setAttribute('aria-hidden','true');
  const add=(cls,vars={})=>{const i=document.createElement('i');i.className=cls;for(const [k,v] of Object.entries(vars))i.style.setProperty('--'+k,v);stage.append(i);};
  add('tet-lantern');add('tet-lantern');
  for(let i=0;i<22;i++)add('tet-petal',{x:(i*37%100)+'%',y:(i*23%90)+'%',size:(5+i%6*2)+'px',color:i%2?'#ff8fb0':'#ffdb64',time:(10+i%8)+'s',delay:(-i*1.23)+'s'});
  for(let i=0;i<4;i++)add('tet-firework',{x:(4+i*29)+'%',y:(12+i%2*48)+'%',delay:(-i*1.73)+'s'});
  body.prepend(stage);observer.disconnect();
 }
 const observer=new MutationObserver(mount);observer.observe(body,{attributes:true,attributeFilter:['class']});mount();
})();
