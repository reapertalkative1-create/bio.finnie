# Báo cáo kiểm thử trước triển khai

Nguồn nền: CREATE-CV-FINNIE-TELEGRAM-60S.zip. Node 22.16.0. Không deploy cloud, không truy cập tài khoản của người dùng.

## Kết quả
- `npm test`: 15/15 bài test pass. SQLite/Web Crypto chạy thật, R2 và Google Drive giả lập. Telegram, Gmail thực tế giả lập. Bao gồm mã hóa bản nháp, sai mật khẩu, hết hạn, FIFO 100/101/102, mất mạng/checksum sai/phản hồi thất lạc, phân quyền, CSRF, mã hóa, tên ảnh, QR và OTP Telegram, lưu session/config, gửi một photo+caption, sửa caption, cooldown 59/60s, bảo mật account/2FA/mã dự phòng, Gmail xác minh/reset, popup. Bổ sung kiểm thử Connector HTTP thật với provider giả, token sai bị chặn, hash 600.000 vòng khớp Node, và cloud-mode lưu hai ảnh qua archive, xem/tải/gửi ảnh cũ, staff gửi ảnh chia sẻ, đổi mật khẩu và xác minh email.
- HTTP Quick Local thật trên 127.0.0.1: đăng nhập, đọc security, lưu/xem/tải ảnh, đọc ảnh chia sẻ, xóa, chặn đọc private-data: pass. Dữ liệu test được xóa khỏi gói phân phối.
- Chromium: UI lưu nháp, Hủy/ESC, cửa sổ mật khẩu, tạo CV mới, xóa hồ sơ (Hủy/đóng/xác nhận), kiểm tra mobile, email setup/verify/reset, Telegram cooldown, chọn người nhận khác và tự mở khóa: pass. Các API giao diện được mô phỏng; không gửi dịch vụ thật.
- Chromium Canvas thực tế: render PNG 1024×1560, JPG 2048×3120, PNG 4096×6240; kiểm tra maskedModel che CCCD/Email/SĐT ở bản chia sẻ, giữ SĐT ở bản HR: pass. Dùng ảnh chân dung minh họa và thông tin giả.
- `node --check` toàn bộ JS/MJS ứng dụng, script và tests: pass.
- Npm registry không truy cập được trong môi trường này (EAI_AGAIN). Chưa cài được teleproto/Wrangler, chưa xác minh MTProto, SMTP thật, Windows, Cloudflare Workers runtime, quota/CPU, Google OAuth thật, GitHub auto deploy. Cần hoàn tất UAT trong DEPLOY.md trước production.

## Thay đổi chính
- Node Connector qua HTTPS + token bí mật (Telegram, SMTP, PBKDF2), không lộ token ở client; local adapter giữ nguyên. Connector phải chạy liên tục, single instance, ổ đĩa bền vững.
- Ảnh cloud lưu dạng gói mã hóa hai JPG trong cùng R2/Drive object, đọc tương thích ảnh cũ; metadata cloudShare trong phần mã hóa. Ảnh chia sẻ cũng được lưu khi staff xuất, không phải admin mới lưu. Không đưa blob lớn vào D1.
- Migration 0003_email cho online, Gmail qua Connector, tài khoản đổi mật khẩu 600.000 vòng qua Connector thay vì hạ độ mạnh.
- Lệnh preflight chỉ kiểm tra read-only cấu hình/HTTPS/Drive, không thay thế UAT thật.
- Bản này không di trú local → cloud; ảnh cũ thiếu bản chia sẻ cần xuất lại. Không có đảm bảo miễn phí 24/7. Không tuyên bố production-ready khi chưa kiểm chứng tài khoản thật.
