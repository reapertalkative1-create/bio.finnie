// Only public recruitment contacts. Bot credentials and login sessions are unrelated.
const defaults = {hr:'https://t.me/finnhr', channel:'https://t.me/vieclamonl_finn', version:0};

function normalize(value, channel) {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || input.length > 256) return null;
  const match = /^(?:(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/)?@?([a-z][a-z0-9_]{2,31})\/?$/i.exec(input);
  if (match && !/^(joinchat|share|proxy|socks|login|addstickers|addemoji|confirmphone|setlanguage|addlist)$/i.test(match[1]))
    return 'https://t.me/' + match[1];
  const invite = /^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(\+|joinchat\/|m\/)([a-zA-Z0-9_-]{4,128})\/?$/.exec(input);
  if (!invite) return null;
  if (invite[1] === 'm/') return channel ? null : 'https://t.me/m/' + invite[2];
  if (!channel && !(invite[1]==='+' && /^[0-9]{7,15}$/.test(invite[2]))) return null;
  return 'https://t.me/' + invite[1] + invite[2];
}

export async function readTelegramLinks(db) {
  const exists = await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_telegram_links'").first();
  const row = exists && await db.prepare('SELECT hr,channel,version FROM site_telegram_links WHERE id=1').first();
  if (!row) return defaults;
  if (!row.hr || !row.channel || normalize(row.hr,false)!==row.hr || normalize(row.channel,true)!==row.channel)
    throw new Error('Invalid Telegram contacts');
  return row;
}

export async function telegramLinks(req,db,{bounded,error,json}) {
  if (req.method==='GET') return json(await readTelegramLinks(db));
  if (req.method!=='PUT') throw error(405,'Thao tác không hợp lệ.');
  const body = await (await bounded(req,4096)).json().catch(()=>null);
  const hr = normalize(body?.hr,false), channel = normalize(body?.channel,true);
  if (!hr) throw error(400,'Telegram HR chưa hợp lệ. Nhập @username hoặc link t.me của HR.');
  if (!channel) throw error(400,'Kênh tuyển dụng chưa hợp lệ. Nhập @username hoặc link mời t.me của kênh.');
  const version = body.version;
  if (!Number.isSafeInteger(version) || version<0) throw error(400,'Phiên bản không hợp lệ.');
  const change = version===0
    ? db.prepare('INSERT OR IGNORE INTO site_telegram_links(id,hr,channel,version) VALUES(1,?,?,1)').bind(hr,channel)
    : db.prepare('UPDATE site_telegram_links SET hr=?,channel=?,version=version+1 WHERE id=1 AND version=?').bind(hr,channel,version);
  const [,result] = await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS site_telegram_links(id INTEGER PRIMARY KEY CHECK(id=1),hr TEXT NOT NULL,channel TEXT NOT NULL,version INTEGER NOT NULL)'),
    change
  ]);
  if (!result.meta.changes) throw error(409,'Liên kết vừa thay đổi ở phiên khác. Đóng và mở lại để xem bản mới.');
  return json({hr,channel,version:version+1});
}

// Expand only explicit template markers. Both URLs are restricted to t.me and safe path characters.
export function renderTelegramLinks(html,links) {
  if (!links) return html;
  return html.replace(/href="\/go\/telegram\/(hr|channel)"/g,(_,key)=>
    'href="'+links[key]+'" data-telegram="'+key+'"')
    .replace(/(<span data-telegram-text="(hr|channel)(-url)?">)[^<]*/g,(_,tag,key,full)=>{
      const url = links[key];
      const handle = /^https:\/\/t\.me\/([a-z0-9_]+)$/i.exec(url);
      return tag + (handle && !full ? '@'+handle[1] : url);
    });
}
