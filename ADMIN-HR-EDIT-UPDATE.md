# Đổi nhân sự phụ trách trong Admin
- Nền: ORIGINAL-PHOTO-FULL. Chỉ Admin có quyền đổi nhân sự phụ trách trên hồ sơ đã có dữ liệu chỉnh sửa. Tên bắt buộc, tối đa 40 ký tự, tự viết hoa. Trang tạo CV vẫn khóa FINNIE; API tạo hồ sơ cũng ép FINNIE.
- Tên mới được lưu trong model mã hóa, metadata tra cứu của hồ sơ, dòng HR HỖ TRỢ trên ảnh CV và tên file tải xuống. Caption Telegram mặc định sử dụng HR đã lưu. Khôi phục phiên bản cũ cũng khôi phục tên HR cũ.
- Không thêm migration. Giữ nguyên ảnh gốc và những trường không sửa. Không đổi cấu hình triển khai.
- Kiểm thử: npm test 40/40; Chromium PC 1440×1000 và Mobile 390×844, nạp HTML/CSS/JS trực tiếp với API giả lập, kiểm tra chỉnh sửa, bỏ trống, viết hoa tiếng Việt, render Canvas, payload lưu, mở lại và ảnh gốc. Backend thử trên SQLite và kho R2/Drive giả lập. Chưa kiểm thử thiết bị vật lý, Telegram thật hoặc production.
- PATCH áp dụng lên đúng bản ORIGINAL-PHOTO-FULL. Giải nén tại thư mục gốc repository, ghi đè file trùng, kiểm tra rồi push GitHub. Không cần migration mới.
