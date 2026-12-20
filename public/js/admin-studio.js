/* FINNIE Admin Studio — presentation only, reuses existing authenticated admin operations. */
(function(){'use strict';
 const $=id=>document.getElementById(id),records=$('asRecords'),integrations=$('asIntegrations'),listTab=$('asRecordsTab'),integrationsTab=$('asIntegrationsTab'),themes=$('asThemes'),themesTab=$('asThemesTab'),grid=$('asRecordGrid'),detail=$('detail'),back=$('asBack'),cloud=document.querySelector('.as-cloud-card'),mobile=matchMedia('(max-width:900px)');
 if(!records||!integrations||!themes||!listTab||!integrationsTab||!themesTab||!grid||!detail||!back||!cloud)return;
 let selected=false,view='records',listY=0,hasListY=false;
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function enter(el){el.removeAttribute('data-as-enter');if(reduced())return;void el.offsetWidth;el.setAttribute('data-as-enter','');}
 function reveal(el){const header=document.querySelector('.admin-header');const top=el.getBoundingClientRect().top;const offset=(header?.getBoundingClientRect().height||64)+8;window.scrollTo({top:Math.max(0,window.scrollY+top-offset),behavior:'instant'});}
 $('list').addEventListener('click',e=>{if(mobile.matches&&e.target.closest('.record')){listY=window.scrollY;hasListY=true;}},true);
 const sections={records:[records,listTab],themes:[themes,themesTab],integrations:[integrations,integrationsTab]};
 function tab(next){if(view===next||!sections[next])return;view=next;for(const [key,[panel,button]] of Object.entries(sections)){panel.hidden=key!==next;button.setAttribute('aria-pressed',String(key===next));}enter(sections[next][0]);if(mobile.matches)window.scrollTo({top:0,behavior:'instant'});}
 for(const [key,[,button]] of Object.entries(sections))button.addEventListener('click',()=>tab(key));
 function pane(next,focus=false){if(grid.dataset.mobilePane===next)return;grid.dataset.mobilePane=next;records.dataset.mobilePane=next;if(!mobile.matches||view!=='records')return;const card=grid.querySelector(next==='detail'?'.as-detail-card':'.as-list-card');enter(card);if(next==='list'&&hasListY){window.scrollTo({top:listY,behavior:'instant'});hasListY=false;}else reveal(card);if(focus){const target=next==='detail'?back:grid.querySelector('.record[aria-pressed="true"]')||$('search');target?.focus({preventScroll:true});}}
 back.addEventListener('click',()=>pane('list',true));
 new MutationObserver(()=>{const visible=!detail.hidden;if(visible!==selected){selected=visible;pane(visible?'detail':'list',visible);}}).observe(detail,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{integrationsTab.querySelector('.as-alert-dot').hidden=!cloud.classList.contains('warning');}).observe(cloud,{attributes:true,attributeFilter:['class']});
})();
