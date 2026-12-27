(() => {
  const loading = document.querySelector('.loading');
  const hide = () => { loading.hidden = true; };
  loading.hidden = false;
  const timer = setTimeout(hide, 5000);
  window.addEventListener('load', () => {
    clearTimeout(timer);
    hide();
  }, {once: true});
})();
