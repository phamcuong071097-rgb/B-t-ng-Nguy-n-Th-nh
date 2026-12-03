# Đồng bộ Tracking.vn độc lập trên Windows

Chạy `Thiet-lap-Tracking.cmd` trong thư mục ứng dụng. Bộ thiết lập dùng Python trên máy, môi trường `.tracking-runtime` và Chrome đã cài; không phụ thuộc Codex hoặc phiên Chrome đang mở.

1. Nhập tài khoản và mật khẩu Tracking.vn trực tiếp vào cửa sổ thiết lập. Mật khẩu không hiển thị khi nhập.
2. Bộ thiết lập lưu thông tin vào `.tracking-private/credentials.xml`. Windows mã hóa mật khẩu theo người dùng hiện tại. Không nhập mật khẩu vào chat, không chép file này sang máy khác để dùng.
3. Bộ chạy thử đăng nhập và lấy báo cáo ngày hôm trước. Chỉ khi thử thành công mới tạo tác vụ Windows `BTNT-Tracking-Daily`, chạy hằng ngày lúc 06:00 giờ Việt Nam.
4. Có thể đóng Codex và Chrome. Máy cần có Internet và tài khoản Windows đang đăng nhập; có thể khóa màn hình. Nếu máy tắt, tác vụ chạy bù khi máy hoạt động và điều kiện đăng nhập cho phép. Khi Windows đã đăng xuất, cấu hình hiện tại không chạy.

Bộ thu thập chọn tất cả phương tiện, đặt Từ/Đến bằng ngày hôm trước, bỏ gộp ngày, đọc đủ các trang và cột Tổng Km(cả Km lỗi). Giữ số thập phân và đối chiếu tổng trước khi phát hành `tracking_inbox.json`/`tracking_inbox.js`. Không dùng file Excel làm tròn để thay số chính xác trên web. Báo cáo đổi bố cục, lỗi đăng nhập hoặc CAPTCHA sẽ ghi lỗi và dừng lượt đó.

Ứng dụng Nhiên liệu nhận hộp dữ liệu khi mở bằng quyền Admin và mỗi 5 phút. Tracking cộng ODO theo mốc thủ công chuẩn gần nhất. Nhập tay hoặc CSV đặt lại mốc chuẩn, kể cả số thấp hơn. Không cộng km Tracking cùng ngày chốt thủ công; các ngày sau tiếp tục cộng. Chưa có mốc thì dùng km hiện tại gần nhất hoặc 0. Báo cáo GPS lưu riêng để đối chiếu, không cộng trùng. Biển số không khớp vẫn cần đối chiếu. Khi ứng dụng đóng, việc thu thập vẫn chạy, ODO trình duyệt cập nhật lúc mở lại.

## Theo dõi và cập nhật tài khoản

- Xem Task Scheduler → `BTNT-Tracking-Daily` để xem lần chạy và mã kết quả gần nhất.
- Xem `.tracking-private/status.json` để biết thành công, số dòng hoặc lỗi gần nhất. File không ghi mật khẩu/cookie.
- Chạy lại `Thiet-lap-Tracking.cmd` khi đổi mật khẩu. Bộ thiết lập kiểm tra lại trước khi cập nhật lịch.
- Có thể chạy ngay bằng `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File run_tracking.ps1`.
- Tác vụ Codex cũ đã được tạm dừng để chuyển sang cách chạy độc lập.

Đã kiểm tra bộ đọc báo cáo, giữ số thập phân, chống trùng và phát hành hộp dữ liệu bằng báo cáo thật đã đối chiếu. Đã xác nhận tài khoản đã lưu lấy đủ 101 dòng ngày 30/11/2026 và chạy thử Task Scheduler thành công ngày 01/12/2026.

Bộ thiết lập, tác vụ hằng ngày và bộ đọc tài khoản dùng RemoteSigned trong riêng tiến trình PowerShell của chương trình để chạy các script cục bộ. Không thay đổi CurrentUser/LocalMachine. Nếu tổ chức áp dụng Group Policy chặn script, cần quản trị hệ thống cho phép; không ghi đè chính sách đó.
