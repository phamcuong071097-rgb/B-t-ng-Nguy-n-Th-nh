from pathlib import Path
import html
out=Path('docs');out.mkdir(exist_ok=True)
flow='''flowchart TD
    S1["Kinh doanh: điều phối / phiếu giao hoàn thành"] --> SYNC["Đồng bộ theo source_key duy nhất"]
    S2["Thiết bị: điều chuyển 2 chặng"] --> PAIR["Chọn A+C / B+C / A+A / B+B / C+C"]
    PAIR --> SPLIT["Tạo 2 dòng liên kết cùng hành trình; mỗi chặng 1 nhóm"]
    SPLIT --> DRAFT
    SYNC --> DRAFT
    DRAFT --> PICK["Chọn loại lệnh và nhóm hợp lệ của từng chặng"]
    PICK --> LOOKUP["A–E: tra nhóm và mã được gán cho xe theo ngày hiệu lực"]
    LOOKUP --> VALID["Kiểm tra tài xế, km, thời gian, hiệu lực, overlap, quyền"]
    VALID -->|Sai / thiếu| DRAFT
    VALID -->|Đủ| CONFIRM["Xác nhận, lưu snapshot mã / giá trị / công thức"]
    CONFIRM --> PAY["Nhân sự: tổng hợp tài xế và kỳ theo ngày đi UTC+7"]
    PAY --> LOCK["Chốt trạm / kỳ, khóa các chặng"]
    LOCK --> ADJ["Sai sau chốt: lập điều chỉnh; người khác có quyền duyệt"]
'''
erd='''erDiagram
    ERP_EQUIPMENT ||--o{ MOVEMENT_ASSIGNMENT : "asset_id"
    ERP_EMPLOYEE ||--o{ VEHICLE_MOVEMENT : "driver_id / assistant_id"
    ERP_EQUIPMENT ||--o{ VEHICLE_MOVEMENT : "asset_id"
    MOVEMENT_RATE ||--o{ MOVEMENT_SNAPSHOT_PART : "rate_id"
    MOVEMENT_ASSIGNMENT ||--o{ VEHICLE_MOVEMENT : "snapshot.assignmentId"
    ORDER_TYPE_RULE ||--o{ VEHICLE_MOVEMENT : "type / group"
    TRANSFER_JOURNEY ||--|{ VEHICLE_MOVEMENT : "2 legs"
    VEHICLE_MOVEMENT ||--o{ MOVEMENT_SNAPSHOT_PART : "1 part; A+B 2 parts"
    MOVEMENT_PAYROLL_PERIOD ||--o{ VEHICLE_MOVEMENT : "payrollPeriodId"
    VEHICLE_MOVEMENT ||--o{ MOVEMENT_ADJUSTMENT : "movement_id"
    VEHICLE_MOVEMENT ||--o{ MOVEMENT_AUDIT : "entity_id"
    VEHICLE_MOVEMENT {
        string id PK
        string source_key UK
        string asset_id
        string driver_id
        string station_id
        string status
        string period
        int revision
        json payload_json
    }
    MOVEMENT_RATE {
        string id PK
        string code
        string group_id
        date valid_from
        date valid_to
        json payload_json
    }
    MOVEMENT_ASSIGNMENT {
        string id PK
        string asset_id
        date valid_from
        date valid_to
        json payload_json
    }
    MOVEMENT_PAYROLL_PERIOD {
        string id PK
        string period
        string scope
        json payload_json
    }
    MOVEMENT_ADJUSTMENT {
        string id PK
        string movement_id
        string status
        json payload_json
    }
'''
(out/'movement-flow.mmd').write_text(flow,encoding='utf-8');(out/'movement-erd.mmd').write_text(erd,encoding='utf-8')
E=html.escape
def table(headers,rows):return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+E(str(v))+'</th>' for v in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+E(str(v))+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table></div>'
examples=[['1','Giao hàng A','A1; 100 km','100×45/100','45 L'],['2','Giao hàng A','A2; 100 km','100×45/100','45 L'],['3','Giao hàng A','A3; 100 km','100×42/100','42 L'],['4','Giao hàng B','B1; 1 lệnh','3×1','3 L'],['5','Giao hàng B','B2; 1 lệnh','4×1','4 L'],['6','Giao hàng A+B','A1/B1; 100 km','100×45/100+3','48 L'],['7','Giao hàng A+B','A2/B2; 100 km','100×45/100+4','49 L'],['8','Sửa chữa C','C1; 100 km','100×38/100','38 L'],['9','Trộn mẫu D','D1; 1 lần trộn thử tái cấp','2×1','2 L'],['10','Trộn mẫu E','E1; 1 chuyến xả bỏ','8×1','8 L'],['11','Bị chặn','Sửa chữa chọn A / A+B','Sai loại lệnh – nhóm','Không xác nhận']]
parts=['''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BTNT · Thiết kế Lịch sử di chuyển</title><style>body{font:15px system-ui;line-height:1.6;color:#172033;max-width:1160px;margin:auto;padding:28px}h1,h2{color:#a31621}h2{border-top:1px solid #ddd;padding-top:22px}table{border-collapse:collapse;width:100%;margin:16px 0;font-size:13px}td,th{border:1px solid #ccc;padding:9px;vertical-align:top}th{background:#f0f3f7;text-align:left}.scroll{overflow:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f8;padding:15px;font:12px Consolas}.note{padding:16px;background:#fff4d1}li{margin:8px 0}</style><h1>Lịch sử di chuyển xe · Thiết kế và triển khai BTNT</h1><p>Ngày 02/12/2026. Trang chính frontend/index.html; dữ liệu database/erp.sqlite. Tài liệu theo thứ tự đầu ra trong prompt, cập nhật quy tắc điều chuyển mới nhất của người dùng.</p><h2>1. Hiểu biết, quyết định và điểm cần làm rõ</h2><p>Một bảng hợp nhất, mỗi dòng là một chặng/lệnh có xe, tài xế, nguồn và nhóm định mức. Phiếu nguồn hoàn thành chỉ tạo nháp khi chưa đủ dữ liệu hành trình; nháp không được dùng tính lương. Xác nhận lưu bản chụp định mức, chốt kỳ khóa dữ liệu, sai sau chốt dùng điều chỉnh có phê duyệt.</p><div class="note"><b>Quyết định mới nhất:</b> điều chuyển gồm đúng hai chặng, chỉ A+C, B+C, A+A, B+B hoặc C+C. Dấu + ở đây phân cách hai chặng, không gộp các nhóm vào một chặng. C+C là điều chuyển không tải; các mẫu còn lại có chặng có tải. Không dùng A+B cho một chặng điều chuyển. Riêng giao hàng có tải vẫn theo bảng gốc: A, B hoặc A+B.</div>''']
parts.append(table(['Điểm ban đầu','Quy tắc đã chốt / xử lý'],[
['Điều chuyển có tải','Được xác nhận; chọn một trong A+C, B+C, A+A, B+B; nhập km một chiều, tự tạo hai lượt và tính tổng ×2.'],['Trộn mẫu có cộng thêm km không?','D chỉ 2 L/lần trộn thử, E chỉ 8 L/chuyến; phần chạy đường khác tách dòng C.'],['D1 tính theo lần nào?','Theo mỗi lần trộn thử tái cấp; mỗi dòng là một lần, không nhân theo thể tích.'],['A1 và A2 đều 45 L/100km','Người dùng giữ nguyên.'],['A3 từ 2026 và xe chưa gán mã','Giữ A3=42; gán thủ công, không tự đoán từ hãng/năm; thiếu A/B không xác nhận.'],['Thưởng/phạt, đơn giá lương, chia lương phụ xe','Chưa có chính sách/đơn giá; chỉ xuất đầu vào, không tự ghi tiền vào bảng lương.'],['Km bất thường','Admin nhập ngưỡng km/lệnh và tốc độ bình quân; mặc định trống vì chưa có ngưỡng được duyệt.'],['Chia kỳ cho hành trình qua tháng','Hiện theo ngày đi UTC+7 của từng chặng; đổi tài xế hoặc muốn phân bổ khác kỳ thì tách chặng. Cần quy định bổ sung nếu muốn phân bổ theo thời gian/giờ.'],['Dầu thực tế từ phiếu cấp dầu','Nhập nếu biết rõ cho chặng; không tự lấy tổng cấp dầu trong ngày chia cho các chuyến vì có thể tính trùng.']]))
parts.append('<h3>Giao diện cập nhật 02/12/2026</h3><p>Thanh công cụ: Tạo lệnh điều chuyển, Tạo lệnh điều phối, Cấu hình định mức, Xuất Excel, Nhật ký. Bốn ô: Nháp, Xác nhận (gồm đã chốt), KM xác nhận, Dầu định mức trong kỳ. Lọc ngay theo kỳ tháng, trạm, xe, loại chuyến, nguồn và mã lệnh/nguồn/điểm đi–đến. Chỉ nhóm được gán cho xe mới được chọn và API cũng kiểm tra; xe chưa gán cần cấu hình trước. Cấu hình định mức → Định mức từng xe / hàng loạt: lọc loại xe, trạm; ô tìm theo mã xe/biển số/tên, checkbox từng xe và chọn tất cả xe đang lọc. Các xe đã chọn được giữ khi đổi bộ lọc. Mỗi mã chỉ hiển thị phiên bản mới nhất ở màn hình cấu hình; bấm Lịch sử chỉnh sửa để xem bản cũ và nhật ký. Phiên bản mới áp dụng theo ngày hiệu lực, tự thay mã cũ cho xe đã gán. Cập nhật mã hoặc nhóm gán xe trong cùng ngày vẫn lưu bản trước (superseded); snapshot đã xác nhận không đổi. Không đổi nhóm/đơn vị của mã đã có. Cửa sổ điều chuyển dùng trạm xe làm điểm đi, nhập điểm đến/thời gian đi/km một chiều; tạo hai lượt, tổng km nhân đôi. Chỉ yêu cầu Ngày đi (giờ, ngày/tháng/năm); không yêu cầu tài xế hoặc giờ về khi xác nhận. Bảng lịch sử và Excel gộp hai lượt theo journeyId thành một dòng; km và định mức cộng đúng các lượt theo bộ lọc. Nháp/Xác nhận đếm theo hành trình, km/dầu đã xác nhận vẫn cộng từ snapshot từng lượt. Các cột tài xế, đồng hồ đầu/cuối, dầu thực tế/chênh lệch được bỏ khỏi bảng; nút thao tác là icon có nhãn truy cập và tooltip, Chứng từ gốc giữ chữ. Xác nhận tại dòng hành trình áp dụng trực tiếp cho cả hai lượt trong một transaction; sau đó nút đổi thành Trả về nháp. Trả về kiểm tra revision, quyền duyệt và khóa kỳ, lưu audit, bỏ snapshot hiện hành. Các nút và Chứng từ gốc nằm cùng một hàng. Nhiên liệu: nút Định mức lý thuyết đặt cạnh Báo cáo Tracking trên thanh công cụ, bỏ banner Tracking bên dưới. Cột Định mức (L) lấy tổng snapshot.expectedLiters từ các lượt confirmed/locked trong khoảng ngày lọc, phân nhóm theo xe; không cộng nháp/hủy/sửa chữa và không tính lại theo rate hiện hành. Giữ Lý thuyết và công thức so sánh chỉ số riêng. GET /api/fuel/movement-norms?from=YYYY-MM-DD&amp;to=YYYY-MM-DD yêu cầu quyền fuel.view, lọc scope tại API, chỉ trả assetId/expectedLiters/movements. File xuất nhiên liệu dùng cùng nguồn lít định mức. Nút Chỉnh định mức xe giải thích và mở thêm mẫu phù hợp, giữ các thông tin đã nhập.</p>')
parts.append('<h2>2. Luồng nghiệp vụ điều phối và điều chuyển</h2><p>Chứng từ nguồn liên kết qua sourceType + sourceId + sourceLeg. Chứng từ giao hàng con có dispatchNo là nguồn chi tiết, không cộng lại cả lệnh điều phối mẹ. Không nhập lệnh sửa chữa vào lịch sử di chuyển; dữ liệu cũ được giữ nguyên trong database, các kỳ lương đã khóa không bị tính lại.</p><h3>Sơ đồ Mermaid</h3><pre>'+E(flow)+'</pre><p>Các file Mermaid độc lập: movement-flow.mmd và movement-erd.mmd trong cùng thư mục.</p>')
parts.append('<h2>3. Thiết kế dữ liệu và ERD</h2>'+table(['Bảng vật lý / vị trí','Khóa, chỉ mục','Trường nghiệp vụ / quan hệ'],[
['movement_rates','PK id; code, group_id, valid_from, valid_to','payload: description, unit, value, active, version; thay đổi tạo phiên bản mới và đóng hiệu lực bản trước.'],['movement_assignments','PK id; asset_id; valid_from/to','payload: groups[A–E], codes{nhóm:mã}, kmCode/tripCode tương thích, assignedBy, at, active; gán mới lưu lịch sử; gán hàng loạt cùng transaction.'],['movement_meta','PK key','rules: loại lệnh → allowed/defaultGroup/loaded; journeyRules: 5 mẫu hai chặng; validation: ngưỡng; sequence; khóa idempotency yêu cầu tạo hành trình.'],['vehicle_movements','PK id; UNIQUE source_key; index asset/period/status và driver/period/status','asset_id, driver_id, station_id, status, period, revision; JSON chứa assistantId, type, group, from/to, departAt/arriveAt, kmStart/kmEnd/manualKm/kmReason, actualLiters, sourceId/sourceType/sourceLeg, sourceHash, sourceChanged, journeyId/journeyPattern/legIndex.'],['vehicle_movements.payload_json.snapshot','Bản chụp theo phiên xác nhận','date, actualKm, codes, parts[{rateId,code,group,value,unit,version,liters,formula}], expectedLiters, actualLiters, varianceLiters, assignmentId, rule. A+B có đúng 2 parts; các nhóm khác 1 part.'],['movement_payroll_periods','PK id; UNIQUE(period,scope)','period, stationIds, movementIds, snapshot tổng hợp tài xế, closedBy/closedAt; từng dòng được chuyển locked trong cùng transaction.'],['movement_adjustments','PK id; movement_id; status','driverId, period, deltaKm, deltaExpectedLiters, deltaActualLiters, reason; pending → approved, người lập không tự duyệt.'],['movement_audit','PK id; entity_id, station_id','JSON before/after, action, actor, at. Bao gồm đổi nhóm, cấu hình, gán xe, xác nhận, chốt và điều chỉnh.'],['ERP thiết bị, nhân viên, kinh doanh, sửa chữa','Khóa tham chiếu nghiệp vụ đã có','Tra qua dữ liệu ERP hiện hành có kiểm tra tồn tại/scope tại API; không tạo bản sao danh mục thiết bị/nhân viên riêng. Các quan hệ ngoài module là logic, không tuyên bố có FK SQL tới app_shared_state.']])+ '<pre>'+E(erd)+'</pre>')
pseudo='''CONFIRM(leg):
  kiểm tra session, quyền movements.approve, trạm, revision
  nếu đã chốt lương hoặc kỳ/trạm đã chốt: từ chối
  rule = loại lệnh cấu hình
  kiểm tra group thuộc allowed; điều chuyển có tải chỉ A hoặc B; không tải C
  nếu thuộc hành trình 2 chặng: nhóm từng chặng phải khớp pattern đã lưu
  tra assignment của xe tại ngày đi UTC+7
  A -> assignment.kmCode; B -> assignment.tripCode
  C/D/E -> mã có hiệu lực của nhóm, không dùng gán xe
  nếu thiếu mã, không có/không duy nhất phiên bản hiệu lực: từ chối
  km = kmCuối - kmĐầu; hoặc manualKm có lý do
  kiểm tra thiếu tài xế, thời gian, km âm/lùi, overlap, ngưỡng bất thường
  A/C: liters = km * rate / 100
  B/D/E: liters = rate * 1 lần/chặng
  A+B (chỉ giao hàng): liters = A theo km + B một lần
  actualLiters chưa biết -> null; variance chưa biết -> null, không giả bằng 0
  lưu snapshot và audit trong transaction
CLOSE(period,stations):
  yêu cầu hr.approve + movements.approve
  chặn nháp trong kỳ hoặc lệnh có nguồn thay đổi chưa đối chiếu
  khóa mọi dòng confirmed của kỳ/trạm, lưu snapshot kỳ trong một transaction
'''
parts.append('<h2>4. Công thức, pseudocode và 11 ví dụ</h2><pre>'+E(pseudo)+'</pre>'+table(['STT','Loại / nhóm','Đầu vào','Công thức','Kết quả'],examples))
parts.append('<h3>Ví dụ bổ sung theo 5 mẫu điều chuyển vừa chốt</h3><p>Mỗi chặng 100 km; xe gán A1=45 và B1=3. Không tự lấy km khứ hồi làm km một chiều.</p>'+table(['Mẫu','Chặng 1','Chặng 2','Tổng'],[['A+C','45 L','38 L','83 L'],['B+C','3 L','38 L','41 L'],['A+A','45 L','45 L','90 L'],['B+B','3 L','3 L','6 L'],['C+C','38 L','38 L','76 L']]))
parts.append('<h2>5. Tích hợp Kinh doanh – Thiết bị – Nhân sự</h2>'+table(['Sự kiện / API','Dữ liệu / hành vi','Lỗi và đồng bộ lại'],[
['Lưu nguồn sales / maintenance','Backend sau khi nguồn lưu thành công gọi syncSources; tạo nháp theo source_key duy nhất, bỏ điều phối mẹ có phiếu giao con.','Lỗi đồng bộ không rollback chứng từ gốc; báo trạng thái và thử lại bằng Đồng bộ nguồn.'],['GET /api/movements','Danh mục/rules/gán xe, dòng di chuyển, kỳ chốt và điều chỉnh trong scope.','Không có session 401; sai quyền/scope 403.'],['POST /api/movements/sync','Đọc nguồn đã hoàn thành; bỏ trùng; giữ nháp nếu thiếu hành trình.','Giờ nguồn sai để trống và ghi chú, không chặn các nguồn khác; không suy đoán km.'],['POST /api/movements/journey','Tạo đúng 2 chặng, cùng xe, một mẫu hợp lệ; clientRequestId chống gửi trùng.','Chặng 2 lỗi rollback cả hành trình; không lưu nửa lệnh.'],['POST /api/movements/confirm-group / revert-group','Xác nhận hoặc trả về cả hành trình nguyên tử; revisions của cả hai lượt là bắt buộc. Không yêu cầu tài xế hoặc giờ về; dùng ngày đi của lượt đầu làm mốc tính định mức lượt về.','Quyền movements.approve, scope, CSRF và khóa kỳ được kiểm tra; sai revision rollback toàn bộ.'],['POST /api/movements/save / confirm / revert / cancel','Nháp hoặc sửa có lý do; kiểm tra optimistic revision; xác nhận snapshot.','409 khi cũ revision/khóa kỳ; lệnh nguồn thay đổi phải đối chiếu trước xác nhận/chốt.'],['POST /api/movements/assign / configure','Gán từng nhóm A–E và mã tương ứng cho xe, có ngày hiệu lực, lịch sử; cấu hình định mức/rules/ngưỡng.','Gán cần equipment.edit + scope; configure chỉ admin.'],['GET /api/hr/movements?period=YYYY-MM','Theo driverId: số chặng, km/định mức theo A/B/A+B/C/D/E, D/E count, thực tế/chênh lệch nếu có, điều chỉnh đã duyệt.','Chưa có đơn giá nên không cộng tiền thưởng/phạt vào payroll cũ.'],['POST /api/movements/close-period','Chốt theo kỳ và tập trạm; khóa dữ liệu xác nhận.','Chặn nháp cùng kỳ, nguồn đổi chưa đối chiếu và trạm đã chốt.'],['POST /api/movements/adjustment','Lập điều chỉnh số km/lít sau chốt; tài khoản khác duyệt.','Giữ nguyên dòng gốc và snapshot kỳ; không mở khóa/xóa lịch sử.'],['GET /api/movements/audit','Nhật ký theo entity và trạm; giao diện có trước/sau.','Lọc scope server; dữ liệu chuỗi được escape khi render.']]))
parts.append('''<p>Liên kết hai chiều: bảng Điều phối/Phiếu giao và hồ sơ sửa chữa có nút Lịch sử di chuyển theo mã nguồn. Dòng di chuyển có nút Chứng từ gốc. Nếu nguồn đổi sau khi người dùng đã sửa/xác nhận, giữ dữ liệu di chuyển, đánh dấu cần đối chiếu; nếu đã chốt, chỉ ghi nhật ký thay đổi nguồn và yêu cầu điều chỉnh, không viết lại snapshot.</p><h2>6. Giao diện và phân quyền</h2><ul><li><b>Thiết bị → Danh mục:</b> cột Định mức di chuyển hiển thị mã A/B đang hiệu lực; Gán/lịch sử theo xe và gán hàng loạt, chọn ngày áp dụng. Không gán tự động theo năm SX.</li><li><b>Thiết bị → Lịch sử di chuyển:</b> nút Điều chuyển 2 chặng với đúng 5 mẫu; nhập km/tài xế/điểm/giờ riêng từng chặng. Dòng nháp, xác nhận, chốt và hủy phân biệt; lọc xe, tài xế, nguồn, loại, nhóm/mã, ngày và trạng thái.</li><li><b>Điều phối / Phiếu giao:</b> chọn loại hành trình, nhóm tự lọc/default theo rule, hiển thị mã và dầu dự kiến; số km thực tế ghi nhận khi biết.</li><li><b>Cấu hình:</b> danh mục mã/giá trị/đơn vị/hiệu lực/trạng thái/phiên bản; bảng loại lệnh – nhóm và ngưỡng km. Không sửa bằng cách đổi mã nguồn.</li><li><b>Báo cáo:</b> bảng lọc và XLSX; tổng hợp theo xe tách km điều phối/sửa chữa/điều chuyển; tổng hợp lương theo tài xế và kỳ.</li><li><b>Nhân sự → Lương tài xế · Di chuyển:</b> đầu vào lương, số chặng và km theo nhóm, số lần D/E, dầu thực tế nếu có, chốt kỳ/trạm, điều chỉnh sau chốt.</li></ul>''')
parts.append(table(['Thao tác','Quyền server'],[['Xem lịch sử','movements.view + phạm vi trạm'],['Lập/chọn nhóm/sửa nháp','movements.create / edit'],['Xác nhận','movements.approve'],['Gán A/B','equipment.edit + scope xe'],['Đổi danh mục/rules/ngưỡng','Quản trị hệ thống'],['Xem đầu vào lương','hr.view'],['Chốt kỳ','hr.approve và movements.approve'],['Lập điều chỉnh','hr.edit'],['Duyệt điều chỉnh','hr.approve, khác người lập']]))
parts.append('''<p>Admin có thể cấu hình module quyền “Lịch sử di chuyển” tại giao diện phân quyền. Điều độ mặc định được lập/sửa, không tự duyệt; Giám đốc được duyệt. Kế toán cần được cấp thêm HR/movements theo trách nhiệm thực tế. Client chỉ hạn chế thao tác; backend kiểm tra session/CSRF/RBAC/scope/revision.</p><h2>7. Trường hợp biên và rủi ro</h2>'''+table(['Trường hợp','Xử lý'],[['Đổi mã xe giữa kỳ','Assignment có hiệu lực từ/đến; lệnh đã xác nhận/chốt giữ snapshot; lệnh mới tra theo ngày đi.'],['Đổi nhóm sau xác nhận','Yêu cầu lý do; về nháp, audit và xác nhận lại. Riêng mẫu điều chuyển không đổi riêng nhóm một chặng làm sai cặp.'],['Đổi sau chốt','Không cho sửa/hủy; lập điều chỉnh và người khác duyệt.'],['Xe chưa gán A/B','Có thể lưu nháp; không xác nhận A/B. C/D/E không phụ thuộc assignment.'],['Đổi tài xế giữa chuyến','Tách chặng tại thời điểm đổi, không nhân đôi km cho hai tài xế; phụ xe được ghi riêng, chưa có chính sách chia lương.'],['Qua đêm/qua kỳ','Nhập cả ngày và giờ chính xác; không đoán ngày về từ giờ nhỏ hơn. Kỳ theo ngày đi từng chặng.'],['Không có đồng hồ','Dùng manualKm, bắt buộc lý do; không coi thiếu là 0.'],['Trộn mẫu và giao hàng cùng hành trình','Tách dòng D/E và phần chạy đường, không gộp A+D hoặc nhóm khác chưa được phép.'],['Đổi loại lệnh','UI lọc lại nhóm và default; backend kiểm tra lại, không giữ nhóm sai.'],['Có nhiều rate cùng mã/hiệu lực','Chặn không chọn tùy tiện; Admin sửa hiệu lực bằng phiên bản.'],['Cùng xe/tài xế/phụ xe overlap','Chặn xác nhận; tiếp giáp đúng giờ kết thúc/bắt đầu không xem là overlap.'],['Nguồn sửa chữa không chứng minh đã đi garage','Nháp cần khai báo; không suy km/thời gian từ số ngày sửa, không tự tạo chuyến thực tế có lương.'],['Dầu thực tế chưa có','Để null, không hiển thị thiếu dầu như tiết kiệm/thưởng.'],['Cấp dầu theo ngày nhiều chuyến','Không tự phân bổ; cần quy tắc/tham chiếu phân bổ riêng nếu triển khai tiếp.'],['Đồng bộ lặp / mất phản hồi','source_key unique; tạo hành trình có clientRequestId; revision chặn ghi đè.'],['Di chuyển xe qua trạm','Giữ station_id của chứng từ để truy vết/kỳ; quyền đọc/sửa kiểm tra trạm và tài sản trên backend.']]))
parts.append('''<h2>8. Giai đoạn triển khai và checklist UAT</h2>'''+table(['Giai đoạn','Trạng thái'],[['1. Thiết kế và chốt quy tắc','Đã triển khai; cập nhật quyết định 5 mẫu hai chặng của người dùng.'],['2. Nền dữ liệu/API/quyền','Đã có bảng SQLite, transaction, scope, phiên bản, audit, khóa kỳ và điều chỉnh.'],['3. UI/tích hợp nguồn','Đã thêm tab, gán xe, cấu hình, lọc/tổng hợp/Excel, nguồn Kinh doanh và điều chuyển.'],['4. UAT và đưa vào dùng','Kiểm thử tự động và Chrome trên SQLite riêng; sao lưu trước khi thêm bảng vào database đang dùng.'],['5. Công thức ra tiền và kết nối dầu thực tế','Chờ chính sách/đơn giá và quy tắc phân bổ dầu; không tự tính tiền hoặc tự phân bổ khi thiếu dữ liệu.']]))
checks=['Gán A1/B1 theo xe, gán hàng loạt và xem lịch sử; F5 giữ dữ liệu.','Kiểm thử đủ 11 ví dụ công thức; A1/A2=45, A3=42, B1=3, B2=4, C1=38, D1=2, E1=8.','Chọn đủ A+C, B+C, A+A, B+B và C+C; chặn A+B+C, A+B cho một chặng điều chuyển và các cặp khác.','Cửa sổ khứ hồi nhập km một chiều, tạo hai lượt bằng nhau; tổng km = một chiều ×2; lỗi chặng 2 không lưu nửa hành trình.','Nguồn hoàn thành đồng bộ 2 lần không nhân dòng; nguồn thiếu km/ngày đi giữ nháp.','Chặn km lùi, thiếu ngày đi/nhóm/gán mã, ngoài hiệu lực, overlap; thử trường hợp xe không đồng hồ có lý do.','Đổi loại lệnh làm nhóm tự lọc lại; gọi API trực tiếp sai nhóm vẫn bị chặn.','Đổi rate/gán xe sau xác nhận và sau chốt không đổi snapshot cũ.','Sửa confirmed cần lý do và về draft; chốt kỳ chặn nháp/sourceChanged.','Chốt kỳ/trạm nguyên tử; thêm/sửa lệnh lùi vào kỳ đã chốt bị chặn.','Điều chỉnh có lý do, người lập không tự duyệt; người khác duyệt không thay dòng gốc.','Kiểm thử vai trò chỉ xem, Điều độ, Giám đốc, Admin; scope T01 không thấy/sửa T02.','Xuất XLSX có 2 chặng, số km/dầu đúng, chuỗi có dấu nháy hoặc = vẫn là text.','Tổng hợp xe và tài xế/kỳ; không cộng nháp/hủy; dầu chưa biết không coi là 0 tiết kiệm.','Xác minh dữ liệu thử chỉ trong backups, không ghi mẫu vào database đang dùng.']
parts.append('<ol>'+''.join('<li><label><input type="checkbox"> '+E(c)+'</label></li>' for c in checks)+'</ol><p>Chi tiết kiểm thử: outputs/movement-tests.txt; outputs/movement-regression-tests.txt; backups/movement-uat-*/verification.json và ảnh giao diện. Các test kinh doanh cũ không thuộc tính năng này được báo riêng nếu còn thất bại.</p></html>')
(out/'movement-design.html').write_text(''.join(parts),encoding='utf-8');print(out/'movement-design.html')
