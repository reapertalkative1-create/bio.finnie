(() => {
  'use strict';
  const dialog=document.getElementById('greetings');
  const find=id=>dialog.querySelector('#greet'+id);
  const editor=dialog.querySelector('fieldset');
  const input=find('Text'), selection=find('Pick'), auto=find('Auto'), preview=find('Preview');
  const shuffle=find('Shuffle'),save=find('Save'),status=find('Status');
  const endpoint='/api/admin/greetings';
  let original,phrases=[],selected=0,saving=false,epoch=0;

  function dirty(){
    return original && (original.random!==auto.checked || selected!==original.selected ||
      original.phrases.join('\n')!==phrases.join('\n'));
  }
  function refresh(){
    const invalid=phrases.findIndex(line=>[...line].length>60);
    const error=!phrases.length?'Hãy nhập ít nhất một câu.':
      phrases.length>50?'Chỉ lưu được tối đa 50 câu.':
      invalid!==-1?'Câu thứ '+(invalid+1)+' dài quá 60 ký tự.':
      new Set(phrases).size!==phrases.length?'Hãy bỏ các câu trùng nhau.':'';
    status.textContent=error;
    find('Count').textContent=phrases.length+' / 50 câu';
    find('Mode').textContent=auto.checked?'Tắt tùy chọn này để giữ cố định câu đang xem.':'Trang chủ sẽ luôn hiện câu đang xem.';
    preview.textContent=phrases[selected] ? [...phrases[selected]].slice(0,60).join('') : '…';
    selection.selectedIndex=selected;
    shuffle.disabled=phrases.length<2;
    selection.disabled=!phrases.length;
    save.disabled=!!error || !dirty() || saving;
  }
  function parse(){
    const old=phrases[selected];
    phrases=input.value.split('\n').map(s=>s.trim().normalize('NFC')).filter(Boolean);
    const index=phrases.indexOf(old);
    selected=index>=0?index:Math.max(0,Math.min(selected,phrases.length-1));
    selection.replaceChildren(...phrases.slice(0,50).map((text,i)=>new Option(text,String(i))));
    refresh();
  }
  input.oninput=parse;
  selection.onchange=()=>{selected=selection.selectedIndex;auto.checked=false;refresh();};
  auto.onchange=refresh;
  shuffle.onclick=()=>{
    auto.checked=false;
    selected=(selected+1+Math.floor(Math.random()*(phrases.length-1)))%phrases.length;
    refresh();
  };
  async function open(){
    if(dialog.open)return;
    const id=++epoch;
    original=null;
    editor.disabled=save.disabled=true;
    editor.hidden=true;
    status.textContent='Đang tải lời chào…';
    dialog.showModal();
    try{
      const data=await window.FinnieAPI.request(endpoint);
      if(id!==epoch)return;
      original=data;
      selected=data.selected;
      phrases=data.phrases;
      input.value=phrases.join('\n');
      auto.checked=data.random;
      editor.disabled=editor.hidden=false;
      parse();
      dialog.scrollTop=0;
    }catch(err){if(id===epoch)status.textContent=err.message;}
  }
  async function close(){
    if(saving)return;
    if(dirty() && !await window.FinnieDialog.confirm({title:'Bỏ thay đổi lời chào?',message:'Các chỉnh sửa chưa lưu sẽ bị mất.',acceptText:'Bỏ thay đổi'}))return;
    ++epoch;
    dialog.close();
    if(location.hash==='#loi-chao')history.replaceState(null,'',location.pathname+location.search);
  }
  save.onclick=async()=>{
    if(save.disabled||saving)return;
    const body={phrases,selected,random:auto.checked,version:original.version};
    saving=editor.disabled=save.disabled=true;
    status.textContent='Đang lưu…';
    try{
      const result=await window.FinnieAPI.request(endpoint,{method:'PUT',body:JSON.stringify(body)});
      original={...body,version:result.version};
      status.textContent='Đã lưu lời chào trên trang chủ.';
    }catch(err){status.textContent=err.message;save.disabled=false;}
    finally{saving=editor.disabled=false;}
  };
  find('Close').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();void close();};
  document.getElementById('greetingsNav').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    void open();
  };
  function fromHash(){if(location.hash==='#loi-chao')void open();}
  window.addEventListener('hashchange',fromHash);
  fromHash();
})();
