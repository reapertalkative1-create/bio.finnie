# Cập nhật bản nháp và ảnh admin
- Lưu bản nháp bằng một lần bấm, không mật khẩu; lưu localStorage trong 24 giờ, không gửi máy chủ. Không dùng trên thiết bị dùng chung vì dữ liệu bản nháp không mã hóa. Bản nháp mật khẩu cũ không tự giải mã; lưu mới hoặc xóa sẽ thay thế/xóa bản cũ.
- Ảnh CV admin và ảnh chia sẻ mới đều che số điện thoại; dữ liệu điện thoại gốc vẫn giữ trong hồ sơ admin. Ảnh đã lưu trước cập nhật không tự thay đổi.
- PATCH: giải nén vào gốc repository finn-cv, cho ghi đè file trùng. Không thay đổi wrangler.toml hoặc cấu hình database. Commit các file cùng lúc để Cloudflare Builds chạy nếu đã kết nối. FULL có tên Worker cv theo repo main tại thời điểm kiểm tra; ưu tiên PATCH để giữ cấu hình đang chạy.
- Kiểm thử: npm test 36/36. Canvas render demo thực tế từ source, dữ liệu giả. Chưa kiểm thử end-to-end trên website vì trình duyệt môi trường chặn điều hướng URL; chưa deploy.
