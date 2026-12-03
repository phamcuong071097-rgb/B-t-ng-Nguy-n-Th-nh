# Bảo dưỡng, Sửa chữa và Lốp

> Cập nhật sau sửa: render không còn chạy reset theo dõi; metadata reset cũ vẫn được giữ và round-trip qua SQLite. warningDays cấu hình được, mặc định 15. Workflow đã chuyển sang ghi chỉ số qua FuelModule; bộ tổng hợp mới 24/24 đạt. Các đoạn mô tả lỗi/reset trong review ban đầu là lịch sử, không phải hành vi khởi động mới.


Viết lại theo mã ngày 30/11/2026. Xem [bộ tài liệu Thiết bị](EQUIPMENT_README.md), [hướng dẫn thao tác](docs/equipment/USER_GUIDE.md), [vận hành/backup](docs/equipment/TECHNICAL.md) và [review](docs/equipment/REVIEW.md).

## Dữ liệu

Mã nghiệp vụ hiện dùng: xe `X00001`, thiết bị `M00001`; phiếu bảo dưỡng `MO-00000001`, phiếu sửa chữa `RO-00000001`. Hai dãy MO/RO cấp riêng, tăng liên tục và tính cả bản ghi đã xóa. Danh mục cũ X001/M001 được quy đổi sang 5 chữ số; phiếu cũ được đánh số theo ngày tạo/ngày nghiệp vụ, ngày không có xếp sau. Mã cũ giữ trong legacyAssetId/legacyOrderId, số chứng từ bên ngoài giữ trong legacyReference. Xe bơm vẫn thuộc nhóm X; các máy/trạm thuộc nhóm M.

`equipment_codes.js` nạp trước ứng dụng, chuẩn hóa danh mục và đọc các cache cũ qua cùng ánh xạ. Bảo dưỡng lưu state mới và bản trước chuyển mã trong IndexedDB; bản đầu `backup:numbering_v1` gồm nguồn ERP/cache, `backup:before_numbering` giữ state nghiệp vụ trước đổi. Sau chuyển lần đầu, không ghi đè bản numbering_v1 khi tải lại. Nhiên liệu, pháp lý và điều phối đọc tham chiếu tương ứng; cache cũ được chuẩn hóa khi đọc và ghi mã mới trong lần lưu nghiệp vụ tiếp theo. Không đổi mã trạm/nhân viên hoặc số tiền.

Khi đồng bộ SQLite, tham chiếu thiết bị được chuyển trong cùng giao dịch cho Bảo dưỡng và Nhiên liệu; có kiểm tra khóa ngoại và chặn ứng dụng cũ gửi lại mã thiết bị cũ. Phiếu cũ đã thay mã vẫn có bản lưu lịch sử trên SQLite, được loại trùng khi đọc vào ứng dụng theo legacyOrderId. Nếu dùng máy chủ đang chạy, khởi động lại để nạp mã mới trước khi mở lại ứng dụng. Đóng các tab phiên bản cũ trước khi chuyển mã.

Danh mục lấy từ ERP_DB.equipment theo id. State Bảo dưỡng, Sửa chữa và Lốp lưu trong IndexedDB `btnt-maintenance-v2`, object store `kv`, khóa `state`; có thể đồng bộ SQLite. Chỉ số hiện tại lấy từ equipment.odoCurrent, nhập ở **Nhiên liệu → Ghi chỉ số**. MaintenanceApp.saveMeter cũ chỉ thông báo chuyển màn hình, không còn lưu.

Khi tải phiên bản mới tại đúng địa chỉ đang dùng, ứng dụng tự chuyển `beton_maintenance_v2` từ localStorage, giữ bản gốc trong IndexedDB và đọc đối chiếu trước khi gỡ khóa cũ. Nếu lỗi chuyển đổi, ứng dụng chặn ghi và giữ dữ liệu nguồn. Đóng các tab ứng dụng cũ trước khi tải lại, chờ **Đã sẵn sàng · IndexedDB** rồi thao tác. Nhiên liệu và các phân hệ khác vẫn giữ cơ chế lưu hiện tại.

Mỗi lần lưu dùng một giao dịch; trạng thái và cờ đồng bộ chỉ cập nhật khi giao dịch thành công. Hai tab cùng sửa bị kiểm tra phiên bản để tránh ghi đè. IndexedDB vẫn thuộc trình duyệt, hồ sơ và địa chỉ truy cập hiện tại; dùng JSON/SQLite để sao lưu hoặc chuyển máy, không xóa dữ liệu trang web.

Kế hoạch và mốc cũ được giữ khi khởi động. Metadata reset đã tồn tại vẫn được bảo toàn qua SQLite; không tự reset thêm khi render. Nếu dữ liệu đã bị reset trong phiên bản trước, cần đối chiếu bản sao lưu trước khi khôi phục mốc lịch sử.

## Kế hoạch, BOM và mốc

Khai báo kế hoạch theo loại hoặc riêng thiết bị. Kế hoạch riêng cùng tên ưu tiên hơn kế hoạch theo loại. BOM có phiên bản; phiếu giữ bomId/bomVersion và chi tiết lúc lập, không tự đổi giá theo phiên bản mới.

Chu kỳ hỗ trợ km, giờ và ngày. calculateDue yêu cầu đủ mốc cho các chiều đã cấu hình; thiếu trả trạng thái chưa xác định. Mốc nhỏ hơn hiện tại là quá hạn; đúng mốc thuộc vùng sắp đến hạn. Ngưỡng warningDays cấu hình được trong Cấu hình bảo dưỡng, mặc định 15 ngày.

Baseline CSV: assetId,planId,lastDate,lastKm,lastHours. Tải mẫu BOM trong UI để đúng cột và mã kế hoạch. Dòng chú thích được importer bỏ qua. Nhập BOM tạo phiên bản mới.

## Quy trình phiếu

1. Chọn thiết bị, tạo yêu cầu; nhập ngày bắt đầu, garage, cấp bảo dưỡng hoặc mức độ/nguyên nhân sửa chữa.
2. Phiếu mới **Chờ duyệt**. Người quản lý duyệt sang **Tại Garage**, hoặc từ chối kèm lý do. Một số trạng thái cũ vẫn được nhận để xử lý dữ liệu chuyển đổi.
3. Khi nghiệm thu, mở **Hoàn thành**, nhập ngày, nội dung, km/giờ và chi tiết phụ tùng/dịch vụ. Tiền nhập dạng Việt Nam, ví dụ 1.234.567,50. Tiền thuế gợi ý có thể sửa theo chứng từ.
4. Thành tiền dòng = đơn giá × số lượng + tiền thuế. Chi phí báo cáo chỉ tính phiếu hoàn thành. Ngày dừng xe tính cả ngày đầu/cuối; bảo hành theo ngày từ nghiệm thu.
5. Kiểm tra bản nháp đề nghị thanh toán tại **Mua Hàng & Trạm Cân → Đề Nghị Thanh Toán** rồi lưu. Mỗi phiếu nguồn có một đề nghị; chưa đồng nghĩa đã chi tiền.

## Lốp và lịch sử

Xe cần axleCount để có sơ đồ. Quản lý serial, hãng, cỡ, ngày/km mua. Thay/đảo/đắp chọn nhà cung cấp, ghi chi phí đã gồm VAT. Đảo hoán đổi hai vị trí khác nhau. Thiết bị chưa có số trục bị bỏ qua ở các thao tác liên quan.

Lịch sử mở theo thiết bị, tách bảo dưỡng/sửa chữa và lọc tên phụ tùng. Phiếu cũ không có chi tiết vẫn hiển thị chú thích. Tổng quan lọc nhiều thiết bị, trạm, kỳ và KPI; chi phí mặc định đầu tháng đến hôm nay.

## Lưu trữ và kiểm tra

Chạy `Chay-BTNT.cmd` hoặc `node backend/erp_api.mjs`, rồi mở `http://127.0.0.1:5001/index.html` và đăng nhập. Máy chủ dùng `database/erp.sqlite`. Frontend lưu cache mã hóa trước khi gửi; revision cũ trả 409. Hợp nhất chọn bản ghi mới hơn theo thời điểm, không ghép từng trường. Xuất JSON trước khôi phục/hợp nhất.

JSON này chỉ chứa Bảo dưỡng, không sao lưu toàn danh mục/pháp lý/nhiên liệu. Xem hướng dẫn vận hành trước khi chuyển máy.

Bộ kiểm thử sau sửa: **24/24 đạt**, gồm ghi chỉ số qua FuelModule, bảo toàn metadata SQLite, phạm vi trạm và checksum backup. Chưa kiểm tra giao diện trên dữ liệu trình duyệt thật.


## Đối chiếu hai nguồn và ODO

IndexedDB là nguồn lưu chính. Khi còn bản maintenance v2 trong localStorage, đối chiếu với bản sao lưu lúc chuyển đổi để hợp nhất các thay đổi độc lập theo mã phiếu và từng trường. Sao lưu cả hai bản trước khi cập nhật, đọc kiểm chứng rồi mới bỏ bản localStorage đã đối chiếu. Nếu cùng trường có hai giá trị khác nhau, hiển thị bảng so sánh và cho chọn bản chuẩn; các phiếu riêng của cả hai nguồn vẫn được giữ. Có nút xuất hai bản để đối chiếu. Vẫn chặn ghi đồng thời từ tab cũ.

ODO dùng cùng danh mục thiết bị: mốc thủ công chuẩn + km Tracking các ngày sau mốc. Nhập ODO mới thay mốc chuẩn kể cả số thấp hơn; ngày ghi thủ công không cộng thêm GPS cùng ngày. Bảo dưỡng và lốp dùng ODO hiện tại đã tính theo quy tắc này.
