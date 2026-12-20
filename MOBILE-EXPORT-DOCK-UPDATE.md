# Thanh xuất ảnh gọn và cố định trên điện thoại

- Dưới 1024 px: thanh xuất ảnh cố định ở đáy màn hình, trong cả chế độ nhập và xem trước. Hai lựa chọn định dạng/độ phân giải nằm cùng hàng, các nút chuyển bước và xuất ảnh cùng hàng. Giữ thông báo gửi dữ liệu và thông tin kích thước ảnh.
- Tự đo chiều cao thanh để chừa khoảng cuộn cuối trang; hỗ trợ safe-area và đặt toast phía trên thanh.
- Từ 1024 px: giữ bố cục PC. Không sửa API, DB, render CV, hay Admin.
- Đổi phiên bản CSS và layout.js để tránh cache cũ.

## Kiểm thử
- Node 22.16.0: `npm test` 41/41 đạt.
- Chromium: 320×640, 390×844, 768×1024 và 1440×900. Kiểm tra cố định khi cuộn lên/xuống, chuyển bước, PNG/JPG, độ phân giải, chuyển sang xem trước, bấm xuất khi thiếu trường bắt buộc, không tràn chiều ngang và không có lỗi JavaScript trong kịch bản kiểm thử. PC giữ position:static. Chiều cao thanh ở 390 px: khoảng 138 px.
- Chính sách trình duyệt chặn điều hướng HTTP kiểm thử. Đã nạp trực tiếp HTML/CSS/JS và tài nguyên của source trong Chromium; mô phỏng API truy cập. Chưa thực hiện lưu ảnh lên production, kiểm thử bàn phím hệ điều hành di động, Safari hoặc điện thoại vật lý.

## Cập nhật
PATCH dành cho bản ADMIN-HR-EDIT. Giải nén vào gốc repo cùng cấp package.json, chạy npm test, sau đó commit/push. Không cần migration mới.
