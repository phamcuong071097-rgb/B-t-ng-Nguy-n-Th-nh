import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import Core from '../frontend/sales_orders_core.js';
import { HttpError, inScope, requirePermission } from './security.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const schemaSql = readFileSync(join(root, '../database/sales_orders_schema.sql'), 'utf8');

const fail = (message, status = 400) => { throw new HttpError(status, message); };
const copy = v => JSON.parse(JSON.stringify(v));

export function openSalesOrderStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec(schemaSql);

  let txDepth = 0;
  function transaction(fn) {
    if (txDepth > 0) return fn();
    db.exec('BEGIN IMMEDIATE');
    txDepth++;
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      if (error.status) throw error;
      throw new HttpError(400, error.message);
    } finally {
      txDepth--;
    }
  }

  function readSharedSales() {
    const row = db.prepare("SELECT value_json, revision FROM app_shared_state WHERE key = 'beton_sales_module_v2'").get();
    if (!row) return { value: null, revision: 0 };
    try { return { value: JSON.parse(row.value_json), revision: row.revision }; } catch { return { value: null, revision: 0 }; }
  }

  function getSettings(data = {}) {
    const shared = readSharedSales().value;
    return { ...(data.settings || {}), ...(shared?.settings || {}) };
  }

  function effectiveData(data = {}) {
    const shared = readSharedSales().value;
    if (!shared) return data;
    const out = { ...data };
    for (const k of ['customers', 'projects', 'contracts', 'priceList', 'quotes', 'dispatches', 'dispatchRows', 'deliveries']) {
      if (Array.isArray(shared[k])) out[k] = shared[k];
    }
    return out;
  }

  function mapOrderRow(row) {
    if (!row) return null;
    const lines = db.prepare('SELECT * FROM sales_order_lines WHERE order_id = ? ORDER BY line_no ASC').all(row.id).map(l => ({
      id: l.id,
      lineNo: l.line_no,
      structureItem: l.structure_item,
      grade: l.grade,
      gradeLabel: l.grade_label,
      slump: l.slump,
      additive: l.additive,
      specialRequirements: l.special_requirements,
      orderedM3: l.ordered_m3,
      deliveredM3: l.delivered_m3,
      remainingM3: l.remaining_m3,
      quoteUnitPrice: l.quote_unit_price,
      unitPrice: l.unit_price,
      priceDiffPct: l.price_diff_pct,
      pumpPriceM3: l.pump_price_m3,
      vatRate: l.vat_rate,
      lineSubtotal: l.line_subtotal,
      lineVatAmount: l.line_vat_amount,
      lineTotal: l.line_total,
      plannedPourAt: l.planned_pour_at,
      pourMethod: l.pour_method,
      pourLocation: l.pour_location,
      siteRoadAccess: l.site_road_access,
      siteWeightLimit: l.site_weight_limit,
      siteBanHours: l.site_ban_hours,
      lineStatus: l.line_status,
      note: l.note
    }));
    const first = lines[0] || {};
    return {
      id: row.id,
      orderNo: row.order_no,
      orderDate: row.order_date,
      deliveryDate: String(first.plannedPourAt || row.order_date).slice(0, 10),
      stationId: row.station_id,
      customerId: row.customer_id,
      projectId: row.project_id,
      quoteId: row.quote_id,
      noQuote: Boolean(row.no_quote),
      contractNo: row.contract_no,
      contactName: row.contact_name,
      contactPhone: row.contact_phone,
      deliveryAddress: row.delivery_address,
      paymentTerms: row.payment_terms,
      note: row.note,
      salesOwner: row.sales_owner,
      status: row.status,
      approvalRequired: Boolean(row.approval_required),
      approvalReasons: JSON.parse(row.approval_reasons_json || '[]'),
      debtWarning: row.debt_warning_json ? JSON.parse(row.debt_warning_json) : null,
      capacityWarning: row.capacity_warning_json ? JSON.parse(row.capacity_warning_json) : null,
      lines,
      grade: first.grade || '',
      pourMethod: first.pourMethod || 'Đổ trực tiếp',
      location: first.pourLocation || first.structureItem || '',
      orderM3: row.total_ordered_m3,
      deliveredM3: row.total_delivered_m3,
      remainingM3: row.total_remaining_m3,
      priceM3: first.unitPrice ?? 0,
      pumpPriceM3: first.pumpPriceM3 ?? 0,
      totalOrderedM3: row.total_ordered_m3,
      totalDeliveredM3: row.total_delivered_m3,
      totalRemainingM3: row.total_remaining_m3,
      subtotalExVat: row.subtotal_ex_vat,
      vatAmount: row.vat_amount,
      totalAmount: row.total_amount,
      dispatchedTripCount: row.dispatched_trip_count,
      sourceOrderNo: row.source_order_no,
      revision: row.revision,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedBy: row.updated_by,
      updatedAt: row.updated_at,
      submittedBy: row.submitted_by,
      submittedAt: row.submitted_at,
      approvedBy: row.approved_by,
      approvedAt: row.approved_at,
      pausedBy: row.paused_by,
      pausedAt: row.paused_at,
      pauseReason: row.pause_reason || '',
      cancelledBy: row.cancelled_by,
      cancelledAt: row.cancelled_at,
      cancelReason: row.cancel_reason || ''
    };
  }

  function listAllOrders() {
    const rows = db.prepare('SELECT * FROM sales_orders ORDER BY created_at DESC, order_no DESC').all();
    return rows.map(mapOrderRow);
  }

  function getOrderByIdOrNo(idOrNo) {
    const row = db.prepare('SELECT * FROM sales_orders WHERE id = ? OR order_no = ?').get(idOrNo, idOrNo);
    if (!row) return null;
    return mapOrderRow(row);
  }

  function writeOrderRecord(order) {
    db.prepare(`
      INSERT INTO sales_orders(
        id, order_no, order_date, station_id, customer_id, project_id, quote_id, no_quote, contract_no,
        contact_name, contact_phone, delivery_address, payment_terms, note, sales_owner, status,
        approval_required, approval_reasons_json, debt_warning_json, capacity_warning_json,
        total_ordered_m3, total_delivered_m3, total_remaining_m3, subtotal_ex_vat, vat_amount, total_amount,
        dispatched_trip_count, source_order_no, revision,
        created_by, created_at, updated_by, updated_at,
        submitted_by, submitted_at, approved_by, approved_at,
        paused_by, paused_at, pause_reason, cancelled_by, cancelled_at, cancel_reason
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
        order_date=excluded.order_date, station_id=excluded.station_id, customer_id=excluded.customer_id,
        project_id=excluded.project_id, quote_id=excluded.quote_id, no_quote=excluded.no_quote,
        contract_no=excluded.contract_no, contact_name=excluded.contact_name, contact_phone=excluded.contact_phone,
        delivery_address=excluded.delivery_address, payment_terms=excluded.payment_terms, note=excluded.note,
        sales_owner=excluded.sales_owner, status=excluded.status, approval_required=excluded.approval_required,
        approval_reasons_json=excluded.approval_reasons_json, debt_warning_json=excluded.debt_warning_json,
        capacity_warning_json=excluded.capacity_warning_json, total_ordered_m3=excluded.total_ordered_m3,
        total_delivered_m3=excluded.total_delivered_m3, total_remaining_m3=excluded.total_remaining_m3,
        subtotal_ex_vat=excluded.subtotal_ex_vat, vat_amount=excluded.vat_amount, total_amount=excluded.total_amount,
        dispatched_trip_count=excluded.dispatched_trip_count, source_order_no=excluded.source_order_no,
        revision=excluded.revision, updated_by=excluded.updated_by, updated_at=excluded.updated_at,
        submitted_by=excluded.submitted_by, submitted_at=excluded.submitted_at,
        approved_by=excluded.approved_by, approved_at=excluded.approved_at,
        paused_by=excluded.paused_by, paused_at=excluded.paused_at, pause_reason=excluded.pause_reason,
        cancelled_by=excluded.cancelled_by, cancelled_at=excluded.cancelled_at, cancel_reason=excluded.cancel_reason
    `).run(
      order.id, order.orderNo, order.orderDate, order.stationId, order.customerId, order.projectId,
      order.quoteId || null, order.noQuote ? 1 : 0, order.contractNo || '',
      order.contactName || '', order.contactPhone || '', order.deliveryAddress || '',
      order.paymentTerms || '', order.note || '', order.salesOwner || '', order.status,
      order.approvalRequired ? 1 : 0, JSON.stringify(order.approvalReasons || []),
      order.debtWarning ? JSON.stringify(order.debtWarning) : null,
      order.capacityWarning ? JSON.stringify(order.capacityWarning) : null,
      order.totalOrderedM3, order.totalDeliveredM3, order.totalRemainingM3,
      order.subtotalExVat, order.vatAmount, order.totalAmount,
      order.dispatchedTripCount || 0, order.sourceOrderNo || null, order.revision,
      order.createdBy, order.createdAt, order.updatedBy, order.updatedAt,
      order.submittedBy || null, order.submittedAt || null,
      order.approvedBy || null, order.approvedAt || null,
      order.pausedBy || null, order.pausedAt || null, order.pauseReason || '',
      order.cancelledBy || null, order.cancelledAt || null, order.cancelReason || ''
    );

    db.prepare('DELETE FROM sales_order_lines WHERE order_id = ?').run(order.id);
    const insLine = db.prepare(`
      INSERT INTO sales_order_lines(
        id, order_id, line_no, structure_item, grade, grade_label, slump, additive, special_requirements,
        ordered_m3, delivered_m3, remaining_m3, quote_unit_price, unit_price, price_diff_pct, pump_price_m3,
        vat_rate, line_subtotal, line_vat_amount, line_total, planned_pour_at, pour_method, pour_location,
        site_road_access, site_weight_limit, site_ban_hours, line_status, note
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    (order.lines || []).forEach((ln, idx) => {
      insLine.run(
        ln.id || randomUUID(), order.id, idx + 1, ln.structureItem, ln.grade, ln.gradeLabel || ln.grade,
        ln.slump || '', ln.additive || '', ln.specialRequirements || '',
        ln.orderedM3, ln.deliveredM3 || 0, ln.remainingM3 ?? ln.orderedM3,
        ln.quoteUnitPrice ?? null, ln.unitPrice, ln.priceDiffPct ?? null, ln.pumpPriceM3 || 0,
        ln.vatRate ?? 10, ln.lineSubtotal, ln.lineVatAmount, ln.lineTotal,
        ln.plannedPourAt, ln.pourMethod, ln.pourLocation || '',
        ln.siteRoadAccess || '', ln.siteWeightLimit || '', ln.siteBanHours || '',
        ln.lineStatus || 'Chờ điều phối', ln.note || ''
      );
    });
  }

  function addAudit({ orderId, orderNo, stationId, action, fromStatus, toStatus, reason = '', diff = {}, session }) {
    db.prepare(`
      INSERT INTO sales_order_audit(id, order_id, order_no, station_id, action, from_status, to_status, reason, diff_json, actor, actor_role, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      randomUUID(), orderId, orderNo, stationId, action, fromStatus || null, toStatus || null,
      String(reason || ''), JSON.stringify(diff || {}),
      session?.user?.username || 'Hệ thống', session?.user?.role || 'Hệ thống', new Date().toISOString()
    );
  }

  function nextOrderNo(stationId, orderDate) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(orderDate || '') ? orderDate : Core.todayVN();
    const yymm = day.slice(2, 4) + day.slice(5, 7);
    const prefix = `DH-${stationId}-${yymm}-`;
    const seqRow = db.prepare('SELECT last_seq FROM sales_order_sequences WHERE station_id = ? AND yymm = ?').get(stationId, yymm);
    let maxSeq = Number(seqRow?.last_seq || 0);
    const existing = db.prepare('SELECT order_no FROM sales_orders WHERE order_no LIKE ?').all(prefix + '%');
    for (const r of existing) {
      const tail = String(r.order_no || '').slice(prefix.length);
      if (/^\d+$/.test(tail)) maxSeq = Math.max(maxSeq, Number(tail));
    }
    const next = maxSeq + 1;
    db.prepare('INSERT INTO sales_order_sequences(station_id, yymm, last_seq) VALUES(?,?,?) ON CONFLICT(station_id, yymm) DO UPDATE SET last_seq=excluded.last_seq').run(stationId, yymm, next);
    return prefix + String(next).padStart(3, '0');
  }

  function projectToShared(actor = 'Hệ thống', convertQuoteId = null) {
    const shared = readSharedSales();
    if (!shared.value) return null;
    const nextValue = copy(shared.value);
    const projectedOrders = listAllOrders().map(Core.projectToLegacyOrder);
    let quoteUpdated = false;
    if (convertQuoteId && Array.isArray(nextValue.quotes)) {
      const q = nextValue.quotes.find(x => x.code === convertQuoteId);
      if (q && q.status !== 'Đã chuyển đơn') {
        const before = copy(q);
        q.status = 'Đã chuyển đơn';
        q.convertedAt = new Date().toISOString();
        nextValue.audit = nextValue.audit || [];
        nextValue.audit.unshift({
          entity: 'baoGia',
          id: q.code,
          action: 'chuyen-don',
          at: new Date().toISOString(),
          actor,
          old: before,
          next: copy(q)
        });
        quoteUpdated = true;
      }
    }
    if (JSON.stringify(nextValue.orders || []) === JSON.stringify(projectedOrders) && !quoteUpdated) {
      return { revision: shared.revision, value: shared.value };
    }
    nextValue.orders = projectedOrders;
    const rev = shared.revision + 1;
    const now = new Date().toISOString();
    db.prepare('INSERT INTO app_shared_state VALUES(?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,revision=excluded.revision,updated_at=excluded.updated_at,updated_by=excluded.updated_by')
      .run('beton_sales_module_v2', JSON.stringify(nextValue), rev, now, actor);
    db.prepare('INSERT INTO app_shared_audit VALUES(?,?,?,?,?)').run(randomUUID(), 'beton_sales_module_v2', rev, actor, now);
    return { revision: rev, value: nextValue };
  }

  function guardScope(stationId, session) {
    if (!inScope(session.user, stationId)) fail('Đơn đặt hàng nằm ngoài phạm vi trạm được cấp.', 403);
  }

  function check(payload, session, baseData = {}) {
    requirePermission(session, 'sales', 'view');
    const data = effectiveData(baseData);
    const settings = getSettings(baseData);
    if (payload?.stationId) guardScope(payload.stationId, session);
    const existing = listAllOrders();
    const currentOrder = payload?.id ? getOrderByIdOrNo(payload.id) : null;
    const res = Core.validateOrderInput(payload || {}, {
      data,
      settings,
      intent: payload?.intent || 'create',
      existingOrders: existing,
      currentOrder
    });
    return {
      ok: res.ok,
      errors: res.errors,
      totals: res.totals,
      debtWarning: res.debtWarning,
      capacityWarning: res.capacityWarning,
      priceEval: res.priceEval,
      approvalRequired: res.approvalRequired,
      approvalReasons: res.approvalReasons
    };
  }

  function list(filters = {}, session, baseData = {}) {
    requirePermission(session, 'sales', 'view');
    const data = effectiveData(baseData);
    const all = listAllOrders().filter(o => inScope(session.user, o.stationId));
    const items = Core.filterOrders(all, filters, data);
    const tree = Core.buildOrderHierarchy(items, data);
    const summary = {
      totalOrders: items.length,
      waitingDispatch: items.filter(o => o.status === 'Chờ điều phối').length,
      inProgress: items.filter(o => o.status === 'Đang thực hiện').length,
      pendingApproval: items.filter(o => o.status === 'Chờ duyệt').length,
      totalOrderedM3: Math.round(items.reduce((s, o) => s + o.totalOrderedM3, 0) * 100) / 100,
      totalDeliveredM3: Math.round(items.reduce((s, o) => s + o.totalDeliveredM3, 0) * 100) / 100,
      totalRemainingM3: Math.round(items.reduce((s, o) => s + o.totalRemainingM3, 0) * 100) / 100,
      totalAmount: Math.round(items.reduce((s, o) => s + o.totalAmount, 0))
    };
    return { items, tree, summary };
  }

  function getById(idOrNo, session, baseData = {}) {
    requirePermission(session, 'sales', 'view');
    const order = getOrderByIdOrNo(idOrNo);
    if (!order) fail('Không tìm thấy đơn đặt hàng.', 404);
    guardScope(order.stationId, session);
    const data = effectiveData(baseData);
    const attachments = db.prepare('SELECT id, order_id AS orderId, file_name AS fileName, mime_type AS mimeType, file_size AS fileSize, uploaded_by AS uploadedBy, uploaded_at AS uploadedAt, note FROM sales_order_attachments WHERE order_id = ? ORDER BY uploaded_at DESC').all(order.id);
    const audit = db.prepare('SELECT id, order_id AS orderId, order_no AS orderNo, station_id AS stationId, action, from_status AS fromStatus, to_status AS toStatus, reason, diff_json AS diffJson, actor, actor_role AS actorRole, created_at AS createdAt FROM sales_order_audit WHERE order_id = ? ORDER BY created_at DESC').all(order.id)
      .map(r => ({ ...r, diff: JSON.parse(r.diffJson || '{}') }));
    const dispatches = (data.dispatches || []).filter(x => x.orderNo === order.orderNo);
    const deliveries = (data.deliveries || []).filter(x => x.orderNo === order.orderNo);
    return { order, attachments, audit, dispatches, deliveries };
  }

  function create(payload, session, baseData = {}) {
    requirePermission(session, 'sales', 'create');
    return transaction(() => {
      const data = effectiveData(baseData);
      const settings = getSettings(baseData);
      const intent = ['draft', 'submit', 'create'].includes(payload?.intent) ? payload.intent : 'create';
      if (payload?.stationId) guardScope(payload.stationId, session);
      const existing = listAllOrders();
      const validation = Core.validateOrderInput(payload || {}, { data, settings, intent, existingOrders: existing });
      if (!validation.ok) fail(validation.errors[0], 400);

      const now = new Date().toISOString();
      const orderDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.orderDate || '') ? payload.orderDate : Core.todayVN();
      const orderNo = nextOrderNo(validation.station.id, orderDate);
      const status = intent === 'draft'
        ? 'Nháp'
        : (intent === 'submit' || validation.approvalRequired)
          ? 'Chờ duyệt'
          : 'Chờ điều phối';

      const id = randomUUID();
      const lines = validation.totals.lines.map((ln, idx) => ({
        ...ln,
        id: randomUUID(),
        lineNo: idx + 1,
        deliveredM3: 0,
        remainingM3: ln.orderedM3,
        lineStatus: status === 'Chờ điều phối' ? 'Chờ điều phối' : status
      }));

      const order = {
        id,
        orderNo,
        orderDate,
        stationId: validation.station.id,
        customerId: validation.customer.code,
        projectId: validation.project.code,
        quoteId: validation.quote ? validation.quote.code : null,
        noQuote: validation.noQuote,
        contractNo: String(payload.contractNo || '').trim(),
        contactName: String(payload.contactName ?? validation.project.contactName ?? '').trim(),
        contactPhone: String(payload.contactPhone ?? validation.project.contactPhone ?? '').trim(),
        deliveryAddress: String(payload.deliveryAddress ?? validation.project.address ?? validation.customer.address ?? '').trim(),
        paymentTerms: String(payload.paymentTerms ?? validation.quote?.paymentTerms ?? '').trim(),
        note: String(payload.note || '').trim(),
        salesOwner: String(payload.salesOwner || session.user.username).trim(),
        status,
        approvalRequired: validation.approvalRequired,
        approvalReasons: validation.approvalReasons,
        debtWarning: validation.debtWarning,
        capacityWarning: validation.capacityWarning,
        lines,
        totalOrderedM3: validation.totals.totalOrderedM3,
        totalDeliveredM3: 0,
        totalRemainingM3: validation.totals.totalOrderedM3,
        subtotalExVat: validation.totals.subtotalExVat,
        vatAmount: validation.totals.vatAmount,
        totalAmount: validation.totals.totalAmount,
        dispatchedTripCount: 0,
        sourceOrderNo: payload.sourceOrderNo || null,
        revision: 1,
        createdBy: session.user.username,
        createdAt: now,
        updatedBy: session.user.username,
        updatedAt: now,
        submittedBy: status === 'Chờ duyệt' ? session.user.username : null,
        submittedAt: status === 'Chờ duyệt' ? now : null,
        approvedBy: null,
        approvedAt: null,
        pausedBy: null,
        pausedAt: null,
        pauseReason: '',
        cancelledBy: null,
        cancelledAt: null,
        cancelReason: ''
      };

      writeOrderRecord(order);
      addAudit({
        orderId: order.id,
        orderNo: order.orderNo,
        stationId: order.stationId,
        action: intent === 'draft' ? 'create_draft' : status === 'Chờ duyệt' ? 'submit' : 'release_dispatch',
        fromStatus: null,
        toStatus: status,
        reason: payload.reason || '',
        diff: { after: order, debtWarning: validation.debtWarning, capacityWarning: validation.capacityWarning },
        session
      });
      const sharedSync = projectToShared(session.user.username, status === 'Chờ điều phối' ? order.quoteId : null);
      return { order: getOrderByIdOrNo(order.id), warnings: { debtWarning: validation.debtWarning, capacityWarning: validation.capacityWarning, priceEval: validation.priceEval }, sharedSync };
    });
  }

  function update(idOrNo, payload, session, baseData = {}) {
    requirePermission(session, 'sales', 'edit');
    return transaction(() => {
      const old = getOrderByIdOrNo(idOrNo);
      if (!old) fail('Không tìm thấy đơn đặt hàng.', 404);
      guardScope(old.stationId, session);
      if (['Hoàn thành', 'Đã hủy'].includes(old.status)) fail('Không thể sửa đơn đã hoàn thành hoặc đã hủy.');
      if (Number(payload?.baseRevision) !== old.revision) fail('Đơn hàng đã thay đổi; tải lại trước khi lưu.', 409);

      if (old.dispatchedTripCount > 0) {
        requirePermission(session, 'sales', 'approve');
        if (!String(payload?.reason || '').trim()) fail('Đơn đã có chuyến xe được xếp: bắt buộc nhập lý do chỉnh sửa.');
      }
      if (payload?.stationId && payload.stationId !== old.stationId) {
        if (old.dispatchedTripCount > 0) fail('Không được đổi trạm cấp khi đơn đã có chuyến xe được xếp.');
        guardScope(payload.stationId, session);
      }

      const data = effectiveData(baseData);
      const settings = getSettings(baseData);
      const intent = ['draft', 'submit', 'create'].includes(payload?.intent) ? payload.intent : (old.status === 'Nháp' ? 'draft' : 'create');
      const existing = listAllOrders();

      // Preserve line deliveredM3 for matching line ids
      const oldLineMap = new Map((old.lines || []).map(l => [l.id, l]));
      const mergedLines = (payload.lines || []).map(ln => {
        const prev = ln.id ? oldLineMap.get(ln.id) : null;
        return { ...ln, deliveredM3: prev ? prev.deliveredM3 : 0 };
      });
      for (const prev of old.lines || []) {
        if (prev.deliveredM3 > 0 && !mergedLines.some(l => l.id === prev.id)) {
          fail(`Dòng ${prev.lineNo} (${prev.structureItem}) đã giao ${prev.deliveredM3} m³, không thể xóa.`);
        }
      }

      const validation = Core.validateOrderInput({ ...payload, lines: mergedLines }, {
        data, settings, intent, existingOrders: existing, currentOrder: old
      });
      if (!validation.ok) fail(validation.errors[0], 400);

      let nextStatus = old.status;
      if (old.status === 'Nháp') {
        nextStatus = intent === 'draft' ? 'Nháp' : (intent === 'submit' || validation.approvalRequired) ? 'Chờ duyệt' : 'Chờ điều phối';
      } else if (old.status === 'Chờ duyệt' && intent === 'draft') {
        nextStatus = 'Nháp';
      } else if (['Chờ điều phối', 'Đang thực hiện', 'Tạm dừng'].includes(old.status) && validation.approvalRequired && !session.permissions?.sales?.approve) {
        nextStatus = 'Chờ duyệt';
      }

      const now = new Date().toISOString();
      const next = {
        ...old,
        orderDate: /^\d{4}-\d{2}-\d{2}$/.test(payload.orderDate || '') ? payload.orderDate : old.orderDate,
        stationId: validation.station.id,
        customerId: validation.customer.code,
        projectId: validation.project.code,
        quoteId: validation.quote ? validation.quote.code : null,
        noQuote: validation.noQuote,
        contractNo: String(payload.contractNo ?? old.contractNo ?? '').trim(),
        contactName: String(payload.contactName ?? old.contactName ?? '').trim(),
        contactPhone: String(payload.contactPhone ?? old.contactPhone ?? '').trim(),
        deliveryAddress: String(payload.deliveryAddress ?? old.deliveryAddress ?? '').trim(),
        paymentTerms: String(payload.paymentTerms ?? old.paymentTerms ?? '').trim(),
        note: String(payload.note ?? old.note ?? '').trim(),
        salesOwner: String(payload.salesOwner ?? old.salesOwner ?? '').trim(),
        status: nextStatus,
        approvalRequired: validation.approvalRequired,
        approvalReasons: validation.approvalReasons,
        debtWarning: validation.debtWarning,
        capacityWarning: validation.capacityWarning,
        lines: validation.totals.lines.map((ln, idx) => ({
          ...ln,
          id: ln.id && oldLineMap.has(ln.id) ? ln.id : randomUUID(),
          lineNo: idx + 1
        })),
        totalOrderedM3: validation.totals.totalOrderedM3,
        totalDeliveredM3: validation.totals.totalDeliveredM3,
        totalRemainingM3: validation.totals.totalRemainingM3,
        subtotalExVat: validation.totals.subtotalExVat,
        vatAmount: validation.totals.vatAmount,
        totalAmount: validation.totals.totalAmount,
        revision: old.revision + 1,
        updatedBy: session.user.username,
        updatedAt: now,
        submittedBy: nextStatus === 'Chờ duyệt' ? (old.submittedBy || session.user.username) : old.submittedBy,
        submittedAt: nextStatus === 'Chờ duyệt' ? (old.submittedAt || now) : old.submittedAt
      };

      writeOrderRecord(next);
      addAudit({
        orderId: next.id,
        orderNo: next.orderNo,
        stationId: next.stationId,
        action: 'update',
        fromStatus: old.status,
        toStatus: nextStatus,
        reason: payload.reason || '',
        diff: { before: old, after: next },
        session
      });
      const sharedSync = projectToShared(session.user.username, nextStatus === 'Chờ điều phối' ? next.quoteId : null);
      return { order: getOrderByIdOrNo(next.id), warnings: { debtWarning: validation.debtWarning, capacityWarning: validation.capacityWarning, priceEval: validation.priceEval }, sharedSync };
    });
  }

  function transition(idOrNo, payload, session, baseData = {}) {
    return transaction(() => {
      const old = getOrderByIdOrNo(idOrNo);
      if (!old) fail('Không tìm thấy đơn đặt hàng.', 404);
      guardScope(old.stationId, session);
      if (Number(payload?.baseRevision) !== old.revision) fail('Đơn hàng đã thay đổi; tải lại trước khi thao tác.', 409);

      const action = String(payload?.action || '').trim();
      const reason = String(payload?.reason || '').trim();
      const now = new Date().toISOString();
      const data = effectiveData(baseData);
      const settings = getSettings(baseData);
      const next = copy(old);
      let convertQuoteId = null;

      if (action === 'submit') {
        requirePermission(session, 'sales', 'edit');
        if (old.status !== 'Nháp') fail('Chỉ đơn Nháp mới gửi duyệt được.');
        const val = Core.validateOrderInput(old, { data, settings, intent: 'submit', existingOrders: listAllOrders(), currentOrder: old });
        if (!val.ok) fail(val.errors[0], 400);
        next.status = 'Chờ duyệt';
        next.submittedBy = session.user.username;
        next.submittedAt = now;
      } else if (action === 'release') {
        requirePermission(session, 'sales', 'edit');
        if (!['Nháp', 'Chờ duyệt'].includes(old.status)) fail('Chỉ đơn Nháp hoặc Chờ duyệt mới phát hành điều phối được.');
        const val = Core.validateOrderInput(old, { data, settings, intent: 'create', existingOrders: listAllOrders(), currentOrder: old });
        if (!val.ok) fail(val.errors[0], 400);
        if (old.status === 'Chờ duyệt' || val.approvalRequired) {
          requirePermission(session, 'sales', 'approve');
          next.approvedBy = session.user.username;
          next.approvedAt = now;
        }
        next.status = 'Chờ điều phối';
        convertQuoteId = next.quoteId;
      } else if (action === 'approve') {
        requirePermission(session, 'sales', 'approve');
        if (old.status !== 'Chờ duyệt') fail('Chỉ đơn Chờ duyệt mới duyệt được.');
        const val = Core.validateOrderInput(old, { data, settings, intent: 'create', existingOrders: listAllOrders(), currentOrder: old });
        if (!val.ok) fail(val.errors[0], 400);
        next.status = 'Chờ điều phối';
        next.approvedBy = session.user.username;
        next.approvedAt = now;
        convertQuoteId = next.quoteId;
      } else if (action === 'reject') {
        requirePermission(session, 'sales', 'approve');
        if (old.status !== 'Chờ duyệt') fail('Chỉ đơn Chờ duyệt mới trả về được.');
        if (!reason) fail('Bắt buộc nhập lý do từ chối / trả về.');
        next.status = 'Nháp';
      } else if (action === 'pause') {
        requirePermission(session, 'sales', 'edit');
        if (old.dispatchedTripCount > 0) requirePermission(session, 'sales', 'approve');
        if (!['Chờ điều phối', 'Đang thực hiện'].includes(old.status)) fail('Chỉ đơn Chờ điều phối hoặc Đang thực hiện mới tạm dừng được.');
        if (!reason) fail('Bắt buộc nhập lý do tạm dừng.');
        next.status = 'Tạm dừng';
        next.pausedBy = session.user.username;
        next.pausedAt = now;
        next.pauseReason = reason;
      } else if (action === 'resume') {
        requirePermission(session, 'sales', 'edit');
        if (old.dispatchedTripCount > 0) requirePermission(session, 'sales', 'approve');
        if (old.status !== 'Tạm dừng') fail('Chỉ đơn đang Tạm dừng mới tiếp tục được.');
        next.status = (old.dispatchedTripCount > 0 || old.totalDeliveredM3 > 0) ? 'Đang thực hiện' : 'Chờ điều phối';
        convertQuoteId = next.quoteId;
      } else if (action === 'cancel') {
        requirePermission(session, 'sales', 'edit');
        if (old.dispatchedTripCount > 0) requirePermission(session, 'sales', 'approve');
        if (['Hoàn thành', 'Đã hủy'].includes(old.status)) fail('Đơn đã hoàn thành hoặc đã hủy.');
        if (!reason) fail('Bắt buộc nhập lý do hủy đơn.');
        next.status = 'Đã hủy';
        next.cancelledBy = session.user.username;
        next.cancelledAt = now;
        next.cancelReason = reason;
      } else {
        fail('Thao tác chuyển trạng thái không hợp lệ.');
      }

      next.revision = old.revision + 1;
      next.updatedBy = session.user.username;
      next.updatedAt = now;
      writeOrderRecord(next);
      addAudit({
        orderId: next.id,
        orderNo: next.orderNo,
        stationId: next.stationId,
        action,
        fromStatus: old.status,
        toStatus: next.status,
        reason,
        diff: { fromStatus: old.status, toStatus: next.status, reason },
        session
      });
      const sharedSync = projectToShared(session.user.username, convertQuoteId);
      return { order: getOrderByIdOrNo(next.id), sharedSync };
    });
  }

  function copyOrder(idOrNo, session, baseData = {}) {
    requirePermission(session, 'sales', 'create');
    return transaction(() => {
      const source = getOrderByIdOrNo(idOrNo);
      if (!source) fail('Không tìm thấy đơn nguồn để sao chép.', 404);
      guardScope(source.stationId, session);
      const minPour = Core.nowVNISO();
      const lines = (source.lines || []).map(l => ({
        ...l,
        id: undefined,
        deliveredM3: 0,
        plannedPourAt: l.plannedPourAt >= minPour ? l.plannedPourAt : minPour
      }));
      return create({
        ...source,
        id: undefined,
        orderNo: undefined,
        orderDate: Core.todayVN(),
        sourceOrderNo: source.orderNo,
        lines,
        intent: 'draft'
      }, session, baseData);
    });
  }

  function addAttachment(idOrNo, payload, session) {
    requirePermission(session, 'sales', 'edit');
    return transaction(() => {
      const order = getOrderByIdOrNo(idOrNo);
      if (!order) fail('Không tìm thấy đơn đặt hàng.', 404);
      guardScope(order.stationId, session);
      if (['Hoàn thành', 'Đã hủy'].includes(order.status)) fail('Không thể đính kèm tài liệu cho đơn đã đóng.');
      if (order.dispatchedTripCount > 0) requirePermission(session, 'sales', 'approve');

      const fileName = String(payload?.fileName || '').trim().slice(0, 200);
      const mimeType = String(payload?.mimeType || 'application/octet-stream').trim().toLowerCase();
      const rawBase64 = String(payload?.contentBase64 || '').replace(/^data:[^;]+;base64,/, '');
      if (!fileName || !rawBase64) fail('Thiếu tên tệp hoặc dữ liệu tệp.');
      if (!Core.ALLOWED_ATTACHMENT_MIMES.has(mimeType)) fail('Định dạng tệp không được hỗ trợ. Chỉ nhận PDF, ảnh (PNG/JPG/WEBP), Word, Excel, CSV, TXT.');
      const buffer = Buffer.from(rawBase64, 'base64');
      if (!buffer.length || buffer.length > Core.MAX_ATTACHMENT_BYTES) fail('Tài liệu vượt quá giới hạn tối đa 1 MB.');

      const att = {
        id: randomUUID(),
        orderId: order.id,
        fileName,
        mimeType,
        fileSize: buffer.length,
        uploadedBy: session.user.username,
        uploadedAt: new Date().toISOString(),
        note: String(payload?.note || '').trim()
      };
      db.prepare('INSERT INTO sales_order_attachments(id, order_id, file_name, mime_type, file_size, content_blob, uploaded_by, uploaded_at, note) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(att.id, att.orderId, att.fileName, att.mimeType, att.fileSize, buffer, att.uploadedBy, att.uploadedAt, att.note);
      addAudit({
        orderId: order.id,
        orderNo: order.orderNo,
        stationId: order.stationId,
        action: 'attach_add',
        fromStatus: order.status,
        toStatus: order.status,
        reason: att.note,
        diff: { fileName: att.fileName, fileSize: att.fileSize },
        session
      });
      return att;
    });
  }

  function getAttachment(idOrNo, attId, session) {
    requirePermission(session, 'sales', 'view');
    const order = getOrderByIdOrNo(idOrNo);
    if (!order) fail('Không tìm thấy đơn đặt hàng.', 404);
    guardScope(order.stationId, session);
    const row = db.prepare('SELECT * FROM sales_order_attachments WHERE id = ? AND order_id = ?').get(attId, order.id);
    if (!row) fail('Không tìm thấy tài liệu đính kèm.', 404);
    return row;
  }

  function deleteAttachment(idOrNo, attId, payload, session) {
    requirePermission(session, 'sales', 'edit');
    return transaction(() => {
      const order = getOrderByIdOrNo(idOrNo);
      if (!order) fail('Không tìm thấy đơn đặt hàng.', 404);
      guardScope(order.stationId, session);
      if (order.dispatchedTripCount > 0) requirePermission(session, 'sales', 'approve');
      const row = db.prepare('SELECT id, file_name, file_size FROM sales_order_attachments WHERE id = ? AND order_id = ?').get(attId, order.id);
      if (!row) fail('Không tìm thấy tài liệu đính kèm.', 404);
      db.prepare('DELETE FROM sales_order_attachments WHERE id = ?').run(attId);
      addAudit({
        orderId: order.id,
        orderNo: order.orderNo,
        stationId: order.stationId,
        action: 'attach_remove',
        fromStatus: order.status,
        toStatus: order.status,
        reason: String(payload?.reason || ''),
        diff: { fileName: row.file_name, fileSize: row.file_size },
        session
      });
      return { ok: true };
    });
  }

  function syncFromSalesState(salesState = {}, session = null) {
    return transaction(() => {
      const dispatches = Array.isArray(salesState.dispatches) ? salesState.dispatches : [];
      const deliveries = Array.isArray(salesState.deliveries) ? salesState.deliveries : [];
      const orders = listAllOrders();
      let updated = 0;

      for (const old of orders) {
        if (['Nháp', 'Chờ duyệt', 'Đã hủy'].includes(old.status)) continue;
        const orderDispatches = dispatches.filter(d => d.orderNo === old.orderNo && !/hủy/i.test(d.status || ''));
        const orderDeliveries = deliveries.filter(d => d.orderNo === old.orderNo && !/hủy|trả về/i.test(d.status || ''));
        const tripCount = orderDispatches.length + orderDeliveries.filter(d => !d.dispatchNo).length;

        const nextLines = (old.lines || []).map((ln, idx) => {
          const lineDeliveries = orderDeliveries.filter(d => d.orderLineId ? d.orderLineId === ln.id : idx === 0);
          const delivered = Math.round(lineDeliveries.reduce((s, d) => {
            const m3 = d.status === 'Hoàn thành' ? (d.confirmedM3 ?? d.volM3) : d.volM3;
            return s + (Number(m3) || 0);
          }, 0) * 100) / 100;
          const remaining = Math.max(0, Math.round((ln.orderedM3 - delivered) * 100) / 100);
          const lineStatus = old.status === 'Đã hủy'
            ? 'Đã hủy'
            : remaining <= 0 && lineDeliveries.every(d => d.status === 'Hoàn thành')
              ? 'Hoàn thành'
              : (delivered > 0 || orderDispatches.some(dp => dp.orderLineId ? dp.orderLineId === ln.id : idx === 0))
                ? 'Đang giao'
                : 'Chờ điều phối';
          return { ...ln, deliveredM3: delivered, remainingM3: remaining, lineStatus };
        });

        const totalDelivered = Math.round(nextLines.reduce((s, l) => s + l.deliveredM3, 0) * 100) / 100;
        const totalRemaining = Math.round(nextLines.reduce((s, l) => s + l.remainingM3, 0) * 100) / 100;
        const allDeliveriesDone = orderDeliveries.length > 0 && orderDeliveries.every(d => d.status === 'Hoàn thành');

        let nextStatus = old.status;
        if (old.status !== 'Tạm dừng') {
          if (totalRemaining <= 0 && allDeliveriesDone) nextStatus = 'Hoàn thành';
          else if (tripCount > 0 || totalDelivered > 0) nextStatus = 'Đang thực hiện';
        }

        const changed = nextStatus !== old.status ||
          tripCount !== old.dispatchedTripCount ||
          totalDelivered !== old.totalDeliveredM3 ||
          totalRemaining !== old.totalRemainingM3 ||
          JSON.stringify(nextLines) !== JSON.stringify(old.lines);

        if (!changed) continue;

        const now = new Date().toISOString();
        const next = {
          ...old,
          lines: nextLines,
          totalDeliveredM3: totalDelivered,
          totalRemainingM3: totalRemaining,
          dispatchedTripCount: tripCount,
          status: nextStatus,
          revision: old.revision + 1,
          updatedBy: session?.user?.username || 'Điều phối/Phiếu giao',
          updatedAt: now
        };
        writeOrderRecord(next);
        addAudit({
          orderId: next.id,
          orderNo: next.orderNo,
          stationId: next.stationId,
          action: 'sync_delivery',
          fromStatus: old.status,
          toStatus: next.status,
          reason: 'Đồng bộ từ Điều phối / Phiếu giao',
          diff: { dispatchedTripCount: tripCount, totalDeliveredM3: totalDelivered, totalRemainingM3: totalRemaining },
          session
        });
        updated++;
      }

      const sharedSync = updated ? projectToShared(session?.user?.username || 'Điều phối/Phiếu giao') : null;
      return { updated, sharedSync };
    });
  }

  function overlayOrders(baseOrders = [], data = {}) {
    const sqlOrders = listAllOrders();
    if (!sqlOrders.length) return (baseOrders || []).map(o => Core.normalizeOrder(o, data)).filter(Boolean);
    const byNo = new Map(sqlOrders.map(o => [o.orderNo, Core.projectToLegacyOrder(o)]));
    for (const raw of baseOrders || []) {
      const no = raw?.orderNo || raw?.order_no;
      if (no && !byNo.has(no)) {
        const norm = Core.normalizeOrder(raw, data);
        if (norm) byNo.set(no, Core.projectToLegacyOrder(norm));
      }
    }
    return [...byNo.values()];
  }

  return {
    list,
    getById,
    check,
    create,
    update,
    transition,
    copyOrder,
    addAttachment,
    getAttachment,
    deleteAttachment,
    syncFromSalesState,
    overlayOrders,
    listAllOrders,
    close: () => db.close()
  };
}
