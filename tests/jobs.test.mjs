import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import worker from '../src/unified-worker.mjs';

const api = '/api/admin/jobs';
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8'));
  const headers = {};
  for(const [role,char] of [['admin','a'],['staff','b']]) {
    const token = char.repeat(64);
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),role,Date.now()+60000);
    headers[role] = {cookie:'finnie_session='+token};
  }
  function prepare(sql,args=[]) {
    return {
      bind(...values){return prepare(sql,values)},
      async first(){return db.prepare(sql).get(...args) || null},
      async all(){return {results:db.prepare(sql).all(...args)}},
      async run(){return {meta:db.prepare(sql).run(...args)}}
    };
  }
  const files = new Map([['existing-cv','untouched']]);
  const env = {
    DB:{prepare,async batch(statements){
      db.exec('BEGIN');
      try {
        const results = [];
        for(const s of statements) results.push(await s.run());
        db.exec('COMMIT');
        return results;
      } catch(error) {db.exec('ROLLBACK');throw error}
    }},
    CV_BUCKET:{
      async put(key,data){files.set(key,new Uint8Array(await new Response(data).arrayBuffer()))},
      async get(key,{range}={}){
        const data = files.get(key);
        return data ? {body:range ? data.slice(range.offset,range.offset+range.length) : data} : null;
      },
      async delete(key){files.delete(key)}
    },
    ASSETS:{fetch:async req=>{
      const path=new URL(req.url).pathname;
      return new Response(['/home.html','/typing/index.html'].includes(path)
        ? readFileSync(new URL('../public'+path,import.meta.url)) : path,
        {headers:{ETag:'static', 'Content-Type':'text/html; charset=utf-8'}});
    }}
  };
  function get(path,role='guest',extra={},method='GET',body) {
    return worker.fetch(new Request('https://test.invalid'+path,{method,headers:{...headers[role],...extra},body}),env,{});
  }
  async function list(admin=false) {
    const response = await get(admin?api:'/api/jobs',admin?'admin':'guest');
    assert.equal(response.status,200);
    return (await response.json()).items;
  }
  function save({id='',version=1,file,status='draft',remove=false,role='admin',title='Thiết kế',category='Sáng tạo',division,jd,review,description='Mô tả'}={}) {
    const form = new FormData();
    for(const [key,value] of Object.entries({title,category,description,status})) form.set(key,value);
    if(division!==undefined) form.set('division',division);
    if(jd!==undefined) form.set('jd',jd);
    if(review!==undefined) form.set('review',review);
    if(file) form.set('media',file);
    if(remove) form.set('remove','1');
    return get(api+(id?'/'+id:''),role,{'X-Finnie-Request':'1','If-Match':String(version)},id?'PUT':'POST',form);
  }
  const del=(id,version)=>get(api+'/'+id,'admin',{'X-Finnie-Request':'1','If-Match':String(version)},'DELETE');
  return {db,get,save,list,del,files};
}
test('Job divisions stay independent of department and survive edits from older clients',async t=>{
  const {save,list}=fixture(t);
  const draft=await save({division:''});
  assert.equal(draft.status,201);
  const {id}=await draft.json();
  const publish={id,status:'published'};
  for(const division of ['Sales','Tiền đài khác']) {
    assert.equal((await save({...publish,division})).status,400);
  }
  assert.equal((await save({...publish,division:'Tiền đài'})).status,200);
  assert.equal((await list())[0].division,'Tiền đài');
  assert.equal((await list(true)).find(j=>j.id===id).division,'Tiền đài');
  await save({...publish,version:2});
  assert.equal((await list())[0].division,'Tiền đài');
  await save({...publish,version:3,division:'Hậu đài'});
  const [job]=await list();
  assert.equal(job.division,'Hậu đài');
  assert.equal(job.category,'Sáng tạo');
  assert.equal((await save({...publish,version:4,division:''})).status,200);
  assert.equal((await list())[0].division,'');
  assert.equal((await list(true)).find(j=>j.id===id).division,'');
});

test('Publish without a division and classify later without changing the department',async t=>{
  const {save,list}=fixture(t);
  const res=await save({division:'',status:'published'});
  assert.equal(res.status,201);
  const {id}=await res.json();
  const [job]=await list();
  assert.equal(job.division,'');
  assert.equal(job.category,'Sáng tạo');
  assert.equal((await save({id,division:'Hậu đài',status:'published'})).status,200);
  assert.equal((await list())[0].division,'Hậu đài');
});

test('A full-length job title can be saved as its department without clipping',async t=>{
  const {save,list}=fixture(t);
  const title='Vị trí tuyển dụng '.repeat(8).slice(0,120);
  assert.equal((await save({title,category:title,division:'Tiền đài',status:'published'})).status,201);
  assert.equal((await list())[0].category,title.trim());
  assert.equal((await save({title,category:title+'!'})).status,400);
});

const image = () => new File([readFileSync(new URL('../public/assets/cv-search.webp',import.meta.url))],'cv.webp',{type:'image/webp'});
test('Job administration requires an admin session and same-site writes',async t=>{
  const {get,save,list,db} = fixture(t);
  assert.equal((await list()).length,6);
  for(const page of ['/admin','/admin/','/admin.html','/admin/jobs','/admin/jobs/','/admin-jobs.html']) {
    assert.equal((await get(page)).status,303);
    assert.equal((await get(page,'staff')).status,403);
    assert.equal(await (await get(page,'admin')).text(),'/admin-jobs.html');
  }
  assert.equal((await get(api)).status,401);
  assert.equal((await save({role:'staff'})).status,403);
  assert.equal((await get(api,'admin',{},'POST')).status,403);
  assert.equal((await get(api,'admin',{'X-Finnie-Request':'1',Origin:'https://other.invalid'},'POST')).status,403);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='job_posts'").get().n,0);
});
test('Draft files stay private, edits use versions, publication retires samples and cleanup is scoped to job files',async t=>{
  const {get,save,del,list,files} = fixture(t);
  const file=image();
  const res=await save({file});
  assert.equal(res.status,201);
  const {id}=await res.json();
  const draft=(await list(true)).find(j=>j.id===id);
  assert.equal(draft.status,'draft');
  assert.equal((await list()).length,6);
  assert.equal((await get(draft.media.url)).status,401);
  assert.equal((await get(draft.media.url,'admin')).status,200);
  assert.equal((await get('/api/jobs/'+id+'/media?v=1')).status,404);
  assert.equal((await save({id,status:'published'})).status,200);
  const jobs=await list(),url=jobs[0].media.url;
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].version,2);
  assert.equal((await save({id,version:1})).status,409);
  assert.equal((await del(id,1)).status,409);
  const head=await get(url,'guest',{},'HEAD');
  assert.equal(head.headers.get('Content-Length'),String(file.size));
  const part=await get(url,'guest',{Range:'bytes=1-5'});
  assert.equal(part.status,206);
  assert.equal(part.headers.get('Content-Range'),'bytes 1-5/'+file.size);
  assert.deepEqual(await part.arrayBuffer(),await file.slice(1,6).arrayBuffer());
  assert.equal((await get(url,'guest',{Range:'bytes='+file.size+'-'})).status,416);
  assert.equal((await save({id,version:2,file:image()})).status,200);
  assert.deepEqual(await list(),[]);
  assert.equal((await get(url)).status,404);
  assert.equal(files.size,2);
  assert.equal((await save({id,version:3,remove:true})).status,200);
  assert.equal(files.size,1);
  assert.equal((await save({id,version:4,file:image(),status:'published'})).status,200);
  assert.equal((await del(id,5)).status,200);
  assert.deepEqual(await list(),[]);
  assert.deepEqual([...files],[['existing-cv','untouched']]);
});
test('Reject invalid content and media before storing a job, and never restore deleted examples',async t=>{
  const {save,list,files,del} = fixture(t);
  assert.equal((await save({title:'   '})).status,400);
  assert.equal((await save({status:'sample'})).status,400);
  assert.equal((await save({file:new File(['<script>bad</script>'],'a.png',{type:'image/png'})})).status,415);
  assert.equal((await save({file:new File(['bad'],'a.svg',{type:'image/svg+xml'})})).status,415);
  assert.equal(files.size,1);
  for(const j of await list(true)) assert.equal((await del(j.id,j.version)).status,200);
  assert.deepEqual(await list(true),[]);
  assert.deepEqual(await list(),[]);
});
test('Long JD tables stay editable and admin review notes never appear in either public endpoint',async t=>{
  const {get,save,list}=fixture(t);
  const jd='## Phúc lợi\n| Mức | Thưởng |\n| 1 | 200 |\n'+'Nội dung dài. '.repeat(600);
  const review='Private note';
  const {id}=await (await save({jd,review})).json();
  assert.equal((await list(true)).find(j=>j.id===id).review,review);
  assert.equal((await get('/api/jobs/'+id)).status,404);
  // Older clients omit both fields. An unrelated edit must not erase either one.
  assert.equal((await save({id,status:'published'})).status,200);
  for(const entry of [(await list())[0],await (await get('/api/jobs/'+id)).json()]){
    assert.equal(entry.jd,jd.trim());
    assert(!('review' in entry));
    assert(!JSON.stringify(entry).includes(review));
  }
  assert.equal((await save({id,version:2,jd:'a'.repeat(30001)})).status,400);
  assert.equal((await save({id,version:2,review:'b'.repeat(2001)})).status,400);
  assert.equal((await save({id,version:2,jd:'',review:''})).status,200);
  const cleared=await (await get(api+'/'+id,'admin')).json();
  assert.equal(cleared.review,'');
  assert.equal(cleared.jd,'');
});

test('A Word JD can stand alone without a placeholder description',async t=>{
  const {save,list}=fixture(t);
  assert.equal((await save({description:'  ',jd:'  '})).status,400);
  const jd='## Mô tả công việc\nDòng đầu tiên\nDòng cuối cùng';
  assert.equal((await save({description:'',jd,status:'published'})).status,201);
  const [job]=await list();
  assert.equal(job.description,'');
  assert.equal(job.jd,jd);
});

test('Only an admin can change the external CV destination for all visitors',async t=>{
  const {get,db} = fixture(t);
  const path='/api/admin/cv-link', initial='https://hr.ontop-system.site/r/VdVzVFxlNm';
  const set=(url,role='admin',headers={'X-Finnie-Request':'1'})=>get(path,role,headers,'PUT',JSON.stringify({url}));
  assert.equal((await get(path)).status,401);
  assert.equal((await set(initial,'staff')).status,403);
  assert.equal((await set(initial,'admin',{})).status,403);
  assert.equal((await set(initial,'admin',{'X-Finnie-Request':'1',Origin:'https://another.test'})).status,403);
  assert.equal((await (await get(path,'admin')).json()).url,initial);
  for(const url of ['','http://bad.invalid','javascript:alert(1)','https://user:pw@example.org/','https://test.invalid/cv','//example.org','https://example.org/\r\nLocation:x'])
    assert.equal((await set(url)).status,400);
  assert.equal((await set('https://hr.ontop-system.site/r/new?x=2&y=3#go')).status,200);
  const html=await (await get('/cv?private=abc')).text();
  assert.ok(html.includes('<iframe src="https://hr.ontop-system.site/r/new?x=2&amp;y=3#go"'));
  assert.ok(!html.includes(initial) && !html.includes('private=abc'));
  for(const url of ['https://first.example/r/1?x=2&y=3','https://second.example/r/2#go','https://hr.ontop-system.site.fake.example/']){
    assert.equal((await set(url)).status,200);
    assert.equal((await (await get(path,'admin')).json()).url,url);
    for(const p of ['/cv','/cv/','/cv-tet.html','/cv?private=abc']){
      const r=await get(p);
      assert.equal(r.status,302);
      assert.equal(r.headers.get('Location'),url);
      assert.equal(r.headers.get('Cache-Control'),'no-store');
    }
  }
  assert.equal(db.prepare('SELECT count(*) n FROM cv_link').get().n,1);
});

test('Benefit defaults, admin-only saves, stale updates and public reads of both modes',async t=>{
  const {db,get}=fixture(t);
  const path='/api/admin/benefits';
  const read=async()=> (await get('/api/benefits')).json();
  const write=(data,role='admin',url=path)=>get(url,role,{'X-Finnie-Request':'1','Content-Type':'application/json'},'PUT',JSON.stringify(data));
  const data=await read();
  assert.equal(data.version,0);
  for(const text of [data.online,data.offline]) assert.match(text,/20\/10\/2026/);
  assert.match(data.online,/8 ngày phép/);
  assert.match(data.online,/500\.000 VND/);
  assert.match(data.offline,/15 ngày phép/);
  assert.match(data.offline,/24 tháng/);
  assert.match(data.offline,/Gia hạn visa/);
  assert.equal((await get(path)).status,401);
  assert.equal((await write(data,'staff')).status,403);
  assert.equal((await write(data,'admin','/api/benefits')).status,405);
  assert.equal((await get(path,'admin',{},'PUT',JSON.stringify(data))).status,403);
  for(const invalid of [{offline:' '},{online:'x'.repeat(20001)},{version:-1}])
    assert.equal((await write({...data,...invalid})).status,400);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='site_benefits'").get().n,0);
  const online='## Online\nNội dung mới',offline='## Offline\nĐã cập nhật';
  assert.equal((await write({...data,online})).status,200);
  assert.deepEqual(await read(),{...data,online,version:1});
  assert.equal((await write(data)).status,409);
  assert.equal((await write({online,offline,version:1})).status,200);
  assert.equal((await write({...data,version:1})).status,409);
  assert.deepEqual(await read(),{online,offline,version:2});
  assert.deepEqual(await (await get(path,'admin')).json(),await read());
});

test('Dolphin greetings are public, versioned and editable only by an admin',async t=>{
  const {get}=fixture(t);
  const path='/api/admin/greetings';
  const read=async()=> (await get('/api/greetings')).json();
  const save=(data,role='admin',url=path)=>get(url,role,{'X-Finnie-Request':'1','Content-Type':'application/json'},'PUT',JSON.stringify(data));
  const data=await read();
  assert.equal(data.random,true);
  assert.equal(data.phrases.length,4);
  assert.equal((await get(path)).status,401);
  assert.equal((await save(data,'staff')).status,403);
  assert.equal((await save(data,'admin','/api/greetings')).status,405);
  assert.equal((await get(path,'admin',{},'PUT',JSON.stringify(data))).status,403);
  for(const invalid of [{phrases:[]},{phrases:[' ']},{phrases:['a',' a ']},{phrases:['a\nb']},
    {phrases:['x'.repeat(61)]},{phrases:Array.from({length:51},(_,i)=>String(i))},
    {phrases:[2]},{selected:-1},{selected:4},{random:1},{version:-1}])
    assert.equal((await save({...data,...invalid})).status,400);
  const fixed={phrases:['Chúc một ngày vui!', '🐬'.repeat(60)],selected:1,random:false,version:0};
  assert.equal((await save(fixed)).status,200);
  assert.deepEqual(await read(),{...fixed,version:1});
  assert.equal((await save(data)).status,409);
  assert.equal((await save({...data,version:1})).status,200);
  assert.equal((await save({...fixed,version:1})).status,409);
  assert.deepEqual(await read(),{...data,version:2});
  assert.deepEqual(await (await get(path,'admin')).json(),await read());
});

test('Telegram links use one versioned admin setting for every public page and label',async t=>{
  const {get,db}=fixture(t);
  const api='/api/admin/telegram-links', publicApi='/api/telegram-links';
  const update=(data,role='admin',headers={'X-Finnie-Request':'1'},path=api)=>
    get(path,role,headers,'PUT',JSON.stringify(data));
  const saved=async()=> (await get(publicApi)).json();
  const data={hr:'@Finnie_New',channel:'t.me/Career_New',version:0};
  const original={hr:'https://t.me/finnhr',channel:'https://t.me/vieclamonl_finn',version:0};
  assert.deepEqual(await saved(),original);
  assert.equal((await get(api)).status,401);
  assert.equal((await update(data,'staff')).status,403);
  assert.equal((await update(data,'admin',{})).status,403);
  assert.equal((await update(data,'admin',{'X-Finnie-Request':'1',Origin:'https://another.test'})).status,403);
  assert.equal((await update(data,'admin',undefined,publicApi)).status,405);
  for (const bad of ['','https://evil.test/bad','https://t.me.bad.test/hello','https://t.me@bad.test/hi','@<b>hi','javascript:alert(1)','https://t.me/a/../../foo','https://t.me/abc" onclick="x','https://t.me/abc\r\nLocation:x']) {
    assert.equal((await update({...data,hr:bad})).status,400);
    assert.equal((await update({...data,channel:bad})).status,400);
  }
  assert.deepEqual(await saved(),original);
  assert.equal((await update(data)).status,200);
  const next={hr:'https://t.me/Finnie_New',channel:'https://t.me/Career_New',version:1};
  assert.deepEqual(await saved(),next);
  assert.equal((await update(data)).status,409);
  for(const [path,hr,channel] of [
    ['/',16,5],['/index.html',16,5],['/home.html',16,5],['/typing/',2,1],['/typing/index.html',2,1],
    ['/cv',1,0],['/cv/',1,0],['/cv-christmas.html',1,0],['/cv-tet.html',1,0],['/cv-default.html',1,0]
  ]) {
    const r=await get(path);
    assert.equal(r.status,200);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
    assert.equal(r.headers.get('etag'),null);
    const html=await r.text();
    assert.doesNotMatch(html, /href="\/admin|>Admin<\/a>/, path);
    assert.equal(html.split('href="'+next.hr+'"').length-1,hr,path+' HR');
    assert.equal(html.split('href="'+next.channel+'"').length-1,channel,path+' channel');
    assert.doesNotMatch(html,/t\.me\/finnhr|@finnhr|vieclamonl_finn|href="\/go\/telegram\//i);
    if(path==='/') {
      const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
      for (const url of [next.hr, next.channel]) {
        assert.ok(footer?.includes('href="' + url + '"'), 'Footer follows Admin Telegram settings');
      }
      assert.match(html,/>@Finnie_New<\/span>/);
      assert.match(html,/>@Career_New<\/span>/);
      assert.match(html,/>https:\/\/t.me\/Finnie_New<\/span>/);
    }
    if(path==='/cv')assert.ok(html.includes('https://hr.ontop-system.site/r/VdVzVFxlNm'));
  }
  assert.equal((await update({...next,channel:'https://t.me/+Example_invite-123'})).status,200);
  assert.equal((await get('/go/telegram/hr')).headers.get('Location'),next.hr);
  assert.equal((await get('/go/telegram/channel')).headers.get('Location'),'https://t.me/+Example_invite-123');
  assert.ok((await (await get('/')).text()).includes('>https://t.me/+Example_invite-123</span>'));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM site_telegram_links').get().n,1);
});

test('Chibi catalog contains 100 new frames and motions with unique names and recipes',async ()=>{
  const {designs,effects,designGroups,effectGroups,greetingText}=await import('../public/js/bubble-styles.js');
  const {moves}=await import('../public/js/greeting-effects.js');
  const {collections}=await import('../public/js/chibi-styles.js');
  for(const [options,groups,count] of [[designs,designGroups,124],[effects,effectGroups,113]]){
    const ids=Object.values(groups).flat();
    assert.equal(ids.length,count);
    assert.equal(new Set(ids).size,count);
    assert.deepEqual(ids,Object.keys(options));
    assert.equal(new Set(Object.values(options).map(o=>Array.isArray(o)?o[0]:o)).size,count);
  }
  const styles=Object.values(collections).flatMap(Object.values);
  const animations=Object.values(moves).flatMap(Object.values);
  assert.equal(new Set(styles.map(s=>JSON.stringify(s.slice(4)))).size,100);
  assert.equal(new Set(animations.map(s=>JSON.stringify(s.slice(1)))).size,100);
  for(const [text,expected] of [
    ['Chào 👋🏽 bạn 💕!','Chào bạn!'],['🇻🇳 Ứng tuyển 2026','Ứng tuyển 2026'],
    ['👨‍👩‍👧‍👦 ❤️ 1️⃣',''],['Tiếng Việt 12/12 #1 *','Tiếng Việt 12/12 #1 *']
  ])assert.equal(greetingText(text),expected);
});

test('Dolphin bubble presets, effects, custom colors and random choices round trip safely',async t=>{
  const {get}=fixture(t);
  const {initial,designs,effects,validStyle,colorsFor}=await import('../public/js/bubble-styles.js');
  assert.ok(Object.keys(designs).length>20);
  for(const design of Object.keys(designs)){
    for(const effect of Object.keys(effects)){
      const s={...initial,design,effect};
      assert.ok(validStyle(s));
      for(const color of Object.values(colorsFor(s)))assert.match(color,/^#[0-9a-f]{6}$/i);
    }
  }
  const read=async()=> (await get('/api/greetings')).json();
  const current=await read();
  const save=style=>get('/api/admin/greetings','admin',{'X-Finnie-Request':'1','Content-Type':'application/json'},'PUT',JSON.stringify({...current,style}));
  for(const bad of [null,{},'a',[],{...initial,design:'__proto__'},{...initial,effect:'constructor'},
    {...initial,colors:{ink:'url(https://bad.test)'}},{...initial,colors:{fill:'#abcdef;'}},
    {...initial,colors:{border:'#332211'}},{...initial,randomDesign:'yes'},{...initial,randomEffect:2}]){
    assert.equal((await save(bad)).status,400);
  }
  assert.deepEqual(await read(),current);
  const style={design:'lagoon',effect:'shimmer',randomDesign:true,randomEffect:true,colors:{fill:'#112233',ink:'#FFFFFF',accent:'#bb55dd'}};
  assert.equal((await save(style)).status,200);
  assert.deepEqual(await read(),{...current,style,version:1});
  assert.equal((await save(initial)).status,409);
  const next={...current,style:{...initial,design:'bunny',effect:'brightPop'},version:1};
  assert.equal((await get('/api/admin/greetings','admin',{'X-Finnie-Request':'1','Content-Type':'application/json'},'PUT',JSON.stringify(next))).status,200);
  assert.deepEqual(await read(),{...next,version:2});
});

test('Support editor loads the complete homepage, previews privately and saves atomically',async t=>{
  const {db,get}=fixture(t), api='/api/admin/support';
  const home=async(path='/')=>(await get(path)).text();
  const read=async()=>(await get(api,'admin')).json();
  const headers={'X-Finnie-Request':'1','Content-Type':'application/json'};
  const write=(body,role='admin',preview=false)=>get(api+(preview?'/preview':''),role,headers,
    preview?'POST':'PUT',JSON.stringify(body));
  const original=await home();
  const first=await read();
  assert.equal(first.version,0);
  assert.deepEqual(Object.values(first.data.topics).map(v=>v.sections.length),[14,8,8,6]);
  assert.equal((await get(api)).status,401);
  assert.equal((await get(api,'staff')).status,403);
  assert.equal((await write(first,'staff')).status,403);
  assert.equal((await write(first,'guest',true)).status,401);
  assert.equal((await get(api,'admin',{},'PUT',JSON.stringify(first))).status,403);
  assert.equal((await get(api,'admin',headers,'POST',JSON.stringify(first))).status,405);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='site_support'").get().n,0);
  assert.equal((await write(first)).status,200);
  assert.equal(await home(),original,'saving the defaults must preserve all rendered content and links');
  const changed=await read();
  const {data}=changed;
  data.heading='Quy định & Trợ giúp';
  data.brand='Đội ngũ HR';
  data.noteTitle='Cẩn thận';
  data.note='Không chia sẻ mã đăng nhập.';
  const guide=data.topics['huong-dan'];
  guide.label='Cách ứng tuyển';
  guide.title='Nộp hồ sơ';
  guide.sections[0].title='Bước mở đầu';
  guide.sections[0].text='**Gửi hồ sơ**\n- [Mở CV](cv)\n- [{{hr}}](hr)\n> Hãy kiểm tra trước khi gửi.';
  guide.sections.push({title:'Bước cuối',id:'huong-dan-last',level:4,text:'Nhận lịch.'});
  guide.buttons[0]='Viết hồ sơ';
  data.topics['ung-vien'].intro='Đọc trước khi ứng tuyển.';
  data.topics['nhan-vien'].label='Quyền riêng tư';
  data.topics.contact.title='Gặp HR';
  const preview=await (await write(changed,'admin',true)).json();
  assert.match(preview.html,/Cách ứng tuyển/);
  assert.equal(await home(),original);
  assert.equal((await write(changed)).status,200);
  assert.equal((await write(changed)).status,409);
  const live=await home();
  assert.ok(live.includes(preview.html));
  assert.equal(await home('/home.html'),live);
  assert.equal(await home('/index.html'),live);
  assert.deepEqual(await read(),{version:2,data});
  for(const value of ['Quy định <span>&amp; Trợ giúp</span>','Cẩn thận','Không chia sẻ mã đăng nhập.',
    'Đội ngũ HR · 9 bước','<strong>Gửi hồ sơ</strong>','<li><a href="/cv">Mở CV</a></li>',
    'href="#huong-dan-gui-cv">Bước mở đầu','id="huong-dan-last"','Viết hồ sơ',
    'Đọc trước khi ứng tuyển.','Quyền riêng tư','Gặp HR']) assert.ok(live.includes(value),value);
  const tg={hr:'@UpdatedHR',channel:'@UpdatedChannel',version:0};
  assert.equal((await get('/api/admin/telegram-links','admin',headers,'PUT',JSON.stringify(tg))).status,200);
  const refreshed=await home();
  for(const value of ['>@UpdatedHR<','>@UpdatedChannel<','href="https://t.me/UpdatedHR"','href="https://t.me/UpdatedChannel"'])
    assert.ok(refreshed.includes(value));
  assert.doesNotMatch(refreshed,/t\.me\/finnhr|@finnhr/i);
});

test('Support article validation, safe text rendering and stable anchors',async t=>{
  const {get}=fixture(t), api='/api/admin/support';
  const original=await (await get(api,'admin')).json();
  const write=body=>get(api,'admin',{'X-Finnie-Request':'1'},'PUT',JSON.stringify(body));
  for(const edit of [
    obj=>obj.version=-1,obj=>obj.data.note=' ',obj=>delete obj.data.topics.contact,
    obj=>obj.data.topics.contact.label='x'.repeat(91),
    obj=>obj.data.topics.contact.sections[0].level=5,
    obj=>obj.data.topics.contact.sections[1].id='contact-title',
    obj=>obj.data.topics.contact.sections[1].id='contact-" onclick="alert(1)',
    obj=>obj.data.topics.contact.sections.push(obj.data.topics.contact.sections[0])
  ]) {
    const bad=structuredClone(original);edit(bad);
    assert.equal((await write(bad)).status,400);
  }
  const topic=original.data.topics.contact;
  topic.label='"</summary><img src=x>';
  topic.sections[0].text='[test](javascript:alert(1))\n**<script>bad()</script>**\n$& <svg onload=bad()>';
  topic.buttons[0]='</a><img src=x>';
  assert.equal((await write(original)).status,200);
  const html=await (await get('/')).text();
  assert.doesNotMatch(html,/<img src=x>|<script>bad|<svg onload|href="javascript:/i);
  assert.match(html,/<strong>&lt;script&gt;bad\(\)&lt;\/script&gt;<\/strong>/);
  assert.match(html,/\$&amp; &lt;svg onload=bad\(\)&gt;/);
});
