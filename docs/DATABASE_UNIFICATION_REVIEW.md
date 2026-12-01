# Rà soát dữ liệu và file dự án

Ngày: 30/11/2026. Phạm vi: toàn bộ file trong workspace BTNT (Kinh doanh), luồng nạp và ghi dữ liệu trong mã nguồn. Chưa kiểm kê nội dung localStorage của từng trình duyệt hoặc cơ sở dữ liệu ở đường dẫn ngoài workspace. Không xoá, di chuyển file hoặc sửa module trong đợt rà soát này.

## 1. Kết luận

Ứng dụng chưa có một cơ sở dữ liệu chung. `window.ERP_DB` là đối tượng trong bộ nhớ, không phải máy chủ cơ sở dữ liệu. `erp_data.js` là seed khởi tạo; Excel xuất từ seed cũng không phản ánh đầy đủ dữ liệu phát sinh.

Đề xuất dùng một SQLite trung tâm cho triển khai hiện tại, mở rộng từ backend hiện có, qua một API chung. Tên đích đề xuất `erp.sqlite`; phải chuyển đổi có sao lưu, không chỉ đổi tên file. Nếu triển khai nhiều máy, các máy gọi cùng máy chủ API; không đặt file SQLite trên ổ chia sẻ để các máy tự mở. Khi cần nhiều máy chủ ghi đồng thời, đánh giá chuyển sang PostgreSQL.

## 2. Bản đồ nguồn hiện tại

| Nhóm | Nguồn đang dùng | Vấn đề cần thống nhất |
|---|---|---|
| Seed toàn ERP | `erp_data.js` → `window.ERP_DB` | Nạp lại trang có thể trở về seed ở các phân hệ chưa có lưu bền |
| Kinh doanh | `beton_sales_module_v2` trong localStorage; gán mảng vào ERP_DB | Chưa có API/SQLite cho khách, báo giá, hợp đồng, đơn, điều phối, giao, đối soát |
| Trạm Admin | `beton_admin_plants_v1`, dự phòng ERP_DB.stations | Admin sửa trạm chưa cập nhật mọi danh mục trạm khác |
| Trạm Thiết bị | `beton_station_master_v1`, `beton_stations_cache`, STATIONS, ERP_DB.stations | Nhiều bản có thể khác tên/trạng thái/công suất |
| Danh mục Thiết bị | ERP_DB.equipment, `beton_equipment_master_v1`, FLEET_ITEMS/MACHINES và các fleet/machines cache | Nhiều đường ghi, cần một chủ sở hữu danh mục |
| Nghiệp vụ Thiết bị | `beton_equipment_operations_v1` và các mảng ERP_DB | Nhiều hàm ghi cùng khóa với danh sách trường khác nhau |
| Hồ sơ pháp lý | `beton_legal_records_v1`, ERP_DB.legalRecords và bản trong operations | Chưa có API riêng; cần chọn bộ hồ sơ gốc theo phiên bản, không chọn theo file mới nhất |
| Bảo dưỡng | `beton_maintenance_v2` + `/api/maintenance/state` | SQLite chỉ khi backend được cấu hình/chạy; có bộ đệm và cờ xung đột |
| Nhiên liệu | `beton_fuel_v1` + `/api/fuel/state` | Có bộ đệm riêng; cập nhật số đo và dữ liệu Thiết bị |
| SQLite hiện có trong code | maintenance_store + fuel_store dùng cùng filename | Mặc định maintenance.sqlite cạnh server hoặc BTNT_MAINTENANCE_DB; chưa tìm thấy file SQLite thực tế trong workspace lúc rà soát |
| Nhân sự/NV KD/lái xe | ERP_DB.employees | Kinh doanh lọc dept/title chứa “kinh doanh”; không có danh mục NV KD độc lập trong Admin được chứng minh bởi mã hiện tại |
| Tài chính, vật tư, lương, CEO | Chủ yếu mảng seed trong ERP_DB và các màn hình tính/hiển thị | Chưa có backend chung bao phủ các nhóm này; một số KPI là dữ liệu tổng hợp có sẵn |
| Phân quyền | Vai trò giao diện, `beton_admin_permissions_v1`, phạm vi trạm localStorage | Chưa có danh tính đăng nhập được backend xác thực |
| Đồng bộ đời cũ | BetonSyncManager, mặc định localhost:5000, `/api/sync/batch`, `/api/sync/status`, outbox | Backend trong repo chạy 5001 và không có hai endpoint này |

Đính chính câu trả lời trước về NV KD: nguồn trực tiếp là `ERP_DB.employees`, không phải dữ liệu khách hàng; chưa có bằng chứng danh sách này được Admin quản lý và lưu qua backend.

## 3. Phát hiện cần ưu tiên

1. **Cao — nhiều nguồn trạm/thiết bị:** cần danh mục stations và equipment dùng chung; các module chỉ tham chiếu id. Không tự gộp trạm theo tên.
2. **Cao — ghi operations không đồng nhất:** demo.html:persistEquipmentOperations có legalRecords/dailyLogs; fuel_module.js:save và nhánh migration trong demo.html ghi tập trường hẹp hơn. Có thể làm mất trường trong bản operations đã lưu; hồ sơ pháp lý còn bản riêng nên chưa thể kết luận mất toàn bộ hồ sơ. Cần sửa đường ghi sau khi được duyệt phạm vi Thiết bị.
3. **Cao — Kinh doanh và Tài chính lệch tham chiếu:** sales_module.js:load lần đầu làm rỗng KD01–KD07 theo quyết định trước, vẫn giữ salesInvoices/receipts. Các hóa đơn/phiếu thu seed có thể không tìm được khách/công trình mới. Cần báo cáo bản ghi mồ côi và ánh xạ được người dùng duyệt; không tự tạo khách thay thế hoặc xoá TC02/TC04.
4. **Cao — tải Kinh doanh lỗi:** load dùng catch rỗng; JSON lỗi/khác version bị coi là dữ liệu mới rồi save có thể ghi rỗng lên khóa hiện có. Nên giữ bản gốc và chặn ghi khi đọc lỗi.
5. **Cao — bảo mật dữ liệu tập trung:** API có kiểm tra Origin nhưng chưa xác thực tài khoản/phân quyền trạm ở máy chủ. Cần hoàn thiện trước khi mở cho nhiều người dùng qua mạng.
6. **Vừa — endpoint đồng bộ cũ không khớp:** chưa có server 5000 trong workspace; phải kiểm tra có dịch vụ ngoài dự án trước khi bỏ luồng này. Một API gốc cần được dùng cho các module.
7. **Vừa — công cụ sinh seed có thể ghi đè:** build_full_database.js và generate_full_erp_data.js ghi đè erp_data.js; append_records.js nối các phép gán cuối file, có thể ghi đè mảng đã khai báo trước đó. Đưa vào lưu trữ lịch sử, không chạy trong quy trình vận hành.
8. **Vừa — dữ liệu tổng hợp:** ceoOverview, arAging/apAging, cashflow3Months, profitByStation có sẵn trong seed; khi chuyển sang giao dịch thật phải tính lại từ nguồn nghiệp vụ hoặc đánh dấu snapshot có kỳ dữ liệu.

## 4. Cấu trúc chung đề xuất

| Chủ quản nghiệp vụ | Bảng/nhóm đích | Các module dùng lại |
|---|---|---|
| Admin | stations, employees, users, roles, permissions, user_stations | Toàn hệ thống |
| Kinh doanh | customers, contacts, projects, prices, quotes/lines, contracts/appendices/docs, orders/lines | Điều phối, Tài chính, báo cáo |
| Điều phối | dispatches/trips, deliveries, reconciliations/lines | Kinh doanh, Thiết bị, Tài chính |
| Thiết bị | equipment, legal_records, meter_readings | Điều phối, Bảo dưỡng, Nhiên liệu |
| Bảo dưỡng/Nhiên liệu | Giữ dữ liệu bảng hiện hữu; ánh xạ equipment_ref về equipment chung | Chi phí, tình trạng xe, điều phối |
| Tài chính | sales_invoices, receipts, payments, bank_accounts và phân bổ thu | Công nợ, dòng tiền |
| Vật tư/Nhân sự | suppliers, materials, warehouses, inventory movements, mix_designs, payroll | Giá thành, CEO |
| Hệ thống | settings, audit_logs, schema_migrations, import_batches | Truy vết, cấu hình, chuyển đổi |

Một bảng danh mục có một nơi chịu trách nhiệm ghi. NV KD dùng employees với vai trò phù hợp. Mã giao dịch giữ nguyên; dùng id nội bộ ổn định và khóa ngoại có kiểm tra. Không mặc định priceList và agreedPrices là một bảng cùng ý nghĩa: cần phân loại giá bán/giá mua, hiệu lực, trạm và đối tượng trước khi ánh xạ. Trường lồng nhau cần bảng con khi có quan hệ nghiệp vụ; không gom toàn ERP vào một JSON duy nhất.

## 5. Trình tự triển khai

1. Sao lưu seed, localStorage theo từng origin và từng máy đang dùng, SQLite thực tế (gồm xử lý WAL bằng cơ chế backup SQLite), tài liệu đính kèm. Lập kiểm đếm trước chuyển đổi. Chưa có dữ liệu trình duyệt/máy chủ nên không xác nhận nguồn đầy đủ nhất chỉ từ workspace.
2. Xác lập bảng danh mục chung và báo cáo trùng mã/khác nội dung. Ưu tiên dữ liệu Kinh doanh v2 đang dùng cho KD01–KD07; giữ TC02/TC04, Admin, Thiết bị theo quyết định trước. Dữ liệu Thiết bị thực tế ưu tiên hơn seed khi đã đối chiếu.
3. Xây API và schema chung, xác thực tài khoản Admin nếu có nguồn thực; nếu chưa có cần chốt cách tạo tài khoản. Thiết lập version/revision, transaction và nhật ký thay đổi.
4. Nhập dữ liệu theo thứ tự danh mục → chứng từ cha → dòng chi tiết → thanh toán; giữ mã cũ, lưu ánh xạ và nguồn nhập. Bản ghi mồ côi đưa vào danh sách xử lý, không bỏ âm thầm.
5. Chuyển Admin và Kinh doanh sang API chung. localStorage chỉ giữ bộ đệm có phiên bản/hàng chờ; không còn là nơi quyết định dữ liệu chính. Khi mất kết nối phải hiển thị trạng thái và xử lý xung đột.
6. **Hỏi người dùng trước khi sửa module Thiết bị** theo yêu cầu đã có; chuyển Thiết bị/Bảo dưỡng/Nhiên liệu sau khi được duyệt phạm vi. Bỏ các đường ghi cache cũ sau đối chiếu.
7. Đối chiếu số bản ghi, liên kết, tổng khối lượng giao/khách xác nhận, hóa đơn, thu tiền, công nợ và số đo xe. Kiểm tra tải lại, hai phiên cùng sửa, phục hồi và mất mạng. Chỉ ngừng nguồn cũ khi đối chiếu đạt và có đường quay lui.

## 6. File đánh dấu đề xuất loại bỏ hoặc lưu trữ

Chi tiết từng file trong `FILE_CLEANUP_MANIFEST.csv` cạnh báo cáo này. Đây là đánh dấu đề xuất, chưa đổi tên hoặc xoá file.

| Đánh dấu | File | Đề xuất |
|---|---|---|
| CÓ THỂ XÓA | check_script_tag.js, check_script_tag_2.js, inspect.js | Script xem vị trí HTML, không được ứng dụng nạp |
| CÓ THỂ XÓA | .tmp-spreadsheet/ | Thư mục tạm rỗng do xuất Excel, không thuộc runtime |
| LƯU TRỮ LỊCH SỬ | build_database.js | Template danh mục cũ, chỉ console.log, không được runtime gọi |
| LƯU TRỮ LỊCH SỬ | build_full_database.js, generate_full_erp_data.js, append_records.js | Công cụ seed cũ; có nguy cơ ghi đè dữ liệu nguồn nếu chạy lại |
| CHỜ DUYỆT | demo_backup.html | Bản giao diện cũ; giữ ngoài thư mục phục vụ web cho tới khi xác nhận không cần phục hồi |
| BẢN XUẤT | outputs/erp_db_export/ERP_DB.xlsx | Tệp bàn giao; không phải database. Có thể chuyển ra thư mục tài liệu hoặc bỏ sau khi đã lưu bản cần dùng |
| GIỮ | demo.html, erp_data.js, logo.png và 7 script module/core được demo.html nạp | Thành phần đang chạy; chưa được xoá erp_data.js trước khi hoàn tất migration |
| GIỮ | API, stores, schemas, migrate/rollback | Backend và công cụ chuyển đổi; nhiều file cùng tiền tố không đồng nghĩa là trùng |
| GIỮ | *.test.*, README và docs/equipment | Kiểm tra hồi quy và hướng dẫn; cập nhật nội dung lỗi thời thay vì xoá toàn bộ |
| GIỮ | mau-bom-bao-duong.csv | Mẫu nhập BOM; không phải database dư |

Trong demo.html còn HTML/controller Kinh doanh cũ đã ẩn, cache và luồng Thiết bị đời cũ. Chỉ đề xuất dọn từng khối sau khi truy vết người gọi; không xoá cả demo.html. Không xoá localStorage chứa legacy/backups trước chuyển đổi vì có thể còn dữ liệu duy nhất.

## 7. Giới hạn và trạng thái

Đã đọc mã nguồn các luồng lưu, API, schema, công cụ tạo seed, danh sách file và tài liệu trong workspace. Chưa sửa kiến trúc, chưa di trú dữ liệu và chưa xoá file. Không chạy lại công cụ sinh seed hoặc khởi động API để tránh tự tạo DB rỗng. Việc kiểm kê nguồn thực ở các máy đang vận hành là bước bắt buộc tiếp theo để triển khai cơ sở dữ liệu chung an toàn.
