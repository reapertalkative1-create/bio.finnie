# Họ tên và vị trí ứng tuyển viết hoa
- Tự chuyển chữ hoa khi nhập hoặc dán; giữ dấu tiếng Việt và vị trí con trỏ, không can thiệp giá trị trong lúc IME đang ghép ký tự.
- Danh sách vị trí, dữ liệu bản nháp và dữ liệu gửi khi xuất CV dùng chữ hoa. Các trường khác giữ nguyên.
- Gói PATCH tích lũy từ bản LIVE-COLOR trước đó. Giải nén vào gốc repository nếu đang dùng cùng dòng source; kiểm tra git diff trước commit. Worker cv, cấu hình dữ liệu không đổi.
- Kiểm thử Node: 39/39. Chromium desktop/mobile: nhập, chọn vị trí, màu ô, sự kiện composition mô phỏng đạt; nạp trực tiếp HTML/CSS/JS với API và localStorage mô phỏng vì URL thử nghiệm bị môi trường chặn. Chưa thử bộ gõ/thiết bị vật lý hoặc production.
