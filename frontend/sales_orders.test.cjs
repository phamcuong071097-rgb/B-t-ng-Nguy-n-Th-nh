const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const Core = require('./sales_orders_core.js');
const ERPUtils = require('./erp_logic.js');

function setupUI() {
  const root = {
    innerHTML: '',
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const storage = new Map();
  const openedPrints = [];
  const context = {
    window: {
      ERP_DB: {
        stations: [
          { id: 'T01', name: 'Trạm Bà Rịa', capacity: 120, type: 'Trạm bê tông' },
          { id: 'T02', name: 'Trạm Phú Mỹ', capacity: 90, type: 'Trạm bê tông' }
        ],
        concreteGrades: [{ code: 'M250' }, { code: 'M300' }],
        customers: [
          { code: 'KH01', name: 'Công ty An Phát', creditLimit: 500000000, status: 'Đang giao dịch' }
        ],
        projects: [
          { code: 'CT01', name: 'Chung cư An Phát', customerId: 'KH01', contactName: 'Anh Hải', contactPhone: '0909000111', address: 'Bà Rịa' }
        ],
        quotes: [
          {
            code: 'QT-001',
            stationId: 'T01',
            customerId: 'KH01',
            projectId: 'CT01',
            status: 'Đã duyệt',
            vatPercent: 10,
            paymentTerms: 'Thanh toán 30 ngày',
            lines: [{ grade: 'M300', slump: '12±2', quantity: 40, priceM3: 1300000, pumpPriceM3: 80000, pourMethod: 'Bơm cần', location: 'Sàn tầng 1' }]
          }
        ],
        orders: [
          {
            id: 'ORD-1',
            orderNo: 'DH-T01-2612-001',
            orderDate: '2026-12-02',
            stationId: 'T01',
            customerId: 'KH01',
            projectId: 'CT01',
            status: 'Chờ điều phối',
            createdBy: 'nhanvien1',
            lines: [{ id: 'L1', structureItem: 'Móng', grade: 'M300', orderedM3: 30, deliveredM3: 0, remainingM3: 30, unitPrice: 1300000, vatRate: 10, plannedPourAt: '2099-05-01T08:00', pourMethod: 'Bơm cần' }]
          },
          {
            id: 'ORD-2',
            orderNo: 'DH-T02-2612-001',
            orderDate: '2026-12-02',
            stationId: 'T02',
            customerId: 'KH01',
            projectId: 'CT01',
            status: 'Đang thực hiện',
            createdBy: 'nhanvien2',
            lines: [{ id: 'L2', structureItem: 'Cột', grade: 'M250', orderedM3: 20, deliveredM3: 5, remainingM3: 15, unitPrice: 1200000, vatRate: 10, plannedPourAt: '2099-05-02T09:00', pourMethod: 'Đổ trực tiếp' }]
          }
        ],
        deliveries: [],
        salesInvoices: [],
        receipts: []
      },
      ERPUtils,
      open: () => ({
        closed: false,
        document: { write(html) { openedPrints.push(html); }, close() {} },
        focus() {},
        print() {}
      })
    },
    ERPUtils,
    todayISO: ERPUtils.todayISO,
    escapeHtml: ERPUtils.escapeHtml,
    currentModuleTabs: { sales: 'orders' },
    document: {
      readyState: 'loading',
      baseURI: 'http://127.0.0.1/',
      addEventListener() {},
      getElementById(id) { return id === 'sales-workspace' ? root : null; },
      querySelector() { return null; }
    },
    localStorage: {
      getItem: k => storage.get(k) || null,
      setItem: (k, v) => storage.set(k, v)
    },
    alert(msg) { throw Error(msg); },
    console,
    Intl,
    Date
  };
  for (const file of ['sales_pricing.js', 'sales_price_template.js', 'sales_orders_core.js', 'sales_orders_ui.js', 'sales_module.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
  }
  storage.set('beton_sales_module_v2', JSON.stringify({
    version: 2,
    customers: context.window.ERP_DB.customers,
    projects: context.window.ERP_DB.projects,
    quotes: context.window.ERP_DB.quotes,
    orders: context.window.ERP_DB.orders,
    deliveries: context.window.ERP_DB.deliveries,
    settings: {}
  }));
  context.window.SalesModule.init();
  return { context, root, openedPrints };
}

test('cây phân cấp 3 cấp (1 công trình nhận từ nhiều trạm) và bộ lọc 8 tiêu chí', () => {
  const data = {
    stations: [{ id: 'T01', name: 'Trạm 1', capacity: 100 }, { id: 'T02', name: 'Trạm 2', capacity: 120 }],
    customers: [{ code: 'KH01', name: 'An Phát' }],
    projects: [{ code: 'CT01', name: 'Cao ốc X', customerId: 'KH01' }]
  };
  const orders = [
    Core.normalizeOrder({ id: '1', orderNo: 'DH-T01-2612-001', stationId: 'T01', customerId: 'KH01', projectId: 'CT01', status: 'Chờ điều phối', createdBy: 'an', lines: [{ structureItem: 'Móng', grade: 'M300', orderedM3: 30, unitPrice: 1000000, vatRate: 10, plannedPourAt: '2099-05-01T08:00', pourMethod: 'Bơm cần' }] }, data),
    Core.normalizeOrder({ id: '2', orderNo: 'DH-T02-2612-001', stationId: 'T02', customerId: 'KH01', projectId: 'CT01', status: 'Đang thực hiện', createdBy: 'binh', lines: [{ structureItem: 'Cột', grade: 'M250', orderedM3: 20, deliveredM3: 5, unitPrice: 1000000, vatRate: 10, plannedPourAt: '2099-05-05T10:00', pourMethod: 'Đổ trực tiếp' }] }, data)
  ];

  const tree = Core.buildOrderHierarchy(orders, data);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].stationId, 'T01');
  assert.equal(tree[0].totalOrderedM3, 30);
  assert.equal(tree[1].stationId, 'T02');
  assert.equal(tree[1].customers[0].projects[0].projectId, 'CT01');
  assert.equal(tree[1].totalRemainingM3, 15);

  assert.equal(Core.filterOrders(orders, { stationId: 'T01' }, data).length, 1);
  assert.equal(Core.filterOrders(orders, { grade: 'M250' }, data).length, 1);
  assert.equal(Core.filterOrders(orders, { createdBy: 'binh' }, data).length, 1);
  assert.equal(Core.filterOrders(orders, { pourFrom: '2099-05-04', pourTo: '2099-05-06' }, data).length, 1);
  assert.equal(Core.filterOrders(orders, { orderNo: 'DH-T01' }, data).length, 1);
});

test('UI Đơn Đặt Hàng: hiển thị cây, mở từ báo giá, tự chuyển sang Điều phối và chặn phiếu giao đơn chưa sẵn sàng', () => {
  const { context, root, openedPrints } = setupUI();
  context.window.SalesModule.open('orders');
  assert.match(root.innerHTML, /Đơn Đặt Hàng Bê Tông/);
  assert.match(root.innerHTML, /DH-T01-2612-001/);
  assert.match(root.innerHTML, /DH-T02-2612-001/);

  // Mở form từ báo giá QT-001
  const ctxObj = {
    d: context.window.ERP_DB,
    db: () => context.window.ERP_DB,
    stations: () => context.window.ERP_DB.stations,
    permit: () => true,
    canPermit: () => true,
    save() {},
    audit() {},
    render: () => context.window.SalesModule.render(),
    openScreen: s => context.window.SalesModule.open(s),
    search: ''
  };
  context.window.SalesOrdersUI.openCreateEditor(ctxObj, 'QT-001');
  assert.match(root.innerHTML, /Tạo Đơn Đặt Hàng Mới/);
  assert.match(root.innerHTML, /Sàn tầng 1/);

  // Chuyển sang Điều phối phải hiển thị hàng chờ
  context.window.SalesModule.open('dispatch');
  assert.match(root.innerHTML, /Hàng chờ xếp lịch xe từ Đơn Đặt Hàng/);
  assert.match(root.innerHTML, /DH-T01-2612-001/);

  // Kiểm tra prepareDelivery chặn đơn Nháp / Tạm dừng
  const baseDb = {
    stations: [{ id: 'T01' }],
    orders: [{ orderNo: 'DH-NHAP', stationId: 'T01', customerId: 'KH01', grade: 'M300', orderM3: 10, remainingM3: 10, priceM3: 1000, status: 'Nháp' }],
    deliveries: [], issueSlips: [],
    equipment: [{ id: 'X1', type: 'Xe bồn trộn', stationId: 'T01', status: 'Hoạt động' }],
    employees: [{ code: 'NV1', title: 'Lái xe', stationId: 'T01', license: 'C', licenseExp: '2099-01-01', status: 'Đang làm việc' }],
    materials: [{ code: 'XM' }], mixDesigns: [{ grade: 'M300', materialId: 'XM', unit: 'tấn', ratePerM3: 0.3 }],
    warehouses: [{ code: 'K1', stationId: 'T01' }], inventoryBalances: [{ whCode: 'K1', stationId: 'T01', matId: 'XM', unit: 'tấn', openQty: 10, inQty: 0, outQty: 0, closeQty: 10, avgPrice: 100 }],
    customers: [{ code: 'KH01', creditLimit: 0 }], salesInvoices: []
  };
  assert.throws(() => ERPUtils.prepareDelivery(baseDb, { date: '2026-12-02', orderNo: 'DH-NHAP', stationId: 'T01', truckId: 'X1', driverId: 'NV1', volM3: 2 }), /chưa sẵn sàng xuất/);
  assert.equal(openedPrints.length, 0);
});
