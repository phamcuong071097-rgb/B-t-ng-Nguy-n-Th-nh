// Quy tắc nghiệp vụ thuần cho Bảo dưỡng & Sửa chữa. Không tạo dữ liệu giả.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MaintenanceCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAY = 86400000;
  const number = value => value === '' || value == null ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  function parseVnMoney(value) {
    if(typeof value==='number')return Number.isFinite(value)?value:null;
    const raw=String(value??'').trim().replace(/[\sđ₫]/gi,'');
    if(!raw||!/^\d+(,\d{1,2})?$|^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw))return null;
    const parsed=Number(raw.replace(/\./g,'').replace(',','.'));
    return Number.isFinite(parsed)?parsed:null;
  }
  const formatVnMoney = value => Number(value||0).toLocaleString('vi-VN',{maximumFractionDigits:2});
  function parseVnQuantity(value) {
    const raw=String(value??'').trim();
    if(!/^\d+([,.]\d+)?$/.test(raw))return null;
    return Number(raw.replace(',','.'));
  }
  const day = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? Date.parse(value + 'T00:00:00Z') : NaN;
  const iso = value => new Date(value).toISOString().slice(0, 10);
  function addDays(value, count) {
    const start = day(value);
    return Number.isFinite(start) && Number.isFinite(number(count)) ? iso(start + Number(count) * DAY) : null;
  }
  function addMonths(value, months) {
    if (!Number.isFinite(day(value)) || !Number.isInteger(number(months)) || Number(months) < 0) return null;
    const [year,month,date] = value.split('-').map(Number);
    const first = new Date(Date.UTC(year,month - 1 + Number(months),1));
    const last = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    return iso(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(date,last)));
  }
  function downtimeDays(startDate,endDate) {
    const start=day(startDate),end=day(endDate);
    return Number.isFinite(start) && Number.isFinite(end) && end>=start ? Math.round((end-start)/DAY)+1 : null;
  }
  function repairLineTotal(line) {
    const price=typeof line?.price==='string'?parseVnMoney(line.price):number(line?.price),qty=typeof line?.qty==='string'?parseVnQuantity(line.qty):number(line?.qty),taxRate=(typeof line?.taxRate==='string'?parseVnQuantity(line.taxRate):number(line?.taxRate))??0;
    if(price==null||qty==null||price<0||qty<=0||taxRate<0||taxRate>100)return null;
    const base=Math.round(price*qty),tax=line?.taxAmount==null?Math.round(base*taxRate/100):(typeof line.taxAmount==='string'?parseVnMoney(line.taxAmount):number(line.taxAmount));
    return tax==null||tax<0?null:base+tax;
  }
  function suggestedTax(line) {
    const price=typeof line?.price==='string'?parseVnMoney(line.price):number(line?.price),qty=typeof line?.qty==='string'?parseVnQuantity(line.qty):number(line?.qty),rate=(typeof line?.taxRate==='string'?parseVnQuantity(line.taxRate):number(line?.taxRate))??0;
    return price==null||qty==null||qty<=0||rate<0||rate>100?null:Math.round(Math.round(price*qty)*rate/100);
  }
  function calculateDue(plan, baseline, reading = {}, asOf = iso(Date.now())) {
    const cycleKm = number(plan?.cycleKm) || 0;
    const cycleHours = number(plan?.cycleHours) || 0;
    const cycleDays = number(plan?.cycleDays) || 0;
    if (!plan || !baseline || !(cycleKm || cycleHours || cycleDays)) return { level: 'unknown', reason: 'Chưa có kế hoạch hoặc mốc ban đầu', nextKm: null, nextHours: null, nextDate: null, remainingKm: null, remainingHours: null, remainingDays: null };
    const lastKm = number(baseline.lastKm), lastHours = number(baseline.lastHours);
    const currentKm = number(reading.km), currentHours = number(reading.hours);
    const nextKm = cycleKm && lastKm != null ? lastKm + cycleKm : null;
    const nextHours = cycleHours && lastHours != null ? lastHours + cycleHours : null;
    const nextDate = cycleDays ? addDays(baseline.lastDate, cycleDays) : null;
    const remainingKm = nextKm != null && currentKm != null ? nextKm - currentKm : null;
    const remainingHours = nextHours != null && currentHours != null ? nextHours - currentHours : null;
    const remainingDays = nextDate && Number.isFinite(day(asOf)) ? Math.round((day(nextDate) - day(asOf)) / DAY) : null;
    const configured = [cycleKm, cycleHours, cycleDays].filter(Boolean).length;
    const available = [remainingKm, remainingHours, remainingDays].filter(value => value != null).length;
    const remaining = [remainingKm, remainingHours, remainingDays].filter(value => value != null);
    let level = available !== configured ? 'unknown' : remaining.some(value => value < 0) ? 'overdue' :
      (remainingKm != null && remainingKm <= (number(plan.warningKm) ?? 500)) ||
      (remainingHours != null && remainingHours <= (number(plan.warningHours) ?? 20)) ||
      (remainingDays != null && remainingDays <= (number(plan.warningDays) ?? 7)) ? 'soon' : 'normal';
    return { level, reason: level === 'unknown' ? 'Thiếu chỉ số hoặc mốc ban đầu' : '', nextKm, nextHours, nextDate, remainingKm, remainingHours, remainingDays };
  }
  function acceptReading(previous, incoming) {
    const accepted = { ...previous }, anomalies = [];
    for (const field of ['km', 'hours']) {
      const oldValue = number(previous?.[field]), newValue = number(incoming?.[field]);
      if (newValue == null) continue;
      if (newValue < 0 || (oldValue != null && newValue < oldValue)) anomalies.push({ field, oldValue, newValue, reason: 'Chỉ số mới nhỏ hơn chỉ số đang lưu' });
      else accepted[field] = newValue;
    }
    return { accepted, anomalies };
  }
  function tireDistance(events, currentKm) {
    const ordered = [...events].filter(event => event.km != null && !event.deletedAt).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt).localeCompare(String(b.createdAt)));
    let total = 0, installedAt = null;
    for (const event of ordered) {
      if (event.action === 'install' || event.action === 'replace') installedAt = Number(event.km);
      if ((event.action === 'remove' || event.action === 'replace') && installedAt != null) { total += Math.max(0, Number(event.km) - installedAt); installedAt = event.action === 'replace' ? Number(event.km) : null; }
    }
    if (installedAt != null && number(currentKm) != null) total += Math.max(0, Number(currentKm) - installedAt);
    return total;
  }
  function costTotals(state, from = '', to = '', stationId = 'ALL', assetIds = null) {
    const totals = { maintenance: 0, repair: 0, tire: 0, total: 0 };
    const inRange = row => !row.deletedAt && (!from || row.date >= from) && (!to || row.date <= to) && (stationId === 'ALL' || row.stationId === stationId) && (!assetIds || assetIds.has(row.assetId));
    for (const row of state.workOrders || []) if (row.status === 'Hoàn thành' && inRange({ ...row, date: row.completedAt?.slice(0, 10) || row.date })) totals.maintenance += Number(row.actualCost) || 0;
    for (const row of state.repairRequests || []) if (row.status === 'Hoàn thành' && inRange({ ...row, date: row.completedAt?.slice(0, 10) || row.date })) totals.repair += Number(row.actualCost) || 0;
    for (const row of state.tireEvents || []) if (inRange(row)) totals.tire += Number(row.cost) || 0;
    totals.total = totals.maintenance + totals.repair + totals.tire;
    return totals;
  }
  function parseCSV(content) {
    const rows = []; let row = [], cell = '', quoted = false;
    const text = String(content || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = !quoted;
      else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
      else if ((char === '\r' || char === '\n') && !quoted) { if (char === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(value => value !== '')) rows.push(row); row = []; cell = ''; }
      else cell += char;
    }
    row.push(cell); if (row.some(value => value !== '')) rows.push(row);
    const headers = rows.shift() || [];
    return rows.map(values => Object.fromEntries(headers.map((header, index) => [header.trim(), (values[index] || '').trim()])));
  }
  const csvCell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  function toCSV(headers, rows) { return '\uFEFF' + [headers, ...rows.map(row => headers.map(key => row[key] ?? ''))].map(row => row.map(csvCell).join(',')).join('\r\n'); }
  function mergeStates(local, remote) {
    const collections=['plans','boms','baselines','readings','anomalies','workOrders','repairRequests','paymentRequests','tires','tireEvents','alerts','audit'];
    const merged={version:2,settings:{...(remote.settings||{}),...(local.settings||{})},legacyLogs:[]};
    let duplicates=0,conflicts=0;
    for(const key of collections) {
      const byId=new Map();
      for(const row of remote[key]||[]) if(row?.id)byId.set(row.id,row);
      for(const row of local[key]||[]) {
        if(!row?.id)continue;
        const prior=byId.get(row.id);
        if(prior){duplicates++;if(JSON.stringify(prior)!==JSON.stringify(row))conflicts++}
        const localTime=String(row.updatedAt||row.createdAt||''),remoteTime=String(prior?.updatedAt||prior?.createdAt||'');
        if(!prior||localTime>=remoteTime)byId.set(row.id,row);
      }
      merged[key]=[...byId.values()];
    }
    const logs=new Set();
    for(const row of [...(remote.legacyLogs||[]),...(local.legacyLogs||[])]){const json=JSON.stringify(row);if(!logs.has(json)){logs.add(json);merged.legacyLogs.push(row)}}
    merged.legacyBomImports=[...new Set([...(remote.legacyBomImports||[]),...(local.legacyBomImports||[])])];
    if(local.maintenanceTrackingResetVersion===1||remote.maintenanceTrackingResetVersion===1){
      const old=remote.maintenanceTrackingReset||{},current=local.maintenanceTrackingReset||{};
      merged.maintenanceTrackingResetVersion=1;
      // A fresh migration must not revive an imported anchor removed before reset.
      const removedLegacy=[...(local.baselines||[]),...(remote.baselines||[])].filter(r=>r.deletedAt&&/^legacy-baseline-/.test(r.id||'')).map(r=>r.id);
      merged.maintenanceTrackingReset={at:[old.at||'',current.at||''].sort().at(-1),baselineIds:[...new Set([...(old.baselineIds||[]),...(current.baselineIds||[]),...removedLegacy])],completedOrderIds:[...new Set([...(old.completedOrderIds||[]),...(current.completedOrderIds||[])])]};
    }
    return {state:merged,duplicates,conflicts};
  }
  return { calculateDue, acceptReading, tireDistance, costTotals, parseCSV, toCSV, addDays, addMonths, downtimeDays, repairLineTotal, suggestedTax, parseVnMoney, formatVnMoney, parseVnQuantity, number, mergeStates };
});
