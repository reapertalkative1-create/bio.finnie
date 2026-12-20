# Ảnh chân dung gốc trong Admin

- Từ CV mới: giữ nguyên byte ảnh ứng viên chọn (JPG/PNG/WEBP/GIF/BMP, tối đa 5 MiB), lưu cùng dữ liệu CV mã hóa. Ảnh CV vẫn dùng bản cắt riêng.
- Admin có nút Tải ảnh gốc, Chọn ảnh mới, ảnh xem trước không cắt. Thay ảnh chỉ có hiệu lực trong kho khi lưu chỉnh sửa.
- Bản nháp lưu ảnh gốc riêng trong IndexedDB, có hạn 24 giờ. Hồ sơ cũ chỉ lưu ảnh đã cắt không thể tải lại ảnh gốc nếu chưa từng lưu.
- Không cần migration mới nếu đã áp dụng migration của ADMIN-EDIT. Dung lượng R2/Drive tăng theo kích thước ảnh gốc và phiên bản trước.
- PATCH áp dụng cho ADMIN-PREFILL-FULL; sao lưu source trước khi ghi đè. Kiểm tra cấu hình Worker cv, giữ nguyên secrets và database.

## Kiểm thử
- Node 22.16: 40/40 test đạt, bao gồm lưu và chỉnh sửa ảnh gốc, từ chối ảnh không hợp lệ, khôi phục bản trước. D1/R2/Drive mô phỏng trong bộ test.
- Chromium thật: PC 1440×1000 và Mobile 390×844, nạp trực tiếp HTML/CSS/JS với API giả lập do chính sách chặn điều hướng URL. Kiểm tra ảnh không cắt, hộp chọn tệp, ảnh thay thế, payload lưu và byte của Blob tải xuống (chặn thao tác anchor để kiểm tra Blob, không xác minh hệ điều hành lưu file). Không lỗi JS trong thao tác đã kiểm tra.
- Chưa kiểm tra IndexedDB ảnh gốc bằng Chromium trên origin thật, chưa kiểm tra tải xuống vật lý trên điện thoại, chưa deploy hoặc kiểm tra production.
