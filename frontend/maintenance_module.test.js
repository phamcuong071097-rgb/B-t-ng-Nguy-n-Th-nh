const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const core = require('./maintenance_core');

test('module khởi động với danh mục thật, giữ dữ liệu cũ và không tạo chi phí giả', () => {
  const dbContext = { window:{} };
  runWithERP(fs.readFileSync(path.join(__dirname,'../database/bootstrap.cjs'),'utf8'),dbContext);
  const db = dbContext.window.ERP_DB;
  const storage = new Map();
  const elements = new Map();
  const makeElement = id => ({
    id, value:id==='maint-filter-station'?'ALL':'', innerHTML:'', textContent:'', options:[], selectedOptions:[],
    classList:{add(){},remove(){},toggle(){}},
    parentElement:{insertAdjacentHTML(){},setAttribute(){},classList:{add(){},toggle(){}},querySelector(){return null}},
    insertAdjacentHTML(){}, setAttribute(){}, querySelector(){return null}, closest(){return {insertAdjacentHTML(){}}}
  });
  const get=id => { if(!elements.has(id))elements.set(id,makeElement(id));return elements.get(id); };
  const document = {
    readyState:'complete', getElementById:get, body:{insertAdjacentHTML(){}},
    querySelector(){return {parentElement:{insertAdjacentHTML(){}}}}, querySelectorAll(){return []}, addEventListener(){}
  };
  const context={
    window:{ERP_DB:db,MaintenanceCore:core},document,console,Date,JSON,Number,Math,Set,Map,
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
    setInterval(){},alert(){throw Error('Không được hiện cảnh báo khi khởi động')}
  };
  runWithERP(fs.readFileSync(path.join(__dirname,'maintenance_module.js'),'utf8'),context);
  const saved=JSON.parse(storage.get('beton_maintenance_v2'));
  assert.equal(saved.version,2);
  assert.equal(saved.plans.length,db.maintPlans.length);
  assert.equal(saved.maintenanceTrackingResetVersion,undefined);
  assert.ok(saved.baselines.some(row=>row.id==='legacy-baseline-BD-M004'));
  assert.ok(!saved.plans.find(plan=>plan.id==='legacy-plan-BD-M004')?.deletedAt);
  assert.equal(saved.workOrders.length,0);
  assert.equal(saved.repairRequests.length,0);
  assert.equal(get('maint-kpi-cost').textContent,'0 đ');
  assert.match(get('maintenance-overview-body').innerHTML,/\[M00/);
  assert.equal((get('maintenance-overview-body').innerHTML.match(/<tr onclick=/g)||[]).length,db.equipment.length);
  const station=db.stations[0];
  assert.match(fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),/id="maint-filter-station"/);
  context.window.MaintenanceApp.setFilter('station',station.id);
  assert.equal((get('maintenance-overview-body').innerHTML.match(/<tr onclick=/g)||[]).length,db.equipment.filter(item=>item.stationId===station.id).length);
  assert.equal(JSON.parse(storage.get('beton_maintenance_filters_v3')).station,station.id);
  context.window.MaintenanceApp.setFilter('station','ALL');
  context.window.MaintenanceApp.setFilter('from','2026-11-01');
  context.window.MaintenanceApp.setFilter('to','2026-11-27');
  assert.equal(JSON.parse(storage.get('beton_maintenance_filters_v3')).from,'2026-11-01');
  assert.equal(JSON.parse(storage.get('beton_maintenance_filters_v3')).to,'2026-11-27');
  const freshM004=get('maintenance-overview-body').innerHTML.match(/<tr onclick="MaintenanceApp.openDrawer\(&quot;M004&quot;\)"[\s\S]*?<\/tr>/)?.[0]||'';
  assert.doesNotMatch(freshM004,/Thiết bị mới/);
  assert.match(freshM004,/M004/);
  assert.match(freshM004,/openLatestMaintenance/);
  assert.match(freshM004,/2026-09-29/);assert.match(freshM004,/9\.800 giờ/);
  context.window.MaintenanceApp.openCombinedEditor('','M004');
  assert.match(get('maint-v2-content').innerHTML,/<option value="M004" selected>/);
  assert.match(get('maint-v2-content').innerHTML,/<option value="giờ" selected>/);
  context.window.MaintenanceApp.toggleAsset('X001',true);
  assert.equal((get('maintenance-overview-body').innerHTML.match(/<tr onclick=/g)||[]).length,1);
  assert.match(get('maintenance-overview-body').innerHTML,/\[X001\]/);
  context.window.MaintenanceApp.clearAssets();
  assert.equal((get('maintenance-overview-body').innerHTML.match(/<tr onclick=/g)||[]).length,db.equipment.length);
  assert.ok(storage.has('beton_maintenance_v1_backup'));

  // Chỉ số đồng hồ đã vượt mốc đầu tiên vẫn phải bắt đầu từ Cấp 1 nếu chưa từng bảo dưỡng.
  context.currentUserRole='Giám Đốc Trạm';
  db.equipment.find(row=>row.id==='M004').purchaseDate='2026-11-01';
  get('combined-asset').value='M004';
  get('combined-base').value='30';
  get('combined-unit').value='ngày';
  context.window.MaintenanceApp.saveCombined({preventDefault(){}});
  assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).plans.find(row=>row.assetId==='M004'&&row.level===1).cycleDays,30);
  assert.match(get('maintenance-overview-body').innerHTML.match(/<tr onclick="MaintenanceApp.openDrawer\(&quot;M004&quot;\)"[\s\S]*?<\/tr>/)?.[0]||'',/2026-12-01/);
  const truck=db.equipment.find(row=>row.id==='X001');
  truck.odoCurrent=16000;
  get('combined-asset').value='X001';
  get('combined-base').value='5000';
  get('combined-unit').value='km';
  context.window.MaintenanceApp.saveCombined({preventDefault(){}});
  const firstRow=get('maintenance-overview-body').innerHTML.match(/<tr onclick="MaintenanceApp.openDrawer\(&quot;X001&quot;\)"[\s\S]*?<\/tr>/)?.[0]||'';
  assert.match(firstRow,/Chưa ghi nhận/);
  assert.match(firstRow,/<b>Cấp 1<\/b>/);
  assert.match(firstRow,/5\.000 km \(quá 11\.000 km\)/);
  context.window.MaintenanceApp.openForm('X001','maintenance');
  assert.match(get('maint-v2-content').innerHTML,/<option value="[^"]+" selected>Cấp 1/);
  const firstPlan=JSON.parse(storage.get('beton_maintenance_v2')).plans.find(row=>row.assetId==='X001'&&row.level===1);
  get('base-asset').value='X001';
  get('base-plan').value=firstPlan.id;
  get('base-date').value='2026-11-27';
  get('base-km').value='5000';
  get('base-hours').value='';
  context.window.MaintenanceApp.saveBaseline({preventDefault(){}});
  const afterFirstService=get('maintenance-overview-body').innerHTML.match(/<tr onclick="MaintenanceApp.openDrawer\(&quot;X001&quot;\)"[\s\S]*?<\/tr>/)?.[0]||'';
  assert.doesNotMatch(afterFirstService,/Chưa ghi nhận/);
  assert.match(afterFirstService,/Cấp 2/);
  assert.match(afterFirstService,/10\.000 km \(quá 6\.000 km\)/);
});

test('BOM cũ của X004 được nhận thành kế hoạch Cấp 1 và giữ chi phí dự kiến', () => {
  const data={window:{}};
  runWithERP(fs.readFileSync(path.join(__dirname,'../database/bootstrap.cjs'),'utf8'),data);
  const db=data.window.ERP_DB;
  db.equipment.find(row=>row.id==='X004').odoCurrent=15;
  const storage=new Map([
    ['beton_maintenance_v2',JSON.stringify({version:2,plans:[],boms:[],baselines:[{id:'old-base',assetId:'X004',planId:'legacy-bom-plan-X004-1',lastDate:'2026-09-29',lastKm:9800}],readings:[],workOrders:[{id:'old-work',assetId:'X004',planId:'legacy-bom-plan-X004-1',status:'Hoàn thành',completedAt:'2026-09-29T12:00:00Z',endKm:9800,actualCost:120000}],repairRequests:[],tires:[],tireEvents:[{id:'remove',assetId:'X004',stationId:'T02',position:'1T',date:new Date().toISOString().slice(0,10),action:'replace',replacementRole:'removed',cost:0},{id:'install',assetId:'X004',stationId:'T02',position:'1T',date:new Date().toISOString().slice(0,10),action:'replace',replacementRole:'installed',cost:500000},{id:'rotate',assetId:'X004',stationId:'T02',position:'1P',date:new Date().toISOString().slice(0,10),action:'rotate',cost:0}],alerts:[],audit:[]})],
    ['beton_asset_maintenance_boms',JSON.stringify({X004:[{level:'CAP1',maintenanceType:'KM',cycle:5000,materials:[{name:'Nhớt',unit:'lít',qty:2,price:100000,vat:10}]}]})]
  ]);
  const elements=new Map();
  const get=id=>{
    if(!elements.has(id))elements.set(id,{id,value:'',innerHTML:'',textContent:'',options:[],classList:{add(){},remove(){},toggle(){},contains(){return false}},parentElement:{insertAdjacentHTML(){},setAttribute(){},classList:{add(){},toggle(){}},querySelector(){return null}},insertAdjacentHTML(){},setAttribute(){},querySelector(){return null},closest(){return {insertAdjacentHTML(){}}}});
    return elements.get(id);
  };
  const document={readyState:'complete',getElementById:get,body:{insertAdjacentHTML(){}},querySelector(){return {parentElement:{insertAdjacentHTML(){}}}},querySelectorAll(){return []},addEventListener(){}};
  const context={window:{ERP_DB:db,MaintenanceCore:core},document,console,Date,JSON,Number,Math,Set,Map,localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},setInterval(){},alert(message){throw Error(message)}};
  runWithERP(fs.readFileSync(path.join(__dirname,'maintenance_module.js'),'utf8'),context);
  const state=()=>JSON.parse(storage.get('beton_maintenance_v2'));
  const first=state().plans.find(plan=>plan.assetId==='X004'&&plan.level===1);
  assert.ok(first);
  assert.equal(first.baseInterval,5000);
  assert.equal(get('maint-kpi-tire').textContent,1);
  context.window.MaintenanceApp.setFilter('from','2020-01-01');
  context.window.MaintenanceApp.setFilter('to','2020-01-31');
  assert.equal(get('maint-kpi-tire').textContent,0);
  context.window.MaintenanceApp.setFilter('from',new Date().toISOString().slice(0,8)+'01');
  context.window.MaintenanceApp.setFilter('to',new Date().toISOString().slice(0,10));
  const row=get('maintenance-overview-body').innerHTML.match(/<tr onclick="MaintenanceApp.openDrawer\(&quot;X004&quot;\)"[\s\S]*?<\/tr>/)?.[0]||'';
  assert.match(row,/Cấp 1/);
  assert.doesNotMatch(row,/Xe mới/);
  assert.match(row,/10\.000 km \(còn lại 9\.985 km\)/);
  assert.match(row,/2026-09-29/);assert.match(row,/9\.800 km/);
  assert.equal(state().workOrders.find(order=>order.id==='old-work')?.actualCost,120000);
  assert.equal(state().maintenanceTrackingReset,undefined);
  assert.doesNotMatch(row,/Khai báo kế hoạch\/BOM/);
  context.window.MaintenanceApp.openForm('X004','maintenance');
  get('wo-plan').value=first.id;
  context.window.MaintenanceApp.updateWorkOrderEstimate();
  assert.equal(get('wo-estimated-cost').textContent,'220.000 đ');
  context.window.MaintenanceApp.render();
  assert.equal(state().plans.filter(plan=>plan.assetId==='X004'&&plan.groupId==='legacy-bom:X004').length,4);
  assert.equal(state().boms.filter(bom=>bom.planId===first.id).length,1);
});

// Load the same shared helpers as index.html in isolated module/inline VM fixtures.
function runWithERP(code,context={},...args){context.window ||= {};context.window.ERPUtils ||= require('./erp_logic.js');context.ERPUtils ||= context.window.ERPUtils;context.todayISO ||= context.ERPUtils.todayISO;context.escapeHtml ||= context.ERPUtils.escapeHtml;context.window.RecoveryCache ||= require('./recovery_cache.js');return vm.runInNewContext(code,context,...args)}
