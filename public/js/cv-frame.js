(() => {
  const loading = document.querySelector('.loading');
  const form = document.querySelector('.form iframe');
  // A slow decorative image must never keep the form covered.
  function reveal() {
    clearTimeout(timer);
    loading.classList.add('ready');
  }
  loading.hidden = false;
  const timer = setTimeout(reveal, 5000);
  form.addEventListener('load', reveal, {once:true});
  window.addEventListener('load', reveal, {once:true});
})();
