/* FINNIE: load supplied artwork lazily, retain existing ocean fallback if unavailable. */
(function(){'use strict';
 const root=new URL('../assets/noel/',document.currentScript.src);
 let loaded=false,loading=false,failed=false;
 const ocean=()=>document.querySelector('.christmas-ocean');
 function add(stage,tag,cls,x,y,w,h){const el=document.createElement(tag);el.className=cls;Object.assign(el.style,{left:x/1655*100+'%',top:y/928*100+'%'});if(w!=null){el.style.width=w/1655*100+'%';el.style.height=h/928*100+'%';}stage.append(el);return el;}
 async function mount(){
   const host=ocean();if(!host||host.hidden||loaded||loading||failed)return;loading=true;
   try{const response=await fetch(new URL('layers.json',root));if(!response.ok)throw Error('Noel layers missing');const data=await response.json();if(!Array.isArray(data)||!data.some(x=>x.file==='00-nen-nuoc.svg'))throw Error('Invalid layers');
   const stage=document.createElement('div');stage.className='noel-stage';stage.setAttribute('aria-hidden','true');
   const images=[];let i=0;
   for(const item of data){if(!/^[\w-]+\.svg$/.test(item.file)||!Array.isArray(item.bbox)||item.bbox.length!==4)continue;const [x,y,x2,y2]=item.bbox;if(![x,y,x2,y2].every(Number.isFinite)||x2<=x||y2<=y)continue;
     const kind=item.file.includes('cay-thong')?'tree':item.animation;const img=add(stage,'img','noel-art '+kind,x,y,x2-x,y2-y);img.alt='';img.draggable=false;img.decoding='async';img.style.setProperty('--time',(kind==='bubble'?10+i%8:kind==='float'||kind==='floatReverse'?5+i%3:7+i%5)+'s');img.style.setProperty('--delay',(-i*.73)+'s');img.src=new URL(item.file,root).href;images.push(img);i++;
   }
   // Independent highlights on the star, tree garland and ornaments, not the entire tree.
   const lights=[[1488,438,28],[1493,523,16],[1531,552,15],[1471,565,13],[1565,588,20],[1442,612,17],[1503,628,19],[1585,651,22],[1415,664,18],[1462,692,18],[1518,705,20],[1577,711,18],[128,722,18],[190,744,14],[1510,751,18]];
   lights.forEach(([x,y,s],i)=>{const e=add(stage,'span','noel-star',x,y);e.style.setProperty('--s',s+'px');e.style.setProperty('--time',(2.4+i%5*.53)+'s');e.style.setProperty('--delay',(-i*.83)+'s');});
   for(let i=0;i<24;i++){const e=add(stage,'span','noel-snow',((i*137+23)%1655),((i*193+50)%928));e.style.setProperty('--s',(2+i%4)+'px');e.style.setProperty('--time',(11+i%9)+'s');e.style.setProperty('--delay',(-i*1.57)+'s');}
   const results=await Promise.allSettled(images.map(img=>img.decode()));if(results.some(x=>x.status==='rejected'))throw Error('Noel artwork incomplete');host.append(stage);host.classList.add('has-noel-art');loaded=true;
   }catch(e){failed=true;console.warn('FINNIE Noel: fallback retained.',e.message);}finally{loading=false;}
 }
 const observer=new MutationObserver(mount);const host=ocean();if(host)observer.observe(host,{attributes:true,attributeFilter:['hidden']});window.FinnieCVTheme?.ready?.then(mount,mount);mount();
})();
