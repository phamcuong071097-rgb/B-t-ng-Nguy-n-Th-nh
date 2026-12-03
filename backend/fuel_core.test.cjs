const test = require('node:test');
const assert = require('node:assert/strict');
const FuelCore = require('../frontend/fuel_core.js');

test('tính km chạy theo mốc đồng hồ đầu và cuối kỳ, không dùng số tích lũy', () => {
  const result = FuelCore.summarizeAsset({
    asset:{id:'X001',unit:'km'},
    norms:[{id:'N1',assetId:'X001',unit:'km',value:40,effectiveFrom:'2026-01-01'}],
    readings:[{assetId:'X001',date:'2026-10-31',km:120000},{assetId:'X001',date:'2026-11-30',km:120500}],
    issues:[{id:'F1',assetId:'X001',date:'2026-11-15',liters:220,unitPrice:20000,status:'Hợp lệ'}],
    from:'2026-11-01',to:'2026-11-30'
  });
  assert.equal(result.distance,500);
  assert.equal(result.theoreticalLiters,200);
  assert.equal(result.actualLiters,220);
  assert.equal(result.actualRate,44);
  assert.equal(result.cost,4400000);
  assert.equal(result.varianceLiters,20);
});

test('xe chưa có mốc trước kỳ dùng hai lần ghi trong kỳ, một lần ghi thì chờ mốc tiếp theo', () => {
  const input={asset:{id:'X001',unit:'km'},norms:[{assetId:'X001',unit:'km',value:40,effectiveFrom:'2026-01-01'}],issues:[],from:'2026-11-01',to:'2026-11-30'};
  const first={assetId:'X001',date:'2026-11-10',km:120000,createdAt:'2026-11-10T08:00:00'};
  const second={assetId:'X001',date:'2026-11-27',km:120150,createdAt:'2026-11-27T08:00:00'};
  assert.equal(FuelCore.summarizeAsset({...input,readings:[first]}).distance,null);
  const result=FuelCore.summarizeAsset({...input,readings:[second,first]});
  assert.equal(result.distance,150);
  assert.equal(result.theoreticalLiters,60);
  assert.equal(result.meterStart.date,'2026-11-10');
  assert.equal(result.meterEnd.date,'2026-11-27');
});

test('chỉ số là lũy tiến: mốc đầu chỉ làm baseline, tính km và lý thuyết từ chênh lệch hai mốc', () => {
  const input={
    asset:{id:'X003',unit:'km',odoInitial:0},
    norms:[{assetId:'X003',unit:'km',value:40,effectiveFrom:'2026-11-01'}],
    readings:[{assetId:'X003',date:'2026-11-10',km:12000},{assetId:'X003',date:'2026-11-27',km:12050}],issues:[],from:'2026-11-01',to:'2026-11-27'
  };
  const result=FuelCore.summarizeAsset(input);
  assert.equal(result.distance,50);
  assert.equal(result.theoreticalLiters,20);
  assert.equal(FuelCore.summarizeAsset({...input,readings:input.readings.slice(1)}).distance,null);
});

test('tính theo giờ máy, loại phiếu hủy khỏi lít và chi phí', () => {
  const result = FuelCore.summarizeAsset({
    asset:{id:'TB009',unit:'giờ'}, norms:[{assetId:'TB009',unit:'giờ',value:10,effectiveFrom:'2026-01-01'}],
    readings:[{assetId:'TB009',date:'2026-11-01',hours:800},{assetId:'TB009',date:'2026-11-30',hours:820}],
    issues:[{assetId:'TB009',date:'2026-11-10',liters:50,unitPrice:20000},{assetId:'TB009',date:'2026-11-20',liters:30,unitPrice:19000,status:'Đã hủy'}],
    from:'2026-11-01',to:'2026-11-30'
  });
  assert.equal(result.distance,20);
  assert.equal(result.theoreticalLiters,200);
  assert.equal(result.actualLiters,50);
  assert.equal(result.cost,1000000);
  assert.equal(result.actualRate,2.5);
});

test('định mức bắt đầu sau đầu tháng nhưng trước mốc đầu vẫn tính được lý thuyết', () => {
  const result=FuelCore.summarizeAsset({
    asset:{id:'X003',unit:'km'},
    norms:[{assetId:'X003',unit:'km',value:35,effectiveFrom:'2026-11-10'}],
    readings:[{assetId:'X003',date:'2026-11-12',km:12000},{assetId:'X003',date:'2026-11-27',km:12200}],
    issues:[],from:'2026-11-01',to:'2026-11-27'
  });
  assert.equal(result.distance,200);
  assert.equal(result.theoreticalLiters,70);
});

test('tách dầu lý thuyết theo hiệu lực định mức giữa kỳ, dùng mốc đồng hồ tại ranh giới', () => {
  const result = FuelCore.summarizeAsset({
    asset:{id:'X003',unit:'km'},
    norms:[
      {id:'N1',assetId:'X003',unit:'km',value:40,effectiveFrom:'2026-01-01',effectiveTo:'2026-11-14'},
      {id:'N2',assetId:'X003',unit:'km',value:50,effectiveFrom:'2026-11-15'}
    ],
    readings:[
      {assetId:'X003',date:'2026-10-31',km:1000},
      {assetId:'X003',date:'2026-11-14',km:1100},
      {assetId:'X003',date:'2026-11-30',km:1300}
    ], issues:[],from:'2026-11-01',to:'2026-11-30'
  });
  assert.equal(result.distance,300);
  assert.equal(result.theoreticalLiters,140);
  assert.equal(result.assessment,'Tiết kiệm');
});

test('đánh dấu thiếu mốc đồng hồ và chỉ số lùi cần kiểm tra', () => {
  const missing=FuelCore.summarizeAsset({asset:{id:'X1',unit:'km'},norms:[],issues:[],readings:[],from:'2026-11-01',to:'2026-11-30'});
  assert.equal(missing.distance,null);
  assert.equal(missing.assessment,'Chưa khai báo định mức');
  const rollback=FuelCore.summarizeAsset({asset:{id:'X2',unit:'km'},norms:[{assetId:'X2',unit:'km',value:20,effectiveFrom:'2026-01-01'}],readings:[{assetId:'X2',date:'2026-11-01',km:100},{assetId:'X2',date:'2026-11-30',km:90}],issues:[],from:'2026-11-01',to:'2026-11-30'});
  assert.equal(rollback.assessment,'Cần kiểm tra · chỉ số lùi');
});


test('GPS mới và GPS cũ không tham gia đồng hồ hoặc tính tiêu hao thủ công',()=>{
 const manual=[{assetId:'X1',date:'2026-11-01',km:100},{assetId:'X1',date:'2026-11-20',km:150}];
 const gps=[{assetId:'X1',date:'2026-11-25',gpsIndex:900,km:null,tracking:{provider:'tracking.vn'}},{assetId:'X1',date:'2026-11-30',km:999,tracking:{provider:'tracking.vn'}}];
 const input={asset:{id:'X1',unit:'km'},from:'2026-11-01',to:'2026-11-30'};
 assert.deepEqual(FuelCore.summarizeAsset({...input,readings:[...manual,...gps]}),FuelCore.summarizeAsset({...input,readings:manual}));
});
