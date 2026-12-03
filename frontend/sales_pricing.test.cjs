const test=require('node:test'),assert=require('node:assert/strict'),p=require('./sales_pricing.js');
test('bảng chờ duyệt không thay thế, duyệt bảng mới giữ tra cứu ngày lịch sử và khu vực',()=>{
 const old={code:'OLD-M200',sheetCode:'OLD',stationId:'T01',ward:'Phường A',province:'Tỉnh B',grade:'M200',fromDate:'2026-01-01',priceM3:100,status:'Đã duyệt'};
 const next={...old,code:'NEW-M200',sheetCode:'NEW',fromDate:'2026-06-01',priceM3:200,status:'Chờ duyệt'};const rows=[old,next];
 assert.equal(p.endDate(old,rows),'');assert.equal(p.find(rows,'M200','T01','','','2026-07-01','Phường A','Tỉnh B').priceM3,100);
 next.status='Đã duyệt';assert.equal(p.endDate(old,rows),'2026-05-31');assert.equal(p.status(old,rows,'2026-07-01'),'Hết hạn');assert.equal(p.status(old,rows,'2026-05-01'),'Còn hạn');
 assert.equal(p.find(rows,'M200','T01','','','2026-05-31','Phường A','Tỉnh B').priceM3,100);assert.equal(p.find(rows,'M200','T01','','','2026-06-01','Phường A','Tỉnh B').priceM3,200);
 assert.equal(p.find(rows,'M200','T01','','','2026-07-01'),undefined);assert.equal(p.find(rows,'M200','T02','','','2026-07-01','Phường A','Tỉnh B'),undefined);
 const older={...old,fromDate:'2025-01-01',sheetCode:'OLDER'};rows.push(older);assert.equal(p.endDate(older,rows),'2025-12-31');assert.equal(p.status(next,rows,'2026-05-01'),'Chưa đến hiệu lực');
});
