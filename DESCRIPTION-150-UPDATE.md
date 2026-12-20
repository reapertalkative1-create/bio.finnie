# Mô tả công việc: tối thiểu 150 ký tự

- Mỗi kinh nghiệm (bao gồm kinh nghiệm 3 trở đi) cần ít nhất 150 ký tự. Bộ đếm hiển thị số ký tự và số còn thiếu; đếm Unicode NFC, thu gọn khoảng trắng, bỏ dấu đầu dòng. Không thay đổi giới hạn tối đa 4000 của backend.
- Tự viết hoa đầu câu và đầu dòng, thêm khoảng trắng sau dấu chấm/phẩy, giữ cơ chế gạch đầu dòng khi Enter ở trang ứng viên. Không can thiệp khi IME đang composition.
- Áp dụng trang ứng viên, Admin và API lưu/chỉnh sửa. CV cũ có mô tả ngắn cần bổ sung khi chỉnh sửa; không tự sửa ảnh đã lưu. Giữ tối thiểu 2 kinh nghiệm.
- PATCH ghi đè vào thư mục gốc của bản EXPERIENCE-LOCK. Không cần migration. Chưa push/deploy.
- Kiểm thử: npm test 46/46; Chromium 1440x1000 và 390x844, HTML/CSS/JS nạp trực tiếp và API mô phỏng, thử 149/150 ký tự, dấu câu, xóa, gạch đầu dòng, chặn xuất thiếu và xuất đủ trên trang ứng viên; chặn lưu ngắn trong Admin. Chưa kiểm tra production, Safari, bàn phím/IME trên thiết bị vật lý.
