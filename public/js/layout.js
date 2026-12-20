(function () {
  'use strict';
  const tabs = Array.from(document.querySelectorAll('.step-tabs [role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const scroll = document.querySelector('#panelLeft .panel-inner');
  const status = document.getElementById('stepStatus');
  const prev = document.getElementById('prevStepBtn');
  const next = document.getElementById('nextStepBtn');
  const edit = document.getElementById('editViewBtn');
  const preview = document.getElementById('previewViewBtn');
  const splitter = document.getElementById('splitter');
  const labels = ['Cá nhân', 'Địa chỉ', 'Học vấn & kỹ năng', 'Kinh nghiệm & HR'];
  let active = 0;
  function setView(view) {
    const changed = splitter.dataset.mobileView !== view;
    splitter.dataset.mobileView = view;
    if (changed) splitter.dataset.motionView = view;
    edit.setAttribute('aria-pressed', String(view === 'edit'));
    preview.setAttribute('aria-pressed', String(view === 'preview'));
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('cv-view-changed'));
  }
  function showStep(index, focusTab = false) {
    if (!Number.isInteger(index) || index < 0 || index >= tabs.length) return;
    const previous = active;
    active = index;
    if (index !== previous) panels[index].dataset.motionStep = index > previous ? 'forward' : 'backward';
    document.querySelectorAll('.select-host.open,.multiselect-host.open,.datepicker.open').forEach(el => { if (el._closeSelect) el._closeSelect(); else el.classList.remove('open'); });
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    status.textContent = `Bước ${index + 1} / ${tabs.length} · ${labels[index]}`;
    prev.disabled = index === 0;
    next.textContent = index === tabs.length - 1 ? 'Về đầu ↺' : 'Tiếp theo ›';
    setView('edit');
    scroll.scrollTop = 0;
    if (focusTab) tabs[index].focus();
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click', () => showStep(i));
    tab.addEventListener('keydown', event => {
      const target = {ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if (target !== undefined) {event.preventDefault();showStep(target,true);}
    });
  });
  prev.addEventListener('click', () => showStep(active - 1));
  next.addEventListener('click', () => showStep((active + 1) % tabs.length));
  edit.addEventListener('click', () => setView('edit'));
  preview.addEventListener('click', () => setView('preview'));
  window.revealCVField = function (field) {
    const index = panels.indexOf(field.closest('.editor-step'));
    if (index >= 0 && (index !== active || splitter.dataset.mobileView !== 'edit')) showStep(index);
  };
  const fit = document.getElementById('previewFitBtn');
  fit.addEventListener('click', () => {
    const enabled = fit.getAttribute('aria-pressed') !== 'true';
    fit.setAttribute('aria-pressed', String(enabled));
    fit.textContent = enabled ? 'Vừa trang' : 'Vừa chiều rộng';
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('cv-view-changed'));
  });
  // Reserve the exact dock height, including wrapped warnings and safe-area inset.
  const dock = document.querySelector('.submit-bar');
  const mobileDock = window.matchMedia('(max-width:1023px)');
  function measureDock() {
    const root = document.documentElement;
    if (!mobileDock.matches || !dock) { root.style.removeProperty('--mobile-export-space'); return; }
    const height = dock.getBoundingClientRect().height;
    const bottom = parseFloat(getComputedStyle(dock).bottom) || 0;
    if (height > 0) root.style.setProperty('--mobile-export-space', `${Math.ceil(height + bottom + 8)}px`);
  }
  window.addEventListener('resize', measureDock);
  window.addEventListener('cv-view-changed', measureDock);
  if (dock && typeof ResizeObserver !== 'undefined') new ResizeObserver(measureDock).observe(dock);
  else if (dock && typeof MutationObserver !== 'undefined') new MutationObserver(measureDock).observe(dock,{childList:true,subtree:true,characterData:true});
  showStep(0);
  measureDock();
})();
