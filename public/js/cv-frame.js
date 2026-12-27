(() => {
 const expand=document.querySelector('#expand');
 function toggle(wide){
  document.body.classList.toggle('wide',wide);
  expand.setAttribute('aria-pressed',String(wide));
  expand.title=wide?'Thu gọn biểu mẫu':'Mở rộng biểu mẫu';
  expand.setAttribute('aria-label',expand.title);
  expand.querySelector('path').setAttribute('d',wide?'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6':'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
 }
 expand.onclick=()=>toggle(!document.body.classList.contains('wide'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 const form=document.querySelector('iframe'),loading=document.querySelector('.loading');
 // Never cover a slow or partially loaded form indefinitely.
 loading.hidden=false;
 const timer=setTimeout(()=>{loading.hidden=true},5000);
 form.addEventListener('load',()=>{clearTimeout(timer);loading.hidden=true});
 form.src=document.querySelector('.actions a').href;
})();
