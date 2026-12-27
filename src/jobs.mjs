// Existing examples stay marked as examples until a real position is published.
const samples=[
{title:"SALE ONLINE",category:"Kinh doanh",description:"Tư vấn khách hàng và hỗ trợ hoạt động bán hàng trực tuyến.",tags:["Giao tiếp","Tư vấn"],tasks:["Tiếp nhận và tư vấn nhu cầu khách hàng.","Theo dõi, hỗ trợ và ghi nhận thông tin công việc."]},
{title:"ADS BRAND",category:"Marketing",description:"Lập kế hoạch và triển khai hoạt động quảng cáo thương hiệu.",tags:["Quảng cáo","Sáng tạo"],tasks:["Hỗ trợ xây dựng nội dung và chiến dịch quảng cáo.","Theo dõi hiệu quả và đề xuất tối ưu."]},
{title:"CSKH",category:"Vận hành",description:"Đồng hành, hỗ trợ và giải đáp thông tin cho khách hàng.",tags:["Hỗ trợ","Giao tiếp"],tasks:["Tiếp nhận và giải đáp các câu hỏi của khách hàng.","Chuyển các yêu cầu cần xử lý tới bộ phận liên quan."]},
{title:"IT SEO / DEV",category:"Công nghệ",description:"Phát triển, vận hành và tối ưu hệ thống website.",tags:["Website","Công nghệ"],tasks:["Hỗ trợ phát triển và bảo trì website.","Phân tích, tối ưu trải nghiệm và hiệu năng."]},
{title:"MEDIA / PR",category:"Sáng tạo",description:"Lên ý tưởng và xây dựng nội dung truyền thông.",tags:["Nội dung","Truyền thông"],tasks:["Đề xuất ý tưởng nội dung theo định hướng thương hiệu.","Phối hợp xây dựng và quản lý sản phẩm truyền thông."]},
{title:"HR",category:"Vận hành",description:"Kết nối ứng viên và hỗ trợ quy trình tuyển dụng.",tags:["Tuyển dụng","Nhân sự"],tasks:["Hỗ trợ tiếp nhận và trao đổi với ứng viên.","Theo dõi quy trình tuyển dụng và cập nhật hồ sơ."]}
];
const initial = samples.map((j,i)=>({
  id:'sample-'+i, title:j.title, category:j.category, description:j.description,
  tasks:j.tasks.join('\n'), tags:j.tags.join(', '), location:'', salary:'', mode:'',
  status:'sample', version:1, updated:0, media:null
}));
const schema = `CREATE TABLE IF NOT EXISTS job_posts (
  id TEXT PRIMARY KEY, content TEXT NOT NULL, status TEXT NOT NULL,
  version INTEGER NOT NULL, updated INTEGER NOT NULL,
  asset TEXT, mime TEXT, bytes INTEGER NOT NULL DEFAULT 0
)`;
const MiB = 1024 * 1024;
const maxSize = 16 * MiB;
const namespace = 'job-media/';
const formats = new Set(['image/jpeg','image/png','image/webp','video/mp4','video/webm']);

async function ready(db, admin) {
  if (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='job_posts'").first()) return true;
  if (!admin) return false;
  // D1 batch is atomic. The marker prevents a racing initial request from restoring deleted examples.
  await db.batch([db.prepare(schema), ...initial.map(({id,status,version,updated,media,...content})=>
    db.prepare("INSERT OR IGNORE INTO job_posts(id,content,status,version,updated) SELECT ?,?,'sample',1,0 WHERE NOT EXISTS(SELECT 1 FROM job_posts WHERE id='_init')")
      .bind(id,JSON.stringify(content))),
    db.prepare("INSERT OR IGNORE INTO job_posts(id,content,status,version,updated) VALUES('_init','{}','setup',1,0)")]);
  return true;
}

function view(row,admin) {
  const {id,status,updated,version,asset,mime,bytes}=row;
  const prefix=admin?'/api/admin/jobs/':'/api/jobs/';
  const {review,...content}=JSON.parse(row.content);
  if(admin)content.review=review||'';
  return {id,...content,status,updated,version,
    media:asset?{url:prefix+id+'/media?v='+version,type:mime,bytes}:null};
}
function validate(form,error,current) {
  const content={};
  const prior=current?JSON.parse(current.content):{};
  // Older clients omit division when editing a post. Keep its saved classification.
  content.division=form.get('division')??prior.division??'';
  if(!['','Tiền đài','Hậu đài'].includes(content.division) || (form.get('status')==='published' && form.has('division') && !content.division))
    throw error(400,'Chọn Tiền đài hoặc Hậu đài.');
  for (const [name,max] of Object.entries({title:120,category:120,location:150,salary:100,mode:60,tags:250,description:6000,tasks:5000,jd:30000,review:2000})) {
    const raw=form.get(name)??(['jd','review'].includes(name)?prior[name]||'':'');
    const value=typeof raw==='string'?raw.replace(/\r\n?/g,'\n'):raw;
    if(typeof value!=='string'||value.length>max)throw error(400,'Nội dung tuyển dụng không hợp lệ hoặc quá dài.');
    content[name]=value.trim();
  }
  if(!content.title||!content.category||(!content.description&&!content.jd))throw error(400,'Nhập vị trí, bộ phận và mô tả công việc hoặc JD chi tiết.');
  return JSON.stringify(content);
}
async function checkFile(file,error) {
  if(!file || !formats.has(file.type)||!file.size||!file.slice)throw error(415,'Chọn ảnh JPG, PNG, WebP hoặc video MP4, WebM.');
  if(file.size>(file.type.startsWith('video/')?maxSize:6*MiB))throw error(413,'Ảnh tối đa 6 MB, video tối đa 16 MB.');
  const a=new Uint8Array(await file.slice(0,40).arrayBuffer());
  const starts=(...b)=>b.every((v,i)=>a[i]===v);
  const tag=(i,n)=>String.fromCharCode(...a.slice(i,i+n));
  const ok={
    'image/jpeg':starts(255,216,255),
    'image/png':starts(137,80,78,71,13,10,26,10)&&tag(12,4)==='IHDR',
    'image/webp':tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'&&tag(12,3)==='VP8',
    'video/mp4':tag(4,4)==='ftyp'&&/^(isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash)/.test(tag(8,4)),
    'video/webm':starts(26,69,223,163)&&tag(0,40).includes('webm')
  };
  if(a.length<20||!ok[file.type])throw error(415,'Nội dung tệp không khớp định dạng được hỗ trợ.');
}
async function media(req,bucket,row,{headers,error}) {
  if(!row.asset||!/^job-media\/[a-f0-9-]{36}$/.test(row.asset)||!formats.has(row.mime))throw error(404,'Không có tệp.');
  const size=row.bytes;
  const out={...headers,'Content-Type':row.mime,'Accept-Ranges':'bytes','Content-Length':String(size)};
  let range;
  const requested=req.headers.get('Range');
  if(requested&&req.method==='GET'){
    const m=/^bytes=(\d*)-(\d*)$/.exec(requested);
    const start=m&&m[1]?Number(m[1]):Math.max(0,size-Number(m?.[2]));
    const end=m&&m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
    if(!m||!Number.isSafeInteger(start)||start>end||start>=size)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
    range={offset:start,length:end-start+1};
    out['Content-Range']='bytes '+start+'-'+end+'/'+size;
    out['Content-Length']=String(range.length);
  }
  if(req.method==='HEAD')return new Response(null,{headers:out});
  const obj=await bucket.get(row.asset,range?{range}:undefined);
  if(!obj)throw error(404,'Tệp đã được gỡ.');
  return new Response(obj.body,{headers:out,status:range?206:200});
}
async function discard(bucket,key) {
  if(!key||!/^job-media\/[a-f0-9-]{36}$/.test(key))return;
  try{await bucket.delete(key)}catch{console.warn('Job media cleanup pending',key)}
}

export async function jobRoute(req,e,helpers) {
  const {auth,error,json,bounded}=helpers, db=e.DB, bucket=e.CV_BUCKET;
  const url=new URL(req.url), method=req.method;
  const route=/^\/api\/(admin\/)?jobs(?:\/(sample-[0-5]|[a-f0-9-]{36})(\/media)?)?$/.exec(url.pathname);
  if(!route)throw error(404,'Không tìm thấy tin.');
  const [,admin,id,filePath]=route;
  if(admin)await auth();
  const read=method==='GET'||method==='HEAD';
  if(!read&&(!admin||filePath||!(id?['PUT','DELETE']:['POST']).includes(method)))throw error(405,'Thao tác không hợp lệ.');
  if(!await ready(db,admin)){
    if(!id)return json({items:initial});
    throw error(404,'Không tìm thấy tin.');
  }
  if(read&&!id){
    const sql=admin?"status!='setup'":"status IN ('published','sample')";
    const {results}=await db.prepare('SELECT * FROM job_posts WHERE '+sql+' ORDER BY updated DESC,id').all();
    return json({items:results.map(r=>view(r,admin))});
  }
  const current=id?await db.prepare('SELECT * FROM job_posts WHERE id=?').bind(id).first():null;
  if(id&&(!current||(!admin&&current.status!=='published')))throw error(404,'Tin không còn hiển thị.');
  if(read) {
    if(filePath){
      if(url.searchParams.get('v')!==String(current.version))throw error(404,'Phiên bản tin đã thay đổi.');
      return media(req,bucket,current,helpers);
    }
    return json(view(current,admin));
  }
  const conflict=()=>error(409,'Tin đã thay đổi. Hãy làm mới danh sách và thử lại.');
  if(current&&req.headers.get('If-Match')!==String(current.version))throw conflict();
  if(method==='DELETE'){
    const result=await db.prepare('DELETE FROM job_posts WHERE id=? AND version=?').bind(id,current.version).run();
    if(!result.meta.changes)throw conflict();
    await discard(bucket,current.asset);
    return json({ok:true});
  }
  if(!/^multipart\/form-data;/i.test(req.headers.get('Content-Type')||''))throw error(415,'Cần dữ liệu biểu mẫu.');
  const payload=await bounded(req,maxSize+256*1024);
  let form;
  try{form=await payload.formData()}catch{throw error(400,'Biểu mẫu không hợp lệ.')}
  const content=validate(form,error,current),status=form.get('status');
  if(!['draft','published'].includes(status))throw error(400,'Chọn lưu nháp hoặc đăng tin.');
  const file=form.get('media');
  const retain=current&&form.get('remove')!=='1';
  let asset=retain?current.asset:null,mime=retain?current.mime:null,bytes=retain?current.bytes:0;
  if(file){
    await checkFile(file,error);
    asset=namespace+crypto.randomUUID();mime=file.type;bytes=file.size;
    await bucket.put(asset,file,{httpMetadata:{contentType:mime}});
  }
  const job=id||crypto.randomUUID(),now=Date.now();
  const write=id?db.prepare('UPDATE job_posts SET content=?,status=?,updated=?,asset=?,mime=?,bytes=?,version=version+1 WHERE id=? AND version=?')
    .bind(content,status,now,asset,mime,bytes,job,current.version):
    db.prepare('INSERT INTO job_posts(content,status,updated,asset,mime,bytes,id,version) VALUES(?,?,?,?,?,?,?,1)')
    .bind(content,status,now,asset,mime,bytes,job);
  // After first publication, retired examples stay private even when every real vacancy is closed.
  let result;
  try{
    [result]=await db.batch(status==='published'?[write,db.prepare("UPDATE job_posts SET status='draft',version=version+1 WHERE status='sample' AND EXISTS(SELECT 1 FROM job_posts WHERE id=? AND status='published')").bind(job)]:[write]);
  }catch(ex){
    if(file){
      const linked=await db.prepare('SELECT id FROM job_posts WHERE asset=?').bind(asset).first();
      if(!linked)await discard(bucket,asset);
    }
    throw ex;
  }
  if(!result.meta.changes){if(file)await discard(bucket,asset);throw conflict()}
  if(current&&current.asset!==asset)await discard(bucket,current.asset);
  return json({ok:true,id:job},id?200:201);
}
