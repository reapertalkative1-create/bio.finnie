# Admin — mở CV và tự điền dữ liệu gốc

Bản cập nhật trên CREATE-CV-FINNIE-ADMIN-EDIT-FULL (Worker cv).

- Tất cả CV mới bắt buộc gửi model đầy đủ, ảnh chân dung, ảnh CV và metadata đồng nhất. Backend từ chối yêu cầu thiếu model (409) trước khi tạo hồ sơ, tránh phát sinh CV chỉ có ảnh. Frontend xác nhận phiên bản API và kết quả lưu editable=true.
- Tự điền toàn bộ dữ liệu đã lưu khi mở Admin, bao gồm tên, vị trí, ngày sinh, giới tính, dân tộc, quốc tịch, liên hệ, địa chỉ, trường, chuyên ngành, năm học, xếp loại, kỹ năng, ngoại ngữ, các kinh nghiệm, ảnh chân dung. Địa chỉ CV mới giữ riêng tỉnh/thành, quận/huyện, phường/xã. Model cũ đầy đủ nhưng chỉ có địa chỉ ghép vẫn hiển thị địa chỉ đó.
- Sửa mục cần thiết và lưu lại cùng ID; dữ liệu khác và ảnh chân dung giữ nguyên. Khôi phục bản trước vẫn được hỗ trợ. SĐT/email trên ảnh vẫn che.
- Hồ sơ chỉ có ảnh (được lưu trước phiên bản bắt buộc model) không thể tự khôi phục dữ liệu chưa từng lưu. Admin hiển thị dữ liệu hiện có ở chế độ chỉ xem, giữ nguyên ảnh; không tạo bản ghi giả, không tự xóa hồ sơ.

## Cập nhật
Giải nén PATCH vào thư mục gốc source ADMIN-EDIT-FULL hiện tại, kiểm tra diff trước khi đẩy GitHub. Nếu đang dùng bản cũ hơn, dùng FULL sau khi sao lưu và đối chiếu cấu hình. Không thay DATA_KEY, D1, R2, các secrets, cấu hình Telegram/Drive/Gmail. Migration 0005_cv_edit.sql của bản ADMIN-EDIT trước vẫn bắt buộc phải được áp dụng; bản này không thêm migration mới. Với Cloudflare Builds, giữ npm test và deploy command đã cấu hình. Kiểm tra build thành công, tải lại trang ứng viên và Admin. Tạo một CV thử bằng thông tin giả, mở Chỉnh sửa CV và kiểm tra toàn bộ dữ liệu. Không gửi CV thử lên Telegram.

## Kiểm thử lần này
- npm test: 40/40, Node v22.16.0. Kiểm thử model đầy đủ, từ chối upload thiếu model, phân quyền, sửa/khôi phục, R2/Drive mô phỏng và SQLite thật.
- Chromium PC 1440x1000 và mobile 390x844: đọc/sửa hồ sơ thử từ Quick Local thật thông qua cầu nối API kiểm thử; so sánh các trường model, học vấn, địa chỉ, ngoại ngữ, kinh nghiệm và ảnh chân dung; kiểm tra giữ nguyên dữ liệu không chỉnh sửa sau khi lưu. Ảnh demo lấy từ UI đã sửa với dữ liệu giả. Chromium bị chặn điều hướng trực tiếp localhost, nên nạp HTML/CSS/JS thực tế và chuyển request API qua máy chủ local; chưa kiểm thử luồng tạo CV đầu-cuối trong trình duyệt production, điện thoại vật lý hay kết nối Drive thật.
- Chưa push GitHub/deploy production. Không có dữ liệu local thử nghiệm trong ZIP.
