const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),core=require('./maintenance_core.js');
function setup(durable,withCodes=false,initialState=null){
 const data={window:{}};runWithERP(fs.readFileSync(require('node:path').join(__dirname,'../database/bootstrap.cjs'),'utf8'),data);const db=data.window.ERP_DB,storage=new Map(),elements=new Map(),alerts=[];
 const get=id=>{if(!elements.has(id))elements.set(id,{id,value:'',textContent:'',innerHTML:'',files:[],options:[],selectedOptions:[],classList:{add(){},remove(){},toggle(){}},parentElement:{querySelector(){return null},insertAdjacentHTML(){},setAttribute(){},classList:{add(){},toggle(){}}},setAttribute(){},insertAdjacentHTML(){},querySelector(){return null},closest(){return{insertAdjacentHTML(){}}}});return elements.get(id)};
 const fields={name:'Thay phụ tùng',unit:'cái',price:'1.000.000',qty:'2',taxRate:'8',taxAmount:'160.000',warrantyDays:'30',amount:'2.160.000'};
 const line={querySelector(selector){const key=selector.match(/data-field="([^"]+)"/)[1];return {value:fields[key],dataset:{manual:'1'}}}};
 const context={window:{ERP_DB:db,MaintenanceCore:core,EquipmentIntegrity:{canEdit:()=>true}},currentUserRole:'Giám Đốc Trạm',document:{readyState:'complete',getElementById:get,body:{insertAdjacentHTML(){}},querySelectorAll:s=>s==='#rh-lines-body tr[data-cost-line]'?[line]:[],querySelector(){return null},addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},console,Date,JSON,Number,Math,Set,Map,setInterval(){},alert:m=>alerts.push(m)};
 if(initialState)storage.set('beton_maintenance_v2',JSON.stringify(initialState));
 if(withCodes){const codes=require('./equipment_codes.js').create(db.equipment);for(const key of Object.keys(db))db[key]=key==='equipment'?codes.equipment(db[key]):codes.remap(db[key]);codes.readJSON=(key,fallback=null)=>storage.has(key)?codes.remap(JSON.parse(storage.get(key))):fallback;context.window.EquipmentCodes=codes}
 if(durable)context.window.MaintenanceStorage=durable;context.window.RepairHistoryCSV=require('./repair_history_csv.js');context.window.MaintenanceImportCommit=require('./maintenance_import_commit.js');context.Blob=Blob;context.URL={createObjectURL:()=> 'blob:backup',revokeObjectURL(){}};context.setTimeout=()=>{};context.document.createElement=()=>({click(){}});context.localStorage.removeItem=k=>storage.delete(k);context.confirm=()=>true;runWithERP(fs.readFileSync(require('node:path').join(__dirname,'maintenance_module.js'),'utf8'),context);return {context,get,db,storage,alerts,app:context.window.MaintenanceApp};
}

test('chạy với mã thiết bị mới, tự cấp MO/RO riêng; CSV nhận mã thiết bị cũ và không nhập trùng sau đổi mã',async()=>{
 const {app,get,storage,context,alerts}=setup(null,true);let state=JSON.parse(storage.get('beton_maintenance_v2'));assert.equal(state.identifierVersion,1);assert.ok(context.window.ERP_DB.equipment.every(x=>/^[XM]\d{5}$/.test(x.id)));
 for(const[k,v]of Object.entries({'wo-asset':'X00001','wo-date':'2025-01-01','wo-provider':'Garage','wo-plan':state.plans.find(p=>p.assetId==='X00001')?.id||''}))get(k).value=v;await app.createWorkOrder({preventDefault(){}});state=JSON.parse(storage.get('beton_maintenance_v2'));assert.equal(state.workOrders.at(-1).id,'MO-00000001');
 for(const[k,v]of Object.entries({'rh-asset':'X00002','rh-start':'2025-01-01','rh-date':'2025-01-02','rh-provider':'Garage A','rh-description':'Sửa máy','rh-reference':'Chứng từ ngoài'}))get(k).value=v;await app.saveRepairHistory({preventDefault(){}});state=JSON.parse(storage.get('beton_maintenance_v2'));assert.equal(state.repairRequests[0].id,'RO-00000001');assert.equal(state.repairRequests[0].legacyReference,'Chứng từ ngoài');
 const csv=context.window.RepairHistoryCSV,row={assetId:'X001',reference:'',startDate:'2025-01-01',completedDate:'2025-01-03',provider:'Garage B',description:'Lịch sử',partName:'Phụ tùng',unit:'cái',price:'100000',qty:'1',taxRate:''},text=core.toCSV(csv.headers,[row,{...row,assetId:'X003'}]),file={value:'file.csv',files:[{name:'file.csv',size:text.length,text:async()=>text}]};await app.importRepairHistoryCSV(file);state=JSON.parse(storage.get('beton_maintenance_v2'));assert.deepEqual(state.repairRequests.map(r=>r.id),['RO-00000001','RO-00000002','RO-00000003']);assert.equal(state.repairRequests[1].assetId,'X00001');assert.equal(state.repairRequests[1].legacyReference,'RO-00000002');await app.importRepairHistoryCSV(file);assert.match(alerts.at(-1),/đã được nhập/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,3);
});

test('phiếu tạo sau chuyển mã không trùng số đã cấp cho lịch sử cũ',async()=>{
 const {app,get,storage}=setup(null,true,{version:2,workOrders:[],repairRequests:[],legacyLogs:[{id:'LOG-M',category:'maintenance',assetId:'X001',date:'2020-01-01',cost:123},{id:'LOG-R',category:'repair',assetId:'X002',date:'2020-01-01',cost:456}]});
 for(const[k,v]of Object.entries({'wo-asset':'X00001','wo-date':'2025-01-01','wo-provider':'Garage'}))get(k).value=v;await app.createWorkOrder({preventDefault(){}});
 for(const[k,v]of Object.entries({'rh-asset':'X00002','rh-start':'2025-01-01','rh-date':'2025-01-02','rh-provider':'Garage','rh-description':'Thay phụ tùng'}))get(k).value=v;await app.saveRepairHistory({preventDefault(){}});const state=JSON.parse(storage.get('beton_maintenance_v2'));assert.equal(state.workOrders[0].id,'MO-00000002');assert.equal(state.repairRequests[0].id,'RO-00000002');assert.equal(state.legacyLogs[0].id,'MO-00000001');assert.equal(state.legacyLogs[1].id,'RO-00000001');
});

test('nhóm lịch sử chứa nút nhập tương ứng; toolbar có đúng ba nhóm chức năng',()=>{
 const {app,get}=setup();let inserted='';get('maint-history-content').insertAdjacentHTML=(_,html)=>inserted=html;
 app.history('repair');assert.match(inserted,/Nhập lịch sử sửa chữa/);assert.match(inserted,/Xuất Excel/);app.history('tire');assert.match(inserted,/Nhập CSV thông tin lốp toàn bộ xe/);
 const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8'),toolbar=html.slice(html.indexOf('id="maint-toolbar"'),html.indexOf('<div class="grid grid-cols-2 lg:grid-cols-5',html.indexOf('id="maint-toolbar"')));
 assert.match(toolbar,/>Bảo dưỡng ▾</);assert.match(toolbar,/>Sửa chữa</);assert.match(toolbar,/>Lốp xe</);assert.match(toolbar,/BOM bảo dưỡng/);assert.match(toolbar,/Lịch sử bảo dưỡng/);assert.doesNotMatch(toolbar,/Nhập lịch sử sửa chữa|Nhập CSV thông tin lốp/);assert.match(toolbar,/xl:flex-nowrap/);
});

test('lọc tháng/năm lưu khoảng ngày, đúng năm nhuận và đồng bộ khi nhập ngày tùy chọn',()=>{
 const {app,get,storage,alerts}=setup();app.setPeriod('year','2024');app.setPeriod('month','2');let saved=JSON.parse(storage.get('beton_maintenance_filters_v3'));assert.equal(saved.from,'2024-02-01');assert.equal(saved.to,'2024-02-29');assert.equal(get('maint-filter-month').value,'2');assert.equal(get('maint-filter-year').value,'2024');
 app.setPeriod('year','2025');saved=JSON.parse(storage.get('beton_maintenance_filters_v3'));assert.equal(saved.to,'2025-02-28');app.setPeriod('month','ALL');assert.equal(get('maint-filter-from').value,'2025-01-01');assert.equal(get('maint-filter-to').value,'2025-12-31');app.setFilter('from','2025-03-10');assert.equal(get('maint-filter-month').value,'CUSTOM');
 const before=storage.get('beton_maintenance_filters_v3');app.setPeriod('year','');assert.match(alerts.at(-1),/Năm phải/);assert.equal(storage.get('beton_maintenance_filters_v3'),before);
});

test('bộ lọc trạm đọc cùng danh mục Thiết bị, cập nhật tên/trạm mới khi render',()=>{
 const {app,get,db,storage}=setup();db.stations=[{id:'T01',name:'Trạm đổi tên',type:'Trạm bê tông'},{id:'NEW',name:'Trạm bổ sung',type:'Trạm bê tông'},{id:'VP',name:'Văn phòng',type:'Văn phòng'}];app.render();assert.match(get('maint-filter-station').innerHTML,/Trạm đổi tên/);assert.match(get('maint-filter-station').innerHTML,/Trạm bổ sung/);assert.doesNotMatch(get('maint-filter-station').innerHTML,/Văn phòng/);app.setFilter('station','NEW');assert.match(get('maint-filter-station').innerHTML,/value="NEW" selected/);db.stations=db.stations.filter(s=>s.id!=='NEW');app.render();assert.equal(JSON.parse(storage.get('beton_maintenance_filters_v3')).station,'ALL');
});

test('nút xuất Excel lịch sử tải đúng XLSX của xe đang xem',async()=>{
 const {app,get,context,storage}=setup();context.window.ExcelExport=require('./excel_export.js');context.window.RepairHistoryExport=require('./repair_history_export.js');
 for(const[k,v]of Object.entries({'rh-asset':'X001','rh-start':'2025-01-01','rh-date':'2025-01-03','rh-provider':'Garage A','rh-description':'Sửa động cơ','rh-reference':'EXCEL-001'}))get(k).value=v;
 await app.saveRepairHistory({preventDefault(){}});const before=storage.get('beton_maintenance_v2');let blob,link;context.URL.createObjectURL=b=>{blob=b;return'blob:excel'};context.document.createElement=()=>link={click(){this.clicked=true}};
 app.history('repair');app.selectHistoryAsset('X001');get('maint-history-filter').value='phụ tùng';app.exportRepairHistoryExcel();
 assert.match(link.download,/^lich-su-sua-chua-X001-.*\.xlsx$/);assert.equal(link.clicked,true);assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');assert.equal(Buffer.from(await blob.arrayBuffer()).readUInt32LE(0),0x04034b50);assert.equal(storage.get('beton_maintenance_v2'),before);
});
test('nhập lịch sử lưu hoàn thành, chi phí gồm VAT, không đổi chỉ số hoặc sinh thanh toán',async()=>{
 const {app,get,db,storage,alerts}=setup(),before=JSON.stringify(db.equipment);
 app.openRepairHistoryEntry('X001');assert.match(get('maint-v2-content').innerHTML,/Nhập lần sửa chữa đã hoàn thành|rh-description/);
 for(const [k,v] of Object.entries({'rh-asset':'X001','rh-start':'2025-01-01','rh-date':'2025-01-03','rh-provider':'Garage A','rh-description':'Sửa động cơ','rh-reference':'OLD-001','rh-system':'Động cơ'}))get(k).value=v;
 await app.saveRepairHistory({preventDefault(){}});
 assert.deepEqual(alerts,[]);let saved=JSON.parse(storage.get('beton_maintenance_v2')),r=saved.repairRequests[0];assert.equal(r.status,'Hoàn thành');assert.equal(r.actualCost,2160000);assert.equal(r.assetId,'X001');assert.equal(r.completedAt.slice(0,10),'2025-01-03');assert.equal(r.legacyReference,'OLD-001');assert.equal(saved.paymentRequests.length,0);assert.ok(saved.audit.some(x=>x.action==='importHistory'));assert.equal(JSON.stringify(db.equipment),before);assert.equal(storage.get('beton_maintenance_sync_dirty'),'1');
 await app.saveRepairHistory({preventDefault(){}});assert.match(alerts.at(-1),/đã có/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,1);
});
test('chặn nhập ngoài phạm vi, ngày sai hoặc tương lai',async()=>{
 const {app,get,context,storage,alerts}=setup();get('rh-asset').value='X001';context.window.EquipmentIntegrity.canEdit=()=>false;
 await app.saveRepairHistory({preventDefault(){}});assert.match(alerts.at(-1),/ngoài phạm vi/);
 context.window.EquipmentIntegrity.canEdit=()=>true;get('rh-start').value='2025-02-01';get('rh-date').value='2025-02-30';
 await app.saveRepairHistory({preventDefault(){}});assert.match(alerts.at(-1),/Ngày hoàn thành/);
 get('rh-date').value='2099-01-01';await app.saveRepairHistory({preventDefault(){}});assert.match(alerts.at(-1),/Ngày hoàn thành/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,0);
});
test('nút nhập mở CSV với file mẫu; import lưu nhiều dòng và chặn nhập lại',async()=>{
 const {app,get,context,storage,alerts}=setup();app.openRepairHistoryImport();assert.match(get('maint-v2-content').innerHTML,/Tải file CSV mẫu/);assert.match(get('maint-v2-content').innerHTML,/Chọn CSV để nhập/);
 const row={assetId:'X001',reference:'CSV-001',startDate:'2025-01-01',completedDate:'2025-01-03',provider:'Garage',description:'Sửa xe',partName:'Phụ tùng',unit:'cái',price:'1000000',qty:'1',taxRate:'8'};
 const text=core.toCSV(context.window.RepairHistoryCSV.headers,[row,{...row,partName:'Nhân công'}]);const file={value:'import.csv',files:[{name:'import.csv',size:text.length,text:async()=>text}]};
 await app.importRepairHistoryCSV(file);let state=JSON.parse(storage.get('beton_maintenance_v2'));assert.equal(state.repairRequests.length,1);assert.equal(state.repairRequests[0].parts.length,2);assert.equal(state.repairRequests[0].actualCost,2160000);assert.ok(!storage.has('beton_maintenance_pre_repair_csv_backup'));assert.ok(state.audit.some(x=>x.entity==='repairHistoryImport'));assert.equal(file.value,'');
 await app.importRepairHistoryCSV(file);assert.match(alerts.at(-1),/đã được nhập/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,1);
});
test('hết dung lượng không làm bẩn bộ nhớ; nhập lại sau khi lưu được chỉ thêm một phiếu',async()=>{
 const {app,context,storage,alerts}=setup();const old=storage.get('beton_maintenance_v2'),put=context.localStorage.setItem;
 const row={assetId:'X001',reference:'',startDate:'2025-01-01',completedDate:'2025-01-03',provider:'Garage',description:'Sửa xe',partName:'Phụ tùng',unit:'cái',price:'1000000',qty:'1',taxRate:''};
 const text=core.toCSV(context.window.RepairHistoryCSV.headers,[row]),file={value:'import.csv',files:[{name:'import.csv',size:text.length,text:async()=>text}]};
 context.localStorage.setItem=(key,value)=>{if(key==='beton_maintenance_v2'){let e=Error('quota exceeded');e.name='QuotaExceededError';throw e}put(key,value)};
 await app.importRepairHistoryCSV(file);assert.equal(storage.get('beton_maintenance_v2'),old);assert.match(alerts.at(-1),/Không có phiếu mới nào/);
 context.localStorage.setItem=put;await app.importRepairHistoryCSV(file);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,1);
 await app.importRepairHistoryCSV(file);assert.match(alerts.at(-1),/đã được nhập trước/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.length,1);
});
test('chế độ IndexedDB nhập khi localStorage đầy, hoàn tác lỗi và đồng bộ SQLite',async()=>{
 const {create}=require('./maintenance_storage.js'),dbStore=new Map();let failed=false;
 const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const driver={read:async k=>clone(dbStore.get(k)),async commit(value,version,meta,backups={}){if(failed)throw Error('IndexedDB disk full');if((dbStore.get('meta')?.version||0)!==version)throw Error('Conflict');dbStore.set('state',clone(value));dbStore.set('meta',{...meta,version:version+1});for(const[k,v]of Object.entries(backups))dbStore.set('backup:'+k,clone(v));return version+1},close(){}};
 const durable=create({driver,localStorage:{getItem:()=>null}}),{app,context,storage,alerts}=setup(durable);await app.ready;
 assert.ok(durable.isReady());assert.equal(storage.get('beton_maintenance_v2'),undefined);assert.equal(typeof app.catalogWarnings('X001').filter,'function');
 const row={assetId:'X001',startDate:'2025-01-01',completedDate:'2025-01-03',provider:'Garage',description:'Sửa xe trong IDB',partName:'Phụ tùng',unit:'cái',price:'1000000',qty:'1',taxRate:''},text=core.toCSV(context.window.RepairHistoryCSV.headers,[row]),file={value:'x.csv',files:[{name:'x.csv',size:text.length,text:async()=>text}]};
 const put=context.localStorage.setItem;context.localStorage.setItem=()=>{throw Error('localStorage full')};
 await app.importRepairHistoryCSV(file);assert.equal(durable.read().repairRequests.length,1);assert.equal(durable.read().repairRequests[0].actualCost,1000000);assert.equal(storage.get('beton_maintenance_v2'),undefined);
 const second={...row,description:'Phiếu khác'},text2=core.toCSV(context.window.RepairHistoryCSV.headers,[second]),file2={files:[{name:'two.csv',size:text2.length,text:async()=>text2}]};failed=true;await app.importRepairHistoryCSV(file2);assert.match(alerts.at(-1),/IndexedDB disk full/);assert.equal(durable.read().repairRequests.length,1);
 failed=false;await app.importRepairHistoryCSV(file2);assert.equal(durable.read().repairRequests.length,2);
 context.localStorage.setItem=put;put('beton_maintenance_api_url','http://localhost:5001');let pushed;
 context.window.AuthAPI={};context.location={origin:'http://localhost:5001'};
 context.fetch=async(url,options)=>{if(options?.method==='PUT'){pushed=JSON.parse(options.body);return{ok:true,json:async()=>({revision:1})}}return{ok:true,json:async()=>({revision:0,state:null})}};
 await app.syncNow();assert.equal(pushed.state.repairRequests.length,2);assert.equal(durable.metadata().remoteRevision,1);assert.equal(durable.metadata().dirty,false);
 const reopened=create({driver,localStorage:{getItem:()=>null}});await reopened.initialize();assert.equal(reopened.read().repairRequests.length,2);
});


test('tìm dịch vụ/phụ tùng trên tất cả xe, giữ khi chọn xe và xuất Excel',()=>{
 const initial={version:2,repairRequests:[{id:'RO-00000001',assetId:'X001',status:'Hoàn thành',completedAt:'2025-01-03',parts:[{name:'Thay lọc dầu',qty:1,price:100},{name:'Nhân công',qty:1,price:20}]},{id:'RO-00000002',assetId:'X002',status:'Hoàn thành',completedAt:'2025-01-04',parts:[{name:'Thay lọc dầu',qty:1,price:200}]}]};
 const {app,get,context}=setup(null,false,initial);let toolbar='';get('maint-history-content').insertAdjacentHTML=(_,html)=>toolbar=html;
 app.history('repair');assert.match(toolbar,/Tìm dịch vụ \/ phụ tùng/);
 get('maint-history-filter').value='LỌC DẦU';app.renderHistory();assert.match(get('maint-history-rows').innerHTML,/Thay lọc dầu/);assert.doesNotMatch(get('maint-history-rows').innerHTML,/Nhân công/);assert.match(get('maint-history-rows').innerHTML,/RO-00000002/);
 let selection;context.window.ExcelExport={workbook:report=>{selection=report;return 'xlsx'}};context.window.RepairHistoryExport=require('./repair_history_export.js');app.exportRepairHistoryExcel();assert.equal(selection.rows.length,2);
 app.selectHistoryAsset('X001');assert.equal(get('maint-history-filter').value,'LỌC DẦU');assert.doesNotMatch(get('maint-history-rows').innerHTML,/RO-00000002/);
 get('maint-history-filter').value='không tồn tại';app.renderHistory();assert.match(get('maint-history-rows').innerHTML,/Không có phụ tùng/);
 get('maint-history-filter').value='';app.selectHistoryAsset('');assert.match(get('maint-history-content').innerHTML,/Số phiếu/);
});


test('tìm kiếm đợi ngừng gõ, chờ gõ dấu và giữ khung bảng giữa các lần lọc',()=>{
 const {app,get,context}=setup();const pending=new Map();let next=0;
 context.setTimeout=fn=>{pending.set(++next,fn);return next};context.clearTimeout=id=>pending.delete(id);
 const flush=()=>{const jobs=[...pending.values()];pending.clear();jobs.forEach(fn=>fn())};
 app.history('repair');let renders=0,html=get('maint-history-content').innerHTML;
 Object.defineProperty(get('maint-history-content'),'innerHTML',{get:()=>html,set:v=>{renders++;html=v}});
 get('maint-history-filter').value='lọc';app.scheduleHistorySearch({});get('maint-history-filter').value='lọc dầu';app.scheduleHistorySearch({});assert.equal(pending.size,1);assert.equal(renders,0);flush();assert.equal(renders,1);
 get('maint-history-filter').value='nhân công';app.scheduleHistorySearch({});flush();assert.equal(renders,1);
 app.scheduleHistorySearch({});app.scheduleHistorySearch({isComposing:true});assert.equal(pending.size,0);
 app.scheduleHistorySearch({});app.selectHistoryAsset('X001');assert.equal(pending.size,0);
});


test('tạo nhiều yêu cầu cùng xe, phiếu đang mở lên đầu và nhãn ngày đề nghị',async()=>{
 const initial={version:2,repairRequests:[{id:'OLD-COMPLETE',assetId:'X001',status:'Hoàn thành',date:'2025-01-01',createdAt:'2099-01-01'},{id:'OLD-OPEN',assetId:'X001',status:'Garage SC',date:'2025-01-02',createdAt:'2025-01-02'}]};
 const {app,get,storage}=setup(null,false,initial);app.openWork('X001','repair');app.openForm('X001','repair');assert.match(get('maint-v2-content').innerHTML,/Ngày đề nghị sửa chữa/);assert.match(get('maint-v2-content').innerHTML,/rr-cause/);
 for(const[k,v]of Object.entries({'rr-asset':'X001','rr-date':'2025-01-03','rr-provider':'Garage','rr-cause':'Lỗi mới','rr-severity':'Trung bình'}))get(k).value=v;
 await app.createRepair({preventDefault(){}});const rows=JSON.parse(storage.get('beton_maintenance_v2')).repairRequests;assert.equal(rows.length,3);const html=get('maint-drawer-content').innerHTML;assert.ok(html.indexOf(rows[2].id)<html.indexOf('OLD-COMPLETE'));assert.ok(html.indexOf('OLD-OPEN')<html.indexOf('OLD-COMPLETE'));
});

test('báo giá chỉ có ảnh, xem ảnh để duyệt và không nhập chi phí',async()=>{
 const {app,get,context,storage}=setup(null,false,{version:2,repairRequests:[{id:'RO-IMAGE',assetId:'X001',status:'Garage BG',provider:'Garage A',date:'2025-01-01'}]});
 context.FileReader=class {readAsDataURL(){this.result='data:image/png;base64,aGVsbG8=';this.onload()}};
 app.openRepairQuote('RO-IMAGE');const form=get('maint-v2-content').innerHTML;assert.match(form,/rq-preview/);assert.doesNotMatch(form,/data-field="name"[^>]*required/);
 get('rq-date').value='2025-01-02';get('rq-file').files=[{name:'bao-gia.png',type:'image/png',size:100}];await app.saveRepairQuote({preventDefault(){}},'RO-IMAGE');
 let row=JSON.parse(storage.get('beton_maintenance_v2')).repairRequests[0];assert.equal(row.status,'Duyệt BG');assert.equal(row.quote.total,null);assert.equal(row.quote.parts.length,0);
 assert.match(get('maint-drawer-content').innerHTML,/<img[^>]*src="data:image\/png/);await app.approveRepairQuote('RO-IMAGE');assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).repairRequests[0].status,'Garage SC');
});


test('nghiệm thu tự cấp NT, chọn nhân viên và xuất bản nháp từ thông tin đang nhập',async()=>{
 const initial={version:2,repairRequests:[{id:'RO-OLD',assetId:'X002',status:'Hoàn thành',acceptance:{number:'NT-00000009'}},{id:'RO-NEW',assetId:'X001',status:'Nghiệm thu',date:'2025-01-01',description:'Nội dung cũ'},{id:'RO-NEXT',assetId:'X002',status:'Nghiệm thu',date:'2025-01-01'}]};
 const {app,get,context,storage,db}=setup(null,false,initial);db.employees=[{code:'NV-CUSTOM',name:'Nhân viên mới',title:'Kỹ thuật trưởng'},{code:'NV-USE',name:'Người sử dụng',title:'Trưởng trạm'}];
 await app.openCompleteRepair('RO-NEW');assert.match(get('maint-v2-content').innerHTML,/NT-00000010/);assert.match(get('maint-v2-content').innerHTML,/Nhân viên mới/);assert.match(get('maint-v2-content').innerHTML,/exportRepairAcceptanceExcel\(&quot;RO-NEW&quot;,true\)/);assert.match(get('maint-v2-content').innerHTML,/id="rc-acceptance-no"[^>]*readonly/);
 app.selectAcceptanceEmployee('rc-accepted-by','NV-CUSTOM');assert.equal(get('rc-accepted-title').value,'Kỹ thuật trưởng');app.selectAcceptanceEmployee('rc-asset-rep','NV-USE');assert.equal(get('rc-asset-title').value,'Trưởng trạm');
 for(const[k,v]of Object.entries({'rc-request-id':'RO-NEW','rc-date':'2025-01-03','rc-description':'Nội dung vừa sửa chưa lưu','rc-accepted-by':'NV-CUSTOM','rc-garage-rep':'Garage Name','rc-garage-title':'Giám đốc garage','rc-asset-rep':'NV-USE','rc-conclusion':'Đạt yêu cầu'}))get(k).value=v;
 const select=context.document.querySelectorAll;context.document.querySelectorAll=s=>select(s==='#rc-lines-body tr[data-cost-line]'?'#rh-lines-body tr[data-cost-line]':s);
 const before=storage.get('beton_maintenance_v2');let exported;context.window.ExcelExport=require('./excel_export.js');const writer=require('./repair_acceptance_export.js');context.window.RepairAcceptanceExport={workbook:(row,...args)=>{exported=row;return writer.workbook(row,...args)}};
 app.exportRepairAcceptanceExcel('RO-NEW',true);assert.equal(exported.description,'Nội dung vừa sửa chưa lưu');assert.equal(exported.acceptance.number,'NT-00000010');assert.equal(exported.acceptance.acceptedBy,'Nhân viên mới');assert.equal(exported.acceptance.garageRepresentativeTitle,'Giám đốc garage');assert.equal(exported.actualCost,2160000);assert.equal(storage.get('beton_maintenance_v2'),before);
 get('rc-description').value='Lần sửa thứ hai';app.exportRepairAcceptanceExcel('RO-NEW',true);assert.equal(exported.description,'Lần sửa thứ hai');
 await app.completeRepair({preventDefault(){}},'RO-NEW');let saved=JSON.parse(storage.get('beton_maintenance_v2')).repairRequests.find(r=>r.id==='RO-NEW');assert.equal(saved.acceptance.acceptedById,'NV-CUSTOM');assert.equal(saved.acceptance.acceptedByTitle,'Kỹ thuật trưởng');assert.equal(saved.acceptance.assetRepresentativeTitle,'Trưởng trạm');assert.equal(saved.acceptance.number,'NT-00000010');
 await app.openCompleteRepair('RO-NEW');assert.match(get('maint-v2-content').innerHTML,/NT-00000010/);await app.openCompleteRepair('RO-NEXT');assert.match(get('maint-v2-content').innerHTML,/NT-00000011/);assert.equal(JSON.parse(storage.get('beton_maintenance_v2')).acceptanceSequence,11);
 await app.openCompleteRepair('RO-NEW');assert.match(get('maint-v2-content').innerHTML,/NT-00000010/);await app.openCompleteRepair('RO-NEXT');assert.match(get('maint-v2-content').innerHTML,/NT-00000011/);
 app.openWork('X001','repair');assert.doesNotMatch(get('maint-drawer-content').innerHTML,/Xuất biên bản Excel/);
});

// Load the same shared helpers as index.html in isolated module/inline VM fixtures.
function runWithERP(code,context={},...args){context.window ||= {};context.window.ERPUtils ||= require('./erp_logic.js');context.ERPUtils ||= context.window.ERPUtils;context.todayISO ||= context.ERPUtils.todayISO;context.escapeHtml ||= context.ERPUtils.escapeHtml;context.window.RecoveryCache ||= require('./recovery_cache.js');return vm.runInNewContext(code,context,...args)}
