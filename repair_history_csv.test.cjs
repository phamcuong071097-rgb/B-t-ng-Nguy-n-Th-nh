const test=require('node:test'),assert=require('node:assert/strict'),csv=require('./repair_history_csv.js'),C=require('./maintenance_core.js');
const assets=[{id:'X001',stationId:'T01'},{id:'X002',stationId:'T02'}];
const row={assetId:'X001',reference:'SC-CU-001',startDate:'2025-01-01',completedDate:'2025-01-03',provider:'Garage A',description:'Sửa động cơ',partName:'Phụ tùng',unit:'cái',price:'1.000.000',qty:'2',taxRate:'8',warrantyDays:'30'};
const text=rows=>C.toCSV(csv.headers,rows);
test('gộp chứng từ nhiều dòng, tính thuế và bảo hành; bỏ qua dòng mẫu chưa điền',()=>{
 const result=csv.prepare(text([row,{...row,partName:'Nhân công',unit:'công',price:'500000',qty:'1',taxAmount:'40000'},{assetId:'X002',equipmentName:'Tên thiết bị'}]),assets,[],'2026-11-30');
 assert.equal(result.records.length,1);assert.equal(result.records[0].parts.length,2);assert.equal(result.records[0].actualCost,2700000);assert.equal(result.records[0].warrantyUntil,'2025-02-02');assert.equal(result.records[0].status,'Hoàn thành');assert.equal(result.skipped,1);
});
test('dòng mô tả tiếng Việt được giữ trong mẫu và bỏ qua khi nhập',()=>{
 const content=text([csv.description,row]);assert.match(content,/Đơn giá trước thuế/);
 const result=csv.prepare(content,assets,[],'2026-11-30');assert.equal(result.records.length,1);assert.equal(result.records[0].legacyReference,row.reference);assert.equal(result.skipped,0);
 assert.throws(()=>csv.prepare(text([csv.description,{...row,qty:'0'}]),assets,[],'2026-11-30'),/Dòng 3/);
});
test('chặn chứng từ trùng, ngoài quyền và dữ liệu chung không đồng nhất',()=>{
 assert.throws(()=>csv.prepare(text([row]),assets,[{assetId:'X001',legacyReference:'sc-cu-001'}],'2026-11-30'),/đã được nhập/);
 assert.throws(()=>csv.prepare(text([row]),assets,[],'2026-11-30',()=>false),/ngoài phạm vi/);
 assert.throws(()=>csv.prepare(text([row,{...row,provider:'Garage khác'}]),assets,[],'2026-11-30'),/không đồng nhất/);
});
test('chặn ngày, số tiền sai và thiếu cột; không ghi dở file có dòng lỗi',()=>{
 for(const value of [{...row,completedDate:'2025-02-30'},{...row,completedDate:'2099-01-01'},{...row,qty:'0'},{...row,price:'-1'},{...row,taxRate:'101'}])assert.throws(()=>csv.prepare(text([row,value]),assets,[],'2026-11-30'));
 assert.throws(()=>csv.prepare('assetId,reference\nX001,1',assets,[],'2026-11-30'),/Thiếu cột/);
});
test('lỗi thiếu dữ liệu chỉ rõ các cột cần điền ở dòng 3 dưới dòng hướng dẫn',()=>{
 assert.throws(()=>csv.prepare(text([csv.description,{...row,reference:'',unit:''}]),assets,[],'2026-11-30'),error=>/Dòng 3/.test(error.message)&&!/Số chứng từ \(reference\)/.test(error.message)&&/Đơn vị tính \(unit\)/.test(error.message)&&!error.message.includes('Garage / đơn vị sửa chữa (provider)'));
});
test('trống mã tự tạo và gộp nhiều phụ tùng; khác nội dung tạo phiếu khác; không đụng mã sẵn có',()=>{
 const blank={...row,reference:''},reserved={assetId:'X001',legacyReference:'SC-X001-20250103-001'};
 const content=text([blank,{...blank,partName:'Nhân công'},{...blank,description:'Sửa phanh'}]);
 const result=csv.prepare(content,assets,[reserved],'2026-11-30');assert.equal(result.records.length,2);assert.equal(result.records[0].parts.length,2);assert.equal(result.records[0].legacyReference,'SC-X001-20250103-002');assert.equal(result.records[1].legacyReference,'SC-X001-20250103-003');assert.equal(result.records[0].autoReference,true);
 assert.equal(csv.prepare(content,assets,[reserved],'2026-11-30').records[0].legacyReference,result.records[0].legacyReference);
 assert.throws(()=>csv.prepare(content,assets,[reserved,...result.records],'2026-11-30'),/đã được nhập trước/);
 assert.throws(()=>csv.prepare(text([{...blank,partName:'Nhân công'},blank]),assets,result.records,'2026-11-30'),/đã được nhập trước/);
});
test('đọc ngày Việt Nam, số tiền thập phân Excel và thuế trống không cộng tiền',()=>{
 assert.equal(csv.normalizeDate('1/6/2026'),'2026-06-01');assert.equal(csv.normalizeDate('01-06-2026'),'2026-06-01');assert.equal(csv.normalizeDate('2026-6-1'),'2026-06-01');assert.equal(csv.normalizeDate('31/02/2026'),null);
 const result=csv.prepare(text([{...row,startDate:'1/6/2026',completedDate:'1/6/2026',price:'972857.14',qty:'1',taxRate:''}]),assets,[],'2026-11-30');assert.equal(result.records[0].date,'2026-06-01');assert.equal(result.records[0].parts[0].price,972857.14);assert.equal(result.records[0].parts[0].taxAmount,0);assert.equal(result.records[0].actualCost,972857);
 assert.throws(()=>csv.prepare(text([{...row,startDate:'31/2/2026'}]),assets,[],'2026-11-30'),/startDate.*31\/2\/2026/);
});
