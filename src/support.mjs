import {readTelegramLinks,renderTelegramLinks} from './telegram-links.mjs';

const topics = ['ung-vien','nhan-vien','huong-dan','contact'];
const links = {home:'/',cv:'/cv',hr:'/go/telegram/hr',channel:'/go/telegram/channel'};
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const plain = html => html.replace(/<[^>]*>/g,'').replaceAll('&amp;','&');
const cards = /<details name="support" id="([^"]+)">[\s\S]*?<\/details>/g;
const action = /(<a class="button [^>]+>)([^<]+)(?=<svg)/g;

// The checked-in homepage is also the initial content and the no-DB fallback.
// Only parse that trusted template. Saved text never becomes arbitrary markup.
function toText(html) {
  return html.replace(/<span data-telegram-text="([^"]+)">[^<]*<\/span>/g,'{{$1}}')
    .replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g,(_,href,label)=>{
      const key=Object.keys(links).find(k=>links[k]===href);
      if (!key) throw Error('Unknown support link');
      return '['+label+']('+key+')';
    })
    .replace(/<\/?strong>/g,'**').replace(/<li>/g,'- ').replace(/<blockquote>/g,'> ')
    .replace(/<\/?(?:p|li|ul|blockquote)>/g,'').replaceAll('&amp;','&').trim();
}

export function defaultSupport(html) {
  const note=html.match(/<div class="reef-note">\s*<strong>(.*?)<\/strong>\s*<p>(.*?)<\/p>/);
  const heading=html.match(/<div class="guide">\s*<div class="eyebrow">(.*?)<\/div>\s*<h2 id="support-title">(.*?)<\/h2>/);
  const data={brand:plain(heading[1]),heading:plain(heading[2]),noteTitle:plain(note[1]),note:plain(note[2]),topics:{}};
  for (const [card,key] of html.matchAll(cards)) {
    const label=card.match(/<\/svg>(.*?)<\/summary>/)[1];
    const title=card.match(/<h3 [^>]*>(.*?)<\/h3>/)[1];
    const body=card.split('</ul></nav>')[1].split('<div class="contact-actions">')[0];
    const headings=[...body.matchAll(/<h([45]) id="([^"]+)" tabindex="-1">(.*?)<\/h\1>/g)];
    data.topics[key]={
      label:plain(label),title:plain(title),intro:toText(body.slice(0,headings[0].index)),
      sections:headings.map(([tag,level,id,title],i)=>({
        level:Number(level),id,title:plain(title),
        text:toText(body.slice(headings[i].index+tag.length,headings[i+1]?.index))
      })),
      buttons:[...card.matchAll(action)].map(([,tag,name])=>plain(name))
    };
  }
  return data;
}

function validate(data,error) {
  const invalid=message=>{throw error(400,message)};
  function field(value,limit,optional=false) {
    if (typeof value!=='string' || (!optional && !value.trim()) || value.length>limit || value.includes('\0'))
      invalid('Kiểm tra các trường còn trống hoặc quá dài trong Chính sách & hỗ trợ.');
    return value.trim();
  }
  const clean={brand:field(data?.brand,48),heading:field(data.heading,100),
    noteTitle:field(data.noteTitle,80),note:field(data.note,360),topics:{}};
  for (const key of topics) {
    const item=data.topics?.[key];
    if (!Array.isArray(item?.sections) || !item.sections.length || item.sections.length>60 || item.sections[0]?.level!==4)
      invalid('Mỗi bài cần từ 1 đến 60 đề mục và bắt đầu bằng mục chính.');
    if (!Array.isArray(item.buttons) || item.buttons.length!==(key==='nhan-vien'?1:2))
      invalid('Thiếu nút liên hệ trong bài viết.');
    const ids=new Set([key+'-title',key+'-index']);
    const sections=item.sections.map(section=>{
      const {id,level}=section || {};
      if (![4,5].includes(level) || typeof id!=='string' || !id.startsWith(key+'-') ||
          !/^[a-z0-9-]{5,90}$/.test(id) || ids.has(id)) invalid('Đề mục không hợp lệ hoặc trùng mã.');
      ids.add(id);
      return {level,id,title:field(section.title,220),text:field(section.text,12000,true)};
    });
    const intro=field(item.intro,6000,true);
    if (!intro && !sections.some(s=>s.text)) invalid('Vui lòng nhập nội dung bài viết.');
    clean.topics[key]={label:field(item.label,90),title:field(item.title,220),intro,sections,
      buttons:item.buttons.map(text=>field(text,42))};
  }
  return clean;
}

// The only link destinations are the site's existing routes. Substitutions
// use a callback so even literal dollar signs in edited copy remain text.
function inline(text) {
  return escape(text)
    .replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>')
    .replace(/\[([^\[\]\n]+)\]\((cv|home|channel|hr)\)/g,(_,label,key)=>{
      const external=key==='hr'||key==='channel';
      return '<a href="'+links[key]+'"'+(external?' target="_blank" rel="noopener noreferrer"':'')+'>'+label+'</a>';
    })
    .replace(/\{\{(hr|hr-url|channel)\}\}/g,(_,key)=>
      '<span data-telegram-text="'+key+'">'+(key==='channel'?'Kênh Telegram':'Telegram HR')+'</span>');
}

function paragraphs(text) {
  const result=[];
  let list=false;
  for (const raw of text.split('\n')) {
    const line=raw.trim();
    if (!line) continue;
    const bullet=line.startsWith('- '), quote=line.startsWith('> ');
    if (list!==bullet) result.push(bullet?'<ul>':'</ul>');
    list=bullet;
    const tag=bullet?'li':quote?'blockquote':'p';
    result.push('<'+tag+'>'+inline(bullet||quote?line.slice(2):line)+'</'+tag+'>');
  }
  if (list) result.push('</ul>');
  return result.join('\n');
}

function renderCard(card,key,data) {
  const topic=data.topics[key];
  const toc=[],body=[];
  if (topic.intro) body.push(paragraphs(topic.intro));
  let count=0,index=0;
  for (const {level,id,title,text} of topic.sections) {
    if (level===4) count++;
    const tag='h'+level;
    toc.push('<li class="to-'+tag+'"><a href="#'+id+'">'+escape(title)+'</a></li>');
    body.push('<'+tag+' id="'+id+'" tabindex="-1">'+escape(title)+'</'+tag+'>');
    if (text) body.push(paragraphs(text));
  }
  const badge=escape(data.brand)+' · '+count+(key==='huong-dan'?' bước':' mục');
  return card.replace(/<\/svg>.*?<\/summary>/,()=>'</svg>'+escape(topic.label)+'</summary>')
    .replace(/<span class="reading-label">.*?<\/h3>/,()=>'<span class="reading-label">'+badge+'</span><h3 id="'+key+'-title">'+escape(topic.title)+'</h3>')
    .replace(/(<ul id="[^"]+-index">)[\s\S]*?(?=<div class="contact-actions">)/,
      (_,start)=>start+'\n'+toc.join('\n')+'\n</ul></nav>\n'+body.join('\n')+'\n')
    .replace(action,(_,tag)=>tag+escape(topic.buttons[index++]));
}

export function renderSupport(html,data) {
  if (!data) return html;
  const marker=data.heading.indexOf('&');
  const heading=marker<0?escape(data.heading):escape(data.heading.slice(0,marker))+'<span>'+escape(data.heading.slice(marker))+'</span>';
  return html.replace(/(<div class="reef-note">\s*<strong><svg.*?<\/svg>).*?<\/strong>\s*<p>.*?<\/p>/,
      (_,start)=>start+escape(data.noteTitle)+'</strong>\n      <p>'+escape(data.note)+'</p>')
    .replace(/(<div class="guide">\s*<div class="eyebrow">).*?<\/div>\s*<h2 id="support-title">.*?<\/h2>/,
      (_,start)=>start+escape(data.brand)+'</div>\n    <h2 id="support-title">'+heading+'</h2>')
    .replace(cards,(card,key)=>renderCard(card,key,data));
}

export async function readSupport(db) {
  const exists=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_support'").first();
  const row=exists && await db.prepare('SELECT content,version FROM site_support WHERE id=1').first();
  if (!row) return null;
  return {version:row.version,data:validate(JSON.parse(row.content),(_,message)=>new Error(message))};
}

export async function support(req,env,{error,json,bounded},preview) {
  async function home() {
    const res=await env.ASSETS.fetch(new Request(new URL('/home.html',req.url)));
    if (!res.ok) throw error(503,'Chưa tải được nội dung gốc.');
    return res.text();
  }
  if (!preview && req.method==='GET') {
    const saved=await readSupport(env.DB);
    return json(saved || {version:0,data:defaultSupport(await home())});
  }
  if (req.method!==(preview?'POST':'PUT')) throw error(405,'Thao tác không hợp lệ.');
  const payload=await (await bounded(req,256*1024)).json().catch(()=>null);
  const data=validate(payload?.data,error);
  if (preview) {
    const [template,contacts]=await Promise.all([home(),readTelegramLinks(env.DB)]);
    const section=renderSupport(template,data).match(/<section [^>]*id="chinh-sach"[\s\S]*?<\/section>/)[0];
    return json({html:renderTelegramLinks(section,contacts)});
  }
  const version=payload.version;
  if (!Number.isSafeInteger(version)||version<0) throw error(400,'Phiên bản không hợp lệ.');
  const content=JSON.stringify(data);
  const change=version===0
    ? env.DB.prepare('INSERT OR IGNORE INTO site_support(id,content,version) VALUES(1,?,1)').bind(content)
    : env.DB.prepare('UPDATE site_support SET content=?,version=version+1 WHERE id=1 AND version=?').bind(content,version);
  const [,result]=await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS site_support(id INTEGER PRIMARY KEY CHECK(id=1),content TEXT NOT NULL,version INTEGER NOT NULL)'),
    change
  ]);
  if (!result.meta.changes) throw error(409,'Nội dung đã được sửa ở phiên khác. Hãy sao chép phần đang sửa rồi mở lại.');
  return json({version:version+1,data});
}
