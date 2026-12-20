# Admin — Ngoại ngữ
- Thay textarea Ngoại ngữ bằng danh sách nhiều lựa chọn, dùng APP_DATA.languages như trang tạo CV. Hiện sẵn dữ liệu đã lưu, bỏ chọn bằng dấu ×, cho phép bỏ trống; các giá trị cũ ngoài danh sách vẫn được giữ cho hồ sơ đó.
- Không sửa trang ứng viên, cơ sở dữ liệu, cấu hình cloud hoặc Gmail.
- Cập nhật từ EDUCATION-UPPERCASE. Không cần migration mới. Các script/CSS Admin được đổi revision để tránh cache.
- Kiểm thử: npm test 48/48, thêm kiểm tra lưu và khôi phục ngoại ngữ vào bài kiểm thử tích hợp SQLite hiện có. Chromium 1440×900, 390×844, 320×640 với source thật và API mô phỏng đã kiểm tra điền sẵn, chọn nhiều, bỏ chọn, lưu, mở lại, bỏ trống và khóa hồ sơ legacy. Điều hướng URL test bị chặn, nên nạp trực tiếp HTML/CSS/JS. Chưa kiểm thử production/điện thoại vật lý.
