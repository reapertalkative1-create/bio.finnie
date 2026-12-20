# Viết hoa tên công ty và vị trí công việc

- Cả trang ứng viên và Admin: tự viết HOA hai ô ở mọi kinh nghiệm, giữ dấu tiếng Việt, giữ con trỏ, chờ compositionend khi đang ghép dấu. Dữ liệu được chuẩn hóa khi mở lại bản nháp/hồ sơ và khi lưu API. Ảnh hồ sơ cũ không tự thay đổi.
- Giữ 2 kinh nghiệm bắt buộc và mô tả tối thiểu 150 ký tự.
- PATCH ghi đè vào thư mục gốc của bản DESCRIPTION-150. Không cần migration mới.
- npm test: 47/47. Chromium 1440×1000 và 390×844: trang ứng viên và Admin, gõ, dán, sửa giữa dòng, xóa, composition event mô phỏng, khôi phục bản nháp, thêm/xóa kinh nghiệm 3 (ứng viên), kiểm tra dữ liệu POST đã viết hoa. Nạp HTML/CSS/JS trực tiếp, API mô phỏng. Chưa kiểm tra bộ gõ thiết bị vật lý, Safari, production. Chưa push/deploy.
