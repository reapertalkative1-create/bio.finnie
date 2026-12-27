// Public entry point stays /cv, even for old bookmarks and already open tabs.
export const defaultCVLink = 'https://hr.ontop-system.site/r/VdVzVFxlNm';

function destination(input, origin) {
  const value = typeof input === 'string' ? input.trim() : '';
  if (value.length > 2048 || !/^https:\/\/[^/]/i.test(value) || /[\s\\\x00-\x1f\x7f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.origin === origin || url.href.length > 2048) return null;
    return url.href;
  } catch { return null; }
}

export async function currentCVLink(db, origin) {
  // The table is created on the first admin save, never on a public read.
  const exists = await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cv_link'").first();
  const row = exists && await db.prepare('SELECT url FROM cv_link WHERE id=1').first();
  return destination(row?.url, origin) || defaultCVLink;
}

export async function editCVLink(req, db, {bounded, error, json}) {
  const {origin} = new URL(req.url);
  if (req.method === 'GET') return json({url:await currentCVLink(db,origin)});
  if (req.method !== 'PUT') throw error(405,'Thao tác không hợp lệ.');
  const body = await bounded(req,8192);
  const data = await body.json().catch(()=>null);
  const url = destination(data?.url,origin);
  if (!url) throw error(400,'Nhập liên kết HTTPS đến trang tạo CV bên ngoài, không kèm tên đăng nhập hoặc mật khẩu.');
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS cv_link (id INTEGER PRIMARY KEY CHECK(id=1), url TEXT NOT NULL)'),
    db.prepare('INSERT INTO cv_link(id,url) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url').bind(url)
  ]);
  return json({url});
}
