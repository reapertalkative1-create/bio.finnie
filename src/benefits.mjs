// Initial content from the two ONTOP benefit policies supplied by FINNIE HR.
const online = `Áp dụng từ ngày 20/10/2026

## Lì xì sinh nhật
500.000 VND. Nhân viên cần làm đơn trong ngày sinh nhật. Đơn làm sau ngày sinh nhật sẽ không được duyệt.

## Thưởng kinh nghiệm Sale
1.000.000 VND cho nhân viên Sale nhận việc với chỉ tiêu 7. Khoản thưởng được cộng vào tháng lương đầu tiên.

## Nghỉ phép sau 6 tháng
Làm đủ 6 tháng, nhân viên có 8 ngày phép có lương. Nếu không nghỉ phép, nhân viên được trợ cấp 10.000.000 VND, cộng vào lương.

## Thưởng thâm niên
Làm đủ 1 năm, nhân viên được thưởng 20.000.000 VND. Mỗi năm mức thưởng tăng thêm 10.000.000 VND, không giới hạn.

## Cách nhận tiền thâm niên và tiền phép 6 tháng
Nhân viên cần làm đơn trước 15 ngày. Các khoản này được chia đều và cộng vào lương trong 2 tháng. Nhân viên không phải hoàn lại tiền đã nhận.
- Tháng thứ nhất nhận 50%.
- Tháng thứ hai nhận 50%.`;

const offline = `Áp dụng từ ngày 20/10/2026

## Tiền ăn
5.000.000 VND/tháng, phát vào ngày 1 hằng tháng. Nhân viên mới nhận tiền ăn vào ngày nhận việc.

## Hỗ trợ nơi ở
- Ký túc xá cấp miễn phí chăn, ga và các vật dụng khác một lần duy nhất khi nhận việc.
- Nhân viên ở trọ bên ngoài được hỗ trợ 2.000.000 VND/tháng sau khi đã làm việc trên 1 tháng. Tiền được phát vào ngày 1 hằng tháng.

## Lì xì sinh nhật
2.000.000 VND. Nhân viên cần làm đơn trong ngày sinh nhật. Đơn làm sau ngày sinh nhật sẽ không được duyệt.

## Thưởng bằng cấp
Nhân viên có bằng cao đẳng hoặc đại học chính quy được thưởng 2.000.000 VND, cộng vào tháng lương đầu tiên.

## Hỗ trợ nước ngọt
Từ tháng 9, mức hỗ trợ là 300.000 VND/người/tháng, tính theo số lượng nhân viên vào ngày 1 hằng tháng.
Ngày 1, bộ phận Tài vụ thống kê số lượng nhân sự từng bộ phận và phát tiền cho quản lý. Các bộ phận tự đặt nước uống theo sở thích và nhu cầu.

## Y tế
Ngoài thuốc cơ bản, công ty hỗ trợ chi phí khám chữa bệnh 50 USD/tháng. Bộ phận Hành chính phải hỗ trợ đưa nhân viên đi khám. Công ty không hỗ trợ chi phí nếu nhân viên tự đi khám.

## Nghỉ phép sau 6 tháng
Làm đủ 6 tháng, nhân viên có 15 ngày phép có lương. Nếu không về nghỉ phép, nhân viên được thưởng 15.000.000 VND, cộng vào lương.

## Thưởng thâm niên
- Nhân viên SEO, IT Web, Ads và Sale làm đủ 1 năm được thưởng 50.000.000 VND. Mỗi năm mức thưởng tăng thêm 50.000.000 VND, không giới hạn.
- Nhân viên các bộ phận khác được thưởng thâm niên 25.000.000 VND. Mỗi năm mức thưởng tăng thêm 25.000.000 VND, không giới hạn.
Tiền thâm niên và tiền phép 6 tháng được chia cho 3 tháng và cộng vào lương mỗi tháng. Nhân viên không phải hoàn lại tiền đã nhận.

## Hiếu hỉ và hỗ trợ nuôi con
- Khi cha, mẹ, vợ, chồng hoặc con qua đời, công ty hỗ trợ nhân viên chính thức 5.000.000 VND. Cần có giấy chứng tử.
- Nhân viên làm đủ 1 năm khi kết hôn được nhận quà mừng 10.000.000 VND và nghỉ 5 ngày có lương.
- Nhân viên có thể chứng minh mình có con dưới 2 tuổi có thể được công ty hỗ trợ 1.000.000 VND/tháng đến khi con tròn 24 tháng. Tháng con tròn 24 tháng vẫn được hỗ trợ.

## Dồn phép về Việt Nam
- Nhân viên các bộ phận khác được dồn phép sau 1 tháng làm việc.
- Nhân viên Sale chỉ được dồn phép khi đã chuyển chính thức.

## Gia hạn visa và thẻ lao động
Sau khi làm đủ 6 tháng, nhân viên không phải bồi hoàn các chi phí gia hạn visa và thẻ lao động phát sinh sau đó.`;

export async function benefits(req,db,{error,json,bounded}) {
  if(req.method==='GET') {
    const exists=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_benefits'").first();
    const row=exists && await db.prepare('SELECT online,offline,version FROM site_benefits WHERE id=1').first();
    return json(row || {online,offline,version:0});
  }
  if(req.method!=='PUT') throw error(405,'Thao tác không hợp lệ.');
  const payload=await bounded(req,256*1024);
  const body=await payload.json().catch(()=>null);
  if(!Number.isSafeInteger(body?.version) || body.version<0) throw error(400,'Phiên bản không hợp lệ.');
  const values=['online','offline'].map(mode=>{
    const value=typeof body[mode]==='string' ? body[mode].trim() : '';
    if(!value || value.length>20000) throw error(400,'Mỗi chế độ cần có từ 1 đến 20.000 ký tự.');
    return value;
  });
  // One atomic update keeps the two modes together and rejects stale editors.
  const change=body.version===0
    ? db.prepare('INSERT OR IGNORE INTO site_benefits(id,online,offline,version) VALUES(1,?,?,1)').bind(...values)
    : db.prepare('UPDATE site_benefits SET online=?,offline=?,version=version+1 WHERE id=1 AND version=?').bind(...values,body.version);
  const [,result]=await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS site_benefits(id INTEGER PRIMARY KEY CHECK(id=1), online TEXT NOT NULL, offline TEXT NOT NULL, version INTEGER NOT NULL)'),
    change
  ]);
  if(!result.meta.changes) throw error(409,'Phúc lợi đã được cập nhật ở phiên khác. Hãy sao chép phần đang sửa rồi mở lại.');
  return json({version:body.version+1});
}
