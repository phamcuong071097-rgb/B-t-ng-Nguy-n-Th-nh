# Trang chính và dữ liệu BTNT

- Trang ứng dụng duy nhất là `frontend/index.html`; không tạo lại `demo.html`, bản demo song song hoặc lối vào bỏ qua đăng nhập.
- Các module JavaScript mà index sử dụng nằm trong `frontend/`; API và kiểm tra quyền nằm trong `backend/`. Giữ cấu trúc module này khi chỉnh sửa trang chính.
- Dữ liệu nghiệp vụ dùng chung ở `database/erp.sqlite`: các bảng bảo dưỡng/nhiên liệu và `app_shared_state`. Tài khoản ở `database/auth.sqlite`.
- Cache trình duyệt là bản mã hóa theo tài khoản, không phải nguồn dữ liệu duy nhất. Không xóa cache hoặc reset database để xử lý lỗi đồng bộ.
- Khi thay đổi đường dẫn, cập nhật launcher, API, tài liệu và kiểm tra đăng nhập, scope, CSRF, phiên bản dữ liệu và khả năng đọc lại sau tải trang.
- Sao lưu trước khi thay dữ liệu. Các nguồn khôi phục và bản trước sửa nằm trong `backups/`; không phục vụ thư mục này qua HTTP.
