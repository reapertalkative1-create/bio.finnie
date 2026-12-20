# Chỉnh sửa CV trong Admin – cập nhật từ ADDRESS-SELECT-ONLY-FULL

## Tính năng
- CV mới từ form lưu model đầy đủ và ảnh chân dung cùng hai ảnh xuất, mã hóa AES-GCM trong R2/Drive; không lưu bản rõ của model trong D1.
- Admin mở hồ sơ, chọn Chỉnh sửa CV, sửa dữ liệu, xem trước bằng cùng renderer, lưu tạo ảnh JPG đã che số điện thoại và Email/Telegram. Họ tên/vị trí viết hoa, HR FINNIE khóa. Địa chỉ trong Admin là chuỗi địa chỉ đã ghép để sửa lỗi trực tiếp.
- Cập nhật giữ nguyên ID và ngày tạo; không tạo hồ sơ mới. Đối chiếu phiên bản khi lưu. Ghi object mới rồi kiểm tra checksum trước khi đổi con trỏ trong DB. Khôi phục phiên bản trước bằng cách đổi lại con trỏ. Các phiên bản trước được giữ trong R2/Drive, tính vào dung lượng kho; xóa hồ sơ sẽ dọn cả lịch sử. Chưa tự giới hạn số bản lịch sử.
- Hồ sơ cũ không có model vẫn đọc được; khi sửa cần điền bổ sung thông tin còn thiếu và chọn ảnh chân dung. Không cần chuyển đổi nếu kho chưa có CV.

## TRIỂN KHAI – cần migration trước khi Worker mới chạy
1. Sao lưu source, kiểm tra đúng Worker `cv` và database `finnie-hr-v6` hiện tại; không đổi DATA_KEY, ID database, bucket hoặc thông tin kết nối.
2. PATCH này dành cho bản ADDRESS-SELECT-ONLY-FULL; giải nén vào thư mục gốc repo, ghi đè file trùng. FULL dùng khi cần toàn bộ source. Kiểm tra các sửa đổi khác trong repo trước khi thay file, không ghi đè bản mới hơn.
3. `npm test` (Node >=22.13).
4. Nếu deploy tự động qua Cloudflare Builds, trước khi push bản mới hãy đặt Deploy command: `npx wrangler d1 migrations apply finnie-hr-v6 --remote && npx wrangler deploy`. Giữ Build command `npm test`, NODE_VERSION 22, branch main. Token cần quyền ghi D1 và deploy Worker. Nếu thiếu quyền, chạy migration một lần từ source mới bằng Wrangler đã đăng nhập, sau đó giữ lệnh deploy tự động thông thường. Không tạo DB mới, không xóa dữ liệu. Wrangler theo dõi migration đã áp dụng; không chạy lại SQL ALTER thủ công. Lệnh migration sẽ áp dụng các migration chưa được áp dụng, cần kiểm tra danh sách.
5. Kiểm tra build thành công; tạo CV thử với dữ liệu giả, mở Admin, sửa, xem trước, lưu, tải ảnh và khôi phục trước khi nhận hồ sơ thật.

## Kiểm thử
- 40/40 Node tests, SQLite thật; R2 và Google Drive mô phỏng, có kiểm thử lưu model, quyền admin, sửa/khôi phục hồ sơ Drive, lỗi ghi ảnh, xung đột phiên bản, xóa lịch sử.
- Chromium thật PC/Mobile: nạp HTML/CSS/JS trực tiếp (điều hướng localhost bị chặn), API chuyển qua máy chủ Quick Local thật bằng test bridge; lưu model/ảnh thực tế vào SQLite/kho local. Sửa tên, tên trường, xem trước và lưu thành công. Ảnh minh họa render thật. Chưa xác minh Cloudflare, Drive, Telegram production hoặc điện thoại vật lý.
- Không chứa dữ liệu hoặc khóa local test trong ZIP. Không deploy hoặc push GitHub.
