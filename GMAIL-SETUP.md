# FINNIE — Quên mật khẩu qua Gmail

## Thiết lập một lần (online)
1. Bật Gmail API trong Google Cloud. Dùng OAuth client Desktop app riêng cho Gmail; cấp quyền `openid`, `email`, `https://www.googleapis.com/auth/gmail.send`. Nếu đang Testing, thêm Gmail của chủ hệ thống vào Test users. Không thay OAuth Drive. Tải JSON về máy và đặt tên `client_secret_gmail.json`.
2. Trong CMD ở thư mục source, chạy `npm run gmail:setup -- client_secret_gmail.json`. Chọn đúng Gmail mà chủ hệ thống sẽ dùng để khôi phục (không chọn email khác). Script xác minh email Google và tạo `gmail.secrets.local.json`.
3. Chạy `npx wrangler secret bulk gmail.secrets.local.json` để lưu 4 Gmail Secrets vào Worker đã triển khai. Cần giữ `GMAIL_API_ENABLED = "1"` trong wrangler.toml. Không phải đăng nhập Admin hay chạy `gmail:owner`. D1 phải có migration 0003_email như bản hiện tại.
4. Deploy source cập nhật lên Cloudflare. Không cần đổi cấu hình Render. Không upload bất kỳ file JSON chứa secret, .env, private-data, node_modules hoặc file SQL chứa thông tin xác thực. Không đổi DATA_KEY.

## Sử dụng
- Trang đăng nhập → Quên mật khẩu → nhập đúng Gmail đã chọn ở OAuth → Gửi mã qua Gmail → nhập mã 8 số, mật khẩu mới (tối thiểu 8 ký tự) và xác nhận → Đặt lại mật khẩu. Không nhập tên đăng nhập hoặc mật khẩu cũ. Tên đăng nhập hiện tại được trả về sau khi reset thành công.
- Online dùng chính Gmail trong secret GMAIL_SENDER, không phải email tùy ý do người truy cập nhập. Không dùng cấu hình email cũ trong D1 để quyết định người nhận online. Thay đổi Gmail OAuth sẽ thay đổi địa chỉ khôi phục; chỉ chủ hệ thống có quyền quản lý Worker mới được làm việc này.
- Worker gửi mã qua Gmail API. Khi đặt mật khẩu mới, hệ thống dùng PBKDF2 600.000 vòng. Với Workers Free, hãy [cấu hình Connector](README.md#đăng-nhập-admin-với-pbkdf2-600000-vòng) để tránh vượt giới hạn CPU. Mã một lần, hiệu lực 10 phút, gửi lại tối thiểu 60 giây, giới hạn số lần thử. Phản hồi gửi mã chung để không tiết lộ Gmail đăng ký; nếu thư không đến, kiểm tra Spam, Gmail API và Worker logs (chỉ ghi loại lỗi, không ghi mã/token).
- Menu Tài khoản & bảo mật và API mã dự phòng, tạo 2FA, đổi mật khẩu/username và đăng xuất hàng loạt đã bỏ. Nếu tài khoản đã bật 2FA trước đây, lần đăng nhập trước khi reset vẫn yêu cầu mã cũ; chỉ sau khi xác minh Gmail và reset thành công, 2FA cũ và mã dự phòng mới bị vô hiệu hóa. Phiên Admin cũ bị đăng xuất. Không xóa bảng dữ liệu hoặc thông tin CV.
- Local vẫn dùng SMTP với cấu hình Gmail đã thiết lập trước đây; form khôi phục cũng chỉ nhập Gmail. Các API thiết lập email local cũ còn được giữ cho tương thích, nhưng không còn menu cấu hình bảo mật trên giao diện. Không dùng SMTP online.
- Google OAuth External Testing có refresh token hết hạn sau 7 ngày đối với scope Gmail. Hoàn tất cấu hình Production khi đủ điều kiện, xác thực lại và cập nhật Gmail Secrets; quyền gmail.send có thể cần xác minh theo chính sách Google. Không cam kết token vĩnh viễn.

Kiểm thử: npm test. Gmail và Render thật cần kiểm thử riêng bằng dữ liệu giả. Các file cấu hình bí mật không nằm trong PATCH.
