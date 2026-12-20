# FINNIE HR — Checklist triển khai online

**Nếu dùng Render Free, xem `RENDER-SETUP.md` trước.** Phần Connector bên dưới là hướng dẫn VPS/host có ổ đĩa bền vững và SMTP; không áp dụng nguyên văn cho Render Free.

**Chưa triển khai lên tài khoản thật.** Cần một môi trường staging riêng, dùng thông tin giả. Không đưa dữ liệu ứng viên thật vào khi còn mục FAIL hoặc chưa xác nhận. Các bước dưới dùng CLI, không yêu cầu sửa giao diện. Tài khoản Cloudflare Free có giới hạn CPU 10ms/lượt, có thể không đủ cho xử lý ảnh và nhiều thao tác; cần đo trên staging và cân nhắc Workers Paid (không hạ bảo mật để chạy Free). D1, R2, Drive và Node Connector có hạn mức/chi phí riêng.

## 1 — Cloudflare và source
- Giữ repository GitHub private, chỉ upload code. Không commit private-data, bridge.local.env, secrets.local.json, client_secret*.json, .dev.vars, node_modules, file backup. Nếu đã lộ secret, xử lý thu hồi/đổi secret theo từng dịch vụ; không đổi DATA_KEY khi chưa có kế hoạch chuyển mã hóa.
- Node.js >=22.13; mở terminal tại source. `npm test` chạy test trước; `npm install` cài Wrangler; `npx wrangler login`.
- Nếu chưa tạo tài nguyên: `npx wrangler d1 create finnie-hr-v6` và `npx wrangler r2 bucket create finnie-hr-v6-private`. Nếu đã tạo, dùng đúng tài nguyên hiện có, không tạo mới. Copy Database ID vào wrangler.toml; binding DB và CV_BUCKET phải đúng. R2 Standard, public URL tắt.
- `npx wrangler d1 migrations apply finnie-hr-v6 --remote` (0001, 0002, 0003_email). Đọc danh sách trước khi xác nhận. Sao lưu dữ liệu hiện có trước khi nâng cấp.
- `npm run secrets` tạo secrets.local.json và mật khẩu mạnh ngẫu nhiên finn/staff khi chưa có cấu hình. Giữ nguyên DATA_KEY nếu đã có kho; không dùng finn123 online. Cất khóa và mật khẩu riêng, không upload file secret. Nếu đã đổi admin qua giao diện, không dùng secret bootstrap để reset admin.

## 2 — Google Drive
- Dùng Gmail riêng. Tạo project Google Cloud, bật Drive API. OAuth consent: External với Gmail cá nhân, scope https://www.googleapis.com/auth/drive.file. Thêm test user, chuyển Production khi phù hợp (Testing thường có refresh token hết hạn 7 ngày). Tuân thủ yêu cầu xác minh Google.
- Tạo OAuth client Desktop app, tải JSON đặt tên client_secret_drive.json trong thư mục source; không commit.
- `npm run drive -- client_secret_drive.json` và xác thực trên chính máy chạy lệnh. Script dùng PKCE/loopback và tạo thư mục riêng mã hóa. Không bật chia sẻ công khai. Nếu đã có Drive, dùng lại đúng Gmail và OAuth client cũ.
- Luôn giữ 100 CV gần nhất mặc định; khi vượt ngưỡng, archive object chứa cả ảnh HR và ảnh chia sẻ. Xác minh ID, size và SHA-256 rồi cập nhật D1 trước khi xóa R2. Nếu Drive lỗi, giữ bản gốc; có thể tạm vượt 100. Cron chạy mỗi 5 phút; không bảo đảm chuyển tức thời. R2 ngưỡng dung lượng an toàn 1 GB mặc định, không phải giới hạn phí Cloudflare. Ảnh `.jpg.enc` là gói mã hóa (có thể chứa hai JPG), xem qua Admin, không mở trực tiếp trên Drive.

## 3 — Connector online (bắt buộc để đủ chức năng)
Dịch vụ Node.js riêng để dùng Telegram cá nhân, Gmail SMTP và băm mật khẩu 600.000 vòng trên cloud. Cloudflare Workers có giới hạn PBKDF2 có thể chặn đổi mật khẩu; không hạ số vòng. Connector nhận mật khẩu để tính hash, thông tin Gmail và ảnh chia sẻ qua HTTPS đã xác thực. Chỉ dùng máy chủ do bạn kiểm soát, không dùng dịch vụ trung gian không tin cậy. Cần chạy **một instance duy nhất**, có ổ đĩa bền vững và tự khởi động lại. Nếu Connector ngừng, đăng nhập và đổi mật khẩu online cũng bị ảnh hưởng. Có thể dùng VPS hoặc máy riêng có HTTPS/tunnel ổn định; máy riêng phải bật liên tục. Không mở Quick Local ra Internet. Không có địa chỉ hosting sẵn trong source.

1. Chuẩn bị hostname HTTPS của Connector (ví dụ connector.example.com), TLS hợp lệ, reverse proxy tới 127.0.0.1:8788. Chỉ mở HTTPS, chặn truy cập trực tiếp port 8788. Cài Node.js >=22.13. Nếu có VPS, cấu hình DNS và Caddy/Nginx theo tài liệu nhà cung cấp. Mẫu `deploy/Caddyfile.example` và `deploy/finnie-connector.service.example` tham khảo Linux; thay đường dẫn, user và hostname trước khi dùng. Không bật log nội dung request hoặc Authorization.
2. Trên máy cấu hình cloud, chạy `npm run bridge:setup -- https://connector.example.com` thay hostname thật. Script thêm BRIDGE_URL, BRIDGE_TOKEN vào secrets.local.json, tạo bridge.local.env chứa token dùng chung. Không đưa file lên GitHub. Truyền bridge.local.env bằng kênh bí mật tới Connector; có thể thiết lập cùng token trong biến môi trường host. **Không chuyển DATA_KEY cloud vào Connector**.
3. Trên máy Connector: lấy cùng source, cài `npm run bridge:install` trước khi mở kết nối Telegram (có Internet). `npm run bridge:local` chạy với bridge.local.env tại thư mục source, hoặc `npm run bridge` nếu env được thiết lập từ service manager. Đặt BRIDGE_DATA_DIR là thư mục ổ đĩa private bền vững (mặc định private-data/bridge); sao lưu nguyên thư mục và bridge-key.txt, không chạy nhiều tiến trình trên cùng kho. SMTP cần kết nối được smtp.gmail.com:465; Telegram cần outbound MTProto. Không ghi body/OTP/token vào log. Quản trị hệ thống có quyền đọc dữ liệu, phải kiểm soát truy cập máy chủ.
4. Kiểm tra proxy và TLS trước khi triển khai Worker: `npm run preflight` (trên máy có secrets.local.json). Lệnh kiểm tra format D1/R2, kết nối Drive, hash thử 600.000 vòng và Connector. Không gửi CV hoặc email. Không kiểm tra được D1/R2 thật, đăng nhập Telegram thật hay gửi SMTP thật ở bước này.
5. Nếu đổi token Connector, cập nhật cả Worker và Node trong cùng đợt bảo trì. Không xóa khóa dữ liệu hoặc thư mục phiên Telegram khi cập nhật.

## 4 — Deploy staging
- Tạo Worker/D1/R2 staging tách khỏi production nếu đã có dữ liệu. Đảm bảo binding/secret của môi trường test đúng và folder Drive test riêng; không dùng chung một kho thật để thử ngưỡng 2. Giữ tên Worker khớp cấu hình.
- `npx wrangler deploy --secrets-file secrets.local.json` hoặc, nếu CLI không hỗ trợ, deploy rồi `npx wrangler secret bulk secrets.local.json`. Không đưa URL công khai cho HR đến khi đã cấu hình xong. Nếu cập nhật secret sau đó dùng secret bulk; không commit secret.
- Mở URL HTTPS được cấp, đăng nhập admin bằng mật khẩu mạnh từ bước 1. Kiểm tra cookie Secure, không dùng mật khẩu local. Cấu hình Telegram trong Admin và Gmail theo GMAIL-SETUP.md sau khi deploy; cấu hình local không tự chuyển. Sử dụng API ID/Hash riêng của bạn, QR/mã điện thoại, lưu người nhận được phép. Gmail cần bật xác minh hai bước Google, tạo app password rồi xác minh email trong tab Khôi phục.
- Đổi mật khẩu admin, tạo mã khôi phục, bật 2FA. Lưu mã offline. Reset khẩn cấp chủ hệ thống: `node scripts/reset-admin.mjs --cloud` tạo admin-reset.local.sql, chạy `npx wrangler d1 execute finnie-hr-v6 --remote --file admin-reset.local.sql` với đúng database sau migration, xóa SQL an toàn sau khi dùng. Dùng mật khẩu ngẫu nhiên vừa in. Thao tác reset chủ máy chủ sẽ tắt 2FA và vô hiệu mã cũ. Giữ dữ liệu/khóa CV.

## 5 — UAT bắt buộc trước khi mở sử dụng thật
- [ ] Đăng nhập, đăng xuất, sai mật khẩu, tài khoản staff không đọc/sửa kho HR; thử mở URL ảnh khi không có session.
- [ ] Thử khôi phục mật khẩu qua Gmail đã thiết lập, mã một lần và đăng xuất phiên Admin cũ bằng tài khoản test. Đảm bảo mật khẩu mạnh hoạt động, theo dõi CPU Workers.
- [ ] Thử thiếu ảnh, họ tên, vị trí, ngày sinh, giới tính, quốc tịch, dân tộc, điện thoại, email/Telegram, tỉnh, Word/Excel và kinh nghiệm. Chọn Đại học/Cao đẳng để xác nhận năm/trường/chuyên ngành/xếp loại bắt buộc.
- [ ] Thử lưu/khôi phục bản nháp và sai mật khẩu; Hủy/ESC không ghi đè; tạo CV mới.
- [ ] Xuất PNG/JPG ở 1024/2048/4096, kiểm tra tên file, banner và độ dài bố cục. Ảnh chia sẻ che đủ 3 trường; ảnh HR chỉ giữ SĐT. Không nhập thông tin nhạy cảm vào mô tả tự do.
- [ ] Tìm kiếm, phân trang, xem CV, tải ảnh đúng tên, xóa sau xác nhận. Kiểm tra desktop/mobile.
- [ ] Trong staging rỗng, RECENT_LIMIT=2, deploy rồi tạo 3 CV test: 2 mới R2, 1 cũ Drive; xem/tải ảnh HR và gửi bản chia sẻ của CV cũ. Mô phỏng mất OAuth/quyền Drive, giữ nguyên R2; phục hồi quyền và thử lại. Đặt lại 100, commit config. Không tự chuyển ảnh đã archive về R2.
- [ ] Telegram thật: cấu hình API một lần, đăng nhập QR/mã, kiểm tra phiên giữ sau restart Connector; thêm/sửa/xóa người nhận, caption chỉnh được, mỗi người đúng một photo+caption. Gửi thử cho tài khoản đã đồng ý; xác nhận giây 59 bị chặn, giây 60 cho gửi lại. Nếu trạng thái chưa xác minh, kiểm tra Telegram trước khi gửi tiếp. Tuân thủ Flood Wait.
- [ ] Gmail thật: gửi mã xác minh, reset password, mã hết hạn/dùng một lần, giữ 2FA; kiểm tra spam, SMTP, rate limit.
- [ ] Kiểm tra quota, giám sát lỗi, sao lưu D1, object R2/Drive, DATA_KEY cloud, bridge-key.txt và thư mục bridge. Không lưu backup trên GitHub. Xác nhận quy trình lưu/xóa dữ liệu hợp lệ.
- [ ] Chỉ khi staging đạt mới triển khai production. Tách khóa, tài khoản, tài nguyên production/staging. Không đưa dữ liệu cá nhân thật lên trước khi xác nhận quyền và bảo mật.

## 6 — GitHub auto deploy
Chỉ bật sau lần deploy thành công. Workers & Pages → Worker → Settings/Builds → kết nối repository private → branch main, root thư mục có wrangler.toml, build `npm install`, deploy `npx wrangler deploy`. Migration phải chạy trước bản code cần schema mới. Secret runtime đã ở Worker; không thêm vào build log. Connector là một dịch vụ khác, cần cập nhật riêng khi thay đổi code. Không upload file dữ liệu local.

## Giới hạn và nguồn tham khảo
- Free Workers CPU 10ms; D1 giới hạn kích thước row/BLOB, nên cloud lưu cả hai ảnh ở object storage. Khả năng chạy thật, quota, CPU và giá chưa được xác nhận bằng tài khoản của bạn.
- Hình ảnh/metadata từ client chỉ được kiểm tra định dạng cơ bản; không có xác thực nội dung che ảnh trên server. D1 có tên/vị trí/HR dạng rõ để tìm kiếm. Không có di trú local → cloud tự động, backup hàng loạt, tự xóa theo thời hạn hay kho Drive xem ảnh trực tiếp. Bảo vệ quyền truy cập, sao lưu, và quy trình xử lý dữ liệu.
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/workers/runtime-apis/web-crypto/
- https://github.com/cloudflare/workerd/issues/1346
- https://developers.google.com/identity/protocols/oauth2/native-app
- https://docs.teleproto.dev/
