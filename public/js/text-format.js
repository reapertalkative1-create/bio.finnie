(function(){
  'use strict';
  const upper = s => s.toLocaleUpperCase('vi-VN');
  const acronyms = new Set(['thpt','thcs','th','cntt','gdtx','gdtc','it','hr']);
  // Transform text and both selection endpoints together. Inserting a space
  // at the caret leaves it after the new space, not before it.
  function replace(state, pattern, transform){
    const old=state.value, edits=[];
    const value=old.replace(pattern,(...args)=>{
      const match=args[0], offset=args[args.length-2], next=transform(match,...args.slice(1,-2));
      if(next!==match) edits.push({offset,old:match,next});
      return next;
    });
    const map=pos=>{let delta=0;for(const e of edits){if(pos<e.offset)break;if(pos<=e.offset+e.old.length){if(pos===e.offset)return pos+delta;return e.offset+delta+Math.min(pos-e.offset+Math.max(0,e.next.length-e.old.length),e.next.length);}delta+=e.next.length-e.old.length;}return pos+delta;};
    return {value,start:map(state.start),end:map(state.end)};
  }
  function format(value,start,end,mode,complete=false){
    let state={value,start,end};
    if(mode==='education'){
      // Do not capitalize a word while Vietnamese IME/Telex is still composing it.
      const pattern=complete?/\p{L}[\p{L}\p{M}]*/gu:/\p{L}[\p{L}\p{M}]*(?=\s)/gu;
      return replace(state,pattern,word=>acronyms.has(word.toLocaleLowerCase('vi-VN'))?upper(word):word.replace(/^\p{L}/u,upper));
    }
    // Preserve existing line breaks, decimal numbers, and consecutive punctuation.
    state=replace(state,/[.,][ \t]+/g,s=>s[0]+' ');
    state=replace(state,/(?<!\d)[.,](?![\s.,!?;:])|(?<=\d)[.,](?![\d\s.,!?;:])/g,(s)=>s+' ');
    const sentenceStart=mode==='description'?/(^\s*(?:[-•–—][ \t]*)?|[.!?][ \t]+|\n[ \t]*(?:[-•–—][ \t]*)?)(\p{L})/gu:/(^\s*|[.!?][ \t]+|\n[ \t]*)(\p{L})/gu;
    state=replace(state,sentenceStart,(s,prefix,letter)=>prefix+upper(letter));
    return state;
  }
  // Format only user edits; opening an existing Admin record must not rewrite it.
  function bind(el,mode,onFormatted=()=>{}){
    let composing=false,dirty=false;
    function apply(complete=false){
      const old=el.value, start=el.selectionStart??old.length,end=el.selectionEnd??start,dir=el.selectionDirection||'none';
      const result=format(old,start,end,mode,complete);
      if(result.value!==old && (el.maxLength<0||result.value.length<=el.maxLength)){
        el.value=result.value;el.setSelectionRange(result.start,result.end,dir);
      }
    }
    el.addEventListener('compositionstart',()=>{composing=true;});
    el.addEventListener('input',e=>{dirty=true;if(composing||e.isComposing||String(e.inputType||'').startsWith('delete'))return;apply();});
    el.addEventListener('compositionend',()=>{composing=false;dirty=true;apply();onFormatted();});
    el.addEventListener('blur',()=>{if(mode==='education'&&dirty&&!composing){apply(true);dirty=false;onFormatted();}});
  }
  // Uppercase whole fields, without interrupting IME or moving the caret.
  function bindUppercase(el,onFormatted=()=>{}){
    let composing=false;
    el.setAttribute('autocapitalize','characters');
    const apply=()=>{
      const old=el.value,next=upper(old),a=el.selectionStart,b=el.selectionEnd,dir=el.selectionDirection;
      if(next!==old){el.value=next;if(a!==null&&b!==null)el.setSelectionRange(upper(old.slice(0,a)).length,upper(old.slice(0,b)).length,dir||'none');}
      onFormatted();
    };
    apply();
    el.addEventListener('compositionstart',()=>{composing=true;});
    el.addEventListener('input',e=>{if(!composing&&!e.isComposing)apply();});
    el.addEventListener('compositionend',()=>{composing=false;apply();});
  }
  const descriptionLength = value => Array.from(String(value??'').normalize('NFC').replace(/^[ \t]*[-•–—][ \t]*/gm,'').replace(/\s+/gu,' ').trim()).length;
  const MIN_DESCRIPTION=100;
  let descriptionSeq=0;
  function bindDescription(el,counter,onFormatted=()=>{}){
    counter.id='description-count-'+(++descriptionSeq);
    el.setAttribute('aria-describedby',[el.getAttribute('aria-describedby'),counter.id].filter(Boolean).join(' '));
    el.setAttribute('autocapitalize','sentences');
    const update=()=>{
      const n=descriptionLength(el.value),ok=n>=MIN_DESCRIPTION;
      counter.textContent=n+'/'+MIN_DESCRIPTION+' ký tự · '+(ok?'Đã đủ yêu cầu':'Còn thiếu '+(MIN_DESCRIPTION-n)+' ký tự');
      counter.classList.toggle('is-complete',ok);
      el.setCustomValidity(ok?'':'Mô tả công việc cần ít nhất 100 ký tự.');
    };
    bind(el,'description',()=>{update();onFormatted();});
    el.addEventListener('input',update);
    update();
  }
  window.FinnieTextFormat={format,bind,descriptionLength,MIN_DESCRIPTION,bindDescription,bindUppercase};
})();
