(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const editor=$('supportEditor'), preview=$('supportPreview'), body=$('policyBody');
  const pick=$('policyPick'), status=$('policyStatus'), save=$('policySave'), undo=$('policyUndo');
  const show=$('policyPreview'), close=$('policyClose'), nav=$('supportNav');
  const endpoint='/api/admin/support', request=window.FinnieAPI.request;
  const topics=[...editor.querySelectorAll('[data-page]')];
  const icons={
    up:'M5 11l7-7 7 7M12 4v16',down:'M5 13l7 7 7-7M12 4v16',
    trash:'M3 6h18M9 6V3h6v3M5 6l1.3 15h11.4L19 6M10 10v7m4-7v7',
    bold:'M6 12h8a4.5 4.5 0 0 0 0-9H6v18h9a4.5 4.5 0 0 0 0-9H6Z',
    list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
    quote:'M3 6h7v7c0 4-2 6-6 7l3-7H3ZM14 6h7v7c0 4-2 6-6 7l3-7h-4Z'
  };
  const destinations={
    'ung-vien':['Tạo CV','Telegram HR'],'nhan-vien':['Telegram HR'],
    'huong-dan':['Tạo CV','Telegram HR'],contact:['Telegram HR','Kênh Telegram']
  };
  let current, draft, saved, busy=false, generation=0;
  const dirty=()=>!!draft && JSON.stringify(saved.data)!==JSON.stringify(draft);
  const clone=value=>JSON.parse(JSON.stringify(value));
  function node(name,text,cls) {
    const el=document.createElement(name);
    if (text!==null) el.textContent=text;
    if (cls) el.className=cls;
    return el;
  }
  function button(label,handler,icon) {
    const el=node('button',icon?null:label);
    el.type='button';
    if (icon) {
      el.title=label;
      el.setAttribute('aria-label',label);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',icons[icon]);
      svg.append(path);el.append(svg);
    }
    el.onclick=handler;
    return el;
  }
  function message(text,error=false) {
    status.textContent=text;
    status.dataset.error=String(error);
  }
  function controls() {
    const changed=dirty();
    save.disabled=undo.disabled=busy || !changed;
    show.disabled=pick.disabled=busy || !draft;
    for(const tab of topics) tab.disabled=busy || !draft;
    close.disabled=busy;
    body.inert=busy;
  }
  function update() {
    controls();
    message(dirty()?'Có thay đổi chưa lưu.':'');
  }
  function toolbar(area) {
    const tools=node('div',null,'policy-tools');
    function insert(kind) {
      const a=area.selectionStart,b=area.selectionEnd,selected=area.value.slice(a,b);
      let start=a,text='';
      if (kind==='bold') text='**'+(selected||'In đậm')+'**';
      else if (kind==='list'||kind==='quote') {
        start=area.value.slice(0,a).lastIndexOf('\n')+1;
        text=area.value.slice(start,b).replace(/^/gm,kind==='list'?'- ':'> ');
      } else {
        const labels={hr:'{{hr}}',channel:'{{channel}}',cv:'Tạo CV',home:'Trang chủ',url:'{{hr-url}}'};
        text='['+(selected||labels[kind])+']('+(kind==='url'?'hr':kind)+')';
      }
      if (area.value.length+text.length-(b-start)>area.maxLength) return message('Nội dung đã đạt giới hạn ký tự.',true);
      area.focus();
      area.setRangeText(text,start,b,'end');
      if (kind==='bold'&&!selected) area.setSelectionRange(a+2,a+text.length-2);
      area.dispatchEvent(new Event('input',{bubbles:true}));
    }
    for(const [key,title] of [['bold','In đậm'],['list','Danh sách'],['quote','Lưu ý']])
      tools.append(button(title,()=>insert(key),key));
    const links=node('select',null);
    links.setAttribute('aria-label','Chèn liên kết');
    for(const [key,name] of [['','Chèn liên kết'],['hr','Telegram HR'],['url','Link Telegram HR'],['channel','Kênh Telegram'],['cv','Tạo CV'],['home','Trang chủ']])
      links.add(new Option(name,key));
    links.onchange=()=>{if(links.value)insert(links.value);links.value='';};
    tools.append(links);
    return tools;
  }
  function field(container,label,model,key,limit,rows=0,rich=false) {
    const group=node('div',null,rich?'policy-field policy-rich':'policy-field');
    if(key==='title' || key==='heading') rows=1;
    const input=node(rows?'textarea':'input',null);
    input.id='policyField'+(++fieldId);
    input.maxLength=limit;input.value=model[key];
    if (rows) input.rows=rows;
    if (rows===1) {
      input.className='policy-title';
      input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault()});
    }
    const caption=node('label',label);
    caption.htmlFor=input.id;
    group.append(caption);
    if (rich) group.append(toolbar(input));
    group.append(input);container.append(group);
    input.oninput=()=>{
      if(rows===1 && input.value.includes('\n')) input.value=input.value.replace(/\n+/g,' ');
      model[key]=input.value;update();
    };
    return input;
  }
  function block(name,number) {
    const details=node('details',null),summary=node('summary',null),inside=node('div',null,'policy-inside');
    if(number) summary.append(node('b',String(number).padStart(2,'0')));
    const title=node('span',name);
    summary.append(title);details.append(summary,inside);body.append(details);
    return {details,inside,title};
  }
  function renderSection(article,section,i,expanded) {
    const {sections}=article;
    const {details,inside,title}=block(section.title||'Đề mục mới',i+1);
    details.dataset.anchor=section.id;
    details.open=section.id===expanded;
    details.classList.toggle('is-sub',section.level===5);
    const name=field(inside,'Tên đề mục',section,'title',220);
    name.addEventListener('input',()=>{title.textContent=section.title||'Đề mục mới'});
    field(inside,'Nội dung',section,'text',12000,5,true);
    const row=node('div',null,'policy-row'),level=node('select',null);
    level.setAttribute('aria-label','Loại đề mục');
    level.add(new Option('Mục chính',4));
    if (i>0) level.add(new Option('Mục phụ',5));
    level.value=section.level;
    level.onchange=()=>{section.level=Number(level.value);details.classList.toggle('is-sub',section.level===5);update()};
    function move(to) {
      sections.splice(i,1);sections.splice(to,0,section);
      sections[0].level=4;
      render(section.id);update();
    }
    const actions=node('div',null,'policy-move');
    const up=button('Đưa lên',()=>move(i-1),'up'),down=button('Đưa xuống',()=>move(i+1),'down');
    const remove=button('Xóa đề mục',async()=>{
      if(!await FinnieDialog.confirm({title:'Xóa đề mục?',message:section.title||'Đề mục mới',acceptText:'Xóa đề mục',tone:'danger'}))return;
      sections.splice(i,1);sections[0].level=4;
      render(sections[Math.min(i,sections.length-1)].id);update();
    },'trash');
    up.disabled=i===0;down.disabled=i===sections.length-1;remove.disabled=sections.length===1;
    actions.append(up,down,remove);row.append(level,actions);inside.append(row);
  }

  let fieldId=0;
  function render(expanded) {
    fieldId=0;
    body.replaceChildren();body.scrollTop=0;
    pick.value=current;
    for (const el of topics) el.setAttribute('aria-pressed',String(el.dataset.page===current));
    if (current==='general') {
      field(body,'Tên hiển thị phía trên tiêu đề',draft,'brand',48);
      field(body,'Tiêu đề trên trang chủ',draft,'heading',100);
      body.append(node('p','Phần từ dấu & trở đi sẽ được tô màu xanh ngọc.'));
      body.append(node('h3','Lưu ý dưới hình chiếc khiên'));
      field(body,'Tiêu đề lưu ý',draft,'noteTitle',80);
      field(body,'Nội dung lưu ý',draft,'note',360,4);
      return;
    }
    const article=draft.topics[current];
    const label=field(body,'Tên ô trên trang chủ',article,'label',90);
    label.addEventListener('input',syncLabels);
    field(body,'Tiêu đề bài viết',article,'title',220);
    const intro=block('Lời mở đầu'+(article.intro?'':' (tùy chọn)'));
    field(intro.inside,'Đoạn giới thiệu',article,'intro',6000,5,true);
    const bar=node('div',null,'policy-row');
    const add=button('+ Thêm mục',()=>{
      const section={id:current+'-'+crypto.getRandomValues(new Uint32Array(3)).join('-'),level:4,title:'',text:''};
      article.sections.push(section);
      render(section.id);update();
    });
    add.disabled=article.sections.length>=60;
    bar.append(node('h3','Nội dung · '+article.sections.length+' đề mục'),add);
    body.append(bar);
    article.sections.forEach((section,i)=>renderSection(article,section,i,expanded || article.sections[0].id));
    const buttons=block('Nút cuối bài');
    buttons.details.classList.add('policy-extra');
    buttons.inside.append(node('p','Địa chỉ liên kết dùng chung với cài đặt Telegram và Link tạo CV.'));
    article.buttons.forEach((_,i)=>field(buttons.inside,'Chữ trên nút đến '+destinations[current][i],article.buttons,i,42));
    if (expanded) {
      const target=[...body.querySelectorAll('details')].find(d=>d.dataset.anchor===expanded);
      target.scrollIntoView({block:'start'});
      target.querySelector('.policy-title').focus({preventScroll:true});
    }
  }
  function syncLabels() {
    for(const tab of topics) {
      const key=tab.dataset.page;
      if (key==='general') continue;
      const title=draft.topics[key].label.trim()||'Chưa đặt tên';
      tab.querySelector('span').textContent=title;
      pick.querySelector('option[value="'+key+'"]').textContent=title;
    }
  }
  function select(key) {if(draft&&!busy){current=key;render();}}
  for (const tab of topics) tab.onclick=()=>select(tab.dataset.page);
  pick.onchange=()=>select(pick.value);
  function validate() {
    for(const [key,article] of Object.entries(draft.topics)) {
      const missing=article.sections.find(s=>!s.title.trim());
      if (!article.label.trim()||!article.title.trim()||missing||article.buttons.some(t=>!t.trim())||
          (!article.intro.trim()&&!article.sections.some(s=>s.text.trim()))) {
        current=key;render(missing?.id);
        const input=[...body.querySelectorAll('input,.policy-title')].find(el=>!el.value.trim());
        if(input){const details=input.closest('details');if(details)details.open=true;input.focus()}
        message('Điền tên ô, tiêu đề, nội dung và tên các nút trước khi tiếp tục.',true);
        return false;
      }
    }
    if (['heading','brand','noteTitle','note'].some(key=>!draft[key].trim())) {
      select('general');message('Vui lòng điền đầy đủ tiêu đề và lưu ý.',true);return false;
    }
    return true;
  }
  function displayPreview(html) {
    // The server uses the same escaped renderer and contact links as the home page.
    const doc=new DOMParser().parseFromString(html,'text/html');
    const area=preview.querySelector('.reader-body');
    if (current==='general') {
      $('previewTitle').textContent='Xem trước trên trang chủ';
      const guide=doc.querySelector('.guide');
      for(const article of guide.querySelectorAll('article')) article.remove();
      area.replaceChildren(guide,doc.querySelector('.reef-note'));
    } else {
      $('previewTitle').textContent=draft.topics[current].label;
      const article=doc.querySelector('article[data-topic="'+current+'"]');
      area.replaceChildren(article);
    }
    preview.showModal();area.scrollTop=0;
  }
  preview.onclick=e=>{
    const link=e.target.closest('a');
    if(link) {
      e.preventDefault();
      if(link.hash) document.getElementById(link.hash.slice(1))?.scrollIntoView({block:'start'});
    }
    if(e.target.closest('summary'))e.preventDefault();
  };
  $('backToPolicy').onclick=()=>preview.close();
  async function submit(isPreview) {
    if (!draft||busy||!validate()) return;
    busy=true;controls();
    message(isPreview?'Đang tạo bản xem trước…':'Đang lưu…');
    try {
      const result=await request(endpoint+(isPreview?'/preview':''),{
        method:isPreview?'POST':'PUT',body:JSON.stringify({data:draft,version:saved.version})
      });
      if (isPreview) {displayPreview(result.html);update()}
      else {
        saved=result;draft=clone(saved.data);syncLabels();render();
        message('Đã cập nhật trên trang chủ.');
      }
    } catch (err) {message(err.message,true)}
    finally {busy=false;controls()}
  }
  save.onclick=()=>submit(false);
  show.onclick=()=>submit(true);
  undo.onclick=async()=>{
    if(!await FinnieDialog.confirm({title:'Hoàn tác thay đổi?',message:'Cả bốn bài viết và tiêu đề sẽ trở về lần lưu gần nhất.',acceptText:'Hoàn tác'}))return;
    draft=clone(saved.data);syncLabels();render();update();
  };
  async function dismiss() {
    if(busy) return;
    if(dirty() && !await FinnieDialog.confirm({title:'Bỏ thay đổi chưa lưu?',message:'Nội dung trên trang chủ vẫn giữ nguyên.',acceptText:'Bỏ thay đổi',cancelText:'Tiếp tục sửa',tone:'warning'}))return;
    ++generation;draft=saved=null;editor.close();
    if(location.hash==='#chinh-sach')history.replaceState(null,'',location.pathname+location.search);
  }
  editor.oncancel=e=>{e.preventDefault();dismiss()};
  close.onclick=dismiss;
  async function open() {
    if(editor.open)return;
    const token=++generation;
    current='ung-vien';body.replaceChildren();controls();message('Đang tải nội dung…');
    editor.showModal();
    try {
      const result=await request(endpoint);
      if(token!==generation)return;
      saved=result;draft=clone(result.data);syncLabels();render();update();
    } catch(err) {if(token===generation)message(err.message,true)}
  }
  nav.onclick=e=>{e.preventDefault();open()};
  function fromHash(){if(location.hash==='#chinh-sach')open()}
  window.addEventListener('hashchange',fromHash);
  window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});
  fromHash();
})();
