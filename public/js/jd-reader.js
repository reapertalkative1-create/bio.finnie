// Render the same editable, text-only JD in the admin preview and public dialog.
(() => {
  'use strict';
  function node(tag, text, cls) {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function render(source, target) {
    const lines = source.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const root = node('div', '', 'jd-reader');
    const sections = [];
    let section = root, list = null, table = null;
    for (const line of lines) {
      const heading = line.match(/^##\s+(.+)/);
      if (heading) {
        section = node('section');
        const title = node('h3', heading[1]);
        title.tabIndex = -1;
        section.append(title);
        root.append(section);
        sections.push(title);
      } else if (/^\|.*\|$/.test(line)) {
        const cells = line.slice(1,-1).split('|');
        if (!table) {
          const wrap = node('div','','jd-table');
          wrap.tabIndex = 0;
          wrap.setAttribute('role','region');
          wrap.setAttribute('aria-label',sections.at(-1)?.textContent || 'Bảng thông tin');
          table = node('table');
          wrap.append(table);
          section.append(wrap);
        }
        const header = !table.rows.length, row = table.insertRow();
        for (const text of cells) {
          const cell = node(header?'th':'td', text.trim() || '—');
          if (header) cell.scope = 'col';
          row.append(cell);
        }
        list = null;
        continue;
      } else if (/^[-•+]\s+/.test(line)) {
        if (!list) {list = node('ul');section.append(list);}
        list.append(node('li',line.slice(1).trim()));
        table = null;
        continue;
      } else if (line.startsWith('### ')) {
        section.append(node('h4',line.slice(4)));
      } else {
        section.append(node('p',line));
      }
      list = table = null;
    }
    if (sections.length > 1) {
      const nav = node('select','','jd-jump');
      nav.setAttribute('aria-label','Chuyển đến mục trong JD');
      nav.append(new Option('Mục lục · '+sections.length+' phần',''));
      sections.forEach((title,i)=>nav.append(new Option(title.textContent,String(i))));
      nav.onchange = () => {
        const title = sections[nav.value];
        if (!title) return;
        title.focus({preventScroll:true});
        title.scrollIntoView({block:'start'});
        nav.value = '';
      };
      root.prepend(nav);
    }
    target.replaceChildren(root);
  }
  window.FinnieJD = { render };
})();
