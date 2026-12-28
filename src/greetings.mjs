import {validStyle} from '../public/js/bubble-styles.js';
const defaults={
  phrases:['Xin chào!', 'Chào bạn!', 'Finnie chào bạn!', 'Rất vui gặp bạn!'],
  random:true, selected:0, version:0
};

export async function greetings(req,db,{error,json,bounded}){
  if(req.method==='GET'){
    const exists=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_greetings'").first();
    const row=exists && await db.prepare('SELECT settings,version FROM site_greetings WHERE id=1').first();
    return json(row ? {...JSON.parse(row.settings),version:row.version} : defaults);
  }
  if(req.method!=='PUT')throw error(405,'Thao tác không hợp lệ.');
  const payload=await bounded(req,64*1024);
  const body=await payload.json().catch(()=>null);
  const {version,random,selected,phrases}=body||{};
  if(!Number.isSafeInteger(version)||version<0)throw error(400,'Phiên bản không hợp lệ.');
  if(!Array.isArray(phrases)||!phrases.length||phrases.length>50)
    throw error(400,'Hãy nhập từ 1 đến 50 lời chào.');
  if(typeof random!=='boolean'||!Number.isInteger(selected)||selected<0||selected>=phrases.length)
    throw error(400,'Hãy chọn lại lời chào.');
  const lines=phrases.map(value=>{
    if(typeof value!=='string'||/[\u0000-\u001f\u007f\u2028\u2029]/u.test(value))
      throw error(400,'Mỗi lời chào cần nằm trên một dòng.');
    const line=value.trim().normalize('NFC');
    if(!line || [...line].length>60)throw error(400,'Mỗi lời chào cần có từ 1 đến 60 ký tự.');
    return line;
  });
  if(new Set(lines).size!==lines.length)throw error(400,'Hãy bỏ các lời chào trùng nhau.');
  const {style}=body;
  if(style!==undefined && !validStyle(style))throw error(400,'Mẫu bong bóng, hiệu ứng hoặc mã màu không hợp lệ.');
  const settings=JSON.stringify({phrases:lines,random,selected,style});
  const change=version===0
    ? db.prepare('INSERT OR IGNORE INTO site_greetings(id,settings,version) VALUES(1,?,1)').bind(settings)
    : db.prepare('UPDATE site_greetings SET settings=?,version=version+1 WHERE id=1 AND version=?').bind(settings,version);
  const [,result]=await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS site_greetings(id INTEGER PRIMARY KEY CHECK(id=1), settings TEXT NOT NULL, version INTEGER NOT NULL)'),
    change
  ]);
  if(!result.meta.changes)throw error(409,'Lời chào đã được sửa ở phiên khác. Hãy sao chép nội dung và mở lại.');
  return json({version:version+1});
}
