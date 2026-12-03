const test=require('node:test'),assert=require('node:assert/strict'),gps=require('./tracking_daily.js');
const html=rows=>`<table><tr><th>Biển số</th><th>Ngày</th><th>Km GPS</th><th>Chạy(giờ)</th><th>Km lỗi</th><th>Tổng Km(cả Km lỗi)</th></tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const eq=[{id:'X00001',plate:'50F-091.44',unit:'km',stationId:'T01'},{id:'M00001',plate:'LIUG1',unit:'giờ'}],base=[{id:'BASE',assetId:'X00001',unit:'km',date:'2026-11-29',km:1000,status:'Hợp lệ'}],opts={now:'2026-12-01T01:00:00Z'};
test('đọc HTML .xls, lấy Tổng Km cả lỗi, ghép biển số và giữ nguồn',()=>{
 const report=gps.parse(html([['50F09144','30/11/2026','139','4.1','5','144']])),result=gps.prepare(report,eq,base,opts);assert.equal(result.records[0].gpsIndex,1144);assert.equal(result.records[0].tracking.gpsKm,139);assert.equal(result.records[0].tracking.runningHours,4.1);assert.equal(result.records[0].hours,null);
 const again=gps.prepare(report,eq,[...base,...result.records],opts);assert.equal(again.records.length,0);assert.equal(again.preview[0].status,'duplicate');
});
test('thiếu mốc dùng 0, biển số và giờ GPS vẫn cần đối chiếu',()=>{
 const report=gps.parse(html([['50F09144','30/11/2026','139','4.1','','139'],['LIUG1','30/11/2026','0','2','','0'],['UNKNOWN','30/11/2026','10','1','','10']]));
 assert.equal(gps.prepare(report,eq,[],opts).records.length,1);assert.equal(gps.prepare(report,eq,[],opts).records[0].gpsIndex,139);assert.equal(gps.prepare(report,eq,[],opts).records[0].km,null);
 assert.equal(gps.prepare(report,[...eq,{...eq[0],id:'X00002'}],base,opts).records.length,0);
 const old={...base[0],id:'GPS-OLD',date:'2026-11-30',km:1130,tracking:{provider:'tracking.vn',totalKm:130}};assert.equal(gps.prepare(report,eq,[...base,old],opts).records.length,0);
});
test('GPS cộng các ngày đã nhận, ngày thiếu không cộng thêm, chặn ngày hiện tại',()=>{
 const report=gps.parse(html([['50F09144','01/12/2026','3','1','','4'],['50F09144','30/11/2026','139','4.1','','140']]));
 const done=gps.prepare(report,eq,base,{now:'2026-12-02T01:00:00Z'});assert.deepEqual(done.records.map(r=>r.gpsIndex),[1140,1144]);assert.equal(gps.prepare(report,eq,base,opts).records.length,1);
 const gap=gps.parse(html([['50F09144','02/12/2026','20','1','','20']]));assert.equal(gps.prepare(gap,eq,base,{now:'2026-12-03T01:00:00Z'}).records[0].gpsIndex,1020);
});
test('ngày trong file là nguồn chính; dữ liệu sai hoặc trùng khác số bị chặn',()=>{
 const invalid=gps.parse(html([['50F09144','31/11/2026','1','1','','1'],['50F09144','30/11/2026','1','1','','2'],['50F09144','30/11/2026','1','1','','3']]));assert.equal(invalid.errors.length,1);assert.equal(gps.prepare(invalid,eq,base,opts).records.length,0);assert.throws(()=>gps.parse('not a report'));
});


test('GPS dùng mốc gần nhất, giữ km thủ công, không bị chặn bởi mốc tay cùng ngày',()=>{
 const item={...eq[0],odoCurrent:2000},report={reports:[{plate:'50F09144',date:'2026-11-30',totalKm:10}],errors:[]};
 const manual={...base[0],date:'2026-11-30',km:1200};
 const first=gps.prepare(report,[item],[manual],opts).records[0];assert.equal(first.gpsIndex,1200);assert.equal(first.km,null);assert.equal(item.odoCurrent,2000);assert.equal(manual.km,1200);
 const catalog=gps.prepare(report,[item],[],opts).records[0];assert.equal(catalog.gpsIndex,2010);assert.equal(catalog.tracking.baselineSource,'Km hiện tại');
 const next={reports:[{plate:'50F09144',date:'2026-12-02',totalKm:20}],errors:[]};
 const result=gps.prepare(next,[item],[first,{...manual,date:'2026-12-01',km:9000}],{now:'2026-12-03T01:00:00Z'});assert.equal(result.records[0].gpsIndex,9020);
 const old={reports:[{plate:'50F09144',date:'2026-11-29',totalKm:5}],errors:[]};assert.equal(gps.prepare(old,[item],[first],opts).records.length,0);
});


test('ODO Tracking cộng sau mốc thủ công, chốt ngày nhập tay và cho phép mốc thấp hơn',()=>{
 const item={id:'X1',unit:'km',odoCurrent:1000};
 const gps=(date,total)=>({id:date,assetId:'X1',date,unit:'km',km:null,tracking:{provider:'tracking.vn',totalKm:total,baselineKm:1000,baselineDate:'2026-11-28'}});
 const rows=[gps('2026-11-29',10),gps('2026-11-30',20)];
 assert.equal(gpsModule().effectiveOdo(item,rows,'2026-11-30').value,1030);
 const reset={id:'RESET',assetId:'X1',unit:'km',date:'2026-11-29',km:100,isOdoBaseline:true,status:'Hợp lệ'};
 assert.equal(gpsModule().effectiveOdo(item,[...rows,reset],'2026-11-29').value,100);
 assert.equal(gpsModule().effectiveOdo(item,[...rows,reset],'2026-11-30').value,120);
 assert.equal(item.odoCurrent,1000);
 function gpsModule(){return require('./tracking_daily.js')}
});
