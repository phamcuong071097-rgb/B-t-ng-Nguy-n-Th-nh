(function(root){
'use strict';
const Pricing=()=>root.SalesPricing||(typeof require==='function'?require('./sales_pricing.js'):null);

const ORDER_STATUSES = ['Nháp', 'Chờ duyệt', 'Chờ điều phối', 'Đang thực hiện', 'Hoàn thành', 'Tạm dừng', 'Đã hủy'];
const DISPATCHABLE_STATUSES = ['Chờ điều phối', 'Đang thực hiện'];
const POUR_METHODS = ['Bơm cần', 'Bơm tĩnh', 'Đổ trực tiếp'];
const MAX_ATTACHMENT_BYTES = 1048576; // 1 MB
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv'
]);

const num = (v, fallback = 0) => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const round2 = v => Math.round((Number(v) || 0) * 100) / 100;
const round0 = v => Math.round(Number(v) || 0);

function nowVNISO(now = new Date()) {
  const d = new Date(now);
  return new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 16);
}

function todayVN(now = new Date()) {
  return nowVNISO(now).slice(0, 10);
}

function normalizePourAt(raw, fallbackDate) {
  const s = String(raw || '').trim();
  if (!s) return (fallbackDate || todayVN()) + 'T07:00';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + 'T07:00';
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s)) return s.replace(' ', 'T').slice(0, 16);
  return s;
}

function mapLegacyStatus(status) {
  const map = {
    'Mới': 'Chờ điều phối',
    'Đã điều độ': 'Đang thực hiện',
    'Hủy': 'Đã hủy',
    'Bị chặn': 'Tạm dừng'
  };
  if (ORDER_STATUSES.includes(status)) return status;
  return map[status] || 'Chờ điều phối';
}

function computeLine(line, idx = 0) {
  const orderedM3 = num(line.orderedM3 ?? line.orderM3, 0);
  const deliveredM3 = Math.max(0, num(line.deliveredM3, 0));
  const remainingM3 = Math.max(0, round2(orderedM3 - deliveredM3));
  const unitPrice = Math.max(0, num(line.unitPrice ?? line.priceM3, 0));
  const pumpPriceM3 = Math.max(0, num(line.pumpPriceM3, 0));
  const vatRate = Math.min(100, Math.max(0, num(line.vatRate, 10)));
  const quoteUnitPrice = line.quoteUnitPrice === '' || line.quoteUnitPrice === null || line.quoteUnitPrice === undefined
    ? null
    : num(line.quoteUnitPrice, null);
  const priceDiffPct = quoteUnitPrice !== null && quoteUnitPrice > 0
    ? round2(((unitPrice - quoteUnitPrice) / quoteUnitPrice) * 100)
    : null;
  const lineSubtotal = round0(orderedM3 * (unitPrice + pumpPriceM3));
  const lineVatAmount = round0(lineSubtotal * vatRate / 100);
  const lineTotal = lineSubtotal + lineVatAmount;
  const gradeRaw = String(line.grade || line.itemCode || line.itemName || '').trim().toUpperCase();
  const grade = gradeRaw.replace(/R28$/, '');
  const gradeLabel = String(line.gradeLabel || gradeRaw || grade).trim();
  const lineStatus = line.lineStatus || (remainingM3 <= 0 && orderedM3 > 0 ? 'Hoàn thành' : deliveredM3 > 0 ? 'Đang giao' : 'Chờ điều phối');

  return {
    id: String(line.id || ('DOL-' + (idx + 1))),
    lineNo: Number(line.lineNo || (idx + 1)),
    structureItem: String(line.structureItem || line.location || 'Cấu kiện đổ bê tông').trim(),
    grade,
    gradeLabel,
    itemCode: String(line.itemCode || grade).trim(),
    itemName: String(line.itemName || gradeLabel).trim(),
    unit: String(line.unit || 'm³').trim(),
    slump: String(line.slump || '').trim(),
    additive: String(line.additive || '').trim(),
    specialRequirements: String(line.specialRequirements || '').trim(),
    orderedM3: round2(orderedM3),
    deliveredM3: round2(deliveredM3),
    remainingM3,
    quoteUnitPrice,
    unitPrice,
    priceDiffPct,
    pumpPriceM3,
    vatRate,
    lineSubtotal,
    lineVatAmount,
    lineTotal,
    plannedPourAt: normalizePourAt(line.plannedPourAt, line.deliveryDate),
    pourMethod: POUR_METHODS.includes(line.pourMethod) ? line.pourMethod : 'Đổ trực tiếp',
    pourLocation: String(line.pourLocation || line.location || '').trim(),
    siteRoadAccess: String(line.siteRoadAccess || '').trim(),
    siteWeightLimit: String(line.siteWeightLimit || '').trim(),
    siteBanHours: String(line.siteBanHours || '').trim(),
    lineStatus,
    note: String(line.note || '').trim()
  };
}

function computeTotals(lines) {
  const computed = (lines || []).map((l, i) => computeLine(l, i));
  const totalOrderedM3 = round2(computed.reduce((s, l) => s + l.orderedM3, 0));
  const totalDeliveredM3 = round2(computed.reduce((s, l) => s + l.deliveredM3, 0));
  const totalRemainingM3 = round2(computed.reduce((s, l) => s + l.remainingM3, 0));
  const subtotalExVat = round0(computed.reduce((s, l) => s + l.lineSubtotal, 0));
  const vatAmount = round0(computed.reduce((s, l) => s + l.lineVatAmount, 0));
  const totalAmount = subtotalExVat + vatAmount;
  const taxGroups=new Map();
  for(const line of computed){const group=taxGroups.get(line.vatRate)||{rate:line.vatRate,base:0,amount:0};group.base+=line.lineSubtotal;group.amount+=line.lineVatAmount;taxGroups.set(line.vatRate,group)}
  const vatBreakdown=[...taxGroups.values()].sort((a,b)=>a.rate-b.rate);
  return { lines: computed, totalOrderedM3, totalDeliveredM3, totalRemainingM3, subtotalExVat, vatAmount, totalAmount, vatBreakdown };
}

function normalizeOrder(raw, data = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const orderNo = String(raw.orderNo || raw.order_no || raw.code || '').trim();
  const status = mapLegacyStatus(raw.status);
  const rawLines = Array.isArray(raw.lines) && raw.lines.length
    ? raw.lines
    : [{
        id: (raw.id || orderNo || 'legacy') + '-L1',
        lineNo: 1,
        structureItem: raw.structureItem || raw.location || 'Hạng mục chính',
        grade: raw.grade || '',
        gradeLabel: raw.gradeLabel || raw.grade || '',
        slump: raw.slump || '',
        additive: raw.additive || '',
        specialRequirements: raw.specialRequirements || '',
        orderedM3: num(raw.orderM3 ?? raw.totalOrderedM3, 0),
        deliveredM3: num(raw.deliveredM3 ?? raw.totalDeliveredM3, 0),
        unitPrice: num(raw.priceM3 ?? raw.unitPrice, 0),
        pumpPriceM3: num(raw.pumpPriceM3, 0),
        vatRate: num(raw.vatRate, 10),
        plannedPourAt: normalizePourAt(raw.plannedPourAt, raw.deliveryDate || raw.orderDate),
        pourMethod: raw.pourMethod || 'Đổ trực tiếp',
        pourLocation: raw.location || '',
        siteRoadAccess: raw.siteRoadAccess || '',
        siteWeightLimit: raw.siteWeightLimit || '',
        siteBanHours: raw.siteBanHours || '',
        note: raw.note || ''
      }];

  const totals = computeTotals(rawLines);
  const project = (data.projects || []).find(p => p.code === (raw.projectId || raw.project_id));
  const customer = (data.customers || []).find(c => c.code === (raw.customerId || raw.customer_id));
  const firstLine = totals.lines[0] || {};
  const quoteId = raw.quoteId ?? raw.quote_id ?? raw.quoteNo ?? null;

  return {
    id: String(raw.id || orderNo),
    orderNo,
    orderDate: String(raw.orderDate || raw.order_date || todayVN()).slice(0, 10),
    deliveryDate: String(raw.deliveryDate || firstLine.plannedPourAt || raw.orderDate || todayVN()).slice(0, 10),
    stationId: String(raw.stationId || raw.station_id || '').trim(),
    customerId: String(raw.customerId || raw.customer_id || '').trim(),
    projectId: String(raw.projectId || raw.project_id || '').trim(),
    quoteId: quoteId ? String(quoteId) : null,
    priceSheetId: String(raw.priceSheetId || raw.price_sheet_id || ''),
    noQuote: Boolean(raw.noQuote ?? raw.no_quote ?? !quoteId),
    contractNo: String(raw.contractNo || raw.contract_no || '').trim(),
    contactName: String(raw.contactName ?? raw.contact_name ?? project?.contactName ?? '').trim(),
    contactPhone: String(raw.contactPhone ?? raw.contact_phone ?? project?.contactPhone ?? '').trim(),
    deliveryAddress: String(raw.deliveryAddress ?? raw.delivery_address ?? project?.address ?? customer?.address ?? '').trim(),
    paymentTerms: String(raw.paymentTerms ?? raw.payment_terms ?? '').trim(),
    note: String(raw.note || '').trim(),
    salesOwner: String(raw.salesOwner ?? raw.sales_owner ?? raw.sales ?? '').trim(),
    status,
    approvalRequired: Boolean(raw.approvalRequired ?? raw.approval_required ?? false),
    approvalReasons: Array.isArray(raw.approvalReasons) ? raw.approvalReasons : [],
    debtWarning: raw.debtWarning || null,
    capacityWarning: raw.capacityWarning || null,
    lines: totals.lines,
    // Legacy compatibility summary fields for Dispatch / Delivery / ERP_DB.orders
    grade: firstLine.grade || String(raw.grade || ''),
    pourMethod: firstLine.pourMethod || 'Đổ trực tiếp',
    location: firstLine.pourLocation || firstLine.structureItem || '',
    orderM3: totals.totalOrderedM3,
    deliveredM3: totals.totalDeliveredM3,
    remainingM3: totals.totalRemainingM3,
    priceM3: firstLine.unitPrice || 0,
    pumpPriceM3: firstLine.pumpPriceM3 || 0,
    totalOrderedM3: totals.totalOrderedM3,
    totalDeliveredM3: totals.totalDeliveredM3,
    totalRemainingM3: totals.totalRemainingM3,
    subtotalExVat: totals.subtotalExVat,
    vatAmount: totals.vatAmount,
    totalAmount: totals.totalAmount,
    dispatchedTripCount: Number(raw.dispatchedTripCount ?? raw.dispatched_trip_count ?? 0),
    sourceOrderNo: raw.sourceOrderNo || raw.source_order_no || null,
    revision: Number(raw.revision || 1),
    createdBy: String(raw.createdBy || raw.created_by || ''),
    createdAt: String(raw.createdAt || raw.created_at || ''),
    updatedBy: String(raw.updatedBy || raw.updated_by || ''),
    updatedAt: String(raw.updatedAt || raw.updated_at || ''),
    submittedBy: raw.submittedBy || raw.submitted_by || null,
    submittedAt: raw.submittedAt || raw.submitted_at || null,
    approvedBy: raw.approvedBy || raw.approved_by || null,
    approvedAt: raw.approvedAt || raw.approved_at || null,
    pausedBy: raw.pausedBy || raw.paused_by || null,
    pausedAt: raw.pausedAt || raw.paused_at || null,
    pauseReason: raw.pauseReason || raw.pause_reason || '',
    cancelledBy: raw.cancelledBy || raw.cancelled_by || null,
    cancelledAt: raw.cancelledAt || raw.cancelled_at || null,
    cancelReason: raw.cancelReason || raw.cancel_reason || ''
  };
}

function projectToLegacyOrder(order) {
  const first = (order.lines || [])[0] || {};
  return {
    id: order.id,
    orderNo: order.orderNo,
    orderDate: order.orderDate,
    deliveryDate: String(first.plannedPourAt || order.orderDate).slice(0, 10),
    stationId: order.stationId,
    customerId: order.customerId,
    projectId: order.projectId,
    quoteId: order.quoteId,
    priceSheetId: order.priceSheetId || '',
    noQuote: order.noQuote,
    contractNo: order.contractNo,
    contactName: order.contactName,
    contactPhone: order.contactPhone,
    deliveryAddress: order.deliveryAddress,
    paymentTerms: order.paymentTerms,
    note: order.note,
    sales: order.salesOwner,
    salesOwner: order.salesOwner,
    grade: first.grade || order.grade || '',
    pourMethod: first.pourMethod || order.pourMethod || 'Đổ trực tiếp',
    location: first.pourLocation || first.structureItem || order.location || '',
    orderM3: order.totalOrderedM3,
    deliveredM3: order.totalDeliveredM3,
    remainingM3: order.totalRemainingM3,
    priceM3: first.unitPrice ?? order.priceM3 ?? 0,
    pumpPriceM3: first.pumpPriceM3 ?? order.pumpPriceM3 ?? 0,
    totalAmount: order.totalAmount,
    subtotalExVat: order.subtotalExVat,
    vatAmount: order.vatAmount,
    status: order.status,
    dispatchedTripCount: order.dispatchedTripCount || 0,
    lines: order.lines,
    approvalRequired: order.approvalRequired,
    approvedAt: order.approvedAt || null,
    approvedBy: order.approvedBy || null,
    approvalReasons: order.approvalReasons,
    debtWarning: order.debtWarning,
    capacityWarning: order.capacityWarning,
    revision: order.revision,
    createdBy: order.createdBy,
    createdAt: order.createdAt,
    updatedBy: order.updatedBy,
    updatedAt: order.updatedAt
  };
}

function evaluateDebtWarning(customer, orderTotalAmount, data = {}, settings = {}, now = new Date()) {
  if (!customer) return null;
  const today = todayVN(now);
  const invoices = (data.salesInvoices || []).filter(i => i.customerId === customer.code && !/hủy/i.test(i.status || ''));
  const receipts = data.receipts || [];
  const paidOf = inv => {
    const rs = receipts.filter(r => r.invoiceNo === inv.invoiceNo);
    return rs.length ? rs.reduce((s, r) => s + num(r.amount, 0), 0) : num(inv.paidAmount ?? inv.paid, 0);
  };
  let ar = 0;
  let overdueAmount = 0;
  let maxOverdueDays = 0;
  const todayMs = Date.parse(today + 'T00:00:00Z');
  for (const inv of invoices) {
    const remaining = Math.max(0, num(inv.total, 0) - paidOf(inv));
    ar += remaining;
    if (remaining > 0) {
      let due = inv.dueDate;
      if (!due && inv.date) {
        const dt = new Date(inv.date + 'T00:00:00Z');
        if (Number.isFinite(dt.getTime())) {
          dt.setUTCDate(dt.getUTCDate() + num(inv.creditDays ?? customer.creditDays, 0));
          due = dt.toISOString().slice(0, 10);
        }
      }
      if (due && Number.isFinite(Date.parse(due + 'T00:00:00Z'))) {
        const days = Math.floor((todayMs - Date.parse(due + 'T00:00:00Z')) / 86400000);
        if (days > 0) {
          overdueAmount += remaining;
          if (days > maxOverdueDays) maxOverdueDays = days;
        }
      }
    }
  }
  const delDone = (data.deliveries || []).filter(x => x.customerId === customer.code && x.status === 'Hoàn thành')
    .reduce((s, x) => s + num(x.confirmedM3 ?? x.volM3, 0) * num(x.priceM3, 0) + num(x.pumpM3, 0) * num(x.pumpPriceM3, 0), 0);
  const billedExVat = invoices.reduce((s, i) => s + num(i.subtotal, 0), 0);
  const currentRisk = ar + Math.max(0, delDone - billedExVat);
  const projectedRisk = currentRisk + num(orderTotalAmount, 0);
  const limit = num(customer.creditLimit, 0);
  const warnPct = num(settings.creditWarnPct, 80);
  const pct = limit > 0 ? round2((projectedRisk / limit) * 100) : 0;
  const messages = [];
  if (limit > 0 && projectedRisk > limit) {
    messages.push(`Dự kiến vượt hạn mức công nợ: ${round0(projectedRisk).toLocaleString('vi-VN')} ₫ / hạn mức ${round0(limit).toLocaleString('vi-VN')} ₫ (${pct}%).`);
  } else if (limit > 0 && pct >= warnPct) {
    messages.push(`Sắp chạm hạn mức công nợ: ${pct}% (${round0(projectedRisk).toLocaleString('vi-VN')} ₫ / ${round0(limit).toLocaleString('vi-VN')} ₫).`);
  }
  if (overdueAmount > 0) {
    messages.push(`Khách hàng đang có nợ quá hạn ${round0(overdueAmount).toLocaleString('vi-VN')} ₫ (lâu nhất ${maxOverdueDays} ngày).`);
  }
  if (!messages.length) return null;
  return {
    hasWarning: true,
    mode: 'warn-only',
    currentRisk: round0(currentRisk),
    projectedRisk: round0(projectedRisk),
    creditLimit: round0(limit),
    utilizationPct: pct,
    overdueAmount: round0(overdueAmount),
    maxOverdueDays,
    messages
  };
}

function evaluateCapacityWarnings(station, lines, existingOrders = [], currentOrderId = null) {
  const capacity = num(station?.capacity, 0);
  if (!station || capacity <= 0) return null;
  const slotMap = new Map();
  for (const ord of existingOrders) {
    if (!ord || ord.id === currentOrderId || ord.orderNo === currentOrderId) continue;
    if (ord.stationId !== station.id) continue;
    if (['Nháp', 'Đã hủy'].includes(ord.status)) continue;
    for (const ln of (ord.lines || [])) {
      if(!['m³','m3'].includes(ln.unit||'m³'))continue;
      const slot = String(ln.plannedPourAt || '').slice(0, 13);
      if (!slot) continue;
      const entry = slotMap.get(slot) || { existingM3: 0, newM3: 0, lineNos: [] };
      entry.existingM3 += num(ln.orderedM3 ?? ln.orderM3, 0);
      slotMap.set(slot, entry);
    }
  }
  (lines || []).forEach((ln, idx) => {
    if(!['m³','m3'].includes(ln.unit||'m³'))return;
    const slot = String(ln.plannedPourAt || '').slice(0, 13);
    if (!slot) return;
    const entry = slotMap.get(slot) || { existingM3: 0, newM3: 0, lineNos: [] };
    entry.newM3 += num(ln.orderedM3, 0);
    entry.lineNos.push(idx + 1);
    slotMap.set(slot, entry);
  });
  const slots = [];
  for (const [slot, info] of slotMap.entries()) {
    if (!info.lineNos.length) continue;
    const totalM3 = round2(info.existingM3 + info.newM3);
    if (totalM3 > capacity) {
      slots.push({
        hourSlot: slot + ':00',
        existingM3: round2(info.existingM3),
        newM3: round2(info.newM3),
        totalM3,
        capacity,
        lineNos: info.lineNos
      });
    }
  }
  if (!slots.length) return null;
  return {
    hasWarning: true,
    stationId: station.id,
    stationName: station.name || station.id,
    capacity,
    slots,
    messages: slots.map(s => `Khung giờ ${s.hourSlot.replace('T', ' ')}: tổng đặt ${s.totalM3} m³/giờ vượt công suất thiết kế ${s.capacity} m³/giờ (dòng ${s.lineNos.join(', ')}).`)
  };
}

function evaluatePriceDeviation(lines, settings = {}) {
  const threshold = (settings.priceDeviationApprovePct === '' || settings.priceDeviationApprovePct === null || settings.priceDeviationApprovePct === undefined)
    ? 0
    : Math.max(0, num(settings.priceDeviationApprovePct, 0));
  const warnings = [];
  let requiresApproval = false;
  (lines || []).forEach((ln, idx) => {
    if (ln.quoteUnitPrice === null || ln.quoteUnitPrice === undefined || ln.quoteUnitPrice <= 0) return;
    const diff = round2(((num(ln.unitPrice, 0) - num(ln.quoteUnitPrice, 0)) / num(ln.quoteUnitPrice, 1)) * 100);
    if (diff !== 0) {
      const overThreshold = Math.abs(diff) > threshold;
      if (overThreshold) requiresApproval = true;
      warnings.push({
        lineNo: idx + 1,
        grade: ln.gradeLabel || ln.grade,
        quoteUnitPrice: ln.quoteUnitPrice,
        unitPrice: ln.unitPrice,
        priceDiffPct: diff,
        overThreshold
      });
    }
  });
  return {
    thresholdPct: threshold,
    requiresApproval,
    warnings,
    messages: warnings.map(w => `Dòng ${w.lineNo} (${w.grade}): đơn giá ${round0(w.unitPrice).toLocaleString('vi-VN')} ₫ lệch ${w.priceDiffPct > 0 ? '+' : ''}${w.priceDiffPct}% so với báo giá (${round0(w.quoteUnitPrice).toLocaleString('vi-VN')} ₫)${w.overThreshold ? ` — vượt ngưỡng ${threshold}% cần duyệt` : ''}.`)
  };
}

function validateOrderInput(input, context = {}) {
  const { data = {}, settings = {}, intent = 'create', now = new Date(), existingOrders = [], currentOrder = null } = context;
  const errors = [];
  const stationId = String(input.stationId || '').trim();
  const customerId = String(input.customerId || '').trim();
  const projectId = String(input.projectId || '').trim();
  const quoteId = input.noQuote ? null : (String(input.quoteId || '').trim() || null);
  const noQuote = Boolean(input.noQuote || !quoteId);

  const station = (data.stations || []).find(s => s.id === stationId);
  const customer = (data.customers || []).find(c => c.code === customerId);
  const project = (data.projects || []).find(p => p.code === projectId && p.customerId === customerId);

  if (!station) errors.push('Trạm cấp không hợp lệ hoặc bắt buộc chọn.');
  if (!customer) errors.push('Khách hàng không hợp lệ hoặc bắt buộc chọn.');
  if (!project) errors.push('Công trình không hợp lệ hoặc không thuộc khách hàng đã chọn.');

  let quote = null;
  if (quoteId) {
    quote = (data.quotes || []).find(q => q.code === quoteId);
    if (!quote) errors.push('Báo giá liên kết không tồn tại.');
    else if(quote.stationId!==stationId||quote.customerId!==customerId||quote.projectId&&quote.projectId!==projectId)errors.push('Báo giá liên kết không thuộc trạm, khách hàng hoặc công trình.');
    else if (!['Đã duyệt', 'Đã gửi khách', 'Khách chấp nhận', 'Đã chuyển đơn'].includes(quote.status)) {
      errors.push('Chỉ được chọn báo giá từ trạng thái Đã duyệt trở lên.');
    }
  }

  const priceSheetId=String(input.priceSheetId||'').trim(),day=String(input.lines?.[0]?.plannedPourAt||input.orderDate||todayVN(now)).slice(0,10);
  const priceSheet=priceSheetId?Pricing()?.matchingSheets(data.priceList||[],{stationId,customerId,projectId,day,ward:project?.ward,province:project?.province}).find(p=>p.id===priceSheetId):null;
  if(priceSheetId&&!priceSheet)errors.push('Báo giá không còn hiệu lực hoặc không khớp khách hàng/công trình/trạm.');

  const rawLines = Array.isArray(input.lines) ? input.lines.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(line=>{
    if(!priceSheet)return line;
    const source=priceSheet.rows.find(p=>(line.itemCode&&(p.itemCode||p.grade||p.code)===line.itemCode)||(line.grade&&p.grade===line.grade)||(line.itemName&&(p.itemName||p.gradeLabel||p.grade)===line.itemName));
    return {...line,quoteUnitPrice:source?(source.priceType==='other'?source.priceExVat:source.priceM3):null};
  }) : [];
  if(Array.isArray(input.lines)&&rawLines.length!==input.lines.length)errors.push('Dòng vật tư không hợp lệ.');
  if (!rawLines.length) errors.push('Đơn đặt hàng phải có ít nhất 1 dòng chi tiết.');

  const currentVN = nowVNISO(now);
  const totals = computeTotals(rawLines);
  totals.lines.forEach((ln, idx) => {
    const label = `Dòng ${idx + 1}`;
    const raw = rawLines[idx];
    for (const [field, name] of [['orderedM3','số lượng'],['unitPrice','đơn giá'],['pumpPriceM3','giá bơm'],['vatRate','VAT']]) {
      if (raw[field] !== undefined && raw[field] !== null && (raw[field] === '' || !Number.isFinite(Number(raw[field])) || Number(raw[field]) < 0 || field === 'vatRate' && Number(raw[field]) > 100)) errors.push(`${label}: ${name} không hợp lệ.`);
    }
    if (!ln.structureItem) errors.push(`${label}: cần nhập hạng mục / cấu kiện đổ.`);
    if(!ln.unit)errors.push(`${label}: cần đơn vị tính.`);
    if (!ln.grade || !ln.itemName) errors.push(`${label}: cần chọn vật tư.`);
    if (!(ln.orderedM3 > 0)) errors.push(`${label}: khối lượng đặt phải lớn hơn 0.`);
    if (ln.unitPrice < 0 || !Number.isFinite(ln.unitPrice)) errors.push(`${label}: đơn giá bê tông không hợp lệ.`);
    if (ln.pumpPriceM3 < 0 || !Number.isFinite(ln.pumpPriceM3)) errors.push(`${label}: đơn giá bơm không hợp lệ.`);
    if (ln.vatRate < 0 || ln.vatRate > 100) errors.push(`${label}: thuế VAT phải từ 0 đến 100%.`);
    if (!POUR_METHODS.includes(ln.pourMethod)) errors.push(`${label}: phương thức đổ không hợp lệ.`);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ln.plannedPourAt || '') || !Number.isFinite(Date.parse(ln.plannedPourAt+'Z')) || new Date(ln.plannedPourAt+'Z').toISOString().slice(0,16)!==ln.plannedPourAt) {
      errors.push(`${label}: ngày giờ đổ dự kiến không hợp lệ.`);
    } else if (intent !== 'draft') {
      // Allow keeping past pour timestamp on existing line if unchanged during approved edit
      const unchangedExisting = currentOrder?.lines?.some(oldLn => oldLn.id === ln.id && oldLn.plannedPourAt === ln.plannedPourAt);
      if (!unchangedExisting && ln.plannedPourAt < currentVN) {
        errors.push(`${label}: ngày giờ đổ dự kiến (${ln.plannedPourAt.replace('T', ' ')}) không được ở quá khứ.`);
      }
    }
    if (currentOrder) {
      const oldLine = (currentOrder.lines || []).find(x => x.id === ln.id);
      if (oldLine && ln.orderedM3 < oldLine.deliveredM3) {
        errors.push(`${label}: khối lượng đặt (${ln.orderedM3} m³) không được nhỏ hơn khối lượng đã giao (${oldLine.deliveredM3} m³).`);
      }
    }
  });

  const debtWarning = evaluateDebtWarning(customer, totals.totalAmount, data, settings, now);
  const capacityWarning = evaluateCapacityWarnings(station, totals.lines, existingOrders, currentOrder?.id || null);
  const priceEval = evaluatePriceDeviation(totals.lines, settings);
  const approvalReasons = [];
  if (priceEval.requiresApproval) {
    approvalReasons.push(...priceEval.warnings.filter(w => w.overThreshold).map(w => `Lệch giá dòng ${w.lineNo} (${w.priceDiffPct > 0 ? '+' : ''}${w.priceDiffPct}% vượt ngưỡng ${priceEval.thresholdPct}%)`));
  }

  return {
    ok: errors.length === 0,
    errors,
    station,
    customer,
    project,
    quote,
    noQuote,
    totals,
    debtWarning,
    capacityWarning,
    priceEval,
    approvalRequired: approvalReasons.length > 0,
    approvalReasons
  };
}

function buildOrderHierarchy(orders = [], data = {}) {
  const stationMap = new Map((data.stations || []).map(s => [s.id, s]));
  const customerMap = new Map((data.customers || []).map(c => [c.code, c]));
  const projectMap = new Map((data.projects || []).map(p => [p.code, p]));
  const stations = new Map();

  for (const raw of orders) {
    const o = raw.lines ? raw : normalizeOrder(raw, data);
    if (!o) continue;
    const stId = o.stationId || '__none__';
    if (!stations.has(stId)) {
      const st = stationMap.get(stId);
      stations.set(stId, {
        stationId: stId,
        stationName: st?.name || stId || 'Chưa phân trạm',
        capacity: num(st?.capacity, 0),
        orderCount: 0,
        totalOrderedM3: 0,
        totalDeliveredM3: 0,
        totalRemainingM3: 0,
        totalAmount: 0,
        customersMap: new Map()
      });
    }
    const stNode = stations.get(stId);
    stNode.orderCount += 1;
    stNode.totalOrderedM3 = round2(stNode.totalOrderedM3 + o.totalOrderedM3);
    stNode.totalDeliveredM3 = round2(stNode.totalDeliveredM3 + o.totalDeliveredM3);
    stNode.totalRemainingM3 = round2(stNode.totalRemainingM3 + o.totalRemainingM3);
    stNode.totalAmount = round0(stNode.totalAmount + o.totalAmount);

    const custId = o.customerId || '__none__';
    if (!stNode.customersMap.has(custId)) {
      const c = customerMap.get(custId);
      stNode.customersMap.set(custId, {
        customerId: custId,
        customerName: c?.name || custId || 'Chưa rõ khách hàng',
        orderCount: 0,
        totalOrderedM3: 0,
        totalDeliveredM3: 0,
        totalRemainingM3: 0,
        totalAmount: 0,
        projectsMap: new Map()
      });
    }
    const custNode = stNode.customersMap.get(custId);
    custNode.orderCount += 1;
    custNode.totalOrderedM3 = round2(custNode.totalOrderedM3 + o.totalOrderedM3);
    custNode.totalDeliveredM3 = round2(custNode.totalDeliveredM3 + o.totalDeliveredM3);
    custNode.totalRemainingM3 = round2(custNode.totalRemainingM3 + o.totalRemainingM3);
    custNode.totalAmount = round0(custNode.totalAmount + o.totalAmount);

    const projId = o.projectId || '__none__';
    if (!custNode.projectsMap.has(projId)) {
      const p = projectMap.get(projId);
      custNode.projectsMap.set(projId, {
        projectId: projId,
        projectName: p?.name || projId || 'Chưa rõ công trình',
        address: p?.address || o.deliveryAddress || '',
        orderCount: 0,
        totalOrderedM3: 0,
        totalDeliveredM3: 0,
        totalRemainingM3: 0,
        totalAmount: 0,
        orders: []
      });
    }
    const projNode = custNode.projectsMap.get(projId);
    projNode.orderCount += 1;
    projNode.totalOrderedM3 = round2(projNode.totalOrderedM3 + o.totalOrderedM3);
    projNode.totalDeliveredM3 = round2(projNode.totalDeliveredM3 + o.totalDeliveredM3);
    projNode.totalRemainingM3 = round2(projNode.totalRemainingM3 + o.totalRemainingM3);
    projNode.totalAmount = round0(projNode.totalAmount + o.totalAmount);
    projNode.orders.push(o);
  }

  return [...stations.values()].map(st => ({
    stationId: st.stationId,
    stationName: st.stationName,
    capacity: st.capacity,
    orderCount: st.orderCount,
    totalOrderedM3: st.totalOrderedM3,
    totalDeliveredM3: st.totalDeliveredM3,
    totalRemainingM3: st.totalRemainingM3,
    totalAmount: st.totalAmount,
    customers: [...st.customersMap.values()].map(c => ({
      customerId: c.customerId,
      customerName: c.customerName,
      orderCount: c.orderCount,
      totalOrderedM3: c.totalOrderedM3,
      totalDeliveredM3: c.totalDeliveredM3,
      totalRemainingM3: c.totalRemainingM3,
      totalAmount: c.totalAmount,
      projects: [...c.projectsMap.values()]
    }))
  }));
}

function filterOrders(orders = [], filters = {}, data = {}) {
  const f = filters || {};
  const qNo = String(f.orderNo || '').trim().toLowerCase();
  const qCreator = String(f.createdBy || '').trim().toLowerCase();
  const qGrade = String(f.grade || '').trim().toUpperCase().replace(/R28$/, '');
  const qSearch = String(f.search || '').trim().toLowerCase();
  const customerMap = new Map((data.customers || []).map(c => [c.code, c.name || '']));
  const projectMap = new Map((data.projects || []).map(p => [p.code, p.name || '']));

  return orders.filter(raw => {
    const o = raw.lines ? raw : normalizeOrder(raw, data);
    if (!o) return false;
    if (f.stationId && f.stationId !== 'ALL' && o.stationId !== f.stationId) return false;
    if (f.customerId && o.customerId !== f.customerId) return false;
    if (f.projectId && o.projectId !== f.projectId) return false;
    if (f.status && o.status !== f.status) return false;
    if (qNo && !o.orderNo.toLowerCase().includes(qNo)) return false;
    if (qCreator && !o.createdBy.toLowerCase().includes(qCreator) && !o.salesOwner.toLowerCase().includes(qCreator)) return false;
    if (qGrade && !(o.lines || []).some(l => String(l.grade || '').toUpperCase().replace(/R28$/, '') === qGrade)) return false;
    if (f.pourFrom) {
      const matchFrom = (o.lines || []).some(l => String(l.plannedPourAt || '').slice(0, 10) >= f.pourFrom);
      if (!matchFrom) return false;
    }
    if (f.pourTo) {
      const matchTo = (o.lines || []).some(l => String(l.plannedPourAt || '').slice(0, 10) <= f.pourTo);
      if (!matchTo) return false;
    }
    if (qSearch) {
      const hay = [
        o.orderNo, o.stationId, o.customerId, customerMap.get(o.customerId) || '',
        o.projectId, projectMap.get(o.projectId) || '', o.quoteId || '', o.contactName, o.deliveryAddress,
        ...(o.lines || []).map(l => l.structureItem + ' ' + l.grade + ' ' + l.pourLocation)
      ].join(' ').toLowerCase();
      if (!hay.includes(qSearch)) return false;
    }
    return true;
  });
}

const api = {
  ORDER_STATUSES,
  DISPATCHABLE_STATUSES,
  POUR_METHODS,
  MAX_ATTACHMENT_BYTES,
  ALLOWED_ATTACHMENT_MIMES,
  nowVNISO,
  todayVN,
  normalizePourAt,
  mapLegacyStatus,
  computeLine,
  computeTotals,
  normalizeOrder,
  projectToLegacyOrder,
  evaluateDebtWarning,
  evaluateCapacityWarnings,
  evaluatePriceDeviation,
  validateOrderInput,
  buildOrderHierarchy,
  filterOrders
};

root.SalesOrdersCore = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
