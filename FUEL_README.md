# Nhiên liệu và chỉ số thiết bị

> Cập nhật sau sửa: khởi động không còn tự vô hiệu định mức hoặc reset X001/X002. Reset thủ công vẫn có kiểm tra quyền. Khôi phục toàn module tạm dừng đồng bộ cho đến khi quản trị cho phép. Bộ tổng hợp mới 24/24 test đạt.


Đối chiếu mã ngày 30/11/2026. Xem [bộ tài liệu Thiết bị](EQUIPMENT_README.md), [hướng dẫn](docs/equipment/USER_GUIDE.md) và [vận hành](docs/equipment/TECHNICAL.md).

## Nhập dữ liệu

FuelModule dùng thiết bị/trạm/nhân sự từ ERP_DB, state beton_fuel_v1 và phiếu cấp ERP_DB.fuelIssues từ VT07 Vật tư & Kho. Chỉ số trên phiếu cấp không thay thế lịch sử đồng hồ.

Thanh thao tác có **Định mức nhiên liệu** và **Ghi chỉ số**. Admin ghi tay hoặc nhập CSV assetId,date,km,hours,reason, đúng đơn vị thiết bị. Mốc hợp lệ cập nhật equipment.odoCurrent để Bảo dưỡng đọc. Mốc lùi tạo bất thường, không tự ghi đè; kiểm tra chứng từ trước khi xác nhận.

Định mức có lịch sử hiệu lực theo thiết bị, có thể áp dụng cho nhóm loại. Mức mới kết thúc mức cũ vào ngày liền trước. Xe dùng L/100 km, máy dùng L/giờ. Không nhập 30 L/100 km thành 0,3 trong ô định mức.

## Công thức đối chiếu

| Chỉ tiêu | Quy tắc |
|---|---|
| Mốc đầu | Mốc hợp lệ trước kỳ; nếu thiếu dùng mốc đầu trong kỳ |
| Mức chạy | Mốc cuối hợp lệ trừ mốc đầu; cần hai mốc |
| Lít lý thuyết xe | Km chạy × định mức / 100 |
| Lít lý thuyết máy | Giờ chạy × định mức |
| Lít thực tế | Tổng phiếu hợp lệ trong kỳ; loại hủy/cần xác nhận/cần kiểm tra |
| Tiêu hao xe | Lít thực tế × 100 / km chạy |
| Tiêu hao máy | Lít thực tế / giờ chạy |
| Chênh lệch | Lít thực tế − lít lý thuyết |
| Tỷ lệ lệch | Chênh lệch / lít lý thuyết × 100% khi có mẫu số phù hợp |

Thiếu mốc/định mức hợp lệ thì lý thuyết để trống. Đổi mức giữa kỳ cần mốc tại ranh giới để tính từng đoạn; không tự nội suy. Chọn kỳ/trạm/loại/lái xe để xem tổng quan, ma trận 12 tháng, báo cáo, lịch sử định mức, phiếu cấp, chỉ số, bất thường và audit.

## Reset và chuyển đổi

Khởi động không còn tự reset chỉ số/định mức; hàng đợi reset tự động cũ được hủy mà không xóa bản ghi. Các marker lịch sử vẫn được giữ. Reset thủ công chỉ áp dụng khi quản trị chủ động thực hiện.

Admin có **Đặt lại chỉ số về 0** cho thiết bị đang chọn: vô hiệu mốc/bất thường cũ, đưa chỉ số danh mục về 0 và ghi audit. Sau reset, mốc đầu mới là baseline; cần mốc tiếp theo để tính mức chạy. Sao lưu trước thao tác này.

## SQLite và tích hợp

Mở file trực tiếp lưu trình duyệt. Chạy node maintenance_api.mjs để dùng SQLite chung với Bảo dưỡng; mở http://127.0.0.1:5001/demo.html. Máy chủ tự mở schema. Có thể chạy fuel_migrate.mjs để chuẩn bị riêng.

API GET health/state/equipment và PUT state dưới /api/fuel. PUT có baseRevision, trả 409 khi cũ. Dirty/baseRevision nhiên liệu độc lập với Bảo dưỡng. Khi xung đột, giữ local và đối chiếu hai phía; thao tác hợp nhất Bảo dưỡng không xử lý thay Nhiên liệu.

SQLite/JSON Bảo dưỡng không thay backup toàn module. Giữ state nhiên liệu, danh mục, marker cùng phiên bản mã. GPS chưa tự ghi đồng hồ; API GPS pháp lý chỉ cập nhật trạng thái truyền tín hiệu/thuê bao.

## Kiểm tra

```powershell
node --test fuel_core.test.cjs fuel_api.test.mjs
```

8 bài nhiên liệu trong review đạt. Bộ tổng hợp sau sửa có 24/24 bài đạt, workflow Bảo dưỡng đi qua FuelModule thật; xem [review](docs/equipment/REVIEW.md). Đã cập nhật mã và kiểm thử theo review.


## Báo cáo km theo ngày Tracking.vn

Nhận Tổng Km (cả Km lỗi) từ Tracking.vn. Báo cáo GPS lưu trong readings với gpsIndex riêng, km=null, tracking.provider="tracking.vn". Không thay đổi odoCurrent/odoUpdatedAt, không tham gia tính tiêu hao theo đồng hồ thủ công và không bị xóa khi đặt lại đồng hồ thủ công. Bản ghi Tracking cũ có km cũng được loại khỏi luồng đồng hồ thủ công.

Cột Chỉ số GPS = mốc GPS gần nhất trước ngày báo cáo + Tổng Km ngày. Lần đầu dùng mốc km thủ công gần nhất không sau ngày báo cáo, tiếp đến km hiện tại trong danh mục, cuối cùng 0. Lưu rõ nguồn mốc trong tracking.baselineSource/baselineKm. Ngày thiếu báo cáo không cộng thêm km. Không cộng lại bản ghi biển số/ngày; báo cáo đổi số hoặc bổ sung ngày trước một mốc GPS đã có phải đối chiếu. Biển số không khớp và thiết bị đo giờ vẫn cần đối chiếu.

Trong Nhiên liệu → Xem báo cáo Tracking đã nhận, hiển thị Tổng km ngày, Chỉ số GPS và Km hiện tại (thủ công). Nhập file HTML .xls từ Ghi chỉ số vẫn xem trước rồi xác nhận; dùng cùng quy tắc GPS tách riêng. Các cột GPS gốc và km lỗi giữ trong nguồn báo cáo, tổng km gồm lỗi là giá trị dùng để cộng.

Lịch Windows BTNT-Tracking-Daily chạy 06:00 giờ Việt Nam, lấy ngày hôm trước, có chạy bù khi mở máy muộn. Cần Windows đang đăng nhập và có Internet; có thể đóng Codex/Chrome. Tài khoản được Windows mã hóa trong .tracking-private. Đã kiểm tra đăng nhập, lấy đủ 101 dòng ngày 30/11/2026 và chạy thử Task Scheduler thành công ngày 01/12/2026. Lịch Codex cũ đã tạm dừng.

Worker phát hành tracking_inbox.json và tracking_inbox.js sau khi đối chiếu tổng và đủ trang. Demo kiểm tra hộp nhận khi mở và mỗi 5 phút trong phiên Admin. Chỉ số GPS tự lưu, km thủ công giữ nguyên. Khôi phục toàn module đang chờ sẽ tạm dừng nhận báo cáo. Xem docs/TRACKING_STANDALONE.md để thiết lập.
