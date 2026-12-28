// Run in the head so a saved night scene never starts with a flash of sunlight.
(() => {
  const key = 'finnie.ocean.theme';
  const root = document.documentElement;
  let toggle;
  function display(night) {
    root.dataset.ocean = night ? 'night' : 'day';
    if (!toggle) return;
    toggle.setAttribute('aria-checked', String(night));
    toggle.title = night ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';
    document.querySelector('meta[name="theme-color"]').content = night ? '#060e25' : '#061a31';
  }
  function restore() {
    try { display(localStorage.getItem(key) === 'night'); }
    catch { display(root.dataset.ocean === 'night'); }
  }
  restore();
  // Registered before the first paint, even if the mascot module arrives late.
  window.addEventListener('pagereveal', e => {
    window.finnieSceneReady = e.viewTransition?.finished;
  });
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.getElementById('ocean-toggle');
    display(root.dataset.ocean === 'night');
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      display(root.dataset.ocean !== 'night');
      try { localStorage.setItem(key, root.dataset.ocean); }
      catch { /* Private browsing may disable storage. The switch still works. */ }
    });
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) restore();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
})();
