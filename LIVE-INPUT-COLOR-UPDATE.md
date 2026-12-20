# Cập nhật màu ô nhập theo ký tự

- Khi nhập ký tự đầu tiên (không tính khoảng trắng), ô có nền xanh nhạt và viền xanh theo theme FINNIE. Mỗi sự kiện input cập nhật ngay, không đợi blur hay xuất CV. Xóa hết nội dung trở lại nền trắng.
- Áp dụng cho ô văn bản, textarea, vị trí tự nhập, học vấn và các lựa chọn danh sách. Giữ màu khi rời ô hoặc khôi phục bản nháp. Ô FINNIE khóa và ô vô hiệu hóa giữ giao diện cũ.
- Màu chỉ báo có nội dung; kiểm tra hợp lệ và thông báo lỗi vẫn giữ nguyên.
- Nền source: CREATE-CV-FINNIE-ADDRESS-FULL.zip, Worker cv. Không sửa backend, database hoặc secrets.
- Kiểm thử Node 22.16.0: 38/38. Chromium PC và Mobile: kiểm tra gõ, xóa từng ký tự, tiếng Việt, đổi cấp học, khôi phục nháp, tạo CV mới; không lỗi JS. HTML/CSS/JS thật được nạp trực tiếp; API và localStorage mô phỏng, chưa thử Cloudflare production hoặc điện thoại vật lý.
- PATCH tích lũy bao gồm bản ADDRESS-PATCH trước đó và các file cập nhật màu. Giải nén vào thư mục gốc repository (cùng cấp package.json). Kiểm tra diff, commit/push nhánh main nếu Cloudflare Builds đã cấu hình. Không cần migration.
