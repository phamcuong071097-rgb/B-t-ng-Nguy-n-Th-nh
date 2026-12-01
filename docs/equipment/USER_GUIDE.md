# Hướng dẫn sử dụng Thiết bị & Đội xe

> Cập nhật sau sửa: trong Danh mục có Sao lưu toàn bộ Thiết bị / Khôi phục Thiết bị / Cấp quyền trạm. Quản trị cấp mã trạm cho đúng email đang hiển thị; tài khoản Điều Độ/Kế Toán chưa được cấp sẽ chỉ xem pháp lý. Hồ sơ đăng kiểm/TNDS/phù hiệu thiếu hoặc hết hạn đều chặn điều phối. Ngưỡng ngày bảo dưỡng cấu hình được. Xem quy trình backup mới trong TECHNICAL.md.


## 1. Chuẩn bị danh mục

Mở **Thiết bị & Đội xe → Danh mục**. Tìm bằng mã hoặc biển số, lọc trạm/loại/trạng thái rồi mở hồ sơ thiết bị.

Kiểm tra mã duy nhất, tên/biển số, loại, trạm quản lý, trạng thái, đơn vị đồng hồ km hoặc giờ. Bổ sung hãng/model, năm, số khung/số máy và thông tin tài chính khi có chứng từ. Xe cần khai báo số trục để sử dụng sơ đồ lốp. Dung tích và số trục là hai thông tin khác nhau.

Giữ mã ổn định sau khi có hồ sơ, kế hoạch hoặc phiếu. Khi nhập danh mục hàng loạt, dùng mẫu do màn hình xuất ra; không dùng CSV chỉ số thay cho CSV danh mục. Km/giờ hiện tại được cập nhật từ Nhiên liệu.

## 2. Hồ sơ pháp lý

Mở **Đăng kiểm & Bảo hiểm**, chọn xe và loại hồ sơ: đăng kiểm, TNDS, thân vỏ, phù hiệu hoặc thuê bao GPS. Nhập số chứng từ, đơn vị cấp, ngày cấp, hết hạn, chi phí; đính kèm PDF/ảnh tối đa 1 MB.

- **Cập nhật thông tin**: chỉnh hồ sơ và chi phí trong cùng sự kiện chi phí; giữ lịch sử phiên bản.
- **Gia hạn**: ghi sự kiện chi phí mới và ngày hết hạn mới. Dùng khi phát sinh lần gia hạn thực sự.

Hệ thống phân mức còn hạn, chuẩn bị, sắp hết hạn, ưu tiên, khẩn cấp, quá hạn, thiếu hồ sơ. Mặc định ngưỡng là 60/30/15/7 ngày, có thể cấu hình giảm dần. Ngày hết hạn chính nó chưa được coi là quá hạn; sau ngày đó mới quá hạn.

Xuất CSV/Excel phục vụ tra cứu và nhập lại dữ liệu cơ bản, không thay cho bản sao lưu ảnh/PDF và lịch sử. File Excel của màn hình là `.xls`, không phải workbook `.xlsx`.

GPS cần URL API riêng. Nhấn làm mới để lấy trạng thái nhà cung cấp; kết nối này chưa tự ghi km/giờ. Hồ sơ đăng kiểm/TNDS/phù hiệu thiếu hoặc quá hạn đều chặn điều phối.

## 3. Chỉ số và nhiên liệu

Mở **Nhiên liệu → Ghi chỉ số**, chọn thiết bị, ngày và đúng đơn vị. Chỉ Admin được cập nhật theo kiểm tra quyền của màn hình. Nhập lý do khi hiệu chỉnh. Có thể nhập CSV từ mẫu `assetId,date,km,hours,reason`.

Mốc lùi được đưa vào **Cần kiểm tra**, không tự ghi đè mốc hiện tại. Mốc đầu chỉ làm điểm bắt đầu; cần mốc tiếp theo để tính quãng chạy. **Đặt lại chỉ số về 0** làm vô hiệu các mốc/bất thường cũ của thiết bị được chọn và ghi nhật ký; chỉ dùng khi nghiệp vụ thực sự yêu cầu.

Vào **Định mức nhiên liệu** để khai báo theo thiết bị hoặc loại, đúng đơn vị L/100 km hoặc L/giờ, kèm ngày hiệu lực. Nhập mức mới sẽ kết thúc mức trước vào ngày liền trước. Nếu thay giữa kỳ, cần mốc chỉ số tại ranh giới.

Phiếu dầu lấy từ **Vật tư & Kho → VT07**. Phiếu hủy/cần kiểm tra/cần xác nhận không vào tổng hợp hợp lệ. Chọn kỳ và trạm để xem đối chiếu, ma trận 12 tháng, chỉ số và bất thường. Thiếu định mức hoặc mốc thì kết quả lý thuyết để trống; không tự coi là 0.

## 4. Kế hoạch và mốc bảo dưỡng

Mở **BOM Bảo Dưỡng**, khai báo kế hoạch theo loại hoặc riêng thiết bị. Nhập chu kỳ km/giờ/ngày và các cấp; khai báo phụ tùng/dịch vụ, số lượng và đơn giá. Kế hoạch riêng cùng tên ưu tiên hơn kế hoạch theo loại.

Nhập lần bảo dưỡng gần nhất bằng ngày và km/giờ, hoặc CSV mẫu `assetId,planId,lastDate,lastKm,lastHours`. `planId` phải lấy từ kế hoạch thực tế, không dùng tên cấp thay mã. Mốc này khác với chỉ số hiện tại.

CSV BOM tạo phiên bản mới; phiếu đã tạo giữ BOM được chụp tại thời điểm lập. Khi bảng hiện thiếu dữ liệu, bổ sung kế hoạch, mốc và chỉ số trước khi kết luận thiết bị chưa đến hạn.

## 5. Bảo dưỡng và sửa chữa

Chọn thiết bị → tạo yêu cầu. Nhập ngày bắt đầu, garage, nội dung, cấp bảo dưỡng hoặc mức độ/nguyên nhân sửa chữa. Phiếu mới **Chờ duyệt**; người quản lý duyệt đưa phiếu sang **Tại Garage**, hoặc từ chối kèm lý do.

Khi nghiệm thu, mở **Hoàn thành**, nhập ngày hoàn thành, công việc, dòng phụ tùng/dịch vụ và bảo hành theo ngày. Giá tiền dùng dạng Việt Nam `1.234.567,50`. Tiền thuế được gợi ý từ tỷ lệ nhưng có thể sửa theo chứng từ. Chi phí mỗi dòng = đơn giá × số lượng + tiền thuế; tổng chi phí báo cáo chỉ tính phiếu hoàn thành. Ngày dừng xe tính cả ngày bắt đầu và ngày kết thúc.

Sau hoàn thành, kiểm tra bản nháp đề nghị thanh toán trong **Mua Hàng & Trạm Cân → Đề Nghị Thanh Toán**, bổ sung ngày/hạn/số chứng từ rồi lưu. Lưu đề nghị chưa đồng nghĩa đã chi tiền. Mỗi phiếu nguồn chỉ có một đề nghị.

## 6. Lốp và lịch sử

Thiết bị cần số trục trước khi khai báo lốp. Chọn sơ đồ/vị trí, serial, hãng, kích cỡ, ngày mua và km lúc mua. Ba thao tác là **Thay lốp**, **Đảo lốp**, **Đắp lốp**; chọn nhà cung cấp và ghi chi phí phát sinh đã gồm VAT. Đảo phải chọn hai vị trí khác nhau.

Mở lịch sử theo thiết bị hoặc vị trí để xem thay/đảo/đắp. Lịch sử bảo dưỡng/sửa chữa có chi tiết phụ tùng, tiền và bảo hành còn lại; tìm theo tên phụ tùng/dịch vụ. Phiếu cũ không có dòng chi tiết sẽ được ghi rõ.

## 7. Cuối ngày và xử lý tình huống

Kiểm tra thiết bị quá hạn, hồ sơ thiếu, phiếu tại garage, bất thường đồng hồ và trạng thái đồng bộ. Đối chiếu với chứng từ gốc trước khi đóng phiếu.

| Hiện tượng | Cách xử lý |
|---|---|
| Bảng nhiên liệu chưa tính | Kiểm tra kỳ, hai mốc hợp lệ, đơn vị, định mức hiệu lực và mốc ranh giới |
| Bảo dưỡng thiếu hạn kế tiếp | Kiểm tra kế hoạch, mốc gần nhất và chỉ số tại Nhiên liệu |
| Không thấy thao tác lốp | Kiểm tra số trục trong Danh mục |
| Không được duyệt/sửa | Kiểm tra vai trò đang chọn; quyền UI chưa thay cho xác thực máy chủ |
| Ảnh không lưu được | Kiểm tra giới hạn 1 MB và dung lượng lưu trữ trình duyệt |
| Thay địa chỉ thì dữ liệu biến mất | Trở lại đúng địa chỉ cũ và xuất backup trước khi chuyển |
| Xung đột bảo dưỡng | Sao lưu JSON, xem đối soát, hợp nhất rồi đồng bộ; không xóa localStorage |
| CEO và màn hình nghiệp vụ khác nhau | Dùng chứng từ nghiệp vụ đối chiếu; xem phát hiện nguồn cũ trong review |

Đọc [Kỹ thuật và vận hành](TECHNICAL.md) trước khi chuyển máy hoặc khôi phục. Không tự xóa các khóa reset/migration.
# Nhập lịch sử sửa chữa đã hoàn thành

**Quy ước mã:** xe `X` + 5 chữ số (X00001), thiết bị `M` + 5 chữ số (M00001). Phiếu bảo dưỡng tự cấp MO-00000001; sửa chữa tự cấp RO-00000001, tăng riêng từng dãy và không dùng lại mã phiếu đã xóa. Khi tải phiên bản mới, mã cũ được quy đổi cùng các liên kết nghiệp vụ. File CSV thiết bị cũ X001/M001 vẫn được nhận diện theo mã gốc; nên tải lại mẫu để dùng mã mới. Số chứng từ cũ được giữ để đối chiếu và có cột riêng trong Excel.

Thanh công cụ Tổng quan gom thành ba nhóm trên một dòng ở màn hình rộng: **Bảo dưỡng** mở menu **BOM bảo dưỡng / Lịch sử bảo dưỡng**; **Sửa chữa** mở lịch sử có nút nhập và xuất Excel; **Lốp xe** mở nhật ký thay lốp có nút nhập CSV thông tin lốp toàn bộ xe. Trên màn hình nhỏ, các điều khiển xuống dòng để dễ thao tác.

Chọn **Tháng** và **Năm** để điền ngày đầu/cuối tháng, hoặc chọn **Cả năm** để xem từ 01/01 đến 31/12. Có thể sửa trực tiếp **Từ ngày / Đến ngày**; bộ chọn tháng hiển thị **Tùy chọn** nếu khoảng ngày không trùng tháng hoặc năm đầy đủ. Bộ lọc này dùng cho Tổng quan và báo cáo chi phí hiện có. Lịch sử vẫn xem theo thiết bị, gồm các kỳ đã lưu.

**Xuất Excel:** mở **Lịch sử sửa chữa**, chọn thiết bị hoặc để **Tất cả thiết bị**, rồi nhấn **Xuất Excel**. Nếu đang lọc tên phụ tùng/dịch vụ ở một thiết bị, file áp dụng cùng bộ lọc đó. File `.xlsx` có mỗi hạng mục một dòng, gồm mã phiếu, thiết bị, trạm, ngày sửa chữa, garage, nội dung, chi phí, thuế và bảo hành. Phiếu cũ thiếu chi tiết được xuất một dòng ghi “Chưa có chi tiết” với tổng chi phí đã lưu. File chỉ chứa các lần sửa đã hoàn thành và lịch sử cũ, không xuất phiếu đã xóa. Trong Excel có thể lọc ở hàng tiêu đề; tiền và số lượng là ô số.

Trong **Bảo dưỡng & sửa chữa**, nhấn **Nhập lịch sử sửa chữa** cạnh nút xem lịch sử, rồi **Tải file CSV mẫu**. Mẫu chứa mã/tên thiết bị trong phạm vi quyền hiện tại. Điền dữ liệu rồi chọn **Chọn CSV để nhập**. CSV hiện không nhập tệp đính kèm.

Mỗi dòng là một phụ tùng/dịch vụ. `reference` là số chứng từ cũ để đối chiếu, không bắt buộc; các dòng cùng thiết bị và reference được gộp thành một phiếu. Mã phiếu hệ thống luôn được cấp theo dãy RO-xxxxxxxx. Các dòng trống reference có cùng thiết bị, ngày bắt đầu/hoàn thành, garage, nội dung, nguyên nhân và hệ thống được gộp thành một phiếu. Nếu hai lần sửa khác nhau có toàn bộ thông tin chung giống nhau, hãy nhập số chứng từ riêng để phân biệt. Có nhiều phụ tùng thì sao chép dòng và thay thông tin phụ tùng. Nhập lại phiếu trống mã với thông tin và chi tiết giống hệt (kể cả đổi thứ tự dòng) sẽ bị chặn để tránh trùng chi phí.

Ngày nhập theo `DD/MM/YYYY` (ví dụ `1/6/2026` là ngày 1 tháng 6) hoặc `YYYY-MM-DD`; ứng dụng chuẩn hoá về ngày ISO khi lưu. Ngày hoàn thành không trước ngày bắt đầu và không sau hôm nay. `price`: đơn giá (ví dụ `1000000`, `1.000.000` hoặc số thập phân Excel `972857.14`); `qty`: số lượng; `taxRate`: tỷ lệ % (ví dụ `8`), để trống là 0% theo quy ước giữ nguyên chi phí đã nhập; `taxAmount`: để trống để tính theo thuế suất; `warrantyDays`: số ngày bảo hành. Giá trống hoặc chữ như “tự cấp” cần được làm rõ, không tự đổi thành 0. Các dòng chỉ có mã/tên thiết bị được bỏ qua. Không đổi tên cột; lưu CSV UTF-8, ngăn cột bằng dấu phẩy.

Ứng dụng kiểm tra toàn bộ file trước khi lưu và hiển thị số phiếu/tổng tiền để xác nhận. File có lỗi sẽ không nhập phần còn lại. Trước khi ghi dữ liệu, ứng dụng tải bản sao đầy đủ xuống file `sao-luu-truoc-nhap-sua-chua-….json`; giữ file này để phục hồi khi cần. Không tạo thêm bản sao toàn bộ trong localStorage. Các bản sao cũ đã tồn tại được giữ nguyên.

Lô nhập được chuẩn bị tách biệt và chỉ đưa vào bộ nhớ ứng dụng sau khi ghi IndexedDB thành công. Nếu ghi thất bại, dữ liệu gốc và cờ đồng bộ được giữ nguyên, không để lại phiếu nhập dở trong bộ nhớ tạm. Nhật ký lô ghi tên file, người nhập, số phiếu, số dòng, tổng chi phí và danh sách mã phiếu thay vì lặp lại toàn bộ chi tiết từng phiếu. Mã đối chiếu chống nhập trùng được lưu gọn, vẫn nhận dữ liệu dùng mã đối chiếu cũ.

Khi cập nhật sang IndexedDB, đóng các tab ứng dụng khác, tải lại tại đúng địa chỉ đang dùng và chờ **Đã sẵn sàng · IndexedDB**. Ứng dụng tự chuyển dữ liệu bảo dưỡng cũ, sao lưu và đối chiếu trước khi gỡ bản localStorage đã xác minh. Sau đó mới nhập CSV. Nếu báo xung đột tab, tải lại trước khi sửa tiếp. IndexedDB vẫn nằm trên máy và hồ sơ trình duyệt hiện tại: giữ bản JSON, duy trì đồng bộ SQLite nếu đã cấu hình và không xóa dữ liệu trang web.

Trạng thái nhập là **Hoàn thành**. Chức năng yêu cầu quyền quản lý/kỹ thuật và quyền chỉnh sửa thiết bị theo trạm. Không đổi km/giờ hoặc tự tạo đề nghị thanh toán. Chọn kỳ báo cáo theo ngày hoàn thành để thấy chi phí lịch sử. Khi cập nhật từ phiên bản đã gặp lỗi quota, tải lại trang trước khi nhập để loại bỏ dữ liệu tạm chưa lưu của lần lỗi trước.



## Quy trình sửa chữa cập nhật 01/12/2026

Đề nghị sửa → Phê duyệt → Garage BG → Duyệt BG → Garage SC → Nghiệm thu → Hoàn thành.

- Khi tạo đề nghị, nhập ngày, garage, mức độ và nguyên nhân rồi gửi phê duyệt. Từ chối phải có lý do; phiếu quay về Đề nghị sửa để chỉnh và gửi lại.
- Garage BG: nhập số/ngày báo giá, các dòng dịch vụ/phụ tùng, thuế và bảo hành; có thể đính kèm báo giá. Gửi sang Duyệt BG.
- Duyệt BG: quản lý duyệt theo hạn mức hiện hành. Từ chối phải nhập lý do và garage khác; báo giá cũ được giữ trong lịch sử thay đổi, phiếu quay về Garage BG để lấy báo giá mới.
- Garage SC: garage thực hiện sửa chữa. Tên garage hiển thị dưới bước trên phiếu và bảng theo dõi. Xong sửa chọn Chuyển nghiệm thu.
- Nghiệm thu: nhập số biên bản, người nghiệm thu, ngày, nội dung, chi tiết thực tế và tệp hóa đơn/ảnh nếu có. Lưu biên bản trước khi nhấn Hoàn thành / tạo đề nghị thanh toán.
- Hoàn thành: phiếu vào Lịch sử sửa chữa và tính chi phí; hệ thống mở màn hình tạo đề nghị thanh toán. Người dùng kiểm tra thông tin rồi lưu đề nghị. Có thể xem lại biên bản từ phiếu hoàn thành.

Phiếu cũ Chờ duyệt hiển thị Phê duyệt; Đã duyệt/Tại Garage/Đang sửa tiếp tục tại Garage SC; phiếu Từ chối có thể chỉnh và gửi lại. Lịch sử hoàn thành được giữ nguyên. Phân quyền vẫn theo tài khoản giao diện hiện có.


### Bổ sung thao tác sửa chữa 01/12/2026

- Nút + Yêu cầu sửa chữa trong hồ sơ mở phiếu mới ngay cả khi thiết bị còn phiếu đang xử lý. Phiếu chưa hoàn thành được xếp trước phiếu đã đóng.
- Ngày đề nghị sửa chữa là ngày gốc để tính thời gian đến nghiệm thu, tính cả hai ngày (cùng ngày = 1 ngày).
- Garage BG có thể chỉ gửi ảnh/PDF báo giá tối đa 1 MB; số báo giá và chi tiết chi phí không bắt buộc khi có tệp. Ảnh hiển thị ngay trong phiếu để duyệt. Chi phí chưa nhập được giữ là chưa xác định. Khi nghiệm thu vẫn khai báo chi tiết thực tế.
- Nhấn Xuất biên bản Excel trên phiếu để tải biểu mẫu đã điền thiết bị, garage, ngày đề nghị, ngày nghiệm thu và hạng mục. Bổ sung đại diện garage, người nghiệm thu, quản lý/sử dụng và kết luận trước khi lưu nghiệm thu. File có phần ký của ba bên. Bản xuất trước khi lưu nghiệm thu ghi Dự thảo; không tự ghi nhận đã ký.
- Phiếu quá 10 hạng mục xuất thành nhiều trang tính, mỗi trang có khu vực ký nhận và tổng chi phí riêng cho trang đó.


### Cửa sổ nghiệm thu và xuất Excel

Nút Xuất biên bản Excel nằm trong cửa sổ nghiệm thu. File dùng thông tin đang điền, gồm ngày, nội dung, hạng mục, tên/chức vụ và kết luận; có thể xuất trước khi lưu. Bản xuất chưa lưu được ghi Dự thảo. Lưu biên bản mới ghi nhận thông tin vào phiếu.

Số biên bản tự cấp theo dãy NT-00000001, NT-00000002... và giữ nguyên khi mở lại phiếu. Số được dành khi mở nghiệm thu; đóng cửa sổ không cấp lại số đã dành. Dãy số đi cùng dữ liệu bảo dưỡng được lưu và sao lưu.

Đại diện garage nhập tên và chức vụ riêng. Người nghiệm thu và người quản lý/sử dụng chọn theo mã nhân viên trong ERP_DB.employees; chức vụ tự điền từ danh mục và có thể điều chỉnh cho biên bản. Khi lưu, phiếu giữ mã nhân viên, tên và chức vụ tại thời điểm nghiệm thu. Nếu người đã lưu không còn trong danh mục, chọn lại nhân viên trước khi cập nhật biên bản. File Excel có tên/chức vụ ở phần thông tin và khu vực ký nhận.
