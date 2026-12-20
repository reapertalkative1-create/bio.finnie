# FINNIE HR — Tuyển dụng, CV & Typing

Một Worker Cloudflare, một tên miền và toàn bộ mã nguồn của hai ứng dụng cũ.

| URL | Chức năng |
| --- | --- |
| `/` | Trang chủ tuyển dụng FINNIE HR |
| `/cv` | Tạo CV, mẫu được chọn trong Admin (mặc định / Noel / Tết) |
| `/typing/` | Finnie Typing |
| `/admin` | Admin CV (giữ xác thực cũ) |
| `/login.html` | Đăng nhập CV |
| `/api/*` | API CV cũ |

## Cấu hình Cloudflare — bảo toàn dữ liệu

`wrangler.toml` sử dụng Worker mới tên `bio-finnie`, nhưng **giữ nguyên** các tài nguyên từ cấu hình finn-cv:

- D1 binding `DB`, database `finnie-hr-v6`, ID `7e76f994-1a95-4820-809e-622333445918`.
- R2 binding `CV_BUCKET`, bucket `finnie-hr-v6-private`.
- Giữ migrations, các tác vụ định kỳ, API, lưu trữ Google Drive và cầu nối Telegram/Gmail.

Không xóa, tạo lại hoặc reset D1/R2. Kiểm tra tài nguyên còn tồn tại trong đúng tài khoản Cloudflare trước khi triển khai. Nếu có database thứ hai, không bind hoặc thay ID tùy ý; cấu hình cũ chỉ dùng một D1 và một R2.

**Quan trọng:** Nếu Worker cũ đã bị xóa thì secrets của Worker không tự chuyển sang Worker mới. Cần khôi phục đúng **DATA_KEY cũ** (khóa giải mã hồ sơ), các verifier tài khoản và secrets tích hợp đã lưu trước đó. Không tạo DATA_KEY mới cho dữ liệu cũ. Không đưa secrets vào GitHub hoặc chia sẻ trong chat.

## Đăng nhập Admin với PBKDF2 600.000 vòng

Giữ nguyên tài khoản và mật khẩu đã lưu trong D1. Bản sửa này không cần migration, đặt lại mật khẩu hay đổi `DATA_KEY`. PBKDF2 dùng SHA-256, salt 16 byte và kết quả 32 byte như trước.

Với Workers Free, hãy dùng Connector Node.js do bạn quản lý để tránh vượt [giới hạn CPU](https://developers.cloudflare.com/workers/platform/limits/). Trong **Settings → Variables and Secrets** của Worker `bio-finnie`, kiểm tra hai secret dùng khi chạy.

- `BRIDGE_URL` là địa chỉ HTTPS gốc của dịch vụ Connector trên Render. Chỉ dùng dịch vụ của bạn vì Worker gửi mật khẩu đến đó để tính PBKDF2.
- `BRIDGE_TOKEN` là token 64 ký tự hex trùng với giá trị hiện có trên Render. Giữ kín token này.

Nếu dùng lưu trạng thái từ xa, `BRIDGE_STATE_URL` ở Render trỏ về Worker và không thay thế `BRIDGE_URL`. Xem [hướng dẫn Render](RENDER-SETUP.md).

Worker ưu tiên Connector đã cấu hình. Khi Connector trả lỗi, Worker từ chối yêu cầu. Nếu thiếu cấu hình Connector, Worker dùng Web Crypto. Khi Web Crypto từ chối 600.000 vòng, Worker thử `node:crypto`, sau đó dùng `@noble/hashes` nếu cả hai API cùng giới hạn. Tính trong Worker cần đủ CPU. Các bước này giữ nguyên số vòng của bản ghi.

## Chạy local

Yêu cầu Node.js >= 22.13.

```sh
npm ci
npm test
npm run local:setup
npm run local:wrangler
```

Cấu hình local dùng D1/R2 local riêng, không dùng dữ liệu production. Mở `http://127.0.0.1:8787/`.

## Triển khai thủ công

```sh
npm ci
npm test
npx wrangler login
npx wrangler d1 list
npx wrangler r2 bucket list
npx wrangler d1 migrations list finnie-hr-v6 --remote
npx wrangler deploy --dry-run
```

Trước khi deploy chính thức, sao lưu D1 và kiểm tra R2, khôi phục secrets nguyên gốc từ bản sao lưu riêng tư. Dùng `wrangler secret bulk` cho Worker mới theo hướng dẫn DEPLOY.md; không dùng script tạo khóa mới trên dữ liệu cũ. Chỉ áp dụng migration còn thiếu sau khi đã sao lưu và kiểm tra. Không chạy lệnh reset.

Sau khi đủ secrets và tài nguyên, chạy `npx wrangler deploy`. URL dự kiến phụ thuộc workers.dev subdomain của tài khoản; có thể gắn custom domain sau khi deploy. Việc push GitHub không tự tạo Worker nếu chưa liên kết Cloudflare Workers Builds.

## Nguồn & cấu trúc

- CV: mã nguồn từ finn-cv; Worker gốc `src/worker.mjs` vẫn nguyên hệ thống routes và scheduled.
- Typing: toàn bộ `public/` của finn-typing nằm trong `public/typing/`, tài liệu / kiểm thử gốc nằm trong `typing/`.
- Trang chủ: `public/home.html`, `home.css`, `home.js`, `home-hero.webp`.
- Router `src/unified-router.mjs` và entrypoint `src/unified-worker.mjs`.
- Danh sách vị trí trên trang chủ hiện là minh họa, không tự công bố tuyển dụng thật.
- Các hướng dẫn cũ trong `README-CV.md` và `DEPLOY.md` cần đọc cùng các đường dẫn/cấu hình mới ở trên.
