# FINNIE HR — CREATE-CV

Bộ source chuẩn bị triển khai website. Không hiển thị nhãn phiên bản trong giao diện.

- **Chạy thử Windows:** `MO_TOOL_LOCAL.cmd` (Node.js >=22.13, không npm install cho tạo CV). Xem README-LOCAL.md.
- **Triển khai website:** đọc DEPLOY.md trước khi cấu hình. Không chạy file HTML trực tiếp, không dùng GitHub Pages cho API.
- **Kiểm thử:** `npm test` không cần cài thư viện; xem TEST-REPORT.md. Các dịch vụ Cloudflare, Google, Telegram, SMTP thực tế chưa được xác thực trong môi trường phát triển này.

## Kiến trúc online
GitHub lưu source; Cloudflare Workers phục vụ HTML/CSS/JS và API; D1 giữ metadata; R2 giữ 100 hồ sơ mới; Google Drive giữ các hồ sơ cũ. Dịch vụ Node.js Connector xử lý MTProto Telegram cá nhân, Gmail SMTP, và PBKDF2 (600.000 vòng) qua HTTPS với secret riêng. Connector cần một máy chạy liên tục, không phải GitHub Pages hay Worker. Cloudflare và hosting Connector có thể phát sinh phí; không cam kết 0 đồng.

Ảnh CV nội bộ và ảnh chia sẻ đều che số điện thoại và Email/Telegram. Số điện thoại gốc vẫn lưu trong dữ liệu hồ sơ quản trị; ảnh đã lưu trước bản cập nhật không tự thay đổi. Khi Connector được cấu hình, ảnh chia sẻ JPG cũng lưu trong cùng object mã hóa AES-GCM của hồ sơ trên R2/Drive, không lưu blob lớn trong D1. Ảnh cũ vẫn đọc được; hồ sơ cũ không có ảnh chia sẻ cần xuất lại. File tải về dùng TÊN UV - TÊN HR - DD-MM-YYYY; caption Telegram mặc định dùng DD/MM/YYYY và chỉnh được. Gửi một photo kèm caption cho mỗi người nhận, xác nhận thủ công, chờ 60s mỗi cặp hồ sơ/username.

Không lưu dữ liệu thật hoặc bí mật vào GitHub. D1 giữ họ tên, vị trí, HR, chỉ mục tìm kiếm dạng văn bản; metadata liên hệ, ngày sinh, giới tính/quốc tịch và ảnh được mã hóa. Ảnh đầu vào do trình duyệt vẽ, API kiểm tra định dạng/metadata cơ bản, không chứng minh được ảnh từ client đã che thông tin. Chỉ cho người có quyền tạo hồ sơ; kiểm tra ảnh/caption trước khi chia sẻ. Không nhập thông tin nhạy cảm vào ô mô tả tự do.

**Không phải bản đã chứng nhận production-ready:** cần chạy checklist staging với dữ liệu giả trước khi dùng thật. Dữ liệu local, tài khoản, phiên Telegram và Gmail không tự chuyển lên online. Giữ bản local và khóa dữ liệu riêng.
