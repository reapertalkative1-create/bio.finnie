import {bindCategory,createBatch} from './jd-batch.js?rev=optional-division-1';

(() => {
  const $ = id => document.getElementById(id);
  const api = '/api/admin/jobs', request = window.FinnieAPI.request;
  const form = $('posting'), editor = $('jobEditor'), tabs = [...$('statuses').children];
  const states = {published:'Đang đăng', draft:'Bản nháp', sample:'Tin mẫu'};
  const linkDialog=$('cvLink'), linkInput=$('cvURL'), saveLink=$('saveLink');
  const linkAPI='/api/admin/cv-link';
  let requestId=0, updating=false;
  $('cvLinkNav').onclick=async e=>{
    e.preventDefault();
    if(linkDialog.open) return;
    const id=++requestId;
    linkInput.value='';
    linkInput.disabled=saveLink.disabled=true;
    $('cvLinkError').textContent='Đang tải liên kết…';
    linkDialog.showModal();
    try {
      const data=await request(linkAPI);
      if(id!==requestId || !linkDialog.open) return;
      linkInput.value=data.url;
      $('cvLinkError').textContent='';
      linkInput.disabled=saveLink.disabled=false;
      if(matchMedia("(pointer:fine)").matches) linkInput.select();
    } catch(err) { if(id===requestId) $('cvLinkError').textContent=err.message; }
  };
  $('closeLink').onclick=()=>linkDialog.close();
  linkDialog.oncancel=e=>{if(updating)e.preventDefault();};
  $('cvLinkForm').onsubmit=async e=>{
    e.preventDefault();
    if(saveLink.disabled) return;
    $('cvLinkError').textContent='';
    updating=saveLink.disabled=linkInput.disabled=$('closeLink').disabled=true;
    saveLink.textContent='Đang lưu…';
    try {
      await request(linkAPI,{method:'PUT',body:JSON.stringify({url:linkInput.value.trim()})});
      linkDialog.close();
      notify('Đã cập nhật link tạo CV.');
    } catch(err) { $('cvLinkError').textContent=err.message; }
    finally {
      updating=saveLink.disabled=linkInput.disabled=$('closeLink').disabled=false;
      saveLink.textContent='Lưu liên kết';
    }
  };
  const tg = $('telegramLinks'), tgHR = $('telegramHR'), tgChannel = $('telegramChannel');
  const tgSave = $('telegramSave'), tgMessage = $('telegramMessage');
  const contactsAPI = '/api/admin/telegram-links';
  let tgRevision, tgRequest = 0, tgSaving = false;
  $('telegramNav').onclick = async event => {
    event.preventDefault();
    if (tg.open) return;
    const id = ++tgRequest;
    tgHR.value = tgChannel.value = '';
    tgHR.disabled = tgChannel.disabled = tgSave.disabled = true;
    tgMessage.textContent = 'Đang tải liên kết…';
    tg.showModal();
    try {
      const data = await request(contactsAPI);
      if (!tg.open || id!==tgRequest) return;
      tgRevision = data.version;
      tgHR.value = data.hr;
      tgChannel.value = data.channel;
      tgMessage.textContent = '';
      tgHR.disabled = tgChannel.disabled = tgSave.disabled = false;
      if (matchMedia('(pointer:fine)').matches) tgHR.select();
    } catch (err) {
      if (id===tgRequest) tgMessage.textContent = err.message;
    }
  };
  $('telegramClose').onclick = $('telegramCancel').onclick = () => tg.close();
  tg.oncancel = event => { if (tgSaving) event.preventDefault(); };
  $('telegramForm').onsubmit = async event => {
    event.preventDefault();
    if (tgSave.disabled) return;
    tgMessage.textContent = '';
    tgSaving = tgHR.disabled = tgChannel.disabled = tgSave.disabled =
      $('telegramCancel').disabled = $('telegramClose').disabled = true;
    tgSave.textContent = 'Đang lưu…';
    try {
      const result = await request(contactsAPI, {method:'PUT', body:JSON.stringify({
        hr:tgHR.value, channel:tgChannel.value, version:tgRevision
      })});
      try { localStorage.setItem('finnie.telegram.version',String(result.version)); } catch {}
      tg.close();
      notify('Đã cập nhật Telegram HR và kênh tuyển dụng.');
    } catch (err) {
      tgMessage.textContent = err.message;
    } finally {
      tgSaving = tgHR.disabled = tgChannel.disabled = tgSave.disabled =
        $('telegramCancel').disabled = $('telegramClose').disabled = false;
      tgSave.textContent = 'Lưu liên kết';
    }
  };
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const pageSize = 6;
  const divisionFilter = $('divisionFilter');
  let items = [], page = 0, filter = '', current, file, objectURL, removed, saving = false, epoch = 0, timer;
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if(text) node.textContent = text;
    if(cls) node.className = cls;
    return node;
  }
  function notify(text) {
    clearTimeout(timer);
    $('jobNotice').textContent = text;
    timer = setTimeout(() => $('jobNotice').textContent = '', 3500);
  }
  function picture(media) {
    const video = media.type.startsWith('video/');
    const asset = el(video ? 'video' : 'img');
    if(video) { asset.controls = true; asset.preload = 'metadata'; asset.playsInline = true; }
    else { asset.alt = ''; asset.loading = 'lazy'; }
    asset.src = media.url;
    return asset;
  }
  function row(job) {
    const root = el('article', '', 'job-row');
    const summary = el('div', '', 'post-summary');
    let icon = el('span', job.category.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase(), 'job-initial');
    if(job.media) {
      if(job.media.type.startsWith('image/')) icon = picture(job.media);
      else { icon.textContent = '▶'; icon.title = 'Video'; }
    }
    const name = el('div');
    const meta = el('small');
    if(job.division) meta.append(el('b',job.division,'post-division'), ' · ');
    meta.append([job.category,job.mode].filter(Boolean).join(' · '));
    name.append(el('strong',job.title),meta);
    if(job.jd) {
      const view = el('button',job.review?'Xem JD · Có ghi chú':'Xem JD','jd-open');
      view.type='button';
      view.onclick=()=>{compose(job); showJD(true,true);};
      name.append(view);
    }
    summary.append(icon, name);
    const place = el('div','', 'post-place');
    place.append(el('span',job.location || 'Chưa có địa điểm'), el('small',job.salary || 'Thỏa thuận'));
    const when = el('time',job.updated ? new Date(job.updated).toLocaleDateString('vi-VN') : '—');
    const actions = el('div','','post-actions');
    const edit = el('button','Sửa'), del = el('button','Xóa','danger');
    edit.onclick = () => compose(job);
    del.onclick = async () => {
      if(!await FinnieDialog.confirm({title:'Xóa tin tuyển dụng?',message:'Tin “'+job.title+'” và tệp đính kèm sẽ bị xóa vĩnh viễn.',tone:'danger',acceptText:'Xóa tin'})) return;
      del.disabled = true;
      try {
        await request(api+'/'+job.id,{method:'DELETE',headers:{'If-Match':String(job.version)}});
        notify('Đã xóa tin tuyển dụng.');
        await load();
      } catch(e) { $('jobError').textContent = e.message; del.disabled = false; }
    };
    actions.append(edit,del);
    root.append(summary,place,el('span',states[job.status],'post-status '+job.status),when,actions);
    return root;
  }
  function draw() {
    const term = normalize($('jobSearch').value.trim());
    const division = divisionFilter.value;
    const subset = items.filter(j => (!division || (j.division || 'none') === division) &&
      (!term || normalize([j.title,j.category,j.division,j.location,j.tags].join(' ')).includes(term)));
    for(const tab of tabs) {
      const state = tab.dataset.state;
      tab.setAttribute('aria-pressed',String(state === filter));
      tab.querySelector('b').textContent = subset.filter(j => !state || j.status === state).length;
    }
    const matches = subset.filter(j => !filter || j.status === filter);
    const total = matches.length;
    page = Math.min(page,Math.max(0,Math.ceil(total/pageSize)-1));
    const start = page*pageSize;
    $('jobList').replaceChildren(...(total ? matches.slice(start,start+pageSize).map(row) : [el('p',items.length?'Không có tin phù hợp. Hãy thử đổi bộ lọc.':'Chưa có tin tuyển dụng. Chọn “Thêm tin” để bắt đầu.','job-blank')]));
    $('shown').textContent = total ? (start+1)+'–'+Math.min(start+pageSize,total)+' trong '+total+' tin' : '0 tin';
    $('older').disabled = !page;
    $('newer').disabled = start+pageSize >= total;
    $('sampleInfo').hidden = !items.some(j => j.status === 'sample');
  }
  async function load() {
    const token = ++epoch;
    $('refresh').disabled = true;
    $('jobError').textContent = '';
    try {
      const result = await request(api);
      if(token !== epoch) return;
      items = result.items;
      $('departments').replaceChildren(...[...new Set(items.map(j=>j.category))].map(name=>new Option(name,name)));
      draw();
    } catch(e) {
      if(token === epoch) {
        $('jobError').textContent = e.message;
        if(!items.length) $('jobList').textContent = '';
      }
    } finally { if(token === epoch) $('refresh').disabled = false; }
  }
  function release() {
    $('assetPreview').replaceChildren();
    if(objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
  }
  function preview() {
    release();
    const media = file ? {url:objectURL=URL.createObjectURL(file),type:file.type} : !removed && current?.media;
    $('assetPreview').append(media ? picture(media) : el('span','Chưa có ảnh hoặc video'));
    $('fileName').textContent = file?.name || '';
    $('detach').hidden = !media;
    $('pickFile').querySelector('span').textContent = media ? 'Thay tệp' : 'Chọn tệp';
  }
  function showJD(reading,scroll) {
    $('jdWriting').hidden = reading;
    $('jdPreview').hidden = !reading;
    $('toggleJD').textContent = reading?'Sửa nội dung JD':'Xem trước JD';
    $('toggleJD').setAttribute('aria-pressed',String(reading));
    if(reading) FinnieJD.render($('jdText').value.trim() || 'Chưa nhập nội dung JD.', $('jdPreview'));
    if(scroll) form.querySelector('.jd-panel').scrollIntoView({block:'start'});
  }
  const wordHint = $('wordStatus').textContent;
  let importing = false, syncCategory;
  $('toggleJD').onclick = () => showJD($('jdPreview').hidden,true);
  $('readWord').onclick = () => $('wordFile').click();
  $('wordFile').onchange = async e => {
    const doc = e.target.files[0];
    e.target.value = '';
    if(!doc || importing || saving) return;
    if($('jdText').value.trim() && !await FinnieDialog.confirm({title:'Thay nội dung JD?',message:'Chữ và bảng từ tệp mới sẽ thay JD chi tiết. Các trường khác vẫn được giữ.',acceptText:'Thay JD'})) return;
    importing = true;
    $('postError').textContent = '';
    $('wordStatus').textContent = 'Đang đọc tài liệu…';
    $('readWord').disabled = $('closePost').disabled = $('jdText').readOnly = true;
    try {
      const pdf = /\.pdf$/i.test(doc.name);
      const reader = pdf ? await import('./jd-pdf.js') : FinnieWord;
      const {text,title,pages} = await reader.read(doc);
      $('jdText').value = text;
      const position = form.elements.namedItem('title');
      if(!position.value.trim() && title.length<=position.maxLength) position.value=title;
      syncCategory();
      $('wordStatus').textContent = doc.name+' · '+(pdf ? pages+' trang · ' : '')+text.length.toLocaleString('vi-VN')+' ký tự. '+
        (pdf ? 'Kiểm tra lại bảng và tiêu đề. Chữ trong ảnh không được trích xuất.' : 'Kiểm tra nội dung trước khi lưu.');
      showJD(true,true);
    } catch (err) {
      $('wordStatus').textContent = wordHint;
      $('postError').textContent = err.message;
    } finally {
      importing = false;
      $('readWord').disabled = $('closePost').disabled = $('jdText').readOnly = false;
    }
  };
  function compose(job) {
    form.reset();
    showJD(false,false);
    $('wordStatus').textContent = wordHint;
    $('jdPreview').replaceChildren();
    current = job;
    file = null;
    removed = false;
    $('postError').textContent = '';
    $('editTitle').textContent = job ? 'Chỉnh sửa tin tuyển dụng' : 'Thêm tin tuyển dụng';
    $('publish').textContent = job?.status === 'published' ? 'Cập nhật' : 'Đăng tin';
    $('draft').textContent = job?.status === 'published' ? 'Gỡ về nháp' : 'Lưu nháp';
    if(job) for(const input of form.querySelectorAll('[name]')) input.value = job[input.name] || '';
    const title=form.elements.namedItem('title'), department=form.elements.namedItem('category');
    syncCategory=bindCategory(title,department,!!department.value && department.value!==title.value);
    preview();
    editor.showModal();
    form.querySelector('.post-scroll').scrollTop = 0;
    form.elements.namedItem('title').focus();
  }
  $('upload').onchange = e => {
    const next = e.target.files[0];
    if(!next) return;
    e.target.value = '';
    if(!e.target.accept.split(',').includes(next.type) || !next.size || next.size > (next.type.startsWith('video/')?16:6)*1024*1024) {
      $('postError').textContent = 'Chọn JPG, PNG, WebP tối đa 6 MB hoặc MP4, WebM tối đa 16 MB.';
      return;
    }
    file = next;
    $('postError').textContent = '';
    preview();
  };
  $('pickFile').onclick = () => $('upload').click();
  $('detach').onclick = () => { file = null; removed = true; preview(); };
  $('closePost').onclick = () => editor.close();
  editor.oncancel = e => { if(saving || importing) e.preventDefault(); };
  editor.onclose = () => { release(); file = null; };
  form.onsubmit = async e => {
    e.preventDefault();
    if(saving || importing) return;
    const body = new FormData(form), status = e.submitter?.value || 'draft';
    if(!body.get('description').trim() && !body.get('jd').trim()) {
      $('postError').textContent = 'Nhập mô tả công việc hoặc JD chi tiết.';
      form.elements.namedItem('description').focus();
      return;
    }
    if(status === 'draft' && current?.status === 'published' &&
       !await FinnieDialog.confirm({title:'Gỡ tin khỏi Trang chủ?',message:'Tin và tệp đính kèm sẽ được giữ trong Bản nháp.',acceptText:'Gỡ về nháp'})) return;
    if(status==='published' && body.get('review').trim() &&
       !await FinnieDialog.confirm({title:'Kiểm tra ghi chú trước khi đăng',message:body.get('review'),acceptText:'Đã kiểm tra, đăng tin'})) return;
    body.set('status',status);
    if(file) body.set('media',file);
    else if(removed) body.set('remove','1');
    const buttons = [...form.querySelectorAll('button,input,textarea,select')];
    saving = true;
    buttons.forEach(b => b.disabled=true);
    $('postError').textContent = '';
    const submit = status === 'draft' ? $('draft') : $('publish'), label = submit.textContent;
    submit.textContent = 'Đang lưu…';
    try {
      await request(current ? api+'/'+current.id : api,{method:current?'PUT':'POST',body,headers:current?{'If-Match':String(current.version)}:{}});
      editor.close();
      notify(status==='published'?'Đã cập nhật tin trên Trang chủ.':'Đã lưu bản nháp. Tin này không hiển thị trên Trang chủ.');
      page=0; filter=''; divisionFilter.value=''; $('jobSearch').value='';
      void load();
    } catch(err) { $('postError').textContent=err.message; }
    finally { saving=false; submit.textContent=label; buttons.forEach(b => b.disabled=false); }
  };
  divisionFilter.onchange = $('jobSearch').oninput = () => { page=0; draw(); };
  tabs.forEach(t=>t.onclick = () => { page=0; filter=t.dataset.state; draw(); });
  function changePage(delta) {
    page += delta;
    draw();
    $('statuses').scrollIntoView({block:'start'});
  }
  $('older').onclick = () => changePage(-1);
  $('newer').onclick = () => changePage(1);
  let batch;
  $('openBatch').onclick = async () => {
    const button = $('openBatch');
    button.disabled = true;
    try {
      batch ??= createBatch({api,request,refresh:async () => {
        page=0; filter=''; divisionFilter.value=''; $('jobSearch').value='';
        await load();
      }});
      batch.open(items);
    } catch {
      $('jobError').textContent = 'Chưa mở được trình nhập JD. Hãy tải lại trang và thử lại.';
    } finally { button.disabled = false; }
  };
  $('newJob').onclick = () => { if(!saving) compose(null); };
  $('refresh').onclick = load;
  $('logout').onclick = async () => {
    if(!await FinnieDialog.confirm({title:'Đăng xuất',message:'Bạn muốn kết thúc phiên quản trị?',acceptText:'Đăng xuất'})) return;
    try { await request('/api/logout',{method:'POST'}); location.replace('/login.html'); }
    catch(err) { $('jobError').textContent=err.message; }
  };
  load();
})();
