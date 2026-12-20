# Xóa ô số nhà, đường, ấp/khu phố
- Xóa trường street trong HTML, ghép địa chỉ và lưu/khôi phục bản nháp. Bản nháp cũ vẫn khôi phục các trường còn lại; street bị bỏ qua.
- Giữ ô Địa chỉ hiện hành (ưu tiên), tỉnh/thành phố, quận/huyện, phường/xã.
- Giữ sửa học vấn, lưu bản nháp một lần bấm và che SĐT trên ảnh CV mới.
- PATCH cộng dồn từ bản DRAFT-ADMIN-PHONE, không thay cấu hình Wrangler/DB/R2; áp dụng trên source cùng dòng phiên bản SCHOOL-VISIBLE hoặc DRAFT-ADMIN-PHONE. Không ghi đè nếu có sửa riêng chưa hợp nhất.
- npm test: 37/37. Chromium render trực tiếp HTML/CSS/JS trên viewport mobile: kiểm tra ô street không tồn tại, 4 trường còn lại hiển thị. Chưa kiểm thử production hoặc deploy.
