/* FINNIE — built-in original Christmas artwork. */
(function(){'use strict';
 const christmasUrl='/assets/template/christmas-original-527c35e5.png';
 const tetUrl='/assets/template/tet-original-24f6d085.png';
 const marker=typeof document!=='undefined'?document.documentElement?.dataset?.cvTheme:null;
 const fixed=['default','christmas','tet'].includes(marker)?marker:null;
 let current={active:fixed||'default',templates:[]},image=null,christmasPromise=null,tetPromise=null,loadError=null;
 function tetImage(){if(!tetPromise){tetPromise=(async()=>{const i=new Image();i.src=tetUrl;await window.FinnieImageCV.readyImage(i);return i;})().catch(e=>{tetPromise=null;throw e;});}return tetPromise;}
 function christmasImage(){if(!christmasPromise){christmasPromise=(async()=>{const i=new Image();i.src=christmasUrl;await window.FinnieImageCV.readyImage(i);return i;})().catch(e=>{christmasPromise=null;throw e;});}return christmasPromise;}
 async function prepare(data){let image=null;if(data.active==='christmas'){[image]=await Promise.all([christmasImage(),window.FinnieChristmasOriginal?.preparePortrait()]);}else if(data.active==='tet'){[image]=await Promise.all([tetImage(),window.FinnieTetOriginal.preparePortrait()]);}else{const item=(data.templates||[]).find(t=>t.id===data.active);if(item){image=new Image();image.src=item.image;await window.FinnieImageCV.readyImage(image);}}return {active:data.active,image};}
 async function apply(data){const next=await prepare(data);current=data;image=next.image;}
 async function refresh(){if(fixed)return;const r=await fetch('/api/cv-theme',{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('Không tải được mẫu CV.');await apply(await r.json());}
 // Wait for the page's own renderer scripts before preparing its artwork.
 const scriptsReady=fixed&&fixed!=='default'&&document.readyState==='loading'
  ?new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true})):Promise.resolve();
 const ready=scriptsReady.then(()=>fixed?apply({active:fixed,templates:[]}):refresh()).catch(e=>{
  loadError=e;current={active:fixed||'default',templates:[]};image=null;
 });
 window.FinnieCVTheme={ready,refresh,apply,prepare,christmasUrl,tetUrl,fixed,get loadError(){return loadError;},get active(){return current.active;},get image(){return image;}};
})();
