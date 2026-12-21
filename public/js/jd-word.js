// DOCX import stays in this browser. Only read the main Word XML, never follow relationships.
(() => {
  'use strict';
  const limit = 4 * 1024 * 1024;
  const invalid = () => new Error('Không đọc được JD. Hãy lưu lại dưới dạng .docx không có mật khẩu hoặc dán nội dung.');
  async function documentXML(file) {
    if (!/\.docx$/i.test(file.name) || file.size > 10*1024*1024) throw Error('Chọn tệp .docx tối đa 10 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const v = new DataView(bytes.buffer);
    const u16 = i=>v.getUint16(i,true), u32 = i=>v.getUint32(i,true);
    const decoder = new TextDecoder();
    let end = v.byteLength-22;
    const start = Math.max(0,end-65535);
    while(end >= start && u32(end)!==0x06054b50) end--;
    if(end < start) throw invalid();
    let at = u32(end+16);
    for(let n = u16(end+10); n>0; n--) {
      if(at+46>end || u32(at)!==0x02014b50) throw invalid();
      const name = decoder.decode(bytes.subarray(at+46,at+46+u16(at+28)));
      if(name === 'word/document.xml') {
        const offset = u32(at+42), method = u16(at+10), size = u32(at+24);
        if(u32(offset)!==0x04034b50 || (u16(at+8)&1) || ![0,8].includes(method)) throw invalid();
        const from = offset+30+u16(offset+26)+u16(offset+28), to = from+u32(at+20);
        if(to>at || !size || size>limit) throw invalid();
        const data = file.slice(from,to);
        if(method===0 && data.size===size) return data.text();
        if(typeof DecompressionStream==='undefined') throw Error('Hãy mở trên Chrome hoặc Edge mới để đọc Word, hoặc dán nội dung JD.');
        const reader = data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const out = new Uint8Array(size);
        let used = 0;
        for(;;) {
          const {value,done} = await reader.read();
          if(done) break;
          if(used+value.length>size) {await reader.cancel();throw invalid();}
          out.set(value,used);
          used+=value.length;
        }
        if(used!==size) throw invalid();
        return decoder.decode(out);
      }
      at+=46+u16(at+28)+u16(at+30)+u16(at+32);
    }
    throw invalid();
  }
  function paragraph(p) {
    return [...p.getElementsByTagNameNS('*','*')].map(part=>{
      if(part.localName==='t') return part.textContent;
      if(part.localName==='br'||part.localName==='cr') return '\n';
      return part.localName==='tab'?' ':'';
    }).join('').replace(/[ \u00a0]+/g,' ').trim();
  }
  function tableRows(table) {
    const last = [];
    const rows = [];
    for(const row of table.children) {
      if(row.localName!=='tr') continue;
      const cells = [];
      for(const cell of row.children) {
        if(cell.localName!=='tc') continue;
        const merge = cell.getElementsByTagNameNS('*','vMerge')[0];
        const text = paragraph(cell).replace(/\n/g,' ').replace(/\|/g,'｜');
        const value = text || (merge && merge.getAttribute('w:val')!=='restart' ? last[cells.length] : '');
        last[cells.length] = value;
        cells.push(value);
      }
      if(cells.length) rows.push('| '+cells.join(' | ')+' |');
    }
    return rows;
  }
  async function read(file) {
    let xml;
    try {xml=await documentXML(file);} catch(e) {
      if(e instanceof RangeError || e instanceof TypeError || e instanceof DOMException) throw invalid();
      throw e;
    }
    if(/<!DOCTYPE|<!ENTITY/i.test(xml)) throw invalid();
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    const body = doc.getElementsByTagNameNS('*','body')[0];
    if(!body || doc.querySelector('parsererror')) throw invalid();
    const lines = [];
    let title = '';
    for(const part of body.children) {
      if(part.localName==='tbl') {lines.push(...tableRows(part));continue;}
      if(part.localName!=='p') continue;
      const style = part.getElementsByTagNameNS('*','pStyle')[0]?.getAttribute('w:val') || '';
      const raw = paragraph(part).replace(/\uf0b7/g,'•').replace(/([^\s]) *• */g,'$1\n• ');
      for(let line of raw.split('\n').map(s=>s.trim()).filter(Boolean)) {
        if(!title && !lines.length) {
          title=line;
          lines.push(line);
          continue;
        }
        if(/^Heading[1-6]$/i.test(style) || /^(?:[IVXL]+|\d+)\.\s*[A-ZÀ-Ỹ]/u.test(line) && line===line.toUpperCase()) {
          line='## '+line.replace(/^(\d+)\.(\S)/,'$1. $2');
        } else if(/^Yêu cầu\s*:/i.test(line)) {
          lines.push('## Yêu cầu');
          line=line.slice(line.indexOf(':')+1).trim();
        } else if(line.length<100 && (/[:：]$/.test(line) || line.startsWith('*** '))) {
          line='### '+line.replace(/^[•*+]+\s*/,'');
        }
        if(line) lines.push(line);
      }
    }
    const text=lines.join('\n').trim();
    if(!text) throw Error('Không tìm thấy chữ hoặc bảng trong tệp Word.');
    if(text.length>30000) throw Error('JD vượt quá 30.000 ký tự. Hãy chia nhỏ nội dung trước khi nhập.');
    return {text,title};
  }
  window.FinnieWord = { read };
})();
