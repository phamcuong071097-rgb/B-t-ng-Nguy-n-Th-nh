// Bảo dưỡng & Sửa chữa v2: dữ liệu thực, khóa theo ERP_DB.equipment.id.
(function () {
  'use strict';
  if(window.EquipmentCodesError)return;
  const C = window.MaintenanceCore;
  const db = window.ERP_DB;
  const codes=window.EquipmentCodes;
  if (!C || !db) return;
  const KEY = 'beton_maintenance_v2';
  const durable=window.MaintenanceStorage;let derivedDirty=false,initialBackup=null,readyPromise=null,jobQueue=Promise.resolve();
  const BACKUP = 'beton_maintenance_v1_backup';
  const FILTER = 'beton_maintenance_filters_v3';
  const esc = window.ERPUtils.escapeHtml;
  const money = value => `${Number(value || 0).toLocaleString('vi-VN')} đ`;
  const num = value => Number(value).toLocaleString('vi-VN');
  const today = () => window.ERPUtils.todayISO();
  const stamp = () => new Date().toISOString();
  const actor = () => document.getElementById('header-user-email')?.textContent?.trim() || (typeof currentUserRole !== 'undefined' ? currentUserRole : 'Người dùng');
  const role = () => typeof currentUserRole === 'undefined' ? '' : currentUserRole;
  const isManager = () => window.__BTNT_SESSION ? window.__BTNT_SESSION.permissions.maintenance?.approve===true : /Giám Đốc|Trưởng|Quản trị/i.test(role());
  const isTechnician = () => window.__BTNT_SESSION ? !!(window.__BTNT_SESSION.permissions.maintenance?.edit||window.__BTNT_SESSION.permissions.maintenance?.create) : /Giám Đốc|Trưởng|Quản trị|Kỹ thuật|Bảo trì/i.test(role());
  const uid = prefix => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const orderId=kind=>codes?codes.nextOrder([...(kind==='MO'?state.workOrders:state.repairRequests),...(state.legacyLogs||[]).filter(r=>r.category===(kind==='MO'?'maintenance':'repair'))],kind):uid(kind==='MO'?'WO':'RR');
  const normalizeState=value=>codes?codes.maintenance(value,state):value;
  const asset = id => (db.equipment || []).find(item => item.id === (codes?.assetId(id)||id)||item.legacyAssetId===id);
  const stationName = id => (db.stations || []).find(item => item.id === id)?.name || id || 'Chưa phân trạm';
  const stationCatalog=()=> (db.stations||[]).filter(item=>!item.type||['Trạm bê tông','Trạm'].includes(item.type));
  const named = item => item ? `${item.id} · ${item.plate || item.name || item.id}` : '';
  const active = rows => (rows || []).filter(row => !row.deletedAt);
  const statusLabel = value => value === 'Đã duyệt' ? 'Tại Garage' : value;
  const options = (list, selected = '') => list.map(([value,label]) => `<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');
  const input = (label,id,value='',type='text',extra='') => `<label class="block text-xs font-semibold text-slate-700">${window.ERPUtils.escapeHtml(label)}<input id="${window.ERPUtils.escapeHtml(id)}" type="${window.ERPUtils.escapeHtml(type)}" ${type==='number'&&!/step=/.test(extra)?'step="any"':''} value="${esc(value)}" ${extra} class="mt-1 w-full rounded-lg border border-slate-300 p-2 font-normal"></label>`;
  let state, filters, drawerAsset = '', drawerTab = 'overview', drawerTabHistory=[], modalHistory=[], kpiFilter = 'all', paymentDraft = null, historyCategory = '', historyAssetId = '', syncTimer = null, reconcileTimer = null, syncing = false, syncReady = false;
  const apiUrl = () => window.AuthAPI ? location.origin : '';
  const syncLabel = value => { const el=document.getElementById('maint-sync-status');if(el)el.textContent=value; };
  const repairStage=row=>({'Chờ duyệt':'Phê duyệt','Tại Garage':'Garage SC','Đã duyệt':'Garage SC','Đang sửa':'Garage SC','Từ chối':'Đề nghị sửa'}[row.status]||row.status);
  const repairBusy=row=>['Garage BG','Duyệt BG','Garage SC','Nghiệm thu'].includes(repairStage(row));
  function baseState() { return {version:2, plans:[], boms:[], baselines:[], readings:[], anomalies:[], workOrders:[], repairRequests:[], paymentRequests:[], tires:[], tireEvents:[], alerts:[], audit:[], legacyLogs:[], legacyBomImports:[], settings:{approvalLimit:2000000, warningKm:500, warningHours:20, warningDays:15, tireKm:80000, tireYears:5, tireTreadMm:3, repairApprovalHours:24, downtimeDays:3, monthlyCostLimit:0, reconcileMinutes:30}}; }
  function migrate() {
    const s = baseState();
    const legacy = key => { try { return codes?codes.readJSON(key):JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
    const old = {plans:db.maintPlans || [], repairs:db.repairOrders || [], logs:legacy('beton_maintenance_logs') || [], boms:legacy('beton_asset_maintenance_boms') || {}};
    if(durable)initialBackup=old;else localStorage.setItem(BACKUP,JSON.stringify(old));
    for (const row of old.plans) {
      if (!asset(row.equipmentId)) continue;
      const id = `legacy-plan-${row.code || row.equipmentId}`;
      s.plans.push({id,assetId:row.equipmentId,equipmentType:'',name:row.item || 'Bảo dưỡng định kỳ',cycleKm:asset(row.equipmentId)?.unit === 'giờ' ? 0 : Number(row.cycleOdo)||0,cycleHours:asset(row.equipmentId)?.unit === 'giờ' ? Number(row.cycleOdo)||0 : 0,cycleDays:Number(row.cycleDays)||0,warningKm:s.settings.warningKm,warningHours:s.settings.warningHours,warningDays:s.settings.warningDays,createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu cũ',source:row.source || 'Dữ liệu đã có'});
      if (row.lastDate || row.lastOdo != null) s.baselines.push({id:`legacy-baseline-${row.code || row.equipmentId}`,assetId:row.equipmentId,planId:id,lastDate:row.lastDate || '',lastKm:asset(row.equipmentId)?.unit === 'giờ' ? null : C.number(row.lastOdo),lastHours:asset(row.equipmentId)?.unit === 'giờ' ? C.number(row.lastOdo) : null,createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu cũ'});
    }
    for (const [assetId, levels] of Object.entries(old.boms)) for (const level of levels || []) {
      s.boms.push({id:uid('BOM'),assetId,equipmentType:'',name:`Bảo dưỡng ${level.level || ''}`,version:1,level:level.level || '',tasks:[],materials:(level.materials || []).map(item=>({name:item.name,unit:item.unit,qty:Number(item.qty)||0,price:Number(item.price)||0})),laborHours:0,laborRate:0,createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu cũ'});
    }
    s.legacyLogs = Array.isArray(old.logs) ? old.logs.filter(log => asset(log.assetId)) : [];
    for (const item of db.equipment || []) if (item.odoCurrent != null && item.source) s.readings.push({id:`excel-${item.id}`,assetId:item.id,km:item.unit === 'giờ' ? null : C.number(item.odoCurrent),hours:item.unit === 'giờ' ? C.number(item.odoCurrent) : null,date:today(),source:item.source,createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu Excel'});
    return s;
  }
  function load() {
    try { const saved=(durable?durable.read():JSON.parse(localStorage.getItem(KEY)||'null')); if(saved?.version===2){const converted=normalizeState(saved);if(JSON.stringify(converted)!==JSON.stringify(saved)){derivedDirty=true;initialBackup=saved}return {...baseState(),...converted,settings:{...baseState().settings,...converted.settings}};} } catch(error) { if(durable)throw error;console.warn('Không đọc được dữ liệu bảo dưỡng:',error); }
    const migrated=normalizeState(migrate());if(!durable)localStorage.setItem(KEY,JSON.stringify(migrated));return migrated;
  }
  function resetMaintenanceTrackingOnce() {
    if(state.maintenanceTrackingResetVersion===1)return;
    const now=stamp();
    state.maintenanceTrackingReset={at:now,baselineIds:active(state.baselines).map(row=>row.id),completedOrderIds:active(state.workOrders).filter(row=>row.status==='Hoàn thành').map(row=>row.id)};
    state.maintenanceTrackingResetVersion=1;
    for(const plan of active(state.plans))if(/^legacy-plan-/.test(plan.id||'')&&plan.createdBy==='Chuyển dữ liệu cũ')plan.deletedAt=now;
    state.audit.unshift({id:uid('AUD'),entity:'maintenanceTracking',entityId:'all',action:'resetColumns',createdAt:now,createdBy:'Hệ thống',after:{baselineCount:state.maintenanceTrackingReset.baselineIds.length,completedOrderCount:state.maintenanceTrackingReset.completedOrderIds.length}});
    writeDerivedState();
    markMaintenanceDirty();
    if(syncReady&&apiUrl()){clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}
  }
  function trackedBaselines() {
    const ignored=new Set(state.maintenanceTrackingReset?.baselineIds||[]);
    return active(state.baselines).filter(row=>!ignored.has(row.id));
  }
  function trackedCompletedOrders() {
    const ignored=new Set(state.maintenanceTrackingReset?.completedOrderIds||[]);
    return active(state.workOrders).filter(row=>row.status==='Hoàn thành'&&!ignored.has(row.id));
  }
  function ensureLegacyBomPlans() {
    let old={};
    try { old=(codes?codes.readJSON('beton_asset_maintenance_boms',{}):JSON.parse(localStorage.getItem('beton_asset_maintenance_boms')||'{}'))||{}; }
    catch(error) { console.warn('Không đọc được BOM bảo dưỡng cũ:',error); }
    const sources=new Map(Object.entries(old).filter(([,rows])=>Array.isArray(rows)));
    for(const bom of active(state.boms).filter(row=>row.assetId&&!row.planId)) {
      if(!sources.has(bom.assetId))sources.set(bom.assetId,[]);
      const rows=sources.get(bom.assetId);
      if(!rows.some(row=>row.level===bom.level))rows.push(bom);
    }
    state.legacyBomImports=Array.isArray(state.legacyBomImports)?state.legacyBomImports:[];
    let changed=false;
    for(const [assetId,rows] of sources) {
      const item=asset(assetId);
      if(!item||state.legacyBomImports.includes(assetId))continue;
      const byLevel=new Map(rows.map(row=>[Number(String(row.level||'').replace(/\D/g,'')),row]).filter(([level])=>level>=1&&level<=4));
      if(!byLevel.size)continue;
      const groupId=`legacy-bom:${assetId}`;
      if(active(state.plans).some(plan=>plan.assetId===assetId&&plan.groupId&&plan.groupId!==groupId)) {
        state.legacyBomImports.push(assetId);changed=true;continue;
      }
      const sample=byLevel.get(1)||[...byLevel.values()][0];
      const rawUnit=String(sample.maintenanceType||item.unit||'km').toLowerCase();
      const unit=/giờ|gio|hour/.test(rawUnit)?'giờ':/ngày|ngay|day/.test(rawUnit)?'ngày':'km';
      const baseValue=Number(sample.baseCycle||sample.cycle||0);
      const base=Number.isFinite(baseValue)&&baseValue>0?baseValue:0;
      for(let level=1;level<=4;level++) {
        const planId=`legacy-bom-plan-${assetId}-${level}`;
        let plan=active(state.plans).find(row=>row.id===planId);
        if(!plan&&state.plans.some(row=>row.id===planId))continue;
        if(!plan) {
          plan={id:planId,groupId,level,baseInterval:unit==='ngày'?0:base,cycleUnit:unit,name:`Cấp ${level}`,equipmentType:'',assetId,cycleKm:unit==='km'?base*2**(level-1):0,cycleHours:unit==='giờ'?base*2**(level-1):0,cycleDays:unit==='ngày'?base*2**(level-1):0,warningKm:unit==='km'?Math.min(500,base/10):0,warningHours:unit==='giờ'?Math.min(20,base/10):0,warningDays:15,source:'BOM thiết bị cũ',createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu cũ'};
          state.plans.push(plan);changed=true;
        }
        const source=byLevel.get(level);
        if(!source||bomFor(planId))continue;
        const materials=(source.materials||[]).map(part=>({name:part.name||'',unit:part.unit||'',qty:Number(part.qty)||0,price:Number(part.price)||0,taxRate:Number(part.taxRate??part.vat)||0}));
        const existing=active(state.boms).find(row=>row.assetId===assetId&&!row.planId&&Number(String(row.level||'').replace(/\D/g,''))===level);
        if(existing)Object.assign(existing,{planId,materials});
        else state.boms.push({id:`legacy-bom-${assetId}-${level}`,planId,assetId,level:`CAP${level}`,name:`BOM cấp ${level}`,version:1,tasks:[],materials,laborHours:0,laborRate:0,source:'BOM thiết bị cũ',createdAt:stamp(),updatedAt:stamp(),createdBy:'Chuyển dữ liệu cũ'});
        changed=true;
      }
      state.legacyBomImports.push(assetId);changed=true;
      audit('legacyBom',assetId,'migrate',null,{groupId,levels:[...byLevel.keys()],base,unit});
    }
    if(changed) {
      writeDerivedState();
      markMaintenanceDirty();
      if(syncReady&&apiUrl()){clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}
    }
  }
  function audit(entity,entityId,action,before,after) {
    const safe=value=>value==null?value:JSON.parse(JSON.stringify(value,(key,item)=>key==='data'&&typeof item==='string'&&item.startsWith('data:')?'[Tệp đính kèm]':item));
    state.audit.unshift({id:uid('AUD'),entity,entityId,action,before:safe(before),after:safe(after),createdAt:stamp(),createdBy:actor()});
  }
  function writeDerivedState(){if(durable)derivedDirty=true;else localStorage.setItem(KEY,JSON.stringify(state))}
  function markMaintenanceDirty(){if(durable)derivedDirty=true;else localStorage.setItem('beton_maintenance_sync_dirty','1')}
  async function persistMaintenance(value,options={}){if(durable){try{await durable.write(value,options);derivedDirty=false}catch(error){state=durable.read();derivedDirty=false;throw error}}else{localStorage.setItem(KEY,JSON.stringify(value));localStorage.setItem('beton_maintenance_sync_dirty',options.dirty===false?'0':'1')}}
  async function save(entity='',entityId='',action='',before=null,after=null) {
    if(entity)audit(entity,entityId,action,before,after);
    if(durable)await persistMaintenance(state);else{localStorage.setItem(KEY,JSON.stringify(state));localStorage.setItem('beton_maintenance_sync_dirty','1')}
    if(apiUrl()){clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}
    render();if(drawerAsset)renderDrawer();
  }
  async function keepMaintenanceBackup(key,value){if(durable)await durable.write(state,{dirty:durable.metadata().dirty,backups:{[key]:value}});else localStorage.setItem(key,JSON.stringify(value))}
  function runMaintenanceJob(fn,args=[]){if(!durable)return fn(...args);const work=jobQueue.catch(()=>{}).then(async()=>{await readyPromise;if(durable.isFailed())throw Error('Dữ liệu đã thay đổi ở tab khác. Tải lại trang để tiếp tục.');try{const result=await fn(...args);if(derivedDirty)await persistMaintenance(state);return result}catch(error){state=durable.read();derivedDirty=false;render();derivedDirty=false;syncLabel('Chưa lưu · '+error.message);alert('Không lưu được thay đổi: '+error.message);throw error}});jobQueue=work;work.catch(()=>{});return work}

  function currentReading(assetId) {
    const item=asset(assetId);
    return {km:item?.unit==='giờ'?null:C.number(item?.odoCurrent),hours:item?.unit==='giờ'?C.number(item?.odoCurrent):null};
  }
  function plansFor(item) {
    const matching=active(state.plans).filter(plan=>plan.assetId===item.id || (!plan.assetId && plan.equipmentType===item.type));
    const overridden=new Set(matching.filter(plan=>plan.assetId===item.id).map(plan=>plan.name.toLocaleLowerCase('vi')));
    return matching.filter(plan=>plan.assetId===item.id || !overridden.has(plan.name.toLocaleLowerCase('vi')));
  }
  function planFor(item) { return plansFor(item)[0]; }
  function baselineFor(assetId,planId) { return [...trackedBaselines()].reverse().find(row=>row.assetId===assetId && row.planId===planId); }
  function latestMaintenanceRecord(assetId) {
    const planName = planId => active(state.plans).find(plan => plan.id === planId)?.name || '';
    const completed = trackedCompletedOrders().filter(row => row.assetId === assetId).map(row => ({date:row.completedAt?.slice(0,10)||row.date||'',level:planName(row.planId)||row.name||'',km:row.endKm,hours:row.endHours,sourceLabel:'Phiếu '+row.id,priority:1,updatedAt:row.updatedAt||row.createdAt||''}));
    const baselines = trackedBaselines().filter(row => row.assetId === assetId && (row.lastDate || row.lastKm != null || row.lastHours != null)).map(row => ({date:row.lastDate||'',level:planName(row.planId),km:row.lastKm,hours:row.lastHours,sourceLabel:/^legacy-baseline-/.test(row.id)?'Mốc dữ liệu cũ':'Mốc khai báo',priority:row.manualAnchor?2:0,updatedAt:row.updatedAt||row.createdAt||''}));
    return [...completed,...baselines].sort((a,b) => b.date.localeCompare(a.date) || b.priority-a.priority || b.updatedAt.localeCompare(a.updatedAt))[0] || null;
  }
  function latestMaintenanceDate(assetId){
    return latestMaintenanceRecord(assetId)?.date || '';
  }
  function calculateMaintenanceDue(plan,baseline,reading) {
    const due=C.calculateDue(plan?{...plan,warningDays:state.settings.warningDays}:null,baseline,reading,today());
    if (due.remainingDays != null && due.remainingDays < 0) due.level='overdue';
    else if (due.remainingDays != null && due.remainingDays <= Number(state.settings.warningDays) && due.level !== 'overdue') due.level='soon';
    return due;
  }
  function dueFor(item) {
    const plans=plansFor(item),rank={overdue:0,soon:1,unknown:2,normal:3};
    const isNew=!latestMaintenanceRecord(item.id);
    if (!plans.length) return {...calculateMaintenanceDue(null,null,currentReading(item.id)),planName:'Cấp 1',planId:null,needsPlan:true};
    const grouped=plans.filter(plan=>plan.groupId&&plan.level&&plan.baseInterval).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
    if(grouped.length){
      const group=grouped.filter(plan=>plan.groupId===grouped[0].groupId),base=Number(group[0].baseInterval),reading=currentReading(item.id),meter=group[0].cycleUnit==='giờ'?reading.hours:reading.km,current=meter==null?NaN:Number(meter);
      if(base>0){
        if(group[0].cycleUnit==='ngày'){
          const completed=trackedCompletedOrders().filter(row=>row.assetId===item.id&&group.some(plan=>plan.id===row.planId));
          const anchors=trackedBaselines().filter(row=>row.assetId===item.id&&group.some(plan=>plan.id===row.planId));
          const lastDate=[...completed.map(row=>row.completedAt?.slice(0,10)||row.date||''),...anchors.map(row=>row.lastDate||''),item.purchaseDate||''].filter(Boolean).sort().at(-1);
          const step=completed.length+1,level=step%8===0?4:step%4===0?3:step%2===0?2:1,plan=group.find(row=>Number(row.level)===level);
          if(plan&&lastDate){const nextDate=C.addDays(lastDate,base),remainingDays=Math.round((Date.parse(`${nextDate}T00:00:00Z`)-Date.parse(`${today()}T00:00:00Z`))/86400000);return {planId:plan.id,planName:plan.name,level:remainingDays<0?'overdue':remainingDays<=Number(state.settings.warningDays)?'soon':'normal',nextDate,nextKm:null,nextHours:null,remainingDays,remainingKm:null,remainingHours:null}}
        }
        const last=Math.max(0,...trackedCompletedOrders().filter(row=>row.assetId===item.id&&group.some(plan=>plan.id===row.planId)).map(row=>Number(group[0].cycleUnit==='giờ'?row.endHours:row.endKm)||0),...trackedBaselines().filter(row=>row.assetId===item.id&&group.some(plan=>plan.id===row.planId)).map(row=>Number(group[0].cycleUnit==='giờ'?row.lastHours:row.lastKm)||0));
        const step=Math.floor(last/base)+1,level=step%8===0?4:step%4===0?3:step%2===0?2:1,plan=group.find(row=>Number(row.level)===level),next=step*base,remaining=Number.isFinite(current)?next-current:null,warning=Number(group[0].cycleUnit==='giờ'?plan?.warningHours:plan?.warningKm)||0;
        if(plan)return {planId:plan.id,planName:plan.name,level:remaining==null?'unknown':remaining<0?'overdue':remaining<=warning?'soon':'normal',nextKm:group[0].cycleUnit==='km'?next:null,nextHours:group[0].cycleUnit==='giờ'?next:null,nextDate:null,remainingKm:group[0].cycleUnit==='km'?remaining:null,remainingHours:group[0].cycleUnit==='giờ'?remaining:null,remainingDays:null};
      }
    }
    if (isNew) {
      const first=plans.find(plan=>Number(plan.level)===1)||plans.find(plan=>/^cấp\s*1\b/i.test(plan.name||''))||plans[0];
      const initial={lastDate:item.purchaseDate||'',lastKm:0,lastHours:0};
      return {...calculateMaintenanceDue(first,initial,currentReading(item.id)),planName:first.name,planId:first.id,isInitial:true};
    }
    return plans.map(plan=>({...calculateMaintenanceDue(plan,baselineFor(item.id,plan.id),currentReading(item.id)),planName:plan.name,planId:plan.id})).sort((a,b)=>rank[a.level]-rank[b.level]||(a.remainingDays??Infinity)-(b.remainingDays??Infinity)||(a.remainingKm??Infinity)-(b.remainingKm??Infinity))[0] || calculateMaintenanceDue(null,null,currentReading(item.id));
  }
  function tireWarnings(assetId) {
    const item=asset(assetId);if(!item||!(Number(item.axleCount)>0))return [];
    const reading=currentReading(assetId);
    return active(state.tires).filter(tire=>tire.assetId===assetId && tire.status==='Đang lắp' && (C.tireDistance(active(state.tireEvents).filter(event=>event.tireId===tire.id),reading.km) >= (C.number(tire.maxKm) ?? state.settings.tireKm) || (C.number(tire.treadMm)!=null && Number(tire.treadMm)<state.settings.tireTreadMm) || (tire.purchaseDate && Date.parse(tire.purchaseDate)<Date.now()-state.settings.tireYears*365*86400000)));
  }
  function reconcileAlerts() {
    const desired=new Map();
    for (const item of db.equipment || []) {
      for(const plan of plansFor(item)) {
        const due=calculateMaintenanceDue(plan,baselineFor(item.id,plan.id),currentReading(item.id));
        if(['soon','overdue'].includes(due.level)) desired.set(`maintenance:${item.id}:${plan.id}`,{assetId:item.id,stationId:item.stationId,kind:'maintenance',severity:due.level==='overdue'?'Đỏ':'Vàng',message:`${plan.name}: ${due.level==='overdue'?'quá hạn':'sắp đến hạn'}`});
      }
      for (const tire of tireWarnings(item.id)) desired.set(`tire:${tire.id}`,{assetId:item.id,stationId:item.stationId,kind:'tire',severity:'Vàng',message:`Lốp ${tire.serial} cần kiểm tra/thay`});
    }
    for(const order of active(state.workOrders)) if(['Chờ duyệt','Kế hoạch'].includes(order.status) && Date.now()-Date.parse(order.createdAt)>state.settings.repairApprovalHours*3600000) desired.set(`approval:workorder:${order.id}`,{assetId:order.assetId,stationId:order.stationId,kind:'approval',severity:'Vàng',message:`Yêu cầu bảo dưỡng ${order.id} chờ duyệt quá ${state.settings.repairApprovalHours} giờ`});
    for(const request of active(state.repairRequests)) {
      if(!['Hoàn thành','Đã hủy'].includes(request.status) && ['Khẩn cấp','Dừng xe'].includes(request.severity)) desired.set(`repair:${request.id}`,{assetId:request.assetId,stationId:request.stationId,kind:'repair',severity:'Đỏ',message:`${request.severity}: ${request.cause||request.description||'Yêu cầu sửa chữa'}`});
      if(repairStage(request)==='Phê duyệt' && Date.now()-Date.parse(request.createdAt) > state.settings.repairApprovalHours*3600000) desired.set(`approval:${request.id}`,{assetId:request.assetId,stationId:request.stationId,kind:'approval',severity:'Vàng',message:`Đề nghị sửa ${request.id} chờ duyệt quá ${state.settings.repairApprovalHours} giờ`});
      if(repairStage(request)==='Garage SC' && request.date && C.downtimeDays(request.date,today()) > state.settings.downtimeDays) desired.set(`downtime:${request.id}`,{assetId:request.assetId,stationId:request.stationId,kind:'downtime',severity:'Đỏ',message:`Thiết bị dừng sửa quá ${state.settings.downtimeDays} ngày`});
      if(request.status==='Hoàn thành' && request.warrantyUntil && C.number((Date.parse(request.warrantyUntil+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000) >= 0 && (Date.parse(request.warrantyUntil+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000 <= state.settings.warningDays) desired.set(`warranty:${request.id}`,{assetId:request.assetId,stationId:request.stationId,kind:'warranty',severity:'Vàng',message:`Bảo hành sửa chữa hết hạn ${request.warrantyUntil}`});
    }
    if(state.settings.monthlyCostLimit>0){const month=today().slice(0,7);for(const item of db.equipment||[]){const ids=new Set([item.id]),cost=C.costTotals(state,`${month}-01`,today(),item.stationId,ids).total;if(cost>state.settings.monthlyCostLimit)desired.set(`cost:${item.id}:${month}`,{assetId:item.id,stationId:item.stationId,kind:'cost',severity:'Vàng',message:`Chi phí tháng ${month} vượt ${money(state.settings.monthlyCostLimit)}`})}}
    let changed=false;
    for(const [key,data] of desired) {
      const existing=state.alerts.find(alert=>alert.key===key && !alert.deletedAt);
      if(!existing) { state.alerts.push({id:uid('AL'),key,...data,status:'Mới',createdAt:stamp(),updatedAt:stamp(),createdBy:'Hệ thống'});changed=true; }
      else if(existing.status==='Đã xử lý'||(existing.status==='Hoãn'&&existing.snoozedUntil<today())) { existing.status='Mới';existing.updatedAt=stamp();changed=true; }
    }
    for(const alert of state.alerts) if(!alert.deletedAt && alert.status!=='Đã xử lý' && !desired.has(alert.key)) { alert.status='Đã xử lý';alert.updatedAt=stamp();changed=true; }
    if(changed){writeDerivedState();if(syncReady&&apiUrl()){markMaintenanceDirty();clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}}
  }
  function initFilters() {
    const month=today().slice(0,7);
    let saved={};try{saved=(codes?codes.readJSON(FILTER,{}):JSON.parse(localStorage.getItem(FILTER)||'{}'))||{}}catch{}
    const ids=new Set((db.equipment||[]).map(item=>item.id));
    const stations=new Set(stationCatalog().map(item=>item.id));
    const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(`${value}T00:00:00Z`));
    return {from:validDate(saved.from)?saved.from:`${month}-01`,to:validDate(saved.to)?saved.to:today(),station:stations.has(saved.station)?saved.station:'ALL',type:'ALL',warning:'ALL',query:'',assetIds:Array.isArray(saved.assetIds)?saved.assetIds.filter(id=>ids.has(id)):[],sort:'warning'};
  }
  function setupUI() {
    const pane=document.getElementById('subtab-eq-maintenance');
    if(!pane || document.getElementById('maint-v2-tools'))return;
    const heading=pane.querySelector('h4');
    const table=document.getElementById('maintenance-overview-body').closest('div.overflow-x-auto');
    table.insertAdjacentHTML('afterend',`<div id="maint-list-count" class="py-2 text-right text-xs text-slate-500"></div><div id="maint-analytics" class="grid grid-cols-1 gap-3 lg:grid-cols-2"></div>`);
    document.body.insertAdjacentHTML('beforeend',`<div id="maint-v2-modal" style="z-index:120" class="fixed inset-0 z-[80] hidden items-center justify-center bg-black/70 p-3"><div class="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white p-5 text-slate-900 shadow-xl"><div class="mb-4 flex items-start justify-between border-b pb-3"><div><h3 id="maint-v2-title" class="text-lg font-black"></h3><p id="maint-v2-subtitle" class="text-xs text-slate-500"></p></div><div class="flex items-center gap-3"><button onclick="MaintenanceApp.backModal()" class="rounded border px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">← Quay lại</button><button onclick="MaintenanceApp.closeModal()" class="text-2xl">&times;</button></div></div><div id="maint-v2-content"></div></div></div><div id="maint-v2-drawer" style="z-index:110" class="fixed inset-0 z-[75] hidden bg-black/50"><div class="ml-auto h-full w-full max-w-3xl overflow-y-auto bg-white p-5 text-slate-900 shadow-xl"><div class="mb-3 flex justify-between"><div><h3 id="maint-drawer-title" class="text-lg font-black"></h3><p id="maint-drawer-subtitle" class="text-xs text-slate-500"></p></div><div class="flex items-center gap-3"><button onclick="MaintenanceApp.backDrawer()" class="rounded border px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">← Quay lại</button><button onclick="MaintenanceApp.closeDrawer()" class="text-2xl">&times;</button></div></div><div id="maint-drawer-tabs" class="mb-4 flex flex-wrap gap-1 border-b pb-2"></div><div id="maint-drawer-content"></div></div></div>`);
    document.getElementById('maint-asset-checkboxes').innerHTML=(db.equipment||[]).map(item=>`<label data-maint-asset-option class="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 hover:bg-slate-50"><input type="checkbox" value="${esc(item.id)}" onchange="MaintenanceApp.toggleAsset(this.value,this.checked)" ${filters.assetIds.includes(item.id)?'checked':''} class="h-4 w-4 accent-red-600"><span>${esc(named(item))}</span></label>`).join('');
    const stationSelect=document.getElementById('maint-filter-station');
    if(stationSelect)stationSelect.innerHTML=options([['ALL','Tất cả trạm'],...stationCatalog().map(item=>[item.id,item.name||item.id])],filters.station);
    const monthSelect=document.getElementById('maint-filter-month');if(monthSelect)monthSelect.innerHTML=options([['CUSTOM','Tùy chọn'],['ALL','Cả năm'],...Array.from({length:12},(_,i)=>[String(i+1),`Tháng ${i+1}`])]);
    for(const [id,value] of [['maint-filter-from',filters.from],['maint-filter-to',filters.to]]){const field=document.getElementById(id);if(field)field.value=value}
    updateAssetCount();
    for(const [id,key] of [['maint-kpi-assets','active'],['maint-kpi-warnings','warning'],['maint-kpi-corrective','repair'],['maint-kpi-tire','tire'],['maint-kpi-cost','cost']]) {
      const card=document.getElementById(id)?.parentElement;if(!card)continue;
      card.setAttribute('role','button');card.setAttribute('tabindex','0');card.classList.add('cursor-pointer','hover:ring-2','hover:ring-red-300');
      card.onclick=()=>setKpi(key);card.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setKpi(key)}};
    }
  }
  function readFilters() {
    const stations=stationCatalog();if(filters.station!=='ALL'&&!stations.some(item=>item.id===filters.station)){filters.station='ALL';persistFilters()}
    const stationSelect=document.getElementById('maint-filter-station');if(stationSelect)stationSelect.innerHTML=options([['ALL','Tất cả trạm'],...stations.map(item=>[item.id,item.name||item.id])],filters.station);
    for(const [id,value] of [['maint-filter-from',filters.from],['maint-filter-to',filters.to]]){const field=document.getElementById(id);if(field&&field.value!==value)field.value=value}
    const period=selectedPeriod();for(const[id,value]of [['maint-filter-month',period.month],['maint-filter-year',period.year]]){const field=document.getElementById(id);if(field)field.value=String(value)}
  }
  function selectedPeriod(){const year=Number((filters.from||today()).slice(0,4)),month=Number((filters.from||today()).slice(5,7)),last=new Date(year,month,0).getDate();return {year,month:filters.from===`${year}-01-01`&&filters.to===`${year}-12-31`?'ALL':filters.from===`${year}-${String(month).padStart(2,'0')}-01`&&filters.to===`${year}-${String(month).padStart(2,'0')}-${last}`?String(month):'CUSTOM'}}
  function setPeriod(key,value){
    const current=selectedPeriod(),year=key==='year'?Number(value):current.year,month=key==='month'?value:current.month;
    if(!Number.isInteger(year)||year<1900||year>9999){alert('Năm phải từ 1900 đến 9999.');readFilters();return}
    if(month==='CUSTOM'&&key==='month')return;
    if(month==='ALL'||month==='CUSTOM'){filters.from=`${year}-01-01`;filters.to=`${year}-12-31`}
    else{const m=Number(month);if(!Number.isInteger(m)||m<1||m>12)return;const prefix=`${year}-${String(m).padStart(2,'0')}`;filters.from=`${prefix}-01`;filters.to=`${prefix}-${new Date(year,m,0).getDate()}`}
    persistFilters();render();
  }
  function updateAssetCount(){const el=document.getElementById('maint-asset-count');if(el)el.textContent=filters.assetIds.length?`· Đã chọn ${filters.assetIds.length}`:'· Tất cả';}
  function searchAssets(query){const needle=String(query||'').trim().toLocaleLowerCase('vi');document.querySelectorAll('#maint-asset-checkboxes [data-maint-asset-option]').forEach(label=>label.classList.toggle('hidden',!!needle&&!label.textContent.toLocaleLowerCase('vi').includes(needle)));}
  function persistFilters(){localStorage.setItem(FILTER,JSON.stringify({assetIds:filters.assetIds,station:filters.station,from:filters.from,to:filters.to}))}
  function toggleAsset(id,checked){const selected=new Set(filters.assetIds);if(checked)selected.add(id);else selected.delete(id);filters.assetIds=[...selected];persistFilters();updateAssetCount();render();}
  function clearAssets(){filters.assetIds=[];persistFilters();document.querySelectorAll('#maint-asset-checkboxes input[type="checkbox"]').forEach(input=>input.checked=false);updateAssetCount();render();}
  function setFilter(key,value) { filters[key]=value;persistFilters();render(); }
  function setKpi(key) { kpiFilter=kpiFilter===key?'all':key;render(); }
  function maintenanceDueWarning(due) {
    if (due.level === 'overdue') return {label:'Bảo dưỡng quá hạn',level:'danger'};
    if (due.remainingDays != null && due.remainingDays <= 15) {
      const days = due.remainingDays;
      const remaining = days === 0 ? 'đến hạn hôm nay' : `còn ${days} ngày`;
      if (days <= 3) return {label:`Bảo dưỡng khẩn cấp · ${remaining}`,level:'danger'};
      if (days <= 7) return {label:`Bảo dưỡng ưu tiên · ${remaining}`,level:'warning'};
      return {label:`Bảo dưỡng đến hạn · ${remaining}`,level:'warning'};
    }
    if (due.level === 'soon') return {label:'Bảo dưỡng sắp đến hạn theo km/giờ',level:'warning'};
    return null;
  }
  function maintenanceWarningMarkup(view) {
    const {item,due,openOrder,openRepair} = view;
    const warnings = [];
    const maintenance = maintenanceDueWarning(due);
    if (maintenance) warnings.push({...maintenance,action:'maintenance'});
    if (openOrder && ['Đã duyệt','Tại Garage','Đang thực hiện'].includes(openOrder.status)) warnings.push({label:'Đang bảo dưỡng',level:'warning',action:'maintenance'});
    if (openRepair && ['Đề nghị sửa','Phê duyệt'].includes(repairStage(openRepair))) warnings.push({label:'Chờ duyệt sửa chữa',level:'warning',action:'repair'});
    else if (openRepair && repairBusy(openRepair)) warnings.push({label:'Đang sửa chữa',level:'danger',action:'repair'});
    if (!warnings.length) return `<span class="text-slate-500">${due.level==='unknown'?'Chưa có dữ liệu':'Bình thường'}</span>`;
    return `<div class="flex flex-col items-start gap-1">${warnings.map(warning=>`<button type="button" onclick="event.stopPropagation();MaintenanceApp.${warning.action==='repair'?'openWork':'openForm'}(${window.ERPUtils.jsArg(item.id)},${window.ERPUtils.jsArg(warning.action)})" class="rounded-full px-2 py-1 text-left text-[10px] font-bold ${warning.level==='danger'?'bg-red-100 text-red-700':'bg-amber-100 text-amber-800'}">${esc(warning.label)}</button>`).join('')}</div>`;
  }
  function viewModel(item) {
    const due=dueFor(item), reading=currentReading(item.id);
    const openOrder=active(state.workOrders).find(row=>row.assetId===item.id&&!['Hoàn thành','Từ chối','Đã hủy'].includes(row.status));
    const openRepair=active(state.repairRequests).find(row=>row.assetId===item.id&&!['Hoàn thành','Đã hủy'].includes(row.status));
    const tires=tireWarnings(item.id);
    const openAlerts=active(state.alerts).filter(row=>row.assetId===item.id&&!['Đã xử lý','Bỏ qua','Hoãn'].includes(row.status));
    const highest=openAlerts.find(row=>row.severity==='Đỏ')||openAlerts.find(row=>row.severity==='Vàng');
    const dueWarning=maintenanceDueWarning(due);
    const repairActive=openRepair&&repairBusy(openRepair);
    const warningLevel=(repairActive||dueWarning?.level==='danger')?'overdue':(openRepair&&['Đề nghị sửa','Phê duyệt'].includes(repairStage(openRepair))||dueWarning)?'soon':due.level;
    const assetCost=active(state.workOrders).filter(row=>row.assetId===item.id&&row.status==='Hoàn thành'&&(!filters.from||row.completedAt?.slice(0,10)>=filters.from)&&(!filters.to||row.completedAt?.slice(0,10)<=filters.to)).reduce((sum,row)=>sum+(Number(row.actualCost)||0),0)+active(state.repairRequests).filter(row=>row.assetId===item.id&&row.status==='Hoàn thành'&&(!filters.from||row.completedAt?.slice(0,10)>=filters.from)&&(!filters.to||row.completedAt?.slice(0,10)<=filters.to)).reduce((sum,row)=>sum+(Number(row.actualCost)||0),0)+active(state.tireEvents).filter(row=>row.assetId===item.id&&(!filters.from||row.date>=filters.from)&&(!filters.to||row.date<=filters.to)).reduce((sum,row)=>sum+(Number(row.cost)||0),0);
    const latest=active(state.workOrders).filter(row=>row.assetId===item.id&&row.status==='Hoàn thành').sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))[0];
    return {item,due,reading,openOrder,openRepair,tires,assetCost,latest,warningLevel,highestAlert:highest,active:!!openOrder||!!openRepair||tires.length>0};
  }
  function catalogWarnings(assetId) {
    if(!state)return [{kind:'maintenance',level:'warning',label:'Đang tải dữ liệu bảo dưỡng'}];
    const item = asset(assetId);
    if (!item || !state) return [];
    const view = viewModel(item), warnings = [];
    if (view.openOrder && ['Đã duyệt','Tại Garage','Đang thực hiện'].includes(view.openOrder.status)) warnings.push({kind:'maintenance', action:'work', label:'Đang bảo dưỡng', level:'warning'});
    if (view.openRepair && ['Đề nghị sửa','Phê duyệt'].includes(repairStage(view.openRepair))) warnings.push({kind:'repair', action:'work', label:'Chờ duyệt sửa chữa', level:'warning'});
    else if (view.openRepair && repairBusy(view.openRepair)) warnings.push({kind:'repair', action:'work', label:'Đang sửa chữa', level:'danger'});
    const dueWarning=maintenanceDueWarning(view.due);
    if (dueWarning) warnings.push({kind:'maintenance', action:view.openOrder?'work':'form', ...dueWarning});
    return warnings;
  }
  function actionMarkup(item,openOrder,openRepair) {
    const id=esc(item.id);
    const maintenance=openOrder?`<button onclick="event.stopPropagation();MaintenanceApp.openWork(${window.ERPUtils.jsArg(id)},'maintenance')" class="mr-1 rounded-md bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">${['Đã duyệt','Tại Garage','Đang thực hiện'].includes(openOrder.status)?'Garage':'Chờ duyệt bảo dưỡng'} <span class="block font-normal">Bảo dưỡng · ${esc(statusLabel(openOrder.status))}</span></button>`:`<button onclick="event.stopPropagation();MaintenanceApp.openForm(${window.ERPUtils.jsArg(id)},'maintenance')" class="mr-1 rounded-md bg-blue-600 px-2 py-1 text-[10px] font-bold text-white">Bảo dưỡng</button>`;
    const repair=openRepair?`<button onclick="event.stopPropagation();MaintenanceApp.openWork(${window.ERPUtils.jsArg(id)},'repair')" class="mr-1 rounded-md bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">${esc(repairStage(openRepair))}<span class="block font-normal">${esc(openRepair.provider||'Chưa chọn garage')}</span></button>`:`<button onclick="event.stopPropagation();MaintenanceApp.openForm(${window.ERPUtils.jsArg(id)},'repair')" class="mr-1 rounded-md bg-red-600 px-2 py-1 text-[10px] font-bold text-white">Đề nghị sửa</button>`;
    const tire=Number(item.axleCount)>0?`<button onclick="event.stopPropagation();MaintenanceApp.openForm(${window.ERPUtils.jsArg(id)},'tire')" class="rounded-md bg-purple-600 px-2 py-1 text-[10px] font-bold text-white">Thay lốp</button>`:'';
    return `${maintenance}${repair}${tire}`;
  }
  function filteredAssets() {
    return (db.equipment||[]).filter(item=>(filters.station==='ALL'||item.stationId===filters.station)&&(!filters.assetIds.length||filters.assetIds.includes(item.id)));
  }
  function render() {
    const body=document.getElementById('maintenance-overview-body');if(!body)return;
    ensureLegacyBomPlans();
    // Legacy resets are explicit migration history, never an effect of rendering.
    readFilters();reconcileAlerts();
    const all=filteredAssets().map(viewModel),filteredIds=new Set(all.map(row=>row.item.id));
    const warnings=all.filter(row=>['soon','overdue'].includes(row.due.level));
    const repairs=all.filter(row=>!!row.openRepair);
    const replacementEvents=active(state.tireEvents).filter(row=>filteredIds.has(row.assetId)&&(!filters.from||row.date>=filters.from)&&(!filters.to||row.date<=filters.to));
    const replacedAssetIds=new Set(replacementEvents.filter(row=>row.action==='replace').map(row=>row.assetId));
    const spent=C.costTotals(state,filters.from,filters.to,filters.station,filteredIds);
    const rangeStart=Date.parse(`${filters.from}T00:00:00Z`),rangeEnd=Date.parse(`${filters.to}T00:00:00Z`);
    const previousEnd=Number.isFinite(rangeStart)?new Date(rangeStart-86400000).toISOString().slice(0,10):'';
    const previousStart=Number.isFinite(rangeStart)&&Number.isFinite(rangeEnd)?new Date(rangeStart-(rangeEnd-rangeStart)-86400000).toISOString().slice(0,10):'';
    const previous=C.costTotals(state,previousStart,previousEnd,filters.station,filteredIds);
    const change=previous.total?`${spent.total>=previous.total?'+':''}${Math.round((spent.total-previous.total)/previous.total*100)}%`:'Chưa có kỳ trước';
    const setText=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value};
    setText('maint-kpi-assets',all.filter(row=>row.active).length);
    setText('maint-kpi-warnings',warnings.length);
    setText('maint-kpi-corrective',repairs.length);
    setText('maint-kpi-tire',tireReplacementCount(replacementEvents));
    setText('maint-kpi-cost',money(spent.total));
    setText('maint-alert-badge',active(state.alerts).filter(row=>!['Đã xử lý','Bỏ qua','Hoãn'].includes(row.status)&&(filters.station==='ALL'||(asset(row.assetId)?.stationId||row.stationId)===filters.station)).length);
    const warningCard=document.getElementById('maint-kpi-warnings')?.parentElement;
    let sub=warningCard?.querySelector('[data-maint-warning-detail]');
    if(warningCard&&!sub){warningCard.insertAdjacentHTML('beforeend','<p data-maint-warning-detail class="mt-1 text-[10px] text-amber-800"></p>');sub=warningCard.querySelector('[data-maint-warning-detail]')}
    if(sub)sub.textContent=`Sắp đến hạn: ${warnings.filter(row=>row.due.level==='soon').length} · Quá hạn: ${warnings.filter(row=>row.due.level==='overdue').length}`;
    const costCard=document.getElementById('maint-kpi-cost')?.parentElement;
    let costDetail=costCard?.querySelector('[data-maint-cost-detail]');
    if(costCard&&!costDetail){costCard.insertAdjacentHTML('beforeend','<p data-maint-cost-detail class="mt-1 text-[10px] text-emerald-800"></p>');costDetail=costCard.querySelector('[data-maint-cost-detail]')}
    if(costDetail)costDetail.textContent=`BD ${money(spent.maintenance)} · Sửa ${money(spent.repair)} · Lốp ${money(spent.tire)} · So kỳ trước: ${change}`;
    for(const id of ['maint-kpi-assets','maint-kpi-warnings','maint-kpi-corrective','maint-kpi-tire','maint-kpi-cost'])document.getElementById(id)?.parentElement?.classList.toggle('ring-2',id===({active:'maint-kpi-assets',warning:'maint-kpi-warnings',repair:'maint-kpi-corrective',tire:'maint-kpi-tire',cost:'maint-kpi-cost'}[kpiFilter]));
    let rows=all.filter(row=>(filters.warning==='ALL'||row.warningLevel===filters.warning)&& (kpiFilter==='all'||(kpiFilter==='active'&&row.active)||(kpiFilter==='warning'&&['soon','overdue'].includes(row.due.level))||(kpiFilter==='repair'&&row.openRepair)||(kpiFilter==='tire'&&replacedAssetIds.has(row.item.id))||(kpiFilter==='cost'&&row.assetCost>0)));
    const rank={overdue:0,soon:1,unknown:2,normal:3};
    rows.sort((a,b)=>filters.sort==='asset'?a.item.id.localeCompare(b.item.id):filters.sort==='cost'?b.assetCost-a.assetCost:a.warningLevel===b.warningLevel?a.item.id.localeCompare(b.item.id):rank[a.warningLevel]-rank[b.warningLevel]);
    const count=rows.length;
    body.innerHTML=rows.map(row=>{
      const {item,due,reading,openOrder,openRepair,assetCost}=row;
      const last=latestMaintenanceRecord(item.id);
      const lastText=last?[last.level?`<b>${esc(last.level)}</b>`:null,last.date?esc(last.date):null,last.km!=null?`${num(last.km)} km`:null,last.hours!=null?`${num(last.hours)} giờ`:null,`<span class="text-[10px] font-normal text-slate-500">${esc(last.sourceLabel)}</span>`].filter(Boolean).join('<br>'):'Chưa ghi nhận';
      const remaining=(value,unit)=>value==null?'':` (${value<0?`quá ${num(-value)}`:`còn lại ${num(value)}`} ${unit})`;
      const nextMeters=[due.nextDate?`${esc(due.nextDate)}${remaining(due.remainingDays,'ngày')}`:null,due.nextHours!=null?`${num(due.nextHours)} giờ${remaining(due.remainingHours,'giờ')}`:null,due.nextKm!=null?`${num(due.nextKm)} km${remaining(due.remainingKm,'km')}`:null].filter(Boolean);
      const dueText=nextMeters.length?[due.planName?`<b>${esc(due.planName)}</b>`:null,...nextMeters].filter(Boolean).join('<br>'):[due.planName?`<b>${esc(due.planName)}</b><br>`:'',due.needsPlan?`<button onclick="event.stopPropagation();MaintenanceApp.openCombinedEditor('',${window.ERPUtils.jsArg(item.id)})" class="font-bold text-blue-700 underline">Tạo BOM</button>`:`<button onclick="event.stopPropagation();MaintenanceApp.openBaselineImport(${window.ERPUtils.jsArg(item.id)})" class="font-bold text-blue-700 underline">Khai báo mốc</button>`].join('');
      const inProgress=[openOrder?`Bảo dưỡng · ${esc(openOrder.name||openOrder.status)}`:null,openRepair?`Sửa chữa · ${esc(openRepair.status)}`:null].filter(Boolean).join('<br>')||'Không';
      return `<tr onclick="MaintenanceApp.openDrawer(${window.ERPUtils.jsArg(item.id)})" class="cursor-pointer hover:bg-slate-50"><td class="p-3 font-semibold"><span class="font-mono text-red-600">[${esc(item.id)}]</span> ${esc(item.plate||item.name)}</td><td class="p-3">${esc(stationName(item.stationId))}</td><td class="p-3 font-mono">${reading.km!=null?`${num(reading.km)} km`:reading.hours!=null?`${num(reading.hours)} giờ`:'Chưa cập nhật'}</td><td class="p-3"><button onclick="event.stopPropagation();MaintenanceApp.openLatestMaintenance(${window.ERPUtils.jsArg(item.id)})" class="font-semibold text-left text-blue-700 underline" title="Sửa mốc bảo dưỡng gần nhất">${lastText}</button></td><td class="p-3">${dueText}</td><td class="p-3">${inProgress}</td><td class="p-3 text-right font-mono font-bold whitespace-nowrap">${money(assetCost)}</td><td class="p-3">${maintenanceWarningMarkup(row)}</td><td class="p-3 text-center whitespace-nowrap">${actionMarkup(item,openOrder,openRepair)}</td></tr>`;
    }).join('')||'<tr><td colspan="9" class="p-8 text-center text-slate-500">Không có thiết bị theo bộ lọc.</td></tr>';
    document.getElementById('maint-list-count').textContent=`Hiển thị ${count}/${(db.equipment||[]).length} thiết bị`;
    renderAnalytics(all);
  }
  function renderAnalytics(rows) {
    const box=document.getElementById('maint-analytics');if(!box)return;
    const monthly=new Map();
    for(const row of [...active(state.workOrders).filter(x=>x.status==='Hoàn thành').map(x=>({assetId:x.assetId,date:x.completedAt?.slice(0,10),kind:'maintenance',cost:x.actualCost})),...active(state.repairRequests).filter(x=>x.status==='Hoàn thành').map(x=>({assetId:x.assetId,date:x.completedAt?.slice(0,10),kind:'repair',cost:x.actualCost})),...active(state.tireEvents).map(x=>({assetId:x.assetId,date:x.date,kind:'tire',cost:x.cost}))]) {
      if(!rows.some(view=>view.item.id===row.assetId)||!row.date)continue;
      const month=row.date.slice(0,7),entry=monthly.get(month)||{maintenance:0,repair:0,tire:0};entry[row.kind]+=Number(row.cost)||0;monthly.set(month,entry);
    }
    const months=[...monthly].sort().slice(-6),max=Math.max(1,...months.map(([,cost])=>cost.maintenance+cost.repair+cost.tire));
    const bars=months.length?months.map(([month,cost])=>`<div class="flex flex-1 flex-col items-center justify-end gap-1"><div title="${esc(month)}: ${money(cost.maintenance+cost.repair+cost.tire)}" class="flex w-8 flex-col justify-end overflow-hidden rounded-t" style="height:${Math.max(4,Math.round((cost.maintenance+cost.repair+cost.tire)/max*90))}px"><div class="bg-blue-500" style="height:${Math.round(cost.maintenance/max*90)}px"></div><div class="bg-red-500" style="height:${Math.round(cost.repair/max*90)}px"></div><div class="bg-purple-500" style="height:${Math.round(cost.tire/max*90)}px"></div></div><span class="text-[10px]">${esc(month.slice(5))}/${esc(month.slice(2,4))}</span></div>`).join(''):'<p class="text-xs text-slate-500">Chưa có chi phí hoàn thành trong dữ liệu thực.</p>';
    const top=rows.filter(row=>row.assetCost>0).sort((a,b)=>b.assetCost-a.assetCost).slice(0,10);
    const completed=active(state.workOrders).filter(row=>row.status==='Hoàn thành'&&rows.some(view=>view.item.id===row.assetId));
    const onTime=completed.length?Math.round(completed.filter(row=>!row.wasOverdue).length/completed.length*100):null;
    const downtime=active(state.repairRequests).filter(row=>row.status==='Hoàn thành'&&(row.downtimeDays!=null||row.downtimeHours!=null)&&rows.some(view=>view.item.id===row.assetId));
    box.innerHTML=`<section class="rounded-xl border bg-white p-4"><h4 class="mb-3 text-sm font-bold">Chi phí theo tháng</h4><div class="flex h-32 items-end gap-2">${bars}</div><p class="mt-2 text-[10px] text-slate-500">■ Bảo dưỡng (xanh) · ■ Sửa chữa (đỏ) · ■ Lốp (tím)</p></section><section class="rounded-xl border bg-white p-4"><h4 class="mb-2 text-sm font-bold">Top 10 xe có chi phí cao</h4>${top.length?top.map(row=>`<div class="flex justify-between border-b py-1 text-xs"><span>${esc(named(row.item))}</span><b>${money(row.assetCost)}</b></div>`).join(''):'<p class="text-xs text-slate-500">Chưa có chi phí thực tế.</p>'}<div class="mt-3 grid grid-cols-2 gap-2 border-t pt-2 text-xs"><div>Tỷ lệ bảo dưỡng đúng hạn<br><b>${onTime==null?'Chưa có phiếu hoàn thành':`${onTime}%`}</b></div><div>Dừng xe trung bình<br><b>${downtime.length?`${(downtime.reduce((sum,row)=>sum+Number(row.downtimeDays??row.downtimeHours/24),0)/downtime.length).toFixed(1)} ngày`:'Chưa có dữ liệu'}</b></div></div></section>`;
  }
  function renderKanban() {
    const board=document.getElementById('maintenance-kanban-board');if(!board)return;
    const columns=[['Đề nghị sửa',r=>r.kind==='Sửa chữa'&&repairStage(r)==='Đề nghị sửa','bg-slate-100'],['Phê duyệt',r=>r.kind==='Sửa chữa'?repairStage(r)==='Phê duyệt':['Kế hoạch','Chờ duyệt'].includes(r.status),'bg-slate-100'],['Garage BG',r=>r.kind==='Sửa chữa'&&repairStage(r)==='Garage BG','bg-amber-50'],['Duyệt BG',r=>r.kind==='Sửa chữa'&&repairStage(r)==='Duyệt BG','bg-blue-50'],['Garage SC',r=>r.kind==='Sửa chữa'?repairStage(r)==='Garage SC':['Đã duyệt','Tại Garage','Đang thực hiện'].includes(r.status),'bg-amber-50'],['Nghiệm thu',r=>r.kind==='Sửa chữa'&&repairStage(r)==='Nghiệm thu','bg-blue-50'],['Hoàn thành',r=>r.status==='Hoàn thành','bg-emerald-50']];
    const items=[...active(state.workOrders).map(row=>({...row,kind:'Bảo dưỡng',label:row.name})),...active(state.repairRequests).map(row=>({...row,kind:'Sửa chữa',label:row.description||'Chờ cập nhật nội dung'}))].filter(row=>filters.station==='ALL'||(asset(row.assetId)?.stationId||row.stationId)===filters.station);
    const tireItems=active(state.tireEvents).filter(row=>filters.station==='ALL'||(asset(row.assetId)?.stationId||row.stationId)===filters.station).slice(-20).reverse();
    board.innerHTML=columns.map(([title,match,bg])=>`<div class="rounded-xl border ${window.ERPUtils.escapeHtml(bg)} p-3"><h4 class="mb-2 text-xs font-bold">${window.ERPUtils.escapeHtml(title)} · ${items.filter(match).length}</h4>${items.filter(match).slice(0,20).map(row=>`<button onclick="MaintenanceApp.openDrawer(${window.ERPUtils.jsArg(row.assetId)})" class="mb-2 block w-full rounded border bg-white p-2 text-left text-xs"><b>${esc(named(asset(row.assetId)))}</b><span class="block">${esc(row.kind)} · ${esc(row.label)}</span><span class="block font-semibold">${esc(row.provider||'Chưa chọn garage')}</span><span class="text-slate-500">${esc(row.date||'')}</span></button>`).join('')||'<p class="text-xs text-slate-500">Chưa có phiếu.</p>'}</div>`).join('')+`<div class="rounded-xl border bg-purple-50 p-3"><h4 class="mb-2 text-xs font-bold">Lốp / QC · ${window.ERPUtils.escapeHtml(tireItems.length)}</h4>${tireItems.map(row=>`<button onclick="MaintenanceApp.openDrawer(${window.ERPUtils.jsArg(row.assetId)})" class="mb-2 block w-full rounded border bg-white p-2 text-left text-xs"><b>${esc(named(asset(row.assetId)))}</b><span class="block">${esc(row.action)} · ${esc(row.position)}</span><span class="text-slate-500">${esc(row.date||'')}</span></button>`).join('')||'<p class="text-xs text-slate-500">Chưa có sự kiện lốp.</p>'}</div>`;
  }
  function showModal(title,subtitle,html) {
    const modal=document.getElementById('maint-v2-modal');
    if(modal.classList.contains?.('hidden')===false)modalHistory.push({title:document.getElementById('maint-v2-title').textContent,subtitle:document.getElementById('maint-v2-subtitle').textContent,html:document.getElementById('maint-v2-content').innerHTML});
    else modalHistory=[];
    document.getElementById('maint-v2-title').textContent=title;
    document.getElementById('maint-v2-subtitle').textContent=subtitle||'';
    document.getElementById('maint-v2-content').innerHTML=html;
    modal.classList.remove('hidden');modal.classList.add('flex');
  }
  function closeModal(){const modal=document.getElementById('maint-v2-modal');modal.classList.add('hidden');modal.classList.remove('flex');modalHistory=[]}
  function backModal(){const prior=modalHistory.pop();if(!prior){closeModal();return}const title=document.getElementById('maint-v2-title'),subtitle=document.getElementById('maint-v2-subtitle'),content=document.getElementById('maint-v2-content');title.textContent=prior.title;subtitle.textContent=prior.subtitle;content.innerHTML=prior.html}
  function openSetup() {
    const groups=[...new Map(active(state.plans).filter(plan=>plan.groupId).map(plan=>[plan.groupId,plan])).values()];
    showModal('Kế hoạch & BOM','Một chu kỳ cơ bản áp dụng cho bốn cấp. Mỗi cấp có danh sách phụ tùng/dịch vụ riêng.',`<div class="mb-3 flex flex-wrap gap-2"><button onclick="MaintenanceApp.openCombinedEditor()" class="rounded bg-blue-600 px-3 py-2 text-xs font-bold text-white">+ Tạo kế hoạch & BOM</button><button onclick="MaintenanceApp.downloadBomTemplate()" class="rounded border px-3 py-2 text-xs font-bold">Tải CSV mẫu BOM</button><button onclick="MaintenanceApp.exportBoms()" class="rounded border px-3 py-2 text-xs font-bold">Xuất BOM CSV</button><label class="cursor-pointer rounded border px-3 py-2 text-xs font-bold">Nhập BOM CSV<input type="file" accept=".csv,text/csv" onchange="MaintenanceApp.importBoms(this)" class="hidden"></label></div><div class="space-y-2">${groups.map(plan=>`<div class="flex items-center justify-between rounded border p-3 text-xs"><div><b>${esc(plan.assetId?named(asset(plan.assetId)):plan.equipmentType)}</b><p>Chu kỳ ${num(plan.baseInterval)} ${esc(plan.cycleUnit)} · 4 cấp · ${esc(plan.groupId)}</p></div><button onclick="MaintenanceApp.openCombinedEditor(${window.ERPUtils.jsArg(plan.groupId)})" class="font-bold text-blue-700 underline">Xem / sửa 4 cấp</button></div>`).join('')||'<p class="text-xs text-slate-500">Chưa có kế hoạch bốn cấp. Tạo mới để bắt đầu.</p>'}</div>`);
  }
  function combinedLine(part={},level=1){return `<tr data-combined-line class="border-b"><td class="p-1"><input data-field="name" value="${esc(part.name||'')}" placeholder="Phụ tùng / dịch vụ" class="w-44 rounded border p-1"></td><td class="p-1"><input data-field="unit" value="${esc(part.unit||'')}" placeholder="ĐVT" class="w-20 rounded border p-1"></td><td class="p-1"><input data-field="price" type="text" inputmode="decimal" value="${part.price==null?'':esc(C.formatVnMoney(part.price))}" oninput="MaintenanceApp.updateCombinedTotals()" class="w-28 rounded border p-1 text-right"></td><td class="p-1"><input data-field="qty" type="text" inputmode="decimal" value="${esc(String(part.qty??1).replace('.',','))}" oninput="MaintenanceApp.updateCombinedTotals()" class="w-20 rounded border p-1 text-right"></td><td class="p-1"><input data-field="amount" readonly class="w-28 rounded border bg-slate-50 p-1 text-right"></td><td class="p-1"><button type="button" onclick="this.closest('tr').remove();MaintenanceApp.updateCombinedTotals()" class="text-red-600">Xóa</button></td></tr>`}
  function addCombinedLine(level){document.getElementById(`combined-lines-${level}`).insertAdjacentHTML('beforeend',combinedLine({},level));updateCombinedTotals()}
  function updateCombinedTotals(){
    for(let level=1;level<=4;level++){
      let total=0;
      document.querySelectorAll(`#combined-lines-${level} tr[data-combined-line]`).forEach(tr=>{const field=name=>tr.querySelector(`[data-field="${name}"]`),price=C.parseVnMoney(field('price').value),qty=C.parseVnQuantity(field('qty').value),amount=price!=null&&qty!=null?Math.round(price*qty):null;field('amount').value=amount==null?'':C.formatVnMoney(amount);total+=amount||0});
      const box=document.getElementById(`combined-total-${level}`);if(box)box.textContent=money(total);
    }
  }
  function openCombinedEditor(groupId='',assetId=''){
    const group=active(state.plans).filter(plan=>plan.groupId===groupId),sample=group[0]||{},selectedAsset=asset(assetId),types=[...new Set((db.equipment||[]).map(item=>item.type).filter(Boolean))];
    showModal(assetId?`Tạo BOM · ${named(selectedAsset)}`:'Kế hoạch & BOM · 4 cấp','Cấp 1: 1 chu kỳ · Cấp 2: 2 chu kỳ · Cấp 3: 4 chu kỳ · Cấp 4: 8 chu kỳ; áp dụng theo đơn vị đã chọn.',`<form onsubmit="MaintenanceApp.saveCombined(event,${window.ERPUtils.jsArg(groupId)})" class="space-y-4"><div class="grid grid-cols-1 gap-3 md:grid-cols-4"><label class="text-xs font-semibold">Loại thiết bị<select id="combined-type" class="mt-1 w-full rounded border p-2">${options([['','Chọn loại'],...types.map(type=>[type,type])],sample.equipmentType||'')}</select></label><label class="text-xs font-semibold">Thiết bị riêng<select id="combined-asset" class="mt-1 w-full rounded border p-2">${options([['','Áp dụng cả loại'],...(db.equipment||[]).map(item=>[item.id,named(item)])],sample.assetId||assetId)}</select></label>${input('Chu kỳ cơ bản','combined-base',sample.baseInterval||5000,'number','min="1" required')}<label class="text-xs font-semibold">Đơn vị<select id="combined-unit" class="mt-1 w-full rounded border p-2">${options([['km','km'],['giờ','giờ máy'],['ngày','ngày']],sample.cycleUnit||selectedAsset?.unit||'km')}</select></label></div>${[1,2,3,4].map(level=>{const plan=group.find(row=>Number(row.level)===level),bom=plan?bomFor(plan.id):null;return `<section class="rounded border p-3"><div class="mb-2 flex items-center justify-between"><h4 class="font-bold">Cấp ${window.ERPUtils.escapeHtml(level)} · mỗi ${2**(level-1)} chu kỳ cơ bản</h4><b id="combined-total-${window.ERPUtils.escapeHtml(level)}" class="text-sm">0 đ</b></div><div class="overflow-x-auto"><table class="min-w-[650px] w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-1">Phụ tùng / dịch vụ</th><th class="p-1">ĐVT</th><th class="p-1">Đơn giá</th><th class="p-1">Số lượng</th><th class="p-1">Thành tiền</th><th></th></tr></thead><tbody id="combined-lines-${window.ERPUtils.escapeHtml(level)}">${(bom?.materials?.length?bom.materials:[{}]).map(part=>combinedLine(part,level)).join('')}</tbody></table></div><button type="button" onclick="MaintenanceApp.addCombinedLine(${window.ERPUtils.escapeHtml(level)})" class="mt-2 rounded border px-2 py-1 text-xs">+ Thêm dòng</button></section>`}).join('')}<div class="flex justify-end gap-2"><button type="button" onclick="MaintenanceApp.openSetup()" class="rounded border px-4 py-2">Quay lại</button><button class="rounded bg-red-600 px-4 py-2 font-bold text-white">Lưu kế hoạch & BOM</button></div></form>`);
    updateCombinedTotals();
  }
  async function saveCombined(event,groupId=''){
    event.preventDefault();if(!isManager())return alert('Cần quyền quản lý để sửa kế hoạch & BOM.');
    const get=id=>document.getElementById(id).value,assetId=get('combined-asset'),equipmentType=assetId?'':get('combined-type'),base=Number(get('combined-base')),unit=get('combined-unit');
    if((!assetId&&!equipmentType)||!Number.isInteger(base)||base<=0||!['km','giờ','ngày'].includes(unit))return alert('Chọn phạm vi, đơn vị và chu kỳ cơ bản hợp lệ.');
    const materialsByLevel=[];
    for(let level=1;level<=4;level++){
      const lines=[...document.querySelectorAll(`#combined-lines-${level} tr[data-combined-line]`)].map(tr=>{const field=name=>tr.querySelector(`[data-field="${name}"]`).value;return {name:field('name').trim(),unit:field('unit').trim(),price:C.parseVnMoney(field('price')),qty:C.parseVnQuantity(field('qty'))}}).filter(part=>part.name||part.unit||part.price!=null);
      if(lines.some(part=>!part.name||!part.unit||part.price==null||part.qty==null||part.price<0||part.qty<=0))return alert(`Cấp ${level}: nhập đủ tên, ĐVT, đơn giá và số lượng.`);
      materialsByLevel.push(lines);
    }
    const id=groupId||uid('GROUP');
    for(let level=1;level<=4;level++){
      const old=active(state.plans).find(plan=>plan.groupId===id&&Number(plan.level)===level),plan={id:old?.id||uid('PLAN'),groupId:id,level,baseInterval:base,cycleUnit:unit,name:`Cấp ${level}`,equipmentType,assetId,cycleKm:unit==='km'?base*2**(level-1):0,cycleHours:unit==='giờ'?base*2**(level-1):0,cycleDays:unit==='ngày'?base*2**(level-1):0,warningKm:unit==='km'?Math.min(500,base/10):0,warningHours:unit==='giờ'?Math.min(20,base/10):0,warningDays:unit==='ngày'?15:0,createdAt:old?.createdAt||stamp(),updatedAt:stamp(),createdBy:old?.createdBy||actor()};
      if(old)Object.assign(old,plan);else state.plans.push(plan);
      const previous=bomFor(plan.id),materials=materialsByLevel[level-1],bom={id:uid('BOM'),planId:plan.id,name:`BOM cấp ${level}`,version:Number(previous?.version||0)+1,tasks:previous?.tasks||[],materials,laborHours:0,laborRate:0,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};storeCanonicalBom(plan.id,bom);state.boms.push(bom);audit('plan',plan.id,old?'update':'create',old||null,plan);audit('bom',bom.id,'create',null,bom);
    }
    await save();openSetup();
  }
  function openPlanEditor(id='') {
    const plan=state.plans.find(row=>row.id===id)||{};
    const types=[...new Set((db.equipment||[]).map(row=>row.type).filter(Boolean))];
    showModal(id?'Sửa kế hoạch':'Tạo kế hoạch','Khai báo chu kỳ theo km, giờ, ngày; mốc nào đến trước sẽ cảnh báo.',`<form onsubmit="MaintenanceApp.savePlan(event,${window.ERPUtils.jsArg(id)})" class="grid grid-cols-1 gap-3 md:grid-cols-3">${input('Tên loại bảo dưỡng','mp-name',plan.name||'','text','required')}<label class="text-xs font-semibold">Loại thiết bị<select id="mp-type" class="mt-1 w-full rounded border p-2">${options([['','Chọn loại'],...types.map(type=>[type,type])],plan.equipmentType||'')}</select></label><label class="text-xs font-semibold">Ghi đè cho thiết bị<select id="mp-asset" class="mt-1 w-full rounded border p-2">${options([['','Áp dụng cả loại'],...(db.equipment||[]).map(row=>[row.id,named(row)])],plan.assetId||'')}</select></label>${input('Chu kỳ km','mp-km',plan.cycleKm??'','number','min="0"')}${input('Chu kỳ giờ','mp-hours',plan.cycleHours??'','number','min="0"')}${input('Chu kỳ ngày','mp-days',plan.cycleDays??'','number','min="0"')}${input('Cảnh báo trước (km)','mp-warning-km',plan.warningKm??state.settings.warningKm,'number','min="0"')}${input('Cảnh báo trước (giờ)','mp-warning-hours',plan.warningHours??state.settings.warningHours,'number','min="0"')}${input('Cảnh báo trước (ngày)','ms-days',state.settings.warningDays,'number','min="0"')}<div class="md:col-span-3 flex justify-end gap-2"><button type="button" onclick="MaintenanceApp.openSetup()" class="rounded border px-4 py-2">Quay lại</button><button class="rounded bg-red-600 px-4 py-2 font-bold text-white">Lưu kế hoạch</button></div></form>`);
  }
  async function savePlan(event,id='') {
    event.preventDefault();if(!isManager())return alert('Cần quyền quản lý để sửa kế hoạch.');const get=key=>document.getElementById(key).value;
    const name=get('mp-name').trim(),equipmentType=get('mp-type'),assetId=get('mp-asset');
    const cycleKm=C.number(get('mp-km'))||0,cycleHours=C.number(get('mp-hours'))||0,cycleDays=C.number(get('mp-days'))||0;
    if(!name||(!equipmentType&&!assetId)||!(cycleKm||cycleHours||cycleDays))return alert('Cần tên, phạm vi áp dụng và ít nhất một chu kỳ.');
    const old=state.plans.find(row=>row.id===id),before=old?{...old}:null;
    const record={id:id||uid('PLAN'),name,equipmentType:assetId?'':equipmentType,assetId,cycleKm,cycleHours,cycleDays,warningKm:Number(get('mp-warning-km'))||0,warningHours:Number(get('mp-warning-hours'))||0,warningDays:state.settings.warningDays,createdAt:old?.createdAt||stamp(),updatedAt:stamp(),createdBy:old?.createdBy||actor()};
    if(old)Object.assign(old,record);else state.plans.push(record);
    await save('plan',record.id,old?'update':'create',before,record);openSetup();
  }
  function storeCanonicalBom(planId,bom){
    if(typeof getAssetMaintenanceBoms!=='function')return;const plan=state.plans.find(p=>p.id===planId);if(!plan?.assetId)return;
    const all=getAssetMaintenanceBoms(),rows=all[plan.assetId]||=[],level='CAP'+(plan.level||1),index=rows.findIndex(r=>r.planId===planId||r.level===level),base=Number(plan.baseInterval)||Number(plan.cycleKm||plan.cycleHours||plan.cycleDays)/2**((plan.level||1)-1);
    const canonical={...bom,level,baseCycle:base,cycle:base,accumulatedCycle:base*2**((plan.level||1)-1),maintenanceType:plan.cycleUnit||'km'};if(index<0)rows.push(canonical);else rows[index]=canonical;localStorage.setItem('beton_asset_maintenance_boms',JSON.stringify(all));
  }
  function bomFor(planId) {
    const plan=state.plans.find(row=>row.id===planId),all=typeof getAssetMaintenanceBoms==='function'?getAssetMaintenanceBoms():{};
    const source=plan?.assetId?(all[plan.assetId]||[]).find(row=>row.planId===planId||row.level==='CAP'+plan.level):null;
    if(source)return{...source,id:source.id||'asset-bom-'+planId,version:source.version||1,tasks:source.tasks||[],materials:(source.materials||[]).map(r=>({...r,taxRate:r.taxRate??r.vat??0}))};
    return active(state.boms).filter(row=>row.planId===planId).sort((a,b)=>b.version-a.version)[0];
  }
  function bomEstimate(bom) {
    if (!bom) return null;
    return Math.round((bom.materials||[]).reduce((sum,part)=>sum+Number(part.qty||0)*Number(part.price||0)*(1+Number((part.taxRate??part.vat)||0)/100),0)+Number(bom.laborHours||0)*Number(bom.laborRate||0));
  }
  function updateWorkOrderEstimate() {
    const field=document.getElementById('wo-estimated-cost');
    if (!field) return;
    const cost=bomEstimate(bomFor(document.getElementById('wo-plan')?.value));
    field.textContent=cost==null?'Chưa có BOM cho cấp này':money(cost);
  }
  function openBomEditor(planId='') {
    const plans=active(state.plans),selected=planId||plans[0]?.id||'',previous=bomFor(selected);
    showModal('BOM bảo dưỡng','Mỗi lần lưu tạo phiên bản mới; phiếu đã tạo giữ nguyên BOM tại thời điểm tạo.',`<form onsubmit="MaintenanceApp.saveBom(event)" class="space-y-3"><label class="block text-xs font-semibold">Kế hoạch<select id="mb-plan" onchange="MaintenanceApp.openBomEditor(this.value)" class="mt-1 w-full rounded border p-2">${options(plans.map(row=>[row.id,`${row.name} · ${row.assetId||row.equipmentType}`]),selected)}</select></label>${input('Tên BOM','mb-name',previous?.name||'','text','required')}<label class="block text-xs font-semibold">Checklist công việc, mỗi dòng một việc<textarea id="mb-tasks" rows="4" class="mt-1 w-full rounded border p-2 font-normal">${esc((previous?.tasks||[]).join('\n'))}</textarea></label><label class="block text-xs font-semibold">Vật tư, mỗi dòng: Tên | Đơn vị | Số lượng | Đơn giá dự kiến<textarea id="mb-materials" rows="5" placeholder="Nhớt 15W40 | lít | 20 | 80000" class="mt-1 w-full rounded border p-2 font-normal">${esc((previous?.materials||[]).map(row=>`${row.name} | ${row.unit} | ${row.qty} | ${row.price}`).join('\n'))}</textarea></label><div class="grid grid-cols-2 gap-3">${input('Giờ nhân công dự kiến','mb-labor-hours',previous?.laborHours??0,'number','min="0" step="0.1"')}${input('Đơn giá nhân công/giờ','mb-labor-rate',previous?.laborRate??0,'number','min="0"')}</div><div class="flex justify-end gap-2"><button type="button" onclick="MaintenanceApp.openSetup()" class="rounded border px-4 py-2">Quay lại</button><button class="rounded bg-red-600 px-4 py-2 font-bold text-white">Lưu phiên bản ${Number(previous?.version||0)+1}</button></div></form>`);
  }
  async function saveBom(event) {
    event.preventDefault();if(!isManager())return alert('Cần quyền quản lý để sửa BOM.');const get=id=>document.getElementById(id).value,planId=get('mb-plan');
    if(!state.plans.some(row=>row.id===planId))return alert('Cần tạo kế hoạch trước khi lập BOM.');
    const materials=get('mb-materials').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const [name,unit,qty,price]=line.split('|').map(value=>value.trim());return {name,unit,qty:Number(qty),price:Number(price)}});
    if(materials.some(row=>!row.name||!row.unit||!Number.isFinite(row.qty)||row.qty<0||!Number.isFinite(row.price)||row.price<0))return alert('Vật tư cần đủ tên, đơn vị, số lượng và đơn giá hợp lệ.');
    const previous=bomFor(planId),record={id:uid('BOM'),planId,name:get('mb-name').trim(),version:Number(previous?.version||0)+1,tasks:get('mb-tasks').split('\n').map(value=>value.trim()).filter(Boolean),materials,laborHours:Number(get('mb-labor-hours'))||0,laborRate:Number(get('mb-labor-rate'))||0,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    storeCanonicalBom(planId,record);
    state.boms.push(record);await save('bom',record.id,'create',null,record);openSetup();
  }
  const BOM_CSV_HEADERS=['planId','bomName','tasks','materialName','unit','qty','price'];
  function downloadBomTemplate(){
    const planId=active(state.plans)[0]?.id||'THAY_MA_KE_HOACH';
    const note={planId:'Mã kế hoạch trong Kế hoạch & BOM',bomName:'Tên BOM',tasks:'Checklist, mỗi công việc một dòng',materialName:'Tên phụ tùng hoặc dịch vụ',unit:'Đơn vị tính',qty:'Số lượng, dùng dấu chấm cho phần thập phân',price:'Đơn giá dự kiến bằng số'};
    const sample={planId,bomName:'Bảo dưỡng cấp 1',tasks:'Thay nhớt\nKiểm tra phanh',materialName:'Nhớt động cơ',unit:'lít',qty:'2',price:'80000'};
    download('mau-bom-bao-duong.csv',C.toCSV(BOM_CSV_HEADERS,[note,sample]));
  }
  function exportBoms(){
    const rows=[];
    for(const plan of active(state.plans)){
      const bom=bomFor(plan.id);if(!bom)continue;
      for(const part of bom.materials?.length?bom.materials:[{}])rows.push({planId:plan.id,bomName:bom.name,tasks:(bom.tasks||[]).join('\n'),materialName:part.name||'',unit:part.unit||'',qty:part.qty??'',price:part.price??''});
    }
    if(!rows.length)return alert('Chưa có BOM để xuất.');
    const note={planId:'Mã kế hoạch trong Kế hoạch & BOM',bomName:'Tên BOM',tasks:'Checklist, mỗi công việc một dòng',materialName:'Tên phụ tùng hoặc dịch vụ; để trống nếu BOM không có vật tư',unit:'Đơn vị tính',qty:'Số lượng, dùng dấu chấm cho phần thập phân',price:'Đơn giá dự kiến bằng số, không ghi ký hiệu tiền'};
    download('bom-bao-duong.csv',C.toCSV(BOM_CSV_HEADERS,[note,...rows]));
  }
  async function importBoms(fileInput){
    if(!isManager())return alert('Cần quyền quản lý để nhập BOM.');
    const file=fileInput.files?.[0];if(!file)return;
    try{
      const rows=C.parseCSV(await file.text()).filter(row=>row.planId&&!row.planId.startsWith('Mã kế hoạch'));
      if(!rows.length)throw Error('File CSV chưa có dòng BOM.');
      const groups=new Map();
      for(const row of rows){
        if(!active(state.plans).some(plan=>plan.id===row.planId))throw Error(`Không tìm thấy kế hoạch ${row.planId}.`);
        const qty=C.parseVnQuantity(row.qty),price=C.parseVnMoney(row.price);
        if(!row.bomName||row.materialName&&(!row.unit||qty==null||price==null||qty<0||price<0))throw Error(`Dữ liệu BOM không hợp lệ ở kế hoạch ${row.planId}.`);
        const group=groups.get(row.planId)||{name:row.bomName,tasks:row.tasks,materials:[]};
        if(group.name!==row.bomName||group.tasks!==row.tasks)throw Error(`Thông tin BOM không đồng nhất ở kế hoạch ${row.planId}.`);
        if(row.materialName)group.materials.push({name:row.materialName,unit:row.unit,qty,price});
        groups.set(row.planId,group);
      }
      for(const [planId,group] of groups){const record={id:uid('BOM'),planId,name:group.name,version:Number(bomFor(planId)?.version||0)+1,tasks:group.tasks.split('\n').map(value=>value.trim()).filter(Boolean),materials:group.materials,laborHours:0,laborRate:0,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};storeCanonicalBom(planId,record);state.boms.push(record);audit('bom',record.id,'import',null,record)}
      await save();openSetup();alert(`Đã nhập ${groups.size} BOM.`);
    }catch(error){alert(`Không nhập được BOM: ${error.message}`)}finally{fileInput.value=''}
  }
  function openBaselineImport(assetId='') {
    const item=asset(assetId),plan=item?planFor(item):null,baseline=plan?baselineFor(item.id,plan.id):null;
    showModal('Nhập mốc bảo dưỡng ban đầu','Có thể nhập từng thiết bị hoặc tải mẫu CSV để nhập hàng loạt. Không tự điền km/giờ chưa có.',`<div class="mb-3 flex flex-wrap gap-2"><button onclick="MaintenanceApp.downloadTemplate()" class="rounded border px-3 py-2 text-xs font-bold">Tải mẫu CSV có chú thích</button><label class="cursor-pointer rounded bg-slate-700 px-3 py-2 text-xs font-bold text-white">Nhập CSV<input type="file" accept=".csv,text/csv" onchange="MaintenanceApp.importBaselines(this)" class="hidden"></label><button onclick="MaintenanceApp.openMissingReport()" class="rounded border px-3 py-2 text-xs">Báo cáo thiếu mốc/kế hoạch</button></div><form onsubmit="MaintenanceApp.saveBaseline(event)" class="grid grid-cols-1 gap-3 md:grid-cols-3"><label class="block text-xs font-semibold">Thiết bị<select id="base-asset" onchange="MaintenanceApp.openBaselineImport(this.value)" class="mt-1 w-full rounded border p-2">${options([['','Chọn thiết bị'],...(db.equipment||[]).map(row=>[row.id,named(row)])],assetId)}</select></label><label class="block text-xs font-semibold">Kế hoạch<select id="base-plan" class="mt-1 w-full rounded border p-2">${options(active(state.plans).filter(row=>!item||row.assetId===assetId||(!row.assetId&&row.equipmentType===item.type)).map(row=>[row.id,row.name]),plan?.id||'')}</select></label>${input('Ngày bảo dưỡng gần nhất','base-date',baseline?.lastDate||'','date')}${input('Km tại lần bảo dưỡng','base-km',baseline?.lastKm??'','number','min="0"')}${input('Giờ máy tại lần bảo dưỡng','base-hours',baseline?.lastHours??'','number','min="0"')}<div class="flex items-end"><button class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">Lưu mốc ban đầu</button></div></form><p class="mt-4 text-xs text-slate-500">Nếu chưa có kế hoạch, mở “Kế hoạch & BOM” để khai báo trước.</p>`);
  }
  function openLatestMaintenance(assetId){
    const item=asset(assetId);if(!item)return;
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để sửa mốc bảo dưỡng.');
    const plans=plansFor(item),selected=dueFor(item).planId||plans[0]?.id||'',baseline=selected?baselineFor(assetId,selected):null;
    showModal('Sửa lần bảo dưỡng gần nhất',named(item),`<form onsubmit="MaintenanceApp.saveLatestMaintenance(event)" class="space-y-3"><input id="latest-asset" type="hidden" value="${esc(assetId)}">${plans.length?`<label class="block text-xs font-semibold">Cấp / kế hoạch bảo dưỡng<select id="latest-plan" onchange="MaintenanceApp.changeLatestMaintenancePlan(this.value)" class="mt-1 w-full rounded border p-2" required>${options(plans.map(plan=>[plan.id,plan.name]),selected)}</select></label>`:'<input id="latest-plan" type="hidden" value=""><p class="text-xs text-amber-700">Chưa có kế hoạch: ngày được lưu để theo dõi; hãy lập kế hoạch để tính hạn.</p>'}${input('Ngày bảo dưỡng gần nhất','latest-date',baseline?.lastDate||latestMaintenanceDate(assetId)||'','date','required')}<p class="text-xs text-slate-500">Ngày này là căn cứ tính mốc theo thời gian của cấp đã chọn. Chỉ số km/giờ hiện có được giữ nguyên.</p><div class="flex justify-end"><button class="rounded bg-blue-600 px-4 py-2 text-xs font-bold text-white">Lưu ngày làm mốc</button></div></form>`);
  }
  function changeLatestMaintenancePlan(planId){const assetId=document.getElementById('latest-asset')?.value,baseline=baselineFor(assetId,planId);document.getElementById('latest-date').value=baseline?.lastDate||latestMaintenanceDate(assetId)||''}
  async function saveLatestMaintenance(event){
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để sửa mốc bảo dưỡng.');
    const assetId=document.getElementById('latest-asset').value,planId=document.getElementById('latest-plan').value,date=document.getElementById('latest-date').value,item=asset(assetId);
    if(!item||(plansFor(item).length&&!plansFor(item).some(plan=>plan.id===planId))||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(`${date}T00:00:00Z`))||date>today())return alert('Chọn cấp và ngày bảo dưỡng hợp lệ, không sau hôm nay.');
    const previous=baselineFor(assetId,planId),completed=trackedCompletedOrders().filter(row=>row.assetId===assetId&&row.planId===planId).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))[0];
    const record={id:uid('BASE'),assetId,planId:planId||null,lastDate:date,lastKm:previous?.lastKm??completed?.endKm??null,lastHours:previous?.lastHours??completed?.endHours??null,manualAnchor:true,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    if(previous)previous.deletedAt=stamp();state.baselines.push(record);await save('baseline',record.id,'updateDate',previous||null,record);closeModal();
  }
  async function saveBaseline(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để nhập mốc.');const assetId=document.getElementById('base-asset').value,planId=document.getElementById('base-plan').value,lastDate=document.getElementById('base-date').value,lastKm=C.number(document.getElementById('base-km').value),lastHours=C.number(document.getElementById('base-hours').value);
    if(!asset(assetId)||!state.plans.some(plan=>plan.id===planId))return alert('Chọn thiết bị và kế hoạch hợp lệ.');
    const plan=state.plans.find(row=>row.id===planId);
    if((plan.cycleDays&&!lastDate)||(plan.cycleKm&&lastKm==null)||(plan.cycleHours&&lastHours==null))return alert('Nhập đủ mốc tương ứng với chu kỳ đã khai báo.');
    const previous=baselineFor(assetId,planId),record={id:uid('BASE'),assetId,planId,lastDate,lastKm,lastHours,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    if(previous)previous.deletedAt=stamp();state.baselines.push(record);await save('baseline',record.id,'create',previous||null,record);openBaselineImport(assetId);
  }
  function download(name,data,type='text/csv;charset=utf-8') {
    const url=URL.createObjectURL(new Blob([data],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function readAttachment(file) {
    if(!file)return Promise.resolve(null);
    if(file.size>1048576||!(/^(image\/|application\/pdf)/.test(file.type)))return Promise.reject(Error('Chỉ nhận ảnh/PDF tối đa 1 MB.'));
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,mime:file.type,data:reader.result});reader.onerror=reject;reader.readAsDataURL(file)});
  }
  function downloadAttachment(kind,id) {
    const row=(kind==='workOrder'?state.workOrders:state.repairRequests).find(value=>value.id===id),file=kind==='repairQuote'?row?.quote?.attachment:row?.attachment;
    if(!file)return;const link=document.createElement('a');link.href=file.data;link.download=file.name;link.click();
  }
  function downloadTemplate() {
    const headers=['assetId','planId','lastDate','lastKm','lastHours'];
    const note={assetId:'Mã thiết bị, ví dụ X00001',planId:'Mã kế hoạch lấy trong màn hình Kế hoạch & BOM',lastDate:'Ngày gần nhất YYYY-MM-DD',lastKm:'Km tại lần bảo dưỡng, để trống nếu không dùng',lastHours:'Giờ máy tại lần bảo dưỡng, để trống nếu không dùng'};
    download('mau-moc-bao-duong.csv',C.toCSV(headers,[note]));
  }
  async function importBaselines(fileInput) {
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để nhập mốc.');const file=fileInput.files[0];if(!file)return;
    let inserted=0,skipped=0;
    try {
      for(const row of C.parseCSV(await file.text())) {
        if(!row.assetId||row.assetId.startsWith('Mã thiết bị'))continue;
        const item=asset(row.assetId),plan=state.plans.find(value=>value.id===row.planId && !value.deletedAt);
        const lastKm=C.number(row.lastKm),lastHours=C.number(row.lastHours);
        if(!item||!plan||!(plan.assetId===item.id||(!plan.assetId&&plan.equipmentType===item.type))||(plan.cycleDays&&!/^\d{4}-\d{2}-\d{2}$/.test(row.lastDate||''))||(plan.cycleKm&&lastKm==null)||(plan.cycleHours&&lastHours==null)){skipped++;continue}
        const previous=baselineFor(item.id,plan.id);if(previous)previous.deletedAt=stamp();
        const record={id:uid('BASE'),assetId:item.id,planId:plan.id,lastDate:row.lastDate||'',lastKm,lastHours,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
        state.baselines.push(record);audit('baseline',record.id,'import',previous||null,record);inserted++;
      }
      await save();alert(`Đã nhập ${inserted} mốc; bỏ qua ${skipped} dòng không khớp.`);openBaselineImport();
    } catch(error){alert(`Không đọc được CSV: ${error.message}`)} finally{fileInput.value=''}
  }
  function openMissingReport() {
    const rows=(db.equipment||[]).map(item=>({item,plan:planFor(item)})).filter(row=>!row.plan||!baselineFor(row.item.id,row.plan.id));
    showModal('Kiểm tra dữ liệu bảo dưỡng',`${rows.length} thiết bị thiếu kế hoạch hoặc mốc ban đầu.`,`<div class="max-h-[65vh] overflow-auto"><table class="w-full text-xs"><thead class="bg-slate-100"><tr><th class="p-2 text-left">Thiết bị</th><th class="p-2 text-left">Vấn đề</th><th class="p-2"></th></tr></thead><tbody>${rows.map(row=>`<tr class="border-b"><td class="p-2">${esc(named(row.item))}</td><td class="p-2">${window.ERPUtils.escapeHtml(row.plan?'Thiếu mốc ban đầu':'Chưa có kế hoạch')}</td><td class="p-2"><button onclick="MaintenanceApp.${row.plan?`openBaselineImport('${esc(row.item.id)}')`:'openSetup()'}" class="text-blue-700 underline">Khai báo</button></td></tr>`).join('')||'<tr><td colspan="3" class="p-4">Đã đủ dữ liệu.</td></tr>'}</tbody></table></div>`);
  }
  function openMeters(assetId='') {
    if (window.FuelModule) return window.FuelModule.openReading({assetId});
    alert('Cập nhật chỉ số tại Nhiên liệu → Ghi chỉ số.');
  }
  function saveMeter(event) {
    event?.preventDefault();
    alert('Cập nhật chỉ số tại Nhiên liệu → Ghi chỉ số.');
  }
  function confirmAnomaly() {
    alert('Kiểm tra chỉ số tại phân hệ Nhiên liệu.');
  }
  function openForm(assetId,mode='maintenance') {
    const item=asset(assetId);if(!item)return;
    if(mode==='maintenance'&&viewModel(item).openOrder)return openWork(assetId,'maintenance');
    if(mode==='maintenance') {
      const plans=plansFor(item),due=dueFor(item),reading=currentReading(item.id),selected=due.planId||plans[0]?.id||'',dueText=due.level==='overdue'?'đã đến hạn':due.level==='soon'?'sắp đến hạn':due.level==='normal'?'mốc gần nhất':'chưa có mốc';
      showModal('Tạo yêu cầu bảo dưỡng',named(item),`<form onsubmit="MaintenanceApp.createWorkOrder(event)" class="space-y-3"><input type="hidden" id="wo-asset" value="${esc(item.id)}"><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${input('Ngày bắt đầu','wo-date',today(),'date','required')}${input('Garage thực hiện','wo-provider','','text','required')}</div><div class="rounded border bg-slate-50 p-3 text-xs">Chỉ số hiện tại: <b>${reading.km==null?'Chưa có km':`${num(reading.km)} km`}</b> · <b>${reading.hours==null?'Chưa có giờ máy':`${num(reading.hours)} giờ máy`}</b></div>${plans.length?`<label class="block text-xs font-semibold">Cấp bảo dưỡng<select id="wo-plan" onchange="MaintenanceApp.updateWorkOrderEstimate()" class="mt-1 w-full rounded border p-2" required>${options(plans.map(plan=>[plan.id,`${plan.name}${plan.id===due.planId?` · ${dueText}`:''}`]),selected)}</select></label>`:'<p class="text-xs text-amber-700">Thiết bị chưa có kế hoạch bảo dưỡng. Có thể tạo yêu cầu và bổ sung kế hoạch sau.</p>'}<div class="rounded border border-blue-100 bg-blue-50 p-3 text-xs"><span class="text-slate-600">Chi phí dự kiến theo BOM cấp bảo dưỡng</span><strong id="wo-estimated-cost" class="mt-1 block text-base text-blue-800">—</strong></div><p class="text-xs text-slate-500">Chi phí thực tế được cập nhật khi hoàn thành.</p><div class="flex justify-end"><button class="rounded bg-blue-600 px-4 py-2 text-xs font-bold text-white">Tạo yêu cầu</button></div></form>`);
      updateWorkOrderEstimate();
    } else if(mode==='repair') {
      showModal('Tạo yêu cầu sửa chữa',named(item),`<form onsubmit="MaintenanceApp.createRepair(event)" class="space-y-3"><input type="hidden" id="rr-asset" value="${esc(item.id)}"><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${input('Ngày đề nghị sửa chữa','rr-date',today(),'date','required')}${input('Garage thực hiện','rr-provider','','text','required')}<label class="block text-xs font-semibold">Mức độ<select id="rr-severity" class="mt-1 w-full rounded border p-2">${options(['Thấp','Trung bình','Khẩn cấp','Dừng xe'].map(value=>[value,value]),'Trung bình')}</select></label></div><label class="block text-xs font-semibold">Nguyên nhân<textarea id="rr-cause" class="mt-1 w-full rounded border p-2" required></textarea></label><p class="text-xs text-slate-500">Nội dung thực hiện và chi phí sẽ cập nhật khi hoàn thành.</p><div class="flex justify-end"><button class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">Tạo yêu cầu</button></div></form>`);
    } else openTireEvent(assetId);
  }
  async function createWorkOrder(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để tạo phiếu bảo dưỡng.');const get=id=>document.getElementById(id).value,assetId=get('wo-asset'),item=asset(assetId);if(!item)return alert('Thiết bị không hợp lệ.');
    const date=get('wo-date'),provider=get('wo-provider').trim();if(!date||!provider)return alert('Nhập ngày bắt đầu và garage thực hiện.');
    if(viewModel(item).openOrder)return alert('Thiết bị đã có yêu cầu bảo dưỡng đang mở.');
    const plans=plansFor(item),planId=document.getElementById('wo-plan')?.value||'',plan=plans.find(row=>row.id===planId)||null,bom=plan?bomFor(plan.id):null,reading=currentReading(assetId);
    if(plans.length&&!plan)return alert('Chọn cấp bảo dưỡng hợp lệ.');
    const record={id:orderId('MO'),assetId,stationId:item.stationId,planId:plan?.id||null,name:plan?.name||'Bảo dưỡng',bomId:bom?.id||null,bomVersion:bom?.version||null,tasks:bom?bom.tasks.map(name=>({name,done:false})):[],materials:bom?bom.materials.map(row=>({...row,actualQty:null})):[],date,expectedEndDate:'',startKm:reading.km,startHours:reading.hours,provider,note:'',estimatedCost:bomEstimate(bom),actualCost:null,status:'Chờ duyệt',createdAt:stamp(),updatedAt:stamp(),createdBy:actor(),syncStatus:'Chưa đồng bộ'};
    state.workOrders.push(record);await save('workOrder',record.id,'create',null,record);closeModal();openWork(assetId,'maintenance');
  }
  function openBatch() {
    const ids=filters.assetIds;
    if(!ids.length)return alert('Chọn nhiều thiết bị trong bộ lọc trước khi tạo phiếu hàng loạt.');
    const ready=ids.map(id=>asset(id)).filter(Boolean);
    showModal('Tạo yêu cầu bảo dưỡng hàng loạt',`${ready.length} thiết bị đã chọn.`,`<form onsubmit="MaintenanceApp.createBatch(event)" class="space-y-3"><p class="text-xs">${ready.map(item=>esc(named(item))).join(' · ')}</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${input('Ngày bắt đầu','batch-date',today(),'date','required')}${input('Garage thực hiện','batch-provider','','text','required')}</div><div class="flex justify-end"><button class="rounded bg-blue-600 px-4 py-2 text-xs font-bold text-white">Tạo yêu cầu</button></div></form>`);
  }
  async function createBatch(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');
    const ids=filters.assetIds,date=document.getElementById('batch-date').value,provider=document.getElementById('batch-provider').value.trim();
    if(!date||!provider)return alert('Nhập ngày bắt đầu và garage thực hiện.');let count=0;
    for(const id of ids){const item=asset(id);if(!item||viewModel(item).openOrder)continue;const plan=plansFor(item).find(row=>row.id===dueFor(item).planId)||null,bom=plan?bomFor(plan.id):null,reading=currentReading(id);const record={id:orderId('MO'),assetId:id,stationId:item.stationId,planId:plan?.id||null,name:plan?.name||'Bảo dưỡng',bomId:bom?.id||null,bomVersion:bom?.version||null,tasks:bom?bom.tasks.map(name=>({name,done:false})):[],materials:bom?bom.materials.map(row=>({...row,actualQty:null})):[],date,expectedEndDate:'',startKm:reading.km,startHours:reading.hours,provider,note:'Phiếu hàng loạt',estimatedCost:bomEstimate(bom),actualCost:null,status:'Chờ duyệt',createdAt:stamp(),updatedAt:stamp(),createdBy:actor(),syncStatus:'Chưa đồng bộ'};state.workOrders.push(record);audit('workOrder',record.id,'createBatch',null,record);count++}
    await save();closeModal();alert(`Đã tạo ${count} phiếu bảo dưỡng.`);
  }
  async function approveOrder(id,approved=true) {
    const row=state.workOrders.find(value=>value.id===id&&!value.deletedAt);if(!row||!['Chờ duyệt','Kế hoạch'].includes(row.status))return;
    if(!isManager())return alert('Cần quyền quản lý để duyệt yêu cầu bảo dưỡng.');
    const reason=approved?'':prompt('Lý do từ chối:');if(!approved&&!reason?.trim())return;
    const before={...row};row.status=approved?'Tại Garage':'Từ chối';row.approvedBy=actor();row.approvedAt=stamp();if(approved)row.garageAt=row.approvedAt;row.rejectionReason=reason||'';row.updatedAt=stamp();await save('workOrder',row.id,approved?'approve':'reject',before,row);
  }
  function openCompleteOrder(id) {
    const row=state.workOrders.find(value=>value.id===id&&!value.deletedAt);if(!row||!['Đã duyệt','Tại Garage','Đang thực hiện'].includes(row.status))return;
    const reading=currentReading(row.assetId),plans=plansFor(asset(row.assetId));
    showModal('Hoàn thành bảo dưỡng',named(asset(row.assetId)),`<form onsubmit="MaintenanceApp.completeOrder(event,${window.ERPUtils.jsArg(id)})" class="space-y-3"><p class="text-xs">Ngày đề nghị sửa chữa ${esc(row.date)} · Garage: ${esc(row.provider)}</p>${plans.length?`<label class="block text-xs font-semibold">Loại bảo dưỡng<select id="woc-plan" onchange="MaintenanceApp.fillCompletionBom()" class="mt-1 w-full rounded border p-2" required>${options([['','Chọn loại bảo dưỡng'],...plans.map(plan=>[plan.id,plan.name])],row.planId||'')}</select></label>`:''}<div class="grid grid-cols-2 gap-3">${input('Ngày hoàn thành','woc-date',today(),'date','required')}${input('Km lúc hoàn thành','woc-km',reading.km??row.startKm??'','number','min="0"')}${input('Giờ máy lúc hoàn thành','woc-hours',reading.hours??row.startHours??'','number','min="0"')}${input('Tổng chi phí (đ)','woc-total','0','text','readonly')}</div><label class="block text-xs font-semibold">Công việc hoàn thành (mỗi dòng)<textarea id="woc-tasks" class="mt-1 w-full rounded border p-2">${esc(row.tasks.map(task=>task.name).join('\n'))}</textarea></label>${costTable('woc',row.materials)}<label class="block text-xs font-semibold">Hóa đơn / ảnh (tối đa 1 MB)<input id="woc-file" type="file" accept="image/*,application/pdf" class="mt-1 block w-full rounded border p-2"></label><div class="flex justify-end"><button class="rounded bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Hoàn thành bảo dưỡng</button></div></form>`);
    updateCost('woc');
  }
  function fillCompletionBom(){const planId=document.getElementById('woc-plan')?.value,bom=bomFor(planId);if(!bom)return;document.getElementById('woc-tasks').value=bom.tasks.join('\n');document.getElementById('woc-lines-body').innerHTML=bom.materials.map(part=>costLineHtml(part,'woc')).join('')||costLineHtml({},'woc');updateCost('woc');}
  async function completeOrder(event,id) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');const row=state.workOrders.find(value=>value.id===id&&!value.deletedAt);if(!row||!['Đã duyệt','Tại Garage','Đang thực hiện'].includes(row.status))return;
    const get=id=>document.getElementById(id).value,materials=readCostLines('woc');
    if(!validCostLines(materials))return alert('Nhập đầy đủ vật tư/dịch vụ, đơn vị, đơn giá, số lượng và thuế.');
    const before={...row},date=get('woc-date'),km=C.number(get('woc-km')),hours=C.number(get('woc-hours'));
    if(!date)return alert('Nhập ngày hoàn thành.');
    const planId=document.getElementById('woc-plan')?.value||row.planId,plan=active(state.plans).find(value=>value.id===planId);
    if(plansFor(asset(row.assetId)).length&&!plan)return alert('Chọn loại bảo dưỡng để cập nhật mốc kế tiếp.');
    if((plan?.cycleKm&&km==null)||(plan?.cycleHours&&hours==null))return alert('Nhập chỉ số km/giờ cần thiết để tính mốc tiếp theo.');
    let attachment;try{attachment=await readAttachment(document.getElementById('woc-file').files[0])}catch(error){return alert(error.message)}
    if(plan&&(row.planId!==plan.id||!row.bomId)){const bom=bomFor(plan.id);row.bomId=bom?.id||null;row.bomVersion=bom?.version||null;}
    row.planId=plan?.id||null;row.name=plan?.name||row.name;
    row.materials=materials;row.tasks=get('woc-tasks').split('\n').map(value=>value.trim()).filter(Boolean).map(name=>({name,done:true}));row.actualCost=materials.reduce((sum,part)=>sum+part.amount,0);row.warrantyUntil=materials.map(part=>warrantyExpiry(part,date)).filter(Boolean).sort().at(-1)||'';row.completedAt=`${date}T12:00:00.000Z`;row.endKm=km;row.endHours=hours;row.wasOverdue=dueFor(asset(row.assetId)).level==='overdue';row.status='Hoàn thành';row.updatedAt=stamp();if(attachment)row.attachment=attachment;
    const previous=plan?baselineFor(row.assetId,plan.id):null;if(previous)previous.deletedAt=stamp();
    const baseline=plan?{id:uid('BASE'),assetId:row.assetId,planId:plan.id,lastDate:date,lastKm:km,lastHours:hours,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()}:null;if(baseline)state.baselines.push(baseline);
    if(km!=null||hours!=null){const current=currentReading(row.assetId),accepted=C.acceptReading(current,{km,hours});if(!accepted.anomalies.length)state.readings.push({id:uid('METER'),assetId:row.assetId,...accepted.accepted,date,source:'Phiếu bảo dưỡng',createdAt:stamp(),updatedAt:stamp(),createdBy:actor()});}
    if(baseline)audit('baseline',baseline.id,'completeWorkOrder',previous||null,baseline);await save('workOrder',row.id,'complete',before,row);closeModal();handoffToProcurement('maintenance',row.id);
  }
  async function createRepair(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');const get=id=>document.getElementById(id).value,assetId=get('rr-asset'),item=asset(assetId);if(!item)return;
    const date=get('rr-date'),provider=get('rr-provider').trim(),cause=get('rr-cause').trim(),severity=get('rr-severity');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today()||!provider||!cause||!severity)return alert('Nhập ngày đề nghị sửa chữa, garage, mức độ và nguyên nhân.');
    const record={id:orderId('RO'),assetId,stationId:item.stationId,date,severity,cause,system:'',description:'',startKm:currentReading(assetId).km,estimatedCost:null,provider,status:'Phê duyệt',repairWorkflowVersion:1,actualCost:null,createdAt:stamp(),updatedAt:stamp(),createdBy:actor(),syncStatus:'Chưa đồng bộ'};
    state.repairRequests.push(record);await save('repairRequest',record.id,'create',null,record);closeModal();openWork(assetId,'repair');
  }
  async function approveRepair(id,approved=true) {
    const row=state.repairRequests.find(value=>value.id===id&&!value.deletedAt);if(!row||repairStage(row)!=='Phê duyệt')return;
    const role=typeof currentUserRole==='undefined'?'':currentUserRole;
    if(!window.__BTNT_SESSION&&row.estimatedCost>=state.settings.approvalLimit && !/Giám Đốc|Quản trị/i.test(role))return alert('Phiếu vượt hạn mức cần Giám Đốc duyệt.');
    if(!isManager())return alert('Tài khoản không có quyền duyệt.');
    const before={...row},reason=approved?'':prompt('Lý do từ chối:');if(!approved && !reason?.trim())return;
    row.status=approved?'Garage BG':'Đề nghị sửa';row.approvedBy=actor();row.approvedAt=stamp();row.rejectionReason=reason||'';row.updatedAt=stamp();await save('repairRequest',row.id,approved?'approve':'reject',before,row);
  }
  const acceptanceEmployees=()=> (db.employees||[]).filter(person=>!person.deletedAt&&(person.code||person.id)&&person.name);
  const employeeKey=person=>String(person.code||person.id);
  function acceptanceEmployeeField(label,id,selectedId='',savedName=''){
    const employees=acceptanceEmployees(),matches=employees.filter(person=>person.name===savedName),selected=selectedId||(matches.length===1?employeeKey(matches[0]):'');
    return `<label class="block text-xs font-semibold">${window.ERPUtils.escapeHtml(label)}<select id="${window.ERPUtils.escapeHtml(id)}" required onchange="MaintenanceApp.selectAcceptanceEmployee(${window.ERPUtils.jsArg(id)},this.value)" class="mt-1 w-full rounded border p-2 font-normal">${options([['','Chọn nhân viên'],...employees.map(person=>[employeeKey(person),`${person.name} (${employeeKey(person)})${person.title?' — '+person.title:''}`])],selected)}</select>${savedName&&!employees.some(p=>employeeKey(p)===selected)?`<span class="text-slate-500">Đã lưu: ${esc(savedName)}. Chọn nhân viên để cập nhật.</span>`:''}</label>`;
  }
  function selectAcceptanceEmployee(id,value){const titleId=id==='rc-accepted-by'?'rc-accepted-title':id==='rc-asset-rep'?'rc-asset-title':null;if(!titleId)return;const person=acceptanceEmployees().find(p=>employeeKey(p)===value);document.getElementById(titleId).value=person?.title||person?.position||'';}
  async function reserveAcceptanceNumber(row){
    if(/^NT-\d{8}$/.test(row.acceptanceNumber||row.acceptance?.number||''))return row.acceptanceNumber||row.acceptance.number;
    let sequence=Number(state.acceptanceSequence)||0;for(const request of state.repairRequests||[])for(const value of [request.acceptanceNumber,request.acceptance?.number]){const m=String(value||'').match(/^NT-(\d{8})$/);if(m)sequence=Math.max(sequence,Number(m[1]));}
    if(sequence>=99999999)throw Error('Đã hết dãy số biên bản nghiệm thu.');
    const before={...row};state.acceptanceSequence=sequence+1;row.acceptanceNumber='NT-'+String(sequence+1).padStart(8,'0');row.updatedAt=stamp();await save('repairRequest',row.id,'reserveAcceptanceNumber',before,row);return row.acceptanceNumber;
  }
  function readAcceptanceDraft(row,strict=false){
    const get=id=>document.getElementById(id)?.value?.trim()||'',date=get('rc-date'),days=C.downtimeDays(row.date,date),people=acceptanceEmployees(),accepted=people.find(p=>employeeKey(p)===get('rc-accepted-by')),manager=people.find(p=>employeeKey(p)===get('rc-asset-rep'));
    if(!/^NT-\d{8}$/.test(row.acceptanceNumber||row.acceptance?.number||''))throw Error('Chưa cấp được số biên bản. Mở lại cửa sổ nghiệm thu.');
    if(strict&&(!get('rc-description')||days==null||date>today()))throw Error('Nhập nội dung và ngày nghiệm thu từ ngày đề nghị đến hôm nay.');
    if(strict&&(!accepted||!manager))throw Error('Chọn người nghiệm thu và người quản lý / sử dụng trong danh sách nhân viên.');
    const parts=readCostLines('rc').filter(p=>p.name||p.unit||p.price!=null);if(strict&&!validCostLines(parts))throw Error('Nhập đầy đủ phụ tùng/dịch vụ, đơn vị, đơn giá, số lượng, thuế và bảo hành hợp lệ.');
    const acceptance={number:row.acceptanceNumber||row.acceptance.number,date,acceptedBy:accepted?.name||'',acceptedById:accepted?employeeKey(accepted):'',acceptedByTitle:get('rc-accepted-title'),garageRepresentative:get('rc-garage-rep'),garageRepresentativeTitle:get('rc-garage-title'),assetRepresentative:manager?.name||'',assetRepresentativeId:manager?employeeKey(manager):'',assetRepresentativeTitle:get('rc-asset-title'),conclusion:get('rc-conclusion')};
    return {...row,description:get('rc-description'),system:get('rc-system'),parts,actualCost:parts.reduce((sum,p)=>sum+(p.amount||0),0),downtimeDays:days,downtimeHours:days==null?null:days*24,acceptance,acceptanceDraft:true};
  }
  function exportRepairAcceptanceExcel(id,fromForm=false){let row=repairRecord(id);if(!row)return;if(fromForm){if(document.getElementById('rc-request-id')?.value!==id)return;try{row=readAcceptanceDraft(row)}catch(error){return alert(error.message)}}if(!window.RepairAcceptanceExport||!window.ExcelExport)return alert('Chưa nạp được chức năng xuất biên bản. Tải lại trang.');const bytes=window.RepairAcceptanceExport.workbook(row,asset(row.assetId)||{},stationName(row.stationId),window.ExcelExport.zip);download(`bien-ban-nghiem-thu-${row.acceptance?.number||row.id}.xlsx`,bytes,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
  function viewRepairAcceptance(id){const row=repairRecord(id);if(!row?.acceptance)return;const a=row.acceptance;showModal('Biên bản nghiệm thu sửa chữa',a.number,`<div class="space-y-3 text-sm"><p>Phiếu: ${esc(row.id)} · Thiết bị: ${esc(named(asset(row.assetId)))}</p><p>Garage: ${esc(row.provider)}</p><p>Ngày nghiệm thu: ${esc(a.date)}</p><p>Đại diện garage: ${esc(a.garageRepresentative)} · Chức vụ: ${esc(a.garageRepresentativeTitle)}</p><p>Người nghiệm thu: ${esc(a.acceptedBy)} · Chức vụ: ${esc(a.acceptedByTitle)}</p><p>Người quản lý / sử dụng: ${esc(a.assetRepresentative)} · Chức vụ: ${esc(a.assetRepresentativeTitle)}</p><p>Nội dung: ${esc(row.description)}</p>${costDetails(row.parts,a.date)}<p class="font-bold">Tổng chi phí: ${money(row.actualCost)}</p><button onclick="MaintenanceApp.exportRepairAcceptanceExcel(${window.ERPUtils.jsArg(id)})" class="rounded bg-blue-700 px-3 py-2 text-white">Xuất biên bản Excel</button></div>`)}
  function repairRecord(id){return state.repairRequests.find(row=>row.id===id&&!row.deletedAt)}
  function canApproveRepair(row){if(!isManager()){alert('Tài khoản không có quyền duyệt.');return false}if(!window.__BTNT_SESSION&&Number(row.estimatedCost)>=state.settings.approvalLimit&&!/Giám Đốc|Quản trị/i.test(role())){alert('Phiếu vượt hạn mức cần Giám Đốc duyệt.');return false}return true}
  function editRepairRequest(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Đề nghị sửa'||!isTechnician())return;
    showModal('Chỉnh đề nghị sửa',named(asset(row.assetId)),`<form onsubmit="MaintenanceApp.resubmitRepair(event,${window.ERPUtils.jsArg(id)})" class="space-y-3">${input('Garage','re-provider',row.provider,'text','required')}<label class="block text-xs">Nguyên nhân<textarea id="re-cause" required class="w-full rounded border p-2">${esc(row.cause||'')}</textarea></label><button class="rounded bg-blue-600 p-2 text-white">Gửi lại phê duyệt</button></form>`);
  }
  async function resubmitRepair(event,id){event.preventDefault();const row=repairRecord(id);if(!row||repairStage(row)!=='Đề nghị sửa'||!isTechnician())return;const provider=document.getElementById('re-provider').value.trim(),cause=document.getElementById('re-cause').value.trim();if(!provider||!cause)return alert('Nhập garage và nguyên nhân.');const before={...row};Object.assign(row,{provider,cause,status:'Phê duyệt',rejectionReason:'',updatedAt:stamp()});await save('repairRequest',id,'resubmit',before,row);closeModal();openWork(row.assetId,'repair')}
  function previewRepairQuoteFile(input){const file=input.files?.[0],preview=document.getElementById('rq-preview');if(!preview)return;preview.innerHTML='';if(!file)return;if(!file.type.startsWith('image/')){preview.textContent=file.name;return}const reader=new FileReader();reader.onload=()=>{preview.innerHTML=`<img src="${esc(reader.result)}" alt="Ảnh báo giá" class="max-h-96 max-w-full rounded border">`};reader.readAsDataURL(file)}
  function openRepairQuote(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Garage BG'||!isTechnician())return;
    showModal('Báo giá sửa chữa',`${named(asset(row.assetId))} · ${row.provider}`,`<form onsubmit="MaintenanceApp.saveRepairQuote(event,${window.ERPUtils.jsArg(id)})" class="space-y-3">${input('Số báo giá (không bắt buộc)','rq-number','','text')}${input('Ngày báo giá','rq-date',today(),'date','required')}<label class="block text-xs font-semibold">Ảnh / PDF báo giá (tối đa 1 MB)<input type="file" id="rq-file" accept="image/*,application/pdf" onchange="MaintenanceApp.previewRepairQuoteFile(this)" class="mt-1 block w-full rounded border p-2"></label><div id="rq-preview"></div><details><summary class="cursor-pointer text-xs font-semibold">Nhập chi tiết chi phí (không bắt buộc)</summary><p class="my-2 text-xs text-slate-500">Có thể chỉ đính kèm ảnh / PDF để gửi duyệt.</p>${costTable('rq',[])}${input('Tổng báo giá (đ)','rq-total','0','text','readonly')}</details><button class="rounded bg-blue-600 p-2 text-white">Gửi duyệt báo giá</button></form>`);updateCost('rq');
  }
  async function saveRepairQuote(event,id){
    event.preventDefault();const row=repairRecord(id);if(!row||repairStage(row)!=='Garage BG'||!isTechnician())return;
    const number=document.getElementById('rq-number').value.trim(),date=document.getElementById('rq-date').value;
    // Empty placeholder lines in the optional cost table do not count as entered costs.
    const lines=readCostLines('rq'),parts=lines.filter(p=>p.name||p.unit||p.price!=null);
    let attachment;try{attachment=await readAttachment(document.getElementById('rq-file').files[0])}catch(error){return alert(error.message)}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today())return alert('Ngày báo giá không hợp lệ.');
    if(parts.length&&!validCostLines(parts))return alert('Nhập đầy đủ hạng mục chi phí đã khai báo.');
    if(!attachment&&!parts.length)return alert('Thêm ảnh / PDF báo giá hoặc nhập chi tiết hạng mục.');
    const before={...row};row.quote={number:number||`BG-${row.id}`,date,provider:row.provider,parts,total:parts.length?parts.reduce((sum,p)=>sum+p.amount,0):null,attachment,submittedBy:actor(),submittedAt:stamp()};row.estimatedCost=row.quote.total;row.rejectionReason='';row.status='Duyệt BG';row.updatedAt=stamp();await save('repairRequest',id,'submitQuote',before,row);closeModal();openWork(row.assetId,'repair');
  }
  async function approveRepairQuote(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Duyệt BG'||!row.quote||!canApproveRepair(row))return;const before={...row};row.quote={...row.quote,approvedBy:actor(),approvedAt:stamp()};row.parts=row.quote.parts.map(p=>({...p}));row.status='Garage SC';row.garageAt=stamp();row.updatedAt=stamp();await save('repairRequest',id,'approveQuote',before,row)}
  function changeRepairGarage(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Duyệt BG'||!canApproveRepair(row))return;showModal('Từ chối báo giá / đổi garage',`Garage hiện tại: ${row.provider}`,`<form onsubmit="MaintenanceApp.rejectRepairQuote(event,${window.ERPUtils.jsArg(id)})" class="space-y-3">${input('Garage khác','rg-provider','','text','required')}${input('Lý do từ chối','rg-reason','','text','required')}<button class="rounded bg-red-600 p-2 text-white">Đổi garage và lấy báo giá mới</button></form>`)}
  async function rejectRepairQuote(event,id){event.preventDefault();const row=repairRecord(id);if(!row||repairStage(row)!=='Duyệt BG'||!canApproveRepair(row))return;const provider=document.getElementById('rg-provider').value.trim(),reason=document.getElementById('rg-reason').value.trim();if(!provider||!reason||provider.toLocaleLowerCase('vi')===row.provider.trim().toLocaleLowerCase('vi'))return alert('Nhập garage khác và lý do từ chối.');const before={...row};row.quoteHistory=[...(row.quoteHistory||[]),{...row.quote,status:'Từ chối',reason,rejectedBy:actor(),rejectedAt:stamp()}];row.quote=null;row.parts=[];row.estimatedCost=null;row.provider=provider;row.rejectionReason=reason;row.status='Garage BG';row.updatedAt=stamp();await save('repairRequest',id,'rejectQuoteChangeGarage',before,row);closeModal();openWork(row.assetId,'repair')}
  async function startRepairAcceptance(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Garage SC'||!isTechnician())return;const before={...row};row.status='Nghiệm thu';row.updatedAt=stamp();await save('repairRequest',id,'startAcceptance',before,row);return openCompleteRepair(id)}
  async function finishRepair(id){const row=repairRecord(id);if(!row||repairStage(row)!=='Nghiệm thu'||!row.acceptance||!isTechnician())return;const before={...row};row.status='Hoàn thành';row.completedAt=`${row.acceptance.date}T12:00:00.000Z`;row.finalizedAt=stamp();row.updatedAt=stamp();await save('repairRequest',id,'complete',before,row);closeModal();handoffToProcurement('repair',id)}
  function costLineHtml(part={},prefix='rc') {
    const suggested=C.suggestedTax(part),tax=part.taxAmount??suggested??0,manual=part.taxAmount!=null&&part.taxAmount!==suggested;
    return `<tr data-cost-line class="border-b"><td class="p-1"><input data-field="name" value="${esc(part.name||'')}" ${prefix==='rq'?'':'required'} placeholder="Tên hạng mục" class="w-40 rounded border p-1 text-xs"></td><td class="p-1"><input data-field="unit" value="${esc(part.unit||'')}" ${prefix==='rq'?'':'required'} placeholder="Ghi tay" class="w-20 rounded border p-1 text-xs"></td><td class="p-1"><input data-field="price" type="text" inputmode="decimal" value="${part.price==null?'':esc(C.formatVnMoney(part.price))}" ${prefix==='rq'?'':'required'} oninput="MaintenanceApp.updateCost(${window.ERPUtils.jsArg(prefix)})" onblur="MaintenanceApp.formatCostInput(this)" class="w-28 rounded border p-1 text-right text-xs"></td><td class="p-1"><input data-field="qty" type="text" inputmode="decimal" value="${esc(String(part.qty??1).replace('.',','))}" ${prefix==='rq'?'':'required'} oninput="MaintenanceApp.updateCost(${window.ERPUtils.jsArg(prefix)})" class="w-20 rounded border p-1 text-right text-xs"></td><td class="p-1"><input data-field="taxRate" type="text" inputmode="decimal" value="${esc(String(part.taxRate??0).replace('.',','))}" ${prefix==='rq'?'':'required'} oninput="MaintenanceApp.resetTax(this,${window.ERPUtils.jsArg(prefix)})" class="w-20 rounded border p-1 text-right text-xs"></td><td class="p-1"><input data-field="taxAmount" type="text" inputmode="decimal" data-manual="${manual?'1':'0'}" value="${esc(C.formatVnMoney(tax))}" ${prefix==='rq'?'':'required'} oninput="MaintenanceApp.markTaxManual(this,${window.ERPUtils.jsArg(prefix)})" onblur="MaintenanceApp.formatCostInput(this)" class="w-28 rounded border p-1 text-right text-xs"></td><td class="p-1"><input data-field="amount" type="text" readonly class="w-28 rounded border bg-slate-50 p-1 text-right text-xs"></td><td class="p-1"><input data-field="warrantyDays" type="number" min="0" step="1" value="${esc(part.warrantyDays??(part.warrantyMonths?Math.round((Date.parse(C.addMonths(today(),part.warrantyMonths))-Date.parse(today()))/86400000):0))}" class="w-20 rounded border p-1 text-xs"></td><td class="p-1"><button type="button" onclick="MaintenanceApp.removeCostLine(this,${window.ERPUtils.jsArg(prefix)})" class="text-red-600">Xóa</button></td></tr>`;
  }
  function costTable(prefix,lines){return `<div class="overflow-x-auto"><table class="min-w-[950px] w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-1">Phụ tùng / dịch vụ</th><th class="p-1">ĐVT</th><th class="p-1">Đơn giá</th><th class="p-1">Số lượng</th><th class="p-1">Thuế (%)</th><th class="p-1">Tiền thuế</th><th class="p-1">Thành tiền</th><th class="p-1">Bảo hành (ngày)</th><th class="p-1"></th></tr></thead><tbody id="${window.ERPUtils.escapeHtml(prefix)}-lines-body">${(lines?.length?lines:[{}]).map(part=>costLineHtml(part,prefix)).join('')}</tbody></table></div><button type="button" onclick="MaintenanceApp.addCostLine(${window.ERPUtils.jsArg(prefix)})" class="rounded border border-blue-300 px-3 py-1 text-xs font-bold text-blue-700">+ Thêm phụ tùng / dịch vụ</button>`;}
  function addCostLine(prefix){document.getElementById(`${prefix}-lines-body`).insertAdjacentHTML('beforeend',costLineHtml({},prefix));updateCost(prefix)}
  function removeCostLine(button,prefix){button.closest('tr').remove();updateCost(prefix)}
  function formatCostInput(input){const value=C.parseVnMoney(input.value);if(value!=null)input.value=C.formatVnMoney(value)}
  function markTaxManual(input,prefix){input.dataset.manual='1';updateCost(prefix)}
  function resetTax(input,prefix){input.closest('tr').querySelector('[data-field="taxAmount"]').dataset.manual='0';updateCost(prefix)}
  function updateCost(prefix){
    let total=0;
    document.querySelectorAll(`#${prefix}-lines-body tr[data-cost-line]`).forEach(tr=>{const field=name=>tr.querySelector(`[data-field="${name}"]`),draft={price:field('price').value,qty:field('qty').value,taxRate:field('taxRate').value};
      if(field('taxAmount').dataset.manual!=='1'){const tax=C.suggestedTax(draft);field('taxAmount').value=tax==null?'':C.formatVnMoney(tax)}
      const amount=C.repairLineTotal({...draft,taxAmount:field('taxAmount').value});field('amount').value=amount==null?'':C.formatVnMoney(amount);if(amount!=null)total+=amount;
    });
    const cost=document.getElementById(`${prefix}-total`);if(cost)cost.value=C.formatVnMoney(total);
    if(prefix==='rc'){const request=state.repairRequests.find(row=>row.id===document.getElementById('rc-request-id')?.value),days=C.downtimeDays(request?.date,document.getElementById('rc-date')?.value),downtime=document.getElementById('rc-downtime-days');if(downtime)downtime.value=days??''}
  }
  function readCostLines(prefix){return [...document.querySelectorAll(`#${prefix}-lines-body tr[data-cost-line]`)].map(tr=>{const field=name=>tr.querySelector(`[data-field="${name}"]`).value,part={name:field('name').trim(),unit:field('unit').trim(),price:C.parseVnMoney(field('price')),qty:C.parseVnQuantity(field('qty')),taxRate:C.parseVnQuantity(field('taxRate')),taxAmount:C.parseVnMoney(field('taxAmount')),warrantyDays:C.number(field('warrantyDays'))??0};return {...part,amount:C.repairLineTotal(part)};});}
  function validCostLines(parts){return parts.length>0&&parts.every(part=>part.name&&part.unit&&part.price!=null&&part.qty!=null&&part.taxRate!=null&&part.taxAmount!=null&&part.amount!=null&&Number.isInteger(part.warrantyDays)&&part.warrantyDays>=0)}
  function canImportRepairHistory(item){return isTechnician()&&(!window.EquipmentIntegrity?.canEdit||window.EquipmentIntegrity.canEdit(item))}
  function openRepairHistoryImport(){
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để nhập lịch sử sửa chữa.');
    showModal('Nhập CSV lịch sử sửa chữa','Tải mẫu, điền dữ liệu lịch sử rồi chọn file để nhập.',`<div class="mb-4 flex flex-wrap gap-3"><button onclick="MaintenanceApp.downloadRepairHistoryTemplate()" class="rounded border px-4 py-2 text-xs font-bold">Tải file CSV mẫu</button><label class="cursor-pointer rounded bg-red-700 px-4 py-2 text-xs font-bold text-white">Chọn CSV để nhập<input type="file" accept=".csv,text/csv" onchange="MaintenanceApp.importRepairHistoryCSV(this)" class="hidden"></label></div><div class="space-y-2 text-sm"><p>Mỗi dòng là một phụ tùng/dịch vụ. Các dòng cùng <b>assetId + reference</b> được gộp thành một phiếu sửa chữa.</p><p>Ngày chấp nhận <b>DD/MM/YYYY</b> (ví dụ 1/6/2026) hoặc <b>YYYY-MM-DD</b>. Giá tiền dùng số nguyên hoặc định dạng Việt Nam (1.000.000); số lượng thập phân dùng dấu phẩy. Cột taxRate nhập tỷ lệ %, ví dụ 8; để trống là 0%, không cộng thêm thuế; taxAmount để trống để tự tính thuế. warrantyDays là số ngày bảo hành.</p><p>reference có thể để trống để tự tạo mã RO-xxxxxxxx (bắt đầu từ RO-00000001). Các dòng trống mã cùng thiết bị, ngày bắt đầu/hoàn thành, garage và nội dung sẽ gộp một phiếu. Nếu là các lần sửa riêng, hãy nhập mã riêng. Điền ngày, garage và nội dung cho từng dòng. Không đổi tên cột. Dòng chỉ có mã/tên thiết bị được bỏ qua.</p><p>File mẫu chứa các thiết bị trong phạm vi chỉnh sửa. Nhập lại số chứng từ đã có sẽ bị chặn. Toàn bộ file được kiểm tra trước khi lưu; bản sao JSON trước nhập được tải xuống máy. Chỉ thêm phiếu sau khi lưu thành công; nếu hết dung lượng, dữ liệu gốc được giữ nguyên. Không thay đổi km/giờ hiện tại hoặc tự tạo đề nghị thanh toán.</p></div>`);
  }
  function downloadRepairHistoryTemplate(){
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');
    const csv=window.RepairHistoryCSV;if(!csv)return alert('Cần tải lại trang để nạp chức năng CSV.');
    const rows=(db.equipment||[]).filter(canImportRepairHistory).map(item=>({assetId:item.id,equipmentName:item.plate||item.name||item.id}));
    download('mau-lich-su-sua-chua.csv',C.toCSV(csv.headers,[csv.description,...rows]));
  }
  let importingRepairCSV=false;
  async function importRepairHistoryCSV(fileInput){
    const file=fileInput.files?.[0];if(!file)return;
    if(importingRepairCSV)return;
    if(!isTechnician()){fileInput.value='';return alert('Cần quyền quản lý hoặc kỹ thuật.');}
    importingRepairCSV=true;
    try{
      if(file.size>5*1024*1024)throw Error('File CSV tối đa 5 MB.');
      if(!window.RepairHistoryCSV)throw Error('Cần tải lại trang để nạp chức năng CSV.');
      const content=await file.text();let prepared=window.RepairHistoryCSV.prepare(content,db.equipment||[],state.repairRequests,today(),canImportRepairHistory);
      const total=prepared.records.reduce((sum,row)=>sum+row.actualCost,0);
      if(!confirm(`Nhập ${prepared.records.length} phiếu sửa chữa đã hoàn thành, tổng chi phí ${money(total)}? Bỏ qua ${prepared.skipped} dòng chưa điền. Mọi bản ghi hiện có được giữ lại.`))return;
      prepared=window.RepairHistoryCSV.prepare(content,db.equipment||[],state.repairRequests,today(),canImportRepairHistory);
      const now=stamp(),reserved=[...state.repairRequests,...(state.legacyLogs||[]).filter(r=>r.category==='repair')],records=prepared.records.map(row=>{const id=codes?codes.nextOrder(reserved,'RO'):uid('RRH');reserved.push({id});return {...row,id,legacyReference:row.autoReference&&codes?id:row.legacyReference,importedAt:now,importedFile:file.name,createdAt:now,updatedAt:now,createdBy:actor(),syncStatus:'Chưa đồng bộ'}});
      if(!durable&&!window.MaintenanceImportCommit)throw Error('Cần tải lại trang để nạp cơ chế lưu an toàn.');
      const batchId=uid('IMPORT'),lineCount=records.reduce((sum,r)=>sum+r.parts.length,0),beforeCount=state.repairRequests.length;
      const candidate={...state,repairRequests:[...state.repairRequests,...records],audit:[{id:uid('AUD'),entity:'repairHistoryImport',entityId:batchId,action:'importCSVHistory',createdAt:now,createdBy:actor(),before:{repairCount:beforeCount},after:{file:file.name,count:records.length,lineCount,totalCost:records.reduce((sum,r)=>sum+r.actualCost,0),recordIds:records.map(r=>r.id)}},...state.audit]};
      download('sao-luu-truoc-nhap-sua-chua-'+now.replace(/[:.]/g,'-')+'.json',JSON.stringify(state),'application/json;charset=utf-8');
      if(durable)await persistMaintenance(candidate);else window.MaintenanceImportCommit.commit(localStorage,KEY,candidate);
      state=candidate;
      if(apiUrl()){clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}
      try{render();history('repair');alert(`Đã nhập ${records.length} phiếu sửa chữa (${lineCount} dòng phụ tùng/dịch vụ). Chọn kỳ báo cáo theo ngày hoàn thành để xem chi phí.`)}catch(error){console.warn('Đã lưu lô nhập nhưng chưa cập nhật giao diện:',error);alert('Dữ liệu đã lưu thành công. Tải lại trang để cập nhật giao diện; không nhập lại file.');}
    }catch(error){alert('Không nhập được CSV: '+error.message)}finally{importingRepairCSV=false;fileInput.value=''}
  }
  function openRepairHistoryEntry(assetId='') {
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để nhập lịch sử sửa chữa.');
    const items=(db.equipment||[]).filter(canImportRepairHistory);
    if(!items.length)return alert('Không có thiết bị trong phạm vi được phép chỉnh sửa.');
    showModal('Nhập lịch sử sửa chữa','Nhập lần sửa chữa đã hoàn thành. Không thay đổi chỉ số hiện tại hoặc tự tạo đề nghị thanh toán.',`<form onsubmit="MaintenanceApp.saveRepairHistory(event)" class="space-y-3"><div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="block text-xs font-semibold">Thiết bị<select id="rh-asset" required class="mt-1 w-full rounded border p-2">${options([['','Chọn thiết bị'],...items.map(item=>[item.id,named(item)])],assetId)}</select></label>${input('Số phiếu / chứng từ sửa chữa cũ (nếu có)','rh-reference')}${input('Ngày đề nghị sửa chữa','rh-start','','date','required')}${input('Ngày hoàn thành / nghiệm thu','rh-date','','date','required')}${input('Garage / đơn vị thực hiện','rh-provider','','text','required')}${input('Nguyên nhân hư hỏng (nếu biết)','rh-cause')}<label class="block text-xs font-semibold">Hệ thống sửa chữa<select id="rh-system" class="mt-1 w-full rounded border p-2">${options(['Động cơ','Hộp số','Phanh','Điện','Khung gầm','Lốp','Khác'].map(x=>[x,x]),'Khác')}</select></label>${input('Tổng chi phí gồm thuế (đ)','rh-total','0','text','readonly')}</div><label class="block text-xs font-semibold">Nội dung sửa chữa<textarea id="rh-description" required class="mt-1 w-full rounded border p-2"></textarea></label>${costTable('rh')}<label class="block text-xs font-semibold">Hóa đơn / ảnh chứng từ (tối đa 1 MB)<input id="rh-file" type="file" accept="image/*,application/pdf" class="mt-1 block w-full rounded border p-2"></label><div class="flex justify-end"><button class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">Lưu lịch sử sửa chữa</button></div></form>`);
    updateCost('rh');
  }
  let savingRepairHistory=false;
  async function saveRepairHistory(event){
    event.preventDefault();if(savingRepairHistory)return;
    const get=id=>document.getElementById(id)?.value||'',item=asset(get('rh-asset'));
    if(!item||!canImportRepairHistory(item))return alert('Thiết bị không hợp lệ hoặc ngoài phạm vi được phép chỉnh sửa.');
    const date=get('rh-start'),completed=get('rh-date'),valid=day=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
    if(!valid(date)||!valid(completed)||completed<date||completed>today())return alert('Ngày hoàn thành phải từ ngày bắt đầu đến hôm nay.');
    const provider=get('rh-provider').trim(),description=get('rh-description').trim(),reference=get('rh-reference').trim(),parts=readCostLines('rh');
    if(!provider||!description)return alert('Cần garage và nội dung sửa chữa.');
    if(!validCostLines(parts))return alert('Nhập đầy đủ phụ tùng/dịch vụ, đơn vị, đơn giá, số lượng, thuế và bảo hành hợp lệ.');
    if(reference&&active(state.repairRequests).some(x=>x.assetId===item.id&&String(x.legacyReference||'').toLocaleLowerCase('vi')===reference.toLocaleLowerCase('vi')))return alert('Số chứng từ lịch sử này đã có trên thiết bị.');
    savingRepairHistory=true;
    try{
      const attachment=await readAttachment(document.getElementById('rh-file')?.files?.[0]);
      if(!canImportRepairHistory(item))return alert('Quyền chỉnh sửa thiết bị đã thay đổi.');
      const now=stamp(),days=C.downtimeDays(date,completed),record={id:orderId('RO'),assetId:item.id,stationId:item.stationId,date,completedAt:completed+'T12:00:00.000Z',provider,description,cause:get('rh-cause').trim(),system:get('rh-system')||'Khác',parts,actualCost:parts.reduce((sum,x)=>sum+x.amount,0),downtimeDays:days,downtimeHours:days*24,warrantyUntil:parts.map(x=>warrantyExpiry(x,completed)).filter(Boolean).sort().at(-1)||'',status:'Hoàn thành',source:'Nhập lịch sử sửa chữa',legacyReference:reference,importedAt:now,createdAt:now,updatedAt:now,createdBy:actor(),syncStatus:'Chưa đồng bộ'};
      if(attachment)record.attachment=attachment;
      state.repairRequests.push(record);await save('repairRequest',record.id,'importHistory',null,record);closeModal();history('repair');selectHistoryAsset(item.id);
    }catch(error){alert('Không nhập được lịch sử: '+error.message)}finally{savingRepairHistory=false}
  }
  async function openCompleteRepair(id) {
    const row=state.repairRequests.find(value=>value.id===id&&!value.deletedAt);if(!row||repairStage(row)!=='Nghiệm thu')return;
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');
    const number=await reserveAcceptanceNumber(row);
    showModal('Biên bản nghiệm thu sửa chữa',named(asset(row.assetId)),`<form onsubmit="MaintenanceApp.completeRepair(event,${window.ERPUtils.jsArg(id)})" class="space-y-3"><input type="hidden" id="rc-request-id" value="${esc(id)}"><p class="text-xs">Ngày đề nghị sửa chữa ${esc(row.date)} · Garage: ${esc(row.provider)} · Mức độ: ${esc(row.severity||'Chưa khai báo')} · Nguyên nhân: ${esc(row.cause||'Chưa khai báo')}</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${input('Ngày nghiệm thu','rc-date',row.acceptance?.date||today(),'date','required onchange="MaintenanceApp.updateCost(\'rc\')"')}<label class="block text-xs font-semibold">Hệ thống sửa chữa<select id="rc-system" class="mt-1 w-full rounded border p-2">${options(['Động cơ','Hộp số','Phanh','Điện','Khung gầm','Lốp','Khác'].map(value=>[value,value]),row.system||'Khác')}</select></label>${input('Thời gian sửa chữa từ ngày đề nghị (ngày)','rc-downtime-days',C.downtimeDays(row.date,today())??'','number','readonly')}${input('Tổng chi phí (đ)','rc-total','0','text','readonly')}</div><label class="block text-xs font-semibold">Nội dung sửa chữa<textarea id="rc-description" class="mt-1 w-full rounded border p-2" required>${esc(row.description||'')}</textarea></label>${input('Số biên bản nghiệm thu','rc-acceptance-no',number,'text','readonly')}${input('Tên đại diện garage','rc-garage-rep',row.acceptance?.garageRepresentative||'')}${input('Chức vụ đại diện garage','rc-garage-title',row.acceptance?.garageRepresentativeTitle||'')}${acceptanceEmployeeField('Người nghiệm thu','rc-accepted-by',row.acceptance?.acceptedById,row.acceptance?.acceptedBy)}${input('Chức vụ người nghiệm thu','rc-accepted-title',row.acceptance?.acceptedByTitle||'')}${acceptanceEmployeeField('Người quản lý / sử dụng','rc-asset-rep',row.acceptance?.assetRepresentativeId,row.acceptance?.assetRepresentative)}${input('Chức vụ người quản lý / sử dụng','rc-asset-title',row.acceptance?.assetRepresentativeTitle||'')}${input('Kết luận nghiệm thu','rc-conclusion',row.acceptance?.conclusion||'')}${costTable('rc',row.parts||row.quote?.parts)}<label class="block text-xs font-semibold">Hóa đơn / ảnh (tối đa 1 MB)<input id="rc-file" type="file" accept="image/*,application/pdf" class="mt-1 block w-full rounded border p-2"></label><div class="flex flex-wrap justify-end gap-2"><button type="button" onclick="MaintenanceApp.exportRepairAcceptanceExcel(${window.ERPUtils.jsArg(id)},true)" class="rounded bg-blue-700 px-4 py-2 text-xs font-bold text-white">Xuất biên bản Excel</button><button class="rounded bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Lưu biên bản nghiệm thu</button></div></form>`);
    for(const [field,title] of [['rc-accepted-by','acceptedByTitle'],['rc-asset-rep','assetRepresentativeTitle']])if(!Object.hasOwn(row.acceptance||{},title))selectAcceptanceEmployee(field,document.getElementById(field).value);
    updateCost('rc');
  }
  async function completeRepair(event,id) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');const row=state.repairRequests.find(value=>value.id===id&&!value.deletedAt);if(!row||repairStage(row)!=='Nghiệm thu')return;
    let draft;try{draft=readAcceptanceDraft(row,true)}catch(error){return alert(error.message)}
    let attachment;try{attachment=await readAttachment(document.getElementById('rc-file').files[0])}catch(error){return alert(error.message)}
    const before={...row},date=draft.acceptance.date;Object.assign(row,{description:draft.description,system:draft.system,parts:draft.parts,downtimeDays:draft.downtimeDays,downtimeHours:draft.downtimeHours,actualCost:draft.actualCost,warrantyUntil:draft.parts.map(part=>warrantyExpiry(part,date)).filter(Boolean).sort().at(-1)||'',acceptance:{...draft.acceptance,recordedBy:actor(),recordedAt:stamp()},status:'Nghiệm thu',updatedAt:stamp()});if(attachment)row.attachment=attachment;await save('repairRequest',row.id,'acceptance',before,row);closeModal();openWork(row.assetId,'repair');
  }

  function openTireInventory() {
    const rows=active(state.tires);
    showModal('Danh mục lốp','Lốp trong kho có thể chọn khi lắp hoặc thay trên xe.',`<div class="mb-3 flex gap-2"><button onclick="MaintenanceApp.openTireSerialImport()" class="rounded border px-3 py-2 text-xs font-bold">Nhập thông tin lốp cho toàn bộ xe bằng CSV</button></div><form onsubmit="MaintenanceApp.saveTire(event)" class="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">${input('Mã lốp / serial','ti-serial','','text','required')}${input('Hãng','ti-brand','','text','required')}${input('Kích cỡ','ti-size','','text','required')}${input('Ngày mua','ti-date','','date')}${input('Km xe tại ngày mua','ti-purchase-km','','number','min="0"')}${input('Giá mua','ti-price','','number','min="0"')}${input('Tuổi thọ chuẩn km','ti-maxkm',state.settings.tireKm,'number','min="0"')}${input('Độ sâu gai (mm)','ti-tread','','number','min="0" step="0.1"')}<div class="flex items-end"><button class="rounded bg-purple-600 px-3 py-2 text-xs font-bold text-white">Thêm lốp</button></div></form><div class="max-h-80 overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Serial</th><th class="p-2">Hãng / cỡ</th><th class="p-2">Trạng thái</th><th class="p-2">Xe / vị trí</th><th class="p-2">Km đã chạy</th></tr></thead><tbody>${rows.map(tire=>`<tr class="border-b"><td class="p-2 font-bold">${esc(tire.serial)}</td><td class="p-2">${esc(tire.brand)} · ${esc(tire.size)}</td><td class="p-2">${esc(tire.status)}</td><td class="p-2">${esc(tire.assetId||'')} · ${esc(tire.position||'')}</td><td class="p-2">${num(C.tireDistance(active(state.tireEvents).filter(event=>event.tireId===tire.id),tire.assetId?currentReading(tire.assetId).km:null))} km</td></tr>`).join('')||'<tr><td colspan="5" class="p-4">Chưa có lốp.</td></tr>'}</tbody></table></div>`);
  }
  async function saveTire(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');const get=id=>document.getElementById(id).value;
    const serial=get('ti-serial').trim();if(active(state.tires).some(row=>row.serial===serial))return alert('Mã lốp đã tồn tại.');
    const record={id:uid('TIRE'),serial,brand:get('ti-brand').trim(),size:get('ti-size').trim(),purchaseDate:get('ti-date'),purchaseKm:C.number(get('ti-purchase-km')),purchasePrice:C.number(get('ti-price')),maxKm:C.number(get('ti-maxkm')),treadMm:C.number(get('ti-tread')),status:'Trong kho',assetId:'',position:'',createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    state.tires.push(record);await save('tire',record.id,'create',null,record);openTireInventory();
  }
  const positions=['1T','1P','2TN','2TT','2PN','2PT','3TN','3TT','3PN','3PT','4TN','4TT','4PN','4PT'];
  function tirePositionLabel(axle,dual,index){return dual?`${axle}${index===0?'TN':index===1?'TT':index===2?'PN':'PT'}`:`${axle}${index===0?'T':'P'}`}
  function tireDiagram(item,selected='',mode='select'){
    const axles=Number(item.axleCount);if(!(axles>0))return '<div class="rounded-lg border border-dashed p-4 text-center text-sm text-slate-500">Thiết bị chưa khai báo số trục nên không có vị trí lốp.</div>';
    const type=/rơ mooc/i.test(item.type)?'trailer':/đầu kéo/i.test(item.type)?'tractor':'mixer';
    const config=type==='trailer'?({2:[true,true],3:[true,true,true]}[axles]||[true,true,true]):type==='tractor'?({2:[false,true],3:[false,true,true]}[axles]||[false,true,true]):({3:[false,true,true],4:[false,false,true,true]}[axles]||[false,true,true]);
    const xStart=type==='trailer'?115:130,xEnd=610,step=config.length>1?(xEnd-xStart)/(config.length-1):0,tires=[];
    config.forEach((dual,index)=>{
      const axle=index+1,x=xStart+index*step;
      const keys=dual?[0,1,2,3].map(i=>tirePositionLabel(axle,true,i)):[0,1].map(i=>tirePositionLabel(axle,false,i));
      const coords=dual?[[x-12,48],[x+12,72],[x-12,150],[x+12,174]]:[[x,60],[x,174]];
      keys.forEach((key,i)=>{
        const [tx,ty]=coords[i],installed=active(state.tires).find(tire=>tire.assetId===item.id&&tire.position===key&&tire.status==='Đang lắp');
        tires.push(`<g data-tire-position="${window.ERPUtils.escapeHtml(key)}" data-installed="${installed?'1':'0'}" onclick="MaintenanceApp.${mode==='drawer'?`openTireEvent('${esc(item.id)}','${key}')`:`selectTirePosition('${key}')`}" style="cursor:pointer" role="button" tabindex="0" aria-label="Trục ${window.ERPUtils.escapeHtml(axle)}, lốp ${window.ERPUtils.escapeHtml(key)}${installed?`, ${esc(installed.serial)}`:''}"><rect x="${tx-18}" y="${window.ERPUtils.escapeHtml(ty)}" width="36" height="20" rx="3" fill="${key===selected?'#ef4444':installed?'#34d399':'#fff'}" stroke="#172033" stroke-width="2"/><text x="${window.ERPUtils.escapeHtml(tx)}" y="${ty+14}" text-anchor="middle" font-size="9" font-weight="bold" fill="#172033">${window.ERPUtils.escapeHtml(key)}</text><title>${window.ERPUtils.escapeHtml(key)}${installed?` · Serial ${esc(installed.serial)}`:''}</title></g>`);
      });
    });
    const cab=type==='tractor'?'<path d="M28 92 L38 64 H92 L108 92 V154 L92 177 H38 L28 150 Z" fill="#dbeafe" stroke="#334155" stroke-width="3"/><path d="M45 91 L52 74 H81 V96 H45 Z" fill="#fff" stroke="#334155" stroke-width="2"/>':type==='mixer'?'<rect x="25" y="93" width="78" height="57" rx="12" fill="#dbeafe" stroke="#334155" stroke-width="3"/><ellipse cx="65" cy="121" rx="27" ry="18" fill="#fff" stroke="#334155" stroke-width="2"/>':'';
    const drawbar=type==='trailer'?'<path d="M28 121 H105" stroke="#334155" stroke-width="5"/><rect x="20" y="113" width="15" height="16" rx="2" fill="#fff" stroke="#334155" stroke-width="2"/>':'';
    const label=type==='trailer'?'Rơ mooc':type==='tractor'?'Đầu kéo':'Xe bồn trộn';
    return `<svg viewBox="0 0 660 230" class="w-full rounded-xl border bg-white" xmlns="http://www.w3.org/2000/svg" aria-label="Sơ đồ ${window.ERPUtils.escapeHtml(label)} ${window.ERPUtils.escapeHtml(config.length)} trục"><rect x="12" y="20" width="636" height="190" rx="18" fill="#f8fafc" stroke="#94a3b8"/><path d="M35 121 H628" stroke="#334155" stroke-width="5"/>${window.ERPUtils.escapeHtml(cab)}${window.ERPUtils.escapeHtml(drawbar)}${config.map((_,i)=>{const x=xStart+i*step;return `<path d="M${window.ERPUtils.escapeHtml(x)} 88 V181" stroke="#334155" stroke-width="3"/><text x="${window.ERPUtils.escapeHtml(x)}" y="202" text-anchor="middle" font-size="12" font-weight="bold" fill="#334155">Trục ${i+1}</text>`}).join('')}${tires.join('')}</svg>`;
  }
  function selectTirePosition(position){
    const field=document.getElementById('te-position');if(field)field.value=position;
    const action=document.getElementById('te-action')?.value,assetId=document.getElementById('te-asset')?.value,installed=active(state.tires).find(tire=>tire.assetId===assetId&&tire.position===position&&tire.status==='Đang lắp'),old=document.getElementById('te-old'),serial=document.getElementById('te-serial');if(action==='rotate'){const source=active(state.tires).find(tire=>tire.id===old?.value);if(source?.position===position){field.value='';document.getElementById('te-info').textContent=`Không thể chọn lại lốp nguồn ${source.serial}. Hãy chọn một lốp khác trên sơ đồ.`;return}if(installed){field.value=position;document.getElementById('te-info').textContent=`Lốp nguồn: ${esc(source?.serial||'chưa chọn')} · Lốp muốn đảo: ${esc(installed.serial)} (${position}).`}else{field.value='';document.getElementById('te-info').textContent='Vị trí đích chưa có lốp. Hãy chọn một lốp khác đang có trên xe.'}document.querySelectorAll('[data-tire-position]').forEach(node=>{const rect=node.querySelector('rect');if(rect)rect.setAttribute('fill',node.getAttribute('data-tire-position')===field.value?'#ef4444':'#fff')});return}if(old)old.value=installed?.id||'';if(installed)showTireInfo(installed.id);else{const info=document.getElementById('te-info');if(info)info.textContent='Vị trí này chưa có lốp.'}if(serial)serial.value='';
    document.querySelectorAll('[data-tire-position]').forEach(node=>{const rect=node.querySelector('rect');if(rect)rect.setAttribute('fill',node.getAttribute('data-tire-position')===position?'#ef4444':node.getAttribute('data-installed')==='1'?'#34d399':'#fff')});
  }
  function openTireSerialImport(){
    showModal('Nhập thông tin lốp cho toàn bộ xe','Tải mẫu đã có sẵn xe và vị trí lốp; điền serial cùng thông tin lốp rồi nhập CSV.',`<div class="mb-3 flex gap-2"><button onclick="MaintenanceApp.downloadTireSerialTemplate()" class="rounded border px-3 py-2 text-xs font-bold">Tải CSV mẫu toàn bộ xe</button><label class="cursor-pointer rounded bg-purple-600 px-3 py-2 text-xs font-bold text-white">Chọn CSV<input type="file" accept=".csv,text/csv" onchange="MaintenanceApp.importTireSerials(this)" class="hidden"></label></div><p class="text-xs text-slate-500">Cột: assetId, position, serial, brand, size, purchaseDate, purchaseKm, purchasePrice, maxKm, treadMm. Chỉ dòng có serial mới được nhập; dòng mẫu để trống được bỏ qua. Xe và vị trí phải khớp danh mục.</p>`);
  }
  function downloadTireSerialTemplate(){
    const rows=[];
    for(const item of db.equipment||[]){if(!/xe bồn trộn|đầu kéo|rơ mooc/i.test(item.type)||!(Number(item.axleCount)>0))continue;const n=Number(item.axleCount),t=/rơ mooc/i.test(item.type)?'trailer':/đầu kéo/i.test(item.type)?'tractor':'mixer';const axles=t==='trailer'?Array.from({length:n},(_,i)=>[true,i+1]):t==='tractor'?[[false,1],...Array.from({length:n-1},(_,i)=>[true,i+2])]:n===4?[[false,1],[false,2],[true,3],[true,4]]:[[false,1],[true,2],[true,3]];for(const [dual,axle] of axles)for(let i=0;i<(dual?4:2);i++)rows.push({assetId:item.id,position:tirePositionLabel(axle,dual,i),serial:''})}
    const headers=['assetId','position','serial','brand','size','purchaseDate','purchaseKm','purchasePrice','maxKm','treadMm'];
    const note={assetId:'Mã thiết bị trong danh mục',position:'Mã vị trí theo sơ đồ: T trái, P phải; TN trái ngoài, TT trái trong, PN phải ngoài, PT phải trong',serial:'Serial lốp; để trống nếu chưa lắp',brand:'Hãng',size:'Kích cỡ',purchaseDate:'Ngày mua YYYY-MM-DD',purchaseKm:'Km xe tại ngày mua',purchasePrice:'Giá mua VND',maxKm:'Tuổi thọ chuẩn km',treadMm:'Độ sâu gai mm'};
    download('mau-thong-tin-lop-toan-bo-xe.csv',C.toCSV(headers,[note,...rows]));
  }
  async function importTireSerials(fileInput){
    if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật để nhập serial lốp.');const file=fileInput.files?.[0];if(!file)return;let added=0,updated=0,skipped=0;
    try{
      const rows=C.parseCSV(await file.text()).filter(row=>row.assetId&&!row.assetId.startsWith('Mã thiết bị'));
      const seen=new Set(),serials=new Set(active(state.tires).map(row=>String(row.serial||'').trim().toLocaleLowerCase('vi')).filter(Boolean));
      for(const row of rows){const item=asset(row.assetId),position=String(row.position||'').trim().toUpperCase(),serial=String(row.serial||'').trim();if(!item||!(Number(item.axleCount)>0)||!positions.includes(position)||!serial){skipped++;continue}const key=`${item.id}:${position}`,serialKey=serial.toLocaleLowerCase('vi');if(seen.has(key)){skipped++;continue}seen.add(key);const current=active(state.tires).find(tire=>tire.assetId===item.id&&tire.position===position&&tire.status==='Đang lắp'),duplicate=active(state.tires).find(tire=>tire.serial.toLocaleLowerCase('vi')===serialKey&&tire.id!==current?.id);if(duplicate||serials.has(serialKey)&&current?.serial.toLocaleLowerCase('vi')!==serialKey){skipped++;continue}serials.add(serialKey);const details={brand:String(row.brand||'').trim(),size:String(row.size||'').trim(),purchaseDate:String(row.purchaseDate||'').trim(),purchaseKm:C.number(row.purchaseKm),purchasePrice:C.number(row.purchasePrice),maxKm:C.number(row.maxKm)??state.settings.tireKm,treadMm:C.number(row.treadMm)};if(current){const before={...current};Object.assign(current,details,{serial,updatedAt:stamp()});audit('tire',current.id,'importTireInfo',before,current);updated++}else{const record={id:uid('TIRE'),serial,...details,status:'Đang lắp',assetId:item.id,stationId:item.stationId,position,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};state.tires.push(record);state.tireEvents.push({id:uid('TE'),tireId:record.id,assetId:item.id,stationId:item.stationId,position,date:today(),km:currentReading(item.id).km,action:'import',cost:0,serial,reason:'Nhập thông tin lốp từ CSV',createdAt:stamp(),updatedAt:stamp(),createdBy:actor()});audit('tire',record.id,'importTireInfo',null,record);added++}}
      await save();alert(`Đã nhập serial lốp: ${added} mới, ${updated} cập nhật, ${skipped} dòng bỏ qua.`);openTireSerialImport();
    }catch(error){alert(`Không đọc được CSV serial lốp: ${error.message}`)}finally{fileInput.value=''}
  }
  function openTireEvent(assetId,selectedPosition='') {
    const item=asset(assetId);if(!item)return;
    if(!(Number(item.axleCount)>0))return alert('Thiết bị chưa khai báo số trục nên không có lốp.');
    const reading=currentReading(assetId),installed=active(state.tires).filter(tire=>tire.assetId===assetId&&tire.status==='Đang lắp');
    const tireOptions=installed.map(tire=>[tire.id,`${tire.serial} · ${tire.position||'chưa rõ vị trí'}`]);
    const supplierOptions=(db.suppliers||[]).map(row=>[row.code,row.name]);
    showModal('Thao tác lốp',named(item),`<form onsubmit="MaintenanceApp.saveTireEvent(event)" class="space-y-3"><input type="hidden" id="te-asset" value="${esc(assetId)}"><div class="grid grid-cols-2 gap-3"><label class="text-xs font-semibold">Thao tác<select id="te-action" onchange="MaintenanceApp.tireActionChanged()" class="mt-1 w-full rounded border p-2">${options([['replace','Thay lốp'],['rotate','Đảo lốp'],['retread','Đắp lốp']])}</select></label><input type="hidden" id="te-position" value="${esc(selectedPosition)}"><div id="te-current-picker" class="col-span-2 hidden"><p id="te-rotate-hint" class="mb-2 rounded bg-blue-50 p-2 text-xs text-blue-800">Chọn lốp cần đảo.</p><label class="block text-xs font-semibold">Chọn lốp đang có trên xe<select id="te-old" onchange="MaintenanceApp.selectRotateSource(this.value)" class="mt-1 w-full rounded border p-2">${options([['','Chọn lốp'],...tireOptions])}</select></label></div><div id="te-diagram" class="col-span-2">${tireDiagram(item,selectedPosition)}<p id="te-diagram-hint" class="mt-1 text-xs text-slate-500">Chọn lốp trên sơ đồ. Đảo lốp: chọn lốp nguồn trước, sau đó chọn vị trí đích.</p></div><div id="te-info" class="col-span-2 rounded bg-slate-50 p-3 text-xs text-slate-700">Chọn lốp để xem serial, hãng, kích cỡ, ngày mua và km tại ngày mua.</div><div id="te-new-tire" class="col-span-2 grid grid-cols-2 gap-3">${input('Serial lốp mới','te-serial','','text','required')}${input('Hãng lốp mới','te-brand','','text','required')}${input('Kích cỡ lốp mới','te-size','','text','required')}${input('Ngày mua','te-purchase-date',today(),'date','required')}${input('Km xe tại ngày mua','te-purchase-km',reading.km??'','number','min="0" required')}</div>${input('Ngày thao tác','te-date',today(),'date','required')}${input('Chi phí phát sinh (VNĐ, đã gồm VAT)','te-cost','','number','min="0"')}<label class="col-span-2 block text-xs font-semibold">Lý do / tình trạng<textarea id="te-reason" class="mt-1 w-full rounded border p-2"></textarea></label><label class="col-span-2 block text-xs font-semibold">Nhà cung cấp<select id="te-supplier" required class="mt-1 w-full rounded border p-2">${options([['','Chọn nhà cung cấp'],...supplierOptions])}</select></label></div><div class="flex justify-end"><button class="rounded bg-purple-600 px-4 py-2 text-xs font-bold text-white">Lưu thao tác lốp</button></div></form>`);
    tireActionChanged();if(selectedPosition)selectTirePosition(selectedPosition);
  }
  function showTireInfo(id){const tire=active(state.tires).find(row=>row.id===id),box=document.getElementById('te-info');if(box)box.innerHTML=tire?`Serial <b>${esc(tire.serial)}</b> · Hãng <b>${esc(tire.brand||'—')}</b> · Kích cỡ <b>${esc(tire.size||'—')}</b> · Ngày mua <b>${esc(tire.purchaseDate||'—')}</b> · Km ngày mua <b>${tire.purchaseKm==null?'—':num(tire.purchaseKm)+' km'}</b>`:'Chọn lốp để xem serial, hãng, kích cỡ, ngày mua và km tại ngày mua.'}
  function selectRotateSource(id){showTireInfo(id);document.getElementById('te-position').value='';document.querySelectorAll('[data-tire-position]').forEach(node=>{const rect=node.querySelector('rect'),tire=active(state.tires).find(row=>row.assetId===document.getElementById('te-asset').value&&row.position===node.getAttribute('data-tire-position')&&row.status==='Đang lắp');if(rect)rect.setAttribute('fill',tire?.id===id?'#ef4444':'#fff')})}
  function tireActionChanged(){const action=document.getElementById('te-action')?.value,picker=document.getElementById('te-current-picker'),newFields=document.getElementById('te-new-tire'),serial=document.getElementById('te-serial'),rotateHint=document.getElementById('te-rotate-hint'),diagramHint=document.getElementById('te-diagram-hint'),isReplace=action==='replace';if(picker)picker.classList.toggle('hidden',isReplace);if(newFields)newFields.classList.toggle('hidden',!isReplace);for(const id of ['te-serial','te-brand','te-size','te-purchase-date','te-purchase-km']){const field=document.getElementById(id);if(field)field.required=isReplace}if(action==='rotate')document.querySelectorAll('[data-tire-position]').forEach(node=>{const rect=node.querySelector('rect');if(rect)rect.setAttribute('fill','#fff')});if(rotateHint)rotateHint.textContent=action==='rotate'?'Chọn lốp nguồn trong danh sách, sau đó chọn lốp đích trên sơ đồ.':'Chọn lốp cần đắp.';if(diagramHint)diagramHint.textContent=action==='rotate'?'Chọn lốp đích khác lốp nguồn trên sơ đồ.':'Chọn lốp trên sơ đồ để xem thông tin và đắp lốp.'}
  async function saveTireEvent(event) {
    event.preventDefault();if(!isTechnician())return alert('Cần quyền quản lý hoặc kỹ thuật.');const get=id=>document.getElementById(id).value,assetId=get('te-asset'),item=asset(assetId),action=get('te-action'),old=state.tires.find(tire=>tire.id===get('te-old'));let position=get('te-position');
    if(!item)return;if(!(Number(item.axleCount)>0))return alert('Thiết bị chưa khai báo số trục nên không có lốp.');
    if(action==='retread'&&old){position=old.position||'';document.getElementById('te-position').value=position}
    if(action!=='retread'&&(!position||!positions.includes(position)))return alert('Bấm chọn vị trí lốp trên sơ đồ.');
    const installed=active(state.tires).find(tire=>tire.assetId===assetId&&tire.position===position&&tire.status==='Đang lắp');
    if(action==='replace'&&installed&&!old)return alert('Vị trí đã có lốp; chọn vị trí khác hoặc thao tác đảo lốp.');
    if(action!=='replace'&&!old)return alert('Chọn lốp đang có trên xe.');
    const target=action==='rotate'?active(state.tires).find(tire=>tire.assetId===assetId&&tire.position===position&&tire.status==='Đang lắp'):null;
    if(action==='rotate'&&old.position===position)return alert('Không được chọn lại lốp ban đầu.');
    if(action==='rotate'&&!target)return alert('Chọn một lốp khác đang có trên sơ đồ làm lốp đích.');
    if(!get('te-supplier'))return alert('Chọn nhà cung cấp.');
    if(action==='replace'&&(!get('te-serial').trim()||!get('te-brand').trim()||!get('te-size').trim()||!get('te-purchase-date')||C.number(get('te-purchase-km'))==null))return alert('Nhập serial, hãng, kích cỡ, ngày mua và km tại ngày mua.');
    const serial=action==='replace'?get('te-serial').trim():old?.serial;
    if(action==='replace'&&active(state.tires).some(tire=>tire.serial.toLocaleLowerCase('vi')===serial.toLocaleLowerCase('vi')))return alert('Serial lốp đã tồn tại.');
    const common={assetId,stationId:item.stationId,position,date:get('te-date'),cost:C.number(get('te-cost'))||0,supplierId:get('te-supplier'),reason:get('te-reason').trim(),createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    if(action==='replace'){
      if(installed){const before={...installed};installed.status='Đã tháo';installed.assetId='';installed.position='';installed.updatedAt=stamp();state.tireEvents.push({id:uid('TE'),tireId:installed.id,action:'replace',replacementRole:'removed',...common,cost:0,serial:installed.serial,reason:`Đã thay bằng ${serial}. ${common.reason}`});audit('tire',installed.id,'replace',before,installed)}
      const record={id:uid('TIRE'),serial,brand:get('te-brand').trim(),size:get('te-size').trim(),purchaseDate:get('te-purchase-date'),purchaseKm:C.number(get('te-purchase-km')),purchasePrice:null,maxKm:state.settings.tireKm,treadMm:null,supplierId:common.supplierId,status:'Đang lắp',assetId,stationId:item.stationId,position,createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};state.tires.push(record);state.tireEvents.push({id:uid('TE'),tireId:record.id,action:'replace',replacementRole:'installed',...common,serial});audit('tire',record.id,'replace',null,record);
    }else if(action==='rotate'){
      const from=old.position,targetBefore={...target},oldBefore={...old};old.position=target.position;target.position=from;old.updatedAt=stamp();target.updatedAt=stamp();state.tireEvents.push({id:uid('TE'),tireId:old.id,action:'rotate',...common,position:old.position,fromPosition:from,toPosition:old.position,serial:old.serial});state.tireEvents.push({id:uid('TE'),tireId:target.id,action:'rotate',...common,cost:0,position:target.position,fromPosition:targetBefore.position,toPosition:target.position,serial:target.serial});audit('tire',old.id,'rotate',oldBefore,old);audit('tire',target.id,'rotate',targetBefore,target);
    }else if(action==='retread'){
      state.tireEvents.push({id:uid('TE'),tireId:old.id,action:'retread',...common,serial:old.serial});audit('tire',old.id,'retread',{...old},old);
    }
    await save('tireEvent',uid('TE-AUD'),'create',null,{assetId,action,position,cost:common.cost,supplierId:common.supplierId});closeModal();openDrawer(assetId);
  }
  function openDrawer(assetId){if(!asset(assetId))return;drawerAsset=assetId;drawerTab='overview';drawerTabHistory=[];document.getElementById('maint-v2-drawer').classList.remove('hidden');renderDrawer()}
  function openTireHistory(tireId){const tire=active(state.tires).find(row=>row.id===tireId);if(!tire)return;const events=active(state.tireEvents).filter(row=>row.tireId===tire.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));showModal(`Lịch sử lốp · ${tire.serial}`,`${named(asset(tire.assetId))} · Vị trí ${tire.position||'—'} · Ngày mua ${tire.purchaseDate||'—'} · Km ngày mua ${tire.purchaseKm==null?'—':num(tire.purchaseKm)+' km'}`,`<div class="overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Ngày</th><th class="p-2">Thao tác</th><th class="p-2">Vị trí</th><th class="p-2">Nhà cung cấp</th><th class="p-2">Chi phí</th><th class="p-2">Lý do / tình trạng</th></tr></thead><tbody>${events.map(row=>`<tr class="border-b"><td class="p-2">${esc(row.date||'')}</td><td class="p-2">${esc(({replace:'Thay lốp',rotate:'Đảo lốp',retread:'Đắp lốp'})[row.action]||row.action||'')}</td><td class="p-2">${esc(row.fromPosition?`${row.fromPosition} → ${row.toPosition}`:row.position||'')}</td><td class="p-2">${esc((db.suppliers||[]).find(v=>v.code===row.supplierId)?.name||row.supplierId||'—')}</td><td class="p-2">${money(row.cost)}</td><td class="p-2">${esc(row.reason||'')}</td></tr>`).join('')||'<tr><td colspan="6" class="p-4">Chưa có lịch sử.</td></tr>'}</tbody></table></div>`)}
  function openWork(assetId,kind){openDrawer(assetId);setDrawerTab(kind==='repair'?'repair':'maintenance')}
  function paymentAction(row,kind){const id=esc(row.id),existing=active(state.paymentRequests).find(request=>request.sourceType===kind&&request.sourceId===row.id);return existing?`<span class="mt-2 block text-xs text-emerald-700">Đề nghị ${esc(existing.id)} · ${esc(existing.status)}</span>`:`<button onclick="MaintenanceApp.handoffToProcurement(${window.ERPUtils.jsArg(kind)},${window.ERPUtils.jsArg(id)})" class="mt-2 rounded bg-orange-600 px-2 py-1 font-bold text-white">Tạo đề nghị thanh toán</button>`}
  function workOrderActions(row){const id=esc(row.id);if(['Chờ duyệt','Kế hoạch'].includes(row.status))return `<button onclick="MaintenanceApp.approveOrder(${window.ERPUtils.jsArg(id)},true)" class="mt-2 rounded bg-blue-600 px-2 py-1 font-bold text-white">Duyệt</button> <button onclick="MaintenanceApp.approveOrder(${window.ERPUtils.jsArg(id)},false)" class="text-red-600 underline">Từ chối</button>`;if(['Đã duyệt','Tại Garage','Đang thực hiện'].includes(row.status))return `<button onclick="MaintenanceApp.openCompleteOrder(${window.ERPUtils.jsArg(id)})" class="mt-2 rounded bg-emerald-600 px-2 py-1 font-bold text-white">Hoàn thành</button>`;if(row.status==='Hoàn thành')return paymentAction(row,'maintenance');return ''}
  function repairActions(row){const id=row.id,stage=repairStage(row),button=(action,label)=>`<button onclick="MaintenanceApp.${window.ERPUtils.escapeHtml(action)}(${window.ERPUtils.jsArg(id)})" class="mt-2 mr-2 rounded bg-blue-600 px-2 py-1 font-bold text-white">${window.ERPUtils.escapeHtml(label)}</button>`;
    if(stage==='Đề nghị sửa')return button('editRepairRequest','Chỉnh và gửi lại đề nghị');
    if(stage==='Phê duyệt')return button('approveRepair','Phê duyệt')+`<button onclick="MaintenanceApp.approveRepair(${window.ERPUtils.jsArg(id)},false)" class="text-red-700 underline">Từ chối</button>`;
    if(stage==='Garage BG')return button('openRepairQuote','Nhập báo giá garage');
    if(stage==='Duyệt BG')return button('approveRepairQuote','Duyệt báo giá')+button('changeRepairGarage','Từ chối / đổi garage');
    if(stage==='Garage SC')return button('startRepairAcceptance','Chuyển nghiệm thu');
    if(stage==='Nghiệm thu')return button('openCompleteRepair',row.acceptance?'Sửa biên bản nghiệm thu':'Lập biên bản nghiệm thu')+(row.acceptance?button('finishRepair','Hoàn thành / tạo đề nghị thanh toán'):'');
    if(stage==='Hoàn thành')return (row.acceptance?button('viewRepairAcceptance','Xem biên bản nghiệm thu'):'')+paymentAction(row,'repair');return '';
  }
  function warrantyExpiry(part,acceptDate){
    if(!acceptDate)return '';
    if(Number(part.warrantyDays)>0)return C.addDays(acceptDate,Number(part.warrantyDays))||'';
    if(part.warrantyDays==null&&Number(part.warrantyMonths)>0)return C.addMonths(acceptDate,Number(part.warrantyMonths))||'';
    return '';
  }
  function warrantyLabel(part,acceptDate){
    const expiry=warrantyExpiry(part,acceptDate);if(!expiry)return '—';
    const remaining=Math.max(0,Math.ceil((Date.parse(`${expiry}T00:00:00Z`)-Date.parse(`${today()}T00:00:00Z`))/86400000));
    return remaining?`Còn ${num(remaining)} ngày · đến ${esc(expiry)}`:`Hết hạn · ${esc(expiry)}`;
  }
  function costDetails(parts,acceptDate){const lines=(parts||[]).filter(part=>part.name).map(part=>`<tr class="border-b"><td class="p-1">${esc(part.name)}</td><td class="p-1">${esc(part.unit||'—')}</td><td class="p-1 text-right">${money(part.price)}</td><td class="p-1 text-right">${num(part.qty||0)}</td><td class="p-1 text-right">${num(part.taxRate||0)}%</td><td class="p-1 text-right">${money(part.taxAmount??C.suggestedTax(part)??0)}</td><td class="p-1 text-right">${money(part.amount??C.repairLineTotal(part)??0)}</td><td class="p-1 text-right">${warrantyLabel(part,acceptDate)}</td></tr>`).join('');return lines?`<div class="mt-2 overflow-x-auto"><table class="min-w-[700px] w-full text-xs"><thead><tr><th class="p-1 text-left">Phụ tùng / dịch vụ</th><th class="p-1">ĐVT</th><th class="p-1">Đơn giá</th><th class="p-1">SL</th><th class="p-1">Thuế %</th><th class="p-1">Tiền thuế</th><th class="p-1">Thành tiền</th><th class="p-1">Bảo hành còn lại</th></tr></thead><tbody>${lines}</tbody></table></div>`:''}
  function repairDetails(row){const days=row.downtimeDays??(row.downtimeHours!=null?Number(row.downtimeHours)/24:null);return `<p>Mức độ: ${esc(row.severity||'Chưa khai báo')} · Nguyên nhân: ${esc(row.cause||'Chưa khai báo')}</p>${days==null?'':`<p>Thời gian sửa chữa từ ngày đề nghị: ${num(days)} ngày${row.warrantyUntil?` · Bảo hành đến ${esc(row.warrantyUntil)}`:''}</p>`}${costDetails(row.parts,row.completedAt?.slice(0,10))}`}
  function closeDrawer(){document.getElementById('maint-v2-drawer').classList.add('hidden');drawerAsset='';drawerTabHistory=[]}
  function setDrawerTab(tab){if(tab!==drawerTab)drawerTabHistory.push(drawerTab);drawerTab=tab;renderDrawer()}
  function backDrawer(){drawerTab=drawerTabHistory.pop()||'overview';renderDrawer()}
  function renderDrawer() {
    const item=asset(drawerAsset);if(!item)return;
    document.getElementById('maint-drawer-title').textContent=named(item);
    document.getElementById('maint-drawer-subtitle').textContent=`${stationName(item.stationId)} · ${item.type}`;
    document.getElementById('maint-drawer-tabs').innerHTML=[['overview','Tổng quan'],['maintenance','Bảo dưỡng'],['repair','Sửa chữa'],['tire','Lốp'],['cost','Chi phí'],['docs','Tài liệu']].map(([key,label])=>`<button onclick="MaintenanceApp.setDrawerTab(${window.ERPUtils.jsArg(key)})" class="rounded px-2 py-1 text-xs ${drawerTab===key?'bg-red-600 font-bold text-white':'bg-slate-100'}">${window.ERPUtils.escapeHtml(label)}</button>`).join('');
    const box=document.getElementById('maint-drawer-content'),view=viewModel(item),wo=active(state.workOrders).filter(row=>row.assetId===item.id).sort((a,b)=>Number(['Hoàn thành','Từ chối','Đã hủy'].includes(a.status))-Number(['Hoàn thành','Từ chối','Đã hủy'].includes(b.status))||String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||''))),rr=active(state.repairRequests).filter(row=>row.assetId===item.id).sort((a,b)=>Number(['Hoàn thành','Đã hủy'].includes(a.status))-Number(['Hoàn thành','Đã hủy'].includes(b.status))||String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||''))||String(b.id).localeCompare(String(a.id))),ti=active(state.tires).filter(row=>row.assetId===item.id),te=active(state.tireEvents).filter(row=>row.assetId===item.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))),alerts=active(state.alerts).filter(row=>row.assetId===item.id&&row.status!=='Đã xử lý');
    if(drawerTab==='overview')box.innerHTML=`<div class="grid grid-cols-2 gap-3 text-xs"><div class="rounded border p-3"><b>Chỉ số hiện tại</b><p>${view.reading.km==null?'—':`${num(view.reading.km)} km`} · ${view.reading.hours==null?'—':`${num(view.reading.hours)} giờ`}</p><button onclick="MaintenanceApp.openMeters(${window.ERPUtils.jsArg(item.id)})" class="mt-1 text-blue-700 underline">Cập nhật chỉ số</button></div><div class="rounded border p-3"><b>Mốc tiếp theo</b><p>${view.due.nextKm!=null?`${num(view.due.nextKm)} km · `:''}${view.due.nextHours!=null?`${num(view.due.nextHours)} giờ · `:''}${esc(view.due.nextDate||'')}</p><p class="font-bold">${{overdue:'Quá hạn',soon:'Sắp đến hạn',normal:'Bình thường',unknown:'Chưa có dữ liệu'}[view.due.level]}</p></div></div><div class="mt-4"><h4 class="font-bold">Cảnh báo đang mở</h4>${alerts.map(row=>`<p class="border-b py-2 text-xs">${esc(row.severity)} · ${esc(row.message)} · ${esc(row.status)}</p>`).join('')||'<p class="text-xs text-slate-500">Không có cảnh báo.</p>'}</div>`;
    if(drawerTab==='maintenance')box.innerHTML=`<button onclick="MaintenanceApp.openForm(${window.ERPUtils.jsArg(item.id)},'maintenance')" class="mb-3 rounded bg-blue-600 px-3 py-2 text-xs font-bold text-white">+ Yêu cầu bảo dưỡng</button>${wo.map(row=>`<div class="mb-2 rounded border p-3 text-xs"><div class="flex justify-between"><b>${esc(row.id)} · ${esc(row.name)}</b><span>${esc(statusLabel(row.status))}</span></div><p>Bắt đầu: ${esc(row.date)} · BOM v${window.ERPUtils.escapeHtml(row.bomVersion||'—')} · Dự kiến ${window.ERPUtils.escapeHtml(row.estimatedCost==null?'Chưa cập nhật':money(row.estimatedCost))} · Thực tế ${window.ERPUtils.escapeHtml(row.actualCost==null?'—':money(row.actualCost))}</p><p>Garage: ${esc(row.provider||'Chưa nhập')}</p>${costDetails(row.status==='Hoàn thành'?row.materials:[],row.completedAt?.slice(0,10))}${workOrderActions(row)}</div>`).join('')||'<p class="text-xs text-slate-500">Chưa có phiếu bảo dưỡng.</p>'}`;
    if(drawerTab==='repair')box.innerHTML=`<button onclick="MaintenanceApp.openForm(${window.ERPUtils.jsArg(item.id)},'repair')" class="mb-3 rounded bg-red-600 px-3 py-2 text-xs font-bold text-white">+ Yêu cầu sửa chữa</button>${rr.map(row=>`<div class="mb-2 rounded border p-3 text-xs"><div class="flex justify-between"><b>${esc(row.id)} · ${esc(row.system||'Sửa chữa')}</b><span>${esc(repairStage(row))}<small class="block">${esc(row.provider||'Chưa chọn garage')}</small></span></div><p>Ngày đề nghị sửa chữa: ${esc(row.date)} · Garage: ${esc(row.provider||'Chưa nhập')}</p><p>${esc(row.description||'Nội dung sẽ cập nhật khi hoàn thành')}</p><p>Chi phí: ${window.ERPUtils.escapeHtml(row.actualCost==null?(row.estimatedCost==null?'Chưa cập nhật':`Dự kiến ${money(row.estimatedCost)}`):money(row.actualCost))}</p>${row.rejectionReason?`<p class="text-red-700">Lý do từ chối: ${esc(row.rejectionReason)}</p>`:''}${row.acceptance?`<p>Biên bản ${esc(row.acceptance.number)} · ${esc(row.acceptance.date)} · ${esc(row.acceptance.acceptedBy)}</p>`:''}${row.quote?`<p>Báo giá ${esc(row.quote.number)} · ${esc(row.quote.date)} · ${window.ERPUtils.escapeHtml(row.quote.total==null?'Chi phí theo ảnh / PDF':money(row.quote.total))}</p>${row.quote.attachment?`<button onclick="MaintenanceApp.downloadAttachment('repairQuote',${window.ERPUtils.jsArg(row.id)})" class="text-blue-700 underline">Tải báo giá</button>${row.quote.attachment.mime?.startsWith('image/')?`<a href="${esc(row.quote.attachment.data)}" target="_blank" rel="noopener"><img src="${esc(row.quote.attachment.data)}" alt="Ảnh báo giá ${esc(row.quote.number)}" class="my-2 max-h-96 max-w-full rounded border"></a>`:''}`:''}${costDetails(row.quote.parts,row.quote.date)}`:''}${(row.quoteHistory||[]).map(q=>`<p class="text-slate-500">Báo giá đã từ chối: ${esc(q.number)} · ${esc(q.provider)} · ${esc(q.reason)}</p>`).join('')}${repairDetails(row)}${repairActions(row)}</div>`).join('')||'<p class="text-xs text-slate-500">Chưa có đề nghị sửa.</p>'}`;
    if(drawerTab==='tire')box.innerHTML=`<div class="text-xs">${tireDiagram(item,'','drawer')}</div>${Number(item.axleCount)>0?`<p class="mt-2 text-xs text-slate-500">Bấm lốp trên sơ đồ để thao tác. Chọn serial bên dưới để mở lịch sử riêng của lốp.</p><button onclick="MaintenanceApp.openTireSerialImport()" class="mt-3 rounded bg-purple-600 px-3 py-2 text-xs font-bold text-white">Nhập serial lốp từ CSV</button><div class="mt-3 space-y-1 text-xs">${ti.map(tire=>`<p>${esc(tire.position)} · <button onclick="MaintenanceApp.openTireHistory(${window.ERPUtils.jsArg(tire.id)})" class="font-bold text-blue-700 underline">${esc(tire.serial)}</button> · Mua ${esc(tire.purchaseDate||'—')} · ${tire.purchaseKm==null?'Km mua —':`Km mua ${num(tire.purchaseKm)}`}</p>`).join('')}</div>`:''}`;
    if(drawerTab==='cost'){const totals={maintenance:wo.filter(row=>row.status==='Hoàn thành').reduce((sum,row)=>sum+(Number(row.actualCost)||0),0),repair:rr.filter(row=>row.status==='Hoàn thành').reduce((sum,row)=>sum+(Number(row.actualCost)||0),0),tire:te.reduce((sum,row)=>sum+(Number(row.cost)||0),0)};box.innerHTML=`<div class="grid grid-cols-2 gap-2 text-xs">${[['Bảo dưỡng',totals.maintenance],['Sửa chữa',totals.repair],['Lốp',totals.tire],['Tổng',totals.maintenance+totals.repair+totals.tire]].map(([label,cost])=>`<div class="rounded border bg-slate-50 p-3"><b>${window.ERPUtils.escapeHtml(label)}</b><p class="text-lg font-black">${money(cost)}</p></div>`).join('')}</div>`;}
    if(drawerTab==='docs'){
      const files=[...wo.filter(row=>row.attachment).map(row=>({kind:'workOrder',row})),...rr.filter(row=>row.attachment).map(row=>({kind:'repairRequest',row}))];
      box.innerHTML=files.map(({kind,row})=>`<div class="flex justify-between border-b py-2 text-xs"><span>${esc(row.date)} · ${esc(row.attachment.name)}</span><button onclick="MaintenanceApp.downloadAttachment(${window.ERPUtils.jsArg(kind)},${window.ERPUtils.jsArg(row.id)})" class="font-bold text-blue-700 underline">Tải tệp</button></div>`).join('')||'<p class="text-xs text-slate-500">Chưa có tệp đính kèm.</p>';
    }
  }
  function paymentSource(kind,id){return (kind==='maintenance'?state.workOrders:kind==='repair'?state.repairRequests:[]).find(row=>row.id===id&&!row.deletedAt&&row.status==='Hoàn thành')}
  function handoffToProcurement(kind,id){
    if(!paymentSource(kind,id))return alert('Phiếu chưa hoàn thành hoặc không còn tồn tại.');
    paymentDraft={kind,id};closeDrawer();
    if(typeof window.selectApp==='function'&&typeof window.switchModuleTab==='function'){
      window.selectApp('procurement','Mua Hàng & Trạm Cân');
      window.switchModuleTab('procurement','payment-requests');
    }
    renderPaymentRequests();
  }
  function renderPaymentRequests(){
    const box=document.getElementById('procurement-payment-content');if(!box)return;
    const source=paymentDraft?paymentSource(paymentDraft.kind,paymentDraft.id):null;
    const existing=source?active(state.paymentRequests).find(row=>row.sourceType===paymentDraft.kind&&row.sourceId===source.id):null;
    const form=source&&!existing?`<form onsubmit="MaintenanceApp.savePaymentRequest(event)" class="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-4"><h4 class="mb-3 text-sm font-bold text-slate-800">Đề nghị từ phiếu ${esc(source.id)}</h4><input type="hidden" id="pay-source-type" value="${esc(paymentDraft.kind)}"><input type="hidden" id="pay-source-id" value="${esc(source.id)}"><div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">${input('Thiết bị','pay-asset',named(asset(source.assetId)),'text','readonly')}${input('Garage / đơn vị nhận','pay-provider',source.provider,'text','readonly')}${input('Số tiền đề nghị (đ)','pay-amount',C.formatVnMoney(source.actualCost),'text','readonly')}${input('Ngày đề nghị','pay-date',today(),'date','required')}${input('Hạn thanh toán','pay-due','','date')}${input('Số hóa đơn / chứng từ','pay-invoice','','text')}</div><label class="mt-3 block text-xs font-semibold">Ghi chú<textarea id="pay-note" class="mt-1 w-full rounded border p-2 text-xs"></textarea></label><div class="mt-3 flex justify-end"><button class="rounded bg-orange-600 px-4 py-2 text-xs font-bold text-white">Lưu đề nghị thanh toán</button></div></form>`:existing?`<p class="mb-4 rounded bg-emerald-50 p-3 text-xs text-emerald-800">Phiếu ${esc(source.id)} đã có đề nghị ${esc(existing.id)} · ${esc(existing.status)}.</p>`:'';
    const rows=active(state.paymentRequests).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
    box.innerHTML=`${form}<h4 class="mb-2 text-sm font-bold">Danh sách đề nghị thanh toán · ${window.ERPUtils.escapeHtml(rows.length)}</h4><div class="overflow-x-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Mã đề nghị</th><th class="p-2">Phiếu nguồn</th><th class="p-2">Thiết bị</th><th class="p-2">Garage</th><th class="p-2 text-right">Số tiền</th><th class="p-2">Ngày đề nghị</th><th class="p-2">Trạng thái</th></tr></thead><tbody>${rows.map(row=>`<tr class="border-b"><td class="p-2 font-bold">${esc(row.id)}</td><td class="p-2">${esc(row.sourceId)}</td><td class="p-2">${esc(named(asset(row.assetId)))}</td><td class="p-2">${esc(row.provider)}</td><td class="p-2 text-right font-bold">${money(row.amount)}</td><td class="p-2">${esc(row.date)}</td><td class="p-2">${esc(row.status)}</td></tr>`).join('')||'<tr><td colspan="7" class="p-4 text-slate-500">Chưa có đề nghị thanh toán.</td></tr>'}</tbody></table></div>`;
  }
  async function savePaymentRequest(event){
    event.preventDefault();const get=id=>document.getElementById(id).value,kind=get('pay-source-type'),source=paymentSource(kind,get('pay-source-id'));
    if(!source)return alert('Phiếu nguồn không còn ở trạng thái hoàn thành.');
    if(active(state.paymentRequests).some(row=>row.sourceType===kind&&row.sourceId===source.id))return alert('Phiếu này đã có đề nghị thanh toán.');
    const date=get('pay-date'),dueDate=get('pay-due');if(!date||dueDate&&dueDate<date)return alert('Ngày đề nghị hoặc hạn thanh toán không hợp lệ.');
    const record={id:uid('PAY'),sourceType:kind,sourceId:source.id,assetId:source.assetId,stationId:source.stationId,provider:source.provider,amount:Number(source.actualCost)||0,date,dueDate,invoiceNo:get('pay-invoice').trim(),note:get('pay-note').trim(),status:'Chờ duyệt',createdAt:stamp(),updatedAt:stamp(),createdBy:actor()};
    state.paymentRequests.push(record);paymentDraft=null;await save('paymentRequest',record.id,'create',null,record);renderPaymentRequests();
  }
  function openAlerts(assetId='') {
    const rows=active(state.alerts).filter(row=>row.status!=='Đã xử lý'&&(!assetId||row.assetId===assetId)&&(filters.station==='ALL'||(asset(row.assetId)?.stationId||row.stationId)===filters.station));
    showModal('Cảnh báo bảo dưỡng & sửa chữa',`${rows.length} cảnh báo đang mở.`,`<div class="space-y-2">${rows.map(row=>`<div class="rounded border p-3 text-xs"><b>${esc(row.severity)} · ${esc(named(asset(row.assetId)))}</b><p>${esc(row.message)} · ${esc(row.status)}</p><div class="mt-2 flex gap-3"><button onclick="MaintenanceApp.markAlert(${window.ERPUtils.jsArg(row.id)},'Đã xem')" class="text-blue-700 underline">Đã xem</button><button onclick="MaintenanceApp.snoozeAlert(${window.ERPUtils.jsArg(row.id)})" class="text-amber-700 underline">Hoãn</button><button onclick="MaintenanceApp.markAlert(${window.ERPUtils.jsArg(row.id)},'Bỏ qua')" class="text-red-700 underline">Bỏ qua</button></div></div>`).join('')||'<p class="text-xs text-slate-500">Không có cảnh báo đang mở.</p>'}</div>`);
  }
  async function markAlert(id,status) {
    const row=state.alerts.find(value=>value.id===id&&!value.deletedAt);if(!row)return;
    if(status==='Bỏ qua'&&!/Giám Đốc|Trưởng|Quản trị/i.test(typeof currentUserRole==='undefined'?'':currentUserRole))return alert('Cần quyền quản lý để bỏ qua cảnh báo.');
    const before={...row};row.status=status;row.updatedAt=stamp();row.handledBy=actor();await save('alert',id,'status',before,row);openAlerts();
  }
  async function snoozeAlert(id) {
    const row=state.alerts.find(value=>value.id===id&&!value.deletedAt);if(!row)return;
    const until=prompt('Hoãn đến ngày (YYYY-MM-DD):',today());if(!/^\d{4}-\d{2}-\d{2}$/.test(until||''))return;
    const reason=prompt('Lý do hoãn:');if(!reason?.trim())return;
    const before={...row};row.status='Hoãn';row.snoozedUntil=until;row.snoozeReason=reason.trim();row.handledBy=actor();row.updatedAt=stamp();await save('alert',id,'snooze',before,row);openAlerts();
  }
  function openAudit() {
    showModal('Nhật ký thay đổi','Lịch sử thao tác quan trọng theo người dùng và thời điểm.',`<div class="max-h-[70vh] overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Thời điểm</th><th class="p-2">Người dùng</th><th class="p-2">Đối tượng</th><th class="p-2">Thao tác</th><th class="p-2">Mã</th></tr></thead><tbody>${state.audit.slice(0,300).map(row=>`<tr class="border-b"><td class="p-2">${esc(row.createdAt)}</td><td class="p-2">${esc(row.createdBy)}</td><td class="p-2">${esc(row.entity)}</td><td class="p-2">${esc(row.action)}</td><td class="p-2 font-mono">${esc(row.entityId)}</td></tr>`).join('')||'<tr><td colspan="5" class="p-4">Chưa có thao tác.</td></tr>'}</tbody></table></div>`);
  }
  function openSettings() {
    showModal('Cấu hình bảo dưỡng','Áp dụng cho cảnh báo và quy trình duyệt.',`<form onsubmit="MaintenanceApp.saveSettings(event)" class="grid grid-cols-2 gap-3 md:grid-cols-3">${input('Hạn mức cần Giám Đốc duyệt (đ)','ms-limit',state.settings.approvalLimit,'number','min="0"')}${input('Cảnh báo trước (km)','ms-km',state.settings.warningKm,'number','min="0"')}${input('Cảnh báo trước (giờ)','ms-hours',state.settings.warningHours,'number','min="0"')}${input('Cảnh báo trước (ngày)','ms-days',state.settings.warningDays,'number','min="0"')}${input('Tuổi thọ lốp (km)','ms-tire-km',state.settings.tireKm,'number','min="0"')}${input('Độ sâu gai tối thiểu (mm)','ms-tread',state.settings.tireTreadMm,'number','min="0" step="0.1"')}${input('Chờ duyệt quá (giờ)','ms-approval-hours',state.settings.repairApprovalHours,'number','min="1"')}${input('Dừng sửa quá (ngày)','ms-downtime-days',state.settings.downtimeDays,'number','min="1"')}${input('Ngưỡng chi phí tháng (đ; 0 = tắt)','ms-monthly-limit',state.settings.monthlyCostLimit,'number','min="0"')}${input('Đối soát cảnh báo mỗi (phút)','ms-reconcile',state.settings.reconcileMinutes,'number','min="15" max="60"')}${input('API bảo dưỡng (để trống nếu chỉ lưu cục bộ)','ms-api',apiUrl(),'url','placeholder="http://127.0.0.1:5001"')}<div class="col-span-2 md:col-span-3 flex justify-end"><button class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">Lưu cấu hình</button></div></form>`);
  }
  async function saveSettings(event) {
    event.preventDefault();if(!/Giám Đốc|Quản trị/i.test(typeof currentUserRole==='undefined'?'':currentUserRole))return alert('Chỉ quản trị viên được sửa cấu hình.');
    const get=id=>Number(document.getElementById(id).value)||0,before={...state.settings};Object.assign(state.settings,{approvalLimit:get('ms-limit'),warningKm:get('ms-km'),warningHours:get('ms-hours'),warningDays:Math.max(0,get('ms-days')),tireKm:get('ms-tire-km'),tireTreadMm:get('ms-tread'),repairApprovalHours:Math.max(1,get('ms-approval-hours')),downtimeDays:Math.max(1,get('ms-downtime-days')),monthlyCostLimit:get('ms-monthly-limit'),reconcileMinutes:Math.min(60,Math.max(15,get('ms-reconcile')||30))});const url=document.getElementById('ms-api').value.trim().replace(/\/$/,'');if(url&&!/^https?:\/\//i.test(url))return alert('API phải bắt đầu bằng http:// hoặc https://.');localStorage.setItem('beton_maintenance_api_url',url);await save('settings','maintenance','update',before,state.settings);startReconcileJob();openSettings();
  }
  function exportBackup(){download(`sao-luu-bao-duong-${today()}.json`,JSON.stringify(state,null,2),'application/json;charset=utf-8')}
  async function importBackup(inputFile) {
    const file=inputFile.files[0];if(!file)return;
    try {
      const incoming=normalizeState(JSON.parse(await file.text()));
      if(incoming?.version!==2||!['plans','boms','baselines','readings','workOrders','repairRequests','tires','tireEvents','alerts','audit'].every(key=>Array.isArray(incoming[key])))throw Error('Tệp không đúng định dạng bảo dưỡng v2.');
      const missing=[...new Set([...incoming.baselines,...incoming.readings,...incoming.workOrders,...incoming.repairRequests,...incoming.tireEvents].map(row=>row.assetId).filter(id=>id&&!asset(id)))];
      if(missing.length)throw Error(`Không tìm thấy thiết bị: ${missing.join(', ')}`);
      if(!confirm('Khôi phục bản sao lưu sẽ thay dữ liệu bảo dưỡng đang hiển thị. Tiếp tục?'))return;
      await keepMaintenanceBackup('pre_import',state);
      state={...baseState(),...incoming,settings:{...baseState().settings,...incoming.settings}};
      await save('backup','maintenance','import',null,{file:file.name});syncLabel('Đã khôi phục · chờ đồng bộ');
    } catch(error){alert(`Không khôi phục được: ${error.message}`)} finally{inputFile.value=''}
  }
  async function syncNow(initial=false) {
    if(localStorage.getItem('beton_equipment_restore_pending_v1')==='1'){syncLabel('Tạm dừng đồng bộ sau khôi phục');return}
    const url=apiUrl();if(!url){syncLabel('Chỉ lưu trên máy này');return}
    if(syncing)return;syncing=true;syncLabel('Đang đồng bộ...');
    try {
      const response=await fetch(`${url}/api/maintenance/state`,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);
      const remote=await response.json();if(remote.state)remote.state=normalizeState(remote.state);const known=durable?durable.metadata().remoteRevision:Number(localStorage.getItem('beton_maintenance_remote_revision')||0),dirty=durable?durable.metadata().dirty:localStorage.getItem('beton_maintenance_sync_dirty')==='1';
      if(remote.revision && remote.revision!==known && dirty){syncReady=true;syncLabel('Xung đột dữ liệu · bấm Đồng bộ để đối soát');if(!initial)await openSyncConflict(remote);return}
      if(remote.revision && !dirty){state={...baseState(),...remote.state,settings:{...baseState().settings,...remote.state.settings}};await persistMaintenance(state,{dirty:false,remoteRevision:remote.revision});if(!durable)localStorage.setItem('beton_maintenance_remote_revision',String(remote.revision));syncReady=true;render();syncLabel('Đã tải dữ liệu máy chủ');return}
      if(!dirty && remote.revision===known && remote.revision>0){syncReady=true;syncLabel('Đã đồng bộ');return}
      const snapshot=JSON.stringify(state);
      const pushed=await fetch(`${url}/api/maintenance/state`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({baseRevision:remote.revision,state:JSON.parse(snapshot),assets:db.equipment||[]})});
      if(pushed.status===409){syncLabel('Xung đột dữ liệu · bấm Đồng bộ để đối soát');if(!initial)await openSyncConflict();return}
      if(!pushed.ok)throw Error(`HTTP ${pushed.status}`);
      const result=await pushed.json();const changedDuringSync=JSON.stringify(state)!==snapshot;if(durable)await persistMaintenance(state,{dirty:changedDuringSync,remoteRevision:result.revision});else{localStorage.setItem('beton_maintenance_remote_revision',String(result.revision));localStorage.setItem('beton_maintenance_sync_dirty',changedDuringSync?'1':'0');}syncReady=true;syncLabel(changedDuringSync?'Còn thay đổi chờ đồng bộ':'Đã đồng bộ');if(changedDuringSync){clearTimeout(syncTimer);syncTimer=setTimeout(()=>runMaintenanceJob(()=>syncNow()),800)}
    } catch(error){syncLabel(`Chưa kết nối máy chủ · ${error.message}`)} finally{syncing=false}
  }
  async function openSyncConflict(knownRemote=null) {
    const url=apiUrl();if(!url)return;
    try {
      const remote=knownRemote||await (await fetch(`${url}/api/maintenance/state`,{cache:'no-store'})).json();
      if(!remote?.state)return;remote.state=normalizeState(remote.state);
      const merged=C.mergeStates(state,normalizeState(remote.state));
      showModal('Đối soát dữ liệu','Máy chủ có thay đổi mới. Ứng dụng giữ bản ghi có thời điểm cập nhật mới hơn và giữ cả các mã riêng.',`<div class="space-y-3 text-xs"><p>Máy này và máy chủ trùng ${window.ERPUtils.escapeHtml(merged.duplicates)} mã; ${window.ERPUtils.escapeHtml(merged.conflicts)} mã có nội dung khác nhau.</p><p class="rounded bg-amber-50 p-3">Hãy sao lưu JSON trước khi hợp nhất. Nếu thời điểm cập nhật bằng nhau, bản trên máy này được chọn.</p><div class="flex gap-2"><button onclick="MaintenanceApp.exportBackup()" class="rounded border px-3 py-2 font-bold">Sao lưu JSON</button><button onclick="MaintenanceApp.resolveSyncConflict()" class="rounded bg-blue-700 px-3 py-2 font-bold text-white">Hợp nhất & đồng bộ</button></div></div>`);
    } catch(error){syncLabel(`Không đọc được dữ liệu máy chủ: ${error.message}`)}
  }
  async function resolveSyncConflict() {
    const url=apiUrl();if(!url)return;
    try {
      const response=await fetch(`${url}/api/maintenance/state`,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);
      const remote=await response.json(),merged=C.mergeStates(state,normalizeState(remote.state||baseState()));
      await keepMaintenanceBackup('pre_merge',state);
      state=merged.state;if(durable)await persistMaintenance(state,{dirty:true,remoteRevision:remote.revision});else localStorage.setItem('beton_maintenance_remote_revision',String(remote.revision));
      await save('sync','maintenance','merge',null,{duplicates:merged.duplicates,conflicts:merged.conflicts});
      closeModal();await syncNow(true);
    } catch(error){syncLabel(`Không hợp nhất được: ${error.message}`)}
  }
  function exportReport() {
    const headers=['assetId','stationId','type','km','hours','plan','lastDate','nextKm','nextHours','nextDate','warning','cost'];
    const rows=filteredAssets().map(item=>{const view=viewModel(item),plan=state.plans.find(row=>row.id===view.due.planId)||null,baseline=plan?baselineFor(item.id,plan.id):null;return {assetId:item.id,stationId:item.stationId,type:item.type,km:view.reading.km??'',hours:view.reading.hours??'',plan:plan?.name||'',lastDate:baseline?.lastDate||'',nextKm:view.due.nextKm??'',nextHours:view.due.nextHours??'',nextDate:view.due.nextDate||'',warning:view.due.level,cost:view.assetCost}});
    download('bao-cao-bao-duong.csv',C.toCSV(headers,rows));
  }
  function costRows() {
    const rows=[...active(state.workOrders).filter(row=>row.status==='Hoàn thành').map(row=>({date:row.completedAt?.slice(0,10)||row.date,assetId:row.assetId,stationId:row.stationId,category:'Bảo dưỡng',cost:row.actualCost||0})),...active(state.repairRequests).filter(row=>row.status==='Hoàn thành').map(row=>({date:row.completedAt?.slice(0,10)||row.date,assetId:row.assetId,stationId:row.stationId,category:'Sửa chữa',cost:row.actualCost||0})),...active(state.tireEvents).map(row=>({date:row.date,assetId:row.assetId,stationId:row.stationId,category:'Lốp',cost:row.cost||0}))];
    const ids=new Set(filteredAssets().map(item=>item.id));
    return rows.filter(row=>ids.has(row.assetId)&&(!filters.from||row.date>=filters.from)&&(!filters.to||row.date<=filters.to)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  }
  function exportCosts(){download('chi-phi-bao-duong-sua-chua.csv',C.toCSV(['date','assetId','stationId','category','cost'],costRows()))}
  function printReport() {
    const rows=costRows(),total=rows.reduce((sum,row)=>sum+Number(row.cost),0),popup=window.open('','_blank');
    if(!popup)return alert('Trình duyệt đang chặn cửa sổ in.');
    popup.document.write(`<!doctype html><html lang="vi"><meta charset="utf-8"><title>Báo cáo bảo dưỡng</title><style>body{font:14px Arial;padding:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:7px;text-align:left}td:last-child,th:last-child{text-align:right}</style><h2>Báo cáo chi phí bảo dưỡng & sửa chữa</h2><p>Kỳ: ${esc(filters.from)} đến ${esc(filters.to)} · Trạm: ${esc(filters.station==='ALL'?'Tất cả':stationName(filters.station))}</p><table><thead><tr><th>Ngày</th><th>Thiết bị</th><th>Trạm</th><th>Loại</th><th>Chi phí</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${esc(row.date)}</td><td>${esc(row.assetId)}</td><td>${esc(stationName(row.stationId))}</td><td>${esc(row.category)}</td><td>${money(row.cost)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="4">Tổng</th><th>${money(total)}</th></tr></tfoot></table></html>`);
    popup.document.close();popup.focus();popup.print();
  }
  let historySearchTimer=null, historyDetailView=false;
  function scheduleHistorySearch(event) {
    if(historySearchTimer!==null){clearTimeout(historySearchTimer);historySearchTimer=null;}
    if(event?.isComposing)return;
    historySearchTimer=setTimeout(()=>{
      historySearchTimer=null;
      const field=document.getElementById('maint-history-filter');
      if(historyCategory!=='repair'||!field||!document.getElementById('maint-history-content'))return;
      const term=field.value;
      if(historyDetailView&&(historyAssetId||term.trim()))filterHistory(term);
      else renderHistory();
    },200);
  }
  function history(category) {
    if(historySearchTimer!==null){clearTimeout(historySearchTimer);historySearchTimer=null;}
    historyCategory=category;historyAssetId='';
    if(['maintenance','repair','tire'].includes(category)){
      showModal(category==='maintenance'?'Lịch sử bảo dưỡng':category==='repair'?'Lịch sử sửa chữa':'Nhật ký thay lốp','Chọn thiết bị để xem lịch sử theo từng xe.',`<label class="mb-3 block text-xs font-semibold">Lọc theo thiết bị<select id="maint-history-asset" onchange="MaintenanceApp.selectHistoryAsset(this.value)" class="mt-1 w-full rounded border p-2 font-normal">${options([['','Tất cả thiết bị'],...(db.equipment||[]).map(item=>[item.id,named(item)])],'')}</select></label><div id="maint-history-content"></div>`);
      if(category==='repair')document.getElementById('maint-history-content').insertAdjacentHTML('beforebegin','<label class="mb-3 block text-xs font-semibold">Tìm dịch vụ / phụ tùng<input id="maint-history-filter" type="search" oninput="MaintenanceApp.scheduleHistorySearch(event)" oncompositionstart="MaintenanceApp.scheduleHistorySearch({isComposing:true})" oncompositionend="MaintenanceApp.scheduleHistorySearch(event)" placeholder="Nhập tên dịch vụ hoặc phụ tùng..." class="mt-1 w-full rounded border p-2 font-normal"></label><div class="mb-3 flex flex-wrap items-center gap-2"><button type="button" onclick="MaintenanceApp.openRepairHistoryImport()" class="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white">Nhập lịch sử sửa chữa</button><button type="button" onclick="MaintenanceApp.exportRepairHistoryExcel()" class="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Xuất Excel</button><span class="text-xs text-slate-500">Xuất theo thiết bị đang chọn và bộ lọc phụ tùng.</span></div>');
      if(category==='tire')document.getElementById('maint-history-content').insertAdjacentHTML('beforebegin','<div class="mb-3"><button type="button" onclick="MaintenanceApp.openTireSerialImport()" class="rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white">Nhập CSV thông tin lốp toàn bộ xe</button></div>');
      renderHistory();return;
    }
  }
  function selectHistoryAsset(assetId){if(historySearchTimer!==null){clearTimeout(historySearchTimer);historySearchTimer=null;}historyAssetId=asset(assetId)?assetId:'';renderHistory()}
  function exportRepairHistoryExcel(){
    if(historyCategory!=='repair')return;
    if(!window.ExcelExport||!window.RepairHistoryExport)return alert('Chưa nạp được chức năng xuất Excel. Vui lòng tải lại trang.');
    const report=window.RepairHistoryExport.build(state,db.equipment||[],db.stations||[],{assetId:historyAssetId,term:document.getElementById('maint-history-filter')?.value||''});
    if(!report.rows.length)return alert('Không có lịch sử sửa chữa phù hợp để xuất.');
    download(`lich-su-sua-chua-${historyAssetId||'tat-ca'}-${today()}.xlsx`,window.ExcelExport.workbook(report),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function tirePositionsFor(item){const n=Number(item.axleCount);if(!(n>0))return[];const type=/rơ mooc/i.test(item.type)?'trailer':/đầu kéo/i.test(item.type)?'tractor':'mixer',axles=type==='trailer'?Array.from({length:n},(_,i)=>[true,i+1]):type==='tractor'?[[false,1],...Array.from({length:n-1},(_,i)=>[true,i+2])]:n===4?[[false,1],[false,2],[true,3],[true,4]]:[[false,1],[true,2],[true,3]];return axles.flatMap(([dual,axle])=>dual?[0,1,2,3].map(i=>tirePositionLabel(axle,true,i)):[0,1].map(i=>tirePositionLabel(axle,false,i)))}
  function tireReplacementCount(rows){const groups=new Map();for(const row of rows.filter(value=>value.action==='replace')){const key=`${row.assetId}|${row.position}|${row.date}`;const group=groups.get(key)||{installed:0,legacy:0};if(row.replacementRole==='installed')group.installed++;else if(!row.replacementRole)group.legacy++;groups.set(key,group)}return [...groups.values()].reduce((sum,group)=>sum+(group.installed||Math.ceil(group.legacy/2)),0)}
  function openTirePositionHistory(assetId,position){const item=asset(assetId);if(!item)return;const rows=active(state.tireEvents).filter(row=>row.assetId===assetId&&(row.position===position||row.fromPosition===position||row.toPosition===position)&&row.replacementRole!=='removed'&&!/^đã thay bằng\b/i.test(String(row.reason||''))).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));showModal(`Lịch sử lốp · ${position}`,`${named(item)} · Vị trí ${position}`,`<div class="max-h-[70vh] overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Ngày thay lốp / thao tác</th><th class="p-2">Serial</th><th class="p-2">Thao tác</th><th class="p-2">Vị trí</th><th class="p-2">Hãng / kích cỡ</th><th class="p-2">Nhà cung cấp</th><th class="p-2 text-right">Chi phí (VNĐ, gồm VAT)</th><th class="p-2">Ghi chú</th></tr></thead><tbody>${rows.map(row=>{const tire=state.tires.find(t=>t.id===row.tireId),note=row.action==='replace'?'':row.reason;return `<tr class="border-b"><td class="p-2">${esc(row.date||'')}</td><td class="p-2">${esc(row.serial||tire?.serial||'—')}</td><td class="p-2">${esc(({replace:'Thay lốp',rotate:'Đảo lốp',retread:'Đắp lốp'})[row.action]||row.action||'')}</td><td class="p-2">${esc(row.fromPosition?`${row.fromPosition} → ${row.toPosition}`:row.position||position)}</td><td class="p-2">${esc([tire?.brand,tire?.size].filter(Boolean).join(' · ')||'—')}</td><td class="p-2">${esc((db.suppliers||[]).find(v=>v.code===row.supplierId)?.name||row.supplierId||'—')}</td><td class="p-2 text-right">${money(row.cost)}</td><td class="p-2">${esc(note||'')}</td></tr>`}).join('')||'<tr><td colspan="8" class="p-4">Vị trí này chưa có lịch sử.</td></tr>'}</tbody></table></div>`)}
  function renderHistory(){
    const box=document.getElementById('maint-history-content');if(!box)return;
    if(historyCategory==='tire'){
      const rows=active(state.tireEvents);
      if(!historyAssetId){const items=[...(db.equipment||[])].sort((a,b)=>a.id.localeCompare(b.id));box.innerHTML=`<div class="max-h-[70vh] overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Thiết bị</th><th class="p-2">Trạm</th><th class="p-2 text-right">Tổng số lốp đã thay</th><th class="p-2 text-right">Tổng chi phí (VNĐ, gồm VAT)</th><th class="p-2">Thay gần nhất</th><th class="p-2">Chi tiết</th></tr></thead><tbody>${items.map(item=>{const own=rows.filter(row=>row.assetId===item.id),latest=own.filter(row=>row.action==='replace').map(row=>row.date||'').sort().at(-1)||'Chưa có';return `<tr class="border-b"><td class="p-2 font-semibold">${esc(named(item))}</td><td class="p-2">${esc(stationName(item.stationId))}</td><td class="p-2 text-right">${tireReplacementCount(own)}</td><td class="p-2 text-right font-bold">${money(own.reduce((sum,row)=>sum+(Number(row.cost)||0),0))}</td><td class="p-2">${esc(latest)}</td><td class="p-2"><button onclick="MaintenanceApp.selectHistoryAsset(${window.ERPUtils.jsArg(item.id)})" class="font-bold text-blue-700 underline">Xem lịch sử</button></td></tr>`}).join('')}</tbody></table></div>`;return}
      const item=asset(historyAssetId);if(!item)return;document.getElementById('maint-history-asset').value=historyAssetId;const own=rows.filter(row=>row.assetId===historyAssetId).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));const positionsForVehicle=tirePositionsFor(item);box.innerHTML=`<div class="mb-3 flex items-center justify-between rounded bg-slate-50 p-3 text-xs"><div><b>${esc(named(item))}</b> · ${tireReplacementCount(own)} lốp đã thay · Tổng chi phí <b>${money(own.reduce((sum,row)=>sum+(Number(row.cost)||0),0))}</b></div><button onclick="MaintenanceApp.selectHistoryAsset('')" class="font-bold text-blue-700 underline">Tất cả thiết bị</button></div><div class="max-h-[70vh] overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Vị trí</th><th class="p-2">Serial gần nhất</th><th class="p-2">Ngày thay</th><th class="p-2">Hãng lốp</th><th class="p-2">Kích thước</th><th class="p-2 text-right">Chi phí (VNĐ, gồm VAT)</th></tr></thead><tbody>${positionsForVehicle.map(position=>{const related=own.filter(row=>row.position===position||row.fromPosition===position||row.toPosition===position),replacement=related.filter(row=>row.action==='replace'&&row.replacementRole!=='removed').sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')))[0],tire=(replacement&&state.tires.find(t=>t.id===replacement.tireId))||active(state.tires).find(t=>t.assetId===item.id&&t.position===position&&t.status==='Đang lắp')||(related[0]&&state.tires.find(t=>t.id===related[0].tireId)),last=related[0];return `<tr class="border-b cursor-pointer hover:bg-slate-50" onclick="MaintenanceApp.openTirePositionHistory(${window.ERPUtils.jsArg(item.id)},${window.ERPUtils.jsArg(position)})"><td class="p-2 font-bold text-blue-700 underline">${esc(position)}</td><td class="p-2">${esc(tire?.serial||last?.serial||'—')}</td><td class="p-2">${esc(replacement?.date||'—')}</td><td class="p-2">${esc(tire?.brand||'—')}</td><td class="p-2">${esc(tire?.size||'—')}</td><td class="p-2 text-right">${money(replacement?.cost||0)}</td></tr>`}).join('')||'<tr><td colspan="6" class="p-4">Thiết bị chưa khai báo số trục.</td></tr>'}</tbody></table></div>`;return;
    }
    if(!['maintenance','repair'].includes(historyCategory))return;
    const source=historyCategory==='maintenance'?active(state.workOrders):active(state.repairRequests);
    const completed=source.filter(row=>row.status==='Hoàn thành');
    const legacy=(state.legacyLogs||[]).filter(row=>row.category===historyCategory).map(row=>({...row,actualCost:row.cost,completedAt:row.date||'',status:'Dữ liệu cũ'}));
    const rows=[...completed,...legacy];
    const searchTerm=historyCategory==='repair'?document.getElementById('maint-history-filter')?.value||'':'';
    if(!historyAssetId&&!searchTerm.trim()){
      historyDetailView=false;
      const items=[...(db.equipment||[])].sort((a,b)=>a.id.localeCompare(b.id));
      box.innerHTML=`<div class="max-h-[70vh] overflow-auto"><table class="w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Thiết bị</th><th class="p-2">Trạm</th><th class="p-2 text-right">Số phiếu</th><th class="p-2 text-right">Tổng chi phí</th><th class="p-2">${historyCategory==='maintenance'?'Bảo dưỡng':'Sửa chữa'} gần nhất</th><th class="p-2">Chi tiết</th></tr></thead><tbody>${items.map(item=>{const own=rows.filter(row=>row.assetId===item.id),latest=own.map(row=>row.completedAt?.slice(0,10)||row.date||'').sort().at(-1)||'Chưa có';return `<tr class="border-b"><td class="p-2 font-semibold">${esc(named(item))}</td><td class="p-2">${esc(stationName(item.stationId))}</td><td class="p-2 text-right">${window.ERPUtils.escapeHtml(own.length)}</td><td class="p-2 text-right font-bold">${money(own.reduce((sum,row)=>sum+(Number(row.actualCost)||0),0))}</td><td class="p-2">${esc(latest)}</td><td class="p-2"><button onclick="MaintenanceApp.selectHistoryAsset(${window.ERPUtils.jsArg(item.id)})" class="font-bold text-blue-700 underline">Xem lịch sử</button></td></tr>`}).join('')||'<tr><td colspan="6" class="p-4">Chưa có thiết bị.</td></tr>'}</tbody></table></div>`;
      return;
    }
    const item=asset(historyAssetId);if(historyAssetId&&!item)return;
    document.getElementById('maint-history-asset').value=historyAssetId;
    const own=rows.filter(row=>!historyAssetId||row.assetId===historyAssetId),total=own.reduce((sum,row)=>sum+(Number(row.actualCost)||0),0);
    box.innerHTML=`<div class="mb-3 flex items-center justify-between rounded bg-slate-50 p-3 text-xs"><div><b>${esc(item?named(item):'Tất cả thiết bị')}</b> · ${window.ERPUtils.escapeHtml(own.length)} phiếu · Tổng chi phí <b>${money(total)}</b></div><button onclick="MaintenanceApp.selectHistoryAsset('')" class="font-bold text-blue-700 underline">Tất cả thiết bị</button></div>${historyCategory==='repair'?'':`<label class="mb-3 block text-xs font-semibold">Lọc phụ tùng / dịch vụ<input id="maint-history-filter" type="search" oninput="MaintenanceApp.filterHistory(this.value)" placeholder="Nhập tên phụ tùng hoặc dịch vụ..." class="mt-1 w-full rounded border p-2 font-normal"></label>`}<div class="max-h-[70vh] overflow-auto"><table class="min-w-[950px] w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Ngày nghiệm thu</th><th class="p-2">Thiết bị / phiếu</th><th class="p-2">Phụ tùng / dịch vụ</th><th class="p-2">ĐVT</th><th class="p-2 text-right">Đơn giá</th><th class="p-2 text-right">Số lượng</th><th class="p-2 text-right">Thành tiền</th><th class="p-2">Bảo hành còn lại</th></tr></thead><tbody id="maint-history-rows"></tbody></table></div>`;
    historyDetailView=true;
    filterHistory(searchTerm);
  }
  function filterHistory(term=''){
    const box=document.getElementById('maint-history-rows');if(!box||!['maintenance','repair'].includes(historyCategory))return;
    const source=historyCategory==='maintenance'?active(state.workOrders):active(state.repairRequests);
    const legacy=(state.legacyLogs||[]).filter(row=>row.category===historyCategory).map(row=>({...row,status:'Dữ liệu cũ',completedAt:row.date||'',parts:[],materials:[],name:row.type||row.content}));
    const rows=[...source.filter(row=>row.status==='Hoàn thành'),...legacy].filter(row=>(!historyAssetId||row.assetId===historyAssetId)&&asset(row.assetId)).sort((a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||'')));
    const query=String(term).trim().toLocaleLowerCase('vi');
    box.innerHTML=rows.flatMap(row=>{
      const date=row.completedAt?.slice(0,10)||row.date||'',parts=historyCategory==='maintenance'?row.materials:row.parts;
      const lines=(parts||[]).filter(part=>part.name&&(!query||part.name.toLocaleLowerCase('vi').includes(query)));
      if(!lines.length&&(!query&&!(parts||[]).some(part=>part.name)))return [`<tr class="border-b"><td class="p-2">${esc(date)}</td><td class="p-2">${esc(named(asset(row.assetId)))}<br>${esc((/^(MO|RO)-\d{8}$/.test(row.id||'')?row.id:row.legacyReference||row.id)||'Dữ liệu cũ')}</td><td class="p-2 text-slate-500">${esc(row.name||row.description||'Chưa có chi tiết')}</td><td class="p-2" colspan="5">Chưa có dữ liệu phụ tùng/dịch vụ</td></tr>`];
      return lines.map(part=>`<tr class="border-b"><td class="p-2">${esc(date)}</td><td class="p-2">${esc(named(asset(row.assetId)))}<br>${esc((/^(MO|RO)-\d{8}$/.test(row.id||'')?row.id:row.legacyReference||row.id)||'Dữ liệu cũ')}</td><td class="p-2 font-semibold">${esc(part.name)}</td><td class="p-2">${esc(part.unit||'—')}</td><td class="p-2 text-right">${money(part.price)}</td><td class="p-2 text-right">${num(part.qty||0)}</td><td class="p-2 text-right">${money(part.amount??C.repairLineTotal(part)??0)}</td><td class="p-2">${warrantyLabel(part,date)}</td></tr>`);
    }).join('')||'<tr><td colspan="8" class="p-4 text-slate-500">Không có phụ tùng/dịch vụ phù hợp.</td></tr>';
  }
  function init() {
    state=load();filters=initFilters();setupUI();render();if(apiUrl())setTimeout(()=>runMaintenanceJob(()=>syncNow(true)),0);
    window.renderMaintenanceOverview=()=>runMaintenanceJob(render);
    window.renderMaintenanceKanban=()=>runMaintenanceJob(renderKanban);
    window.openNewMaintenanceModal=(assetId,type)=>runMaintenanceJob(openForm,[assetId,type==='CORRECTIVE'?'repair':type==='TIRE'?'tire':'maintenance']);
    window.openMaintenanceBomModal=()=>runMaintenanceJob(openSetup);
    window.openMaintenanceHistoryModal=category=>runMaintenanceJob(history,[category]);
    startReconcileJob();
  }
  function startReconcileJob(){if(reconcileTimer)clearInterval(reconcileTimer);reconcileTimer=setInterval(()=>{Promise.resolve(runMaintenanceJob(()=>{reconcileAlerts();render()})).catch(()=>{})},Math.min(60,Math.max(15,Number(state.settings.reconcileMinutes)||30))*60000)}
  window.MaintenanceApp={openRepairHistoryImport,downloadRepairHistoryTemplate,importRepairHistoryCSV,openRepairHistoryEntry,saveRepairHistory,init,render,catalogWarnings,searchAssets,toggleAsset,clearAssets,setFilter,setKpi,openSetup,openCombinedEditor,addCombinedLine,updateCombinedTotals,saveCombined,openPlanEditor,savePlan,openBomEditor,saveBom,downloadBomTemplate,exportBoms,importBoms,openBaselineImport,openLatestMaintenance,changeLatestMaintenancePlan,saveLatestMaintenance,saveBaseline,downloadTemplate,importBaselines,openMissingReport,openMeters,saveMeter,confirmAnomaly,openForm,updateWorkOrderEstimate,createWorkOrder,openBatch,createBatch,approveOrder,openCompleteOrder,fillCompletionBom,completeOrder,createRepair,approveRepair,openCompleteRepair,addCostLine,removeCostLine,formatCostInput,markTaxManual,resetTax,updateCost,completeRepair,openTireInventory,saveTire,openTireEvent,selectTirePosition,openTireSerialImport,downloadTireSerialTemplate,importTireSerials,saveTireEvent,tireActionChanged,showTireInfo,selectRotateSource,openTireHistory,openTirePositionHistory,openDrawer,openWork,closeDrawer,setDrawerTab,backDrawer,handoffToProcurement,renderPaymentRequests,savePaymentRequest,openAlerts,markAlert,snoozeAlert,openAudit,openSettings,saveSettings,exportReport,exportCosts,printReport,exportBackup,importBackup,syncNow,openSyncConflict,resolveSyncConflict,history,selectHistoryAsset,filterHistory,downloadAttachment,backModal,closeModal};
  Object.assign(window.MaintenanceApp,{selectAcceptanceEmployee,exportRepairAcceptanceExcel,previewRepairQuoteFile,viewRepairAcceptance,editRepairRequest,resubmitRepair,openRepairQuote,saveRepairQuote,approveRepairQuote,changeRepairGarage,rejectRepairQuote,startRepairAcceptance,finishRepair});
  window.MaintenanceApp.scheduleHistorySearch=scheduleHistorySearch;
  window.MaintenanceApp.renderHistory=renderHistory;
  window.MaintenanceApp.exportRepairHistoryExcel=exportRepairHistoryExcel;
  window.MaintenanceApp.setPeriod=setPeriod;
  window.resolveMaintenanceStorageConflict=async preference=>{
    try{await durable.resolveConflict(preference);location.reload()}catch(error){alert('Chưa hợp nhất được: '+error.message)}
  };
  window.exportMaintenanceStorageConflict=()=>{
    const data=durable.conflict();if(data)download('doi-chieu-bao-duong.json',JSON.stringify(data,null,2),'application/json');
  };
  function storageConflictPanel(){
    const conflict=durable.conflict();if(!conflict)return '';
    const count=value=>Object.entries(value||{}).filter(([,v])=>Array.isArray(v)).map(([k,v])=>esc(k)+': '+v.length).join(' · ');
    return `<div class="mt-3 space-y-3 rounded border bg-white p-3 text-slate-800"><p><b>IndexedDB:</b> ${count(conflict.current)}</p><p><b>Bản cũ localStorage:</b> ${count(conflict.local)}</p><p>Hợp nhất giữ các phiếu có ở riêng từng bản. Những trường cùng sửa sẽ dùng bản bạn chọn bên dưới. Cả hai bản gốc được sao lưu trong IndexedDB trước khi cập nhật.</p><details><summary>Các trường cần chọn bản chuẩn (${window.ERPUtils.escapeHtml(conflict.conflicts.length)})</summary><div class="max-h-64 overflow-auto"><table class="w-full text-left text-xs"><thead><tr><th>Thông tin</th><th>IndexedDB</th><th>Bản cũ</th></tr></thead><tbody>${(conflict.details||[]).map(r=>`<tr class="border-b"><td class="p-2">${esc(r.path)}</td><td class="p-2">${esc(JSON.stringify(r.indexeddb)??'Không có')}</td><td class="p-2">${esc(JSON.stringify(r.localStorage)??'Không có')}</td></tr>`).join('')}</tbody></table></div></details><div class="flex flex-wrap gap-2"><button onclick="exportMaintenanceStorageConflict()" class="rounded border px-3 py-2 font-bold">Tải cả hai bản để đối chiếu</button><button onclick="resolveMaintenanceStorageConflict('indexeddb')" class="rounded bg-blue-700 px-3 py-2 font-bold text-white">Hợp nhất, ưu tiên IndexedDB</button><button onclick="resolveMaintenanceStorageConflict('localStorage')" class="rounded border px-3 py-2 font-bold">Hợp nhất, ưu tiên bản cũ</button></div></div>`;
  }
  function startMaintenance(){
    if(!durable&&window.BTNT_MAINTENANCE_INDEXEDDB_REQUIRED){const message='Không nạp được bộ lưu trữ IndexedDB. Tải lại trang; dữ liệu cũ được giữ nguyên.';syncLabel(message);for(const [key,fn]of Object.entries(window.MaintenanceApp))if(typeof fn==='function'&&key!=='catalogWarnings')window.MaintenanceApp[key]=()=>alert(message);return}
    if(!durable){init();return}
    readyPromise=(async()=>{syncLabel('Đang mở dữ liệu IndexedDB...');await durable.initialize();await hydrateMaintenanceFromServer();const needsNumberingBackup=codes?.backup&&!durable.read()?.identifierVersion;init();if(derivedDirty||!durable.read()||needsNumberingBackup)await persistMaintenance(state,{backups:{...(initialBackup?{before_numbering:initialBackup}:{}),...(needsNumberingBackup?{numbering_v1:codes.backup}:{})}});if(codes)codes.backup=null;syncLabel('Đã sẵn sàng · IndexedDB');return true})().catch(error=>{syncLabel('Không mở được dữ liệu · '+error.message);const box=document.getElementById('maintenance-overview-body');if(box)box.innerHTML='<tr><td colspan="20" class="p-4 text-red-700">'+esc(error.message)+' Dữ liệu cũ được giữ nguyên; không xóa dữ liệu trình duyệt.'+(error.code==='RECONCILE'?storageConflictPanel():' Đóng tab cũ và tải lại.')+'</td></tr>';throw error});
    readyPromise.catch(()=>{});window.MaintenanceApp.ready=readyPromise;
  }
  async function hydrateMaintenanceFromServer(){
    const previous=durable.read(),recovery=window.BTNT_RECOVERY_ID?window.BTNT_RECOVERY_ID+':baselines-v1':null,marker='beton_maintenance_recovery_applied_v1';
    if(!apiUrl()||(previous&&(!recovery||localStorage.getItem(marker)===recovery)))return;
    const response=await fetch(`${apiUrl()}/api/maintenance/state`,{cache:'no-store'});
    if(!response.ok)throw Error('Chưa tải được dữ liệu bảo dưỡng từ máy chủ.');
    const remote=await response.json();if(!remote.revision||!remote.state)return;
    const restored=codes?codes.maintenance(remote.state):remote.state;
    const merged=previous?{...restored,...previous,...C.mergeStates(previous,restored).state,acceptanceSequence:Math.max(Number(previous.acceptanceSequence)||0,Number(restored.acceptanceSequence)||0)}:restored;
    await durable.write(merged,{dirty:!!previous,remoteRevision:remote.revision,backups:previous?{before_server_recovery:previous}:{}});
    if(recovery)localStorage.setItem(marker,recovery);
  }
  // Client checks prevent mistakes; API validates role, station scope and revisions independently.
  const mutationRights={createWorkOrder:'create',createBatch:'create',createRepair:'create',saveCombined:'edit',savePlan:'edit',saveBom:'edit',importBoms:'edit',saveBaseline:'edit',saveLatestMaintenance:'edit',importBaselines:'edit',completeOrder:'edit',completeRepair:'edit',saveRepairHistory:'edit',importRepairHistoryCSV:'edit',saveTire:'edit',saveTireEvent:'edit',savePaymentRequest:'create',saveSettings:'edit',saveRepairQuote:'edit',resubmitRepair:'edit',startRepairAcceptance:'edit',finishRepair:'edit',approveOrder:'approve',approveRepair:'approve',approveRepairQuote:'approve',rejectRepairQuote:'approve',importBackup:'edit'};
  for(const [key,action]of Object.entries(mutationRights)){const fn=window.MaintenanceApp[key];if(typeof fn==='function')window.MaintenanceApp[key]=(...args)=>{const required=['savePlan','saveCombined'].includes(key)&&!args[1]?'create':action;if(window.adminHasPermission&&!window.adminHasPermission('maintenance',required))return alert('Bạn không có quyền '+required+' trong bảo dưỡng, sửa chữa.');return fn(...args)}}
  if(durable){for(const [key,fn]of Object.entries(window.MaintenanceApp))if(typeof fn==='function'&&key!=='catalogWarnings')window.MaintenanceApp[key]=(...args)=>runMaintenanceJob(fn,args)}
  // The legacy overview must not run against the v2 controls while storage is opening or awaiting reconciliation.
  window.renderMaintenanceOverview=()=>readyPromise?Promise.resolve(runMaintenanceJob(render)).catch(()=>{}):undefined;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startMaintenance);else startMaintenance();
})();
