# Cập nhật chống lưu CV trùng – Google Drive

## Thay đổi
- Tạo HMAC-SHA256 từ metadata đã kiểm tra, ảnh JPG kho HR và ảnh chia sẻ (nếu có), trước khi mã hóa AES-GCM. Không dùng tên ứng viên hoặc checksum ciphertext để nhận diện trùng.
- D1 có unique index cho fingerprint của các hồ sơ chưa bị xóa, ngăn hai yêu cầu đồng thời tạo hai hồ sơ.
- Hồ sơ giống hệt đã lưu ở R2 hoặc Drive: trả HTTP 200, `duplicate: true` và ID cũ. Vẫn cho tải ảnh trên frontend. Hồ sơ mới: HTTP 201. Nếu hồ sơ trùng đang lưu dở: HTTP 409; không tạo bản thứ hai. Bản pending quá 1 giờ được dọn theo cơ chế cũ.
- Giữ nguyên cơ chế chuyển kho FIFO, ID Drive cố định qua các lần retry và xác minh checksum trước khi xóa R2. Không đổi cấu hình giới hạn 100 CV, Telegram, Gmail, Bridge, mã hóa hoặc UI bố cục.
- CV khác ảnh/metadata (kể cả ảnh chia sẻ) được xem là phiên bản khác. Không đối sánh gần đúng, không gộp theo tên, không tự xóa file Drive cũ. Fingerprint chỉ được tạo cho hồ sơ lưu sau bản cập nhật; hồ sơ trước đó có fingerprint NULL nên không được đối sánh theo nội dung. Giữ nguyên DATA_KEY và thông tin kết nối cũ.

## Cập nhật repository GitHub hiện có
1. Sao lưu source và D1. Giải nén ZIP PATCH vào thư mục gốc repository (cùng cấp `package.json`, `wrangler.toml`), cho phép ghi đè các file trùng. Hoặc dùng file `.patch` với `git apply` (chỉ chọn một cách).
2. Kiểm tra bằng Node.js >= 22.13:
   ```sh
   npm test
   ```
3. Commit và push lên GitHub:
   ```sh
   git add src/worker.mjs public/js/app.js scripts/fast-local.mjs migrations/0004_cv_dedup.sql tests/hybrid.test.mjs DRIVE-DEDUP-UPDATE.md
   git commit -m "Prevent duplicate CV archives on Google Drive"
   git push
   ```
4. **Bắt buộc áp dụng migration D1 trước khi deploy Worker mới**, đặc biệt nếu GitHub tự deploy. Từ thư mục source, xác nhận đang trỏ đúng D1 production trong wrangler.toml:
   ```sh
   npx wrangler d1 migrations apply finnie-hr-v6 --remote
   npm run deploy
   ```
   Nếu GitHub tự deploy khi push, hãy chạy migration trước bước push hoặc tạm dừng auto-deploy. Không cần chạy lại OAuth Drive, không tạo D1 mới, không đổi secrets. Nếu tên D1 đã được đổi, dùng tên hiện tại trong wrangler.toml. Không chạy migration bằng tay nhiều lần; Wrangler theo dõi migration đã áp dụng.

## Local
- `npm run local`: adapter SQLite tự áp dụng cột/index mới, giữ dữ liệu cũ.
- `npm run local:db`: áp dụng migration cho Wrangler local nếu sử dụng chế độ này.

## Kiểm thử
33/33 test đạt với Node.js 22.16.0. Có 2 test bổ sung cho lưu đồng thời, retry trước/sau chuyển Drive, mất phản hồi sau upload, CV thay đổi nội dung, xóa rồi lưu lại, và lỗi ghi R2/pending. Google Drive/R2/D1 được mô phỏng (SQLite thật trong bộ test); chưa truy cập tài khoản production.
