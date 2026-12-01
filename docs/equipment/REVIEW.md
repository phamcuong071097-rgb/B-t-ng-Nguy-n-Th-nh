# Review module Thiết bị

## Cập nhật sau sửa — 30/11/2026

- SQLite giữ mọi metadata ngoài collection, gồm marker reset và legacyBomImports; có kiểm thử round-trip.
- Render/khởi động không còn tự reset mốc, đồng hồ hoặc định mức. Metadata reset cũ được giữ để không làm đổi lịch sử đã xử lý.
- Migration danh mục sao lưu trước, giữ trường đã sửa theo mã và giữ thiết bị đã thêm, kể cả mã TB cũ.
- Hồ sơ pháp lý kiểm tra email + danh sách trạm được quản trị cấp; mặc định tài khoản không được cấp trạm không được sửa. Import dùng cùng kiểm tra. Cấu hình ngưỡng chỉ cho quản trị.
- Điều phối chặn cả hồ sơ bắt buộc thiếu/ngày hết hạn trống và hết hạn.
- Chi tiết Thiết bị của CEO đọc hồ sơ active và phiếu sửa chữa v2, cảnh báo quá hạn từ MaintenanceApp. Các báo cáo BC06 cũ và nhật trình chưa được chuyển thành một sổ nghiệp vụ mới.
- Danh mục có Sao lưu toàn bộ Thiết bị, Khôi phục Thiết bị, Cấp quyền trạm, Cho phép đồng bộ sau khôi phục. Backup có SHA-256, giữ localStorage và danh mục cùng file đính kèm/lịch sử; khôi phục xem trước, tải bản trước khôi phục, tạm dừng sync và đánh dấu dữ liệu cần đồng bộ.
- warningDays cấu hình được ở Cấu hình bảo dưỡng.
- Workflow test dùng FuelModule thật để ghi chỉ số và kiểm tra danh mục/Bảo dưỡng, dùng vị trí lốp và thao tác thay hiện hành. **24/24 test đạt**; inline script và các script thay đổi qua kiểm tra cú pháp.

Giới hạn còn lại: Admin hiện chỉ có vai trò/quyền client, không có nguồn tài khoản đăng nhập máy chủ để nối. Theo lựa chọn dùng tài khoản Admin nếu kết nối được, chưa tự tạo hệ đăng nhập mới. API vẫn cục bộ, bổ sung chặn Origin/Sec-Fetch-Site khác nguồn; đây không phải xác thực tài khoản backend. Không triển khai phân quyền backend bằng email do client tự gửi. Chưa kiểm thử trình duyệt trên dữ liệu thật.

Lệnh kiểm tra sau sửa: `node --test equipment_integrity.test.cjs maintenance_core.test.js maintenance_module.test.js maintenance_workflow.test.js maintenance_store.test.mjs maintenance_api.test.mjs fuel_core.test.cjs fuel_api.test.mjs`.

Phần dưới là bằng chứng review ban đầu, giữ để truy vết; trạng thái hiện tại xem mục cập nhật trên.


Ngày: 30/11/2026. Phạm vi: `demo.html`, `erp_data.js`, `legal_module.js`, `maintenance_core.js`, `maintenance_module.js`, API/store/schema bảo dưỡng và nhiên liệu, tài liệu và bộ test hiện có. Chỉ cập nhật tài liệu; chưa áp dụng các đề xuất sửa mã.

## Phát hiện ưu tiên

### P1 — SQLite không giữ đủ trạng thái đặt lại theo dõi bảo dưỡng

`maintenance_module.js:53` tạo `maintenanceTrackingResetVersion` và danh sách baseline/phiếu cũ phải bỏ qua; `trackedBaselines()` và `trackedCompletedOrders()` sử dụng các danh sách đó. `maintenance_store.mjs` chỉ ghi các collection đã khai báo, `settings`, `legacyLogs`; `read()` không phục hồi các trường reset này.

Khi tải state từ SQLite ở `syncNow()`, metadata reset có thể biến mất. Lần render tiếp theo có thể chạy lại reset và đưa các mốc hoặc phiếu đã hoàn thành sau lần reset trước vào danh sách bỏ qua. Hậu quả là cột mốc gần nhất/cảnh báo có thể khác trước đồng bộ. Đề xuất lưu và phục hồi đầy đủ metadata nghiệp vụ, kèm bài kiểm tra vòng ghi–đọc–render. Đây là phát hiện qua đọc mã, chưa tái hiện trên dữ liệu người dùng.

### P1 — Đổi phiên bản danh mục có thể mất các chỉnh sửa thiết bị hiện hữu

Trong `demo.html`, nhánh `equipmentDatasetVersion` khác bản đã lưu dùng danh mục từ file làm gốc, chỉ cộng thiết bị cũ có mã chưa tồn tại và loại mã `TB...` khỏi phần cộng. Các trường đã sửa trên mã tồn tại không được hợp nhất. Sau đó ghi lại `beton_equipment_master_v1`. Cùng hàm còn có nhánh đặt `odoInitial`/`odoCurrent` về 0 khi chưa có `beton_equipment_meter_reset_v1`.

Đề xuất xem trước thay đổi, sao lưu danh mục trước migration và quy định ưu tiên từng trường. Không đổi version hoặc xóa marker khi chưa sao lưu.

### P1 — Quyền hồ sơ pháp lý chưa giới hạn theo trạm của tài khoản

`legal_module.js:147`, `canEdit()` cho Kế Toán Trạm sửa khi thiết bị có `stationId`; điều kiện không so trạm thiết bị với trạm được cấp cho tài khoản. `openSettings()` không kiểm tra quyền tại hàm. Bảo dưỡng có kiểm tra vai trò ở nhiều thao tác nhưng API PUT state không xác thực người dùng hoặc vai trò và chấp nhận state do client gửi.

Đề xuất kiểm tra quyền theo hành động và trạm ở cả giao diện và máy chủ. API hiện bind `127.0.0.1`, vì vậy rủi ro mô hình nhiều người dùng chưa được giải quyết bằng cách mở cổng ra mạng.

### P2 — Hồ sơ thiếu không chặn điều phối

`LegalModule.dispatchCheck()` tại `legal_module.js:270` kiểm tra đăng kiểm, TNDS, phù hiệu. Hàm trả `missing` nhưng `allowed` chỉ phụ thuộc danh sách hết hạn. Xe chưa có hồ sơ hoặc thiếu ngày hết hạn có thể được phép. Đề xuất người dùng chốt rõ chính sách cảnh báo/chặn khi thiếu; không tự đổi chính sách trong review này.

### P2 — Báo cáo CEO còn đọc nguồn cũ

Nhánh `currentCEODetail === 'equipment'` trong `demo.html` đọc `db.documents`, `db.maintPlans`, `db.repairs`; giao diện mới lưu pháp lý tại `legalRecords`, bảo dưỡng/sửa chữa tại state v2. `persistEquipmentOperations()` cũng không bao gồm `legalRecords` hoặc `dailyLogs`. Không thể coi tổng quan CEO là số liệu đối chiếu của toàn bộ giao diện mới.

Đề xuất một lớp tổng hợp chung, đối chiếu danh sách quá hạn/đang sửa giữa các màn hình trước khi dùng báo cáo điều hành.

### P2 — Tài liệu cũ và bộ test workflow chưa theo cách nhập chỉ số mới

`maintenance_workflow.test.js:42` gọi `MaintenanceApp.saveMeter()`. Hàm hiện chỉ thông báo chuyển sang Nhiên liệu, nên test dừng tại đây. Điều này chưa chứng minh các bước tiếp theo của workflow còn đúng hoặc sai. Đề xuất cập nhật kịch bản đi qua FuelModule và kiểm tra giá trị truyền sang Bảo dưỡng; giữ các kịch bản hoàn thành phiếu, lốp và thanh toán.

### P2 — Sao lưu từng phân hệ chưa đủ để chuyển toàn module

Sao lưu JSON của Bảo dưỡng chỉ chứa state bảo dưỡng. Xuất pháp lý chỉ lấy hồ sơ active và không chứa file đính kèm/lịch sử đầy đủ. SQLite không chứa đầy đủ danh mục gốc, pháp lý và thiết lập trình duyệt. Đề xuất bổ sung gói sao lưu toàn module có manifest, phiên bản, checksum và chức năng phục hồi có xem trước.

## Kết quả kiểm tra

Đã chạy bằng Node.js v24.22.3:

```powershell
node --test maintenance_core.test.js maintenance_module.test.js maintenance_workflow.test.js maintenance_store.test.mjs maintenance_api.test.mjs fuel_core.test.cjs fuel_api.test.mjs
```

Kết quả: **20 test, 19 đạt, 1 lỗi** ở workflow do gọi phương thức nhập chỉ số cũ. Các test đạt bao gồm công thức, chỉ số lùi, chi phí, CSV, merge, khởi động module, BOM cũ, SQLite và chặn revision cũ. Không sửa test để làm kết quả xanh.

Chưa kiểm tra giao diện bằng trình duyệt, dữ liệu localStorage đang dùng thực tế, API GPS bên ngoài, email hoặc nhiều máy đồng thời. Không mở ứng dụng trên dữ liệu thật vì các bước khởi tạo có thể chạy migration/reset.

## Thứ tự sửa đề xuất

Ngoài các phát hiện trên, ngưỡng ngày bảo dưỡng hiện bị ép thành 15 ở load, calculateDue và saveSettings. Tài liệu đã mô tả đúng giới hạn này; nếu muốn cấu hình được thì cần sửa đồng thời các điểm đó. Đây là ghi nhận bổ sung, chưa áp dụng thay đổi.

1. Lưu đủ metadata reset khi ghi/đọc SQLite; bảo vệ migration danh mục.
2. Kiểm tra quyền theo trạm và hành động; thống nhất chính sách hồ sơ thiếu.
3. Đồng nhất nguồn báo cáo CEO, nhật trình và cảnh báo.
4. Bổ sung backup toàn module; cập nhật workflow test theo FuelModule.

Các mục này là đề xuất cần người dùng xác nhận trước khi sửa module Thiết bị.
