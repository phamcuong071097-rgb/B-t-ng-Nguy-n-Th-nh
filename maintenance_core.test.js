const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('./maintenance_core');

test('mốc đến trước theo km, giờ hoặc ngày và cảnh báo đúng ngưỡng', () => {
  const plan = { cycleKm:5000, cycleHours:100, cycleDays:30, warningKm:500, warningHours:10, warningDays:7 };
  const baseline = { lastKm:10000, lastHours:200, lastDate:'2026-11-01' };
  const normal = core.calculateDue(plan,baseline,{km:13000,hours:260},'2026-11-10');
  assert.equal(normal.level,'normal');
  assert.equal(normal.nextKm,15000);
  assert.equal(normal.nextHours,300);
  assert.equal(normal.nextDate,'2026-12-01');
  const soon = core.calculateDue(plan,baseline,{km:14600,hours:260},'2026-11-10');
  assert.equal(soon.level,'soon');
  const overdue = core.calculateDue(plan,baseline,{km:13000,hours:301},'2026-11-10');
  assert.equal(overdue.level,'overdue');
  assert.equal(core.calculateDue(plan,null,{km:13000,hours:260},'2026-11-10').level,'unknown');
});

test('chỉ số lùi được tách ra thay vì ghi đè', () => {
  const result = core.acceptReading({km:10000,hours:500},{km:9900,hours:520});
  assert.equal(result.accepted.km,10000);
  assert.equal(result.accepted.hours,520);
  assert.equal(result.anomalies.length,1);
  assert.equal(result.anomalies[0].field,'km');
});

test('km lốp cộng nhiều lần lắp nhưng không đếm thời gian trong kho', () => {
  const events = [
    {action:'install',date:'2026-01-01',km:10000},
    {action:'remove',date:'2026-02-01',km:15000},
    {action:'install',date:'2026-03-01',km:20000}
  ];
  assert.equal(core.tireDistance(events,23000),8000);
});

test('chi phí sửa chữa gồm thuế, ngày dừng xe và hạn bảo hành', () => {
  assert.equal(core.repairLineTotal({price:100000,qty:2,taxRate:10}),220000);
  assert.equal(core.repairLineTotal({price:50000,qty:1,taxRate:0}),50000);
  assert.equal(core.repairLineTotal({price:100000,qty:0,taxRate:10}),null);
  assert.equal(core.downtimeDays('2026-11-24','2026-11-26'),3);
  assert.equal(core.downtimeDays('2026-11-27','2026-11-26'),null);
  assert.equal(core.addMonths('2026-11-26',6),'2027-05-26');
  assert.equal(core.addMonths('2026-01-31',1),'2026-02-28');
  assert.equal(core.parseVnMoney('1.234.567,50'),1234567.5);
  assert.equal(core.parseVnMoney('1.234.56'),null);
  assert.equal(core.formatVnMoney(1234567.5),'1.234.567,5');
  assert.equal(core.repairLineTotal({price:'100.000',qty:'2',taxRate:10,taxAmount:'15.000'}),215000);
  assert.equal(core.suggestedTax({price:'100.000',qty:'2',taxRate:10}),20000);
});

test('tổng chi phí chỉ tính phiếu hoàn thành và lọc theo trạm, kỳ', () => {
  const state = {
    workOrders:[{stationId:'T01',status:'Hoàn thành',completedAt:'2026-11-20T12:00:00Z',actualCost:100000},{stationId:'T01',status:'Kế hoạch',date:'2026-11-21',estimatedCost:300000}],
    repairRequests:[{stationId:'T01',status:'Hoàn thành',completedAt:'2026-11-22T12:00:00Z',actualCost:200000}],
    tireEvents:[{stationId:'T01',date:'2026-11-23',cost:50000},{stationId:'T02',date:'2026-11-23',cost:90000}]
  };
  assert.deepEqual(core.costTotals(state,'2026-11-01','2026-11-30','T01'),{maintenance:100000,repair:200000,tire:50000,total:350000});
  assert.equal(core.costTotals(state,'2026-12-01','2026-12-31','T01').total,0);
});

test('CSV nhập/xuất giữ dấu tiếng Việt và dấu phẩy trong ô', () => {
  const csv=core.toCSV(['assetId','note'],[{assetId:'X001',note:'Bảo dưỡng, thay nhớt'}]);
  assert.deepEqual(core.parseCSV(csv),[{assetId:'X001',note:'Bảo dưỡng, thay nhớt'}]);
});

test('đối soát giữ bản cập nhật mới nhất và hợp nhất bản ghi không trùng', () => {
  const local={version:2,settings:{warningKm:500},plans:[{id:'P1',name:'Mới',updatedAt:'2026-11-26T10:00:00Z'},{id:'P2',name:'Riêng',updatedAt:'2026-11-26T10:00:00Z'}],legacyBomImports:['X004'],maintenanceTrackingResetVersion:1,maintenanceTrackingReset:{at:'2026-11-27T10:00:00Z',baselineIds:['B1'],completedOrderIds:['W1']}};
  const remote={version:2,settings:{warningDays:7},plans:[{id:'P1',name:'Cũ',updatedAt:'2026-11-25T10:00:00Z'},{id:'P3',name:'Máy chủ',updatedAt:'2026-11-25T10:00:00Z'}],legacyBomImports:['X003'],maintenanceTrackingResetVersion:1,maintenanceTrackingReset:{at:'2026-11-27T09:00:00Z',baselineIds:['B2'],completedOrderIds:['W2']}};
  const result=core.mergeStates(local,remote);
  assert.equal(result.state.plans.length,3);
  assert.equal(result.state.plans.find(row=>row.id==='P1').name,'Mới');
  assert.equal(result.conflicts,1);
  assert.equal(result.state.settings.warningDays,7);
  assert.deepEqual(result.state.maintenanceTrackingReset.baselineIds,['B2','B1']);
  assert.deepEqual(result.state.maintenanceTrackingReset.completedOrderIds,['W2','W1']);
  assert.deepEqual(result.state.legacyBomImports,['X003','X004']);
});
