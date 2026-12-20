# Chạy local

1. Node.js >=22.13. Giải nén source, tắt server bản cũ.
2. Bấm đúp MO_TOOL_LOCAL.cmd. Admin: http://127.0.0.1:8787/admin. Tài khoản lần đầu finn / finn123 (chỉ local), hoặc tài khoản đã đổi nếu có dữ liệu cũ.
3. Không cần npm install, Wrangler, Cloudflare hoặc Google Drive để tạo CV. Telegram lần đầu cần Internet/npm; Gmail cần SMTP và mật khẩu ứng dụng. Giữ CMD mở.
4. Muốn giữ dữ liệu cũ: tắt cả hai server, sao lưu và sao chép nguyên private-data/fast-local/ từ bản trước; không ghi đè lên dữ liệu khác. Không tự xóa data-key.txt. Chỉ dùng dữ liệu giả để thử.
5. Quên tài khoản, mất mã khôi phục: tắt server, chạy `node scripts/reset-admin.mjs` tại thư mục source. Mật khẩu ngẫu nhiên mới in tại terminal; dữ liệu CV và khóa không đổi. Lưu mã khôi phục khi đăng nhập lại.

Local tách hoàn toàn khỏi cloud. Lưu bản nháp mã hóa trong trình duyệt 24h. Để bật Telegram: Admin → Kết nối Telegram, API ID/Hash từ my.telegram.org, chọn QR hoặc mã điện thoại. Lưu danh sách username đã được phép nhận CV; gửi thủ công từ chi tiết hồ sơ. Để bật Gmail: Tài khoản & bảo mật → Khôi phục → Cấu hình email; tạo mật khẩu ứng dụng Gmail (bật xác minh hai bước trước), xác minh mã gửi đến Gmail. Không chia sẻ OTP/mật khẩu hoặc phiên kết nối.

Chạy kiểm thử `npm test`. Nếu muốn chạy web online, đọc DEPLOY.md; không mở cổng của server Quick Local ra Internet.
