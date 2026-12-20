/* Tet's own toggle; no Christmas scripts needed on this page. */
(function(){
 'use strict';
 const button=document.getElementById('christmasMotionToggle');
 if(!button)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let enabled=true;
 function update(){
  const allow=!reduced.matches;
  document.body.classList.toggle('tet-animated',allow&&enabled&&!document.hidden);
  button.hidden=!allow;
  button.setAttribute('aria-pressed',String(enabled));
  button.textContent='✿ Hiệu ứng: '+(enabled?'Bật':'Tắt');
 }
 button.addEventListener('click',()=>{enabled=!enabled;update();});
 document.addEventListener('visibilitychange',update);
 if(reduced.addEventListener)reduced.addEventListener('change',update);else reduced.addListener?.(update);
 update();
})();
