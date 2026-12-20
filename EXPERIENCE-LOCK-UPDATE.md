# Bắt buộc ít nhất 2 kinh nghiệm làm việc

Nền: CREATE-CV-FINNIE-POSITIONS-FULL.zip.
- Khóa xóa kinh nghiệm 1 và 2 ở trang ứng viên và Admin; vẫn thêm/xóa mục từ thứ 3, tối đa 30 mục.
- Khi mở bản nháp hoặc hồ sơ có ít hơn 2 kinh nghiệm, bổ sung mục trống, giữ nguyên thông tin hiện có. Không tự tạo kinh nghiệm giả.
- Chặn xuất/lưu nếu thiếu mục hoặc thiếu thông tin bắt buộc. API kiểm tra lại số lượng và mô tả công việc (không chấp nhận chỉ có dấu đầu dòng).
- Hồ sơ/phiên bản lịch sử đã lưu không tự sửa. Nếu mở hồ sơ có 1 kinh nghiệm để chỉnh sửa, cần bổ sung kinh nghiệm thứ 2 trước khi lưu bản mới.
- Không cần migration. PATCH ghi đè vào bản POSITIONS; nếu source đã sửa thêm, so sánh trước khi ghi đè. Chưa deploy.
- npm test: 45/45. Bộ API test kiểm tra 0/1 mục, mục thứ 2 thiếu dữ liệu, mô tả chỉ có dấu gạch, và lưu hợp lệ.
