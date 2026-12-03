import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openAuthStore } from './auth.mjs';
import { openSharedStore } from './shared_store.mjs';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { openSalesOrderStore } from './sales_order_store.mjs';
import { createErpHandler } from './erp_api.mjs';
import { call } from './test_support.mjs';
import { ADMIN } from './security.mjs';

function setupEnv() {
  const dir = mkdtempSync(join(tmpdir(), 'btnt-orders-test-'));
  const dbFile = join(dir, 'erp.sqlite');
  const futureDate = '2099-05-10';
  const bootstrap = {
    stations: [
      { id: 'T01', name: 'Trạm T01', capacity: 100 },
      { id: 'T02', name: 'Trạm T02', capacity: 80 }
    ],
    concreteGrades: [{ code: 'M250' }, { code: 'M300' }],
    equipment: [{ id: 'X01', stationId: 'T01', type: 'Xe bồn trộn', status: 'Hoạt động' }],
    employees: [{ code: 'NV01', name: 'Tài xế A', stationId: 'T01', title: 'Lái xe trộn', status: 'Đang làm việc', license: 'C', licenseExp: '2099-12-31' }],
    customers: [
      { code: 'KH01', name: 'Công ty An Bình', creditLimit: 100000000, creditDays: 15, status: 'Đang giao dịch' },
      { code: 'KH02', name: 'Công ty Toàn Phát', creditLimit: 500000000, creditDays: 30, status: 'Đang giao dịch' }
    ],
    projects: [
      { code: 'CT01', name: 'Chung cư An Bình', customerId: 'KH01', contactName: 'Anh Minh', contactPhone: '0901111222', address: 'Quận 7' },
      { code: 'CT02', name: 'Nhà máy Toàn Phát', customerId: 'KH02', contactName: 'Chị Lan', contactPhone: '0903333444', address: 'Long An' }
    ],
    salesInvoices: [
      { invoiceNo: 'HD01', customerId: 'KH01', total: 120000000, paid: 0, dueDate: '2026-01-01', status: 'Chưa thu' }
    ],
    receipts: []
  };
  const seed = {
    beton_sales_module_v2: {
      version: 2,
      customers: bootstrap.customers,
      projects: bootstrap.projects,
      contracts: [],
      priceList: [],
      quotes: [
        {
          code: 'QT-T01-001',
          stationId: 'T01',
          customerId: 'KH01',
          projectId: 'CT01',
          status: 'Đã duyệt',
          vatPercent: 10,
          paymentTerms: 'Thanh toán trong 15 ngày',
          lines: [{ grade: 'M300', gradeLabel: 'M300R28', slump: '12±2', quantity: 50, priceM3: 1200000, pumpPriceM3: 80000, pourMethod: 'Bơm cần', location: 'Sàn tầng 2' }]
        },
        {
          code: 'QT-T02-001',
          stationId: 'T02',
          customerId: 'KH02',
          projectId: 'CT02',
          status: 'Đã duyệt',
          vatPercent: 10,
          lines: [{ grade: 'M250', quantity: 30, priceM3: 1100000, pumpPriceM3: 0, pourMethod: 'Đổ trực tiếp' }]
        }
      ],
      orders: [],
      dispatches: [],
      dispatchRows: [],
      deliveries: [],
      reconciliation: [],
      invoiceRequests: [],
      settings: { vatRate: 10, creditWarnPct: 80, creditBlockPct: 100, priceDeviationApprovePct: 5 },
      audit: []
    }
  };
  const auth = openAuthStore(':memory:');
  const shared = openSharedStore(dbFile, seed);
  const store = openMaintenanceStore(dbFile);
  const salesOrders = openSalesOrderStore(dbFile);
  const handler = createErpHandler(store, undefined, null, auth, { bootstrap, sharedStore: shared, salesOrderStore: salesOrders });
  const cleanup = () => {
    salesOrders.close();
    shared.close();
    store.close();
    auth.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { auth, shared, salesOrders, handler, futureDate, cleanup };
}

test('Đơn Đặt Hàng: tạo từ báo giá, tách nhiều đơn, không báo giá, công nợ & công suất chỉ cảnh báo', async () => {
  const env = setupEnv();
  try {
    await env.auth.createUser({ username: 'admin', role: ADMIN, stationScope: 'ALL', password: 'Test-Only-Password-2026' });
    await env.auth.createUser({ username: 'dp_t01', role: 'Điều Độ Trạm', stationScope: 'T01', password: 'Test-Only-Password-2026' });
    const admin = await env.auth.login('admin', 'Test-Only-Password-2026');
    const dp1 = await env.auth.login('dp_t01', 'Test-Only-Password-2026');

    // 1. Validate bắt buộc & ngày quá khứ
    const badPast = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T01', customerId: 'KH01', projectId: 'CT01', noQuote: true, intent: 'create',
      lines: [{ structureItem: 'Móng', grade: 'M300', orderedM3: 20, unitPrice: 1200000, plannedPourAt: '2020-01-01T08:00', pourMethod: 'Đổ trực tiếp' }]
    }, dp1);
    assert.equal(badPast.status, 400);

    // 2. Tạo đơn từ báo giá (trong ngưỡng lệch giá <= 5%, công nợ KH01 quá hạn + vượt hạn mức -> vẫn tạo được, chỉ cảnh báo!)
    const res1 = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T01', customerId: 'KH01', projectId: 'CT01', quoteId: 'QT-T01-001', noQuote: false,
      orderDate: '2026-12-02', intent: 'create',
      lines: [{ structureItem: 'Sàn tầng 2', grade: 'M300', slump: '12±2', orderedM3: 60, quoteUnitPrice: 1200000, unitPrice: 1230000, pumpPriceM3: 80000, vatRate: 10, plannedPourAt: `${env.futureDate}T08:00`, pourMethod: 'Bơm cần' }]
    }, dp1);
    assert.equal(res1.status, 201);
    const body1 = JSON.parse(res1.body);
    assert.match(body1.order.orderNo, /^DH-T01-2612-001$/);
    assert.equal(body1.order.status, 'Chờ điều phối');
    assert.equal(body1.warnings.debtWarning.hasWarning, true);
    assert.equal(body1.warnings.priceEval.warnings.length, 1);
    assert.equal(body1.warnings.priceEval.warnings[0].priceDiffPct, 2.5);

    // Kiểm tra báo giá đã chuyển sang "Đã chuyển đơn"
    const sharedSnap = JSON.parse((await call(env.handler, 'GET', '/api/shared', undefined, admin)).body).beton_sales_module_v2.value;
    assert.equal(sharedSnap.quotes.find(q => q.code === 'QT-T01-001').status, 'Đã chuyển đơn');

    // 3. Tách tiếp đơn thứ 2 từ cùng báo giá + vượt công suất trạm T01 (60 + 50 = 110 > 100 m³/giờ cùng khung 08:xx) -> vẫn tạo được kèm capacityWarning!
    const res2 = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T01', customerId: 'KH01', projectId: 'CT01', quoteId: 'QT-T01-001', noQuote: false,
      orderDate: '2026-12-02', intent: 'create',
      lines: [{ structureItem: 'Dầm tầng 2', grade: 'M300', orderedM3: 50, quoteUnitPrice: 1200000, unitPrice: 1200000, pumpPriceM3: 80000, vatRate: 10, plannedPourAt: `${env.futureDate}T08:30`, pourMethod: 'Bơm cần' }]
    }, dp1);
    assert.equal(res2.status, 201);
    const body2 = JSON.parse(res2.body);
    assert.equal(body2.order.orderNo, 'DH-T01-2612-002');
    assert.equal(body2.warnings.capacityWarning.hasWarning, true);
    assert.equal(body2.warnings.capacityWarning.slots[0].totalM3, 110);

    // 4. Tạo đơn KHÔNG có báo giá -> đánh dấu noQuote = true, đi thẳng Chờ điều phối
    const res3 = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T01', customerId: 'KH02', projectId: 'CT02', noQuote: true,
      orderDate: '2026-12-02', intent: 'create',
      lines: [{ structureItem: 'Móng', grade: 'M250', orderedM3: 30, unitPrice: 1150000, pumpPriceM3: 0, vatRate: 10, plannedPourAt: `${env.futureDate}T14:00`, pourMethod: 'Đổ trực tiếp' }]
    }, admin);
    assert.equal(res3.status, 201);
    const body3 = JSON.parse(res3.body);
    assert.equal(body3.order.noQuote, true);
    assert.equal(body3.order.status, 'Chờ điều phối');
    assert.equal(body3.order.orderNo, 'DH-T01-2612-003');
  } finally {
    env.cleanup();
  }
});

test('Đơn Đặt Hàng: lệch giá vượt ngưỡng phải duyệt, phân quyền theo trạm, khóa sửa/hủy khi đã xếp xe & sync ngược', async () => {
  const env = setupEnv();
  try {
    await env.auth.createUser({ username: 'admin', role: ADMIN, stationScope: 'ALL', password: 'Test-Only-Password-2026' });
    await env.auth.createUser({ username: 'dp_t01', role: 'Điều Độ Trạm', stationScope: 'T01', password: 'Test-Only-Password-2026' });
    const admin = await env.auth.login('admin', 'Test-Only-Password-2026');
    const dp1 = await env.auth.login('dp_t01', 'Test-Only-Password-2026');

    // 1. Sửa giá giảm 10% (> ngưỡng 5%) -> tự chuyển Chờ duyệt
    const created = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T01', customerId: 'KH01', projectId: 'CT01', quoteId: 'QT-T01-001', noQuote: false,
      orderDate: '2026-12-02', intent: 'create',
      lines: [{ structureItem: 'Sàn', grade: 'M300', orderedM3: 25, quoteUnitPrice: 1200000, unitPrice: 1080000, pumpPriceM3: 80000, vatRate: 10, plannedPourAt: `${env.futureDate}T09:00`, pourMethod: 'Bơm cần' }]
    }, dp1);
    assert.equal(created.status, 201);
    const ord = JSON.parse(created.body).order;
    assert.equal(ord.status, 'Chờ duyệt');
    assert.equal(ord.approvalRequired, true);

    // Điều độ trạm không có sales.approve -> bị chặn duyệt 403
    const deniedApprove = await call(env.handler, 'POST', `/api/sales/orders/${ord.id}/transition`, {
      action: 'approve', baseRevision: ord.revision
    }, dp1);
    assert.equal(deniedApprove.status, 403);

    // Admin duyệt -> sang Chờ điều phối
    const approved = await call(env.handler, 'POST', `/api/sales/orders/${ord.id}/transition`, {
      action: 'approve', baseRevision: ord.revision
    }, admin);
    assert.equal(approved.status, 200);
    const ordApproved = JSON.parse(approved.body).order;
    assert.equal(ordApproved.status, 'Chờ điều phối');

    // 2. Scope trạm: tạo đơn ở T02 -> dp_t01 bị chặn xem & sửa 403
    const ordT2Res = await call(env.handler, 'POST', '/api/sales/orders', {
      stationId: 'T02', customerId: 'KH02', projectId: 'CT02', quoteId: 'QT-T02-001', intent: 'create',
      lines: [{ structureItem: 'Cột', grade: 'M250', orderedM3: 15, unitPrice: 1100000, vatRate: 10, plannedPourAt: `${env.futureDate}T10:00`, pourMethod: 'Đổ trực tiếp' }]
    }, admin);
    assert.equal(ordT2Res.status, 201);
    const ordT2 = JSON.parse(ordT2Res.body).order;
    assert.equal((await call(env.handler, 'GET', `/api/sales/orders/${ordT2.id}`, undefined, dp1)).status, 403);

    // 3. Đính kèm tài liệu: > 1MB bị chặn; <= 1MB thành công và tải về đúng nội dung
    const tooBig = Buffer.alloc(1048577, 65).toString('base64');
    const attBig = await call(env.handler, 'POST', `/api/sales/orders/${ordApproved.id}/attachments`, {
      fileName: 'big.pdf', mimeType: 'application/pdf', contentBase64: tooBig
    }, dp1);
    assert.equal(attBig.status, 400);

    const okBytes = Buffer.from('Ban ve ky thuat be tong', 'utf8');
    const attOk = await call(env.handler, 'POST', `/api/sales/orders/${ordApproved.id}/attachments`, {
      fileName: 'ban-ve.pdf', mimeType: 'application/pdf', contentBase64: okBytes.toString('base64')
    }, dp1);
    assert.equal(attOk.status, 201);
    const attId = JSON.parse(attOk.body).id;
    const attDl = await call(env.handler, 'GET', `/api/sales/orders/${ordApproved.id}/attachments/${attId}`, undefined, dp1);
    assert.equal(attDl.status, 200);
    assert.equal(Buffer.from(attDl.body).toString('utf8'), 'Ban ve ky thuat be tong');

    // 4. Đồng bộ ngược từ Điều phối / Phiếu giao (25 m³: giao 10 m³ -> Đang thực hiện; giao đủ 25 m³ Hoàn thành -> Hoàn thành)
    const snap = JSON.parse((await call(env.handler, 'GET', '/api/shared', undefined, admin)).body).beton_sales_module_v2;
    const lineId = ordApproved.lines[0].id;
    snap.value.dispatches.push({ code: 'LDP-T01-001', orderNo: ordApproved.orderNo, orderLineId: lineId, stationId: 'T01', status: 'Nháp' });
    snap.value.deliveries.push({ slipNo: 'PG-001', dispatchNo: 'LDP-T01-001', orderNo: ordApproved.orderNo, orderLineId: lineId, stationId: 'T01', volM3: 10, confirmedM3: 10, status: 'Hoàn thành' });
    const put1 = await call(env.handler, 'PUT', '/api/shared/beton_sales_module_v2', { baseRevision: snap.revision, value: snap.value }, admin);
    assert.equal(put1.status, 200);

    const afterSync1 = JSON.parse((await call(env.handler, 'GET', `/api/sales/orders/${ordApproved.id}`, undefined, admin)).body).order;
    assert.equal(afterSync1.status, 'Đang thực hiện');
    assert.equal(afterSync1.totalDeliveredM3, 10);
    assert.equal(afterSync1.totalRemainingM3, 15);
    assert.equal(afterSync1.dispatchedTripCount, 1);

    // 5. Đã có chuyến xe được xếp -> dp_t01 không có sales.approve bị chặn sửa/hủy; admin có quyền nhưng thiếu lý do bị 400; có lý do -> thành công & ghi audit
    const dpCancelDenied = await call(env.handler, 'POST', `/api/sales/orders/${afterSync1.id}/transition`, {
      action: 'cancel', reason: 'Khách đổi lịch', baseRevision: afterSync1.revision
    }, dp1);
    assert.equal(dpCancelDenied.status, 403);

    const adminNoReason = await call(env.handler, 'PUT', `/api/sales/orders/${afterSync1.id}`, {
      ...afterSync1, baseRevision: afterSync1.revision, note: 'Đổi ghi chú', reason: ''
    }, admin);
    assert.equal(adminNoReason.status, 400);

    const adminWithReason = await call(env.handler, 'PUT', `/api/sales/orders/${afterSync1.id}`, {
      ...afterSync1, baseRevision: afterSync1.revision, note: 'Bổ sung xe bơm cần 42m', reason: 'Khách đổi yêu cầu cần bơm'
    }, admin);
    assert.equal(adminWithReason.status, 200);

    // 6. Giao đủ 15 m³ còn lại -> tự động Hoàn thành
    const snap2 = JSON.parse((await call(env.handler, 'GET', '/api/shared', undefined, admin)).body).beton_sales_module_v2;
    snap2.value.deliveries.push({ slipNo: 'PG-002', dispatchNo: 'LDP-T01-001', orderNo: ordApproved.orderNo, orderLineId: lineId, stationId: 'T01', volM3: 15, confirmedM3: 15, status: 'Hoàn thành' });
    await call(env.handler, 'PUT', '/api/shared/beton_sales_module_v2', { baseRevision: snap2.revision, value: snap2.value }, admin);

    const detailDone = JSON.parse((await call(env.handler, 'GET', `/api/sales/orders/${ordApproved.id}`, undefined, admin)).body);
    assert.equal(detailDone.order.status, 'Hoàn thành');
    assert.equal(detailDone.order.totalDeliveredM3, 25);
    assert.equal(detailDone.order.totalRemainingM3, 0);
    assert.ok(detailDone.audit.some(a => a.action === 'update' && a.reason === 'Khách đổi yêu cầu cần bơm'));

    // 7. Sao chép đơn từ đơn đã hoàn thành -> đơn Nháp mới
    const copied = await call(env.handler, 'POST', `/api/sales/orders/${ordApproved.id}/copy`, {}, dp1);
    assert.equal(copied.status, 201);
    const copyOrd = JSON.parse(copied.body).order;
    assert.equal(copyOrd.status, 'Nháp');
    assert.equal(copyOrd.sourceOrderNo, ordApproved.orderNo);
    assert.equal(copyOrd.totalDeliveredM3, 0);
  } finally {
    env.cleanup();
  }
});
