(() => {
  const $ = id => document.getElementById(id);
  const grid = $('job-grid'), q = $('query'), cat = $('category'), dialog = $('job-dialog');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const split = (s,sep) => s.split(sep).map(x=>x.trim()).filter(Boolean);
  const divisions = [...$('divisions').children];
  const mobile = matchMedia('(max-width:650px)'), tablet = matchMedia('(max-width:950px)');
  const pageSize = () => mobile.matches ? 3 : tablet.matches ? 4 : 6;
  let jobs, division = '', page = 0;
  function el(tag,cls,text) {
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text) n.textContent = text;
    return n;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use = document.createElementNS(svg.namespaceURI,'use');
    svg.setAttribute('class','ui-icon');
    svg.setAttribute('aria-hidden','true');
    use.setAttribute('href','#ui-'+name);
    svg.append(use);
    return svg;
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
    $('jobKind').textContent = [sample?'Vị trí minh họa':'',job.division,job.category].filter(Boolean).join(' · ');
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
      if(j.media.type.startsWith('video/')) {
        const label = el('span');
        label.append(icon('play'),'Xem video');
        cover.append(label);
      }
      cover.onclick = () => show(j);
      article.append(cover);
    }
    const labels = el('div','vacancy-labels');
    if(j.division) labels.append(el('span',j.division==='Tiền đài'?'type front':'type back',j.division));
    labels.append(el('span','type',j.category));
    const title = el('h3','',j.title);
    title.title = j.title;
    article.append(labels,title);
    if(j.location || j.mode) article.append(el('div','vacancy-info',[j.location,j.mode].filter(Boolean).join(' · ')));
    const tags = el('div','job-meta');
    for(const tag of split(j.tags,',').slice(0,4)) tags.append(el('span','',tag));
    const bottom = el('div','job-bottom'), action = el('button','details','Chi tiết');
    action.append(icon('right'));
    action.dataset.job = j.id;
    action.setAttribute('aria-label','Chi tiết '+j.title);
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
    const subset = jobs.filter(j => (!cat.value || cat.value===j.category) &&
      (!keyword || norm([j.title,j.category,j.division,j.tags,j.location,j.mode,j.description,j.tasks,j.jd].join(' ')).includes(keyword)));
    for(const button of divisions) {
      const value = button.dataset.division;
      button.setAttribute('aria-pressed',String(value === division));
      button.querySelector('b').textContent = value ? subset.filter(j=>j.division===value).length : subset.length;
    }
    const results = division ? subset.filter(j=>j.division===division) : subset;
    const size = pageSize(), pages = Math.ceil(results.length/size);
    page = Math.min(page,Math.max(0,pages-1));
    const start = page*size, visible = results.slice(start,start+size);
    $('job-pages').hidden = pages <= 1;
    $('job-prev').disabled = page === 0;
    $('job-next').disabled = page+1 >= pages;
    $('job-page').textContent = pages ? 'Trang '+(page+1)+' / '+pages : '';
    const range = pages > 1 ? (start+1)+'–'+(start+visible.length)+' trong ' : '';
    const sample = jobs.some(j=>j.status==='sample');
    $('jobBadge').hidden = !sample;
    $('count').textContent = range+results.length+(sample?' vị trí minh họa':' vị trí');
    // Base density on the full catalogue so filtering does not resize cards.
    const compact = jobs.length > size;
    grid.classList.toggle('compact',compact);
    sizeFilteredRows(!compact && results.length > 0 && results.length < jobs.length);
    excerptSizer?.disconnect();
    grid.replaceChildren(...visible.map(card));
    if(!results.length) grid.append(el('div','empty',jobs.length?'Không tìm thấy vị trí phù hợp. Hãy thử từ khóa khác.':'Hiện chưa có vị trí đang tuyển. Bạn có thể liên hệ FINNIE HR để hỏi về đợt tuyển tiếp theo.'));
  }
  async function loadJobs() {
    $('count').textContent = 'Đang tải vị trí…';
    grid.replaceChildren();
    try {
      const response = await fetch('/api/jobs',{cache:'no-store'});
      if(!response.ok) throw Error();
      jobs = (await response.json()).items;
      const openings = $('foot-openings');
      if (openings) {
        openings.textContent = jobs.length;
        openings.hidden = !jobs.length;
      }
      const available = new Set(jobs.map(j=>j.division).filter(Boolean));
      $('divisions').hidden = !available.size;
      for(const button of divisions) {
        const value = button.dataset.division;
        button.hidden = !!value && !available.has(value);
      }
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
  function resetPage() { page = 0; render(); }
  function changePage(delta) {
    page += delta;
    render();
    const target = $('divisions').hidden ? $('count') : $('divisions').querySelector('[aria-pressed=true]');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  }
  $('job-prev').onclick = () => changePage(-1);
  $('job-next').onclick = () => changePage(1);
  for(const button of divisions) button.onclick = () => {
    division = button.dataset.division;
    resetPage();
  };
  for(const breakpoint of [mobile,tablet]) breakpoint.addEventListener('change',resetPage);
  $('clear-query').onclick = () => {
    q.value = '';
    q.focus({preventScroll:true});
    resetPage();
  };
  q.oninput = cat.onchange = resetPage;
  $('filters').onsubmit = e => {e.preventDefault();resetPage();};
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=> $('job-body').replaceChildren());
  const initialJobs = loadJobs();
  // Late job cards can push a direct footer link below the viewport.
  if (location.hash === '#footer') {
    Promise.all([initialJobs, document.fonts.ready]).then(() => {
      if (location.hash === '#footer' && !navigator.userActivation?.hasBeenActive) {
        $('footer')?.scrollIntoView({behavior:'instant', block:'start'});
      }
    });
  }
})();

// Each scene has its own current. Pause the layers that have scrolled off screen.
(() => {
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.closest('.sea-scene').classList.toggle('in-view', entry.isIntersecting);
    }
  });
  for (const scene of document.querySelectorAll('.sea-scene')) {
    const air = scene.querySelector('.sea-air');
    const count = scene.classList.contains('job-sea') ? 26 : 18;
    for (let i = 0; i < count; i++) {
      const bubble = document.createElement('i');
      const duration = 13 + i % 7 * 2;
      bubble.style.setProperty('--x', (2 + (i * 37) % 97) + '%');
      bubble.style.setProperty('--d', (4 + (i * 7) % 18) + 'px');
      bubble.style.setProperty('--drift', (i % 2 ? 1 : -1) * (10 + i % 6 * 4) + 'px');
      bubble.style.setProperty('--time', duration + 's');
      bubble.style.setProperty('--start', -(i * 3.73 % duration) + 's');
      air.append(bubble);
    }
    if (observer) observer.observe(air);
    else scene.classList.add('in-view');
  }
})();

// Share the canonical recruitment page, never a temporary reader hash or query.
(() => {
  const footer = document.querySelector('#footer');
  if (!footer) return;
  const copy = footer.querySelector('#foot-copy');
  const label = copy.querySelector('span');
  const manual = footer.querySelector('#foot-manual');
  const input = manual.querySelector('input');
  const url = new URL('/', location.href).href;
  const idle = label.textContent;
  let timer;
  footer.querySelector('#foot-year').textContent = new Date().getFullYear();
  // Follow titles edited in Admin without making another request.
  for (const [id,source] of [['huong-dan','#huong-dan summary'],['chinh-sach','#support-title']]) {
    const text = document.querySelector(source)?.textContent.trim();
    if (text) footer.querySelector('a[href="#'+id+'"] span').textContent = text;
  }
  copy.hidden = false;
  copy.addEventListener('click',async () => {
    clearTimeout(timer);
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(url);
      label.textContent = 'Đã sao chép';
      copy.classList.add('copied');
      timer = setTimeout(() => {
        label.textContent = idle;
        copy.classList.remove('copied');
      },2400);
    } catch {
      label.textContent = idle;
      copy.classList.remove('copied');
      input.value = url;
      manual.hidden = false;
      input.focus();
      input.select();
    }
  });
  input.addEventListener('blur',() => {manual.hidden = true});
})();
