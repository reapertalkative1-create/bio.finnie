(() => {
  const section = document.querySelector('#chinh-sach');
  const topics = [...section.querySelectorAll('details')];
  // A shared link to a topic must also reveal the collapsed content.
  function revealTopic() {
    const selected = topics.find(topic => '#' + topic.id === location.hash);
    if (!selected) return;
    selected.open = true;
    selected.scrollIntoView({block: 'start'});
  }
  window.addEventListener('hashchange', revealTopic);
  section.addEventListener('click', event => {
    const anchor = event.target.closest('a');
    if (anchor && anchor.hash && anchor.hash === location.hash) revealTopic();
  });
  revealTopic();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      section.classList.add('arrive');
      observer.disconnect();
    });
    observer.observe(section);
  }
})();
