# Cập nhật bố cục CV

- Bỏ Mục tiêu nghề nghiệp, Sở thích, CCCD/Hộ chiếu, Tình trạng hôn nhân trong biểu mẫu và ảnh CV mới. Không lưu CCCD/Hộ chiếu vào metadata mới; không hiển thị trường này trong Admin. Không xóa dữ liệu hoặc ảnh đã lưu trước đó.
- Mặc định 2 kinh nghiệm khi mở biểu mẫu hoặc tạo CV mới. Có thể thêm/xóa; tối thiểu 1 công ty vẫn là quy tắc cũ. Bản nháp cũ giữ số kinh nghiệm đã lưu; các trường đã bỏ không được phục hồi.
- 4 bước: Cá nhân, Địa chỉ, Học vấn & kỹ năng, Kinh nghiệm & HR. Ảnh chân dung cạnh thông tin cá nhân, học vấn thành khối ngang, kinh nghiệm tiếp theo và kỹ năng/ngôn ngữ ở dưới.
- Giữ nguyên cơ chế xuất ảnh, che thông tin liên hệ, phân quyền, Telegram, Gmail, Render, Cloudflare và Drive. Không cần migration hay thay đổi Secrets.
- 28/28 kiểm thử Node đạt (26 kiểm thử hiện có, 2 kiểm thử mới về cấu trúc biểu mẫu và Canvas với context giả lập). Không kiểm thử trình duyệt thực tế vì môi trường chặn điều hướng; chưa kiểm thử dịch vụ online.
- PATCH dựa trên CREATE-CV-FINNIE-FULL.zip gần nhất. Giải nén đè vào source hiện tại; chỉ upload nội dung PATCH lên GitHub. FULL dùng lưu trữ sạch, không ghi đè/xóa file bí mật trên máy.
