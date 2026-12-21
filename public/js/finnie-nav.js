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
  matchMedia('(max-width: 980px)').addEventListener('change', () => setOpen(false));
})();
