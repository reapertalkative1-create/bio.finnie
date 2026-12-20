# FINNIE — Gửi mã khôi phục qua Google Apps Script

Bản vá chỉ đổi phương thức gửi email online. Giữ nguyên giao diện, dữ liệu, Telegram, Render, lịch 14 phút và Local SMTP. Không thay đổi OAuth Google Drive.

1. Apps Script Web App phải chạy với tư cách chủ Gmail, quyền truy cập Anyone, `doPost` xác thực `FINNIE_MAIL_TOKEN` từ Script Properties, chỉ gửi mã 8 chữ số đến Gmail khôi phục cố định và trả JSON `{ok:true}` nếu gửi thành công. Chạy `authorizeMail` để cấp quyền MailApp. Tạo token ngẫu nhiên 32 byte (64 ký tự hex) mới nếu đã lộ token.
2. Cập nhật các file trong PATCH vào source chính và GitHub; giữ nguyên `FINNIE_MAIL_PROVIDER = "apps-script"` trong `[vars]` của `wrangler.toml`.
3. Trong CMD ở source chính, chạy riêng từng lệnh `npx wrangler secret put FINNIE_MAIL_URL`, `npx wrangler secret put FINNIE_MAIL_TOKEN`, `npx wrangler secret put GMAIL_SENDER`. Dán lần lượt URL Web App `/exec`, token trùng hoàn toàn với Script Properties, và Gmail cố định trong code Apps Script. Không commit các giá trị bí mật. Không cần Gmail API OAuth; Google Drive OAuth giữ nguyên.
4. Sau khi Cloudflare triển khai source mới, mở Quên mật khẩu, nhập đúng Gmail, bấm gửi mã, kiểm tra Inbox/Spam. Mã có hiệu lực 10 phút, dùng một lần, gửi lại sau 60 giây. Đặt mật khẩu mới ít nhất 8 ký tự; bước đặt mật khẩu vẫn cần Render hoạt động. Không cần đăng nhập Admin hay mật khẩu cũ.
5. Nếu không nhận thư, xem Apps Script Nhật ký thực thi và Cloudflare Workers Logs; kiểm tra token, quyền MailApp và URL /exec. API công khai trả thông báo chung để tránh tiết lộ tài khoản. Không ghi OTP/token vào log. Không đổi DATA_KEY.

Kiểm thử tự động dùng mock; chưa xác nhận gửi email thật.
