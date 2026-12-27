// Keep documents in the browser. Only the reviewed fields go to the job API.
export async function extract(file) {
  if (!file.size || file.size > 10*1024*1024) throw Error('Chọn tệp có nội dung, tối đa 10 MB.');
  const name = file.name.replace(/\.[^.]+$/, '').replace(/_/g,' ').trim();
  let title, text;
  if (/\.txt$/i.test(file.name)) {
    try { text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()); }
    catch { throw Error('Hãy lưu lại tệp TXT ở định dạng UTF-8.'); }
  } else {
    if (!/\.(docx|pdf)$/i.test(file.name)) throw Error('Chỉ nhận DOCX, PDF hoặc TXT.');
    const reader = /\.pdf$/i.test(file.name) ? await import('./jd-pdf.js') : window.FinnieWord;
    ({title,text} = await reader.read(file));
  }
  const jd = text.replace(/\r\n?/g,'\n').trim();
  if (!jd || jd.includes('\0')) throw Error('Không tìm thấy văn bản hợp lệ.');
  if (jd.length>30000) throw Error('JD vượt quá 30.000 ký tự. Hãy chia nhỏ tệp.');
  return {title:title && title.length<=120 ? title : name.slice(0,120),jd};
}

export function splitText(source) {
  return source.replace(/\r\n?/g,'\n').split(/^[ \t]*---[ \t]*$/m)
    .map(s=>s.trim()).filter(Boolean).map((jd,i)=>{
      const title=jd.split('\n',1)[0].replace(/^#+\s*/, '').trim();
      return {title:title.length<=120 ? title : '',jd,name:'Văn bản '+(i+1)};
    });
}

export function signature({title,jd}) {
  return JSON.stringify([title,jd].map(s=>(s || '').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase()));
}

// Clearing a custom department restores title tracking when the field loses focus.
export function bindCategory(title,category,custom = false) {
  function sync() {
    if (!custom) category.value=title.value.trim();
  }
  title.oninput=sync;
  category.oninput=()=>{ custom=!!category.value.trim(); };
  category.onblur=sync;
  sync();
  return sync;
}

export function missing(job) {
  if (!job.title) return 'title';
  if (!job.category) return 'category';
  if (!job.jd) return 'jd';
}

// Send one at a time so a failed request never replays the rest of the batch.
export async function saveSelected(entries, status, existing, send, progress) {
  const known = new Set(existing.map(signature));
  let saved = 0;
  for (const [index,entry] of entries.entries()) {
    const key = signature(entry.job);
    let error;
    if (known.has(key)) {
      error = 'Trùng tiêu đề và nội dung JD. Đã bỏ qua.';
    } else {
      const body = new FormData();
      for (const [name,value] of Object.entries(entry.job)) body.set(name,value);
      body.set('status',status);
      try {
        await send(body);
        known.add(key);
        saved++;
      } catch (err) { error = err.message || 'Lưu không thành công.'; }
    }
    progress(entry,index+1,error);
  }
  return saved;
}

export function createBatch({api,request,refresh}) {
  const $ = id => document.getElementById(id);
  const dialog=$('batch'), fields=$('batchFields'), rows=$('batchRows'), all=$('batchAll');
  const picker=$('batchFiles'), drop=$('batchDrop'), close=$('batchClose');
  const draft=$('batchDraft'), publish=$('batchPublish'), apply=$('batchApply');
  const category=$('batchCategory'), division=$('batchDivision');
  // An empty bulk selection preserves individual choices. Only "clear" resets them.
  const selectedDivision=()=>division.value==='clear' ? '' : division.value;
  let busy=false, known;
  const entries = () => [...rows.children].filter(row=>!row.dataset.locked);
  const check = row => row.querySelector('.batch-select');
  const selected = () => entries().filter(row=>check(row).checked);
  const field = (row,name) => row.querySelector('[name="'+name+'"]');
  const jobOf = row => Object.fromEntries([...row.querySelectorAll('[name]')].map(n=>[n.name,n.value.trim()]));
  function message(text) { $('batchStatus').textContent = text; }
  function mark(row,text,state='') {
    row.querySelector('small').textContent=text;
    row.dataset.state=state;
  }
  function count() {
    const n=selected().length, total=entries().length;
    $('batchOptions').hidden=!total;
    $('batchCount').textContent='Đã chọn '+n+' / '+total+' tin';
    all.checked=!!n && n===total;
    all.indeterminate=!!n && n<total;
    draft.disabled=publish.disabled=apply.disabled=busy || !n;
    draft.textContent='Lưu nháp'+(n?' ('+n+')':'');
    publish.textContent='Đăng tin'+(n?' ('+n+')':'');
  }
  function lock(value) {
    busy=fields.disabled=close.disabled=value;
    count();
  }
  function add(file,job,issue) {
    const row=$('batchRow').content.firstElementChild.cloneNode(true);
    row.querySelector('.batch-source span').textContent=file.name;
    row.querySelector('.batch-remove').onclick=()=>{row.remove(); count(); message('');};
    rows.append(row);
    if (issue) {
      row.dataset.locked='invalid';
      row.querySelector('.batch-edit').remove();
      row.querySelector('details').remove();
      check(row).checked=false;
      check(row).disabled=true;
      mark(row,issue,'error');
      return;
    }
    field(row,'title').value=job.title;
    field(row,'jd').value=job.jd;
    field(row,'category').value=category.value.trim();
    field(row,'division').value=selectedDivision();
    bindCategory(field(row,'title'),field(row,'category'),!!category.value.trim());
    check(row).onchange=count;
    const preview=row.querySelector('.batch-preview'), reader=row.querySelector('.vacancy-jd'), text=field(row,'jd');
    preview.onclick=()=>{
      const show=reader.hidden;
      if(show) window.FinnieJD.render(text.value,reader);
      reader.hidden=!show;
      text.hidden=show;
      preview.textContent=show?'Sửa JD':'Xem trước';
      preview.setAttribute('aria-pressed',String(show));
    };
    for (const input of row.querySelectorAll('[name]')) input.addEventListener('input',()=>mark(row,''));
    mark(row,job.jd.length.toLocaleString('vi-VN')+' ký tự');
  }
  async function readFiles(files, pasted=false) {
    if (busy || !files.length) return;
    lock(true);
    let rejected=0;
    try {
      const seen=new Set(known.map(signature));
      for (const row of entries()) seen.add(signature(jobOf(row)));
      for (const [index,file] of files.entries()) {
        message('Đang đọc '+(index+1)+' / '+files.length+' JD…');
        try {
          const job=pasted ? file : await extract(file);
          const key=signature(job);
          if(seen.has(key)) throw Error('Trùng tiêu đề và nội dung JD. Đã bỏ qua.');
          seen.add(key);
          add(file,job);
        } catch(err) { rejected++; add(file,null,err.message || 'Không đọc được tệp.'); }
      }
      message('Đã đọc '+(files.length-rejected)+' / '+files.length+' JD.'+
        (rejected?' Kiểm tra các dòng màu đỏ.':' Kiểm tra nội dung trước khi lưu.'));
    } finally { lock(false); }
  }
  const paste=$('batchText');
  $('batchSplit').onclick=async ()=>{
    const jobs=splitText(paste.value);
    if(!jobs.length) { message('Dán nội dung JD trước khi thêm.'); paste.focus(); return; }
    if(jobs.some(j=>j.jd.length>30000)) {
      message('Có JD vượt 30.000 ký tự. Kiểm tra lại dòng phân cách --- trước khi thêm.');
      return;
    }
    await readFiles(jobs,true);
    paste.value='';
    $('batchPaste').open=false;
  };
  $('batchPick').onclick=()=>picker.click();
  picker.onchange=()=>{
    const files=[...picker.files];
    picker.value='';
    void readFiles(files);
  };
  dialog.ondragover=e=>{e.preventDefault(); if(!busy)drop.classList.add('dragging');};
  dialog.ondragleave=e=>{if(!dialog.contains(e.relatedTarget))drop.classList.remove('dragging');};
  dialog.ondrop=e=>{
    e.preventDefault();
    drop.classList.remove('dragging');
    if(e.dataTransfer.files.length) void readFiles([...e.dataTransfer.files]);
  };
  all.onchange=()=>{for(const row of entries())check(row).checked=all.checked;count();};
  apply.onclick=()=>{
    if(!division.value && !category.value.trim()) return message('Chọn khối hoặc nhập bộ phận để áp dụng.');
    const list=selected();
    for(const row of list) {
      if(division.value) field(row,'division').value=selectedDivision();
      if(category.value.trim()) {
        const department=field(row,'category');
        department.value=category.value.trim();
        department.dispatchEvent(new Event('input'));
      }
      mark(row,'');
    }
    message('Đã áp dụng cho '+list.length+' tin. Bạn có thể sửa riêng từng dòng.');
  };
  async function save(status) {
    if(busy) return;
    if(paste.value.trim()) {
      $('batchPaste').open=true;
      message('Còn văn bản chưa tách. Bấm “Thêm vào danh sách” hoặc xóa nội dung trong ô dán.');
      paste.focus();
      return;
    }
    const list=selected().map(row=>({row,job:jobOf(row)}));
    if(!list.length)return;
    const labels={title:'vị trí tuyển dụng',category:'bộ phận',jd:'nội dung JD'};
    let first;
    for(const {row,job} of list) {
      const name=missing(job);
      if(!name)continue;
      mark(row,'Thiếu '+labels[name]+'.','error');
      first??=field(row,name);
    }
    if(first) {
      if(first.name==='jd') {
        first.closest('details').open=true;
        if(first.hidden) first.closest('article').querySelector('.batch-preview').click();
      }
      first.focus();
      message('Bổ sung thông tin ở các dòng màu đỏ rồi thử lại.');
      return;
    }
    if(status==='published' && !await window.FinnieDialog.confirm({
      title:'Đăng '+list.length+' tin tuyển dụng?',
      message:'Các tin đã chọn sẽ hiển thị công khai trên trang chủ. Tin trùng sẽ được bỏ qua.',
      acceptText:'Đăng '+list.length+' tin'
    }))return;
    lock(true);
    try {
      message('Đang kiểm tra tin trùng…');
      // Recheck the server before retries, including a lost response after a successful POST.
      known=(await request(api)).items;
      const saved=await saveSelected(list,status,known,
        body=>request(api,{method:'POST',body}),
        ({row,job},index,error)=>{
          message('Đã xử lý '+index+' / '+list.length+' tin…');
          if(error) { mark(row,error,'error'); return; }
          known.push(job);
          row.dataset.locked='saved';
          check(row).checked=false;
          for(const n of row.querySelectorAll('input,select,textarea')) n.disabled=true;
          row.querySelector('.batch-remove').hidden=true;
          row.querySelector('details').open=false;
          mark(row,status==='published'?'Đã đăng':'Đã lưu nháp','done');
        });
      message((status==='published'?'Đã đăng ':'Đã lưu nháp ')+saved+' / '+list.length+' tin.'+
        (saved<list.length?' Kiểm tra các tin chưa lưu.':''));
      if(saved) await refresh();
    } catch(err) { message(err.message || 'Không thể kiểm tra danh sách tin. Hãy thử lại.'); }
    finally { lock(false); }
  }
  draft.onclick=()=>save('draft');
  publish.onclick=()=>save('published');
  async function dismiss() {
    if(busy)return;
    if((entries().length || paste.value.trim()) && !await window.FinnieDialog.confirm({
      title:'Đóng trình nhập JD?',message:'Các tin chưa lưu sẽ bị bỏ. Tin đã lưu vẫn được giữ.',acceptText:'Đóng và bỏ tin chưa lưu'
    }))return;
    dialog.close();
    rows.replaceChildren();
    paste.value=category.value=division.value='';
    $('batchPaste').open=false;
    known=[];
  }
  close.onclick=dismiss;
  dialog.oncancel=e=>{e.preventDefault();void dismiss();};
  return {open(items) {
    known=items;
    count();
    message('Chưa chọn tệp.');
    dialog.showModal();
    fields.parentElement.scrollTop=0;
    $('batchPick').focus();
  }};
}
