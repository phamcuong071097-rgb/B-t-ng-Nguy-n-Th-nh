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

const uiState = {
  viewMode: 'tree', // 'tree' | 'flat'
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
  expandedStations: new Set(),
  expandedCustomers: new Set(),
  expandedProjects: new Set(),
  treeInitialized: false,
  serverOrders: null,
  serverSummary: null,
  serverTree: null,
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
  if (!r.ok) throw Error(data?.error || 'Thao tác đơn đặt hàng thất bại (HTTP ' + r.status + ').');
  return data;
}

function applySharedSyncFromServer(sharedSync, ctx) {
  if (!sharedSync || !sharedSync.value) return;
  if (root.SharedDataSync?.acceptRemote) {
    root.SharedDataSync.acceptRemote('beton_sales_module_v2', sharedSync.revision, sharedSync.value);
  }
  const db = ctx.db();
  if (Array.isArray(sharedSync.value.orders)) {
    ctx.d.orders.splice(0, ctx.d.orders.length, ...sharedSync.value.orders);
    db.orders = ctx.d.orders;
  }
  if (Array.isArray(sharedSync.value.quotes)) {
    ctx.d.quotes.splice(0, ctx.d.quotes.length, ...sharedSync.value.quotes);
    db.quotes = ctx.d.quotes;
  }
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

function progressBar(ordered, delivered) {
  const o = N(ordered), d = N(delivered), rem = Math.max(0, Math.round((o - d) * 100) / 100);
  const pct = o > 0 ? Math.min(100, Math.round((d / o) * 100)) : 0;
  return `<div class="min-w-[135px]">
    <div class="flex justify-between text-[11px] font-medium">
      <span>${qty(d)} / ${qty(o)} m³</span>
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
  apiReq('')
    .then(res => {
      uiState.serverOrders = res.items || [];
      uiState.serverSummary = res.summary || null;
      uiState.serverTree = res.tree || null;
      uiState.lastLoadedAt = Date.now();
      const core = Core();
      const projected = uiState.serverOrders.map(core.projectToLegacyOrder);
      ctx.d.orders.splice(0, ctx.d.orders.length, ...projected);
      ctx.db().orders = ctx.d.orders;
      if (!uiState.treeInitialized && uiState.serverOrders.length) {
        uiState.serverOrders.forEach(o => {
          uiState.expandedStations.add(o.stationId);
          uiState.expandedCustomers.add(o.stationId + '|' + o.customerId);
        });
        uiState.treeInitialized = true;
      }
      ctx.render();
    })
    .catch(() => {})
    .finally(() => { uiState.loadingList = false; });
}

function ensureTreeDefaults(tree) {
  if (uiState.treeInitialized || !tree.length) return;
  for (const st of tree) {
    uiState.expandedStations.add(st.stationId);
    for (const c of st.customers) uiState.expandedCustomers.add(st.stationId + '|' + c.customerId);
  }
  uiState.treeInitialized = true;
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
  if (o.status === 'Chờ duyệt' && ctx.canPermit('approve')) {
    btns.push(`<button type="button" data-ord-act="approve" data-id="${E(o.id)}" class="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700">Duyệt</button>`);
  }
  if (['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.totalRemainingM3 > 0) {
    btns.push(`<button type="button" data-ord-act="go-dispatch" data-id="${E(o.orderNo)}" class="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700">Điều phối</button>`);
  }
  btns.push(`<button type="button" data-ord-act="copy" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Sao chép</button>`);
  btns.push(`<button type="button" data-ord-act="print" data-id="${E(o.id)}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">In/PDF</button>`);
  return `<div class="flex flex-wrap gap-1">${btns.join('')}</div>`;
}

function renderOrderRowCompact(o, ctx, showHierarchyCols = false) {
  const data = { ...ctx.db(), ...ctx.d };
  const cust = (data.customers || []).find(c => c.code === o.customerId)?.name || o.customerId;
  const proj = (data.projects || []).find(p => p.code === o.projectId)?.name || o.projectId;
  const stName = ctx.stations().find(s => s.id === o.stationId)?.name || o.stationId;
  const firstPour = (o.lines || []).map(l => l.plannedPourAt).filter(Boolean).sort()[0] || '';
  const gradesSummary = [...new Set((o.lines || []).map(l => l.gradeLabel || l.grade).filter(Boolean))].join(', ');
  const quoteTag = o.quoteId
    ? `<span class="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">BG: ${E(o.quoteId)}</span>`
    : `<span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">Đơn không có báo giá</span>`;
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
      <div class="text-[11px] text-slate-500">${(o.lines || []).length} dòng cấu kiện</div>
    </td>
    <td class="p-2.5 align-top font-mono text-xs">${fmtDateTime(firstPour)}</td>
    <td class="p-2.5 align-top">${progressBar(o.totalOrderedM3, o.totalDeliveredM3)}</td>
    <td class="p-2.5 align-top text-right text-xs">
      <div class="font-bold text-slate-900">${money(o.totalAmount)}</div>
      <div class="text-[10px] text-slate-500">Chưa VAT: ${money(o.subtotalExVat)}</div>
    </td>
    <td class="p-2.5 align-top">${statusPill(o.status)}</td>
    <td class="p-2.5 align-top">${renderOrderQuickActions(o, ctx)}</td>
  </tr>`;
}

function renderTreeLevelHeader(kind, key, title, subtitle, metrics, expanded, levelIndent = 0) {
  const pad = levelIndent === 0 ? 'bg-slate-900 text-white' : levelIndent === 1 ? 'bg-slate-100 text-slate-900' : 'bg-sky-50/70 text-slate-800';
  const badge = levelIndent === 0 ? 'TRẠM' : levelIndent === 1 ? 'KHÁCH HÀNG' : 'CÔNG TRÌNH';
  return `<div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 ${pad} cursor-pointer select-none border-b border-slate-200" data-ord-toggle="${kind}" data-key="${E(key)}">
    <div class="flex items-center gap-2 min-w-0">
      <span class="inline-flex h-5 w-5 items-center justify-center rounded border border-current/30 text-xs font-bold">${expanded ? '−' : '+'}</span>
      <span class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${levelIndent === 0 ? 'bg-red-600 text-white' : 'bg-white text-slate-700 border'}">${badge}</span>
      <span class="font-bold text-xs sm:text-sm truncate">${E(title)}</span>
      ${subtitle ? `<span class="text-[11px] opacity-75 truncate">${E(subtitle)}</span>` : ''}
    </div>
    <div class="flex flex-wrap items-center gap-3 text-xs">
      <span><b>${metrics.orderCount}</b> đơn</span>
      <span>Đặt: <b>${qty(metrics.totalOrderedM3)} m³</b></span>
      <span>Giao: <b>${qty(metrics.totalDeliveredM3)} m³</b></span>
      <span>Còn: <b>${qty(metrics.totalRemainingM3)} m³</b></span>
      <span>Giá trị: <b>${money(metrics.totalAmount)}</b></span>
    </div>
  </div>`;
}

function renderTreeView(items, ctx) {
  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const tree = core.buildOrderHierarchy(items, data);
  ensureTreeDefaults(tree);
  if (!tree.length) {
    return `<div class="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">Không có đơn đặt hàng nào khớp bộ lọc hiện tại.</div>`;
  }
  return `<div class="space-y-3">${tree.map(st => {
    const stOpen = uiState.expandedStations.has(st.stationId);
    const stSub = st.capacity ? `Công suất thiết kế: ${qty(st.capacity)} m³/giờ` : '';
    return `<section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      ${renderTreeLevelHeader('station', st.stationId, `${st.stationId} · ${st.stationName}`, stSub, st, stOpen, 0)}
      ${stOpen ? `<div class="divide-y divide-slate-200">${st.customers.map(c => {
        const cKey = st.stationId + '|' + c.customerId;
        const cOpen = uiState.expandedCustomers.has(cKey);
        return `<div>
          ${renderTreeLevelHeader('customer', cKey, `${c.customerId} · ${c.customerName}`, '', c, cOpen, 1)}
          ${cOpen ? `<div class="space-y-2 bg-slate-50/50 p-2 sm:p-3">${c.projects.map(p => {
            const pKey = cKey + '|' + p.projectId;
            const pOpen = uiState.expandedProjects.has(pKey) || !uiState.treeInitialized || p.orders.length <= 5;
            return `<div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
              ${renderTreeLevelHeader('project', pKey, `${p.projectId} · ${p.projectName}`, p.address || '', p, pOpen, 2)}
              ${pOpen ? `<div class="overflow-x-auto"><table class="min-w-full text-left text-xs">
                <thead class="bg-slate-50 text-slate-500"><tr>
                  <th class="p-2.5">Mã đơn / Nguồn</th>
                  <th class="p-2.5">Mác / Cấu kiện</th>
                  <th class="p-2.5">Giờ đổ dự kiến</th>
                  <th class="p-2.5">Tiến độ (Đặt / Giao / Còn)</th>
                  <th class="p-2.5 text-right">Tổng giá trị</th>
                  <th class="p-2.5">Trạng thái</th>
                  <th class="p-2.5">Thao tác</th>
                </tr></thead>
                <tbody>${p.orders.map(o => renderOrderRowCompact(o, ctx, false)).join('')}</tbody>
              </table></div>` : ''}
            </div>`;
          }).join('')}</div>` : ''}
        </div>`;
      }).join('')}</div>` : ''}
    </section>`;
  }).join('')}</div>`;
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
        <th class="p-2.5">Mác / Cấu kiện</th>
        <th class="p-2.5">Giờ đổ dự kiến</th>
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
  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const all = getAllNormalizedOrders(ctx);
  const f = effectiveFilters(ctx);
  const items = core.filterOrders(all, f, data);
  const stations = ctx.stations();
  const customers = ctx.d.customers || [];
  const projects = (ctx.d.projects || []).filter(p => !f.customerId || p.customerId === f.customerId);
  const grades = [...new Set([...(ctx.db().concreteGrades || []).map(g => g.code), ...all.flatMap(o => (o.lines || []).map(l => l.grade)).filter(Boolean)])];

  const stats = {
    total: items.length,
    pendingApprove: items.filter(o => o.status === 'Chờ duyệt').length,
    waitingDispatch: items.filter(o => o.status === 'Chờ điều phối').length,
    inProgress: items.filter(o => o.status === 'Đang thực hiện').length,
    orderedM3: items.reduce((s, o) => s + o.totalOrderedM3, 0),
    deliveredM3: items.reduce((s, o) => s + o.totalDeliveredM3, 0),
    remainingM3: items.reduce((s, o) => s + o.totalRemainingM3, 0),
    amount: items.reduce((s, o) => s + o.totalAmount, 0)
  };

  return `<div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-black text-slate-900">Đơn Đặt Hàng Bê Tông</h2>
        <p class="text-xs text-slate-500">Quản lý phân cấp Trạm → Khách hàng → Công trình → Đơn đặt hàng; tự động đẩy hàng chờ sang Điều phối.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="inline-flex rounded-lg border bg-white p-0.5 text-xs">
          <button type="button" data-ord-view="tree" class="rounded-md px-3 py-1.5 font-semibold ${uiState.viewMode === 'tree' ? 'bg-slate-900 text-white' : 'text-slate-600'}">Dạng cây</button>
          <button type="button" data-ord-view="flat" class="rounded-md px-3 py-1.5 font-semibold ${uiState.viewMode === 'flat' ? 'bg-slate-900 text-white' : 'text-slate-600'}">Bảng phẳng</button>
        </div>
        ${uiState.viewMode === 'tree' ? `<button type="button" data-ord-act="expand-all" class="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Mở hết</button><button type="button" data-ord-act="collapse-all" class="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Thu gọn</button>` : ''}
        <button type="button" data-act="export" class="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Xuất CSV</button>
        ${ctx.canPermit('create') ? `<button type="button" data-ord-act="new" class="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700">＋ Tạo đơn đặt hàng</button>` : ''}
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <div class="rounded-xl border bg-white p-3.5"><div class="text-[11px] text-slate-500">Tổng số đơn</div><div class="mt-1 text-xl font-black text-slate-900">${stats.total}</div><div class="mt-0.5 text-[11px] text-amber-700">Chờ duyệt: ${stats.pendingApprove}</div></div>
      <div class="rounded-xl border bg-white p-3.5"><div class="text-[11px] text-slate-500">Chờ điều phối / Đang giao</div><div class="mt-1 text-xl font-black text-sky-700">${stats.waitingDispatch} / ${stats.inProgress}</div><div class="mt-0.5 text-[11px] text-slate-500">Sẵn sàng xếp lịch xe</div></div>
      <div class="rounded-xl border bg-white p-3.5"><div class="text-[11px] text-slate-500">Tổng khối lượng đặt</div><div class="mt-1 text-xl font-black text-slate-900">${qty(stats.orderedM3)} m³</div><div class="mt-0.5 text-[11px] text-emerald-700">Đã giao: ${qty(stats.deliveredM3)} m³</div></div>
      <div class="rounded-xl border bg-white p-3.5"><div class="text-[11px] text-slate-500">Khối lượng còn lại</div><div class="mt-1 text-xl font-black text-indigo-700">${qty(stats.remainingM3)} m³</div><div class="mt-0.5 text-[11px] text-slate-500">Cần tiếp tục cấp</div></div>
      <div class="rounded-xl border bg-white p-3.5 col-span-2 lg:col-span-1"><div class="text-[11px] text-slate-500">Tổng giá trị (gồm VAT)</div><div class="mt-1 text-lg font-black text-slate-900">${money(stats.amount)}</div></div>
    </div>

    <section class="rounded-xl border bg-white p-3 shadow-sm">
      <div class="grid gap-2 sm:grid-cols-3 lg:grid-cols-5 text-xs">
        <label class="block"><span class="font-semibold text-slate-600">Trạm cấp</span>
          <select data-ord-filter="stationId" class="mt-1 w-full rounded border p-1.5 text-xs">
            <option value="">Tất cả trạm</option>
            ${stations.map(s => `<option value="${E(s.id)}" ${f.stationId === s.id ? 'selected' : ''}>${E(s.id + ' · ' + s.name)}</option>`).join('')}
          </select>
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Khách hàng</span>
          <select data-ord-filter="customerId" class="mt-1 w-full rounded border p-1.5 text-xs">
            <option value="">Tất cả khách hàng</option>
            ${customers.map(c => `<option value="${E(c.code)}" ${f.customerId === c.code ? 'selected' : ''}>${E(c.code + ' · ' + c.name)}</option>`).join('')}
          </select>
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Công trình</span>
          <select data-ord-filter="projectId" class="mt-1 w-full rounded border p-1.5 text-xs">
            <option value="">Tất cả công trình</option>
            ${projects.map(p => `<option value="${E(p.code)}" ${f.projectId === p.code ? 'selected' : ''}>${E(p.code + ' · ' + p.name)}</option>`).join('')}
          </select>
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Trạng thái</span>
          <select data-ord-filter="status" class="mt-1 w-full rounded border p-1.5 text-xs">
            <option value="">Tất cả trạng thái</option>
            ${core.ORDER_STATUSES.map(st => `<option value="${E(st)}" ${f.status === st ? 'selected' : ''}>${E(st)}</option>`).join('')}
          </select>
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Mác bê tông</span>
          <select data-ord-filter="grade" class="mt-1 w-full rounded border p-1.5 text-xs">
            <option value="">Tất cả mác</option>
            ${grades.map(g => `<option value="${E(g)}" ${f.grade === g ? 'selected' : ''}>${E(g)}</option>`).join('')}
          </select>
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Đổ từ ngày</span>
          <input type="date" data-ord-filter="pourFrom" value="${E(f.pourFrom)}" class="mt-1 w-full rounded border p-1.5 text-xs">
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Đổ đến ngày</span>
          <input type="date" data-ord-filter="pourTo" value="${E(f.pourTo)}" class="mt-1 w-full rounded border p-1.5 text-xs">
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Mã đơn</span>
          <input type="text" data-ord-filter="orderNo" value="${E(f.orderNo)}" placeholder="VD: DH-T01-..." class="mt-1 w-full rounded border p-1.5 text-xs">
        </label>
        <label class="block"><span class="font-semibold text-slate-600">Người tạo / NV KD</span>
          <input type="text" data-ord-filter="createdBy" value="${E(f.createdBy)}" placeholder="Tài khoản / mã NV..." class="mt-1 w-full rounded border p-1.5 text-xs">
        </label>
        <div class="flex items-end gap-2">
          <button type="button" data-ord-act="reset-filters" class="w-full rounded border bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">Xóa bộ lọc</button>
        </div>
      </div>
    </section>

    ${uiState.viewMode === 'tree' ? renderTreeView(items, ctx) : renderFlatView(items, ctx)}
  </div>`;
}

function defaultLine(ctx, overrides = {}) {
  const core = Core();
  const vat = ctx.d.settings?.vatRate !== undefined && ctx.d.settings?.vatRate !== '' ? Number(ctx.d.settings.vatRate) : 10;
  return {
    id: 'TMP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    structureItem: '',
    grade: '',
    gradeLabel: '',
    slump: '12±2',
    additive: '',
    specialRequirements: '',
    orderedM3: 10,
    deliveredM3: 0,
    quoteUnitPrice: null,
    unitPrice: '',
    pumpPriceM3: 0,
    vatRate: Number.isFinite(vat) ? vat : 10,
    plannedPourAt: core.nowVNISO(),
    pourMethod: 'Đổ trực tiếp',
    pourLocation: '',
    siteRoadAccess: '',
    siteWeightLimit: '',
    siteBanHours: '',
    note: '',
    ...overrides
  };
}

function applyQuoteToEditor(editor, quoteId, ctx) {
  const q = (ctx.d.quotes || []).find(x => x.code === quoteId);
  if (!q) return editor;
  const project = (ctx.d.projects || []).find(p => p.code === q.projectId);
  const customer = (ctx.d.customers || []).find(c => c.code === q.customerId);
  const vat = q.vatPercent !== '' && q.vatPercent != null ? Number(q.vatPercent) : (ctx.d.settings?.vatRate ?? 10);
  const lines = (q.lines || []).map((l, idx) => defaultLine(ctx, {
    structureItem: l.location || `Hạng mục ${idx + 1}`,
    grade: l.grade || '',
    gradeLabel: l.gradeLabel || l.grade || '',
    slump: l.slump || '12±2',
    orderedM3: N(l.quantity) > 0 ? N(l.quantity) : 10,
    quoteUnitPrice: N(l.priceM3),
    unitPrice: N(l.priceM3),
    pumpPriceM3: N(l.pumpPriceM3),
    vatRate: Number.isFinite(Number(vat)) ? Number(vat) : 10,
    pourMethod: Core().POUR_METHODS.includes(l.pourMethod) ? l.pourMethod : 'Đổ trực tiếp',
    pourLocation: l.location || '',
    note: l.note || ''
  }));
  return {
    ...editor,
    noQuote: false,
    quoteId: q.code,
    stationId: q.stationId || editor.stationId,
    customerId: q.customerId || editor.customerId,
    projectId: q.projectId || editor.projectId,
    contactName: q.contactName || project?.contactName || editor.contactName,
    contactPhone: q.contactPhone || project?.contactPhone || editor.contactPhone,
    deliveryAddress: project?.address || q.recipientAddress || customer?.address || editor.deliveryAddress,
    paymentTerms: q.paymentTerms || editor.paymentTerms,
    salesOwner: q.sales || editor.salesOwner,
    lines: lines.length ? lines : editor.lines
  };
}

function openCreateEditor(ctx, quoteId = '') {
  const core = Core();
  const st = ctx.stations()[0]?.id || '';
  let editor = {
    mode: 'create',
    id: null,
    orderNo: 'Tự sinh khi lưu (DH-Trạm-yyMM-STT)',
    orderDate: core.todayVN(),
    stationId: st,
    customerId: '',
    projectId: '',
    quoteId: quoteId || '',
    noQuote: !quoteId,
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
  if (quoteId) editor = applyQuoteToEditor(editor, quoteId, ctx);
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
    id: norm.id,
    orderNo: norm.orderNo,
    orderDate: norm.orderDate,
    stationId: norm.stationId,
    customerId: norm.customerId,
    projectId: norm.projectId,
    quoteId: norm.quoteId || '',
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
  const ed = uiState.editor;
  if (!ed) return '';
  const core = Core();
  const data = { ...ctx.db(), ...ctx.d };
  const stations = ctx.stations();
  const customers = ctx.d.customers || [];
  const projects = (ctx.d.projects || []).filter(p => !ed.customerId || p.customerId === ed.customerId);
  const eligibleQuotes = (ctx.d.quotes || []).filter(q => ['Đã duyệt', 'Đã gửi khách', 'Khách chấp nhận', 'Đã chuyển đơn'].includes(q.status));
  const contracts = (ctx.d.contracts || []).filter(c => !ed.customerId || c.customerId === ed.customerId);
  const grades = (ctx.db().concreteGrades || []).map(g => g.code);
  const additives = (ctx.db().materials || []).filter(m => /phụ gia|additive/i.test((m.category || '') + ' ' + (m.name || ''))).map(m => m.name);
  const preview = uiState.previewWarnings || core.validateOrderInput(ed, { data, settings: ctx.d.settings || {}, intent: 'create', existingOrders: getAllNormalizedOrders(ctx) });
  const totals = preview.totals;
  const threshold = preview.priceEval?.thresholdPct ?? 0;

  return `<div class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3" data-ord-close-modal>
    <section class="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" onclick="event.stopPropagation()">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h3 class="text-base font-black text-slate-900">${ed.mode === 'edit' ? 'Chỉnh sửa Đơn Đặt Hàng · ' + E(ed.orderNo) : 'Tạo Đơn Đặt Hàng Mới'}</h3>
          <p class="text-xs text-slate-500">Từ báo giá đã duyệt hoặc đánh dấu "Đơn không có báo giá"; hỗ trợ nhiều hạng mục & kiểm tra công nợ/công suất.</p>
        </div>
        <button type="button" data-ord-close-modal class="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Đóng</button>
      </div>

      ${ed.dispatchedTripCount > 0 ? `<div class="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
        <b>Cảnh báo bảo vệ chuyến xe:</b> Đơn này đã có <b>${ed.dispatchedTripCount}</b> chuyến/lệnh điều phối. Chỉ vai trò có quyền phê duyệt (<code>sales.approve</code>) mới được sửa và bắt buộc ghi lý do.
      </div>` : ''}

      <form data-ord-form class="space-y-4">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div class="flex flex-wrap items-center gap-4 text-xs">
            <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="radio" name="quoteMode" value="quote" ${!ed.noQuote ? 'checked' : ''} data-ord-field="quoteMode"> Tạo từ báo giá đã duyệt
            </label>
            <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="radio" name="quoteMode" value="noQuote" ${ed.noQuote ? 'checked' : ''} data-ord-field="quoteMode"> Đơn không có báo giá
            </label>
            ${ed.noQuote
              ? `<span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">Đang đánh dấu: Đơn không có báo giá</span>`
              : `<div class="flex-1 min-w-[260px]">
                  <select data-ord-field="quoteId" class="w-full rounded border bg-white p-1.5 text-xs">
                    <option value="">— Chọn báo giá đã duyệt trở lên —</option>
                    ${eligibleQuotes.map(q => `<option value="${E(q.code)}" ${ed.quoteId === q.code ? 'selected' : ''}>${E(q.code)} · ${E(q.customerId)} · ${E(q.projectId)} (${E(q.status)})</option>`).join('')}
                  </select>
                </div>`}
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <label class="block font-semibold">Mã đơn (tự sinh)
            <input readonly value="${E(ed.orderNo)}" class="mt-1 w-full rounded border bg-slate-100 p-2 font-mono text-xs">
          </label>
          <label class="block font-semibold">Ngày đặt
            <input type="date" data-ord-field="orderDate" value="${E(ed.orderDate)}" class="mt-1 w-full rounded border p-2 text-xs">
          </label>
          <label class="block font-semibold">Trạm cấp (*)
            <select data-ord-field="stationId" ${ed.dispatchedTripCount > 0 ? 'disabled' : ''} class="mt-1 w-full rounded border p-2 text-xs">
              <option value="">— Chọn trạm —</option>
              ${stations.map(s => `<option value="${E(s.id)}" ${ed.stationId === s.id ? 'selected' : ''}>${E(s.id + ' · ' + s.name)} (${qty(s.capacity || 0)} m³/h)</option>`).join('')}
            </select>
          </label>
          <label class="block font-semibold">NV Kinh doanh phụ trách
            <input type="text" data-ord-field="salesOwner" value="${E(ed.salesOwner)}" placeholder="Mã / tên NVKD" class="mt-1 w-full rounded border p-2 text-xs">
          </label>

          <label class="block font-semibold">Khách hàng (*)
            <select data-ord-field="customerId" class="mt-1 w-full rounded border p-2 text-xs">
              <option value="">— Chọn khách hàng —</option>
              ${customers.map(c => `<option value="${E(c.code)}" ${ed.customerId === c.code ? 'selected' : ''}>${E(c.code + ' · ' + c.name)}</option>`).join('')}
            </select>
          </label>
          <label class="block font-semibold">Công trình (*)
            <select data-ord-field="projectId" class="mt-1 w-full rounded border p-2 text-xs">
              <option value="">— Chọn công trình —</option>
              ${projects.map(p => `<option value="${E(p.code)}" ${ed.projectId === p.code ? 'selected' : ''}>${E(p.code + ' · ' + p.name)}</option>`).join('')}
            </select>
          </label>
          <label class="block font-semibold">Người liên hệ công trình
            <input type="text" data-ord-field="contactName" value="${E(ed.contactName)}" class="mt-1 w-full rounded border p-2 text-xs">
          </label>
          <label class="block font-semibold">SĐT liên hệ công trình
            <input type="tel" data-ord-field="contactPhone" value="${E(ed.contactPhone)}" class="mt-1 w-full rounded border p-2 text-xs">
          </label>

          <label class="block font-semibold sm:col-span-2">Địa chỉ đổ bê tông
            <input type="text" data-ord-field="deliveryAddress" value="${E(ed.deliveryAddress)}" class="mt-1 w-full rounded border p-2 text-xs">
          </label>
          <label class="block font-semibold">Hợp đồng liên kết
            <select data-ord-field="contractNo" class="mt-1 w-full rounded border p-2 text-xs">
              <option value="">— Không gắn hợp đồng —</option>
              ${contracts.map(c => `<option value="${E(c.contractNo || c.code)}" ${ed.contractNo === (c.contractNo || c.code) ? 'selected' : ''}>${E(c.contractNo || c.code)}</option>`).join('')}
            </select>
          </label>
          <label class="block font-semibold">Điều kiện thanh toán
            <input type="text" data-ord-field="paymentTerms" value="${E(ed.paymentTerms)}" placeholder="VD: Thanh toán trước / 30 ngày..." class="mt-1 w-full rounded border p-2 text-xs">
          </label>
          <label class="block font-semibold sm:col-span-2 lg:col-span-4">Ghi chú đơn hàng
            <textarea rows="2" data-ord-field="note" class="mt-1 w-full rounded border p-2 text-xs">${E(ed.note)}</textarea>
          </label>
          ${ed.dispatchedTripCount > 0 ? `<label class="block font-semibold sm:col-span-2 lg:col-span-4 text-red-700">Lý do chỉnh sửa đơn đã xếp chuyến (*)
            <input type="text" data-ord-field="reason" value="${E(ed.reason)}" placeholder="Nhập rõ lý do điều chỉnh..." class="mt-1 w-full rounded border border-red-400 p-2 text-xs">
          </label>` : ''}
        </div>

        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <b class="text-sm text-slate-900">Chi tiết các hạng mục / cấu kiện đổ</b>
              <p class="text-[11px] text-slate-500">Đơn giá nhập là giá chưa VAT. Chênh lệch so với báo giá (ngưỡng duyệt ${threshold}%) được cảnh báo trực tiếp.</p>
            </div>
            <button type="button" data-ord-act="add-line" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50">＋ Thêm dòng chi tiết</button>
          </div>
          <datalist id="ord-structures-list"><option value="Móng"><option value="Cột"><option value="Dầm"><option value="Sàn"><option value="Vách"><option value="Cầu thang"><option value="Đường / Sân bãi"></datalist>
          <datalist id="ord-additives-list">${[...new Set(['Chống thấm B8', 'Đông kết nhanh R7', 'Kéo dài thời gian ninh kết', 'Siêu dẻo', ...additives])].map(a => `<option value="${E(a)}">`).join('')}</datalist>
          <div class="space-y-3">
            ${(totals.lines || []).map((ln, idx) => {
              const rawLn = ed.lines[idx] || {};
              const diff = ln.priceDiffPct;
              const diffHtml = diff !== null && diff !== 0
                ? `<div class="mt-1 text-[10px] font-bold ${Math.abs(diff) > threshold ? 'text-red-700' : 'text-amber-700'}">Lệch BG: ${diff > 0 ? '+' : ''}${diff}% (BG: ${money(ln.quoteUnitPrice)})${Math.abs(diff) > threshold ? ' · Cần duyệt' : ''}</div>`
                : ln.quoteUnitPrice !== null ? `<div class="mt-1 text-[10px] text-emerald-700">Đúng giá BG (${money(ln.quoteUnitPrice)})</div>` : '';
              return `<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
                <div class="mb-2 flex items-center justify-between">
                  <span class="font-bold text-slate-800">Dòng #${idx + 1} · Thành tiền: <span class="text-red-700">${money(ln.lineTotal)}</span> <span class="font-normal text-slate-500">(Chưa VAT: ${money(ln.lineSubtotal)} + VAT ${qty(ln.vatRate)}%: ${money(ln.lineVatAmount)})</span></span>
                  <div class="flex gap-1.5">
                    <button type="button" data-ord-act="copy-line" data-idx="${idx}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100">Sao chép dòng</button>
                    ${ed.lines.length > 1 ? `<button type="button" data-ord-act="remove-line" data-idx="${idx}" class="rounded border bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50">Xóa</button>` : ''}
                  </div>
                </div>
                <div class="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <label class="block font-semibold">Cấu kiện / Hạng mục (*)
                    <input list="ord-structures-list" data-ord-line="${idx}" data-key="structureItem" value="${E(rawLn.structureItem)}" placeholder="Móng, cột, dầm, sàn..." class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">Mác bê tông (*)
                    <select data-ord-line="${idx}" data-key="grade" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                      <option value="">— Chọn mác —</option>
                      ${[...new Set([...grades, ln.grade].filter(Boolean))].map(g => `<option value="${E(g)}" ${ln.grade === g ? 'selected' : ''}>${E(g)}</option>`).join('')}
                    </select>
                  </label>
                  <label class="block font-semibold">Độ sụt (cm)
                    <input type="text" data-ord-line="${idx}" data-key="slump" value="${E(rawLn.slump)}" placeholder="VD: 12±2" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">Phụ gia / Y/C đặc biệt
                    <input list="ord-additives-list" data-ord-line="${idx}" data-key="additive" value="${E(rawLn.additive)}" placeholder="VD: R7, chống thấm..." class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">KL đặt (m³) (*)
                    <input type="number" step="any" min="0.1" data-ord-line="${idx}" data-key="orderedM3" value="${E(rawLn.orderedM3)}" class="mt-1 w-full rounded border bg-white p-1.5 text-xs font-bold">
                  </label>
                  <label class="block font-semibold">Đơn giá BT chưa VAT (*)
                    <input type="number" step="any" min="0" data-ord-line="${idx}" data-key="unitPrice" value="${E(rawLn.unitPrice)}" class="mt-1 w-full rounded border bg-white p-1.5 text-xs font-bold">
                    ${diffHtml}
                  </label>
                  <label class="block font-semibold">Giá bơm (đ/m³)
                    <input type="number" step="any" min="0" data-ord-line="${idx}" data-key="pumpPriceM3" value="${E(rawLn.pumpPriceM3)}" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">Thuế VAT (%)
                    <input type="number" step="any" min="0" max="100" data-ord-line="${idx}" data-key="vatRate" value="${E(rawLn.vatRate)}" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">Ngày giờ đổ dự kiến (*)
                    <input type="datetime-local" data-ord-line="${idx}" data-key="plannedPourAt" value="${E(rawLn.plannedPourAt)}" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold">Phương thức đổ (*)
                    <select data-ord-line="${idx}" data-key="pourMethod" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                      ${core.POUR_METHODS.map(m => `<option value="${E(m)}" ${ln.pourMethod === m ? 'selected' : ''}>${E(m)}</option>`).join('')}
                    </select>
                  </label>
                  <label class="block font-semibold sm:col-span-2">Vị trí đổ cụ thể
                    <input type="text" data-ord-line="${idx}" data-key="pourLocation" value="${E(rawLn.pourLocation)}" placeholder="VD: Trục A-C tầng 2" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold sm:col-span-2">ĐK hiện trường: Đường vào
                    <input type="text" data-ord-line="${idx}" data-key="siteRoadAccess" value="${E(rawLn.siteRoadAccess)}" placeholder="Đường rộng 6m, xe bồn vào thẳng..." class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold sm:col-span-2">ĐK hiện trường: Tải trọng cầu/đường
                    <input type="text" data-ord-line="${idx}" data-key="siteWeightLimit" value="${E(rawLn.siteWeightLimit)}" placeholder="VD: Tối đa 25 tấn" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                  <label class="block font-semibold sm:col-span-2">ĐK hiện trường: Giờ cấm tải
                    <input type="text" data-ord-line="${idx}" data-key="siteBanHours" value="${E(rawLn.siteBanHours)}" placeholder="VD: Cấm 06:00-09:00, 16:00-20:00" class="mt-1 w-full rounded border bg-white p-1.5 text-xs">
                  </label>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="grid gap-3 md:grid-cols-2">
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <b class="text-slate-800">Kiểm tra nghiệp vụ & Cảnh báo trực tiếp</b>
            ${preview.debtWarning?.hasWarning
              ? `<div class="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-900"><b>Cảnh báo công nợ (không chặn):</b><ul class="list-disc pl-4">${preview.debtWarning.messages.map(m => `<li>${E(m)}</li>`).join('')}</ul></div>`
              : `<div class="text-emerald-700">✓ Công nợ khách hàng bình thường.</div>`}
            ${preview.capacityWarning?.hasWarning
              ? `<div class="rounded-lg border border-orange-300 bg-orange-50 p-2 text-orange-900"><b>Cảnh báo vượt công suất trạm (không chặn):</b><ul class="list-disc pl-4">${preview.capacityWarning.messages.map(m => `<li>${E(m)}</li>`).join('')}</ul></div>`
              : `<div class="text-emerald-700">✓ Trong công suất thiết kế theo khung giờ của trạm.</div>`}
            ${preview.priceEval?.warnings?.length
              ? `<div class="rounded-lg border ${preview.priceEval.requiresApproval ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'} p-2"><b>Cảnh báo lệch giá so với báo giá:</b><ul class="list-disc pl-4">${preview.priceEval.messages.map(m => `<li>${E(m)}</li>`).join('')}</ul></div>`
              : ''}
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs text-white flex flex-col justify-between">
            <div class="space-y-1.5">
              <div class="flex justify-between"><span>Tổng khối lượng đặt:</span><b class="text-base">${qty(totals.totalOrderedM3)} m³</b></div>
              <div class="flex justify-between text-slate-300"><span>Thành tiền chưa VAT:</span><span>${money(totals.subtotalExVat)}</span></div>
              <div class="flex justify-between text-slate-300"><span>Tiền thuế VAT:</span><span>${money(totals.vatAmount)}</span></div>
              <div class="flex justify-between border-t border-slate-700 pt-2 text-sm"><span>Tổng thanh toán:</span><b class="text-base text-amber-300">${money(totals.totalAmount)}</b></div>
            </div>
            <div class="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" data-ord-submit="draft" class="rounded-lg border border-slate-500 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800">Lưu nháp</button>
              <button type="button" data-ord-submit="submit" class="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400">Gửi duyệt</button>
              <button type="button" data-ord-submit="create" class="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500">${ed.mode === 'edit' && ed.status !== 'Nháp' ? 'Lưu cập nhật' : (preview.approvalRequired ? 'Tạo đơn (Gửi duyệt)' : 'Tạo đơn → Điều phối')}</button>
            </div>
          </div>
        </div>
      </form>
    </section>
  </div>`;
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
    actionBtns.push(`<button type="button" data-ord-act="release" data-id="${E(o.id)}" class="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white">${o.approvalRequired ? 'Gửi duyệt' : 'Tạo đơn → Điều phối'}</button>`);
  }
  if (o.status === 'Chờ duyệt' && ctx.canPermit('approve')) {
    actionBtns.push(`<button type="button" data-ord-act="approve" data-id="${E(o.id)}" class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Duyệt → Điều phối</button>`);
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
  if (['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.totalRemainingM3 > 0) {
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
            ${o.quoteId ? `<span class="rounded bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">Từ báo giá: ${E(o.quoteId)}</span>` : `<span class="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Đơn không có báo giá</span>`}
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
        <div><span class="text-slate-500">Địa chỉ đổ</span><div class="font-bold text-slate-900">${E(o.deliveryAddress || '—')}</div></div>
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
              <th class="p-2">#</th><th class="p-2">Hạng mục / Vị trí</th><th class="p-2">Mác / Độ sụt / Phụ gia</th>
              <th class="p-2">Giờ đổ / Phương thức</th><th class="p-2">Điều kiện hiện trường</th>
              <th class="p-2">Đặt / Giao / Còn (m³)</th><th class="p-2 text-right">Đơn giá / VAT / Thành tiền</th>
            </tr></thead>
            <tbody>${(o.lines || []).map(l => `<tr class="border-t">
              <td class="p-2 font-mono">${l.lineNo}</td>
              <td class="p-2"><b>${E(l.structureItem)}</b><div class="text-[11px] text-slate-500">${E(l.pourLocation || '—')}</div></td>
              <td class="p-2"><b>${E(l.gradeLabel || l.grade)}</b> · Sụt ${E(l.slump || '—')}<div class="text-[11px] text-slate-500">${E(l.additive || 'Không phụ gia')}</div></td>
              <td class="p-2"><div class="font-mono">${fmtDateTime(l.plannedPourAt)}</div><div class="text-[11px] text-slate-600">${E(l.pourMethod)}</div></td>
              <td class="p-2 text-[11px] text-slate-600">Đường: ${E(l.siteRoadAccess || '—')}<br>Tải: ${E(l.siteWeightLimit || '—')} · Cấm: ${E(l.siteBanHours || '—')}</td>
              <td class="p-2">${progressBar(l.orderedM3, l.deliveredM3)}</td>
              <td class="p-2 text-right">
                <div>BT: ${money(l.unitPrice)}${l.priceDiffPct ? ` <span class="text-[10px] text-amber-700">(${l.priceDiffPct > 0 ? '+' : ''}${l.priceDiffPct}%)</span>` : ''}</div>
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
    <td>${E(l.gradeLabel || l.grade)}<br><small>Sụt: ${E(l.slump || '—')}${l.additive ? ' · ' + E(l.additive) : ''}</small></td>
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
  <h2>ĐƠN ĐẶT HÀNG BÊ TÔNG THƯƠNG PHẨM</h2>
  <div class="meta">
    <div><b>Mã đơn:</b> ${E(order.orderNo)}</div><div><b>Ngày đặt:</b> ${fmtDate(order.orderDate)}</div>
    <div><b>Khách hàng:</b> ${E(cust?.name || order.customerId)}</div><div><b>Trạng thái:</b> ${E(order.status)}</div>
    <div><b>Công trình:</b> ${E(proj?.name || order.projectId)}</div><div><b>Nguồn giá:</b> ${order.quoteId ? E(order.quoteId) : 'Đơn không có báo giá'}</div>
    <div><b>Địa chỉ đổ:</b> ${E(order.deliveryAddress || '—')}</div><div><b>Liên hệ:</b> ${E(order.contactName || '—')} (${E(order.contactPhone || '—')})</div>
  </div>
  <table><thead><tr><th>STT</th><th>Hạng mục / Vị trí</th><th>Mác / Độ sụt / Phụ gia</th><th>Giờ đổ / P.Thức</th><th>KL (m³)</th><th>Đơn giá (chưa VAT)</th><th>VAT</th><th>Thành tiền</th></tr></thead>
  <tbody>${rowsHtml}</tbody></table>
  <div class="totals">
    <div>Tổng khối lượng: <b>${qty(order.totalOrderedM3)} m³</b> (Đã giao: ${qty(order.totalDeliveredM3)} m³ · Còn lại: ${qty(order.totalRemainingM3)} m³)</div>
    <div>Tổng chưa VAT: ${money(order.subtotalExVat)} · Thuế VAT: ${money(order.vatAmount)}</div>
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
  const queue = all.filter(o => ['Chờ điều phối', 'Đang thực hiện'].includes(o.status) && o.totalRemainingM3 > 0);
  if (!queue.length) {
    return `<div class="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">Hàng chờ Điều phối hiện chưa có đơn ở trạng thái Chờ điều phối / Đang thực hiện còn khối lượng.</div>`;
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
        <th class="p-2">Giờ đổ / Phương thức</th><th class="p-2">Hiện trường</th><th class="p-2">Còn lại (m³)</th><th class="p-2">Tác vụ</th>
      </tr></thead>
      <tbody>${queue.flatMap(o => {
        const cust = (data.customers || []).find(c => c.code === o.customerId)?.name || o.customerId;
        const proj = (data.projects || []).find(p => p.code === o.projectId)?.name || o.projectId;
        return (o.lines || []).filter(l => l.remainingM3 > 0).map(l => `<tr class="border-t hover:bg-slate-50 ${uiState.pendingDispatchOrderNo === o.orderNo ? 'bg-amber-50' : ''}">
          <td class="p-2"><b class="font-mono text-red-700">${E(o.orderNo)}</b><div class="text-[11px] text-slate-500">${E(o.stationId)} · ${statusPill(o.status)}</div></td>
          <td class="p-2"><b>${E(cust)}</b><div class="text-[11px] text-slate-500">${E(proj)} · ${E(o.contactName)} ${E(o.contactPhone)}</div></td>
          <td class="p-2"><b>${E(l.structureItem)}</b> · ${E(l.gradeLabel || l.grade)}<div class="text-[11px] text-slate-500">Sụt ${E(l.slump || '—')}${l.additive ? ' · ' + E(l.additive) : ''}</div></td>
          <td class="p-2 font-mono">${fmtDateTime(l.plannedPourAt)}<div class="font-sans text-[11px] text-slate-600">${E(l.pourMethod)}</div></td>
          <td class="p-2 text-[11px] text-slate-600">${E(l.siteRoadAccess || o.deliveryAddress || '—')}${l.siteBanHours ? '<br>Cấm: ' + E(l.siteBanHours) : ''}</td>
          <td class="p-2 font-bold text-indigo-700">${qty(l.remainingM3)} / ${qty(l.orderedM3)}</td>
          <td class="p-2"><button type="button" data-act="new-dispatch" data-id="${E(o.orderNo)}" data-line="${E(l.id)}" class="rounded bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700">Xếp lịch xe</button></td>
        </tr>`);
      }).join('')}</tbody>
    </table></div>
  </section>`;
}

async function handleSubmitIntent(intent, ctx) {
  const ed = uiState.editor;
  if (!ed) return;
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

  try {
    let savedOrder;
    if (hasServerApi()) {
      const res = ed.mode === 'edit'
        ? await apiReq('/' + encodeURIComponent(ed.id), { method: 'PUT', body: { ...ed, intent } })
        : await apiReq('', { method: 'POST', body: { ...ed, intent } });
      savedOrder = res.order;
      applySharedSyncFromServer(res.sharedSync, ctx);
      uiState.lastLoadedAt = 0;
    } else {
      const now = new Date().toISOString();
      const status = intent === 'draft' ? 'Nháp' : (intent === 'submit' || val.approvalRequired) ? 'Chờ duyệt' : 'Chờ điều phối';
      const orderNo = ed.mode === 'edit' ? ed.orderNo : `DH-${val.station.id}-${ed.orderDate.slice(2, 4)}${ed.orderDate.slice(5, 7)}-${String(ctx.d.orders.length + 1).padStart(3, '0')}`;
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
        updatedAt: now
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

    if (savedOrder?.status === 'Chờ điều phối' && intent === 'create') {
      uiState.pendingDispatchOrderNo = savedOrder.orderNo;
      ctx.openScreen('dispatch');
      return;
    }
    if (savedOrder?.status === 'Chờ duyệt' && intent === 'create') {
      alert('Đơn có dòng vượt ngưỡng lệch giá cho phép nên đã chuyển sang trạng thái Chờ duyệt.');
    }
    ctx.render();
  } catch (error) {
    alert(error.message);
  }
}

async function runTransition(orderId, actionName, ctx, needReason = false) {
  const order = getAllNormalizedOrders(ctx).find(o => o.id === orderId || o.orderNo === orderId);
  if (!order) return;
  if (actionName === 'approve' || actionName === 'reject') { if (!ctx.permit('approve')) return; }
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
      if (res.order?.status === 'Chờ điều phối' && actionName === 'release') {
        uiState.detail = null;
        uiState.pendingDispatchOrderNo = res.order.orderNo;
        ctx.openScreen('dispatch');
        return;
      }
    } else {
      const raw = ctx.d.orders.find(x => x.id === order.id || x.orderNo === order.orderNo);
      if (raw) {
        if (actionName === 'approve' || actionName === 'release') raw.status = 'Chờ điều phối';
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
  rootEl.querySelectorAll('[data-ord-view]').forEach(btn => {
    btn.onclick = () => { uiState.viewMode = btn.dataset.ordView; ctx.render(); };
  });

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

  rootEl.querySelectorAll('[data-ord-toggle]').forEach(el => {
    el.onclick = () => {
      const kind = el.dataset.ordToggle, key = el.dataset.key;
      const set = kind === 'station' ? uiState.expandedStations : kind === 'customer' ? uiState.expandedCustomers : uiState.expandedProjects;
      if (set.has(key)) set.delete(key); else set.add(key);
      ctx.render();
    };
  });

  rootEl.querySelectorAll('[data-ord-close-modal]').forEach(el => {
    el.onclick = () => { uiState.editor = null; uiState.detail = null; ctx.render(); };
  });

  rootEl.querySelectorAll('[data-ord-field]').forEach(el => {
    const field = el.dataset.ordField;
    el.onchange = () => {
      const ed = uiState.editor;
      if (!ed) return;
      if (field === 'quoteMode') {
        ed.noQuote = el.value === 'noQuote';
        if (ed.noQuote) ed.quoteId = '';
      } else if (field === 'quoteId') {
        uiState.editor = applyQuoteToEditor(ed, el.value, ctx);
      } else if (field === 'customerId') {
        ed.customerId = el.value;
        ed.projectId = '';
        const c = (ctx.d.customers || []).find(x => x.code === el.value);
        if (c && !ed.deliveryAddress) ed.deliveryAddress = c.address || '';
      } else if (field === 'projectId') {
        ed.projectId = el.value;
        const p = (ctx.d.projects || []).find(x => x.code === el.value);
        if (p) {
          if (p.contactName) ed.contactName = p.contactName;
          if (p.contactPhone) ed.contactPhone = p.contactPhone;
          if (p.address) ed.deliveryAddress = p.address;
        }
      } else {
        ed[field] = el.value;
      }
      recomputeEditorPreview(ctx);
      ctx.render();
    };
  });

  rootEl.querySelectorAll('[data-ord-line]').forEach(el => {
    const idx = Number(el.dataset.ordLine), key = el.dataset.key;
    const handler = () => {
      const ed = uiState.editor;
      if (!ed || !ed.lines[idx]) return;
      ed.lines[idx][key] = el.value;
      if (key === 'grade') ed.lines[idx].gradeLabel = el.value;
      recomputeEditorPreview(ctx);
      if (el.tagName === 'SELECT' || ['orderedM3', 'unitPrice', 'pumpPriceM3', 'vatRate', 'plannedPourAt'].includes(key)) {
        const focusAttr = `[data-ord-line="${idx}"][data-key="${key}"]`;
        ctx.render();
        const nextEl = rootEl.querySelector(focusAttr);
        if (nextEl && el.tagName !== 'SELECT') nextEl.focus();
      }
    };
    el.onchange = handler;
  });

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
      if (actName === 'new') return openCreateEditor(ctx);
      if (actName === 'reset-filters') {
        uiState.filters = { stationId: '', customerId: '', projectId: '', status: '', pourFrom: '', pourTo: '', orderNo: '', createdBy: '', grade: '' };
        return ctx.render();
      }
      if (actName === 'expand-all') {
        const all = getAllNormalizedOrders(ctx);
        all.forEach(o => { uiState.expandedStations.add(o.stationId); uiState.expandedCustomers.add(o.stationId + '|' + o.customerId); uiState.expandedProjects.add(o.stationId + '|' + o.customerId + '|' + o.projectId); });
        uiState.treeInitialized = true;
        return ctx.render();
      }
      if (actName === 'collapse-all') {
        uiState.expandedStations.clear(); uiState.expandedCustomers.clear(); uiState.expandedProjects.clear();
        uiState.treeInitialized = true;
        return ctx.render();
      }
      if (actName === 'add-line' && uiState.editor) {
        uiState.editor.lines.push(defaultLine(ctx));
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
          if (ord) { openCreateEditor(ctx, ord.quoteId || ''); Object.assign(uiState.editor, { ...ord, mode: 'create', id: null, orderNo: 'Tự sinh khi lưu', lines: ord.lines.map(l => ({ ...l, deliveredM3: 0 })) }); recomputeEditorPreview(ctx); ctx.render(); }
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
