# Module Thiết bị & Đội xe

> Bản sửa 30/11/2026 được ghi trong tài liệu review. Luồng chạy hiện tại dùng đăng nhập và kiểm tra quyền tại backend; xem README.md cho kiến trúc mới.


Tài liệu chuyên đề Thiết bị, gồm Danh mục, Hồ sơ pháp lý, Bảo dưỡng/Sửa chữa/Lốp và Nhiên liệu. Điểm mở ứng dụng hiện tại là `frontend/index.html` qua máy chủ.

## Bộ tài liệu

| Tài liệu | Người đọc / nội dung |
|---|---|
| [Hướng dẫn sử dụng](docs/equipment/USER_GUIDE.md) | Nhập dữ liệu, thao tác hằng ngày, xử lý tình huống |
| [Kỹ thuật và vận hành](docs/equipment/TECHNICAL.md) | Nguồn dữ liệu, lưu trữ, API, sao lưu, chuyển máy |
| [Review hiện trạng](docs/equipment/REVIEW.md) | Phát hiện, mức ưu tiên, bằng chứng và giới hạn kiểm tra |
| [Bảo dưỡng](MAINTENANCE_README.md) | Quy trình chuyên sâu về kế hoạch, BOM, sửa chữa và lốp |
| [Nhiên liệu](FUEL_README.md) | Chỉ số, định mức và công thức đối chiếu |

## Bắt đầu

Tại thư mục dự án, chạy `Chay-BTNT.cmd` hoặc:

```powershell
node backend/erp_api.mjs
```

Mở `http://127.0.0.1:5001/index.html` và đăng nhập. Menu phân hệ hiện đầu tiên. Máy chủ dùng `database/erp.sqlite` cho dữ liệu nghiệp vụ và `database/auth.sqlite` cho tài khoản; yêu cầu Node.js 24 trở lên.

Cache trình duyệt được mã hóa theo tài khoản và đồng bộ với SQLite. Đọc hướng dẫn sao lưu trước khi đổi địa chỉ truy cập hoặc chuyển máy.

## Quy tắc dữ liệu quan trọng

- `ERP_DB` là đối tượng JavaScript được khởi tạo từ `erp_data.js`; dữ liệu đã lưu có thể thay thế dữ liệu khởi tạo.
- Dùng mã thiết bị `equipment.id` làm liên kết; biển số và tên chỉ để hiển thị.
- Km/giờ nhập tại **Nhiên liệu → Ghi chỉ số**; Bảo dưỡng đọc chỉ số hiện tại từ danh mục.
- Phiếu cấp lấy từ `ERP_DB.fuelIssues`/VT07. Chỉ số ghi trên phiếu cấp không thay cho mốc đồng hồ.
- Kinh doanh chỉ được đọc thông tin Thiết bị. Mọi thay đổi mã hoặc ghi ngược dữ liệu Thiết bị cần người dùng xác nhận trước.
- Các thủ tục reset tự động cũ đã dừng. Marker và dấu vết lịch sử được giữ; không xóa marker để thử migration lại trên dữ liệu thật.

Tài liệu mô tả chức năng hiện có, không xác nhận dữ liệu trên trình duyệt của người dùng đã đầy đủ. Đã sửa mã theo review; xem trạng thái và giới hạn trong tài liệu review.
