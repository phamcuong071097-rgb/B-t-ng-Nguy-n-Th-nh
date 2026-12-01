// Hồ sơ pháp lý xe: dữ liệu tập trung, lưu phiên bản theo mã thiết bị.
(function () {
  'use strict';
  if(window.EquipmentCodesError)return;
  const db = window.ERP_DB;
  const STORE = 'beton_legal_records_v1';
  const SETTINGS = 'beton_legal_settings_v1';
  const TYPES = [
    { id: 'registration', name: 'Đăng kiểm', expiry: 'Hạn đăng kiểm', fields: [['number','Số giấy chứng nhận'],['issuer','Đơn vị đăng kiểm'],['issueDate','Ngày đăng kiểm','date'],['cycle','Chu kỳ kiểm định (tháng)','number'],['cost','Chi phí (đ)','number']] },
    { id: 'liability', name: 'Bảo hiểm TNDS', expiry: 'Hạn bảo hiểm', fields: [['number','Số hợp đồng'],['issuer','Công ty bảo hiểm'],['issueDate','Ngày bắt đầu','date'],['liability','Mức trách nhiệm (đ)','number'],['cost','Phí bảo hiểm (đ)','number']] },
    { id: 'body', name: 'Bảo hiểm thân vỏ', expiry: 'Hạn bảo hiểm', fields: [['number','Số hợp đồng'],['issuer','Đơn vị bảo hiểm'],['issueDate','Ngày bắt đầu','date'],['valuation','Giá trị định giá (đ)','number'],['insuredAmount','Số tiền bảo hiểm (đ)','number'],['benefits','Phạm vi, quyền lợi'],['deductible','Mức miễn thường (đ)','number'],['claims','Lịch sử bồi thường'],['cost','Phí bảo hiểm (đ)','number']] },
    { id: 'badge', name: 'Phù hiệu vận tải', expiry: 'Hạn phù hiệu', fields: [['number','Số phù hiệu'],['badgeType','Loại phù hiệu'],['issuer','Đơn vị cấp'],['issueDate','Ngày cấp','date'],['cost','Chi phí (đ)','number']] },
    { id: 'gps', name: 'Thuê bao GPS', expiry: 'Hạn thuê bao', fields: [['issuer','Nhà cung cấp GPS'],['deviceCode','Mã thiết bị'],['imei','IMEI'],['lastTransmission','Truyền dữ liệu gần nhất','datetime-local'],['cost','Chi phí duy trì (đ)','number']] }
  ];
  const state = { records: [], search: '', station: 'ALL', vehicleType: 'ALL', status: 'ALL', cardFilter: 'all', period: 'month', group: 'station', selectedAsset: '', selectedType: 'registration' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const today = () => new Date().toISOString().slice(0, 10);
  const vehicles = () => (db.equipment || []).filter(item => !['Trạm trộn','Trạm trộn bê tông','Máy xúc lật','Silo xi măng','Máy nén khí'].includes(item.type));
  const typeOf = id => TYPES.find(item => item.id === id);
  const latest = (assetId, type) => state.records.find(item => item.assetId === assetId && item.type === type && item.active);
  const daysLeft = date => date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date + 'T00:00:00Z')) ? Math.ceil((Date.parse(date + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000) : null;
  const formatDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date||'') ? date.split('-').reverse().join('/') : '';
  const settings = () => { try { return {...{prepare:60,soon:30,urgent:15,critical:7}, ...JSON.parse(localStorage.getItem(SETTINGS) || '{}')}; } catch { return {prepare:60,soon:30,urgent:15,critical:7}; } };
  function status(record) {
    if (!record || daysLeft(record.expiryDate) === null) return 'Thiếu hồ sơ';
    const days = daysLeft(record.expiryDate), limits = settings();
    if (days < 0) return 'Quá hạn';
    if (days <= limits.critical) return 'Khẩn cấp';
    if (days <= limits.urgent) return 'Ưu tiên';
    if (days <= limits.soon) return 'Sắp hết hạn';
    if (days <= limits.prepare) return 'Chuẩn bị';
    return 'Còn hạn';
  }
  function pill(record) {
    const label = status(record), days = record ? daysLeft(record.expiryDate) : null;
    const color = label === 'Quá hạn' || label === 'Khẩn cấp' ? 'bg-red-100 text-red-700' : label === 'Thiếu hồ sơ' ? 'bg-slate-100 text-slate-500' : label === 'Còn hạn' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700';
    const detail = days == null ? '' : days < 0 ? ` · quá ${Math.abs(days)} ngày` : ` · ${days} ngày`;
    return `<span class="inline-block rounded px-2 py-1 text-[10px] font-bold ${color}">${label}${detail}</span>`;
  }
  const warningStatuses = ['Chuẩn bị','Sắp hết hạn','Ưu tiên','Khẩn cấp'];
  const priority = {'Quá hạn':0,'Khẩn cấp':1,'Ưu tiên':2,'Sắp hết hạn':3,'Chuẩn bị':4,'Thiếu hồ sơ':5,'Còn hạn':6};
  function recommendation(asset) {
    return TYPES.map((type,index)=>{
      const record=latest(asset.id,type.id), label=status(record), days=daysLeft(record?.expiryDate);
      return {type,label,days,rank:priority[label],index};
    }).sort((a,b)=>a.rank-b.rank||(a.days??Infinity)-(b.days??Infinity)||a.index-b.index)[0];
  }
  function catalogWarnings(assetId) {
    return TYPES.filter(type => ['registration','liability','body'].includes(type.id)).map(type => {
      const record = latest(assetId, type.id);
      const label = status(record);
      if (label !== 'Quá hạn' && !warningStatuses.includes(label)) return null;
      return { kind: 'legal', type: type.id, label: `${type.name}: ${label === 'Quá hạn' ? 'Quá hạn' : 'Sắp đến hạn'}${record?.expiryDate ? ` (${formatDate(record.expiryDate)})` : ''}`, level: label === 'Quá hạn' || label === 'Khẩn cấp' ? 'danger' : 'warning' };
    }).filter(Boolean);
  }
  function matchesCard(asset,filter) {
    if(filter==='all')return true;
    if(filter.startsWith('type:'))return !!latest(asset.id,filter.slice(5));
    const statuses=TYPES.map(type=>status(latest(asset.id,type.id)));
    if(filter==='complete')return statuses.every(value=>value==='Còn hạn');
    if(filter==='soon')return statuses.some(value=>warningStatuses.includes(value));
    if(filter==='expired')return statuses.includes('Quá hạn');
    if(filter==='missing')return statuses.includes('Thiếu hồ sơ');
    return true;
  }
  function save() {
    localStorage.setItem(STORE, JSON.stringify(state.records));
    db.legalRecords = state.records;
    if (typeof persistEquipmentOperations === 'function') persistEquipmentOperations();
  }
  function bootstrap() {
    let saved;
    try { saved = window.EquipmentCodes?window.EquipmentCodes.readJSON(STORE):JSON.parse(localStorage.getItem(STORE) || 'null'); } catch {}
    state.records = (Array.isArray(saved) ? saved : Array.isArray(db.legalRecords) ? db.legalRecords : []).filter(record => record.source !== 'Mô phỏng' && !String(record.id || '').startsWith('SIM-'));
    const fieldMap = {registration:'regDate',liability:'insureDate',body:'bodyInsureDate',badge:'badgeDate'};
    const patterns = {registration:/đăng kiểm|kiểm định xe/i,liability:/bảo hiểm TNDS/i,body:/bảo hiểm thân vỏ/i,badge:/phù hiệu/i};
    vehicles().forEach(asset => Object.entries(fieldMap).forEach(([type, field]) => {
      if (latest(asset.id,type)) return;
      const doc = (db.documents || []).find(item => item.equipmentId === asset.id && patterns[type].test(item.type));
      const expiryDate = doc?.expiryDate || asset[field];
      if (!expiryDate) return;
      state.records.push({id:`legacy-${asset.id}-${type}`, assetId:asset.id, stationAtUpdate:asset.stationId, type, fields:{number:doc?.docNo || '',issuer:'',issueDate:doc?.issueDate || '',cost:doc?.cost || ''}, expiryDate, attachment:null, source:'Dữ liệu đã có', active:true, createdAt:doc?.issueDate || '', updatedBy:'Chuyển dữ liệu cũ'});
    }));
    save();
  }
  function buildUI() {
    const pane = document.getElementById('subtab-eq-profiles');
    pane.innerHTML = `<div class="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="text-lg font-black text-slate-900">Đăng kiểm & Bảo hiểm</h3><p class="text-xs text-slate-500">Hồ sơ liên kết theo mã xe. Chưa cập nhật nghĩa là chưa có chứng từ xác thực.</p></div><div class="flex flex-wrap gap-2"><button onclick="LegalModule.openSettings()" class="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold">Ngưỡng cảnh báo</button><button onclick="LegalModule.configureGps()" class="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold">Kết nối GPS</button><button onclick="LegalModule.exportFile('csv')" class="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold">Xuất CSV</button><button onclick="LegalModule.exportFile('xls')" class="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold">Xuất Excel</button><label class="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold cursor-pointer">Nhập CSV/Excel<input type="file" accept=".csv,.xls" class="hidden" onchange="LegalModule.importFile(this)"></label></div></div>
      <div id="legal-kpis" class="grid grid-cols-2 md:grid-cols-5 gap-3"></div><div id="legal-groups" class="grid grid-cols-2 md:grid-cols-5 gap-3"></div>
      <div><h4 class="mb-2 text-xs font-bold text-slate-600">Chi phí lũy kế theo trạm đang chọn</h4><div id="legal-cost-summary" class="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6"></div></div>
      <div class="flex flex-wrap gap-2"><input id="legal-search" oninput="LegalModule.setFilter('search',this.value)" placeholder="Tìm biển số hoặc mã xe..." class="min-w-48 flex-1 rounded-lg border p-2 text-xs"><label class="flex items-center gap-2 rounded-lg border bg-white px-2 text-xs font-bold">Trạm <select id="legal-station" onchange="LegalModule.setFilter('station',this.value)" class="bg-transparent p-2 text-xs font-normal"></select></label><select id="legal-type" onchange="LegalModule.setFilter('vehicleType',this.value)" class="rounded-lg border p-2 text-xs"></select><select id="legal-status" onchange="LegalModule.setFilter('status',this.value)" class="rounded-lg border p-2 text-xs"><option value="ALL">Mọi trạng thái</option><option>Thiếu hồ sơ</option><option>Còn hạn</option><option>Chuẩn bị</option><option>Sắp hết hạn</option><option>Ưu tiên</option><option>Khẩn cấp</option><option>Quá hạn</option></select><button onclick="LegalModule.refreshGps()" class="rounded-lg border px-3 text-xs font-bold">Làm mới GPS từ API</button></div>
      <div class="overflow-x-auto"><table class="min-w-full text-left text-xs"><thead><tr class="bg-slate-100 text-slate-600"><th class="p-3">Biển số / Trạm</th>${TYPES.map(type=>`<th class="p-3">${type.name}</th>`).join('')}<th class="p-3">Gia hạn đề xuất</th></tr></thead><tbody id="legal-grid"></tbody></table></div><div id="legal-count" class="text-xs text-slate-500"></div>
      <div class="border-t pt-4"><div class="flex flex-wrap items-center gap-2 mb-3"><h4 class="font-bold text-sm mr-auto">Chi phí hồ sơ đã nhập</h4><select id="legal-cost-group" onchange="LegalModule.setFilter('group',this.value)" class="rounded border p-2 text-xs"><option value="station">Theo trạm</option><option value="asset">Theo xe</option></select><select id="legal-cost-period" onchange="LegalModule.setFilter('period',this.value)" class="rounded border p-2 text-xs"><option value="month">Theo tháng</option><option value="quarter">Theo quý</option><option value="year">Theo năm</option></select></div><div id="legal-costs" class="overflow-x-auto text-xs"></div></div>
    </div><div id="legal-editor" class="fixed inset-0 z-[90] hidden items-center justify-center bg-black/70 p-4"><div class="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 space-y-4"><div class="flex justify-between"><div><h3 class="font-black text-lg">Hồ sơ xe</h3><p id="legal-editor-subtitle" class="text-xs text-slate-500"></p></div><button onclick="LegalModule.closeEditor()" class="text-2xl">&times;</button></div><div class="grid grid-cols-2 gap-3"><select id="legal-editor-type" onchange="LegalModule.changeType(this.value)" class="rounded border p-2 text-sm"></select><input id="legal-editor-expiry" type="date" class="rounded border p-2 text-sm" title="Ngày hết hạn"></div><div id="legal-editor-fields" class="grid grid-cols-1 sm:grid-cols-2 gap-3"></div><label class="block text-xs font-semibold">Hồ sơ PDF / ảnh (tối đa 1 MB)<input id="legal-editor-file" type="file" accept="application/pdf,image/*" class="mt-1 block w-full rounded border p-2"></label><div id="legal-editor-existing" class="text-xs"></div><label class="block text-xs font-semibold">Loại thao tác<select id="legal-editor-action" class="mt-1 block w-full rounded border p-2"><option value="update">Cập nhật thông tin · ghi đè chi phí lần này</option><option value="renewal">Gia hạn · cộng thêm chi phí mới</option></select></label><div class="flex justify-end gap-2"><button onclick="LegalModule.closeEditor()" class="rounded bg-slate-100 px-4 py-2">Hủy</button><button onclick="LegalModule.saveEditor()" class="rounded bg-red-600 px-4 py-2 font-bold text-white">Lưu hồ sơ</button></div><div id="legal-editor-history" class="border-t pt-3 text-xs"></div></div></div>`;
    document.getElementById('legal-station').innerHTML = '<option value="ALL">Tất cả trạm</option>' + (db.stations||[]).filter(s=>s.type==='Trạm bê tông').map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    document.getElementById('legal-type').innerHTML = '<option value="ALL">Tất cả loại xe</option>' + [...new Set(vehicles().map(v=>v.type))].map(t=>`<option>${esc(t)}</option>`).join('');
    document.getElementById('legal-editor-type').innerHTML = TYPES.map(t=>`<option value="${t.id}">${t.name}</option>`).join('');
  }
  function setFilter(key,value) { state[key]=value; render(); }
  function setCardFilter(value) {
    state.cardFilter=value;state.search='';state.vehicleType='ALL';state.status='ALL';
    document.getElementById('legal-search').value='';
    document.getElementById('legal-type').value='ALL';
    document.getElementById('legal-status').value='ALL';
    render();
  }
  function render() {
    const all=vehicles(), stationVehicles=state.station==='ALL'?all:all.filter(v=>v.stationId===state.station), filtered=stationVehicles.filter(v=>(state.vehicleType==='ALL'||v.type===state.vehicleType)&&(!state.search||`${v.id} ${v.plate} ${v.stationId}`.toLowerCase().includes(state.search.toLowerCase())));
    const bucket=v=>TYPES.map(t=>status(latest(v.id,t.id)));
    const complete=stationVehicles.filter(v=>matchesCard(v,'complete')).length;
    const expired=stationVehicles.filter(v=>matchesCard(v,'expired')).length;
    const soon=stationVehicles.filter(v=>matchesCard(v,'soon')).length;
    const missing=stationVehicles.filter(v=>matchesCard(v,'missing')).length;
    const card=(key,label,n)=>`<button type="button" onclick="LegalModule.setCardFilter('${key}')" aria-pressed="${state.cardFilter===key}" class="rounded-lg border p-3 text-left transition hover:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400 ${state.cardFilter===key?'border-red-500 bg-red-50':'bg-slate-50'}"><span class="block text-[11px] text-slate-500">${label}</span><span class="block text-2xl font-black">${n}</span></button>`;
    document.getElementById('legal-kpis').innerHTML=card('all','Tổng số xe',stationVehicles.length)+card('complete','Đầy đủ, còn hạn',complete)+card('soon','Sắp hết hạn',soon)+card('expired','Quá hạn',expired)+card('missing','Thiếu hồ sơ',missing);
    document.getElementById('legal-groups').innerHTML=TYPES.map(t=>card(`type:${t.id}`,t.name,`${stationVehicles.filter(v=>!!latest(v.id,t.id)).length}/${stationVehicles.length}`)).join('');
    const visible=filtered.filter(v=>matchesCard(v,state.cardFilter)&&(state.status==='ALL'||bucket(v).includes(state.status))).sort((a,b)=>{const x=recommendation(a),y=recommendation(b);return x.rank-y.rank||(x.days??Infinity)-(y.days??Infinity)||a.id.localeCompare(b.id)});
    document.getElementById('legal-grid').innerHTML=visible.map(v=>{const suggested=recommendation(v);return `<tr class="border-t hover:bg-slate-50"><td class="p-3 font-semibold">${esc(v.plate||v.name)}<span class="block text-slate-500">${esc(v.id)} · ${esc(db.stations.find(s=>s.id===v.stationId)?.name||v.stationId)}</span></td>${TYPES.map(t=>{const r=latest(v.id,t.id),due=formatDate(r?.expiryDate);return `<td class="p-3"><button onclick="LegalModule.openEditor('${esc(v.id)}','${t.id}')" title="Mở hồ sơ ${t.name}">${due?`<span class="mb-1 block text-[11px] text-slate-500">Đến hạn: ${esc(due)}</span>`:''}${pill(r)}</button>${t.id==='gps'?`<span class="block text-[10px] text-slate-500">${esc(r?.gpsConnection||'Chưa kết nối')}</span>`:''}</td>`}).join('')}<td class="p-3"><button onclick="LegalModule.openRenewal('${esc(v.id)}','${suggested.type.id}')" title="Đề xuất gia hạn ${esc(suggested.type.name)} · ${esc(suggested.label)}" class="rounded bg-red-600 px-2 py-1 font-bold text-white">Gia hạn</button></td></tr>`}).join('')||'<tr><td colspan="7" class="p-8 text-center text-slate-500">Không có xe phù hợp.</td></tr>';
    document.getElementById('legal-count').textContent=`Hiển thị ${visible.length}/${stationVehicles.length} xe${state.station==='ALL'?'':` thuộc ${db.stations.find(s=>s.id===state.station)?.name||state.station}`}.`;
    renderCosts();
  }
  function renderCosts() {
    const rows=new Map(), totals=new Map(TYPES.map(type=>[type.id,0]));
    const events=new Map();
    state.records.forEach(r=>{
      const key=r.costEventId||`${r.assetId}|${r.type}|${r.expiryDate||r.id}`;
      const prior=events.get(key);
      if(!prior||String(r.createdAt)>String(prior.createdAt))events.set(key,r);
    });
    events.forEach(r=>{
      const asset=(db.equipment||[]).find(v=>v.id===r.assetId);if(!asset)return;
      if(r.fields?.cost===''||r.fields?.cost==null)return;
      const date=r.fields.issueDate||r.createdAt?.slice(0,10)||'';if(!date)return;
      const period=state.period==='year'?date.slice(0,4):state.period==='quarter'?`${date.slice(0,4)} Q${Math.floor((Number(date.slice(5,7))-1)/3)+1}`:date.slice(0,7);
      const costStation=r.stationAtUpdate||asset.stationId;
      if(state.station!=='ALL'&&costStation!==state.station)return;
      const group=state.group==='asset'?`${asset.id} · ${asset.plate||asset.name}`:db.stations.find(s=>s.id===costStation)?.name||costStation;
      const cost=Number(r.fields.cost);if(!Number.isFinite(cost))return;
      totals.set(r.type,(totals.get(r.type)||0)+cost);
      const key=`${period}|${group}|${r.type}`;rows.set(key,(rows.get(key)||0)+cost);
    });
    const grandTotal=[...totals.values()].reduce((sum,cost)=>sum+cost,0);
    const costCard=(label,cost,highlight=false)=>`<div class="rounded-lg border p-3 ${highlight?'border-red-300 bg-red-50':'bg-slate-50'}"><p class="text-[11px] text-slate-500">${label}</p><p class="break-words text-base font-black tabular-nums">${cost.toLocaleString('vi-VN')} đ</p></div>`;
    document.getElementById('legal-cost-summary').innerHTML=costCard('Tổng chi phí',grandTotal,true)+TYPES.map(type=>costCard(type.name,totals.get(type.id)||0)).join('');
    document.getElementById('legal-costs').innerHTML=rows.size?`<table class="w-full"><thead><tr class="bg-slate-100"><th class="p-2 text-left">Kỳ</th><th class="p-2 text-left">${state.group==='asset'?'Xe':'Trạm'}</th><th class="p-2 text-left">Loại hồ sơ</th><th class="p-2 text-right">Chi phí</th></tr></thead><tbody>${[...rows].sort().map(([key,cost])=>{const [period,group,type]=key.split('|');return `<tr class="border-t"><td class="p-2">${esc(period)}</td><td class="p-2">${esc(group)}</td><td class="p-2">${esc(typeOf(type)?.name||type)}</td><td class="p-2 text-right">${cost.toLocaleString('vi-VN')} đ</td></tr>`}).join('')}</tbody><tfoot><tr class="border-t-2 border-slate-300 bg-slate-100 font-bold"><th colspan="3" class="p-2 text-left">Tổng chi phí</th><th class="p-2 text-right">${grandTotal.toLocaleString('vi-VN')} đ</th></tr></tfoot></table>`:'<p class="text-slate-500">Chưa có chi phí hồ sơ thực tế.</p>';
  }
  function canEdit(asset) { return window.EquipmentIntegrity ? window.EquipmentIntegrity.canEdit(asset) : currentUserRole==='Giám Đốc Trạm'; }
  function openEditor(assetId,type='registration') {
    const asset=vehicles().find(v=>v.id===assetId);if(!asset)return;
    state.selectedAsset=assetId;state.selectedType=type;
    document.getElementById('legal-editor-subtitle').textContent=`${asset.id} · ${asset.plate||asset.name} · ${db.stations.find(s=>s.id===asset.stationId)?.name||asset.stationId}`;
    document.getElementById('legal-editor-type').value=type;
    document.getElementById('legal-editor-action').value='update';
    document.getElementById('legal-editor-file').value='';
    document.getElementById('legal-editor').classList.remove('hidden');document.getElementById('legal-editor').classList.add('flex');
    changeType(type);
  }
  function openRenewal(assetId,type) {
    openEditor(assetId,type);
    prepareRenewal();
  }
  function prepareRenewal() {
    document.getElementById('legal-editor-action').value='renewal';
    document.getElementById('legal-editor-expiry').value='';
    const issueDate=document.querySelector('[data-legal-field="issueDate"]');
    if(issueDate)issueDate.value=today();
    const cost=document.querySelector('[data-legal-field="cost"]');
    if(cost)cost.value='';
  }
  function changeType(type) {
    const renewalMode=document.getElementById('legal-editor-action').value==='renewal';
    state.selectedType=type;const asset=vehicles().find(v=>v.id===state.selectedAsset);const r=latest(state.selectedAsset,type);const config=typeOf(type);
    document.getElementById('legal-editor-expiry').value=r?.expiryDate||'';
    document.getElementById('legal-editor-fields').innerHTML=config.fields.map(([key,label,inputType])=>`<label class="text-xs font-semibold">${label}<input data-legal-field="${key}" type="${inputType||'text'}" value="${esc(r?.fields?.[key]||'')}" class="mt-1 block w-full rounded border p-2 font-normal"></label>`).join('')+(type==='gps'?`<label class="text-xs font-semibold">Trạng thái GPS<input value="${esc(r?.gpsConnection||'Chưa kết nối')}" readonly class="mt-1 block w-full rounded border bg-slate-100 p-2"></label><p class="text-xs text-slate-500">Trạng thái thực tế chỉ cập nhật từ API nhà cung cấp.</p>`:'');
    if(renewalMode)prepareRenewal();
    document.getElementById('legal-editor-existing').innerHTML=r?.attachment?`Tệp hiện tại: <button onclick="LegalModule.downloadAttachment('${esc(r.id)}')" class="text-blue-600 underline">${esc(r.attachment.name)}</button>`:'Chưa có tệp đính kèm';
    const history=state.records.filter(x=>x.assetId===state.selectedAsset&&x.type===type).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
    document.getElementById('legal-editor-history').innerHTML=`<h4 class="font-bold mb-2">Lịch sử hồ sơ (${history.length})</h4>`+history.map(x=>`<div class="border-t py-2">${esc(x.createdAt||'')} · ${esc(x.eventType==='renewal'?'Gia hạn':'Cập nhật')} · ${esc(x.updatedBy||'')} · ${esc(x.expiryDate||'Chưa có hạn')} · ${Number(x.fields?.cost||0).toLocaleString('vi-VN')} đ ${x.attachment?`· <button onclick="LegalModule.downloadAttachment('${esc(x.id)}')" class="text-blue-600 underline">${esc(x.attachment.name)}</button>`:''}</div>`).join('');
    document.querySelectorAll('#legal-editor input,#legal-editor select').forEach(el=>{if(el.id!=='legal-editor-type')el.disabled=!canEdit(asset)});
  }
  function closeEditor(){const el=document.getElementById('legal-editor');el.classList.add('hidden');el.classList.remove('flex')}
  function fileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,mime:file.type,data:reader.result});reader.onerror=reject;reader.readAsDataURL(file)})}
  async function saveEditor(){
    const asset=vehicles().find(v=>v.id===state.selectedAsset);if(!asset||!canEdit(asset))return alert('Tài khoản này chỉ có quyền xem hồ sơ.');
    const fields={};document.querySelectorAll('[data-legal-field]').forEach(input=>fields[input.dataset.legalField]=input.value.trim());
    const file=document.getElementById('legal-editor-file').files[0];if(file&&(file.size>1048576||!(/pdf|image/.test(file.type)||/\.(pdf|png|jpe?g|webp)$/i.test(file.name))))return alert('Chỉ nhận PDF hoặc ảnh tối đa 1 MB.');
    const previous=latest(asset.id,state.selectedType);
    let attachment=previous?.attachment||null;if(file)attachment=await fileData(file);
    const renewal=document.getElementById('legal-editor-action').value==='renewal';
    if(renewal&&!document.getElementById('legal-editor-expiry').value)return alert('Vui lòng nhập ngày hết hạn mới khi gia hạn.');
    const record={id:`LH-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,assetId:asset.id,stationAtUpdate:renewal||!previous?asset.stationId:(previous.stationAtUpdate||asset.stationId),type:state.selectedType,fields,expiryDate:document.getElementById('legal-editor-expiry').value,attachment,source:'Thực tế',active:true,supersedes:previous?.id||null,createdAt:new Date().toISOString(),updatedBy:document.getElementById('header-user-email')?.textContent||currentUserRole};
    record.eventType=renewal?'renewal':'update';
    record.costEventId=renewal||!previous?record.id:(previous.costEventId||`${previous.assetId}|${previous.type}|${previous.expiryDate||previous.id}`);
    if(previous){previous.active=false;previous.supersededAt=record.createdAt}state.records.unshift(record);
    try{save()}catch(error){state.records.shift();if(previous){previous.active=true;delete previous.supersededAt}return alert('Không lưu được hồ sơ. Bộ nhớ trình duyệt có thể đã đầy. Hãy dùng tệp nhỏ hơn.')}
    closeEditor();render();if(typeof showToast==='function')showToast(`Đã lưu ${typeOf(record.type).name} cho ${asset.plate||asset.id}.`);
    if(document.getElementById('modal-profile')&&!document.getElementById('modal-profile').classList.contains('hidden'))renderAssetProfile(asset);
  }
  function downloadAttachment(id){const r=state.records.find(x=>x.id===id);if(!r?.attachment)return;const a=document.createElement('a');a.href=r.attachment.data;a.download=r.attachment.name;a.click()}
  function renderAssetProfile(asset){
    const el=document.getElementById('mtab-legal');if(!el)return;
    if(!vehicles().some(v=>v.id===asset.id)){el.innerHTML='<p class="text-slate-500">Máy cố định không áp dụng hồ sơ pháp lý xe đường bộ.</p>';return}
    el.innerHTML=`<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${[['registration'],['liability'],['body'],['badge','gps']].map(group=>`<div class="rounded-lg border bg-slate-50 p-4 space-y-2">${group.map(type=>{const cfg=typeOf(type),r=latest(asset.id,type);return `<div><b>${cfg.name}</b><span class="ml-2">${pill(r)}</span><p class="text-xs text-slate-600">${r?.fields?.number?`Số: ${esc(r.fields.number)} · `:''}${r?.expiryDate?`Hết hạn: ${esc(r.expiryDate)}`:'Chưa có ngày hết hạn'}</p><button onclick="LegalModule.goTo('${esc(asset.id)}','${type}')" class="text-xs font-bold text-red-600 underline">Mở hồ sơ</button></div>`}).join('')}</div>`).join('')}</div>`;
  }
  function goTo(assetId,type){if(typeof closeEquipmentProfileModal==='function')closeEquipmentProfileModal();selectApp('equipment','Quản Lý Thiết Bị & Đội Xe');switchEquipmentSubTab('profiles');openEditor(assetId,type)}
  function openSettings(){if(currentUserRole!=='Giám Đốc Trạm')return alert('Chỉ quản trị viên được sửa ngưỡng.');const s=settings(),input=prompt('Ngưỡng cảnh báo (ngày): chuẩn bị, sắp hết hạn, ưu tiên, khẩn cấp',`${s.prepare},${s.soon},${s.urgent},${s.critical}`);if(input===null)return;const n=input.split(',').map(x=>Number(x.trim()));if(n.length!==4||n.some(x=>!Number.isInteger(x)||x<0)||!(n[0]>n[1]&&n[1]>n[2]&&n[2]>n[3]))return alert('Nhập 4 số nguyên giảm dần, ví dụ 60,30,15,7.');localStorage.setItem(SETTINGS,JSON.stringify({prepare:n[0],soon:n[1],urgent:n[2],critical:n[3]}));render()}
  const columns=['assetId','type','expiryDate','number','issuer','issueDate','cycle','liability','valuation','insuredAmount','benefits','deductible','claims','badgeType','deviceCode','imei','lastTransmission','cost'];
  function rowsForExport(){return state.records.filter(r=>r.active&&(state.station==='ALL'||(db.equipment||[]).find(v=>v.id===r.assetId)?.stationId===state.station)).map(r=>Object.fromEntries(columns.map(key=>[key,r[key]??r.fields?.[key]??''])))}
  function csvCell(v){return `"${String(v??'').replace(/"/g,'""')}"`}
  function download(name,data,mime){const url=URL.createObjectURL(new Blob([data],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const vietnameseNotes = [
    'Mã xe, ví dụ X001', 'Nhóm: registration / liability / body / badge / gps',
    'Ngày hết hạn YYYY-MM-DD', 'Số giấy chứng nhận / hợp đồng', 'Đơn vị cấp / công ty bảo hiểm',
    'Ngày cấp hoặc bắt đầu YYYY-MM-DD', 'Chu kỳ đăng kiểm (tháng)', 'Mức trách nhiệm TNDS (đ)',
    'Giá trị định giá xe (đ)', 'Số tiền bảo hiểm (đ)', 'Phạm vi, quyền lợi bảo hiểm',
    'Mức miễn thường (đ)', 'Lịch sử bồi thường', 'Loại phù hiệu vận tải',
    'Mã thiết bị GPS', 'Số IMEI GPS', 'Lần truyền GPS gần nhất YYYY-MM-DDTHH:mm', 'Chi phí hoặc phí (đ)'
  ];
  function exportFile(format){
    const rows=rowsForExport();
    const output=[columns,vietnameseNotes,...rows.map(record=>columns.map(key=>record[key]))];
    if(format==='csv'){
      download('ho-so-xe.csv','\uFEFF'+output.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
      return;
    }
    const xml=value=>esc(value).replace(/'/g,'&apos;');
    const table=output.map(row=>`<Row>${row.map(value=>`<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`).join('')}</Row>`).join('');
    download('ho-so-xe.xls',`<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Ho so xe"><Table>${table}</Table></Worksheet></Workbook>`,'application/vnd.ms-excel');
  }
  function parseCSV(text){const lines=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=!quoted;else if(c===','&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(Boolean))lines.push(row);row=[];cell=''}else cell+=c}row.push(cell);if(row.some(Boolean))lines.push(row);const header=lines.shift()||[];return lines.map(values=>Object.fromEntries(header.map((key,i)=>[key.replace(/^\uFEFF/,''),values[i]||''])))}
  async function importFile(input){
    const file=input.files[0];if(!file)return;
    try{
      const content=await file.text();let rows;
      if(file.name.toLowerCase().endsWith('.xls')){
        const xml=new DOMParser().parseFromString(content,'application/xml');
        if(xml.getElementsByTagName('parsererror').length)throw Error('Excel XML không hợp lệ');
        const table=[...xml.getElementsByTagNameNS('*','Row')].map(row=>[...row.getElementsByTagNameNS('*','Cell')].map(cell=>cell.textContent||''));
        const headers=table.shift()||[];
        rows=table.map(row=>Object.fromEntries(headers.map((header,index)=>[header,row[index]||''])));
      }else rows=parseCSV(content);
      let count=0,skipped=0;
      for(const row of rows){
        if(row.assetId===vietnameseNotes[0])continue;
        if(row.source==='Mô phỏng'){skipped++;continue}
        const asset=vehicles().find(vehicle=>vehicle.id===row.assetId);
        if(!asset||!typeOf(row.type)||!canEdit(asset)){skipped++;continue}
        const previous=latest(asset.id,row.type);
        if(previous){previous.active=false;previous.supersededAt=new Date().toISOString()}
        state.records.unshift({
          id:`LH-IMPORT-${Date.now()}-${count}`,assetId:asset.id,stationAtUpdate:asset.stationId,type:row.type,
          fields:Object.fromEntries(columns.filter(key=>!['assetId','type','expiryDate'].includes(key)).map(key=>[key,row[key]||''])),
          expiryDate:row.expiryDate||'',attachment:previous?.attachment||null,source:'Thực tế',active:true,
          supersedes:previous?.id||null,createdAt:new Date().toISOString(),updatedBy:'Nhập hàng loạt'
        });
        count++;
      }
      save();render();alert(`Đã nhập ${count} hồ sơ, bỏ qua ${skipped} dòng không khớp mã xe hoặc loại.`)
    }catch(error){alert(`Không đọc được tệp: ${error.message}`)}
    finally{input.value=''}
  }
  function configureGps(){
    if(currentUserRole!=='Giám Đốc Trạm')return alert('Chỉ quản trị viên được cấu hình API GPS.');
    const current=localStorage.getItem('beton_gps_api_url')||'';
    const value=prompt('URL API GPS. Ứng dụng gọi GET ?equipmentId=MÃ_XE và chờ JSON {status,lastTransmission}. Để trống nếu chưa tích hợp.',current);
    if(value===null)return;
    if(value.trim()&&!/^https?:\/\//i.test(value.trim()))return alert('URL phải bắt đầu bằng http:// hoặc https://.');
    localStorage.setItem('beton_gps_api_url',value.trim());alert(value.trim()?'Đã lưu URL API GPS. Dùng “Làm mới GPS từ API” để nhận trạng thái.':'Đã xóa cấu hình API GPS.');
  }
  function dispatchCheck(assetId){
    const required=['registration','liability','badge'];
    const expired=required.filter(type=>status(latest(assetId,type))==='Quá hạn').map(type=>typeOf(type).name);
    const missing=required.filter(type=>status(latest(assetId,type))==='Thiếu hồ sơ').map(type=>typeOf(type).name);
    return {allowed:expired.length===0&&missing.length===0,expired,missing};
  }
  async function refreshGps(){
    const url=localStorage.getItem('beton_gps_api_url');if(!url)return alert('Chưa cấu hình API GPS. Trạng thái vẫn là Chưa kết nối.');
    let updated=0,failed=0;
    const all=vehicles();
    for(let i=0;i<all.length;i+=8){
      await Promise.all(all.slice(i,i+8).map(async asset=>{
        const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);
        try{
          const join=url.includes('?')?'&':'?';const response=await fetch(`${url}${join}equipmentId=${encodeURIComponent(asset.id)}`,{signal:controller.signal});
          if(!response.ok)throw Error(String(response.status));const data=await response.json();
          let record=latest(asset.id,'gps');if(!record){record={id:`GPS-${asset.id}-${Date.now()}`,assetId:asset.id,type:'gps',fields:{},expiryDate:'',attachment:null,source:'API GPS',active:true,createdAt:new Date().toISOString(),updatedBy:'API GPS'};state.records.unshift(record)}
          record.gpsConnection=String(data.status||'Chưa kết nối');record.fields.lastTransmission=String(data.lastTransmission||'');record.gpsCheckedAt=new Date().toISOString();updated++;
        }catch{failed++}finally{clearTimeout(timeout)}
      }));
    }
    save();render();alert(`GPS: cập nhật ${updated} xe; ${failed} xe chưa nhận được dữ liệu API.`);
  }
  function init(){bootstrap();buildUI();render();if(typeof window.renderFleet==='function')window.renderFleet()}
  window.LegalModule={init,render,renderAssetProfile,goTo,openEditor,openRenewal,catalogWarnings,changeType,closeEditor,saveEditor,downloadAttachment,openSettings,setFilter,setCardFilter,exportFile,importFile,configureGps,refreshGps,dispatchCheck};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
