// Shared equipment safety, reporting and portable browser backup.
(function(root){
  'use strict';
  const parse=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
  const role=()=>typeof currentUserRole==='undefined'?'':currentUserRole;
  const admin=()=>/Giám Đốc|Quản trị/i.test(role());
  const user=()=>document.getElementById('header-user-email')?.textContent?.trim()||role();
  function canEdit(asset){
    if(!asset)return false;
    if(root.__BTNT_SESSION){const s=root.__BTNT_SESSION;return !!(s.permissions.equipment?.edit||s.permissions.equipment?.create)&&(s.user.stationScope==='ALL'||s.user.stationScope.split(',').includes(asset.stationId))}
    if(admin())return true;
    const grants=parse('beton_equipment_user_stations_v1',{});
    return ['Điều Độ Trạm','Kế Toán Trạm'].includes(role())&&Array.isArray(grants[user()])&&grants[user()].includes(asset.stationId);
  }
  function configureScope(){
    if(root.AuthAPI){root.selectApp?.('admin','Admin');root.switchModuleTab?.('admin','users');return}
    if(!admin())return alert('Chỉ quản trị viên được cấp trạm.');
    const email=prompt('Email tài khoản cần cấp quyền trạm:');if(!email?.trim())return;
    const grants=parse('beton_equipment_user_stations_v1',{}),raw=prompt('Các mã trạm được phép sửa, cách nhau dấu phẩy. Để trống để thu hồi.',(grants[email.trim()]||[]).join(','));if(raw===null)return;
    const stations=[...new Set(raw.split(',').map(x=>x.trim()).filter(Boolean))];
    if(stations.some(id=>!(root.ERP_DB.stations||[]).some(s=>s.id===id)))return alert('Có mã trạm không tồn tại.');
    grants[email.trim()]=stations;localStorage.setItem('beton_equipment_user_stations_v1',JSON.stringify(grants));
    alert('Đã lưu phạm vi trạm cho tài khoản.');
  }
  const keys=()=>(typeof localStorage.key==='function'?Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)):Object.keys(localStorage)).filter(k=>/^beton_(equipment|fleet|machines|station|stations|legal|gps|maintenance|asset_maintenance|fuel)/.test(k)&&!/_backup|pre_import|pre_merge|pre_migration/.test(k));
  const dbKeys=['equipment','stations','legalRecords','documents','maintPlans','repairOrders','fuelIssues','equipmentCosts','dailyLogs'];
  async function digest(data){if(!root.crypto?.subtle)throw Error('Sao lưu có kiểm tra toàn vẹn cần HTTPS hoặc localhost.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data))))).map(b=>b.toString(16).padStart(2,'0')).join('')}
  function download(name,data){const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function snapshot(){if(root.MaintenanceStorage&&!root.MaintenanceStorage.isReady())throw Error('Dữ liệu bảo dưỡng chưa sẵn sàng. Chờ tải xong trước khi sao lưu.');const full=root.MaintenanceStorage?.getSnapshot();const local=Object.fromEntries(keys().map(k=>[k,localStorage.getItem(k)]));if(full)local.beton_maintenance_v2=JSON.stringify(full);return {createdAt:new Date().toISOString(),origin:location.origin,storage:local,database:Object.fromEntries(dbKeys.map(k=>[k,root.ERP_DB[k]||[]]))}}
  async function exportBackup(){if(!admin())return alert('Chỉ quản trị viên được sao lưu toàn bộ Thiết bị.');try{if(root.MaintenanceApp?.ready)await root.MaintenanceApp.ready;const payload=snapshot();download('thiet-bi-'+window.ERPUtils.todayISO()+'.json',JSON.stringify({format:'BTNT-equipment',version:1,sha256:await digest(payload),payload},null,2))}catch(e){alert(e.message)}}
  async function restore(file){
    if(!admin())return alert('Chỉ quản trị viên được khôi phục.');
    try{
      const b=JSON.parse(await file.text());if(b.format!=='BTNT-equipment'||b.version!==1||await digest(b.payload)!==b.sha256)throw Error('Tệp sai định dạng hoặc không khớp SHA-256.');
      const p=b.payload;if(!p.storage||!p.database||!Array.isArray(p.database.equipment))throw Error('Thiếu dữ liệu danh mục.');
      for(const [k,v]of Object.entries(p.storage))if(!/^beton_(equipment|fleet|machines|station|stations|legal|gps|maintenance|asset_maintenance|fuel)/.test(k)||typeof v!=='string')throw Error('Khóa dữ liệu không hợp lệ.');
      const ids=p.database.equipment.map(x=>x.id);if(ids.some(x=>!x)||new Set(ids).size!==ids.length)throw Error('Mã thiết bị thiếu hoặc trùng.');
      if(!confirm(`Khôi phục bản ${p.createdAt}: ${ids.length} thiết bị, ${Object.keys(p.storage).length} khóa lưu trữ. Dữ liệu trình duyệt hiện tại sẽ được thay thế; SQLite chưa thay đổi. Tiếp tục?`))return;
      if(root.MaintenanceApp?.ready)await root.MaintenanceApp.ready;const before=snapshot();let maintenanceChanged=false;download('truoc-khoi-phuc-thiet-bi.json',JSON.stringify({format:'BTNT-equipment',version:1,sha256:await digest(before),payload:before}));
      const oldKeys=keys();try{oldKeys.forEach(k=>localStorage.removeItem(k));Object.entries(p.storage).filter(([k])=>!root.MaintenanceStorage||k!=='beton_maintenance_v2').forEach(([k,v])=>localStorage.setItem(k,v));localStorage.setItem('beton_equipment_restore_pending_v1','1');localStorage.setItem('beton_maintenance_sync_dirty','1');localStorage.setItem('beton_fuel_sync_dirty','1');dbKeys.forEach(k=>{root.ERP_DB[k]=p.database[k]||[]});if(root.persistEquipmentMaster)root.persistEquipmentMaster();if(root.persistEquipmentOperations)root.persistEquipmentOperations();if(root.MaintenanceStorage){const restored=p.storage.beton_maintenance_v2?JSON.parse(p.storage.beton_maintenance_v2):{version:2,plans:[],repairRequests:[],workOrders:[],readings:[],boms:[],baselines:[],tires:[],tireEvents:[],alerts:[],audit:[],settings:{}};if(restored.version!==2)throw Error('Dữ liệu bảo dưỡng khôi phục không đúng v2.');await root.MaintenanceStorage.write(restored,{dirty:true,backups:{pre_equipment_restore:JSON.parse(before.storage.beton_maintenance_v2||'null')}});maintenanceChanged=true}}
      catch(e){keys().forEach(k=>localStorage.removeItem(k));Object.entries(before.storage).filter(([k])=>!root.MaintenanceStorage||k!=='beton_maintenance_v2').forEach(([k,v])=>localStorage.setItem(k,v));if(maintenanceChanged&&root.MaintenanceStorage)await root.MaintenanceStorage.write(JSON.parse(before.storage.beton_maintenance_v2),{dirty:true});dbKeys.forEach(k=>{root.ERP_DB[k]=before.database[k]});throw e}
      alert('Đã khôi phục trình duyệt. Tải lại trang để dùng dữ liệu mới. Đồng bộ tự động được tạm dừng cho đến khi quản trị xác nhận.');
    }catch(e){alert('Không khôi phục: '+e.message)}
  }
  function chooseRestore(){const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=()=>{if(input.files[0])restore(input.files[0])};input.click()}
  function resumeSync(){if(!admin())return alert('Cần quyền quản trị.');if(!confirm('Đã đối chiếu dữ liệu khôi phục với SQLite và sao lưu cả hai phía? Cho phép đồng bộ trở lại?'))return;localStorage.removeItem('beton_equipment_restore_pending_v1');location.reload()}
  function summary(){const db=root.ERP_DB,m=(root.MaintenanceStorage?root.MaintenanceStorage.getSnapshot()||{}:parse('beton_maintenance_v2',{})),day=window.ERPUtils.todayISO();return {documents:(db.legalRecords||parse('beton_legal_records_v1',[])).filter(x=>x.active).map(x=>({equipmentId:x.assetId,stationId:(db.equipment||[]).find(a=>a.id===x.assetId)?.stationId,type:x.type,expiryDate:x.expiryDate,status:x.expiryDate&&x.expiryDate<day?'Quá hạn':x.expiryDate?'Còn hạn':'Thiếu hồ sơ'})),repairs:(m.repairRequests||[]).filter(x=>!x.deletedAt&&!['Hoàn thành','Từ chối','Đã hủy','Hủy'].includes(x.status)),plans:(m.plans||[]).filter(x=>!x.deletedAt),costs:[...(m.workOrders||[]).filter(x=>!x.deletedAt&&x.status==='Hoàn thành').map(x=>({...x,category:'Bảo dưỡng',amount:Number(x.actualCost)||0})),...(m.repairRequests||[]).filter(x=>!x.deletedAt&&x.status==='Hoàn thành').map(x=>({...x,category:'Sửa chữa',amount:Number(x.actualCost)||0})),...(m.tireEvents||[]).filter(x=>!x.deletedAt).map(x=>({...x,category:'Lốp',amount:Number(x.cost)||0}))]}}
  root.EquipmentIntegrity={canEdit,configureScope,exportBackup,restore,summary,resumeSync};
})(window);
