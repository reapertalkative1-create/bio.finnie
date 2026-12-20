(function () {
  "use strict";

  const DATA = window.APP_DATA;
  const PROVINCES = window.PROVINCES || [];
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const CHEVRON = '<svg class="ico sm" viewBox="0 0 14 14" fill="none" aria-hidden="true"><use href="#i-chevron"></use></svg>';

  const state = {
    experiences: [],
    languages: [],
    avatar: "", originalPortrait: null
  };
  let expSeq = 0;
  let pendingSync = 0;
  let exporting = false;
  let draftBusy = false;
  let selectSeq = 0;
  const normalizeSearch = v => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
  const uppercaseVN = v => String(v ?? "").toLocaleUpperCase("vi-VN");
  function uppercaseInput(el) {
    const old = el.value, next = uppercaseVN(old);
    if (old === next) return;
    const start = el.selectionStart, end = el.selectionEnd, direction = el.selectionDirection;
    el.value = next;
    if (start !== null && end !== null) el.setSelectionRange(uppercaseVN(old.slice(0,start)).length, uppercaseVN(old.slice(0,end)).length, direction || "none");
  }
  const touchLayout = () => window.matchMedia('(max-width: 1023px) and (pointer: coarse)').matches;
  const previewHidden = () => window.matchMedia('(max-width: 1023px)').matches && $('#splitter').dataset.mobileView !== 'preview';
  let avatarBusy = false;
  let avatarGeneration = 0;

  /* ---------------- toast ---------------- */
  const toastEl = $("#toast");
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------------- custom select ---------------- */
  function createSelect(host, options, opts) {
    opts = opts || {};
    // Dynamic selects must share the same host contract as static selects.
    host.classList.add("select-host");
    if (/^(from|to)(Month|Year)$/.test(host.dataset.slot || host.dataset.select || "")) host.classList.add("u431-choice");
    const placeholder = host.dataset.placeholder || "Chọn";
    const clearable = host.dataset.clearable === "true";
    host.classList.toggle("clearable", clearable);

    host.innerHTML = "";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", placeholder + (host.dataset.required === "true" ? " (bắt buộc)" : ""));
    if (host.dataset.required === "true") trigger.setAttribute("aria-required", "true");
    trigger.innerHTML = '<span class="select-value placeholder"></span>' +
      '<span class="select-dropdown-wrap">' +
      (clearable ? '<span class="select-clear" title="Xoá lựa chọn">&times;</span>' : "") +
      CHEVRON + "</span>";
    host.appendChild(trigger);

    const panel = document.createElement("div");
    panel.className = "select-panel";
    host.appendChild(panel);

    let searchInput = null;
    let searchWrap;
    {
      const sw = document.createElement("div");
      sw.className = "select-search"; searchWrap = sw; sw.hidden = options.length <= 12;
      searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.placeholder = "Tìm kiếm..."; searchInput.setAttribute("aria-label", "Tìm " + placeholder.toLowerCase());
      sw.appendChild(searchInput);
      panel.appendChild(sw);
    }
    const listWrap = document.createElement("div");
    panel.appendChild(listWrap);
    listWrap.id = "select-options-" + (++selectSeq); listWrap.setAttribute("role", "listbox"); listWrap.setAttribute("aria-label", placeholder);
    trigger.setAttribute("aria-controls", listWrap.id); searchInput.setAttribute("aria-controls", listWrap.id);
    let active = -1;
    let value = "";
    const api = {};

    function renderOptions(filter) {
      listWrap.innerHTML = "";
      active = -1; trigger.removeAttribute("aria-activedescendant"); searchInput.removeAttribute("aria-activedescendant");
      const q = normalizeSearch((filter || "").trim());
      const items = q ? options.filter(o => normalizeSearch(o).includes(q)) : options;
      if (!items.length) {
        const empty = document.createElement("div");
        empty.className = "select-empty";
        empty.textContent = "Không có kết quả";
        listWrap.appendChild(empty);
        return;
      }
      items.forEach((opt,i) => {
        const el = document.createElement("div");
        el.className = "select-option" + (opt === value ? " selected" : "");
        el.textContent = opt; if (host.classList.contains("u431-choice") && opt === "Hiện tại") el.dataset.present = ""; el.id = listWrap.id + "-" + i; el.setAttribute("role", "option"); el.setAttribute("aria-selected", String(opt === value));
        el.addEventListener("click", () => {
          api.setValue(opt);
          close(); if (!touchLayout()) trigger.focus();
        });
        listWrap.appendChild(el);
      });
    }

    function syncTrigger() {
      const lbl = trigger.querySelector(".select-value");
      if (value) {
        lbl.textContent = value;
        lbl.classList.remove("placeholder");
        host.classList.add("has-value");
      } else {
        lbl.textContent = placeholder;
        lbl.classList.add("placeholder");
        host.classList.remove("has-value");
      }
    }

    function open() {
      closeAllSelects(host);
      host.classList.add("open"); trigger.setAttribute("aria-expanded", "true");
      searchInput.value = ""; renderOptions("");
      if (!searchWrap.hidden && !touchLayout()) searchInput.focus();
      const sel = panel.querySelector(".select-option.selected");
      if (sel) sel.scrollIntoView({ block: "nearest" });
    }
    function close() { host.classList.remove("open"); trigger.setAttribute("aria-expanded", "false"); active=-1; trigger.removeAttribute("aria-activedescendant"); searchInput.removeAttribute("aria-activedescendant"); }
    host._closeSelect = close;
    host.addEventListener("keydown", e => {
      if (e.key === "Escape" && host.classList.contains("open")) { e.preventDefault(); close(); trigger.focus(); return; }
      if (e.key === "Tab") { close(); return; }
      if (host.classList.contains("disabled")) return;
      if (["ArrowDown","ArrowUp"].includes(e.key)) {
        e.preventDefault(); if (!host.classList.contains("open")) open();
        const items=$$(".select-option", listWrap); if (!items.length) return;
        active=active<0?(e.key==="ArrowDown"?0:items.length-1):(active+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;
        items.forEach((el,i)=>el.classList.toggle("keyboard-active",i===active));
        trigger.setAttribute("aria-activedescendant",items[active].id); searchInput.setAttribute("aria-activedescendant",items[active].id); items[active].scrollIntoView({block:"nearest"});
      } else if (e.key === "Enter" && host.classList.contains("open")) {
        e.preventDefault(); const item=$$(".select-option",listWrap)[active]; if(item){api.setValue(item.textContent);close();trigger.focus();}
      }
    });

    trigger.addEventListener("click", () => {
      if (host.classList.contains("disabled")) return;
      if (host.classList.contains("open")) close(); else open();
    });

    const clearBtn = trigger.querySelector(".select-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        api.setValue("");
        close();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => renderOptions(searchInput.value));
      searchInput.addEventListener("click", (e) => e.stopPropagation());
    }

    api.setValue = function (val, silent) {
      value = options.includes(val) ? val : "";
      syncTrigger();
      if (!silent) { if (typeof opts.onChange === "function") opts.onChange(value); scheduleSync(); }
      renderOptions(searchInput ? searchInput.value : "");
    };
    api.setOptions = function (newOptions) {
      options = newOptions || []; searchWrap.hidden = options.length <= 12; searchInput.value = "";
      if (value && options.indexOf(value) === -1) {
        value = "";
        syncTrigger();
      }
      renderOptions(searchInput ? searchInput.value : "");
    };
    api.clear = function () { api.setValue("", true); };
    api.enable = function () { host.classList.remove("disabled"); trigger.disabled=false; };
    api.disable = function () {
      host.classList.add("disabled"); trigger.disabled=true;
      api.clear();
      close();
    };
    Object.defineProperty(api, "value", { get: function () { return value; } });

    syncTrigger();
    renderOptions("");
    host._api = api;
    return api;
  }

  /* Editable position: the input itself is the source of truth. */
  function createPositionSelect(host, options) {
    const normal = normalizeSearch;
    const trigger = document.createElement("div");
    trigger.className = "select-trigger position-trigger";
    const input = document.createElement("input");
    input.type = "text"; input.id = "position"; input.autocomplete = "off"; input.setAttribute("autocapitalize", "characters"); input.required = true;
    input.placeholder = "Nhập hoặc tìm vị trí ứng tuyển";
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", "position-options"); input.setAttribute("aria-expanded", "false");
    const toggle = document.createElement("button");
    toggle.type = "button"; toggle.className = "position-toggle";
    toggle.setAttribute("aria-label", "Mở danh sách vị trí ứng tuyển"); toggle.innerHTML = CHEVRON;
    trigger.append(input, toggle);
    const panel = document.createElement("div"); panel.className = "select-panel";
    panel.id = "position-options"; panel.setAttribute("role", "listbox");
    host.replaceChildren(trigger, panel);
    let choices = [], active = -1;
    const api = {};
    function close() {
      host.classList.remove("open"); input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant"); active = -1;
    }
    function choose(value) { api.setValue(value); close(); if (!touchLayout()) { input.focus(); close(); } else input.blur(); }
    function highlight(index) {
      active = index;
      choices.forEach((el,i) => { el.classList.toggle("selected", i === active); el.setAttribute("aria-selected", String(i === active)); });
      if (choices[active]) {
        input.setAttribute("aria-activedescendant", choices[active].id);
        choices[active].scrollIntoView({block:"nearest"});
      } else input.removeAttribute("aria-activedescendant");
    }
    function render(filter) {
      const q = filter.trim(); const term = normal(q);
      panel.replaceChildren(); choices = []; active = -1; input.removeAttribute("aria-activedescendant");
      function add(label, value, custom) {
        const el = document.createElement("div"); el.className = "select-option" + (custom ? " position-custom" : "");
        el.id = "position-option-" + choices.length; el.setAttribute("role", "option"); el.setAttribute("aria-selected", "false");
        el.textContent = label; el.dataset.value = value;
        el.addEventListener("mousedown", e => e.preventDefault());
        el.addEventListener("click", () => choose(value)); choices.push(el); panel.appendChild(el);
      }
      const matches = options.filter(v => !term || normal(v).includes(term));
      matches.forEach(v => add(uppercaseVN(v), uppercaseVN(v), false));
      if (q && !options.some(v => uppercaseVN(v) === uppercaseVN(q))) add('Dùng vị trí tự nhập: ' + q, q, true);
    }
    function open(filter) {
      closeAllSelects(host); render(filter); host.classList.add("open"); input.setAttribute("aria-expanded", "true");
    }
    input.addEventListener("focus", () => open(input.value));
    input.addEventListener("click", () => { if (!host.classList.contains("open")) open(input.value); });
    input.addEventListener("input", e => { if (!e.isComposing) uppercaseInput(input); open(input.value); scheduleSync(); });
    input.addEventListener("compositionend", () => { uppercaseInput(input); open(input.value); scheduleSync(); });
    // On touchscreens blur can occur before the tapped option receives its click.
    input.addEventListener("blur", () => { if (!touchLayout()) close(); });
    toggle.addEventListener("mousedown", e => e.preventDefault());
    toggle.addEventListener("click", () => {
      if (host.classList.contains("open")) close();
      else { if (!touchLayout()) input.focus(); open(""); }
    });
    input.addEventListener("keydown", e => {
      if (e.key === "Escape" || e.key === "Tab") { close(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!host.classList.contains("open")) open(input.value);
        if (choices.length) highlight(active < 0 ? (e.key === "ArrowDown" ? 0 : choices.length-1) : (active + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
      } else if (e.key === "Enter") {
        e.preventDefault(); if (host.classList.contains("open") && choices[active]) choose(choices[active].dataset.value);
        else { api.setValue(input.value); close(); }
      }
    });
    api.setValue = function (v, silent) { input.value = typeof v === "string" ? uppercaseVN(v.trim()) : ""; if (!silent) scheduleSync(); if (host.classList.contains("open")) render(input.value); };
    api.clear = () => api.setValue("", true);
    Object.defineProperty(api, "value", {get: () => uppercaseVN(input.value.trim())});
    host._api = api; host._closeSelect = close;
    return api;
  }

  function closeAllSelects(except) {
    $$(".select-host.open, .multiselect-host.open").forEach(h => {
      if (h !== except) { if (h._closeSelect) h._closeSelect(); else h.classList.remove("open"); }
    });
  }

  document.addEventListener("click", (e) => {
    const path = typeof e.composedPath === "function" ? e.composedPath() : [e.target, ...((e.target.closest && e.target.closest(".select-host,.multiselect-host,.datepicker")) ? [e.target.closest(".select-host,.multiselect-host,.datepicker")] : [])];
    const inside = selector => path.some(node => node instanceof Element && node.matches(selector));
    if (!inside(".select-host,.multiselect-host")) closeAllSelects();
    if (!inside(".datepicker")) closeAllDatepickers();
  });

  /* ---------------- datepicker ---------------- */
  function closeAllDatepickers() { window.FinnieCalendar.closeAll(); }
  function initDatepicker(input) {
    const wrap = input.closest(".datepicker");
    window.FinnieCalendar.mount(input,{host:wrap,trigger:wrap.querySelector(".datepicker-btn")});
  }

  /* ---------------- multiselect ---------------- */
  function createMultiselect(host, options, onChange) {
    return window.FinnieMultiselect.create(host, options, onChange, {
      toggleId: "languages",
      panelId: "languages-options",
      chevron: CHEVRON,
      onOpen: closeAllSelects
    });
  }

  /* ---------------- selects init ---------------- */
  const YEAR_OPTIONS = DATA.years;
  const PRESENT = "Hiện tại";
  const selects = {};

  selects.position = createPositionSelect($('[data-select="position"]'), DATA.positions);
  selects.country = createSelect($('[data-select="country"]'), DATA.countries);
  selects.folk = createSelect($('[data-select="folk"]'), DATA.folks);
  // Use the browser's native picker for the full school-grade list on desktop and touch devices.
  const degreeInput = $("#degree");
  selects.degree = {
    get value() { return degreeInput.value; },
    setValue(value, silent) {
      degreeInput.value = DATA.degrees.includes(value) ? value : "";
      if (!silent) { syncEducation(); scheduleSync(); }
    },
    clear() { this.setValue("", true); }
  };
  degreeInput.addEventListener("change", () => { syncEducation(); scheduleSync(); });
  degreeInput.addEventListener("input", () => { syncEducation(); scheduleSync(); });
  window.addEventListener("pageshow", () => { syncEducation(); scheduleSync(); });
  selects.classification = createSelect($('[data-select="classification"]'), DATA.classifications);

  selects.fromYear = createSelect($('[data-select="fromYear"]'), YEAR_OPTIONS, {
    onChange: function (v) {
      const list = v ? YEAR_OPTIONS.filter(y => +y >= +v) : YEAR_OPTIONS;
      selects.toYear.setOptions(list);
      if (v) selects.toYear.enable(); else selects.toYear.disable();
    }
  });
  selects.toYear = createSelect($('[data-select="toYear"]'), YEAR_OPTIONS);
  selects.toYear.disable();

  function advancedEducation() { return ["Đại học", "Cao đẳng"].includes(selects.degree.value); }
  let lastSchoolType = "";
  function syncEducation() {
    const detailed = advancedEducation();
    const group = $("#educationDetails");
    const grade = /^([1-9]|1[0-2])\/12$/.exec(selects.degree.value);
    const schoolType = detailed ? "Trường học" : grade ? (+grade[1] <= 5 ? "Trường tiểu học" : +grade[1] <= 9 ? "Trường THCS" : "Trường THPT") : "";
    const school = $("#school"), major = $("#major");
    group.hidden = false;
    if (lastSchoolType && lastSchoolType !== schoolType) school.value = "";
    lastSchoolType = schoolType;
    $("#schoolLabel").textContent = schoolType || "Trường học";
    school.placeholder = "Nhập tên " + (schoolType || "Trường học").toLocaleLowerCase("vi-VN").replace(/thcs|thpt/g, s=>s.toUpperCase());
    school.required = true; school.disabled = false;
    $("#educationNote").textContent = detailed ? "Bắt buộc điền đầy đủ thông tin Đại học / Cao đẳng." : "Bắt buộc nhập tên trường theo trình độ học vấn.";
    $$('[data-advanced-education]', group).forEach(el => el.hidden = !detailed);
    major.required = detailed; major.disabled = !detailed;
    if (!detailed) major.value = "";
    ["fromYear", "toYear", "classification"].forEach(key => {
      const host = $('[data-select="'+key+'"]');
      host.querySelector("button").setAttribute("aria-required", String(detailed));
      if (!detailed) selects[key].disable();
      else if (key !== "toYear" || selects.fromYear.value) selects[key].enable();
      else selects[key].disable();
    });
    if (schoolType) {
      $$(".validation-error", degreeInput.closest(".field")).forEach(el => el.remove());
      degreeInput.removeAttribute("aria-invalid"); degreeInput.removeAttribute("aria-describedby");
    }
    $$(".validation-error", group).forEach(el => el.remove());
    $$('[aria-invalid="true"]', group).forEach(el => {el.removeAttribute("aria-invalid");el.removeAttribute("aria-describedby");});
  }
  syncEducation();

  selects.city = createSelect($('[data-select="city"]'), PROVINCES.map(p => p.name), {
    onChange: function (name) {
      const p = PROVINCES.find(x => x.name === name);
      const districts = p ? p.districts : [];
      selects.district.clear();
      selects.district.setOptions(districts.map(d => d.name));
      selects.ward.setOptions([]);
      if (districts.length) selects.district.enable(); else selects.district.disable();
      selects.ward.disable();
    }
  });
  selects.district = createSelect($('[data-select="district"]'), []);
  selects.ward = createSelect($('[data-select="ward"]'), []);
  selects.district.disable();
  selects.ward.disable();

  const baseDistrictSet = selects.district.setValue;
  selects.district.setValue = function (val, silent) {
    baseDistrictSet.call(selects.district, val, silent);
    const p = PROVINCES.find(x => x.name === selects.city.value);
    const d = p ? p.districts.find(x => x.name === selects.district.value) : null;
    const wards = d ? d.wards : [];
    selects.ward.setOptions(wards.map(w => w.name));
    if (wards.length) selects.ward.enable(); else selects.ward.disable();
    if (!silent) scheduleSync();
  };

  const languageSelect = createMultiselect($('[data-multi="languages"]'), DATA.languages, function (vals) {
    state.languages = vals;
    renderLanguages();
    scheduleSync();
  });

  initDatepicker($("#birthdate"));

  /* ---------------- avatar ---------------- */
  const avatarInput = $("#avatarInput");
  const previewAvatar = $("#previewAvatar");
  const avatarEmpty = $("#avatarEmpty");
  const avatarPreviewWrap = $("#avatarPreviewWrap");
  const avatarPreview = $("#avatarPreview");
  previewAvatar.addEventListener("load", scheduleSync);

  function openFileDialog() { avatarInput.click(); }
  $("#addAvatarBtn").addEventListener("click", openFileDialog);
  $("#changeAvatarBtn").addEventListener("click", openFileDialog);
  $("#editAvatarBtn").addEventListener("click", async () => {
    if (avatarBusy || !state.avatar) return;
    const generation = ++avatarGeneration, original = state.originalPortrait;
    avatarBusy = true;
    try {
      const data = await window.FinniePortraitEditor.open(window.FinniePortrait.valid(original) ? original.data : state.avatar, state.avatar);
      if (data && generation === avatarGeneration) setAvatar(data, original);
    } catch (err) { if (generation === avatarGeneration) toast(err.message); }
    finally { if (generation === avatarGeneration) avatarBusy = false; }
  });

  function setAvatar(data, original=null) {
    state.avatar = data || "";
    state.originalPortrait = state.avatar && window.FinniePortrait.valid(original) ? original : null;
    const addButton = $("#addAvatarBtn");
    if (state.avatar && addButton.getAttribute("aria-invalid") === "true") {
      const errorId = addButton.getAttribute("aria-describedby");
      if (errorId && errorId.startsWith("validation-")) document.getElementById(errorId)?.remove();
      addButton.removeAttribute("aria-invalid");
      addButton.removeAttribute("aria-describedby");
    }
    if (state.avatar) previewAvatar.src = state.avatar; else previewAvatar.removeAttribute("src");
    scheduleSync();
    if (state.avatar) avatarPreview.src = state.avatar; else avatarPreview.removeAttribute("src");
    avatarEmpty.classList.toggle("hidden", !!state.avatar);
    avatarPreviewWrap.classList.toggle("hidden", !state.avatar);
  }

  // Both the file picker and clipboard use the same validation and crop pipeline.
  async function processAvatar(file) {
    if (!file) return;
    if (!/^(image\/(jpeg|png|webp|gif|bmp))$/.test(file.type)) { toast("Chọn ảnh JPG, PNG, WEBP, GIF hoặc BMP."); return; }
    if (file.size > 5 * 1024 * 1024) { toast("Ảnh tối đa 5MB."); return; }
    const generation = ++avatarGeneration;
    avatarBusy = true;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await window.FinnieImageCV.readyImage(img);
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w * h > 40e6) throw new Error("Ảnh quá lớn hoặc không hợp lệ.");
      const ratio = 38.6 / 51.6;
      const sw = Math.min(w, h * ratio), sh = Math.min(h, w / ratio);
      const scale = Math.min(1, 900 / Math.max(sw, sh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sw * scale)); canvas.height = Math.max(1, Math.round(sh * scale));
      const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (w-sw)/2, (h-sh)/2, sw, sh, 0, 0, canvas.width, canvas.height);
      const original = await window.FinniePortrait.read(file);
      if (generation === avatarGeneration) { setAvatar(canvas.toDataURL("image/jpeg", 0.9), original); return true; }
    } catch (err) { if (generation === avatarGeneration) toast("Không xử lý được ảnh: " + err.message); }
    finally { URL.revokeObjectURL(url); if (generation === avatarGeneration) avatarBusy = false; }
    return false;
  }
  avatarInput.addEventListener("change", () => {
    const file = avatarInput.files && avatarInput.files[0];
    avatarInput.value = "";
    if (file) void processAvatar(file);
  });

  const pasteAvatarBtn = $("#pasteAvatarBtn");
  const isImage = type => /^image\/(jpeg|png|webp|gif|bmp)$/.test(type || "");
  document.addEventListener("paste", event => {
    // Preserve ordinary text pasting, and only accept images in the visible personal tab.
    if ($("#step-0").hidden || !pasteAvatarBtn.getClientRects().length) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const item = Array.from(clipboard.items || []).find(i => i.kind === "file" && isImage(i.type));
    const file = (item && item.getAsFile()) || Array.from(clipboard.files || []).find(f => isImage(f.type));
    if (!file) return;
    event.preventDefault();
    void processAvatar(file).then(ok => { if (ok) toast("Đã dán ảnh chân dung."); });
  });
  pasteAvatarBtn.addEventListener("click", async () => {
    pasteAvatarBtn.focus();
    // Clipboard.read requires a secure context and may request browser permission.
    // Ctrl+V uses the paste event instead, including when the read API is unavailable.
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      if (touchLayout()) { openFileDialog(); return; }
      toast("Copy ảnh rồi nhấn Ctrl + V (Mac: ⌘ + V)."); return;
    }
    try {
      const entries = await navigator.clipboard.read();
      for (const entry of entries) {
        const type = entry.types.find(isImage);
        if (type) {
          const blob = await entry.getType(type);
          if (await processAvatar(blob)) toast("Đã dán ảnh chân dung.");
          return;
        }
      }
      toast("Clipboard chưa có ảnh. Hãy copy ảnh rồi thử lại.");
    } catch (err) { toast(touchLayout()?"Không đọc được clipboard. Bấm Thêm ảnh để chọn từ điện thoại.":"Copy ảnh rồi nhấn Ctrl + V (Mac: ⌘ + V)."); }
  });
  $("#removeAvatarBtn").addEventListener("click", () => {
    avatarGeneration++; avatarBusy = false; avatarInput.value = ""; setAvatar("");
  });

  /* ---------------- experience ---------------- */
  const experienceList = $("#experienceList");
  const MIN_EXPERIENCES = 2, MAX_EXPERIENCES = 30;

  function addExperience() {
    if (state.experiences.length >= MAX_EXPERIENCES) return;
    state.experiences.push({
      id: expSeq++,
      fromMonth: "", fromYear: "",
      toMonth: "", toYear: "",
      companyName: "", positionAgo: "", desPositionAgo: ""
    });
    renderExperiences();
    scheduleSync();
  }

  function renderExperiences() {
    experienceList.innerHTML = "";
    state.experiences.forEach((item, index) => {
      const box = document.createElement("div");
      box.className = "stack exp-item";
      box.dataset.id = item.id;
      box.innerHTML =
        '<h3 class="exp-heading">Kinh nghiệm ' + (index + 1) + '</h3>' +
        '<div class="exp-dates">' +
          '<label class="label full">Từ tháng / năm: <span class="edu-required" aria-hidden="true">*</span></label>' +
          '<div class="select-host" data-slot="fromMonth" data-required="true" data-placeholder="Chọn tháng"></div>' +
          '<div class="select-host" data-slot="fromYear" data-required="true" data-placeholder="Chọn năm"></div>' +
          '<label class="label full">Đến tháng / năm: <span class="edu-required" aria-hidden="true">*</span></label>' +
          '<div class="select-host" data-slot="toMonth" data-required="true" data-placeholder="Chọn tháng"></div>' +
          '<div class="select-host" data-slot="toYear" data-required="true" data-placeholder="Chọn năm"></div>' +
        "</div>" +
        '<div><label class="label">Tên công ty: <span class="edu-required" aria-hidden="true">*</span></label>' +
          '<input type="text" class="cv-input" data-field="companyName" required placeholder="Tên công ty"><p class="err"></p></div>' +
        '<div><label class="label">Vị trí công việc: <span class="edu-required" aria-hidden="true">*</span></label>' +
          '<input type="text" class="cv-input" data-field="positionAgo" required placeholder="Bạn từng làm chức vụ gì?"><p class="err"></p></div>' +
        '<div><label class="label">Mô tả công việc: <span class="edu-required" aria-hidden="true">*</span></label>' +
          '<textarea class="cv-input" data-field="desPositionAgo" required maxlength="4000" placeholder="Mô tả công việc (tối thiểu 100 ký tự); Enter để thêm dòng -"></textarea><small class="description-count"></small><p class="err"></p></div>' +
        '<div><button type="button" class="btn-trash">' +
          '<svg class="ico"><use href="#i-trash"></use></svg> Xoá công ty</button></div>';

      const endMonth = box.querySelector('[data-slot="toMonth"]');
      const endYear = box.querySelector('[data-slot="toYear"]');
      if (index >= 1) endYear.dataset.placeholder = "Chọn năm / Hiện tại";
      if (index === 0 && item.toYear === PRESENT) item.toYear = "";
      function syncEnd() {
        const ongoing = index >= 1 && item.toYear === PRESENT;
        if (ongoing) { item.toMonth = ""; endMonth._api.disable(); }
        else endMonth._api.enable();
        endMonth.hidden = ongoing;
        endYear.style.gridColumn = ongoing ? "1 / -1" : "";
      }
      box.querySelectorAll("[data-slot]").forEach(slot => {
        const key = slot.dataset.slot;
        const options = key.includes("Month") ? DATA.months : key === "toYear" && index >= 1 ? [PRESENT, ...YEAR_OPTIONS] : YEAR_OPTIONS;
        createSelect(slot, options, {
          onChange: function (v) {
            item[key] = v;
            if (key === "toYear") syncEnd();
            scheduleSync();
          }
        });
        slot._api.setValue(item[key], true);
      });
      syncEnd();

      box.querySelectorAll("[data-field]").forEach(inp => {
        const field = inp.dataset.field;
        inp.value = item[field] || "";
        if (["companyName","positionAgo"].includes(field)) window.FinnieTextFormat.bindUppercase(inp,()=>{item[field]=inp.value;scheduleSync();});
        if (field === "desPositionAgo") {
          window.FinnieTextFormat.bindDescription(inp,inp.parentElement.querySelector(".description-count"),()=>{item[field]=inp.value;scheduleSync();});
          const insertBulletLine = () => {
            const start = inp.selectionStart, end = inp.selectionEnd;
            const nextLine = inp.value.slice(end).split("\n", 1)[0];
            // Avoid doubling a marker when splitting immediately before one.
            inp.setRangeText(/^\s*[-•–—]\s/.test(nextLine) ? "\n" : "\n- ", start, end, "end");
            inp.dispatchEvent(new Event("input", {bubbles:true}));
          };
          inp.addEventListener("keydown", e => {
            if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
            e.preventDefault();
            insertBulletLine();
          });
          // Virtual keyboards may dispatch beforeinput instead of keydown.
          inp.addEventListener("beforeinput", e => {
            if (e.isComposing || !e.cancelable || !["insertLineBreak", "insertParagraph"].includes(e.inputType)) return;
            e.preventDefault();
            insertBulletLine();
          });
        }
        inp.addEventListener("input", () => {
          item[field] = inp.value;
          scheduleSync();
        });
      });

      const remove = box.querySelector(".btn-trash");
      if (index < MIN_EXPERIENCES) remove.parentElement.remove();
      else remove.addEventListener("click", () => {
        if (state.experiences.length <= MIN_EXPERIENCES || state.experiences.findIndex(x => x.id === item.id) < MIN_EXPERIENCES) return;
        state.experiences = state.experiences.filter(x => x.id !== item.id);
        renderExperiences();
        scheduleSync();
      });

      experienceList.appendChild(box);
    });
    $("#addExpBtn").disabled = state.experiences.length >= MAX_EXPERIENCES;
  }

  $("#addExpBtn").addEventListener("click", addExperience);
  addExperience();
  addExperience();

  /* ---------------- preview sync ---------------- */
  function getFormValues() {
    const val = id => { const el = $("#" + id); return el ? el.value.trim() : ""; };
    const genderEl = $('input[name="gender"]:checked');
    const parts = [selects.ward.value, selects.district.value, selects.city.value].filter(Boolean);
    return {
      fullname: uppercaseVN(val("fullname")),
      position: selects.position.value,
      birthdate: val("birthdate"),
      gender: genderEl ? genderEl.value : "",
      country: selects.country.value,
      folk: selects.folk.value,
      phone: val("phone"),
      email: val("email"),
      address: parts.join(", "),
      city: selects.city.value, district: selects.district.value, ward: selects.ward.value,
      additionalSkills: val("additionalSkills").slice(0,700),
      degree: selects.degree.value,
      fromYear: advancedEducation() ? selects.fromYear.value : "",
      toYear: advancedEducation() ? selects.toYear.value : "",
      school: selects.degree.value ? uppercaseVN(val("school")) : "",
      major: advancedEducation() ? uppercaseVN(val("major")) : "",
      classification: advancedEducation() ? selects.classification.value : "",
      introducer: "FINNIE"
    };
  }

  function renderLanguages() { scheduleSync(); }
  function getImageModel() {
    return { values: getFormValues(),
      experiences: state.experiences.map(e=>({...e})),
      languages: [...state.languages] };
  }
  let themePending=!!window.FinnieCVTheme?.fixed&&window.FinnieCVTheme.fixed!=='default';
  let lastPreviewError = "";
  let measuredHeight = 1280;
  // Colour reflects presence of content, not validity. Update independently of Canvas.
  const liveInputs = 'input.cv-input:not([readonly]), textarea.cv-input, select.cv-input, .position-trigger input';
  function refreshInputColour(el) {
    const filled = !el.disabled && el.value.trim().length > 0;
    el.classList.toggle("has-content", filled);
    const position = el.closest(".position-trigger");
    if (position) position.classList.toggle("has-content", filled);
  }
  function refreshInputColours() { $$(liveInputs, $("#cvForm")).forEach(refreshInputColour); }
  function sync() {
    refreshInputColours();
    if(themePending)return;
    try {
      const renderer=window.FinnieImageCV, model=renderer.maskedModel(getImageModel());
      // Avoid repeatedly allocating and painting a full-resolution canvas behind the mobile form.
      if (previewHidden()) measuredHeight=renderer.measure(model).height;
      else { renderer.render($("#capture-cv"), model, previewAvatar); measuredHeight=$("#capture-cv").height; }
      lastPreviewError = "";
      window.dispatchEvent(new Event("cv-preview-rendered"));
      updateExportHint();
    } catch (err) {
      const paper=$("#capture-cv"); paper.width=1024; paper.height=160; const ctx=paper.getContext("2d"); if(ctx){ctx.fillStyle="#fff";ctx.fillRect(0,0,1024,160);ctx.fillStyle="#92400e";ctx.font="24px Arial";ctx.fillText("CV quá dài hoặc không thể hiển thị. Hãy rút gọn nội dung.",30,80);}
      $("#exportHint").textContent="Không thể xuất nội dung hiện tại.";
      if (lastPreviewError !== err.message) { lastPreviewError = err.message; toast(err.message); }
      console.error(err);
    }
  }
  window.FinnieImageCV.fontsReady.then(()=>{themePending=false;scheduleSync();}).catch(err=>{themePending=false;console.warn(err);scheduleSync();});
  window.addEventListener("cv-view-changed", scheduleSync);
  window.matchMedia("(max-width: 1023px)").addListener?.(scheduleSync);

  function scheduleSync() {
    if (!pendingSync) pendingSync = requestAnimationFrame(() => { pendingSync = 0; sync(); });
  }
  function flushSync() { if (pendingSync) cancelAnimationFrame(pendingSync); pendingSync = 0; sync(); }
  $("#fullname").addEventListener("input", e => { if (!e.isComposing) uppercaseInput(e.target); });
  $("#fullname").addEventListener("compositionend", e => { uppercaseInput(e.target); scheduleSync(); });
  ["school","major"].forEach(id => window.FinnieTextFormat.bindUppercase($("#"+id),scheduleSync));
  window.FinnieTextFormat.bind($("#additionalSkills"),"skills",scheduleSync);
  $("#cvForm").addEventListener("input", (e) => {
    if (e.target.matches(liveInputs)) refreshInputColour(e.target);
    if (e.target.matches('input[type="text"], textarea') && !e.target.closest(".select-search")) scheduleSync();
  });
  $("#cvForm").addEventListener("change", (e) => {
    if (e.target.matches(liveInputs)) refreshInputColour(e.target);
    if (e.target.matches('input[type="radio"]')) scheduleSync();
  });
  $("#cvForm").addEventListener("submit", e => { e.preventDefault(); doExportImage(); });

  /* ---------------- validation ---------------- */
  function validate() {
    clearValidation();
    const errors = [];
    function fail(el, message) {
      if (!el) return;
      const target = el.closest(".field, .exp-dates") || el.parentElement;
      const hint = document.createElement("p"); hint.className = "validation-error";
      hint.id = "validation-" + errors.length; hint.textContent = message;
      hint.setAttribute("role", "alert"); target.appendChild(hint);
      const focus = el.matches("input,textarea,button,select") ? el : el.querySelector("button") || el;
      focus.setAttribute("aria-invalid", "true"); focus.setAttribute("aria-describedby", hint.id); errors.push({el:focus,message});
    }
    const v = getFormValues();
    const field = key => $('[data-select="' + key + '"]');
    if (!state.avatar) fail($("#addAvatarBtn"), "Thêm hoặc dán ảnh chân dung.");
    else if (!state.originalPortrait) fail($("#addAvatarBtn"), "Ảnh từ bản nháp cũ đã bị cắt. Vui lòng chọn lại ảnh gốc.");
    if (!v.fullname) fail($("#fullname"), "Nhập họ và tên.");
    if (!v.position) fail($("#position"), "Nhập hoặc chọn vị trí ứng tuyển.");
    if (!v.birthdate) fail($("#birthdate"), "Nhập ngày sinh.");
    else {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.birthdate);
      const date = m ? new Date(+m[3], +m[2]-1, +m[1]) : null;
      if (!date || +m[3] < 1900 || date.getFullYear() !== +m[3] || date.getMonth() !== +m[2]-1 || date.getDate() !== +m[1] || date > new Date()) fail($("#birthdate"), "Ngày sinh không hợp lệ hoặc nằm trong tương lai.");
    }
    if (!v.gender) fail($('input[name="gender"]'), "Chọn giới tính.");
    if (!v.country) fail(field("country"), "Chọn quốc tịch.");
    if (!v.folk) fail(field("folk"), "Chọn dân tộc.");
    const phone = v.phone.replace(/[ .()-]/g, "");
    if (!v.phone) fail($("#phone"), "Nhập số điện thoại.");
    else if (!/^\+?\d{7,15}$/.test(phone)) fail($("#phone"), "Nhập số điện thoại hợp lệ (7–15 chữ số, có thể có mã quốc gia).");
    if (!v.email) fail($("#email"), "Nhập email hoặc @username Telegram.");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) && !/^@[A-Za-z0-9_]{1,32}$/.test(v.email)) fail($("#email"), "Nhập email hợp lệ hoặc @username Telegram (chữ, số, dấu gạch dưới; tối đa 32 ký tự).");
    if (!selects.city.value) fail(field("city"), "Chọn tỉnh/thành phố.");
    if (!v.degree) fail(degreeInput, "Chọn trình độ học vấn.");
    else if (!v.school) fail($("#school"), $("#school").placeholder + ".");
    if (advancedEducation()) {
      if (!v.fromYear) fail(field("fromYear"), "Chọn năm bắt đầu học.");
      if (!v.toYear) fail(field("toYear"), "Chọn năm kết thúc học (dự kiến nếu chưa tốt nghiệp).");
      if (!v.major) fail($("#major"), "Nhập chuyên ngành.");
      if (!v.classification) fail(field("classification"), "Chọn xếp loại tốt nghiệp.");
      if (v.fromYear && v.toYear && +v.toYear < +v.fromYear) fail(field("toYear"), "Năm kết thúc không được trước năm bắt đầu.");
    }
    if (state.experiences.length < MIN_EXPERIENCES) fail($("#addExpBtn"), "Cần điền đầy đủ ít nhất 2 kinh nghiệm làm việc.");
    state.experiences.forEach((e, index) => {
      const box = $('.exp-item[data-id="' + e.id + '"]');
      if (!box) return;
      const start = +e.fromYear * 12 + (DATA.months.indexOf(e.fromMonth) + 1 || 1);
      const ongoing = index >= 1 && e.toYear === PRESENT;
      const today = new Date(Date.now() + 7 * 3600000);
      const end = ongoing ? today.getUTCFullYear() * 12 + today.getUTCMonth() + 1 : +e.toYear * 12 + (DATA.months.indexOf(e.toMonth) + 1 || 12);
      const slot = key => $('[data-slot="' + key + '"]', box);
      const input = key => $('[data-field="' + key + '"]', box);
      if (!e.fromMonth) fail(slot("fromMonth"), "Chọn tháng bắt đầu làm việc.");
      if (!e.fromYear) fail(slot("fromYear"), "Chọn năm bắt đầu làm việc.");
      if (!ongoing && !e.toMonth) fail(slot("toMonth"), "Chọn tháng kết thúc làm việc.");
      if (!e.toYear) fail(slot("toYear"), "Chọn năm kết thúc làm việc.");
      if (!e.companyName.trim()) fail(input("companyName"), "Nhập tên công ty.");
      if (!e.positionAgo.trim()) fail(input("positionAgo"), "Nhập vị trí công việc.");
      if (window.FinnieTextFormat.descriptionLength(e.desPositionAgo)<100) fail(input("desPositionAgo"), "Mô tả công việc cần ít nhất 100 ký tự (còn thiếu "+(100-window.FinnieTextFormat.descriptionLength(e.desPositionAgo))+" ký tự).");
      if (e.fromMonth && e.fromYear && (ongoing || (e.toMonth && e.toYear)) && start > end) fail($('[data-slot="toYear"]', box), "Thời gian kết thúc không được trước thời gian bắt đầu.");
    });
    if (errors.length) { toast(errors[0].message); if (typeof window.revealCVField === "function") window.revealCVField(errors[0].el); errors[0].el.focus(); errors[0].el.scrollIntoView({block:"center"}); return false; }
    return true;
  }

  /* Device-local draft, explicit reset, export preflight. */
  const draftFields = ["fullname","birthdate","phone","email","school","major","additionalSkills"];
  function snapshot() {
    return {version:4, fields:Object.fromEntries(draftFields.map(k => [k,k === "fullname" ? uppercaseVN($("#"+k).value) : $("#"+k).value])),
      selects:Object.fromEntries(Object.keys(selects).map(k => [k,selects[k].value])),
      gender:getFormValues().gender,
      experiences:state.experiences, languages:state.languages, avatar:state.avatar, originalPortrait:state.originalPortrait};
  }
  function updateDraftStatus() {
    const status=window.FinnieDraft.status();
    $("#restoreDraftBtn").disabled=draftBusy||(!status.exists&&!status.legacy);
    $("#clearDraftBtn").disabled=draftBusy||(!status.exists&&!status.legacy&&!status.protectedOld&&status.available);
    $("#saveDraftBtn").disabled=draftBusy;
    $("#newCvBtn").disabled=draftBusy||exporting;
    $("#draftStatus").textContent=!status.available?"Không đọc được kho lưu trữ. Có thể thử xóa bản nháp.":status.exists?"Đã lưu bản nháp · Hết hạn: "+new Date(status.expires).toLocaleString("vi-VN"):status.legacy?"Có bản nháp cũ. Bạn có thể khôi phục.":status.protectedOld?"Bản nháp cũ được mã hóa bằng mật khẩu. Cần dùng phiên bản cũ để mở, hoặc lưu bản nháp mới.":"Chưa có bản nháp còn hạn.";
  }
  function clearValidation(){ $$(".validation-error",$("#cvForm")).forEach(el=>el.remove()); $$('#cvForm [aria-invalid="true"]').forEach(el=>{el.removeAttribute("aria-invalid");if((el.getAttribute("aria-describedby")||"").startsWith("validation-"))el.removeAttribute("aria-describedby");}); }
  function applySnapshot(raw) {
    if(!raw||![1,4].includes(raw.version)||!raw.fields||!raw.selects)throw new Error("Bản nháp không hợp lệ.");
    const clean=v=>typeof v==="string"?v:"";
    draftFields.forEach(k=>$("#"+k).value=k === "fullname" ? uppercaseVN(clean(raw.fields[k])) : clean(raw.fields[k]));
    // Preserve useful skills from older drafts, without restoring an editable HR name.
    const legacySkills = [["Word",raw.selects.word],["Excel",raw.selects.excel]].filter(([,v])=>clean(v).trim()).map(([k,v])=>k+": "+clean(v));
    $("#additionalSkills").value = (Object.prototype.hasOwnProperty.call(raw.fields,"additionalSkills") ? clean(raw.fields.additionalSkills) : legacySkills.join("\n")).slice(0,700);
    $("#introducer").value = "FINNIE";
    // V1/V4 stored education as a free-text input. V4.4 stores it as a selection.
    const oldDegree = clean(raw.selects.degree || raw.fields.degree).trim();
    const degree = DATA.degrees.find(d => normalizeSearch(d) === normalizeSearch(oldDegree)) || "";
    selects.degree.setValue(degree);
    $("#school").value = degree ? uppercaseVN(clean(raw.fields.school)) : "";
    $("#major").value = advancedEducation() ? uppercaseVN(clean(raw.fields.major)) : "";
    ["position","country","folk","city","district","ward"].forEach(k=>selects[k].setValue(clean(raw.selects[k])));
    if (advancedEducation()) ["fromYear","toYear","classification"].forEach(k=>selects[k].setValue(clean(raw.selects[k])));

    $$('input[name="gender"]').forEach(el=>el.checked=el.value===raw.gender);
    expSeq=0;state.experiences=(Array.isArray(raw.experiences)?raw.experiences:[]).map(e=>{const item={id:expSeq++};["fromMonth","fromYear","toMonth","toYear","companyName","positionAgo","desPositionAgo"].forEach(k=>item[k]=clean(e&&e[k]));return item;});
    languageSelect.value=Array.isArray(raw.languages)?raw.languages:[];
    avatarGeneration++;avatarBusy=false;avatarInput.value="";
    setAvatar(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(clean(raw.avatar))?raw.avatar:"", raw.originalPortrait);
    clearValidation();closeAllSelects();closeAllDatepickers();
    while(state.experiences.length < MIN_EXPERIENCES) addExperience();
    renderExperiences();flushSync();
    return !oldDegree || !!degree;
  }
  async function withDraft(task){if(draftBusy||exporting)return;draftBusy=true;updateDraftStatus();$("#submitBtn").disabled=true;try{await task();}catch(err){toast(err.message||"Không xử lý được bản nháp.");}finally{draftBusy=false;$("#submitBtn").disabled=false;updateDraftStatus();}}
  $("#saveDraftBtn").addEventListener("click",()=>withDraft(async()=>{
    if(avatarBusy){toast("Ảnh đang xử lý.");return;}
    await window.FinnieDraft.save(snapshot());toast("Đã lưu bản nháp trong 24 giờ.");
  }));
  $("#restoreDraftBtn").addEventListener("click",()=>withDraft(async()=>{
    if(!await window.FinnieDialog.confirm({"title":"Khôi phục bản nháp","message":"Khôi phục bản nháp sẽ thay thế nội dung đang nhập. Tiếp tục?","acceptText":"Khôi phục","tone":"warning"}))return;
    const status=window.FinnieDraft.status();let raw;
    if(status.exists)raw=await window.FinnieDraft.restore();
    else if(status.legacy)raw=window.FinnieDraft.restoreLegacy();
    else throw new Error("Không còn bản nháp.");
    const compatible = applySnapshot(raw);toast(compatible ? "Đã khôi phục bản nháp." : "Đã khôi phục; trình độ học vấn cũ không khớp danh sách. Hãy chọn và nhập lại học vấn.");
  }));
  $("#clearDraftBtn").addEventListener("click",()=>withDraft(async()=>{if(!await window.FinnieDialog.confirm({"title":"Xóa bản nháp","message":"Xóa toàn bộ bản nháp trên trình duyệt? Nội dung đang nhập không đổi.","acceptText":"Xóa bản nháp","tone":"danger"}))return;window.FinnieDraft.clear();toast("Đã xóa bản nháp.");}));
  $("#newCvBtn").addEventListener("click",async()=>{
    if(draftBusy||exporting||!await window.FinnieDialog.confirm({"title":"Tạo CV mới","message":"Tạo CV mới sẽ xóa toàn bộ nội dung và ảnh đang nhập. Bản nháp đã lưu vẫn được giữ. Tiếp tục?","acceptText":"Tạo CV mới","tone":"warning"}))return;
    if(draftBusy||exporting)return;
    applySnapshot({version:4,fields:{},selects:{},experiences:[],languages:[]});
    $("#imageFormat").value="png";$("#imageScale").value="2";$("#tab-0").click();updateExportHint();toast("Đã tạo CV mới.");
  });
  window.addEventListener("focus",updateDraftStatus);document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateDraftStatus();});updateDraftStatus();
  function updateExportHint(){
    const hint=$("#exportHint"),h=measuredHeight,scale=Number($("#imageScale").value),renderer=window.FinnieImageCV;
    if(lastPreviewError){hint.classList.add("warning");hint.textContent="Không thể hiển thị CV hiện tại. Hãy rút gọn nội dung.";return;}
    const ok=renderer.fits(h,scale);const fallback=[4,2,1].find(n=>n<scale&&renderer.fits(h,n));
    hint.classList.toggle("warning",!ok);hint.textContent=ok?`${1024*scale} × ${h*scale} px · Ước tính bộ nhớ pixel ${Math.round(1024*h*scale*scale*4/1048576)} MiB`:fallback?`CV dài · Khuyến nghị ${1024*fallback} px để xuất ổn định.`:"CV quá dài, hãy rút gọn nội dung.";
  }
  $("#imageScale").addEventListener("change",updateExportHint);
  let localTelegram=false;
  function checkAccess(){return window.FinnieAPI.request('/api/cv/access').then(s=>{ if(s.editableModel!==true)throw new Error('Máy chủ chưa cập nhật chức năng chỉnh sửa CV. Hãy tải lại trang sau khi deploy.'); $("#logoutBtn").hidden=s.role==='guest';localTelegram=s.shareUpload===true;return true; }).catch(e=>{toast(e.message);return false;});}
  let accessReady=checkAccess();
  async function doExportImage() {
    if(exporting||draftBusy)return;
    if(avatarBusy){toast("Ảnh đang xử lý, vui lòng thử lại.");return;}
    if(!validate())return;
    exporting=true;
    const form=$("#cvForm"),button=$("#submitBtn"),controls=[button,$("#imageFormat"),$("#imageScale"),$("#newCvBtn")];
    form.inert=true;controls.forEach(b=>b.disabled=true);button.setAttribute("aria-busy","true");
    try {
      if(!await accessReady){accessReady=checkAccess();if(!await accessReady)throw new Error("Không kiểm tra được kết nối. Vui lòng thử lại khi có mạng.");}
      const renderer=window.FinnieImageCV;
      try { await renderer.readyImage(previewAvatar); } catch (_) { throw new Error("Ảnh chân dung không hợp lệ. Vui lòng đổi ảnh."); }
      if (!previewAvatar.naturalWidth || !previewAvatar.naturalHeight) throw new Error("Ảnh chân dung không hợp lệ. Vui lòng đổi ảnh.");
      await renderer.fontsReady;flushSync();const model=getImageModel(), publicModel=renderer.maskedModel(model), adminModel=renderer.maskedModel(model,"admin");
      const type=$("#imageFormat").value;let scale=Number($("#imageScale").value);const height=Math.max(renderer.measure(publicModel).height,renderer.measure(adminModel).height);
      if(!renderer.fits(height,scale)){
        const fallback=[4,2,1].find(n=>n<scale&&renderer.fits(height,n));
        if(!fallback)throw new Error("CV quá dài. Hãy rút gọn nội dung.");
        if(!await window.FinnieDialog.confirm({title:"Điều chỉnh độ phân giải",message:`CV quá dài ở ${1024*scale} px. Chuyển sang ${1024*fallback} px để xuất ảnh?`,acceptText:"Đổi độ phân giải",tone:"warning"}))return;
        scale=fallback;$("#imageScale").value=String(scale);updateExportHint();
      }
      let publicBlob;
      try { publicBlob=await renderer.createBlob(publicModel,previewAvatar,type,scale); }
      catch(err){
        const fallback=[2,1].find(n=>n<scale&&renderer.fits(height,n));
        if(!touchLayout()||!fallback)throw err;
        if(!await window.FinnieDialog.confirm({title:"Điện thoại không đủ bộ nhớ xuất ảnh",message:`Thử lại với chiều rộng ${1024*fallback} px? Nội dung CV vẫn giữ nguyên.`,acceptText:"Thử lại",tone:"warning"}))return;
        scale=fallback;$("#imageScale").value=String(scale);updateExportHint();
        publicBlob=await renderer.createBlob(publicModel,previewAvatar,type,scale);
      }
      const adminBlob=await renderer.createBlob(adminModel,previewAvatar,"jpg",1,.86);
      const v=model.values, formData=new FormData();
      formData.append('metadata',JSON.stringify({fullname:v.fullname,position:v.position,birthdate:v.birthdate,gender:v.gender,country:v.country,email:v.email,phone:v.phone,introducer:v.introducer}));
      formData.append('model',JSON.stringify({...model,avatar:state.avatar,originalPortrait:state.originalPortrait}));
      formData.append('image',adminBlob,'CV.jpg');
      if(localTelegram)formData.append('share',await renderer.createBlob(publicModel,previewAvatar,'jpg',1,.88),'CV-share.jpg');
      const saved=await window.FinnieAPI.request('/api/records',{method:'POST',body:formData});
      if(saved.editable!==true)throw new Error("Máy chủ chưa xác nhận lưu dữ liệu chỉnh sửa. Hãy báo HR kiểm tra phiên bản triển khai; không xuất lại liên tục.");
      const url=URL.createObjectURL(publicBlob),dialog=$("#exportResult"),link=$("#publicDownload"),img=$("#publicImage");
      if(link.dataset.url)URL.revokeObjectURL(link.dataset.url);
      link.dataset.url=url;link.href=url;link.download=renderer.filename(publicModel,type);img.src=url;
      $("#savedRecord").textContent="Đã lưu hồ sơ HR · "+saved.id;dialog.showModal();
      
      toast("Đã lưu hồ sơ và tạo ảnh CV đã che thông tin.");
    } catch(err){console.error(err);toast("Không thể xuất ảnh: "+err.message);}
    finally{exporting=false;form.inert=false;controls.forEach(b=>b.disabled=false);button.removeAttribute("aria-busy");updateDraftStatus();}
  }
  $("#submitBtn").addEventListener("click",doExportImage);
  $("#exportResult").addEventListener("close",()=>{const a=$("#publicDownload");if(a.dataset.url)URL.revokeObjectURL(a.dataset.url);delete a.dataset.url;a.removeAttribute("href");$("#publicImage").removeAttribute("src");});

  $("#logoutBtn").addEventListener("click",async()=>{if(exporting||draftBusy||!await window.FinnieDialog.confirm({"title":"Đăng xuất","message":"Đăng xuất? Nội dung chưa lưu sẽ bị mất.","acceptText":"Đăng xuất","tone":"warning","icon":"logout"}))return;try{await window.FinnieAPI.request('/api/logout',{method:'POST'});location.assign('/cv');}catch(e){toast(e.message);}});

  /* Keep a fixed logical canvas width, without changing its actual resolution. */
  (function initPaperFit() {
    const wrap=$("#paperWrap"), paper=$("#capture-cv");
    const scroll=wrap.parentElement;
    const originalGutter=scroll.style.scrollbarGutter, originalAnchor=scroll.style.overflowAnchor, originalOverflow=scroll.style.overflowY;
    let noelStable=false;
    function fit() {
      const stable=window.FinnieCVTheme?.active==='christmas'&&window.innerWidth>=1024;
      if(stable!==noelStable){
        noelStable=stable;
        scroll.style.scrollbarGutter=stable?'stable':originalGutter;
        scroll.style.overflowAnchor=stable?'none':originalAnchor;
        scroll.style.overflowY=stable?'scroll':originalOverflow;
      }
      const avail=wrap.clientWidth;if(!avail)return;
      let w=Math.min(avail,1024);
      if(window.innerWidth>=1024 && $("#previewFitBtn").getAttribute("aria-pressed")==="true") {
        const h=scroll.clientHeight-16;
        if(h>0)w=Math.min(w,h*paper.width/Math.max(1,paper.height));
      }
      const next=Math.max(1,Math.floor(w))+"px";
      if(paper.style.width!==next)paper.style.width=next;
    }
    window.addEventListener("resize",fit);window.addEventListener("cv-preview-rendered",fit);
    if(typeof ResizeObserver!=="undefined"){const observer=new ResizeObserver(fit);observer.observe(wrap);}
    fit();
  })();

  /* ---------------- splitter drag ---------------- */
  (function initSplitter() {
    const splitter = $("#splitter");
    const left = $("#panelLeft");
    const right = $("#panelRight");
    const gutter = $("#gutter");
    if (!splitter || !gutter) return;

    let dragging = false;

    function onDown(e) {
      if (window.innerWidth < 1024) return;
      dragging = true;
      document.body.style.userSelect = "none";
      e.preventDefault();
    }
    function onMove(e) {
      if (!dragging) return;
      const rect = splitter.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const available = rect.width - gutter.offsetWidth;
      const min = Math.min(440, available / 2);
      let x = clientX - rect.left;
      x = Math.max(min, Math.min(available - min, x));
      const fraction = x / available;
      left.style.width = `calc(${fraction * 100}% - ${fraction * gutter.offsetWidth}px)`;
      right.style.width = `calc(${(1-fraction) * 100}% - ${(1-fraction) * gutter.offsetWidth}px)`;
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      document.body.style.userSelect = "";
    }

    gutter.addEventListener("mousedown", onDown);
    gutter.addEventListener("touchstart", onDown, { passive: false });
    document.addEventListener("mousemove", onMove);
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
  })();

  renderLanguages();
  flushSync();
})();
