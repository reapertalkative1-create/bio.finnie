import test from 'node:test';
import assert from 'node:assert/strict';
import {bindCategory,extract,missing,signature,saveSelected,splitText} from '../public/js/jd-batch.js';

test('Each job tracks its own title until the department is manually set or cleared',()=>{
  const title={value:'  ADS BRAND  '}, category={value:''};
  bindCategory(title,category);
  assert.equal(category.value,'ADS BRAND');
  title.value='Media'; title.oninput();
  assert.equal(category.value,'Media');
  category.value='Truyền thông'; category.oninput();
  title.value='Biên tập video'; title.oninput();
  assert.equal(category.value,'Truyền thông');
  category.value=''; category.oninput(); category.onblur();
  assert.equal(category.value,'Biên tập video');
  const preset={value:'Kinh doanh'};
  bindCategory(title,preset,true);
  title.value='Tư vấn'; title.oninput();
  assert.equal(preset.value,'Kinh doanh');
});

const make = title => ({title,category:'Nhân sự',division:'Hậu đài',jd:'## Mô tả\nTuyển dụng'});
test('Batch import preserves Vietnamese TXT, validates size, extension and encoding',async()=>{
  const job=await extract(new File(['\ufeff## Yêu cầu\r\nGiao tiếp'],'Nhân_sự.TXT'));
  assert.deepEqual(job,{title:'Nhân sự',jd:'## Yêu cầu\nGiao tiếp'});
  for(const file of [new File(['a'],'x.doc'),new File([' '],'x.txt'),new File([new Uint8Array([255])],'x.txt'),
    new File(['x'.repeat(30001)],'x.txt'),new File([],'x.docx'),new File([new Uint8Array(10485761)],'x.pdf')])
    await assert.rejects(()=>extract(file));
});
test('Batch publication allows an empty division and keeps other fields required',()=>{
  const job={...make('Media'),division:''};
  assert.equal(missing(job),undefined);
  assert.equal(missing(make('Media')),undefined);
  for(const key of ['category','jd','title']) assert.equal(missing({...job,[key]:''}),key);
});
test('Bulk publishing preserves mixed division choices',async()=>{
  const entries=['','Tiền đài','Hậu đài'].map((division,i)=>({job:{...make('Tin '+i),division}}));
  const sent=[];
  const saved=await saveSelected(entries,'published',[],async body=>sent.push(body.get('division')),()=>{});
  assert.equal(saved,3);
  assert.deepEqual(sent,['','Tiền đài','Hậu đài']);
});
test('Only selected fields are submitted. Duplicate rows are skipped and failed rows can be retried',async()=>{
  const entries=['Media','Dev','Nhân sự','Nhân sự','CSKH'].map(title=>({job:make(title)}));
  const existing=[{...make('MEDIA'),jd:'## Mô tả   \nTuyển dụng'}];
  const sent=[],failed=[],saved=[];
  const count=await saveSelected(entries,'published',existing,async body=>{
    sent.push(body.get('title'));
    assert.equal(body.get('status'),'published');
    assert.equal(body.get('division'),'Hậu đài');
    assert.equal(body.get('category'),'Nhân sự');
    assert.equal(body.get('jd'),make('test').jd);
    if(body.get('title')==='Dev')throw Error('Lỗi lưu');
  },(entry,index,err)=>{(err ? failed : saved).push(entry);});
  assert.equal(count,2);
  assert.deepEqual(sent,['Dev','Nhân sự','CSKH']);
  assert.equal(await saveSelected(failed,'draft',existing.concat(saved.map(e=>e.job)),async body=>{
    assert.equal(body.get('title'),'Dev');
    assert.equal(body.get('status'),'draft');
  },()=>{}),1);
  assert.notEqual(signature(make('A')),signature(make('B')));
});

test('Pasted JD blocks keep bullet lists, tables and the original first line',()=>{
  const jobs=splitText('## Tư vấn\r\n- Nội dung --- phần 1\r\n --- \r\nHR\n| Cột |\n---\n');
  assert.deepEqual(jobs.map(j=>j.title),['Tư vấn','HR']);
  assert.equal(jobs[0].jd,'## Tư vấn\n- Nội dung --- phần 1');
  assert.equal(jobs[1].jd,'HR\n| Cột |');
  assert.deepEqual(splitText('  \n---\n '),[]);
});
