# Cá bơi trên trình duyệt cũ

Trang chủ giữ chuyển động đầy đủ trên trình duyệt hỗ trợ. Nếu thiếu tính năng cần thiết, mã chính không chạy, máy báo bộ nhớ tối đa 2 GB hoặc ảnh động bị lỗi, trang tự chuyển sang chế độ nhẹ. Chế độ này dùng một bộ ảnh PNG gồm 13 loài, lấy từ các khung bơi và quay đầu có sẵn. Cá bơi theo làn với tốc độ riêng, tối đa khoảng 25 lần cập nhật mỗi giây. Không cần Canvas hay WebGL để hiển thị đàn cá ở chế độ nhẹ. Nếu mô hình Finnie không chạy, linh vật hiện bằng ảnh tĩnh.

## Cách thử

- Mở FINNIE-HR-TEST-CA-BOI.html trên máy cần kiểm tra. File chạy ngoại tuyến và luôn dùng chế độ nhẹ. Nút Tạm dừng và Cho cá bơi chỉ có trong bản thử.
- Trên trang chính, nếu hệ điều hành yêu cầu giảm chuyển động thì cá đứng yên. Trang CV vẫn ẩn cá khi cửa sổ hẹp dưới 990 px để ưu tiên biểu mẫu.
- Khi kiểm tra bằng công cụ nhà phát triển, phần tử html có thuộc tính data-swim="lite" nếu chế độ nhẹ đang hoạt động. Khi tải lại trang, trình duyệt sẽ chọn lại chế độ tự động.
- Cần cập nhật đồng thời thư mục public và bộ định tuyến trong src. Giữ nguyên cấu hình triển khai, khóa và dữ liệu hiện tại. File HTML thử riêng không cần đưa lên web.

## Kiểm tra mã nguồn

Chạy npm test sau khi cài các gói trong package-lock.json. Nhóm kiểm tra tests/ocean-lite.test.mjs xác minh chuyển động khi không có API đồ họa, kích thước ảnh và đường dẫn tài nguyên. Đã thử trên Chromium 141 bằng cách vô hiệu hóa từng nhóm tính năng. Phiên bản trình duyệt cụ thể trên máy cũ chưa được xác định.
