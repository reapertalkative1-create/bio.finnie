import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/filename.js';
const {filename,birthdate}=globalThis.FinnieFilename;
test('Vietnamese filenames, PNG/JPG, default HR, legacy records and safe names',()=>{
 const v={fullname:'Phạm Thị Nguyệt',introducer:'finnie',birthdate:'13/10/1998'};
 assert.equal(filename(v,'png'),'PHẠM THỊ NGUYỆT - FINNIE - 13-10-1998.png');
 assert.equal(filename(v,'jpg'),'PHẠM THỊ NGUYỆT - FINNIE - 13-10-1998.jpg');
 assert.equal(filename({...v,introducer:''},'jpg'),'PHẠM THỊ NGUYỆT - FINNIE - 13-10-1998.jpg');
 assert.equal(filename({...v,birthdate:undefined},'jpg'),'PHẠM THỊ NGUYỆT - FINNIE - CHƯA CÓ NGÀY SINH.jpg');
 const unsafe=filename({...v,fullname:'Á'.repeat(200)+' /\\:*?',introducer:'Ộ'.repeat(200)},'jpg');
 assert.ok(new TextEncoder().encode(unsafe).length<=255);assert.ok(!/[<>:"/\\|?*]/.test(unsafe));
 assert.equal(birthdate('29/02/2000'),'29/02/2000');assert.equal(birthdate('29/02/1999'),'');
});
