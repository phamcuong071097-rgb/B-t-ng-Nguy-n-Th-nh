# Module Thiết bị & Đội xe

> Bản sửa 30/11/2026: đã bảo toàn metadata SQLite và chỉnh sửa danh mục, dừng reset tự động, bổ sung sao lưu toàn module có SHA-256, quyền hồ sơ theo email/trạm và chặn điều phối khi thiếu hồ sơ. 24/24 test đạt. API chưa có nguồn tài khoản Admin được máy chủ xác thực; vẫn dùng cục bộ. Xem cập nhật trong review.


Tài liệu đối chiếu mã nguồn ngày 30/11/2026. Điểm mở ứng dụng là `demo.html`. Phạm vi gồm Danh mục, Hồ sơ pháp lý, Bảo dưỡng/Sửa chữa/Lốp và Nhiên liệu. Nhật trình và báo cáo CEO có liên quan nhưng chưa dùng chung hoàn toàn nguồn dữ liệu mới.

## Bộ tài liệu

| Tài liệu | Người đọc / nội dung |
|---|---|
| [Hướng dẫn sử dụng](docs/equipment/USER_GUIDE.md) | Nhập dữ liệu, thao tác hằng ngày, xử lý tình huống |
| [Kỹ thuật và vận hành](docs/equipment/TECHNICAL.md) | Nguồn dữ liệu, lưu trữ, API, sao lưu, chuyển máy |
| [Review hiện trạng](docs/equipment/REVIEW.md) | Phát hiện, mức ưu tiên, bằng chứng và giới hạn kiểm tra |
| [Bảo dưỡng](MAINTENANCE_README.md) | Quy trình chuyên sâu về kế hoạch, BOM, sửa chữa và lốp |
| [Nhiên liệu](FUEL_README.md) | Chỉ số, định mức và công thức đối chiếu |

## Bắt đầu

Mở `demo.html` để dùng dữ liệu lưu trong trình duyệt. Muốn sử dụng SQLite cục bộ, chạy tại thư mục dự án:

```powershell
node maintenance_api.mjs
```

Mở `http://127.0.0.1:5001/demo.html`. Máy chủ tự mở/tạo schema bảo dưỡng và nhiên liệu trong `maintenance.sqlite`. Môi trường review sử dụng Node.js v24.22.3 với `node:sqlite`. Đây là máy chủ trên máy cục bộ, chưa có xác thực API.

Danh mục và hồ sơ pháp lý vẫn lưu riêng trong trình duyệt; SQLite không phải bản sao đầy đủ của toàn module. Đọc hướng dẫn sao lưu trước khi đổi địa chỉ truy cập hoặc chuyển máy.

## Quy tắc dữ liệu quan trọng

- `ERP_DB` là đối tượng JavaScript được khởi tạo từ `erp_data.js`; dữ liệu đã lưu có thể thay thế dữ liệu khởi tạo.
- Dùng mã thiết bị `equipment.id` làm liên kết; biển số và tên chỉ để hiển thị.
- Km/giờ nhập tại **Nhiên liệu → Ghi chỉ số**; Bảo dưỡng đọc chỉ số hiện tại từ danh mục.
- Phiếu cấp lấy từ `ERP_DB.fuelIssues`/VT07. Chỉ số ghi trên phiếu cấp không thay cho mốc đồng hồ.
- Kinh doanh chỉ được đọc thông tin Thiết bị. Mọi thay đổi mã hoặc ghi ngược dữ liệu Thiết bị cần người dùng xác nhận trước.
- Các thủ tục reset tự động cũ đã dừng. Marker và dấu vết lịch sử được giữ; không xóa marker để thử migration lại trên dữ liệu thật.

Tài liệu mô tả chức năng hiện có, không xác nhận dữ liệu trên trình duyệt của người dùng đã đầy đủ. Đã sửa mã theo review; xem trạng thái và giới hạn trong tài liệu review.
