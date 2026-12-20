/* Shared, non-blocking FINNIE dialogs. User content is inserted as text only. */
(() => {
  'use strict';
  // Fallback for WebViews/Safari without native HTMLDialogElement.showModal.
  const legacyStack=[];
  const focusable='button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';
  function activeDialog(){return legacyStack[legacyStack.length-1];}
  function legacyFocus(d){const nodes=Array.from(d.querySelectorAll(focusable)).filter(n=>n.getClientRects().length);return nodes;}
  function prepareDialog(d){
    if(typeof d.showModal==='function'&&typeof d.close==='function')return d;
    d.classList.add('fn-legacy-dialog');
    d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.tabIndex=-1;
    Object.defineProperty(d,'open',{configurable:true,get:()=>d.hasAttribute('open')});
    d.showModal=function(){
      if(d.open)return;
      d._legacyFocus=document.activeElement;
      d.setAttribute('open','');legacyStack.push(d);d.style.zIndex=String(1000+legacyStack.length*2);
      document.body.classList.add('fn-legacy-modal-open');
      const focus=d.querySelector('[autofocus]')||legacyFocus(d)[0]||d;focus.focus();
    };
    d.close=function(value){
      if(!d.open)return;
      if(value!==undefined)d.returnValue=String(value);
      d.removeAttribute('open');const i=legacyStack.indexOf(d);if(i>=0)legacyStack.splice(i,1);
      document.body.classList.toggle('fn-legacy-modal-open',legacyStack.length>0);
      const previous=d._legacyFocus,top=activeDialog();
      if(previous&&previous.isConnected&&(!top||top.contains(previous)))previous.focus();
      else if(top)(legacyFocus(top)[0]||top).focus();
      setTimeout(()=>d.dispatchEvent(new Event('close')),0);
    };
    // Native form method=dialog is not available on browsers using this fallback.
    d.addEventListener('submit',e=>{
      if(e.defaultPrevented||e.target.getAttribute('method')!=='dialog')return;
      e.preventDefault();d.close(e.submitter?e.submitter.value:'');
    });
    return d;
  }
  document.querySelectorAll('dialog').forEach(prepareDialog);
  document.addEventListener('keydown',e=>{
    const d=activeDialog();if(!d)return;
    if(e.key==='Escape'){e.preventDefault();if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close('cancel');}
    if(e.key==='Tab'){
      const nodes=legacyFocus(d);if(!nodes.length){e.preventDefault();d.focus();return;}
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&(document.activeElement===first||!d.contains(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(document.activeElement===last||!d.contains(document.activeElement))){e.preventDefault();first.focus();}
    }
  },true);
  document.addEventListener('focusin',e=>{const d=activeDialog();if(d&&!d.contains(e.target))(legacyFocus(d)[0]||d).focus();},true);
  document.addEventListener('click',e=>{const d=activeDialog();if(d&&!d.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
  let dialog, pending = false;
  const icons = {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    warning: '<path d="M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
    danger: '<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/>',
    success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    save: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    telegram: '<path d="m3 11 18-7-4 16-5-5-4 3 1-6 9-6-11 7-4-2Z"/>',
    logout: '<path d="M10 4H5v16h5m3-12 4 4-4 4m-4-4h12"/>'
  };
  function mount(){
    if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='finnieDialog';dialog.className='fn-dialog';
    dialog.setAttribute('aria-labelledby','fnDialogTitle');dialog.setAttribute('aria-describedby','fnDialogMessage');
    dialog.innerHTML='<div class="fn-dialog-head"><span class="fn-dialog-icon" aria-hidden="true"></span><div class="fn-dialog-heading"><span class="fn-dialog-brand">FINNIE HR</span><h2 id="fnDialogTitle"></h2></div><button type="button" class="fn-dialog-close" aria-label="Đóng">×</button></div><div class="fn-dialog-body"><p id="fnDialogMessage"></p></div><div class="fn-dialog-actions"><button type="button" class="fn-dialog-cancel">Hủy</button><button type="button" class="fn-dialog-accept"></button></div>';
    document.body.append(dialog);return prepareDialog(dialog);
  }
  function open(options, question){
    // Reject overlapping requests rather than silently accepting or queuing stale actions.
    if(pending)return Promise.resolve(false);
    const d=mount(), tone=['danger','warning','success','info'].includes(options.tone)?options.tone:'info';
    const icon=Object.prototype.hasOwnProperty.call(icons,options.icon)?options.icon:tone;
    d.dataset.tone=tone;d.querySelector('.fn-dialog-icon').innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[icon]+'</svg>';
    d.querySelector('#fnDialogTitle').textContent=options.title||(question?'Xác nhận thao tác':'Thông báo');
    d.querySelector('#fnDialogMessage').textContent=String(options.message||'');
    const cancel=d.querySelector('.fn-dialog-cancel'),accept=d.querySelector('.fn-dialog-accept'),close=d.querySelector('.fn-dialog-close');
    cancel.hidden=!question;cancel.textContent=options.cancelText||'Hủy';accept.textContent=options.acceptText||(question?'Xác nhận':'Đã hiểu');
    const previous=document.activeElement;d.returnValue='cancel';pending=true;
    return new Promise(resolve=>{
      const dismiss=()=>d.close('cancel'),approve=()=>d.close('accept');
      const onCancel=e=>{e.preventDefault();dismiss();};
      function finish(){pending=false;cancel.removeEventListener('click',dismiss);close.removeEventListener('click',dismiss);accept.removeEventListener('click',approve);d.removeEventListener('cancel',onCancel);d.removeEventListener('close',finish);if(previous?.isConnected&&!previous.disabled)previous.focus({preventScroll:true});resolve(d.returnValue==='accept');}
      cancel.addEventListener('click',dismiss);close.addEventListener('click',dismiss);accept.addEventListener('click',approve);d.addEventListener('cancel',onCancel);d.addEventListener('close',finish,{once:true});
      try{d.showModal();(question?cancel:accept).focus();}catch{finish();}
    });
  }
  window.FinnieDialog=Object.freeze({confirm:options=>open(options,true),alert:options=>open(options,false)});
})();
