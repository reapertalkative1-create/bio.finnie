(() => {
  const bar = document.querySelector('.fn-header');
  const button = bar.querySelector('.fn-menu');
  const more = bar.querySelector('.fn-more');
  function setOpen(open) {
    bar.classList.toggle('fn-expanded', open);
    button.setAttribute('aria-expanded', String(open));
  }
  button.addEventListener('click', () => setOpen(!bar.classList.contains('fn-expanded')));
  more.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    if (link.hasAttribute('aria-current') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      // Keep a CV draft or a timed typing session intact on a second click.
      event.preventDefault();
      if (bar.classList.contains('fn-expanded')) button.focus();
    }
    setOpen(false);
  });
  document.addEventListener('click', event => {
    if (!bar.contains(event.target)) setOpen(false);
  });
  bar.addEventListener('focusout', event => {
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && bar.classList.contains('fn-expanded')) {
      setOpen(false);
      button.focus();
    }
  });
  const breakpoint = matchMedia('(max-width: 980px)');
  if (breakpoint.addEventListener) breakpoint.addEventListener('change', () => setOpen(false));
  else if (breakpoint.addListener) breakpoint.addListener(() => setOpen(false));
})();

// Warm just the artwork on intent. Navigation stays native, including Back,
// hash links and new tabs. Never prefetch an application or a contact URL.
(() => {
  const connection = navigator.connection;
  if (connection?.saveData || /2g/.test(connection?.effectiveType)) return;
  const warmed = new Set();
  function warm(event) {
    const link = event.target.closest('a[href]');
    if (!link || link.origin !== location.origin || link.pathname === location.pathname) return;
    const path = link.pathname;
    if (path !== '/' && path !== '/typing/') return;
    if (warmed.has(path)) return;
    warmed.add(path);
    const size = matchMedia('(max-width:1920px) and (max-height:1080px)').matches ? '1920' : '4k';
    const images = path === '/' ? ['/assets/finnie-reef.webp']
      : ['/typing/assets/ocean-'+size+'.webp','/typing/assets/finnie-hr-1280.webp'];
    for (const url of images) {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = url;
    }
  }
  document.addEventListener('pointerover', warm, {passive:true});
  document.addEventListener('focusin', warm);
})();
