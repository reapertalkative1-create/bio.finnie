import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const expected=["SALE 1", "SALE 2", "TT SALE 1", "TT SALE 2", "HLV SALE", "ADS SALE", "ADS BRAND", "TT ADS SALE", "TT ADS BRAND", "QL ADS SALE", "QL ADS BRAND", "QLHR", "PLQHR", "PVV", "MEDIA / PR", "TT MEDIA / PR", "HR", "OA", "DESIGN", "TLOA", "TLQC", "TLADS", "TLSALE", "TL KẾ TOÁN", "TL KIỂM TOÁN", "TL NGUYÊN LIỆU", "HẬU ĐÀI", "SEO", "IT SEO", "CSKH /FK", "EDIT VIDEO", "TLOA HẬU ĐÀI", "HÀNH CHÍNH", "TÀI VỤ", "KIỂM TOÁN", "BẾP", "XNK", "BANKING", "ĐAI LÍ", "THUÊ THẺ", "QUẢN LÍ HẬU CẦN"];
test('Recruitment positions: exact new list, original order and no duplicates',()=>{
 const ctx={window:{}};vm.runInNewContext(read('public/js/data.js'),ctx);
 assert.deepEqual(Array.from(ctx.window.APP_DATA.positions),expected);
 assert.equal(new Set(expected).size,41);
 assert.match(read('public/js/app.js'),/createPositionSelect\([^\n]+DATA\.positions\)/);
 assert.match(read('public/js/admin-edit.js'),/window\.APP_DATA\.positions/);
 for(const page of ['index','admin'])assert.match(read('public/'+page+'.html'),/js\/data\.js\?rev=positions-new/);
});
