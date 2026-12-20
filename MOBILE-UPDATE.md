# FINNIE HR — cập nhật tương thích điện thoại

- Chọn danh sách bằng cảm ứng không tự bật bàn phím tìm kiếm, tránh mất lựa chọn do blur. Nhập ngày sinh bằng bàn phím hoặc mở lịch bằng nút lịch; không tự mở lịch che trường khác trên điện thoại.
- Tăng vùng chạm; bỏ thanh xuất ảnh ghim dưới trên màn hình cảm ứng nhỏ để tránh che trường khi mở bàn phím. Giữ nguyên bố cục desktop.
- Không vẽ lại toàn bộ ảnh CV khi đang nhập ở chế độ điện thoại; chỉ đo kích thước, vẽ khi xem trước. Giữ nguyên chất lượng và định dạng mặc định. Nếu xuất ảnh thất bại trên thiết bị cảm ứng, cho phép xác nhận thử lại ở độ phân giải thấp hơn trước khi lưu hồ sơ.
- Tương thích khi thiếu Image.decode, Canvas.roundRect và HTMLDialogElement.showModal. Cho phép chọn ảnh thay cho clipboard không hỗ trợ. Hướng dẫn lưu ảnh bằng cách nhấn giữ khi cần. Thử lại kiểm tra kết nối nếu yêu cầu ban đầu lỗi.
- Làm mới URL JS/CSS để hạn chế dùng tài nguyên cũ trong bộ nhớ đệm.
- Không sửa backend, dữ liệu, cấu hình Cloudflare/Render/Gmail/Telegram, giới hạn lưu trữ hay yêu cầu mật khẩu. Kỹ năng bổ sung tùy chọn, HR FINNIE cố định, hai kinh nghiệm mặc định được giữ nguyên.

## Kiểm thử
- Node.js 22: npm test 31/31 PASS. Kiểm tra cú pháp các script đã sửa.
- Chromium mô phỏng cảm ứng 390 × 844: hai kinh nghiệm mặc định, thêm/xóa, chọn vị trí, ngày sinh và các lựa chọn, nhập kỹ năng, ngoại ngữ, HR readonly, chọn ảnh JPEG, xem trước, xuất PNG, gửi multipart ảnh JPG (HR và chia sẻ) đến API giả lập, tên file và đóng hộp thoại: PASS.
- Lặp lại trên Chromium với Image.decode, Canvas.roundRect, HTMLDialogElement.showModal/close và Object.hasOwn bị vô hiệu hóa để mô phỏng API thiếu: PASS. Không phải kiểm thử Safari thật.
- Browser dùng HTML/script/asset nội tuyến từ source, API mô phỏng; không có CV thật, chưa kiểm tra deploy/CDN, mạng di động, Telegram, Gmail hay tải file vào thư viện ảnh trên thiết bị thật.

## Cập nhật
Giải nén PATCH đè vào source hiện tại; upload đúng các file/thư mục trong PATCH lên GitHub, chờ Cloudflare build. Không upload các file bí mật. Thử link tạo CV trong tab riêng tư Chrome/Safari để đối chiếu. Nếu lỗi còn xảy ra, cung cấp thao tác cụ thể, loại điện thoại, trình duyệt và ảnh lỗi (che dữ liệu thật).
