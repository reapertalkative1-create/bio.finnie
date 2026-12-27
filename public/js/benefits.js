(() => {
  'use strict';
  const admin = !!document.getElementById('benefitsNav');
  const dialog = document.createElement('dialog');
  dialog.id='benefits';
  dialog.setAttribute('aria-labelledby','benefitsTitle');
  // The template is static. Policy text from the API is rendered exclusively as text nodes.
  dialog.innerHTML = `<header>
    <div><small>FINNIE HR</small><h2 id="benefitsTitle">Chế độ phúc lợi</h2></div>
    <button type="button" class="benefit-close" aria-label="Đóng phúc lợi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m5.5 5.5 13 13m0-13-13 13"/></svg></button>
  </header>
  <div class="benefit-modes" role="group" aria-label="Chế độ làm việc">
    <button type="button" data-mode="online" aria-pressed="true"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="12" rx="2"/><path d="M2 20h20"/></svg>Online</button>
    <button type="button" data-mode="offline" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V3h14v18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5"/></svg>Offline</button>
  </div>
  <p class="benefit-feedback" role="status"></p>
  <button type="button" class="benefit-retry" hidden>Thử lại</button>
  <section class="benefit-content" tabindex="0" hidden></section>
  <div class="benefit-editor" hidden>
    <label for="benefitText"></label>
    <textarea id="benefitText" maxlength="20000" aria-describedby="benefitHint"></textarea>
    <small id="benefitHint">Dùng ## trước tiêu đề và dấu - trước từng ý. Bạn có thể đổi tab mà vẫn giữ nội dung đang sửa.</small>
  </div>
  <footer hidden>
    <button type="button" class="benefit-preview" aria-pressed="false">Xem trước</button>
    <button type="button" class="benefit-save">Lưu thay đổi</button>
  </footer>`;
  document.body.append(dialog);
  const find = selector=>dialog.querySelector(selector);
  const content=find('.benefit-content'), feedback=find('.benefit-feedback');
  const editor=find('.benefit-editor'), input=find('textarea'), preview=find('.benefit-preview');
  const save=find('.benefit-save'), retry=find('.benefit-retry'), close=find('.benefit-close');
  const modes=[...dialog.querySelectorAll('[data-mode]')];
  let mode, original, draft, viewing, saving=false, epoch=0;
  function node(tag,text) {
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
  }
  function render(text) {
    content.replaceChildren();
    let section=content, list;
    for(const raw of text.split(/\r?\n/)) {
      const line=raw.trim();
      if(!line) { list=null; continue; }
      if(line.startsWith('## ')) {
        section=node('section');
        section.append(node('h3',line.slice(3)));
        content.append(section);
        list=null;
        continue;
      }
      const bullet=/^[-•] /.test(line);
      if(bullet && !list) {list=node('ul');section.append(list);}
      if(!bullet)list=null;
      const item=node(bullet?'li':'p');
      const parts=(bullet?line.slice(2):line).split(/(\d[\d.,]*\s*(?:VND|VNĐ|USD|%))/gi);
      parts.forEach((part,i)=>item.append(i%2 ? node('strong',part) : part));
      (list || section).append(item);
    }
    if(!text.trim())content.append(node('p','Chưa có nội dung.'));
    content.scrollTop=0;
  }
  function dirty() {
    return admin && draft && (original.online!==draft.online || original.offline!==draft.offline);
  }
  function controls() {
    for(const button of modes) {
      button.disabled=!draft || saving;
      button.setAttribute('aria-pressed',String(mode===button.dataset.mode));
    }
    close.disabled=input.disabled=preview.disabled=saving;
    save.disabled=saving || !dirty();
    save.textContent=saving?'Đang lưu…':'Lưu thay đổi';
  }
  function display() {
    controls();
    content.hidden=!draft || !viewing;
    editor.hidden=!draft || viewing;
    find('footer').hidden=!admin || !draft;
    if(!draft)return;
    if(viewing)render(draft[mode]);
    else {
      find('label').textContent=mode==='online'?'Nội dung Online':'Nội dung Offline';
      input.value=draft[mode];
      input.scrollTop=0;
    }
    preview.textContent=viewing?'Chỉnh sửa':'Xem trước';
    preview.setAttribute('aria-pressed',String(viewing));
  }
  async function load() {
    const id=++epoch;
    retry.hidden=true;
    feedback.textContent='Đang tải phúc lợi…';
    display();
    try {
      let data;
      if(admin) data=await window.FinnieAPI.request('/api/admin/benefits');
      else {
        const response=await fetch('/api/benefits',{cache:'no-store'});
        if(!response.ok)throw Error();
        data=await response.json();
      }
      if(id!==epoch)return;
      if(typeof data?.online!=='string' || typeof data.offline!=='string')throw Error();
      original=data;
      draft={...data};
      feedback.textContent='';
      display();
    } catch {
      if(id!==epoch)return;
      feedback.textContent='Không tải được chế độ phúc lợi.';
      retry.hidden=false;
    }
  }
  function open() {
    if(dialog.open)return;
    mode='online';
    viewing=!admin;
    dialog.showModal();
    void load();
  }
  async function dismiss() {
    if(saving)return;
    if(dirty() && !await window.FinnieDialog.confirm({title:'Bỏ thay đổi phúc lợi?',message:'Nội dung chưa lưu ở cả hai chế độ sẽ bị bỏ.',acceptText:'Bỏ thay đổi'}))return;
    ++epoch;
    original=draft=null;
    input.value='';
    content.replaceChildren();
    dialog.close();
    if(location.hash==='#phuc-loi')history.replaceState(null,'',location.pathname+location.search);
  }
  close.onclick=dismiss;
  dialog.oncancel=e=>{e.preventDefault();void dismiss();};
  retry.onclick=load;
  for(const button of modes)button.onclick=()=>{
    if(mode===button.dataset.mode)return;
    mode=button.dataset.mode;
    display();
  };
  input.oninput=()=>{draft[mode]=input.value;feedback.textContent='';controls();};
  preview.onclick=()=>{viewing=!viewing;display();};
  save.onclick=async()=>{
    if(saving || !dirty())return;
    for(const key of ['online','offline']) {
      if(!draft[key].trim()) {
        mode=key;
        viewing=false;
        display();
        feedback.textContent='Vui lòng điền nội dung cho cả hai chế độ.';
        input.focus();
        return;
      }
    }
    saving=true;
    controls();
    feedback.textContent='';
    try {
      const body={online:draft.online.trim(),offline:draft.offline.trim(),version:original.version};
      const result=await window.FinnieAPI.request('/api/admin/benefits',{method:'PUT',body:JSON.stringify(body)});
      original={...body,version:result.version};
      draft={...original};
      feedback.textContent='Đã cập nhật phúc lợi trên trang chủ.';
    } catch(err) {feedback.textContent=err.message;}
    finally {saving=false;display();}
  };
  for(const link of document.querySelectorAll('a[href="#phuc-loi"]'))link.onclick=e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
    e.preventDefault();
    open();
  };
  function fromHash() {if(location.hash==='#phuc-loi')open();}
  window.addEventListener('hashchange',fromHash);
  fromHash();
})();
