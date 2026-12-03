(function(root){
'use strict';

const Core = () => root.SalesOrdersCore || (typeof require === 'function' ? require('./sales_orders_core.js') : null);
const E = v => (root.ERPUtils?.escapeHtml ? root.ERPUtils.escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const N = x => Number(x) || 0;
const money = x => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(N(x)) + ' ₫';
const qty = x => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(N(x));
const fmtDate = x => /^\d{4}-\d{2}-\d{2}/.test(x || '') ? String(x).slice(0, 10).split('-').reverse().join('/') : '—';
const fmtDateTime = x => {
  const s = String(x || '');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return fmtDate(s.slice(0, 10)) + ' ' + s.slice(11, 16);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return fmtDate(s);
  return '—';
};

const pumpBaselines=new WeakMap();
const uiState = {
  saving: false,
  listError: '',
  orderNotice:'',
  mutationRevision:0,
  filters: {
    stationId: '',
    customerId: '',
    projectId: '',
    status: '',
    pourFrom: '',
    pourTo: '',
    orderNo: '',
    createdBy: '',
    grade: ''
  },
  serverOrders: null,
  loadingList: false,
  lastLoadedAt: 0,
  detail: null, // { order, attachments, audit, dispatches, deliveries }
  editor: null, // draft form state
  previewWarnings: null,
  pendingDispatchOrderNo: ''
};

function hasServerApi() {
  return typeof root.fetch === 'function' && typeof root.location === 'object' && /^http/i.test(root.location?.protocol || '');
}

function formatApiError(status,data={}){
 const message=data.error||'Thao tác thất bại (HTTP '+status+').';
 if(data.reason)return message+'\nLý do: '+data.reason+'\nBiện pháp: '+(data.remedy||'Tải lại trang và thử lại.');
 if(status===404&&/Không tìm thấy API|Cannot POST|Cannot GET/i.test(message))return message+'\nLý do: Backend đang chạy chưa có API mà giao diện mới gọi.\nBiện pháp: Chạy lại Chay-BTNT.cmd để khởi động đúng phiên bản máy chủ, sau đó Ctrl+F5. Dữ liệu nhập được giữ lại; không xóa cache/database.';
 return message;
}

async function apiReq(path, options = {}) {
  if (!hasServerApi()) throw Error('Chế độ offline không gọi được API máy chủ.');
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const r = await root.fetch('/api/sales/orders' + path, {
    ...options,
    headers,
    body: options.body !== undefined && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });
  let data = null;
  const ct = r.headers?.get?.('content-type') || '';
  if (ct.includes('application/json')) data = await r.json();
  else if (!r.ok) data = { error: await r.text() };
  if (!r.ok) throw Error(formatApiError(r.status,data||{}));
  return data;
}

function applySharedSyncFromServer(sharedSync, ctx) {
  if (!sharedSync || !sharedSync.value) return;
  uiState.mutationRevision++;
  if (root.SharedDataSync?.acceptRemote) {
    root.SharedDataSync.acceptRemote('beton_sales_module_v2', sharedSync.revision, sharedSync.value);
  }
  const db = ctx.db();
  for(const key of ['orders','quotes','dispatches','dispatchRows','deliveries'])if(Array.isArray(sharedSync.value[key])){ctx.d[key]||=[];ctx.d[key].splice(0,ctx.d[key].length,...sharedSync.value[key]);db[key]=ctx.d[key]}
  uiState.serverOrders=null;

}

function statusPill(status) {
  const styles = {
    'Nháp': 'bg-slate-100 text-slate-700',
    'Chờ duyệt': 'bg-amber-100 text-amber-800',
    'Chờ điều phối': 'bg-sky-100 text-sky-800',
    'Đang thực hiện': 'bg-indigo-100 text-indigo-800',
    'Hoàn thành': 'bg-emerald-100 text-emerald-800',
    'Tạm dừng': 'bg-orange-100 text-orange-800',
    'Đã hủy': 'bg-red-100 text-red-800'
  };
  return `<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles[status] || 'bg-slate-100 text-slate-700'}">${E(status || '—')}</span>`;
}

function progressBar(ordered, delivered, unit='m³') {
  const o = N(ordered), d = N(delivered), rem = Math.max(0, Math.round((o - d) * 100) / 100);
  const pct = o > 0 ? Math.min(100, Math.round((d / o) * 100)) : 0;
  return `<div class="min-w-[135px]">
    <div class="flex justify-between text-[11px] font-medium">
      <span>${qty(d)} / ${qty(o)} ${E(unit)}</span>
      <span class="text-slate-500">Còn ${qty(rem)}</span>
    </div>
    <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
      <div class="h-full rounded-full ${pct >= 100 ? 'bg-emerald-600' : pct > 0 ? 'bg-indigo-600' : 'bg-slate-400'}" style="width:${pct}%"></div>
    </div>
  </div>`;
}

function getAllNormalizedOrders(ctx) {
  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const source = Array.isArray(uiState.serverOrders) ? uiState.serverOrders : (ctx.d.orders || []);
  return source.map(o => core.normalizeOrder(o, data)).filter(Boolean);
}

function effectiveFilters(ctx) {
  let globalStation = '';
  try {
    if (typeof currentGlobalStation !== 'undefined' && currentGlobalStation !== 'ALL') globalStation = currentGlobalStation;
  } catch {}
  return {
    ...uiState.filters,
    stationId: uiState.filters.stationId || globalStation || '',
    search: ctx.search || ''
  };
}

function syncListFromServer(ctx, force = false) {
  if (!hasServerApi()) return;
  if (uiState.loadingList) return;
  if (!force && Date.now() - uiState.lastLoadedAt < 2500 && Array.isArray(uiState.serverOrders)) return;
  uiState.loadingList = true;
  const mutationRevision=uiState.mutationRevision;
  apiReq('')
    .then(res => {
      if(mutationRevision!==uiState.mutationRevision)return;
      uiState.listError='';
      uiState.serverOrders = res.items || [];
      uiState.lastLoadedAt = Date.now();
      const core = Core();
      const projected = uiState.serverOrders.map(core.projectToLegacyOrder);
      ctx.d.orders.splice(0, ctx.d.orders.length, ...projected);
      ctx.db().orders = ctx.d.orders;
      ctx.render();
    })
    .catch(error => {uiState.listError=error.message;ctx.render()})
    .finally(() => { uiState.loadingList = false; });
}

function canEditOrder(order, ctx) {
  if (!order) return ctx.canPermit('create');
  if (['Hoàn thành', 'Đã hủy'].includes(order.status)) return false;
  if (order.dispatchedTripCount > 0) return ctx.canPermit('edit') && ctx.canPermit('approve');
  return ctx.canPermit('edit');
}

function canCancelOrPause(order, ctx) {
  if (!order || ['Hoàn thành', 'Đã hủy'].includes(order.status)) return false;
  if (order.dispatchedTripCount > 0) return ctx.canPermit('edit') && ctx.canPermit('approve');
  return ctx.canPermit('edit');
}

function renderOrderQuickActions(o, ctx) {
  const btns = [];
  btns.push(`<button type="button" data-ord-act="detail" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Chi tiết</button>`);
  if (canEditOrder(o, ctx)) {
    btns.push(`<button type="button" data-ord-act="edit" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50">Sửa</button>`);
  }
  if ((['Nháp','Chờ duyệt'].includes(o.status)||o.status==='Chờ điều phối'&&!o.approvedAt&&!o.dispatchedTripCount) && ctx.canPermit('approve')) {
    btns.push(`<button type="button" data-ord-act="approve" data-id="${E(o.id)}" class="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700">Duyệt</button>`);
  }
  if (o.approvedAt && ['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.totalRemainingM3 > 0) {
    btns.push(`<button type="button" data-ord-act="go-dispatch" data-id="${E(o.orderNo)}" class="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700">Điều phối</button>`);
  }
  btns.push(`<button type="button" data-ord-act="copy" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Sao chép</button>`);
  btns.push(`<button type="button" data-ord-act="print" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">In/PDF</button>`);
  return `<div class="flex flex-wrap gap-1">${btns.join('')}</div>`;
}

function orderProgress(order) {
 const units=new Map();for(const line of order.lines||[]){const unit=line.unit||'m³',v=units.get(unit)||{ordered:0,delivered:0};v.ordered+=N(line.orderedM3);v.delivered+=N(line.deliveredM3);units.set(unit,v)}
 return [...units].map(([unit,v])=>progressBar(v.ordered,v.delivered,unit)).join('');
}

function renderOrderRowCompact(o, ctx, showHierarchyCols = false) {
  const data = { ...ctx.db(), ...ctx.d };
  const cust = (data.customers || []).find(c => c.code === o.customerId)?.name || o.customerId;
  const proj = (data.projects || []).find(p => p.code === o.projectId)?.name || o.projectId;
  const stName = ctx.stations().find(s => s.id === o.stationId)?.name || o.stationId;
  const firstPour = (o.lines || []).map(l => l.plannedPourAt).filter(Boolean).sort()[0] || '';
  const gradesSummary = [...new Set((o.lines || []).map(l => l.itemName || l.gradeLabel || l.grade).filter(Boolean))].join(', ');
  const quoteTag = (o.priceSheetId||o.quoteId)
    ? `<span class="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">BG: ${E(o.priceSheetId||o.quoteId)}</span>`
    : '';
  const warnBadges = [
    o.debtWarning?.hasWarning ? `<span title="${E((o.debtWarning.messages || []).join(' '))}" class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Công nợ</span>` : '',
    o.capacityWarning?.hasWarning ? `<span title="${E((o.capacityWarning.messages || []).join(' '))}" class="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800">Công suất</span>` : '',
    o.dispatchedTripCount > 0 ? `<span class="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">${o.dispatchedTripCount} chuyến</span>` : ''
  ].filter(Boolean).join(' ');

  return `<tr class="border-t hover:bg-slate-50">
    <td class="p-2.5 align-top">
      <button type="button" data-ord-act="detail" data-id="${E(o.id)}" class="font-mono text-xs font-bold text-red-700 hover:underline">${E(o.orderNo)}</button>
      <div class="mt-0.5 flex flex-wrap gap-1">${quoteTag} ${warnBadges}</div>
      <div class="mt-0.5 text-[10px] text-slate-400">Tạo: ${fmtDate(o.orderDate)} · ${E(o.createdBy || o.salesOwner || '—')}</div>
    </td>
    ${showHierarchyCols ? `<td class="p-2.5 align-top text-xs">${E(stName)}</td><td class="p-2.5 align-top text-xs"><div class="font-semibold">${E(cust)}</div><div class="text-[11px] text-slate-500">${E(proj)}</div></td>` : ''}
    <td class="p-2.5 align-top text-xs">
      <div class="font-semibold text-slate-800">${E(gradesSummary || '—')}</div>
      <div class="text-[11px] text-slate-500">${(o.lines || []).length} dòng vật tư</div>
    </td>
    <td class="p-2.5 align-top font-mono text-xs">${fmtDateTime(firstPour)}</td>
    <td class="p-2.5 align-top">${orderProgress(o)}</td>
    <td class="p-2.5 align-top text-right text-xs">
      <div class="font-bold text-slate-900">${money(o.totalAmount)}</div>
      <div class="text-[10px] text-slate-500">Chưa VAT: ${money(o.subtotalExVat)}</div>
    </td>
    <td class="p-2.5 align-top">${statusPill(o.status)}</td>
    <td class="p-2.5 align-top">${renderOrderQuickActions(o, ctx)}</td>
  </tr>`;
}

function renderFlatView(items, ctx) {
  if (!items.length) {
    return `<div class="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">Không có đơn đặt hàng nào khớp bộ lọc hiện tại.</div>`;
  }
  return `<div class="overflow-x-auto rounded-xl border bg-white shadow-sm">
    <table class="min-w-full text-left text-xs">
      <thead class="bg-slate-100 text-slate-600"><tr>
        <th class="p-2.5">Mã đơn / Nguồn</th>
        <th class="p-2.5">Trạm cấp</th>
        <th class="p-2.5">Khách hàng / Công trình</th>
        <th class="p-2.5">Vật tư</th>
        <th class="p-2.5">Thời gian giao hàng</th>
        <th class="p-2.5">Tiến độ (Đặt / Giao / Còn)</th>
        <th class="p-2.5 text-right">Tổng giá trị</th>
        <th class="p-2.5">Trạng thái</th>
        <th class="p-2.5">Thao tác</th>
      </tr></thead>
      <tbody>${items.map(o => renderOrderRowCompact(o, ctx, true)).join('')}</tbody>
    </table>
  </div>`;
}

function renderOrdersView(ctx) {
  syncListFromServer(ctx, false);
  const data = { ...ctx.db(), ...ctx.d }, f=effectiveFilters(ctx);
  const items=Core().filterOrders(getAllNormalizedOrders(ctx),f,data),allForCards=Core().filterOrders(getAllNormalizedOrders(ctx),{...f,status:''},data);
  const customers=ctx.d.customers||[], projects=(ctx.d.projects||[]).filter(p=>!f.customerId||p.customerId===f.customerId);
  const select=(label,key,rows,value,name)=>`<label class="block text-xs font-semibold">${label}<select data-ord-filter="${key}" class="mt-1 w-full rounded border p-2 text-sm"><option value="">Tất cả</option>${rows.map(x=>`<option value="${E(value(x))}" ${f[key]===value(x)?'selected':''}>${E(name(x))}</option>`).join('')}</select></label>`;
  const statusCards=[['Nháp','Nháp'],['Chờ duyệt','Chờ duyệt'],['Chờ điều phối','Chờ điều phối'],['Hoàn thành','Hoàn thành']].map(([status,label])=>`<button type="button" data-ord-filter-status="${E(status)}" aria-pressed="${f.status===status}" class="rounded-xl border bg-white p-4 text-left ${f.status===status?'border-red-600':''}"><span class="text-xs text-slate-500">${label}</span><b class="mt-1 block text-xl">${allForCards.filter(o=>o.status===status).length}</b></button>`).join('');
  return `<div class="space-y-4"><div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-lg font-black">Đơn đặt hàng</h2><p class="text-xs text-slate-500">${items.length} đơn · Tổng giá trị ${money(items.reduce((n,o)=>n+o.totalAmount,0))}</p></div><div class="flex gap-2"><button type="button" data-act="export" class="rounded border bg-white px-2 py-1 text-xs font-semibold">Xuất CSV</button>${ctx.canPermit('create')?'<button type="button" data-ord-act="new" class="rounded bg-red-600 px-3 py-2 text-xs font-bold text-white">Tạo đơn đặt hàng</button>':''}</div></div>
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">${statusCards}</div>${uiState.orderNotice?`<p role="status" class="rounded bg-emerald-50 p-3 text-sm">${E(uiState.orderNotice)}</p>`:''}
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">${select('Khách hàng','customerId',customers,x=>x.code,x=>x.name)}${select('Công trình','projectId',projects,x=>x.code,x=>x.name)}${select('Trạng thái','status',Core().ORDER_STATUSES,x=>x,x=>x)}${select('Trạm cấp','stationId',ctx.stations(),x=>x.id,x=>x.name)}
  <label class="block text-xs font-semibold">Giao từ ngày<input type="date" data-ord-filter="pourFrom" value="${E(f.pourFrom)}" class="mt-1 w-full rounded border p-2 text-sm"></label><label class="block text-xs font-semibold">Đến ngày<input type="date" data-ord-filter="pourTo" value="${E(f.pourTo)}" class="mt-1 w-full rounded border p-2 text-sm"></label><label class="block text-xs font-semibold">Mã đơn<input data-ord-filter="orderNo" value="${E(f.orderNo)}" class="mt-1 w-full rounded border p-2 text-sm"></label><div class="flex items-end"><button type="button" data-ord-act="reset-filters" class="rounded border px-3 py-2 text-xs">Xóa bộ lọc</button></div></div>
  ${uiState.listError?`<p role="alert" class="whitespace-pre-line rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">${E(uiState.listError)} <button type="button" data-ord-act="retry" class="underline">Thử lại</button></p>`:''}
  ${renderFlatView(items,ctx)}</div>`;
}

function defaultLine(ctx, overrides = {}) {
  const core = Core();
  const vat = ctx.d.settings?.vatRate !== undefined && ctx.d.settings?.vatRate !== '' ? Number(ctx.d.settings.vatRate) : 10;
  return {
    id: 'TMP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    structureItem: 'Vật tư',
    itemCode:'',itemName:'',unit:'m³',
    grade: '',
    gradeLabel: '',
    slump: '12±2',
    additive: '',
    specialRequirements: '',
    orderedM3: 1,
    deliveredM3: 0,
    quoteUnitPrice: null,
    unitPrice: '',
    pumpPriceM3: 0,
    vatRate: Number.isFinite(vat) ? vat : 10,
    plannedPourAt: core.nowVNISO(new Date(Date.now()+3600000)),
    pourMethod: 'Đổ trực tiếp',
    pourLocation: '',
    siteRoadAccess: '',
    siteWeightLimit: '',
    siteBanHours: '',
    note: '',
    ...overrides
  };
}

function eligiblePriceSheets(ctx,editor){
 const project=(ctx.d.projects||[]).find(p=>p.code===editor.projectId);
 return root.SalesPricing?.matchingSheets(ctx.d.priceList||[],{stationId:editor.stationId,customerId:editor.customerId,projectId:editor.projectId,day:(editor.plannedDeliveryAt||editor.lines?.[0]?.plannedPourAt||Core().todayVN()).slice(0,10),ward:project?.ward,province:project?.province})||[];
}
function taxSummary(lines){return Core().computeTotals(lines).vatBreakdown.map(x=>`<p>VAT ${qty(x.rate)}%: <b>${money(x.amount)}</b></p>`).join('')}
function orderTotalsHTML(lines){const totals=Core().computeTotals(lines);return `<p>Thành tiền chưa VAT: <b>${money(totals.subtotalExVat)}</b></p>${taxSummary(lines)}<p class="font-bold">Tổng cộng: ${money(totals.totalAmount)}</p><p class="text-xs text-slate-500">${money(totals.subtotalExVat)} + ${money(totals.vatAmount)} VAT = ${money(totals.totalAmount)}</p>`}
function nextLocalOrderNo(orders){let last=0;for(const o of orders)if(/^SO-\d{8}$/.test(o.orderNo||''))last=Math.max(last,Number(o.orderNo.slice(3)));return 'SO-'+String(last+1).padStart(8,'0')}

function orderMaterials(ctx, editor) {
 const data=ctx.db(), items=new Map(), add=x=>{if(x.itemName)items.set(x.itemName.toLocaleLowerCase('vi'),x)};
 for(const g of data.concreteGrades||[])add({itemCode:g.code,itemName:g.code,grade:g.code,unit:'m³'});
 for(const m of data.materials||[])add({itemCode:m.code||m.id||m.name,itemName:m.name||m.code,grade:m.code||m.name,unit:m.unit||'m³'});
 const day=(editor.plannedDeliveryAt||editor.lines?.[0]?.plannedPourAt||Core().todayVN()).slice(0,10), project=(ctx.d.projects||[]).find(p=>p.code===editor.projectId);
 const prices=eligiblePriceSheets(ctx,editor).filter(p=>!editor.priceSheetId||p.id===editor.priceSheetId).flatMap(p=>p.rows);
 const groups=new Map();for(const row of prices){const name=row.itemName||row.gradeLabel||row.grade,key=name?.toLocaleLowerCase('vi');if(key){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}}
 for(const rows of groups.values()){const p=rows[0],other=p.priceType==='other',price=other?p.priceExVat:p.priceM3;add({itemCode:p.itemCode||p.grade||p.code,itemName:p.itemName||p.gradeLabel||p.grade,grade:p.grade||p.code,gradeLabel:p.gradeLabel||p.itemName||p.grade,unit:p.unit||'m³',unitPrice:rows.length===1?price:undefined,quoteUnitPrice:rows.length===1?price:null,vatRate:p.vatPercent,slump:p.slump||''})}
 for(const x of project?.budgetItems||project?.items||[])add({itemCode:x.id||x.name,itemName:x.name,grade:x.grade||x.id||x.name,unit:x.unit||'m³',unitPrice:x.unitPriceExVat,quoteUnitPrice:null});
 return [...items.values()];
}

function applyPriceSheet(editor,sheetId,ctx){
 if(!sheetId)return{...editor,priceSheetId:''};
 const source=(ctx.d.priceList||[]).find(p=>(p.sheetCode||p.code)===sheetId);if(!source)return editor;
 const candidate={...editor,stationId:source.stationId||editor.stationId,customerId:editor.customerId||source.customerId||'',projectId:editor.projectId||source.projectId||''};
 const sheet=eligiblePriceSheets(ctx,candidate).find(x=>x.id===sheetId);if(!sheet)return editor;
 return{...candidate,priceSheetId:sheetId,lines:sheet.rows.map(p=>{const old=editor.lines.find(l=>l.itemCode===(p.itemCode||p.grade||p.code)||l.grade&&l.grade===p.grade);return defaultLine(ctx,{...old,itemCode:p.itemCode||p.grade||p.code,itemName:p.itemName||p.gradeLabel||p.grade,unit:p.unit||'m³',structureItem:p.itemName||p.gradeLabel||p.grade,grade:p.grade||p.code,gradeLabel:p.gradeLabel||p.itemName||p.grade,orderedM3:old?.orderedM3||1,unitPrice:p.priceType==='other'?p.priceExVat:p.priceM3,quoteUnitPrice:p.priceType==='other'?p.priceExVat:p.priceM3,vatRate:p.vatPercent,slump:p.slump||'',plannedPourAt:editor.plannedDeliveryAt||old?.plannedPourAt||editor.lines[0].plannedPourAt})})};
}

function openCreateEditor(ctx, sheetId = '') {
  if(!ctx.permit('create'))return;
  const core = Core();
  let st=ctx.stations()[0]?.id||'';try{if(typeof currentGlobalStation!=='undefined'&&ctx.stations().some(x=>x.id===currentGlobalStation))st=currentGlobalStation}catch{}
  let editor = {
    mode: 'create',
    id: null,
    orderNo: 'Tự sinh khi lưu: SO-xxxxxxxx',
    orderDate: core.todayVN(),
    stationId: st,
    customerId: '',
    projectId: '',
    quoteId: '',
    priceSheetId:'',
    noQuote: true,
    contractNo: '',
    contactName: '',
    contactPhone: '',
    deliveryAddress: '',
    paymentTerms: '',
    salesOwner: '',
    note: '',
    reason: '',
    dispatchedTripCount: 0,
    baseRevision: 1,
    lines: [defaultLine(ctx)]
  };
  if (sheetId) editor = applyPriceSheet(editor, sheetId, ctx);
  editor.plannedDeliveryAt=editor.lines[0].plannedPourAt;
  uiState.editor = editor;
  uiState.detail = null;
  recomputeEditorPreview(ctx);
  ctx.render();
}

function openEditEditor(order, ctx) {
  const core = Core();
  const norm = core.normalizeOrder(order, { ...ctx.db(), ...ctx.d });
  uiState.editor = {
    mode: 'edit',
    plannedDeliveryAt:norm.lines[0]?.plannedPourAt||'',
    id: norm.id,
    orderNo: norm.orderNo,
    orderDate: norm.orderDate,
    stationId: norm.stationId,
    customerId: norm.customerId,
    projectId: norm.projectId,
    quoteId: norm.quoteId || '',
    priceSheetId:norm.priceSheetId||'',
    noQuote: Boolean(norm.noQuote || !norm.quoteId),
    contractNo: norm.contractNo || '',
    contactName: norm.contactName || '',
    contactPhone: norm.contactPhone || '',
    deliveryAddress: norm.deliveryAddress || '',
    paymentTerms: norm.paymentTerms || '',
    salesOwner: norm.salesOwner || '',
    note: norm.note || '',
    reason: '',
    status: norm.status,
    dispatchedTripCount: norm.dispatchedTripCount || 0,
    baseRevision: norm.revision || 1,
    lines: (norm.lines || []).map(l => ({ ...l }))
  };
  uiState.detail = null;
  recomputeEditorPreview(ctx);
  ctx.render();
}

function recomputeEditorPreview(ctx) {
  const ed = uiState.editor;
  if (!ed) return;
  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const existingOrders = getAllNormalizedOrders(ctx);
  const currentOrder = ed.id ? existingOrders.find(x => x.id === ed.id || x.orderNo === ed.orderNo) : null;
  uiState.previewWarnings = core.validateOrderInput(ed, {
    data,
    settings: ctx.d.settings || {},
    intent: 'create',
    existingOrders,
    currentOrder
  });
}

function renderEditorModal(ctx) {
 const ed=uiState.editor;if(!ed)return '';
 const projects=(ctx.d.projects||[]).filter(p=>p.customerId===ed.customerId),stations=ctx.stations(),materials=orderMaterials(ctx,ed);
 const preview=uiState.previewWarnings,totals=preview?.totals||Core().computeTotals(ed.lines),busy=uiState.saving,sheets=eligiblePriceSheets(ctx,ed);
 const fieldClass='mt-1 w-full rounded border p-2 text-sm', cellClass='w-full rounded border bg-white p-2 text-sm';
 const warnings=[...(preview?.debtWarning?.messages||[]),...(preview?.capacityWarning?.messages||[]),...(preview?.priceEval?.messages||[])];
 return `<div class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-3" data-ord-overlay><section class="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-5" role="dialog" aria-modal="true" aria-labelledby="order-editor-title"><div class="mb-4 flex justify-between gap-3"><div><h3 id="order-editor-title" class="font-bold">${ed.mode==='edit'?'Chỉnh sửa đơn '+E(ed.orderNo):'Tạo đơn đặt hàng mới'}</h3><p class="text-xs text-slate-500">Khách hàng, công trình và vật tư cần giao.</p></div><button type="button" data-ord-close-modal ${busy?'disabled':''} class="text-sm">Đóng</button></div>
 <form data-ord-form class="space-y-4"><div class="grid gap-3 sm:grid-cols-2">
 <label class="block text-xs font-semibold">Khách hàng<select data-ord-field="customerId" required class="${fieldClass}"><option value="">— Chọn khách hàng —</option>${(ctx.d.customers||[]).map(c=>`<option value="${E(c.code)}" ${ed.customerId===c.code?'selected':''}>${E(c.name)} · ${E(c.code)}</option>`).join('')}</select></label>
 <label class="block text-xs font-semibold">Công trình<select data-ord-field="projectId" required class="${fieldClass}" ${!ed.customerId?'disabled':''}><option value="">— Chọn công trình —</option>${projects.map(p=>`<option value="${E(p.code)}" ${ed.projectId===p.code?'selected':''}>${E(p.name)}</option>`).join('')}</select></label>
 <label class="block text-xs font-semibold">Thời gian giao hàng<input type="datetime-local" required data-ord-field="plannedDeliveryAt" value="${E(ed.plannedDeliveryAt||ed.lines[0]?.plannedPourAt)}" class="${fieldClass}"></label>
 ${stations.length>1?`<label class="block text-xs font-semibold">Trạm cấp<select data-ord-field="stationId" ${ed.dispatchedTripCount>0?'disabled':''} class="${fieldClass}">${stations.map(st=>`<option value="${E(st.id)}" ${ed.stationId===st.id?'selected':''}>${E(st.name)}</option>`).join('')}</select></label>`:''}</div>
 <div class="grid gap-3 sm:grid-cols-2"><label class="block text-xs font-semibold">Địa điểm giao hàng<input required data-ord-field="deliveryAddress" value="${E(ed.deliveryAddress)}" class="${fieldClass}"></label><label class="block text-xs font-semibold">Lấy từ báo giá theo khách hàng / công trình / trạm<select data-ord-field="priceSheetId" ${ed.dispatchedTripCount>0?'disabled':''} class="${fieldClass}"><option value="">— Nhập trực tiếp —</option>${sheets.map(p=>`<option value="${E(p.id)}" ${ed.priceSheetId===p.id?'selected':''}>${E(p.id)} · ${E(p.projectId?'Theo công trình':p.customerId?'Theo khách hàng':'Báo giá chung')} · ${E(p.ward||'')}</option>`).join('')}</select></label></div>
 <datalist id="order-materials">${materials.map(x=>`<option value="${E(x.itemName)}">${E(x.itemCode)} · ${E(x.unit)}</option>`).join('')}</datalist>
 <div class="overflow-x-auto rounded-xl border bg-white"><table class="min-w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2.5">Vật tư</th><th class="p-2.5">ĐVT</th><th class="p-2.5">Số lượng</th><th class="p-2.5">Đơn giá chưa VAT</th><th class="p-2.5">% VAT</th><th class="p-2.5 text-right">Thành tiền chưa VAT</th><th></th></tr></thead><tbody>${ed.lines.map((line,i)=>`<tr class="border-t"><td class="min-w-[190px] p-2"><input aria-label="Vật tư dòng ${i+1}" required list="order-materials" data-ord-line="${i}" data-key="itemName" value="${E(line.itemName||line.gradeLabel||line.grade)}" class="${cellClass}"></td><td class="w-24 p-2"><input aria-label="Đơn vị dòng ${i+1}" required data-ord-line="${i}" data-key="unit" value="${E(line.unit||'m³')}" class="${cellClass}"></td><td class="w-28 p-2"><input aria-label="Số lượng dòng ${i+1}" required type="number" min="0.01" step="any" data-ord-line="${i}" data-key="orderedM3" value="${E(line.orderedM3)}" class="${cellClass}"></td><td class="w-40 p-2"><input aria-label="Đơn giá dòng ${i+1}" required type="number" min="0" step="any" data-ord-line="${i}" data-key="unitPrice" value="${E(line.unitPrice===''?'':N(line.unitPrice)+N(line.pumpPriceM3))}" class="${cellClass}"></td><td class="w-24 p-2"><input aria-label="VAT dòng ${i+1}" required type="number" min="0" max="100" step="any" data-ord-line="${i}" data-key="vatRate" value="${E(line.vatRate)}" class="${cellClass}"></td><td data-order-line-total="${i}" class="whitespace-nowrap p-2 text-right font-bold">${money(totals.lines[i].lineSubtotal)}</td><td class="p-2"><button type="button" data-ord-act="remove-line" data-idx="${i}" ${ed.lines.length===1?'disabled':''} aria-label="Xóa dòng ${i+1}" class="rounded border px-2 py-1 text-red-600">×</button></td></tr>`).join('')}</tbody></table></div>
 <button type="button" data-ord-act="add-line" class="rounded border px-3 py-2 text-xs font-semibold">＋ Thêm vật tư</button>
 ${ed.dispatchedTripCount>0?`<label class="block text-xs font-semibold text-red-700">Lý do chỉnh sửa đơn đã xếp chuyến<input required data-ord-field="reason" value="${E(ed.reason)}" class="${fieldClass}"></label>`:''}
 <div data-order-warnings>${warnings.length?`<div class="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">${warnings.map(x=>`<p>${E(x)}</p>`).join('')}</div>`:''}</div>
 <div class="flex flex-wrap items-end justify-between gap-4 border-t pt-4"><div data-order-totals class="space-y-1 text-sm">${orderTotalsHTML(ed.lines)}</div><div class="flex gap-2">${ed.mode==='create'||ed.status==='Nháp'?`<button type="button" data-ord-submit="draft" ${busy?'disabled':''} class="rounded border px-3 py-2 text-xs font-semibold">Lưu nháp</button>`:''}<button type="button" data-ord-submit="create" ${busy?'disabled':''} class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">${busy?'Đang lưu…':ed.mode==='edit'?'Lưu cập nhật':'Lưu & gửi duyệt'}</button></div></div></form></section></div>`;
}

function renderDetailModal(ctx) {
  const det = uiState.detail;
  if (!det || !det.order) return '';
  const o = det.order;
  const data = { ...ctx.db(), ...ctx.d };
  const stName = ctx.stations().find(s => s.id === o.stationId)?.name || o.stationId;
  const cust = (data.customers || []).find(c => c.code === o.customerId);
  const proj = (data.projects || []).find(p => p.code === o.projectId);
  const attachments = det.attachments || [];
  const audit = det.audit || [];
  const dispatches = det.dispatches || [];
  const deliveries = det.deliveries || [];

  const actionBtns = [];
  if (canEditOrder(o, ctx)) actionBtns.push(`<button type="button" data-ord-act="edit" data-id="${E(o.id)}" class="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50">Sửa đơn</button>`);
  if (o.status === 'Nháp' && ctx.canPermit('edit')) {
    actionBtns.push(`<button type="button" data-ord-act="submit" data-id="${E(o.id)}" class="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950">Gửi duyệt</button>`);
  }
  if ((['Nháp','Chờ duyệt'].includes(o.status)||o.status==='Chờ điều phối'&&!o.approvedAt&&!o.dispatchedTripCount) && ctx.canPermit('approve')) {
    actionBtns.push(`<button type="button" data-ord-act="approve" data-id="${E(o.id)}" class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Duyệt</button>`);
    actionBtns.push(`<button type="button" data-ord-act="reject" data-id="${E(o.id)}" class="rounded-lg border border-amber-500 bg-white px-3 py-1.5 text-xs font-bold text-amber-800">Trả về sửa</button>`);
  }
  if (['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && canCancelOrPause(o, ctx)) {
    actionBtns.push(`<button type="button" data-ord-act="pause" data-id="${E(o.id)}" class="rounded-lg border border-orange-400 bg-white px-3 py-1.5 text-xs font-bold text-orange-700">Tạm dừng</button>`);
  }
  if (o.status === 'Tạm dừng' && canCancelOrPause(o, ctx)) {
    actionBtns.push(`<button type="button" data-ord-act="resume" data-id="${E(o.id)}" class="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white">Tiếp tục cấp</button>`);
  }
  if (!['Hoàn thành', 'Đã hủy'].includes(o.status) && canCancelOrPause(o, ctx)) {
    actionBtns.push(`<button type="button" data-ord-act="cancel" data-id="${E(o.id)}" class="rounded-lg border border-red-400 bg-white px-3 py-1.5 text-xs font-bold text-red-700">Hủy đơn</button>`);
  }
  if (o.approvedAt && ['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.totalRemainingM3 > 0) {
    actionBtns.push(`<button type="button" data-ord-act="go-dispatch" data-id="${E(o.orderNo)}" class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">Mở Điều phối</button>`);
  }
  actionBtns.push(`<button type="button" data-ord-act="copy" data-id="${E(o.id)}" class="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-slate-700">Sao chép đơn</button>`);
  actionBtns.push(`<button type="button" data-ord-act="print" data-id="${E(o.id)}" class="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-slate-700">In đơn / PDF</button>`);

  return `<div class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3" data-ord-close-modal>
    <section class="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" onclick="event.stopPropagation()">
      <div class="mb-4 flex flex-wrap items-start justify-between gap-3 border-b pb-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="font-mono text-lg font-black text-slate-900">${E(o.orderNo)}</h3>
            ${statusPill(o.status)}
            ${(o.priceSheetId||o.quoteId) ? `<span class="rounded bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">Từ báo giá: ${E(o.priceSheetId||o.quoteId)}</span>` : ''}
            ${o.sourceOrderNo ? `<span class="rounded bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">Sao chép từ: ${E(o.sourceOrderNo)}</span>` : ''}
          </div>
          <p class="mt-1 text-xs text-slate-500">Trạm: <b>${E(o.stationId + ' · ' + stName)}</b> · Tạo ngày ${fmtDate(o.orderDate)} bởi <b>${E(o.createdBy || '—')}</b></p>
        </div>
        <button type="button" data-ord-close-modal class="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Đóng</button>
      </div>

      <div class="mb-4 flex flex-wrap gap-2">${actionBtns.join('')}</div>

      ${(o.debtWarning?.hasWarning || o.capacityWarning?.hasWarning || o.approvalReasons?.length || o.pauseReason || o.cancelReason) ? `<div class="mb-4 grid gap-2 md:grid-cols-2 text-xs">
        ${o.debtWarning?.hasWarning ? `<div class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900"><b>Cảnh báo công nợ:</b> ${(o.debtWarning.messages || []).map(E).join(' ')}</div>` : ''}
        ${o.capacityWarning?.hasWarning ? `<div class="rounded-xl border border-orange-300 bg-orange-50 p-3 text-orange-900"><b>Cảnh báo công suất trạm:</b> ${(o.capacityWarning.messages || []).map(E).join(' ')}</div>` : ''}
        ${o.approvalReasons?.length ? `<div class="rounded-xl border border-red-200 bg-red-50 p-3 text-red-900"><b>Lý do cần duyệt:</b> ${o.approvalReasons.map(E).join('; ')}</div>` : ''}
        ${o.pauseReason ? `<div class="rounded-xl border border-orange-200 bg-orange-50 p-3 text-orange-900"><b>Lý do tạm dừng:</b> ${E(o.pauseReason)}</div>` : ''}
        ${o.cancelReason ? `<div class="rounded-xl border border-red-300 bg-red-50 p-3 text-red-900"><b>Lý do hủy đơn:</b> ${E(o.cancelReason)}</div>` : ''}
      </div>` : ''}

      <div class="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div><span class="text-slate-500">Khách hàng</span><div class="font-bold text-slate-900">${E(o.customerId + ' · ' + (cust?.name || ''))}</div></div>
        <div><span class="text-slate-500">Công trình</span><div class="font-bold text-slate-900">${E(o.projectId + ' · ' + (proj?.name || ''))}</div></div>
        <div><span class="text-slate-500">Người liên hệ & SĐT</span><div class="font-bold text-slate-900">${E(o.contactName || '—')} · ${E(o.contactPhone || '—')}</div></div>
        <div><span class="text-slate-500">Địa chỉ giao hàng</span><div class="font-bold text-slate-900">${E(o.deliveryAddress || '—')}</div></div>
        <div class="sm:col-span-2"><span class="text-slate-500">Điều kiện thanh toán</span><div class="font-semibold">${E(o.paymentTerms || '—')}</div></div>
        <div class="sm:col-span-2"><span class="text-slate-500">Ghi chú</span><div class="font-semibold">${E(o.note || '—')}</div></div>
      </div>

      <div class="mb-5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <b class="text-sm text-slate-900">Chi tiết cấu kiện & Tiến độ giao hàng</b>
          <div class="text-xs">Đặt: <b>${qty(o.totalOrderedM3)} m³</b> · Đã giao: <b class="text-emerald-700">${qty(o.totalDeliveredM3)} m³</b> · Còn lại: <b class="text-indigo-700">${qty(o.totalRemainingM3)} m³</b> · Tổng cộng: <b class="text-red-700">${money(o.totalAmount)}</b></div>
        </div>
        <div class="overflow-x-auto rounded-xl border">
          <table class="min-w-full text-left text-xs">
            <thead class="bg-slate-100"><tr>
              <th class="p-2">#</th><th class="p-2">Hạng mục / Vị trí</th><th class="p-2">Vật tư / ĐVT</th>
              <th class="p-2">Thời gian giao / Phương thức</th><th class="p-2">Điều kiện hiện trường</th>
              <th class="p-2">Đặt / Giao / Còn</th><th class="p-2 text-right">Đơn giá / VAT / Thành tiền</th>
            </tr></thead>
            <tbody>${(o.lines || []).map(l => `<tr class="border-t">
              <td class="p-2 font-mono">${l.lineNo}</td>
              <td class="p-2"><b>${E(l.structureItem)}</b><div class="text-[11px] text-slate-500">${E(l.pourLocation || '—')}</div></td>
              <td class="p-2"><b>${E(l.itemName || l.gradeLabel || l.grade)}</b> · ${E(l.unit||'m³')}<div class="text-[11px] text-slate-500">${E(l.additive || 'Không phụ gia')}</div></td>
              <td class="p-2"><div class="font-mono">${fmtDateTime(l.plannedPourAt)}</div><div class="text-[11px] text-slate-600">${E(l.pourMethod)}</div></td>
              <td class="p-2 text-[11px] text-slate-600">Đường: ${E(l.siteRoadAccess || '—')}<br>Tải: ${E(l.siteWeightLimit || '—')} · Cấm: ${E(l.siteBanHours || '—')}</td>
              <td class="p-2">${progressBar(l.orderedM3, l.deliveredM3,l.unit)}</td>
              <td class="p-2 text-right">
                <div>Đơn giá: ${money(l.unitPrice)}${l.priceDiffPct ? ` <span class="text-[10px] text-amber-700">(${l.priceDiffPct > 0 ? '+' : ''}${l.priceDiffPct}%)</span>` : ''}</div>
                ${l.pumpPriceM3 ? `<div class="text-[11px] text-slate-500">Bơm: ${money(l.pumpPriceM3)}</div>` : ''}
                <div class="text-[11px] text-slate-500">VAT ${qty(l.vatRate)}%: ${money(l.lineVatAmount)}</div>
                <b class="text-slate-900">${money(l.lineTotal)}</b>
              </td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <section class="rounded-xl border border-slate-200 p-3 space-y-2">
          <b class="text-xs uppercase tracking-wider text-slate-700">Điều phối & Phiếu giao thực tế (${dispatches.length} lệnh · ${deliveries.length} chuyến)</b>
          ${deliveries.length ? `<div class="overflow-x-auto"><table class="min-w-full text-left text-xs"><thead class="bg-slate-50"><tr><th class="p-2">Số phiếu</th><th class="p-2">Ngày</th><th class="p-2">Xe/Lái</th><th class="p-2">KL xuất</th><th class="p-2">Thực giao</th><th class="p-2">Trạng thái</th></tr></thead><tbody>
            ${deliveries.map(dl => `<tr class="border-t"><td class="p-2 font-mono font-bold">${E(dl.slipNo)}</td><td class="p-2">${fmtDate(dl.date)}</td><td class="p-2">${E(dl.truckId)} / ${E(dl.driverId)}</td><td class="p-2">${qty(dl.volM3)}</td><td class="p-2 font-bold">${dl.confirmedM3 == null ? '—' : qty(dl.confirmedM3)}</td><td class="p-2">${E(dl.status)}</td></tr>`).join('')}
          </tbody></table></div>` : `<p class="text-xs text-slate-500">Chưa phát sinh phiếu giao/phiếu cân cho đơn này.</p>`}
        </section>

        <section class="rounded-xl border border-slate-200 p-3 space-y-2">
          <b class="text-xs uppercase tracking-wider text-slate-700">Tài liệu đính kèm (tối đa 1 MB / tệp)</b>
          ${canEditOrder(o, ctx) ? `<div class="flex flex-wrap items-center gap-2">
            <input type="file" data-ord-attach-file data-id="${E(o.id)}" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt" class="text-xs">
          </div>` : ''}
          ${attachments.length ? `<ul class="divide-y text-xs">${attachments.map(a => `<li class="flex items-center justify-between py-1.5 gap-2">
            <div class="min-w-0 truncate"><b>${E(a.fileName)}</b> <span class="text-slate-500">(${Math.max(1, Math.round(a.fileSize / 1024))} KB · ${E(a.uploadedBy)})</span></div>
            <div class="flex gap-1">
              <a href="/api/sales/orders/${encodeURIComponent(o.id)}/attachments/${encodeURIComponent(a.id)}" target="_blank" class="rounded border px-2 py-0.5 text-[11px] font-semibold text-blue-700">Tải về</a>
              ${canEditOrder(o, ctx) ? `<button type="button" data-ord-act="del-attach" data-id="${E(o.id)}" data-att="${E(a.id)}" class="rounded border px-2 py-0.5 text-[11px] font-semibold text-red-600">Xóa</button>` : ''}
            </div>
          </li>`).join('')}</ul>` : `<p class="text-xs text-slate-500">Chưa có tài liệu đính kèm.</p>`}
        </section>
      </div>

      <section class="mt-4 rounded-xl border border-slate-200 p-3">
        <b class="text-xs uppercase tracking-wider text-slate-700">Lịch sử thay đổi (Audit Log)</b>
        ${audit.length ? `<div class="mt-2 max-h-56 overflow-auto"><table class="min-w-full text-left text-xs"><thead class="bg-slate-50"><tr><th class="p-2">Thời gian</th><th class="p-2">Người thực hiện</th><th class="p-2">Hành động</th><th class="p-2">Trạng thái</th><th class="p-2">Lý do / Ghi chú</th></tr></thead><tbody>
          ${audit.map(a => `<tr class="border-t"><td class="p-2 font-mono text-[11px]">${E(new Date(a.createdAt).toLocaleString('vi-VN'))}</td><td class="p-2">${E(a.actor)} (${E(a.actorRole)})</td><td class="p-2 font-semibold">${E(a.action)}</td><td class="p-2">${E(a.fromStatus || '—')} → ${E(a.toStatus || '—')}</td><td class="p-2">${E(a.reason || '—')}</td></tr>`).join('')}
        </tbody></table></div>` : `<p class="mt-1 text-xs text-slate-500">Chưa có nhật ký chi tiết.</p>`}
      </section>
    </section>
  </div>`;
}

function printOrderPdf(order, ctx) {
  const data = { ...ctx.db(), ...ctx.d };
  const cust = (data.customers || []).find(c => c.code === order.customerId);
  const proj = (data.projects || []).find(p => p.code === order.projectId);
  const st = ctx.stations().find(s => s.id === order.stationId);
  const rowsHtml = (order.lines || []).map((l, idx) => `<tr>
    <td>${idx + 1}</td>
    <td><b>${E(l.structureItem)}</b><br><small>${E(l.pourLocation || '')}</small></td>
    <td>${E(l.itemName || l.gradeLabel || l.grade)} · ${E(l.unit||'m³')}<br><small>Sụt: ${E(l.slump || '—')}${l.additive ? ' · ' + E(l.additive) : ''}</small></td>
    <td>${fmtDateTime(l.plannedPourAt)}<br><small>${E(l.pourMethod)}</small></td>
    <td style="text-align:right">${qty(l.orderedM3)}</td>
    <td style="text-align:right">${money(l.unitPrice)}${l.pumpPriceM3 ? '<br><small>Bơm: ' + money(l.pumpPriceM3) + '</small>' : ''}</td>
    <td style="text-align:right">${qty(l.vatRate)}%</td>
    <td style="text-align:right"><b>${money(l.lineTotal)}</b></td>
  </tr>`).join('');

  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><base href="${E(root.document?.baseURI || '')}"><title>${E(order.orderNo)}</title>
  <style>@page{size:A4;margin:10mm 12mm}*{box-sizing:border-box}body{font-family:Times New Roman,serif;font-size:10.5pt;color:#111;margin:0;line-height:1.25}
  header{display:flex;gap:12px;align-items:center;border-bottom:2px solid #222;padding-bottom:8px;margin-bottom:10px}
  header img{width:64px;height:64px;object-fit:contain}h2{text-align:center;margin:10px 0;font-size:15pt}
  .meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin-bottom:10px;font-size:10pt}
  table{width:100%;border-collapse:collapse;font-size:9.5pt;margin:8px 0}th,td{border:1px solid #333;padding:5px;vertical-align:top}
  th{background:#f1f5f9}.totals{text-align:right;margin-top:8px}.signs{display:flex;justify-content:space-between;margin-top:24px;text-align:center;font-weight:bold}
  .signs div{width:32%}</style></head><body>
  <header><img src="logo.png" alt="Logo"><div><b>CÔNG TY BÊ TÔNG NGUYÊN THỊNH</b><div>Trạm cấp: ${E(order.stationId)} · ${E(st?.name || '')} (${E(st?.address || '')})</div></div></header>
  <h2>ĐƠN ĐẶT HÀNG</h2>
  <div class="meta">
    <div><b>Mã đơn:</b> ${E(order.orderNo)}</div><div><b>Ngày đặt:</b> ${fmtDate(order.orderDate)}</div>
    <div><b>Khách hàng:</b> ${E(cust?.name || order.customerId)}</div><div><b>Trạng thái:</b> ${E(order.status)}</div>
    <div><b>Công trình:</b> ${E(proj?.name || order.projectId)}</div><div><b>Nguồn giá:</b> ${order.priceSheetId||order.quoteId ? E(order.priceSheetId||order.quoteId) : 'Nhập trực tiếp'}</div>
    <div><b>Địa chỉ giao hàng:</b> ${E(order.deliveryAddress || '—')}</div><div><b>Liên hệ:</b> ${E(order.contactName || '—')} (${E(order.contactPhone || '—')})</div>
  </div>
  <table><thead><tr><th>STT</th><th>Hạng mục / Vị trí</th><th>Vật tư / ĐVT</th><th>Giờ đổ / P.Thức</th><th>Số lượng</th><th>Đơn giá (chưa VAT)</th><th>VAT</th><th>Thành tiền</th></tr></thead>
  <tbody>${rowsHtml}</tbody></table>
  <div class="totals">
    <div>Số dòng vật tư: <b>${order.lines.length}</b></div>
    <div>Tổng chưa VAT: ${money(order.subtotalExVat)}${taxSummary(order.lines)}</div>
    <div style="font-size:12pt"><b>Tổng cộng thanh toán: ${money(order.totalAmount)}</b></div>
  </div>
  <p><b>Điều kiện thanh toán:</b> ${E(order.paymentTerms || '—')}</p>
  <p><b>Ghi chú:</b> ${E(order.note || '—')}</p>
  <div class="signs"><div>ĐẠI DIỆN KHÁCH HÀNG</div><div>PHÒNG KINH DOANH</div><div>ĐIỀU PHỐI TRẠM</div></div>
  </body></html>`;
  const w = root.open('', '_blank');
  if (!w) return alert('Trình duyệt đang chặn cửa sổ in.');
  w.document.write(html);
  w.document.close();
  setTimeout(() => { if (!w.closed) { w.focus(); w.print(); } }, 200);
}

function renderDispatchQueueSection(ctx) {
  const all = getAllNormalizedOrders(ctx);
  const available=(o,l)=>root.SalesDispatchCore?root.SalesDispatchCore.availableQuantity(o,l,ctx.d):l.remainingM3;
  const queue = all.filter(o => o.approvedAt && ['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.lines.some(l=>available(o,l)>0));
  if (!queue.length) {
    return `<div class="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">Không còn khối lượng chưa xếp xe. Các lệnh và phiếu giao đã lập ở danh sách bên dưới.</div>`;
  }
  const data = { ...ctx.db(), ...ctx.d };
  return `<section class="rounded-xl border border-sky-200 bg-white p-4 shadow-sm space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="text-sm font-black text-slate-900">Hàng chờ xếp lịch xe từ Đơn Đặt Hàng (${queue.length} đơn)</h3>
        <p class="text-[11px] text-slate-500">Đơn đạt trạng thái Chờ điều phối tự động xuất hiện tại đây kèm thông tin kỹ thuật & hiện trường.</p>
      </div>
    </div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-xs">
      <thead class="bg-sky-50 text-slate-700"><tr>
        <th class="p-2">Đơn / Trạm</th><th class="p-2">Khách hàng / Công trình</th><th class="p-2">Cấu kiện & Mác</th>
        <th class="p-2">Thời gian giao / Phương thức</th><th class="p-2">Hiện trường</th><th class="p-2">Chưa xếp xe / Đặt</th><th class="p-2">Tác vụ</th>
      </tr></thead>
      <tbody>${queue.flatMap(o => {
        const cust = (data.customers || []).find(c => c.code === o.customerId)?.name || o.customerId;
        const proj = (data.projects || []).find(p => p.code === o.projectId)?.name || o.projectId;
        return (o.lines || []).filter(l => available(o,l)>0).map(l => `<tr class="border-t hover:bg-slate-50 ${uiState.pendingDispatchOrderNo === o.orderNo ? 'bg-amber-50' : ''}">
          <td class="p-2"><b class="font-mono text-red-700">${E(o.orderNo)}</b><div class="text-[11px] text-slate-500">${E(o.stationId)} · ${statusPill(o.status)}</div></td>
          <td class="p-2"><b>${E(cust)}</b><div class="text-[11px] text-slate-500">${E(proj)} · ${E(o.contactName)} ${E(o.contactPhone)}</div></td>
          <td class="p-2"><b>${E(l.structureItem)}</b> · ${E(l.gradeLabel || l.grade)}<div class="text-[11px] text-slate-500">Sụt ${E(l.slump || '—')}${l.additive ? ' · ' + E(l.additive) : ''}</div></td>
          <td class="p-2 font-mono">${fmtDateTime(l.plannedPourAt)}<div class="font-sans text-[11px] text-slate-600">${E(l.pourMethod)}</div></td>
          <td class="p-2 text-[11px] text-slate-600">${E(l.siteRoadAccess || o.deliveryAddress || '—')}${l.siteBanHours ? '<br>Cấm: ' + E(l.siteBanHours) : ''}</td>
          <td class="p-2 font-bold text-indigo-700">${qty(available(o,l))} / ${qty(l.orderedM3)} ${E(l.unit||'m³')}</td>
          <td class="p-2"><button type="button" data-act="new-dispatch" data-id="${E(o.orderNo)}" data-line="${E(l.id)}" class="rounded bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700">Xếp lịch xe</button></td>
        </tr>`);
      }).join('')}</tbody>
    </table></div>
  </section>`;
}

async function handleSubmitIntent(intent, ctx) {
  const ed = uiState.editor;
  if (!ed || uiState.saving) return;
  const needPerm = ed.mode === 'edit' ? 'edit' : 'create';
  if (!ctx.permit(needPerm)) return;
  if (ed.dispatchedTripCount > 0 && !ctx.permit('approve')) return;

  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const existingOrders = getAllNormalizedOrders(ctx);
  const currentOrder = ed.id ? existingOrders.find(x => x.id === ed.id || x.orderNo === ed.orderNo) : null;
  const val = core.validateOrderInput(ed, { data, settings: ctx.d.settings || {}, intent, existingOrders, currentOrder });
  if (!val.ok) return alert(val.errors[0]);
  if (ed.dispatchedTripCount > 0 && !String(ed.reason || '').trim()) {
    return alert('Đơn đã có chuyến xe được xếp: bắt buộc nhập lý do chỉnh sửa.');
  }

  uiState.saving=true;ctx.render();
  try {
    let savedOrder;
    if (hasServerApi()) {
      if(root.SharedDataSync){await root.SharedDataSync.flush();if(root.SharedDataSync.status().pending)throw Error('Còn thay đổi chưa đồng bộ; lưu xong trước khi tạo đơn.')}
      const res = ed.mode === 'edit'
        ? await apiReq('/' + encodeURIComponent(ed.id), { method: 'PUT', body: { ...ed, intent } })
        : await apiReq('', { method: 'POST', body: { ...ed, intent } });
      savedOrder = res.order;
      applySharedSyncFromServer(res.sharedSync, ctx);
      uiState.lastLoadedAt = 0;
    } else {
      const now = new Date().toISOString();
      const status = intent==='draft'?'Nháp':ed.mode==='edit'&&ed.dispatchedTripCount>0?ed.status:'Chờ duyệt';
      const orderNo = ed.mode === 'edit' ? ed.orderNo : nextLocalOrderNo(ctx.d.orders);
      const record = core.projectToLegacyOrder({
        ...ed,
        id: ed.id || orderNo,
        orderNo,
        status,
        approvalRequired: val.approvalRequired,
        approvalReasons: val.approvalReasons,
        debtWarning: val.debtWarning,
        capacityWarning: val.capacityWarning,
        lines: val.totals.lines,
        totalOrderedM3: val.totals.totalOrderedM3,
        totalDeliveredM3: val.totals.totalDeliveredM3,
        totalRemainingM3: val.totals.totalRemainingM3,
        subtotalExVat: val.totals.subtotalExVat,
        vatAmount: val.totals.vatAmount,
        totalAmount: val.totals.totalAmount,
        revision: (ed.baseRevision || 0) + 1,
        createdBy: ed.createdBy || 'Người dùng',
        createdAt: ed.createdAt || now,
        updatedAt: now,
        ...(['Nháp','Chờ duyệt'].includes(status)?{approvedAt:null,approvedBy:null}:{})
      });
      if (ed.mode === 'edit') {
        const idx = ctx.d.orders.findIndex(x => x.id === ed.id || x.orderNo === ed.orderNo);
        if (idx >= 0) ctx.d.orders[idx] = record; else ctx.d.orders.unshift(record);
      } else {
        ctx.d.orders.unshift(record);
      }
      if (status === 'Chờ điều phối' && ed.quoteId) {
        const q = ctx.d.quotes.find(x => x.code === ed.quoteId);
        if (q) q.status = 'Đã chuyển đơn';
      }
      ctx.audit('donHang', orderNo, ed.mode === 'edit' ? 'sua' : 'tao', null, record);
      ctx.save();
      savedOrder = core.normalizeOrder(record, data);
    }

    uiState.editor = null;
    uiState.previewWarnings = null;

    if(savedOrder?.status==='Chờ duyệt')uiState.orderNotice='Đã lưu '+savedOrder.orderNo+'. Bấm Duyệt trước khi chuyển sang Điều phối.';
    ctx.render();
  } catch (error) {
    alert(error.message);
  } finally {uiState.saving=false;ctx.render()}
}

async function runTransition(orderId, actionName, ctx, needReason = false) {
  const order = getAllNormalizedOrders(ctx).find(o => o.id === orderId || o.orderNo === orderId);
  if (!order) return;
  if (['approve','reject','release'].includes(actionName)) { if (!ctx.permit('approve')) return; }
  else if (order.dispatchedTripCount > 0 && ['pause', 'resume', 'cancel'].includes(actionName)) { if (!ctx.permit('approve')) return; }
  else { if (!ctx.permit('edit')) return; }

  let reason = '';
  if (needReason) {
    const labelMap = { reject: 'từ chối / trả về', pause: 'tạm dừng đơn', cancel: 'hủy đơn' };
    reason = prompt(`Nhập lý do ${labelMap[actionName] || actionName}:`) || '';
    if (!reason.trim()) return alert('Bắt buộc nhập lý do.');
  }

  try {
    if (hasServerApi()) {
      const res = await apiReq('/' + encodeURIComponent(order.id) + '/transition', {
        method: 'POST',
        body: { action: actionName, reason: reason.trim(), baseRevision: order.revision }
      });
      applySharedSyncFromServer(res.sharedSync, ctx);
      uiState.lastLoadedAt = 0;
      if (uiState.detail?.order?.id === order.id) {
        uiState.detail = await apiReq('/' + encodeURIComponent(order.id));
      }
      if (res.order?.status === 'Chờ điều phối' && ['release','approve'].includes(actionName)) {
        uiState.detail = null;
        uiState.pendingDispatchOrderNo = res.order.orderNo;
        ctx.openScreen('dispatch');
        root.SalesDispatchUI?.open(ctx,res.order.orderNo);
        return;
      }
    } else {
      const raw = ctx.d.orders.find(x => x.id === order.id || x.orderNo === order.orderNo);
      if (raw) {
        if (actionName === 'approve' || actionName === 'release') {raw.status='Chờ điều phối';raw.approvedAt=new Date().toISOString();raw.approvedBy=root.__BTNT_SESSION?.user?.username||'Người duyệt'}
        if (actionName === 'submit') raw.status = 'Chờ duyệt';
        if (actionName === 'reject') raw.status = 'Nháp';
        if (actionName === 'pause') { raw.status = 'Tạm dừng'; raw.pauseReason = reason; }
        if (actionName === 'resume') raw.status = raw.dispatchedTripCount > 0 ? 'Đang thực hiện' : 'Chờ điều phối';
        if (actionName === 'cancel') { raw.status = 'Đã hủy'; raw.cancelReason = reason; }
        if (raw.status === 'Chờ điều phối' && raw.quoteId) {
          const q = ctx.d.quotes.find(x => x.code === raw.quoteId);
          if (q) q.status = 'Đã chuyển đơn';
        }
        ctx.save();
      }
    }
    ctx.render();
  } catch (error) {
    alert(error.message);
  }
}

async function openDetail(orderId, ctx) {
  const local = getAllNormalizedOrders(ctx).find(o => o.id === orderId || o.orderNo === orderId);
  if (!local) return;
  if (hasServerApi()) {
    try {
      uiState.detail = await apiReq('/' + encodeURIComponent(local.id));
      ctx.render();
      return;
    } catch (e) {
      alert(e.message);
    }
  }
  uiState.detail = {
    order: local,
    attachments: [],
    audit: (ctx.d.audit || []).filter(a => a.entity === 'donHang' && a.id === local.orderNo).map(a => ({
      createdAt: a.at, actor: a.actor, actorRole: '—', action: a.action, fromStatus: a.old?.status, toStatus: a.next?.status, reason: ''
    })),
    dispatches: (ctx.d.dispatches || []).filter(d => d.orderNo === local.orderNo),
    deliveries: (ctx.d.deliveries || []).filter(d => d.orderNo === local.orderNo)
  };
  ctx.render();
}

function bindOrdersWorkspace(rootEl, ctx) {
  rootEl.querySelectorAll('[data-ord-filter-status]').forEach(el=>el.onclick=()=>{uiState.filters.status=uiState.filters.status===el.dataset.ordFilterStatus?'':el.dataset.ordFilterStatus;ctx.render()});
  rootEl.querySelectorAll('[data-ord-filter]').forEach(el => {
    const key = el.dataset.ordFilter;
    const eventName = el.tagName === 'INPUT' && el.type === 'text' ? 'oninput' : 'onchange';
    el[eventName] = () => {
      uiState.filters[key] = el.value;
      if (key === 'customerId') uiState.filters.projectId = '';
      ctx.render();
      if (eventName === 'oninput') {
        const nextEl = rootEl.querySelector(`[data-ord-filter="${key}"]`);
        if (nextEl) { nextEl.focus(); nextEl.setSelectionRange?.(el.value.length, el.value.length); }
      }
    };
  });

  rootEl.querySelectorAll('[data-ord-close-modal]').forEach(el => {
    el.onclick = () => { if(uiState.saving)return;uiState.editor = null; uiState.detail = null; ctx.render(); };
  });

  rootEl.querySelectorAll('[data-ord-field]').forEach(el => {
    const field = el.dataset.ordField;
    el.onchange = () => {
      const ed = uiState.editor;
      if (!ed) return;
      if(field==='priceSheetId'){uiState.editor=applyPriceSheet(ed,el.value,ctx);
      } else if (field === 'plannedDeliveryAt') {ed.plannedDeliveryAt=el.value;for(const line of ed.lines)line.plannedPourAt=el.value;
      } else if (field === 'customerId') {
        ed.customerId = el.value;
        ed.projectId = '';
        const c = (ctx.d.customers || []).find(x => x.code === el.value);
        ed.deliveryAddress=c?.address||'';ed.contactName='';ed.contactPhone='';ed.contractNo='';ed.quoteId='';ed.priceSheetId='';ed.noQuote=true;for(const line of ed.lines)line.quoteUnitPrice=null;
      } else if (field === 'projectId') {
        ed.projectId = el.value;
        const p = (ctx.d.projects || []).find(x => x.code === el.value);
        if (p) {
          if(p.stationId&&ctx.stations().some(s=>s.id===p.stationId)&&!ed.dispatchedTripCount)ed.stationId=p.stationId;
          ed.contactName=p.contactName||'';ed.contactPhone=p.contactPhone||'';ed.deliveryAddress=p.address||(ctx.d.customers||[]).find(c=>c.code===ed.customerId)?.address||'';
        }
      } else {
        ed[field] = el.value;
      }
      if(['customerId','projectId','stationId','plannedDeliveryAt'].includes(field)){const sheets=eligiblePriceSheets(ctx,ed);if(ed.priceSheetId&&!sheets.some(p=>p.id===ed.priceSheetId)){ed.priceSheetId='';for(const line of ed.lines)line.quoteUnitPrice=null}if(!ed.priceSheetId&&ed.projectId&&sheets.length===1&&ed.lines.every(l=>!l.itemName&&!l.grade))uiState.editor=applyPriceSheet(ed,sheets[0].id,ctx)}
      recomputeEditorPreview(ctx);
      if(!['deliveryAddress','reason','note'].includes(field))ctx.render();
    };
  });

  rootEl.querySelectorAll('[data-ord-line]').forEach(el => {
    const idx = Number(el.dataset.ordLine), key = el.dataset.key;
    const handler = () => {
      const ed = uiState.editor;
      if (!ed || !ed.lines[idx]) return;
      ed.lines[idx][key] = el.value;
      if(key==='unitPrice'&&el.value!==''&&Number.isFinite(Number(el.value))){if(!pumpBaselines.has(ed.lines[idx]))pumpBaselines.set(ed.lines[idx],N(ed.lines[idx].pumpPriceM3));const pump=Math.min(pumpBaselines.get(ed.lines[idx]),Math.max(0,Number(el.value)));ed.lines[idx].pumpPriceM3=pump;ed.lines[idx].unitPrice=Number(el.value)-pump}
      if(key==='itemName'){pumpBaselines.delete(ed.lines[idx]);ed.lines[idx].pumpPriceM3=0;const match=orderMaterials(ctx,ed).find(m=>m.itemName===el.value);if(match){Object.assign(ed.lines[idx],Object.fromEntries(Object.entries(match).filter(([,value])=>value!==undefined)));ed.lines[idx].structureItem=match.itemName}else{Object.assign(ed.lines[idx],{itemCode:el.value,grade:el.value,gradeLabel:el.value,structureItem:el.value,quoteUnitPrice:null,unitPrice:''})}}
      if (key === 'grade') ed.lines[idx].gradeLabel = el.value;
      recomputeEditorPreview(ctx);
      const totals=Core().computeTotals(ed.lines),summary=rootEl.querySelector('[data-order-totals]');if(summary)summary.innerHTML=orderTotalsHTML(ed.lines);
      rootEl.querySelectorAll('[data-order-line-total]').forEach(cell=>cell.textContent=money(totals.lines[Number(cell.dataset.orderLineTotal)]?.lineSubtotal));
      if(key==='itemName')for(const field of ['unit','unitPrice','vatRate']){const input=rootEl.querySelector(`[data-ord-line="${idx}"][data-key="${field}"]`);if(input)input.value=field==='unitPrice'?N(ed.lines[idx].unitPrice)+N(ed.lines[idx].pumpPriceM3):ed.lines[idx][field]}
      const preview=uiState.previewWarnings,warnings=[...(preview?.debtWarning?.messages||[]),...(preview?.capacityWarning?.messages||[]),...(preview?.priceEval?.messages||[])],warningEl=rootEl.querySelector('[data-order-warnings]');if(warningEl)warningEl.innerHTML=warnings.length?'<div class="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">'+warnings.map(x=>'<p>'+E(x)+'</p>').join('')+'</div>':'';
      const submit=rootEl.querySelector('[data-ord-submit="create"]');if(submit)submit.textContent=ed.mode==='edit'?'Lưu cập nhật':'Lưu & gửi duyệt';
    };
    el.onchange = handler;
    if(el.tagName!=='SELECT')el.oninput=handler;
  });

  const orderForm=rootEl.querySelector('[data-ord-form]');if(orderForm)orderForm.onsubmit=e=>{e.preventDefault();return handleSubmitIntent('create',ctx)};
  rootEl.querySelectorAll('[data-ord-submit]').forEach(btn => {
    btn.onclick = () => handleSubmitIntent(btn.dataset.ordSubmit, ctx);
  });

  const fileInput = rootEl.querySelector('[data-ord-attach-file]');
  if (fileInput) {
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > Core().MAX_ATTACHMENT_BYTES) {
        fileInput.value = '';
        return alert('Tài liệu vượt quá giới hạn tối đa 1 MB.');
      }
      if (!hasServerApi()) return alert('Cần chạy trên máy chủ để lưu tài liệu đính kèm.');
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          await apiReq('/' + encodeURIComponent(fileInput.dataset.id) + '/attachments', {
            method: 'POST',
            body: { fileName: file.name, mimeType: file.type || 'application/octet-stream', contentBase64: reader.result }
          });
          uiState.detail = await apiReq('/' + encodeURIComponent(fileInput.dataset.id));
          ctx.render();
        } catch (err) { alert(err.message); }
      };
      reader.readAsDataURL(file);
    };
  }

  rootEl.querySelectorAll('[data-ord-act]').forEach(btn => {
    btn.onclick = async () => {
      const actName = btn.dataset.ordAct, id = btn.dataset.id;
      if (actName === 'retry') return syncListFromServer(ctx,true);
      if (actName === 'new') return openCreateEditor(ctx);
      if (actName === 'reset-filters') {
        uiState.filters = { stationId: '', customerId: '', projectId: '', status: '', pourFrom: '', pourTo: '', orderNo: '', createdBy: '', grade: '' };
        return ctx.render();
      }
      if (actName === 'add-line' && uiState.editor) {
        uiState.editor.lines.push(defaultLine(ctx,{plannedPourAt:uiState.editor.plannedDeliveryAt}));
        recomputeEditorPreview(ctx);
        return ctx.render();
      }
      if (actName === 'copy-line' && uiState.editor) {
        const src = uiState.editor.lines[Number(btn.dataset.idx)];
        if (src) uiState.editor.lines.splice(Number(btn.dataset.idx) + 1, 0, { ...src, id: 'TMP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), deliveredM3: 0 });
        recomputeEditorPreview(ctx);
        return ctx.render();
      }
      if (actName === 'remove-line' && uiState.editor) {
        if (uiState.editor.lines.length > 1) uiState.editor.lines.splice(Number(btn.dataset.idx), 1);
        recomputeEditorPreview(ctx);
        return ctx.render();
      }
      if (actName === 'detail') return openDetail(id, ctx);
      if (actName === 'edit') {
        const ord = getAllNormalizedOrders(ctx).find(o => o.id === id || o.orderNo === id);
        if (ord) openEditEditor(ord, ctx);
        return;
      }
      if (actName === 'copy') {
        if (!ctx.permit('create')) return;
        if (hasServerApi()) {
          try {
            const res = await apiReq('/' + encodeURIComponent(id) + '/copy', { method: 'POST', body: {} });
            applySharedSyncFromServer(res.sharedSync, ctx);
            uiState.lastLoadedAt = 0;
            openEditEditor(res.order, ctx);
          } catch (e) { alert(e.message); }
        } else {
          const ord = getAllNormalizedOrders(ctx).find(o => o.id === id || o.orderNo === id);
          if (ord) { openCreateEditor(ctx); Object.assign(uiState.editor, { ...ord, mode: 'create', id: null, orderNo: 'Tự sinh khi lưu',status:'Nháp',baseRevision:0,dispatchedTripCount:0,sourceOrderNo:ord.orderNo,plannedDeliveryAt:Core().nowVNISO(new Date(Date.now()+3600000)), lines: ord.lines.map(l => ({ ...l,id:'TMP-'+Date.now()+'-'+Math.random().toString(36).slice(2),plannedPourAt:Core().nowVNISO(new Date(Date.now()+3600000)),deliveredM3:0 })) }); recomputeEditorPreview(ctx); ctx.render(); }
        }
        return;
      }
      if (actName === 'print') {
        const ord = getAllNormalizedOrders(ctx).find(o => o.id === id || o.orderNo === id);
        if (ord) printOrderPdf(ord, ctx);
        return;
      }
      if (actName === 'go-dispatch') {
        uiState.detail = null;
        uiState.pendingDispatchOrderNo = id;
        ctx.openScreen('dispatch');
        return;
      }
      if (actName === 'del-attach') {
        if (!hasServerApi()) return;
        try {
          await apiReq('/' + encodeURIComponent(id) + '/attachments/' + encodeURIComponent(btn.dataset.att), { method: 'DELETE', body: {} });
          uiState.detail = await apiReq('/' + encodeURIComponent(id));
          ctx.render();
        } catch (e) { alert(e.message); }
        return;
      }
      if (['submit', 'release', 'approve', 'reject', 'pause', 'resume', 'cancel'].includes(actName)) {
        return runTransition(id, actName, ctx, ['reject', 'pause', 'cancel'].includes(actName));
      }
    };
  });
}

async function syncDeliveriesToServer(ctx) {
  if (!hasServerApi()) return;
  try {
    if(root.SharedDataSync){await root.SharedDataSync.flush();if(root.SharedDataSync.status().pending)throw Error('Phiếu giao chưa đồng bộ; thử lại sau khi lưu xong.')}
    const res = await apiReq('/sync-deliveries', {
      method: 'POST',
      body: { salesState: { dispatches: ctx.d.dispatches, deliveries: ctx.d.deliveries } }
    });
    applySharedSyncFromServer(res.sharedSync, ctx);
    uiState.lastLoadedAt = 0;
  } catch {}
}

root.SalesOrdersUI = {
  renderOrdersView,
  acceptServerState:applySharedSyncFromServer,
  formatAPIError:formatApiError,
  renderEditorModal,
  renderDetailModal,
  renderDispatchQueueSection,
  openCreateEditor,
  bindOrdersWorkspace,
  syncListFromServer,
  syncDeliveriesToServer,
  consumePendingDispatch: () => { const v = uiState.pendingDispatchOrderNo; uiState.pendingDispatchOrderNo = ''; return v; },
  hasOpenModal: () => Boolean(uiState.editor || uiState.detail)
};

})(typeof window !== 'undefined' ? window : globalThis);
