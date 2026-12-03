# BTNT — một trang chính, dữ liệu dùng chung

1. Chạy `Thiet-lap-Admin.cmd` một lần để tạo tài khoản quản trị đầu tiên. Không có mật khẩu mặc định.
2. Chạy `Chay-BTNT.cmd` để khởi động máy chủ.
3. Mở **http://127.0.0.1:5001/index.html**, đăng nhập tài khoản. Menu phân hệ hiện đầu tiên; chọn phân hệ được cấp quyền để làm việc. Admin tạo tài khoản và cấp quyền tại giao diện Admin.

`frontend/index.html` là trang chính duy nhất. Mở file trực tiếp sẽ chuyển đến địa chỉ trên; máy chủ cần đang chạy. Trang đăng nhập giữ tại `frontend/login.html`. Các module JS trong frontend và API trong backend cùng phục vụ trang index; không có bản demo hoặc đăng nhập nhanh riêng.

## Cấu trúc

- `frontend/index.html`: giao diện chính; các module JS/CSS đi kèm trong `frontend/`, thư viện nội bộ tại `vendor/`.
- `backend/erp_api.mjs`: máy chủ loopback cổng 5001, đăng nhập, kiểm tra quyền và API cho các phân hệ.
- `database/erp.sqlite`: dữ liệu bảo dưỡng, sửa chữa, lốp, thanh toán liên quan và nhiên liệu; dữ liệu danh mục, kinh doanh, kho, mua hàng, tài chính, nhân sự tại bảng `app_shared_state`.
- `database/auth.sqlite`: tài khoản local, phiên cookie, phân quyền và nhật ký đăng nhập.
- `database/bootstrap.cjs`: nguồn khởi tạo dự phòng; khi đã có dữ liệu SQLite, bản dùng chung được ưu tiên.
- `database/recovered_browser_storage.json`: nguồn khôi phục đã đối chiếu. Chỉ khởi tạo các khóa chưa có trong database; không ghi đè dữ liệu đã cập nhật.
- `tools/`: build, phục hồi và kiểm tra; `backups/`: dữ liệu gốc và các phiên bản trước sửa; `docs/`: tài liệu vận hành.

## Lưu và đồng bộ

Giao diện ghi cache mã hóa trước, rồi gửi thay đổi qua API cùng nguồn tới SQLite. Trạng thái **Đã lưu / Đang chờ lưu / Cần đối chiếu dữ liệu** hiện ở góc dưới. Dữ liệu của tài khoản/trình duyệt khác được nạp từ cùng database khi mở hoặc tải lại index.

Các API kiểm tra quyền xem/tạo/sửa/duyệt, trạm được cấp, CSRF và revision. Hai phiên sửa cùng một bản sẽ nhận xung đột 409; bản chưa lưu được giữ trên máy. Nút trạng thái cho phép đối chiếu và chọn bản; bản trước lựa chọn được sao lưu mã hóa.

Cache cũ của tài khoản demo được giữ nguyên và được nhập vào phiên quản trị ALL khi tài khoản đó đăng nhập trên cùng trình duyệt. Tài khoản demo đã bị vô hiệu hóa, phiên và khóa truy cập nhanh đã bị thu hồi. Các file demo được chuyển vào bản sao riêng trong `backups/`, không còn là trang chạy.

## Vận hành

Node portable có sẵn trong `.node-runtime`. Developer: Node 24+, `npm ci`, `npm run build`. Runtime không cần npm hoặc CDN. Tracking vẫn chạy qua `run_tracking.ps1` và lịch Windows hiện có.

Backend chỉ lắng nghe trên `127.0.0.1`. Thư mục database, backup và thông tin Tracking không được phục vụ qua HTTP. Triển khai mạng cần cấu hình HTTPS và vận hành tương ứng; xem `docs/SECURITY_REVIEW.md`.
