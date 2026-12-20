/* Lucian UX/UI Prompt #428 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#428 */
(function(){'use strict';
 const root=document.querySelector('#tgSendDialog .u428'),cd=root.querySelector('.u428-cd'),fm=root.querySelector('.u428-fm'),go=document.getElementById('tgSend'),again=root.querySelector('.u428-again'),summary=root.querySelector('.u428-summary');
 let timers=[];const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function pending(on){if(on)go.setAttribute('aria-busy','true');else go.removeAttribute('aria-busy');}
 function reset(){timers.forEach(clearTimeout);timers=[];root.classList.remove('is-sent');cd.classList.remove('is-fold','is-fly');cd.style.width='';cd.style.height='';root.style.minHeight='';fm.inert=false;again.tabIndex=-1;pending(false);}
 function success(count){pending(false);summary.textContent='Đã gửi ảnh CV kèm nội dung đến '+count+' người nhận.';cd.style.width=cd.offsetWidth+'px';cd.style.height=cd.offsetHeight+'px';root.style.minHeight='260px';fm.inert=true;again.tabIndex=-1;const later=(fn,ms)=>timers.push(setTimeout(fn,reduced()?0:ms));later(()=>{void cd.offsetWidth;cd.classList.add('is-fold');},450);later(()=>cd.classList.add('is-fly'),1900);later(()=>{root.classList.add('is-sent');again.tabIndex=0;again.focus({preventScroll:true});},2550);}
 again.addEventListener('click',()=>{reset();document.getElementById('tgCaption').focus({preventScroll:true});});
 window.FinnieTelegramMotion={pending,reset,success};
})();
