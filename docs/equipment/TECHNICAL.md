# Kỹ thuật và vận hành Thiết bị

> Cập nhật sau sửa: không còn reset tự động khi render/khởi động; migration danh mục giữ bản sửa theo mã và sao lưu trước. SQLite giữ metadata ngoài collection. Admin hiện chưa có tài khoản xác thực máy chủ để kết nối; quyền trạm trên UI theo email được quản trị cấp, API cục bộ thêm Origin/Sec-Fetch-Site guard, chưa phải phân quyền backend.


Đối chiếu mã ngày 30/11/2026. Xem [review](REVIEW.md) trước khi thay dữ liệu vận hành. Các script mới thay một số handler giao diện cũ trong `demo.html`; không coi mọi hàm legacy trong HTML là luồng đang chạy.

## Nguồn và quan hệ dữ liệu

Định dạng mã mới và cơ chế ánh xạ/sao lưu được mô tả tại [README Bảo dưỡng](../../MAINTENANCE_README.md). `equipment_codes.js` phải nạp ngay sau erp_data.js. Nó giữ alias theo legacyAssetId, chuyển khóa tham chiếu khi đọc cache; MaintenanceApp chuyển mã phiếu và lưu IndexedDB trước khi cho phép thao tác. `equipment_reference_migration.mjs` chạy bên trong giao dịch SQLite của cả hai store, cập nhật asset_id/payload/metadata và loại khóa tham chiếu cũ sau khi chuyển liên kết. Không sửa các tệp backup cũ.

```mermaid
flowchart LR
  Seed[erp_data.js] --> ERP[ERP_DB]
  Catalog[Danh mục trong demo.html] <--> ERP
  Legal[LegalModule] --> LP[localStorage pháp lý]
  Legal --> ERP
  Fuel[FuelModule] --> FP[localStorage nhiên liệu]
  Fuel --> ERP
  ERP --> Maint[MaintenanceApp]
  Maint --> MP[IndexedDB bảo dưỡng]
  MP <--> API[maintenance_api.mjs]
  FP <--> API
  API <--> SQL[maintenance.sqlite]
```

Mũi tên thể hiện luồng đọc/ghi, không bảo đảm mọi trường đều đồng bộ. SQLite giữ bảng tham chiếu thiết bị để có khóa ngoại, không giữ đầy đủ danh mục gốc hoặc hồ sơ pháp lý.

| Vùng | Nguồn chính | Khóa / nội dung |
|---|---|---|
| Danh mục | ERP_DB.equipment và cache | id, plate/name, type, stationId, unit, odoCurrent, axleCount, thông số và tài chính |
| Trạm / nhân sự | ERP_DB.stations / employees | id trạm, code nhân viên |
| Pháp lý | beton_legal_records_v1 | assetId, type, fields, expiryDate, active, supersedes, attachment, costEventId |
| Bảo dưỡng | IndexedDB btnt-maintenance-v2 / kv / state | plans, boms, baselines, readings, anomalies, workOrders, repairRequests, paymentRequests, tires, tireEvents, alerts, audit |
| Nhiên liệu | beton_fuel_v1 và ERP_DB.fuelIssues | Định mức, phiếu cấp VT07, chỉ số, bất thường, audit |
| Báo cáo cũ | documents, maintPlans, equipmentCosts, dailyLogs | Chưa phản ánh đầy đủ state mới |

Kế hoạch gắn assetId hoặc equipmentType; baseline gắn assetId + planId; BOM có phiên bản theo planId; phiếu bảo dưỡng chụp bomId/bomVersion; sửa chữa gắn assetId; sự kiện lốp gắn assetId/tireId; đề nghị thanh toán gắn phiếu nguồn. Không phải mọi liên kết ngoài SQLite đều có khóa ngoại vật lý.

Admin → Danh mục trạm dùng chung `ERP_DB.stations` với Thiết bị; lưu vào `beton_station_master_v1`. Danh sách `STATIONS` và `beton_stations_cache` phục vụ giao diện, được cập nhật theo danh mục này. Khóa Admin cũ `beton_admin_plants_v1` được giữ để đối chiếu, không còn dùng để đọc/ghi danh mục. Dữ liệu Thiết bị được ưu tiên theo yêu cầu, không tự trộn bản Admin cũ. Khi nạp cache, danh sách đã lưu là danh sách đầy đủ để giữ trạm thêm mới và không hồi sinh trạm đã xóa.

Sửa trực tiếp trong Admin cập nhật tên, địa chỉ, công suất và trạng thái dùng chung, giữ các trường mở rộng khác. Bộ lọc Bảo dưỡng cập nhật khi render và giữ trạm đang chọn nếu còn tồn tại. Danh sách trạm bê tông không gồm đơn vị Văn phòng. Trạm đang có thiết bị/chứng từ tham chiếu bị chặn xóa; dùng trạng thái ngừng hoạt động để giữ lịch sử.

## Khóa trình duyệt

| Khóa | Công dụng |
|---|---|
| beton_equipment_master_v1 | Danh mục đã lưu |
| beton_equipment_operations_v1 | documents, maintPlans, repairOrders, fuelIssues, equipmentCosts |
| beton_equipment_dataset_version | Marker migration danh mục |
| beton_equipment_meter_reset_v1 | Marker reset đồng hồ một lần |
| beton_station_master_v1, beton_stations_cache | Cache trạm |
| beton_fleet_cache, beton_fleet_cache_v2, beton_machines_cache | Cache danh mục giao diện cũ |
| beton_legal_records_v1, beton_legal_settings_v1 | Hồ sơ và ngưỡng pháp lý |
| beton_gps_api_url | URL API trạng thái GPS |
| beton_maintenance_v2 | Nguồn migration cũ; gỡ sau khi sao lưu và đối chiếu thành công trong IndexedDB |
| beton_maintenance_v1_backup | Dữ liệu nguồn khi chuyển đổi |
| beton_maintenance_api_url | URL máy chủ |
| beton_maintenance_remote_revision, beton_maintenance_sync_dirty | Metadata cũ; phiên bản IndexedDB dùng khóa meta trong kv |
| beton_maintenance_pre_import_backup, beton_maintenance_pre_merge_backup | Bản trước nhập/hợp nhất |
| beton_fuel_v1 | State Nhiên liệu |
| beton_fuel_sync_dirty, beton_fuel_sync_base_revision | Điều khiển đồng bộ nhiên liệu |
| beton_fuel_reset_norms_x001_x002_v1, beton_fuel_reset_pending_v1 | Marker reset và chờ đồng bộ |

Đây là các khóa chính, không phải toàn bộ localStorage. Không xóa marker để thử migration trên dữ liệu thật. file://, localhost và 127.0.0.1 không được coi là cùng vùng lưu trữ.

### IndexedDB cho Bảo dưỡng, Sửa chữa và Lốp

`maintenance_storage.js` mở database `btnt-maintenance-v2`, schema version 1, object store `kv`. Khóa `state` chứa state nghiệp vụ version 2; `meta` chứa version ghi, dirty và remoteRevision; `backup:*` giữ bản chuyển đổi/khôi phục. Ghi state, metadata và backup trong cùng giao dịch. Cache chỉ thay sau transaction complete. Ghi thất bại giữ bản đã lưu; version không khớp hoặc thông báo tab khác thay đổi sẽ yêu cầu tải lại.

Lần đầu tự chuyển localStorage v2, giữ `backup:localStorage_v2`, đọc đối chiếu rồi gỡ riêng khóa nguồn đã xác minh. Các khóa backup cũ và dữ liệu phân hệ khác được giữ nguyên. Nếu cả hai nguồn khác nhau hoặc nguồn lỗi JSON, chặn khởi tạo thay vì ghi đè. Đóng các tab phiên bản cũ và tải lại tại đúng URL đang dùng. Bộ lọc và URL API vẫn là cấu hình nhỏ trong localStorage.

`equipment_integrity.js` xuất/khôi phục snapshot Bảo dưỡng qua adapter IndexedDB; `sales_module.js` đọc snapshot đã commit để kiểm tra thiết bị. Các thao tác chờ `MaintenanceApp.ready`. IndexedDB vẫn chịu dung lượng đĩa/quota và có thể mất khi xóa dữ liệu trang web; duy trì JSON và SQLite để sao lưu.

Kiểm thử adapter: `node --test maintenance_storage.test.cjs maintenance_repair_history.test.cjs`. Trang `maintenance_storage_browser.test.html` kiểm tra IndexedDB thật bằng database thử riêng, gồm chuyển đổi, dữ liệu hơn 6 MiB, mở lại và xung đột; không đọc database nghiệp vụ.

## Khởi chạy và API

Môi trường review: Node.js v24.22.3 có node:sqlite. Chạy tại thư mục dự án:

```powershell
node maintenance_api.mjs
```

Truy cập `http://127.0.0.1:5001/demo.html`. Máy chủ tự mở/tạo hai schema trong maintenance.sqlite. Có thể chạy riêng maintenance_migrate.mjs và fuel_migrate.mjs khi chuẩn bị môi trường. BTNT_MAINTENANCE_PORT đổi cổng; BTNT_MAINTENANCE_DB đổi đường dẫn DB. Frontend tự nhận API cùng origin tại cổng 5001; đổi cổng cần cấu hình URL tương ứng.

| Endpoint | Nội dung |
|---|---|
| GET /api/maintenance/health | Trạng thái/revision |
| GET /api/maintenance/state | revision và state |
| PUT /api/maintenance/state | baseRevision, state(version=2), assets |
| GET /api/maintenance/equipment?page=1&limit=25&station=T01 | Tham chiếu thiết bị phân trang |
| GET /api/fuel/health | Trạng thái nhiên liệu |
| GET /api/fuel/state | revision/state nhiên liệu |
| PUT /api/fuel/state | baseRevision, state, assets |
| GET /api/fuel/equipment?page=1&limit=25&station=T01 | Tham chiếu nhiên liệu |

PUT trả 409 nếu revision cũ. Body tối đa 10 MB. API bind 127.0.0.1, chưa xác thực/phân quyền backend hoặc upload file riêng. Không mở ra mạng nhiều người dùng như một hệ thống đã có phân quyền.

Bảo dưỡng lưu local trước, sau đó gửi snapshot. Khi xung đột, hợp nhất theo mã và updatedAt; bằng thời điểm chọn local. Đây không phải ghép từng trường. Nhiên liệu có dirty/baseRevision riêng; hợp nhất Bảo dưỡng không xử lý thay Nhiên liệu.

## Sao lưu, chuyển máy và khôi phục

Trong Danh mục, dùng **Sao lưu toàn bộ Thiết bị**. Tệp JSON version 1 có SHA-256, giữ các khóa nghiệp vụ Thiết bị, hồ sơ/ảnh/lịch sử, state Bảo dưỡng/Nhiên liệu và các mảng danh mục ERP_DB liên quan. Không phải backup toàn ERP hoặc file SQLite. Sao lưu có kiểm tra toàn vẹn cần môi trường có Web Crypto (localhost/HTTPS).

Để khôi phục, quản trị chọn **Khôi phục Thiết bị**, chọn JSON và đọc số thiết bị/số khóa/thời điểm. Sai checksum hoặc trùng mã bị từ chối. Trước khi thay dữ liệu, ứng dụng tải thêm bản hiện tại để quay lại. Bản Bảo dưỡng được ghi vào IndexedDB, các phần còn lại dùng cơ chế hiện tại. Khi có lỗi, ứng dụng cố gắng hoàn nguyên cả storage và bộ nhớ; giữ tệp trước khôi phục để xử lý nếu bước hoàn nguyên cũng thất bại.

Sau khôi phục, tải lại trang. Bảo dưỡng/Nhiên liệu tạm dừng sync, giữ dirty để không bị tải đè từ SQLite. Sao lưu/đối chiếu DB trước khi chọn **Cho phép đồng bộ sau khôi phục**. Nếu revision khác, xử lý xung đột theo từng phân hệ. Không mở tab khác cùng sửa trong lúc khôi phục.

Nếu dùng SQLite, dừng máy chủ rồi sao chép DB cùng tệp phụ SQLite nếu còn tồn tại và bộ mã tương ứng. Phục hồi môi trường riêng, kiểm tra thiết bị, hồ sơ active/lịch sử/ảnh, mốc, phiếu hoàn thành, lốp, nhiên liệu và chi phí trước khi chuyển vận hành. CSV/Excel và JSON riêng Bảo dưỡng không thay gói backup toàn module.

## Migration và dấu vết reset cũ

- Đổi equipmentDatasetVersion sao lưu trước và hợp nhất, ưu tiên trường đã lưu theo cùng mã; giữ các thiết bị đã thêm.
- Marker beton_equipment_meter_reset_v1 được giữ cho tương thích; không còn tự đặt đồng hồ về 0.
- resetMaintenanceTrackingOnce không còn được gọi từ render; metadata lịch sử đã có được giữ đầy đủ qua SQLite.
- Fuel reset tự động đã dừng; các marker cũ được giữ, resetReading thủ công vẫn hoạt động.

Các bước này tồn tại trong mã; review không chạy trên dữ liệu trình duyệt thật.

## Quyền và tích hợp

Pháp lý kiểm tra canEdit; Bảo dưỡng dùng isManager/isTechnician ở các hành động; Nhiên liệu kiểm tra Admin khi ghi chỉ số. Chưa có ma trận quyền thống nhất được thực thi ở backend theo trạm.

LegalModule.dispatchCheck(assetId) trả allowed/expired/missing; cả expired và missing đều phải rỗng để allowed=true. MaintenanceApp.catalogWarnings và FuelModule.catalogWarnings cung cấp cảnh báo danh mục. Chưa có API khả dụng theo lịch điều phối hoặc tự ghi nhật trình từ Kinh doanh. Thay đổi Thiết bị cần người dùng xác nhận trước.

API GPS pháp lý gọi GET URL đã cấu hình với equipmentId, nhận status/lastTransmission; không tự nhập km/giờ. Email/Zalo/SMS và luồng kế toán/kho chưa được hoàn thiện thành tích hợp toàn module.

## Kiểm tra và rollback

Lệnh và kết quả test tại REVIEW.md: 19/20 đạt, workflow cũ gọi phương thức nhập chỉ số đã dừng. Chưa có kiểm tra UI end-to-end/dữ liệu thật.

Rollback gỡ schema, không phải cách sửa xung đột. Khi có yêu cầu gỡ: dừng máy chủ, sao lưu, gỡ nhiên liệu trước nếu dùng chung DB rồi gỡ bảo dưỡng bằng fuel_rollback.mjs/maintenance_rollback.mjs với đường dẫn DB và --confirm. Script tạo backup trước khi gỡ bảng tương ứng.
