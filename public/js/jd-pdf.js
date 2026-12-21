// Convert the PDF text layer to the existing JD editor's plain text syntax.

const marker = /^(?:[•+-]|\d+[.)])$/;
export function pageRows(items, viewport, page) {
  const fragments = [];
  for(const item of items) {
    const text = item.str?.replace(/\uf0b7/g,'•').trim().normalize('NFC');
    if(!text) continue;
    const [x,y] = viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    fragments.push({x,y,end:x+item.width,h:item.height || 12,text});
  }
  // Fragments may arrive in drawing order, including several fonts per line.
  const rows = [];
  for(const part of fragments.sort((a,b)=>a.y-b.y)) {
    let row = rows.at(-1);
    if(!row || part.y-row.y > row.h*0.3) {
      row = {page,y:part.y,h:part.h,parts:[],cells:[]};
      rows.push(row);
    }
    row.parts.push(part);
  }
  for(const row of rows) {
    for(const part of row.parts.sort((a,b)=>a.x-b.x)) {
      const cell = row.cells.at(-1);
      const gap = cell && part.x-cell.end;
      if(!cell || (gap > row.h*0.8 && !marker.test(cell.text))) {
        row.cells.push({...part});
      } else {
        cell.text += (gap > row.h*0.1 || marker.test(cell.text) ? ' ' : '') + part.text;
        cell.end = part.end;
      }
    }
    row.text = row.cells.map(c=>c.text).join(' ');
  }
  return rows;
}

const center = cell => (cell.x+cell.end)/2;
function tableLine(cells, columns) {
  const result = columns.map(()=> '');
  let last = -1;
  for(const [i,cell] of cells.entries()) {
    // Keep blank columns, e.g. a penalty in the last cell with no bonus.
    let column = last+1;
    const limit = columns.length - (cells.length-i);
    while(column < limit && center(cell) > (columns[column]+columns[column+1])/2) column++;
    result[column] = cell.text.replace(/\|/g,'｜');
    last = column;
  }
  return '| '+result.join(' | ')+' |';
}

export function format(rows) {
  const margin = rows.reduce((left,row)=>Math.min(left,row.cells[0].x),Infinity);
  const lines = [];
  let columns;
  for(const [i,row] of rows.entries()) {
    const {text,cells,page,y,h} = row, prev = rows[i-1], next = rows[i+1];
    if(cells.length > 1 && (columns || next?.cells.length > 1)) {
      if(!columns || cells.length>columns.length) columns = cells.map(center);
      lines.push(tableLine(cells,columns));
      continue;
    }
    columns = null;
    const upper = text===text.toUpperCase();
    const numbered = /^\d+\.\s+\D/.test(text) && cells[0].x<margin+h && !/[.!?]$/.test(text);
    const label = /[:：]$/.test(text) && !/^[•+-]/.test(text);
    if(/^[IVXL]+\.\s+/i.test(text) || (upper && text.length<110 && (h>=14 ||
        (i===0 && !/^[•+\d-]/.test(text) && text.length<65 && !/[.!?]$/.test(text))))) {
      lines.push('## '+text);
    } else if(text.length<90 && (numbered || label)) {
      lines.push('### '+text);
    } else if(prev?.page===page && y-prev.y<1.55*h && !/^(?:[•+-]|\d+[.)])\s/.test(text)
        && !/^(?:##|\|)/.test(lines.at(-1)) && !/[.!?:]$/.test(prev.text)) {
      lines[lines.length-1]+=' '+text;
    } else {
      lines.push(text);
    }
  }
  return lines.join('\n').trim();
}

export async function read(file) {
  if(!file.size || file.size>10*1024*1024) throw Error('Chọn tệp PDF tối đa 10 MB, không để trống.');
  const {getDocument,GlobalWorkerOptions} = await import('./pdfjs/pdf.js');
  GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.js',import.meta.url).href;
  const task = getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false,
    disableFontFace:true, useWasm:false, useWorkerFetch:false, stopAtErrors:true});
  try {
    const doc = await task.promise;
    if(doc.numPages>50) throw Error('PDF dài hơn 50 trang. Hãy chia nhỏ trước khi nhập.');
    const rows = [];
    let size = 0;
    for(let n=1;n<=doc.numPages;n++) {
      const page = await doc.getPage(n);
      const {items} = await page.getTextContent();
      size += items.reduce((sum,item)=>sum+(item.str?.length||0),0);
      if(size>60000) throw Error('Nội dung PDF quá dài. Hãy chia nhỏ trước khi nhập.');
      const current = pageRows(items,page.getViewport({scale:1}),n);
      page.cleanup();
      if(!current.length) throw Error('Trang '+n+' không có chữ để trích xuất. Hãy nhận dạng chữ (OCR) hoặc bỏ trang trắng rồi nhập lại.');
      rows.push(...current);
    }
    const text = format(rows);
    if(text.length>30000) throw Error('JD vượt quá 30.000 ký tự. Hãy chia nhỏ nội dung trước khi nhập.');
    // Headings in artwork are often absent from the text layer.
    const title = file.name.replace(/\.pdf$/i,'').replace(/_/g,' ').trim();
    return {text,title,pages:doc.numPages};
  } catch(err) {
    if(err.name==='PasswordException') throw Error('PDF có mật khẩu. Hãy chọn bản không khóa.');
    if(err.name!=='Error') throw Error('Không đọc được PDF. Hãy kiểm tra tệp hoặc dán nội dung JD.');
    throw err;
  } finally {
    await task.destroy();
  }
}
