import test from 'node:test';
import assert from 'node:assert/strict';
import {pageRows,format,read} from '../public/js/jd-pdf.js';

const viewport = {convertToViewportPoint:(x,y)=>[x,y]};
const item = (str,x,y,width=32,height=12)=>({str,transform:[height,0,0,height,x,y],width,height});
test('PDF JD keeps amount columns separate across page breaks',()=>{
  const first = pageRows([
    item('Kỳ',10,10),item('Thưởng',100,10),item('Phạt',200,10),
    item('400K',200,30),item('1–10',10,30)
  ],viewport,1);
  const second = pageRows([item('11–20',10,10),item('500K',100,10),item('Ghi chú',10,40)],viewport,2);
  assert.equal(format([...first,...second]),[
    '| Kỳ | Thưởng | Phạt |','| 1–10 |  | 400K |','| 11–20 | 500K |  |','Ghi chú'
  ].join('\n'));
});
test('PDF JD joins wrapped bullets, preserves Vietnamese and separates sections',()=>{
  const rows = pageRows([
    item('I. YÊU CẦU',10,10,90,14),item('•',20,35,4),item('Có kinh nghiệm',40,35),
    item('văn phòng.',40,51),item('II. PHÚC LỢI',10,80,95,14)
  ],viewport,1);
  assert.equal(format(rows),'## I. YÊU CẦU\n• Có kinh nghiệm văn phòng.\n## II. PHÚC LỢI');
});
test('PDF JD rejects empty or oversized files before reading bytes',async()=>{
  for(const size of [0,10*1024*1024+1]) await assert.rejects(read({size}),/10 MB/);
});
