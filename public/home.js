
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
  function show(job) {
    const sample = job.status === 'sample', body = $('job-body');
    $('jobKind').textContent = sample?'Vị trí minh họa':job.category;
    $('job-title').textContent = job.title;
    body.replaceChildren();
    if(job.media) body.append(artwork(job,true));
    const info = [job.location,job.mode,job.salary].filter(Boolean);
    if(info.length) body.append(el('strong','vacancy-info',info.join(' · ')));
    if(job.description) body.append(el('p','vacancy-text',job.description));
    if(job.tasks) {
      const list = el('ul');
      for(const task of split(job.tasks,'\n')) list.append(el('li','',task));
      body.append(el('strong','',sample?'Công việc tham khảo':'Nhiệm vụ cụ thể'),list);
    }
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
  // Only use the space already available between the title and footer.
  const excerptSizer = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    for(const {target,contentRect} of entries) {
      const line = parseFloat(getComputedStyle(target).lineHeight);
      target.firstElementChild.style.webkitLineClamp = String(Math.max(1, Math.floor((contentRect.height + 0.1) / line)));
    }
  }) : null;
  function card(j) {
    const article = el('article','job-card');
    if(j.media) {
      const cover = el('button','vacancy-open');
      cover.setAttribute('aria-label','Xem tệp của '+j.title);
      cover.append(artwork(j,false));
      if(j.media.type.startsWith('video/')) cover.append(el('span','','▶ Xem video'));
      cover.onclick = () => show(j);
      article.append(cover);
    }
    article.append(el('span','type',j.category),el('h3','',j.title));
    if(j.location || j.mode) article.append(el('div','vacancy-info',[j.location,j.mode].filter(Boolean).join(' · ')));
    const tags = el('div','job-meta');
    for(const tag of split(j.tags,',').slice(0,4)) tags.append(el('span','',tag));
    const bottom = el('div','job-bottom'), action = el('button','details','Chi tiết →');
    action.dataset.job = j.id;
    action.onclick = () => show(j);
    bottom.append(el('span','',j.status==='sample'?'Liên hệ HR để xác nhận':j.salary||'Lương thỏa thuận'),action);
    // Word-only posts use a short excerpt. The complete JD stays in the details dialog.
    const summary = j.description || split(j.jd || '', '\n')
      .filter(line => !/^(##|\|)/.test(line) && line.toLowerCase() !== j.title.toLowerCase())
      .slice(0,3).join(' ');
    if(!j.media && j.jd && j.status !== 'sample') {
      const excerpt = split(j.jd,'\n')
        .map(line => line.replace(/^#{2,3}\s+/, '').replace(/^\|(.+)\|$/, '$1').trim())
        .filter(line => line.toLowerCase() !== j.title.toLowerCase() && line !== j.description)
        .join('\n');
      const text = el('p','text-only-excerpt');
      text.append(el('span','vacancy-text',[j.description,excerpt].filter(Boolean).join('\n') || summary));
      article.append(text);
      excerptSizer?.observe(text);
    } else if(summary) article.append(el('p','vacancy-text',summary));
    if(tags.childElementCount) article.append(tags);
    article.append(bottom);
    return article;
  }
  // Keep the unfiltered row height even when the tallest card is filtered out.
  let measuredWidth = 0;
  function sizeFilteredRows(filtered) {
    if(!filtered) {
      measuredWidth = 0;
      grid.style.gridAutoRows = '';
      return;
    }
    const width = grid.clientWidth;
    if(width === measuredWidth) return;
    grid.style.gridAutoRows = '';
    if(!grid.firstElementChild?.classList.contains('job-card') || grid.childElementCount !== jobs.length)
      grid.replaceChildren(...jobs.map(card));
    const height = grid.firstElementChild.getBoundingClientRect().height;
    grid.style.gridAutoRows = `minmax(${height}px, 1fr)`;
    measuredWidth = width;
  }
  if(typeof ResizeObserver === 'function') new ResizeObserver(() => {
    if(measuredWidth && grid.clientWidth !== measuredWidth) render();
  }).observe(grid);
  function render() {
    if(!jobs) return;
    const keyword = norm(q.value.trim());
    const results = jobs.filter(j=>(!cat.value || cat.value===j.category) && norm([j.title,j.category,j.tags,j.location,j.mode,j.description,j.tasks,j.jd].join(' ')).includes(keyword));
    const sample = jobs.some(j=>j.status==='sample');
    $('jobBadge').hidden = !sample;
    $('count').textContent = results.length+(sample?' vị trí minh họa':' vị trí');
    sizeFilteredRows(results.length > 0 && results.length < jobs.length);
    excerptSizer?.disconnect();
    grid.replaceChildren(...results.map(card));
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

// Decorative only. Pause the reef when it scrolls out of view.
(() => {
  const water = document.querySelector('.sea-water');
  if (!water) return;
  const air = water.querySelector('.sea-air');
  for(let i=0;i<26;i++) {
    const bubble = document.createElement('i');
    const duration = 13+i%7*2;
    bubble.style.setProperty('--x', (2+(i*37)%97)+'%');
    bubble.style.setProperty('--d', (4+(i*7)%18)+'px');
    bubble.style.setProperty('--drift', (i%2 ? 1 : -1)*(10+i%6*4)+'px');
    bubble.style.setProperty('--time', duration+'s');
    bubble.style.setProperty('--start', -(i*3.73%duration)+'s');
    air.append(bubble);
  }
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      water.parentElement.classList.toggle('in-view',entry.isIntersecting);
    }).observe(water);
  } else water.parentElement.classList.add('in-view');
})();
