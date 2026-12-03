# Kiểm tra bảo mật BTNT — 01/12/2026

## Kết quả và thay đổi

| Hạng mục | Bản trước | Bản hiện tại |
|---|---|---|
| Đăng nhập | Giao diện chọn vai trò theo tên tài khoản | Tài khoản local trong SQLite, Admin tạo; loại bỏ luồng giả lập |
| Đọc dữ liệu | API GET chưa yêu cầu đăng nhập | Yêu cầu phiên hợp lệ, quyền xem và trạm được cấp |
| Ghi dữ liệu | Chỉ cần có phiên | Kiểm tra tạo/sửa/duyệt, phạm vi trạm, quyền cấu hình và chống ghi đè phiên bản |
| Tài khoản | Người đăng nhập có thể đọc danh sách | Chỉ Quản trị hệ thống quản lý; không trả hash/mật khẩu |
| Mật khẩu | scrypt N=16384 | scrypt N=32768,r=8,p=3, salt ngẫu nhiên 16 byte, tối thiểu 12 ký tự; so sánh timing-safe, API băm bất đồng bộ |
| Phiên | Bearer token trong sessionStorage | Token ngẫu nhiên 256 bit trong cookie HttpOnly, SameSite=Strict, host-only; server chỉ lưu SHA-256 của token |
| Hết hạn | Chưa kiểm thử đầy đủ | Tối đa 8 giờ; 30 phút không hoạt động; khóa/đổi vai trò/trạm/mật khẩu thu hồi phiên ngay |
| CSRF/nguồn | Kiểm tra Origin một phần | CSRF token theo phiên, kiểm tra Origin, Sec-Fetch-Site và Host; không bật CORS |
| Cache | Dữ liệu trình duyệt dùng chung dạng rõ | Namespace theo user/quyền và AES-256-GCM cho localStorage, state/backup IndexedDB mới; nonce ngẫu nhiên, AAD gắn khóa dữ liệu; khóa chỉ cấp qua phiên có quyền |
| Tệp riêng | Thư mục chưa phân định rõ | Chỉ phục vụ frontend; chặn backend/database/backup/credential, path traversal, symlink ngoài frontend, file kiểm thử |
| Nguồn dữ liệu | erp_data.js chứa toàn bộ dữ liệu | Dữ liệu nguồn chuyển vào database, xuất bootstrap theo quyền/trạm; không cấp lương/tài khoản ngân hàng ngoài quyền |
| CDN | Tailwind, Lucide và Google Fonts từ ngoài | CSS, icon, crypto lưu nội bộ; không gửi dữ liệu sang CDN khi chạy |
| Nhật ký | Chưa có nhật ký tài khoản | Ghi đăng nhập, đổi tài khoản/mật khẩu, khóa/mở khóa, thay quyền; Admin xem được; không ghi mật khẩu/token |
| Phân quyền giao diện | localStorage quyết định quyền | Giao diện đọc quyền từ phiên server; backend vẫn kiểm tra từng yêu cầu |
| Bảo vệ file Windows | Chưa có bước cấp ACL | Launcher/setup giới hạn database/backups/.tracking-private cho tài khoản Windows chạy dịch vụ và SYSTEM |

Không có mật khẩu mặc định. Tài khoản kiểm thử được tạo trong RAM của máy chủ thử cổng 5019, không đưa vào database thật. Admin đầu tiên được chính chủ nhập ở `Thiet-lap-Admin.cmd`. Các tài khoản tiếp theo tạo trên giao diện Admin. Khóa tài khoản dùng vô hiệu hóa, giữ lịch sử; không cho bỏ Admin cuối cùng.

## Kiểm tra đã thực hiện

- `node --test backend/security.test.mjs`: truy cập chưa đăng nhập, sửa quyền từ phía client, token giả, CSRF, Host/Origin giả, JSON prototype pollution, đọc ngoài trạm, giả trạm qua assetId, xóa ngoài trạm, phê duyệt trái quyền, sửa cấu hình chung, thu hồi/hết hạn phiên (kể cả đăng xuất khi bộ quyền đã thay đổi), brute force, SQL injection, chặn đường dẫn riêng.
- API SQLite Bảo dưỡng/Nhiên liệu: xác thực, dữ liệu vòng đọc/ghi, giữ GPS và chống ghi đè phiên bản.
- `tools/verify_security_browser.py` với `BTNT_SECURITY_TEST=1 node backend/browser_security_fixture.mjs`: tạo tài khoản và lưu phân quyền bằng UI, tự đổi mật khẩu, cookie HttpOnly/SameSite, raw cache localStorage/IndexedDB là ciphertext, đăng nhập tài khoản khác trạm, chặn đọc Admin và chặn giải mã cache khác tài khoản; không có lỗi JavaScript trong lần kiểm tra; máy chủ thử được dừng sau kiểm thử.
- `npm audit`: 0 lỗ hổng đã biết khi cài dependency; `npm audit --omit=dev`: 0. Không đồng nghĩa không có lỗ hổng chưa được công bố.
- Bộ thu thập Tracking: 5 kiểm tra Python và kiểm tra môi trường thành công sau khi chuyển file vào backend; lịch Windows vẫn gọi runner gốc, runner gọi đường dẫn backend mới.

## Giới hạn cần giữ rõ

1. Chỉ triển khai localhost, một máy. Cookie chưa có Secure trên HTTP loopback; nếu mở LAN/Internet phải triển khai TLS và bật cookie Secure, cấu hình proxy/Host hợp lệ. Không tự mở cổng/firewall.
2. Giao diện cũ còn inline event handlers, CSP còn `unsafe-inline`. Đã chặn nguồn/script/network bên ngoài, object/frame, nhưng đây chưa phải CSP nghiêm ngặt chống toàn bộ XSS. Cần tiếp tục chuyển handler sang addEventListener và rà soát sink HTML trước khi triển khai rộng.
3. SQLite và bootstrap trên ổ đĩa không phải database mã hóa; người có quyền Windows/administrator, malware hoặc toàn quyền máy chủ có thể đọc/chỉnh file. ACL đã được cấu hình trong launcher; cần bảo vệ bản sao, ổ đĩa và máy chủ. Mã hóa cache không thay thế quyền hệ điều hành.
4. Người được phép xem có thể chụp màn hình/xuất dữ liệu đã được cấp. Không hứa ngăn mọi hình thức sao chép của người có quyền.
5. Cache/bản sao cũ trước khi nâng cấp vẫn được giữ nguyên để tránh mất dữ liệu; cần xuất và chuyển bằng Admin theo README, bảo quản file xuất và các bản cũ riêng tư. Cache mới được mã hóa, không tuyên bố đã mã hóa ngược mọi bản sao lịch sử.
6. API dữ liệu dùng chung lưu JSON theo tập dữ liệu tại app_shared_state, có quyền/trạm và revision; không thay thế các ràng buộc nghiệp vụ chuyên biệt của Bảo dưỡng/Nhiên liệu. Các thay đổi chưa được máy chủ xác nhận còn trong outbox mã hóa; phải đối chiếu khi có 409, không coi cache chưa đồng bộ là giao dịch đã hoàn tất.
7. Đây là rà soát mã và kiểm thử trong workspace, không phải chứng nhận hoặc kiểm thử xâm nhập từ đơn vị độc lập. Bộ kiểm thử UI Kinh doanh có một số kỳ vọng cũ khác giao diện đang được sửa ở chat khác; không sửa nghiệp vụ đó trong đợt hardening này.

## Tham chiếu

- OWASP Password Storage: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Session Management: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP Authorization: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
## Cập nhật 02/12/2026 — index duy nhất và SQLite dùng chung

Trang chính là frontend/index.html. Đã vô hiệu hóa tài khoản hệ thống demo, thu hồi phiên và khóa truy cập nhanh; các endpoint cũ trả 410. File demo được chuyển vào backups riêng và không được phục vụ qua HTTP. Chỉ tài khoản local có thể đăng nhập.

Bảng app_shared_state trong erp.sqlite lưu các danh mục và phân hệ đang sử dụng cache; các bảng bảo dưỡng/nhiên liệu tiếp tục làm nguồn chính cho nghiệp vụ tương ứng. API /api/shared kiểm tra quyền module, create/edit/approve, scope trạm, cấu hình toàn hệ thống, CSRF và revision. App ghi cache mã hóa trước, giữ outbox khi offline/409; giao diện có trạng thái lưu và đối chiếu kèm bản sao trước lựa chọn. Không ghi đè bản mới hơn một cách im lặng.

Admin ALL có thể chuyển dữ liệu cache của tài khoản demo đã ngừng sang tài khoản local trên cùng trình duyệt. Chỉ cấp khóa đọc cache cũ cho Admin ALL; không bật lại phiên demo và không xóa cache cũ. Tài khoản thường không nhận khóa này hoặc bản khôi phục toàn hệ thống.

57 kiểm tra backend/storage/nghiệp vụ đạt trong lần kiểm tra trước triển khai. Kiểm tra Chrome trên bản sao database tại cổng 5020 xác minh đăng nhập bằng hai tài khoản, ghi/đọc qua SQLite giữa tài khoản và dữ liệu giữ sau tải lại. Giữ nguyên 134 thiết bị và 2.180 phiếu sửa chữa; không tạo bản ghi thử trong database thật.