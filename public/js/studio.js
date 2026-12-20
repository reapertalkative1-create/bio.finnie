/* FINNIE Studio — original interaction layer inspired by Lucian Labs. */
(function(){'use strict';
 const nav=document.querySelector('.step-tabs'),heading=document.querySelector('.editor-heading>div'),upload=document.getElementById('avatarEmpty'),input=document.getElementById('avatarInput');
 if(!nav||!heading||!upload||!input)return;
 const kicker=document.createElement('span');kicker.className='studio-kicker';kicker.textContent='FINNIE HR / HỒ SƠ ỨNG TUYỂN';heading.prepend(kicker);
 const track=document.createElement('div');track.className='studio-progress';track.setAttribute('aria-hidden','true');const bar=document.createElement('i');track.append(bar);heading.append(track);
 const marker=document.createElement('i');marker.className='studio-indicator';marker.setAttribute('aria-hidden','true');nav.prepend(marker);
 const tabs=[...nav.querySelectorAll('[role=tab]')];
 function sync(){const selected=tabs.find(x=>x.getAttribute('aria-selected')==='true');if(!selected||!nav.offsetWidth)return;const a=selected.getBoundingClientRect(),b=nav.getBoundingClientRect();for(const [k,v] of Object.entries({sx:a.left-b.left-nav.clientLeft,sy:a.top-b.top-nav.clientTop,sw:a.width,sh:a.height}))nav.style.setProperty('--'+k,v+'px');bar.style.width=((tabs.indexOf(selected)+1)/tabs.length*100)+'%';nav.classList.add('studio-ready');}
 new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-selected']});if(typeof ResizeObserver!=='undefined')new ResizeObserver(sync).observe(nav);window.addEventListener('resize',sync);window.addEventListener('cv-view-changed',sync);sync();
 const icon=document.createElement('span');icon.className='studio-upload-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="m3 17 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/></svg>';upload.prepend(icon);
 const note=document.createElement('small');note.className='studio-upload-note';note.textContent='JPG, PNG, WEBP, GIF, BMP · Tối đa 5 MB';upload.append(note);
 const title=document.querySelector('.preview-bar-title');if(title){const dot=document.createElement('i');dot.className='studio-live-dot';dot.setAttribute('aria-hidden','true');title.prepend(dot);}
 // Dispatch the existing input change event, so the original validation, crop and original-image retention are used.
 function files(e){return Array.from(e.dataTransfer?.types||[]).includes('Files');}
 upload.addEventListener('dragover',e=>{if(!files(e))return;e.preventDefault();upload.classList.add('studio-drag');e.dataTransfer.dropEffect='copy';});
 upload.addEventListener('dragleave',e=>{if(!upload.contains(e.relatedTarget))upload.classList.remove('studio-drag');});
 upload.addEventListener('drop',e=>{if(!files(e))return;e.preventDefault();upload.classList.remove('studio-drag');if(input.disabled||input.closest('[inert]'))return;const f=e.dataTransfer.files[0];if(!f)return;try{const dt=new DataTransfer();dt.items.add(f);input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));}catch{document.getElementById('addAvatarBtn').focus();}});
})();
