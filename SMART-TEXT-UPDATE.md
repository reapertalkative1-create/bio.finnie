# Tự động định dạng Học vấn và Kĩ năng bổ sung

- Học vấn: tên trường và chuyên ngành viết hoa đầu mỗi từ khi bấm khoảng trắng; hoàn tất từ cuối khi rời ô. Giữ dấu tiếng Việt, giữ các chữ viết tắt phổ biến (THPT, THCS, CNTT...).
- Kĩ năng bổ sung: viết hoa đầu câu, thêm một khoảng trắng sau dấu chấm/phẩy; viết hoa chữ đầu sau dấu chấm. Dấu phẩy không buộc viết hoa. Giữ xuống dòng, không sửa số thập phân đã có khi dán. Không can thiệp trong lúc IME đang ghép ký tự; cho phép xóa khoảng trắng tự động.
- Áp dụng cho trang ứng viên và Admin khi người dùng nhập/sửa, không tự thay đổi nội dung hồ sơ khi vừa mở.
- Giữ nguyên các chức năng khác, không thay đổi backend/database và không cần migration.

## Kiểm thử
- Node.js 22.16: npm test 44/44 đạt.
- Chromium 1440x1000, 390x844: trang ứng viên và Admin, nhập từng ký tự, viết hoa, dấu tiếng Việt, khoảng trắng sau dấu chấm/phẩy, xóa, dán, vị trí con trỏ giữa văn bản. Source HTML/CSS/JS được nạp trực tiếp, API giả lập vì điều hướng URL bị chặn. Chưa kiểm tra thiết bị vật lý, bộ gõ tiếng Việt vật lý hoặc production.

## Cập nhật
PATCH dành cho bản MOBILE-EXPORT-DOCK-FULL; giải nén vào thư mục gốc source (cùng cấp package.json) và ghi đè. Đưa toàn bộ file thay đổi lên GitHub. Nếu Cloudflare Builds đã hoạt động, bản cập nhật sẽ tự deploy. Không chạy migration mới. FULL có thư mục CREATE-CV-FINNIE.
