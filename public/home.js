
// Các công cụ FINNIE chạy chung domain với trang chủ.
const LINKS={cv:"/cv",typing:"/typing/",channel:"https://t.me/vieclamonl_finn",hr:"https://t.me/finnhr"};
document.querySelectorAll("[data-link]").forEach(a=>{a.href=LINKS[a.dataset.link]});
(() => {
  const $ = id => document.getElementById(id);
  const grid = $('job-grid'), q = $('query'), cat = $('category'), dialog = $('job-dialog');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const split = (s,sep) => s.split(sep).map(x=>x.trim()).filter(Boolean);
  let jobs;
  function el(tag,cls,text) {
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text) n.textContent = text;
    return n;
  }
  function artwork(job,full) {
    const video = job.media.type.startsWith('video/');
    const node = el(video?'video':'img',full?'vacancy-media':'vacancy-cover');
    if(video) {
      node.controls = full;
      node.playsInline = true;
      node.preload = 'metadata';
      node.muted = !full;
    } else {
      node.alt = 'Ảnh tuyển dụng '+job.title;
      node.loading = full?'eager':'lazy';
    }
    node.src = job.media.url;
    return node;
  }
  function addDescription(job,body) {
    if(job.description) body.append(el('p','vacancy-text',job.description));
    if(job.tasks) {
      const list = el('ul');
      for(const task of split(job.tasks,'\n')) list.append(el('li','',task));
      body.append(el('strong','',job.status==='sample'?'Công việc tham khảo':'Nhiệm vụ cụ thể'),list);
    }
  }
  function show(job) {
    const sample = job.status === 'sample', body = $('job-body');
    $('jobKind').textContent = sample?'Vị trí minh họa':job.category;
    $('job-title').textContent = job.title;
    body.replaceChildren();
    if(job.media) body.append(artwork(job,true));
    const info = [job.location,job.mode,job.salary].filter(Boolean);
    if(info.length) body.append(el('strong','vacancy-info',info.join(' · ')));
    addDescription(job,body);
    if(job.tags) body.append(el('p','','Kỹ năng phù hợp gồm '+job.tags+'.'));
    if(job.jd) {
      const reader = el('div','vacancy-jd');
      FinnieJD.render(job.jd,reader);
      body.append(reader);
    }
    if(sample) body.append(el('p','','Đây là nội dung minh họa, chưa xác nhận tuyển dụng thực tế. Hãy liên hệ FINNIE HR để biết thêm thông tin chính thức.'));
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function sizeReader(reader) {
    const toggle = reader.nextElementSibling;
    if (!reader.closest('.jd-expanded')) {
      const long = reader.scrollHeight > reader.clientHeight + 1;
      toggle.hidden = !long;
      reader.tabIndex = long ? 0 : -1;
    }
  }
  const observer = typeof ResizeObserver === 'function'
    ? new ResizeObserver(entries => {
        for (const entry of entries) if (entry.target.isConnected) sizeReader(entry.target);
      }) : null;
  function addJD(job,article) {
    const reader = el('div','vacancy-jd');
    reader.id = 'card-jd-'+job.id;
    reader.setAttribute('role','region');
    reader.setAttribute('aria-label','JD '+job.title);
    // Word often starts with the same title already displayed above this section.
    const lines = job.jd.split(/\r?\n/);
    if (lines.length > 1 && lines[0].trim().toLowerCase() === job.title.trim().toLowerCase()) lines.shift();
    FinnieJD.render(lines.join('\n'),reader);
    const toggle = el('button','jd-expand','Xem toàn bộ JD ↓');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls',reader.id);
    toggle.setAttribute('aria-expanded','false');
    toggle.onclick = () => {
      const expanded = article.classList.toggle('jd-expanded');
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.textContent = expanded ? 'Thu gọn JD ↑' : 'Xem toàn bộ JD ↓';
      reader.scrollTop = 0;
      reader.focus({preventScroll:true});
      reader.scrollIntoView({block:'start'});
    };
    article.append(reader,toggle);
    observer?.observe(reader);
  }
  function card(j) {
    const article = el('article','job-card'), top = el('div','job-top');
    if(j.media) {
      const cover = el('button','vacancy-open');
      cover.setAttribute('aria-label','Xem tệp của '+j.title);
      cover.append(artwork(j,false));
      if(j.media.type.startsWith('video/')) cover.append(el('span','','▶ Xem video'));
      cover.onclick = () => show(j);
      article.append(cover);
    }
    const symbol = ['↗','◎','♧','⌘','◈','♙'][Number(j.id.split('-')[1])];
    top.append(el('span','job-icon',j.status==='sample'?symbol:'↗'),el('span','type',j.category));
    article.append(top,el('h3','',j.title));
    if(j.location || j.mode) article.append(el('div','vacancy-info',[j.location,j.mode].filter(Boolean).join(' · ')));
    addDescription(j,article);
    if(j.jd) addJD(j,article);
    const tags = el('div','job-meta');
    for(const tag of split(j.tags,',')) tags.append(el('span','',tag));
    const bottom = el('div','job-bottom'), action = el('button','details','Chi tiết →');
    action.dataset.job = j.id;
    action.onclick = () => show(j);
    bottom.append(el('span','',j.status==='sample'?'Liên hệ HR để xác nhận':j.salary||'Lương thỏa thuận'),action);
    if(tags.childElementCount) article.append(tags);
    article.append(bottom);
    return article;
  }
  function render() {
    if(!jobs) return;
    const keyword = norm(q.value.trim());
    const results = jobs.filter(j=>(!cat.value || cat.value===j.category) && norm([j.title,j.category,j.tags,j.location,j.mode,j.description,j.tasks,j.jd].join(' ')).includes(keyword));
    const sample = jobs.some(j=>j.status==='sample');
    $('jobBadge').hidden = !sample;
    $('count').textContent = results.length+(sample?' vị trí minh họa':' vị trí');
    observer?.disconnect();
    grid.replaceChildren(...results.map(card));
    if (!observer) grid.querySelectorAll('.vacancy-jd').forEach(sizeReader);
    if(!results.length) grid.append(el('div','empty',jobs.length?'Không tìm thấy vị trí phù hợp. Hãy thử từ khóa khác.':'Hiện chưa có vị trí đang tuyển. Bạn có thể liên hệ FINNIE HR để hỏi về đợt tuyển tiếp theo.'));
  }
  async function loadJobs() {
    $('count').textContent = 'Đang tải vị trí…';
    grid.replaceChildren();
    try {
      const response = await fetch('/api/jobs',{cache:'no-store'});
      if(!response.ok) throw Error();
      jobs = (await response.json()).items;
      cat.replaceChildren(new Option('Tất cả bộ phận',''));
      for(const value of new Set(jobs.map(j=>j.category))) cat.add(new Option(value,value));
      render();
    } catch {
      jobs = null;
      $('count').textContent = 'Chưa tải được tin tuyển dụng.';
      const retry = el('button','button secondary','Thử lại');
      retry.onclick = loadJobs;
      grid.replaceChildren(retry);
    }
  }
  q.oninput = cat.onchange = render;
  $('filters').onsubmit = e => {e.preventDefault();render();};
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=> $('job-body').replaceChildren());
  loadJobs();
})();
const bubbles=document.querySelector(".bubbles");for(let i=0;i<18;i++){const b=document.createElement("span");b.className="bubble";b.style.setProperty("--x",((i*17+11)%100)+"%");b.style.setProperty("--size",(7+i%5*5)+"px");b.style.setProperty("--duration",(8+i%6*2)+"s");b.style.setProperty("--delay",(-i*1.7)+"s");bubbles.append(b)};for(let i=0;i<4;i++){const f=document.createElement("span");f.className="swim-fish";f.textContent=i%2?"🐠":"🐟";f.style.setProperty("--y",(12+i*19)+"%");f.style.setProperty("--fish-size",(17+i%3*5)+"px");f.style.setProperty("--fish-speed",(18+i*6)+"s");f.style.setProperty("--fish-delay",(-i*9-2)+"s");bubbles.append(f)}
