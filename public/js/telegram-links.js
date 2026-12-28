// The Worker renders the current contacts on the first paint. Refresh tabs
// without resetting a typing session, a CV in the iframe or the job filter.
(() => {
  const links = [...document.querySelectorAll('a[data-telegram],a[href^="/go/telegram/"]')];
  if (!links.length) return;
  for (const a of links) a.dataset.telegram ||= a.pathname.split('/').pop();
  let sequence = 0;
  async function refresh() {
    if (document.hidden) return;
    const id = ++sequence;
    try {
      const response = await fetch('/api/telegram-links',{cache:'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (id!==sequence) return;
      for (const a of links) {
        const url = data[a.dataset.telegram];
        if (typeof url !== 'string' || !url.startsWith('https://t.me/')) continue;
        a.href = url;
        const label = a.querySelector('[data-telegram-text]');
        if (label) {
          const handle = /^https:\/\/t\.me\/([a-z0-9_]+)$/i.exec(url);
          label.textContent = handle && !label.dataset.telegramText.endsWith('-url') ? '@'+handle[1] : url;
        }
      }
    } catch { /* A temporary connection loss should not erase the existing links. */ }
  }
  window.addEventListener('storage', e => {
    if (e.key==='finnie.telegram.version') refresh();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  document.addEventListener('visibilitychange', refresh);
  window.setInterval(refresh,60000);
})();
