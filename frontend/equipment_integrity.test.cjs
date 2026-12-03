const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {webcrypto}=require('node:crypto');
function setup(){
  const localStorage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
  const messages=[],downloads=[];
  const c={window:{ERP_DB:{equipment:[{id:'X1',stationId:'T01'}],stations:[{id:'T01'}]},crypto:webcrypto},crypto:webcrypto,TextEncoder,localStorage,currentUserRole:'Kế Toán Trạm',location:{origin:'http://localhost:5001'},document:{readyState:'loading',addEventListener(){},getElementById(){return{textContent:'user@example.com'}},createElement(){return{click(){}}}},alert:m=>messages.push(m),confirm:()=>true,Blob:class{constructor(parts){downloads.push(parts.join(''))}},URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},setTimeout(){}};
  runWithERP(fs.readFileSync(require('node:path').join(__dirname,'equipment_integrity.js'),'utf8'),c);return{c,localStorage,messages,downloads,api:c.window.EquipmentIntegrity};
}
test('phạm vi trạm mặc định từ chối, cấp đúng email và đúng trạm mới sửa được',()=>{
 const {c,api,localStorage:s}=setup();assert.equal(api.canEdit({stationId:'T01'}),false);
 s.setItem('beton_equipment_user_stations_v1',JSON.stringify({'user@example.com':['T01']}));
 assert.equal(api.canEdit({stationId:'T01'}),true);assert.equal(api.canEdit({stationId:'T02'}),false);
 c.currentUserRole='Lái Xe';assert.equal(api.canEdit({stationId:'T01'}),false);
 c.currentUserRole='Giám Đốc Trạm';assert.equal(api.canEdit({stationId:'T02'}),true);
});
test('backup SHA-256 giữ ảnh, lịch sử và marker; sửa checksum bị từ chối trước khi ghi',async()=>{
 const {c,api,localStorage:s,downloads,messages}=setup();c.currentUserRole='Giám Đốc Trạm';
 s.setItem('beton_legal_records_v1',JSON.stringify([{id:'old',active:false,attachment:{data:'data:image/png;base64,AA'}}]));
 s.setItem('beton_maintenance_v2',JSON.stringify({version:2,maintenanceTrackingResetVersion:1}));
 await api.exportBackup();const backup=JSON.parse(downloads[0]);
 assert.ok(backup.sha256);assert.match(backup.payload.storage.beton_legal_records_v1,/base64/);
 backup.payload.database.equipment[0].id='TAMPER';await api.restore({text:async()=>JSON.stringify(backup)});
 assert.match(messages.at(-1),/SHA-256/);assert.equal(c.window.ERP_DB.equipment[0].id,'X1');
 await api.restore({text:async()=>downloads[0]});assert.equal(s.getItem('beton_equipment_restore_pending_v1'),'1');
 assert.match(s.getItem('beton_legal_records_v1'),/base64/);
});
test('pháp lý thiếu chứng từ và thiếu ngày không được phép điều phối',()=>{
 const c={window:{ERP_DB:{equipment:[]}},document:{readyState:'loading',addEventListener(){}},localStorage:{getItem(){return null}},currentUserRole:'Lái Xe'};
 runWithERP(fs.readFileSync(require('node:path').join(__dirname,'legal_module.js'),'utf8'),c);
 const result=c.window.LegalModule.dispatchCheck('X1');assert.equal(result.allowed,false);assert.equal(result.missing.length,3);
});
test('migration danh mục giữ trường đã sửa, mã TB đã thêm và tạo bản trước migration',()=>{
 const {localStorage}=setup();localStorage.setItem('beton_equipment_master_v1',JSON.stringify([{id:'X1',plate:'UPDATED',odoCurrent:1234},{id:'TB099',name:'Đã thêm'}]));
 const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8'),a=html.indexOf("const previous = JSON.parse(localStorage.getItem('beton_equipment_master_v1')"),b=html.indexOf('const validIds',a);
 assert.ok(a>0&&b>a);const db={equipment:[{id:'X1',plate:'SEED',type:'Xe bồn'},{id:'X2',name:'Mới'}]};
 runWithERP(html.slice(a,b),{db,localStorage,Date,JSON,Map,Set});
 assert.equal(db.equipment.find(x=>x.id==='X1').plate,'UPDATED');assert.equal(db.equipment.find(x=>x.id==='X1').odoCurrent,1234);assert.equal(db.equipment.find(x=>x.id==='X1').type,'Xe bồn');
 assert.ok(db.equipment.some(x=>x.id==='TB099'));assert.ok(db.equipment.some(x=>x.id==='X2'));assert.ok(localStorage.getItem('beton_equipment_pre_migration_backup'));
});

// Load the same shared helpers as index.html in isolated module/inline VM fixtures.
function runWithERP(code,context={},...args){context.window ||= {};context.window.ERPUtils ||= require('./erp_logic.js');context.ERPUtils ||= context.window.ERPUtils;context.todayISO ||= context.ERPUtils.todayISO;context.escapeHtml ||= context.ERPUtils.escapeHtml;context.window.RecoveryCache ||= require('./recovery_cache.js');return vm.runInNewContext(code,context,...args)}
