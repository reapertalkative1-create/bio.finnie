# Danh sách vị trí ứng tuyển mới

Nền: CREATE-CV-FINNIE-SMART-TEXT-FULL.zip. Thay danh sách cũ bằng đúng 41 vị trí duy nhất theo yêu cầu, giữ thứ tự, DESIGN chỉ xuất hiện một lần; giữ cách viết ĐAI LÍ và CSKH /FK. Giữ nhập tự do, tìm kiếm không dấu và tự viết hoa ở trang ứng viên; Admin dùng cùng danh sách gợi ý (datalist), vẫn giữ vị trí đã lưu của hồ sơ cũ. Không thay đổi backend, database hoặc cấu hình deploy.

PATCH: giải nén vào thư mục gốc source SMART-TEXT (cùng cấp public, tests, package.json), ghi đè các file trùng. Không cần migration mới. Nếu đang ở phiên bản khác, đối chiếu trước khi ghi đè hoặc dùng FULL.

Kiểm thử: Node 22.16.0, npm test 45/45. Chromium PC 1440x1000 và Mobile 390x844: mở danh sách đầy đủ 41 mục, lọc ADS BRAND, tìm không dấu hau can, chọn vị trí, nhập hoa, Admin nạp dữ liệu cũ và đủ 41 gợi ý; không lỗi JavaScript. Nạp HTML/CSS/JS trực tiếp và mô phỏng API. Chưa kiểm thử giao diện gợi ý native trên thiết bị vật lý hoặc lưu production. Không deploy.
