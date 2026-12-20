# Xóa Địa chỉ hiện hành (ưu tiên)
- Xóa ô nhập địa chỉ tự do khỏi form và danh sách trường lưu/khôi phục bản nháp. CV ghép Phường/Xã, Quận/Huyện, Tỉnh/Thành phố từ danh mục có sẵn; tỉnh/thành phố vẫn bắt buộc. Danh mục địa giới cũ giữ nguyên.
- Bản nháp cũ bỏ qua địa chỉ nhập tự do khi khôi phục; lưu lại sẽ bỏ trường cũ. Ảnh CV đã lưu trước đó không tự thay đổi.
- Giữ nguyên mọi chức năng của bản UPPERCASE. Không đổi backend hoặc cấu hình triển khai.
- PATCH cộng dồn từ UPPERCASE-PATCH, bao gồm các sửa trước. Giải nén ở gốc repository cùng dòng source; kiểm tra git diff nếu đã sửa riêng.
- npm test: 39/39. Chromium PC và Mobile: chọn địa chỉ 3 cấp, kiểm tra dữ liệu đưa vào renderer, lưu/khôi phục bản nháp cũ, lưu lại bỏ trường cũ, không lỗi JS. Nạp trực tiếp HTML/CSS/JS với API và localStorage mô phỏng. Chưa kiểm tra production hoặc điện thoại thật.
