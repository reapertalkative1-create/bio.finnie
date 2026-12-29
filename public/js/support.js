(() => {
  const section = document.querySelector('#chinh-sach');
  const reader = document.querySelector('#policy-reader');
  if (!section || !reader || !reader.showModal) return; // Plain details work without dialog support.

  const body = reader.querySelector('.reader-body');
  const progress = reader.querySelector('.reading-progress');
  const topics = [...section.querySelectorAll('details[name="support"]')];
  const articles = new Map(topics.map(topic => [topic, topic.querySelector('article')]));
  const destinations = new Map();
  let current;
  let returnFocus;

  function updateProgress() {
    const range = body.scrollHeight - body.clientHeight;
    const value = range > 0 ? Math.min(1, Math.max(0, body.scrollTop / range)) : 1;
    progress.style.transform = 'scaleX(' + value + ')';
  }

  function showIndex(article, expanded) {
    const button = article.querySelector('.toc-top button');
    article.querySelector('.reading-toc ul').hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Thu gọn' : 'Mở rộng';
    updateProgress();
  }

  function releaseArticle() {
    if (!current) return;
    current.append(articles.get(current));
    current.querySelector('summary').setAttribute('aria-expanded', 'false');
    current = null;
  }

  function display(topic, target) {
    const article = articles.get(topic);
    if (current !== topic) {
      releaseArticle();
      current = topic;
      topic.open = false;
      const trigger = topic.querySelector('summary');
      trigger.setAttribute('aria-expanded', 'true');
      reader.querySelector('#reader-heading').textContent = trigger.textContent;
      reader.style.setProperty('--tone', getComputedStyle(topic).getPropertyValue('--tone'));
      body.replaceChildren(article);
      showIndex(article, true);
    }
    if (!reader.open) reader.showModal();
    if (target) {
      target.focus({preventScroll:true});
      body.scrollTop = target.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 20;
    } else body.scrollTop = 0;
    updateProgress();
  }

  function goToHash() {
    const entry = destinations.get(location.hash.slice(1));
    if (entry) display(entry.topic, entry.target);
    else if (reader.open) reader.close();
  }

  for (const [topic, article] of articles) {
    destinations.set(topic.id, {topic});
    for (const target of article.querySelectorAll('h4,h5')) destinations.set(target.id, {topic, target});
    const trigger = topic.querySelector('summary');
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-expanded','false');
    function openTopic(event) {
      event.preventDefault();
      returnFocus = event.currentTarget;
      history.pushState(null, '', '#' + topic.id);
      display(topic);
    }
    trigger.addEventListener('click', openTopic);
    const shortcut = document.querySelector('#footer a[href="#' + topic.id + '"]');
    shortcut?.addEventListener('click', event => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) openTopic(event);
    });
    const toggle = article.querySelector('.toc-top button');
    toggle.hidden = false;
    toggle.addEventListener('click', () => showIndex(article, toggle.getAttribute('aria-expanded') !== 'true'));
  }

  reader.addEventListener('click', event => {
    if (event.target === reader || event.target.closest('.reader-close')) {
      reader.close();
      return;
    }
    if (event.target.closest('.reader-index')) {
      const article = articles.get(current);
      showIndex(article, true);
      const button = article.querySelector('.toc-top button');
      button.focus({preventScroll:true});
      body.scrollTop = article.querySelector('.reading-toc').offsetTop - 14;
      history.replaceState(null, '', '#' + current.id);
      return;
    }
    const a = event.target.closest('a[href^="#"]');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const entry = destinations.get(a.hash.slice(1));
    if (entry) {
      event.preventDefault();
      history.replaceState(null, '', a.hash);
      display(entry.topic, entry.target);
    } else reader.close();
  });

  reader.addEventListener('close', () => {
    if (reader.open) return;
    releaseArticle();
    const origin = returnFocus?.closest('#footer') ? '#footer' : '#chinh-sach';
    if (destinations.has(location.hash.slice(1))) {
      history.replaceState(null, '', origin);
      if (!returnFocus) section.scrollIntoView({block:'start'});
    }
    if (returnFocus && location.hash === origin) returnFocus.focus({preventScroll:true});
    returnFocus = null;
  });
  body.addEventListener('scroll', updateProgress, {passive:true});
  window.addEventListener('resize', updateProgress);
  window.addEventListener('hashchange', goToHash);
  goToHash();

  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      section.classList.add('arrive');
      observer.disconnect();
    });
    observer.observe(section);
  }
})();
