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

Chạy `Chay-BTNT.cmd` hoặc `node backend/erp_api.mjs`, rồi mở `http://127.0.0.1:5001/index.html` và đăng nhập. Nhiên liệu dùng `database/erp.sqlite` chung với Bảo dưỡng. Có thể chạy `backend/fuel_migrate.mjs` để chuẩn bị schema riêng.

API GET health/state/equipment và PUT state dưới /api/fuel. PUT có baseRevision, trả 409 khi cũ. Dirty/baseRevision nhiên liệu độc lập với Bảo dưỡng. Khi xung đột, giữ local và đối chiếu hai phía; thao tác hợp nhất Bảo dưỡng không xử lý thay Nhiên liệu.

SQLite/JSON Bảo dưỡng không thay backup toàn module. Giữ state nhiên liệu, danh mục, marker cùng phiên bản mã. GPS chưa tự ghi đồng hồ; API GPS pháp lý chỉ cập nhật trạng thái truyền tín hiệu/thuê bao.

## Kiểm tra

```powershell
node --test fuel_core.test.cjs fuel_api.test.mjs
```

8 bài nhiên liệu trong review đạt. Bộ tổng hợp sau sửa có 24/24 bài đạt, workflow Bảo dưỡng đi qua FuelModule thật; xem [review](docs/equipment/REVIEW.md). Đã cập nhật mã và kiểm thử theo review.


## Báo cáo km theo ngày Tracking.vn và ODO chuẩn

Báo cáo lấy Tổng Km (cả Km lỗi). Từng dòng GPS lưu trong readings với gpsIndex, km=null, tracking.provider="tracking.vn"; báo cáo gốc và các mốc nhập tay vẫn được giữ riêng để đối chiếu.

ODO danh mục dùng chung với Bảo dưỡng: mốc thủ công hợp lệ gần nhất + tổng km Tracking của các ngày sau ngày chốt mốc. Nhập thủ công (hoặc CSV) đặt lại mốc chuẩn, kể cả số thấp hơn ODO đang có. Ngày ghi mốc thủ công chốt theo số người dùng nhập, không cộng GPS cùng ngày; GPS các ngày tiếp theo tiếp tục cộng bình thường. Có thể nhập mốc quá khứ: các ngày Tracking sau mốc sẽ được cộng để ra ODO hiện tại. Đặt về 0 tạo mốc chuẩn 0 và giữ lịch sử GPS.

Khi chưa có mốc thủ công, dùng mốc ban đầu đã lưu kèm dòng GPS đầu tiên; nếu chưa có dữ liệu dùng km hiện tại hoặc 0. Không dùng lại ODO đã cộng GPS làm mốc mỗi lần nhận báo cáo. Ngày thiếu không cộng thêm km. Nhận lại cùng biển số/ngày không cộng trùng; tổng km khác hoặc bổ sung ngày trước mốc GPS đã có vẫn cần đối chiếu. Biển số không khớp và thiết bị đo giờ cần đối chiếu, không lấy giờ GPS làm giờ động cơ.

Nhiên liệu → Xem báo cáo Tracking đã nhận có Tổng km ngày, Chỉ số GPS và ODO hiện tại. Các phép tính tiêu hao theo lịch sử mốc thủ công vẫn tách khỏi dòng GPS gốc.

Lịch Windows BTNT-Tracking-Daily chạy 06:00 giờ Việt Nam, lấy ngày hôm trước, có chạy bù khi mở máy muộn. Cần Windows đang đăng nhập và có Internet; có thể đóng Codex/Chrome. Tài khoản được Windows mã hóa trong .tracking-private. Đã kiểm tra báo cáo 101 dòng ngày 30/11/2026 và Task Scheduler thành công ngày 01/12/2026. Lịch Codex cũ đã tạm dừng.

Worker phát hành tracking_inbox.json/js sau khi đối chiếu đủ trang và tổng km. Demo nhận khi mở và mỗi 5 phút trong phiên Admin. Khôi phục toàn module đang chờ sẽ tạm dừng nhận. Xem docs/TRACKING_STANDALONE.md.
