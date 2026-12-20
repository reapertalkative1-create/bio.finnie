/* Shared language picker for the public and admin CV editors. */
(function () {
  "use strict";
  function create(host, options, onChange, config) {
    host.classList.add("multiselect-host");
    const placeholder = host.dataset.placeholder || "Chọn";
    let selected = [];
    host.replaceChildren();
    const trigger = document.createElement("div");
    trigger.className = "multiselect-trigger";
    const content = document.createElement("div");
    content.className = "chips";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "multi-toggle";
    toggle.id = config.toggleId;
    toggle.setAttribute("aria-label", "Chọn ngoại ngữ");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", config.panelId);
    toggle.innerHTML = config.chevron;
    trigger.append(content, toggle);
    host.appendChild(trigger);
    const panel = document.createElement("div");
    panel.className = "select-panel";
    panel.id = config.panelId;
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "Danh sách ngoại ngữ");
    host.appendChild(panel);

    function setOpen(open) {
      if (open) config.onOpen?.(host);
      host.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
    }
    host._closeSelect = () => setOpen(false);
    function changed() {
      renderTrigger();
      renderPanel();
      if (onChange) onChange(selected.slice());
    }
    function renderTrigger() {
      host.classList.toggle("has-value", selected.length > 0);
      content.replaceChildren();
      if (!selected.length) {
        const label = document.createElement("span");
        label.className = "placeholder";
        label.textContent = placeholder;
        content.appendChild(label);
        return;
      }
      selected.forEach(v => {
        const chip = document.createElement("span");
        chip.className = "chip";
        const label = document.createElement("span");
        label.textContent = v;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute("aria-label", "Xoá " + v);
        remove.textContent = "×";
        remove.addEventListener("click", e => {
          e.stopPropagation();
          selected = selected.filter(x => x !== v);
          changed();
          toggle.focus();
        });
        chip.append(label, remove);
        content.appendChild(chip);
      });
    }
    function renderPanel() {
      panel.replaceChildren();
      options.forEach(opt => {
        const el = document.createElement("button");
        el.type = "button";
        const checked = selected.includes(opt);
        el.className = "multi-option" + (checked ? " checked" : "");
        el.setAttribute("aria-pressed", String(checked));
        const box = document.createElement("span");
        box.className = "multi-box";
        box.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.textContent = opt;
        el.append(box, label);
        el.addEventListener("click", () => {
          const index = options.indexOf(opt);
          selected = checked ? selected.filter(x => x !== opt) : [...selected, opt];
          changed();
          panel.children[index].focus({preventScroll:true});
        });
        panel.appendChild(el);
      });
    }
    trigger.addEventListener("click", () => {
      if (!config.guardDisabled || !toggle.disabled) setOpen(!host.classList.contains("open"));
    });
    host.addEventListener("keydown", e => {
      if (e.key === "Escape" && host.classList.contains("open")) {
        e.preventDefault();
        if (config.stopEscapePropagation) e.stopPropagation();
        setOpen(false); toggle.focus();
      }
      if (e.key === "ArrowDown" && e.target === toggle) {
        e.preventDefault(); setOpen(true); panel.firstElementChild?.focus();
      }
    });
    renderTrigger();
    renderPanel();
    return {
      host,
      close() { setOpen(false); },
      get value() { return selected.slice(); },
      set value(v) {
        selected = [...new Set((Array.isArray(v) ? v : []).filter(x => options.includes(x)))];
        changed();
      }
    };
  }
  window.FinnieMultiselect = { create };
})();
