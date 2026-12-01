// ERP_DATABASE - CTCP ĐT&XD NGUYÊN THỊNH
// Danh mục trạm, xe, máy: Quan_ly_Tram_Xe_May.xlsx (26/11/2026).
// Các phân hệ khác tiếp tục dùng dữ liệu ERP_BeTong_DuLieuPhang.xlsx.
window.ERP_DB = {
  equipmentDatasetVersion: 'Quan_ly_Tram_Xe_May-2026-11-26',
  thamSo: {
    ngayBaoCao: '2026-11-25',
    kyTu: '2026-10-01',
    kyDen: '2026-10-31',
    soNgayCanhBao: 30,
    thueSuatVATMaccDinh: 0.1,
    tyLeBHNLD: 0.105,
    tyLeBHCTY: 0.215,
    nguongHaoHutVT: 0.03,
    nguongTieuHaoNL: 0.10,
    heSoThuNo: 0.9,
    soDuTienToiThieu: 500000000
  },
  
  // DM01: Trạm & Đơn Vị
  stations: [
    {
        "id": "T01",
        "name": "Trạm Bà Rịa",
        "type": "Trạm bê tông",
        "address": "Long Hương - BRVT",
        "capacity": 180,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T02",
        "name": "Trạm Phú Mỹ",
        "type": "Trạm bê tông",
        "address": "KCN Phú mỹ 1",
        "capacity": 210,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T03",
        "name": "Trạm Hiệp Phước",
        "type": "Trạm bê tông",
        "address": "KCN Hiệp Phước Nhà Bè",
        "capacity": 240,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T04",
        "name": "Trạm Đức Hoà 1",
        "type": "Trạm bê tông",
        "address": "CCN Hoàng Gia Long an",
        "capacity": 240,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T05",
        "name": "Trạm Đức Hoà 2",
        "type": "Trạm bê tông",
        "address": "Chân cầu Đức Hòa Long An",
        "capacity": 60,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T06",
        "name": "Trạm Long Cang",
        "type": "Trạm bê tông",
        "address": "CCN Kiến Thành - Long An",
        "capacity": 120,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T07",
        "name": "Trạm Tân An",
        "type": "Trạm bê tông",
        "address": "CCN Lợi Bình Nhơn - Long An",
        "capacity": 120,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T08",
        "name": "Trạm Tân Hội",
        "type": "Trạm bê tông",
        "address": "CCN Tân Hội - Tây Ninh",
        "capacity": 90,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "T09",
        "name": "Trạm Hải Phòng",
        "type": "Trạm bê tông",
        "address": "CCN Cầu Kiền - Hồng An Hải phòng",
        "capacity": 240,
        "manager": "",
        "phone": "",
        "startDate": "",
        "status": "Đang vận hành",
        "note": ""
    },
    {
        "id": "VP",
        "name": "Văn phòng công ty",
        "type": "Văn phòng",
        "address": "Trụ sở chính",
        "capacity": 0,
        "manager": "",
        "startDate": "",
        "status": "Hoạt động",
        "note": "Đơn vị dùng để tập hợp chi phí chung."
    }
],

  // DM02: Kho & Bồn Dầu
  warehouses: [
    { code: 'KV01', name: 'Kho vật tư trạm 01', stationId: 'T01', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD01', name: 'Bồn dầu trạm 01', stationId: 'T01', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV02', name: 'Kho vật tư trạm 02', stationId: 'T02', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD02', name: 'Bồn dầu trạm 02', stationId: 'T02', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV03', name: 'Kho vật tư trạm 03', stationId: 'T03', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD03', name: 'Bồn dầu trạm 03', stationId: 'T03', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV04', name: 'Kho vật tư trạm 04', stationId: 'T04', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD04', name: 'Bồn dầu trạm 04', stationId: 'T04', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV05', name: 'Kho vật tư trạm 05', stationId: 'T05', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD05', name: 'Bồn dầu trạm 05', stationId: 'T05', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV06', name: 'Kho vật tư trạm 06', stationId: 'T06', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD06', name: 'Bồn dầu trạm 06', stationId: 'T06', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV07', name: 'Kho vật tư trạm 07', stationId: 'T07', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD07', name: 'Bồn dầu trạm 07', stationId: 'T07', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV08', name: 'Kho vật tư trạm 08', stationId: 'T08', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD08', name: 'Bồn dầu trạm 08', stationId: 'T08', type: 'Bồn nhiên liệu', status: 'Hoạt động' },
    { code: 'KV09', name: 'Kho vật tư trạm 09', stationId: 'T09', type: 'Kho vật tư', status: 'Hoạt động' },
    { code: 'BD09', name: 'Bồn dầu trạm 09', stationId: 'T09', type: 'Bồn nhiên liệu', status: 'Hoạt động' }
  ],

  // DM03: Nhà Cung Cấp
  suppliers: [
    { code: 'NCC01', name: 'Công ty Xi măng - Tro bay A (mẫu)', group: 'Xi măng - phụ gia khoáng', taxCode: 'MAU-NCC01', creditDays: 30, creditLimit: 2000000000, status: 'Đang hợp tác' },
    { code: 'NCC02', name: 'Công ty Cát sỏi B (mẫu)', group: 'Cốt liệu', taxCode: 'MAU-NCC02', creditDays: 15, creditLimit: 500000000, status: 'Đang hợp tác' },
    { code: 'NCC03', name: 'Công ty Đá xây dựng C (mẫu)', group: 'Cốt liệu', taxCode: 'MAU-NCC03', creditDays: 15, creditLimit: 500000000, status: 'Đang hợp tác' },
    { code: 'NCC04', name: 'Công ty Phụ gia hóa học D (mẫu)', group: 'Phụ gia hóa học', taxCode: 'MAU-NCC04', creditDays: 30, creditLimit: 2000000000, status: 'Đang hợp tác' },
    { code: 'NCC05', name: 'Công ty Xăng dầu E (mẫu)', group: 'Nhiên liệu', taxCode: 'MAU-NCC05', creditDays: 7, creditLimit: 500000000, status: 'Đang hợp tác' },
    { code: 'NCC06', name: 'Gara - Phụ tùng F (mẫu)', group: 'Phụ tùng - sửa chữa', taxCode: 'MAU-NCC06', creditDays: 30, creditLimit: 2000000000, status: 'Đang hợp tác' },
    { code: 'NCC07', name: 'Trung tâm kiểm định - hiệu chuẩn G (mẫu)', group: 'Dịch vụ kiểm định - hiệu chuẩn', taxCode: 'MAU-NCC07', creditDays: 0, creditLimit: 500000000, status: 'Đang hợp tác' }
  ],

  // DM04: Mác Bê Tông
  concreteGrades: [
    { code: 'M200', name: 'Bê tông M200', grade: 'B15', standardSlump: 10, status: 'Đang sản xuất' },
    { code: 'M250', name: 'Bê tông M250', grade: 'B20', standardSlump: 12, status: 'Đang sản xuất' },
    { code: 'M300', name: 'Bê tông M300', grade: 'B22.5', standardSlump: 12, status: 'Đang sản xuất' },
    { code: 'M350', name: 'Bê tông M350', grade: 'B25', standardSlump: 14, status: 'Đang sản xuất' },
    { code: 'M400', name: 'Bê tông M400', grade: 'B30', standardSlump: 14, status: 'Đang sản xuất' }
  ],

  // KD01: Khách Hàng
  customers: [
    { code: 'KH001', name: 'Công ty CP Xây dựng An Phát (mẫu)', type: 'Nhà thầu', taxCode: 'MAU-KH001', manager: 'NV004', rating: 'A', creditLimit: 2000000000, creditDays: 45, startDate: '2025-06-01', status: 'Đang giao dịch' },
    { code: 'KH002', name: 'Công ty TNHH Xây lắp Bình Minh (mẫu)', type: 'Nhà thầu', taxCode: 'MAU-KH002', manager: 'NV004', rating: 'B', creditLimit: 1000000000, creditDays: 30, startDate: '2025-06-01', status: 'Đang giao dịch' },
    { code: 'KH003', name: 'Công ty CP Địa ốc Sao Mai (mẫu)', type: 'Chủ đầu tư', taxCode: 'MAU-KH003', manager: 'NV004', rating: 'A', creditLimit: 3000000000, creditDays: 60, startDate: '2025-06-01', status: 'Đang giao dịch' },
    { code: 'KH004', name: 'Anh Trần Văn Cường (mẫu)', type: 'Cá nhân', taxCode: 'MAU-KH004', manager: 'NV004', rating: 'C', creditLimit: 100000000, creditDays: 0, startDate: '2025-06-01', status: 'Đang giao dịch' },
    { code: 'KH005', name: 'Công ty TNHH TM-XD Đại Phong (mẫu)', type: 'Nhà thầu', taxCode: 'MAU-KH005', manager: 'NV004', rating: 'B', creditLimit: 800000000, creditDays: 30, startDate: '2025-06-01', status: 'Đang giao dịch' }
  ],

  // KD02: Công Trình
  projects: [
    { code: 'CT001', name: 'Chung cư Sao Mai - Block A', customerId: 'KH003', stationId: 'T01', distanceKm: 8, startDate: '2026-08-01', plannedM3: 2000, status: 'Đang thi công' },
    { code: 'CT002', name: 'Nhà xưởng An Phát', customerId: 'KH001', stationId: 'T02', distanceKm: 12, startDate: '2026-08-01', plannedM3: 2000, status: 'Đang thi công' },
    { code: 'CT003', name: 'Đường nội bộ KDC Bình Minh', customerId: 'KH002', stationId: 'T01', distanceKm: 15, startDate: '2026-08-01', plannedM3: 2000, status: 'Đang thi công' },
    { code: 'CT004', name: 'Nhà phố anh Cường', customerId: 'KH004', stationId: 'T03', distanceKm: 6, startDate: '2026-08-01', plannedM3: 2000, status: 'Đang thi công' },
    { code: 'CT005', name: 'Kho logistics Đại Phong', customerId: 'KH005', stationId: 'T03', distanceKm: 18, startDate: '2026-08-01', plannedM3: 2000, status: 'Đang thi công' }
  ],

  // KD03: Hợp Đồng
  contracts: [
    { contractNo: 'HD-2026-001', signDate: '2026-08-15', customerId: 'KH003', projectId: 'CT001', type: 'Hợp đồng cung cấp', plannedValue: 3000000000, plannedM3: 2000, creditDays: 60, status: 'Đang hiệu lực' },
    { contractNo: 'HD-2026-002', signDate: '2026-08-15', customerId: 'KH001', projectId: 'CT002', type: 'Hợp đồng cung cấp', plannedValue: 3000000000, plannedM3: 2000, creditDays: 45, status: 'Đang hiệu lực' },
    { contractNo: 'HD-2026-003', signDate: '2026-08-15', customerId: 'KH002', projectId: 'CT003', type: 'Hợp đồng nguyên tắc', plannedValue: 3000000000, plannedM3: 2000, creditDays: 30, status: 'Đang hiệu lực' },
    { contractNo: 'HD-2026-004', signDate: '2026-08-15', customerId: 'KH005', projectId: 'CT005', type: 'Hợp đồng cung cấp', plannedValue: 3000000000, plannedM3: 2000, creditDays: 30, status: 'Đang hiệu lực' }
  ],

  // KD04: Bảng Giá
  priceList: [
    { code: 'BG-CHUNG-M200', grade: 'M200', stationId: '', customerId: '', contractNo: '', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1250000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-CHUNG-M250', grade: 'M250', stationId: '', customerId: '', contractNo: '', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1320000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-CHUNG-M300', grade: 'M300', stationId: '', customerId: '', contractNo: '', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1400000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-CHUNG-M350', grade: 'M350', stationId: '', customerId: '', contractNo: '', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1500000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-CHUNG-M400', grade: 'M400', stationId: '', customerId: '', contractNo: '', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1650000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-KH003-M350', grade: 'M350', stationId: '', customerId: 'KH003', contractNo: 'HD-2026-001', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1480000, pumpPriceM3: 90000, approvedBy: 'NV001' },
    { code: 'BG-KH001-M300', grade: 'M300', stationId: '', customerId: 'KH001', contractNo: 'HD-2026-002', fromDate: '2026-09-01', toDate: '2026-12-31', priceM3: 1380000, pumpPriceM3: 0, approvedBy: 'NV001' }
  ],

  // KD05: Đơn Hàng (12 Đơn)
  orders: [
    { orderNo: 'DH-T01-2610-01', orderDate: '2026-10-02', deliveryDate: '2026-10-03', stationId: 'T01', customerId: 'KH003', projectId: 'CT001', contractNo: 'HD-2026-001', grade: 'M350', orderM3: 96, priceM3: 1480000, pourMethod: 'Bơm cần', pumpPriceM3: 90000, location: 'Sàn tầng 3', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 96, remainingM3: 0, totalAmount: 150720000 },
    { orderNo: 'DH-T01-2610-02', orderDate: '2026-10-08', deliveryDate: '2026-10-09', stationId: 'T01', customerId: 'KH003', projectId: 'CT001', contractNo: 'HD-2026-001', grade: 'M350', orderM3: 112, priceM3: 1480000, pourMethod: 'Bơm cần', pumpPriceM3: 90000, location: 'Sàn tầng 4', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 112, remainingM3: 0, totalAmount: 175840000 },
    { orderNo: 'DH-T01-2610-03', orderDate: '2026-10-13', deliveryDate: '2026-10-14', stationId: 'T01', customerId: 'KH002', projectId: 'CT003', contractNo: 'HD-2026-003', grade: 'M250', orderM3: 80, priceM3: 1300000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Đường nội bộ', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 80, remainingM3: 0, totalAmount: 104000000 },
    { orderNo: 'DH-T01-2610-04', orderDate: '2026-10-20', deliveryDate: '2026-10-21', stationId: 'T01', customerId: 'KH003', projectId: 'CT001', contractNo: 'HD-2026-001', grade: 'M350', orderM3: 128, priceM3: 1480000, pourMethod: 'Bơm cần', pumpPriceM3: 90000, location: 'Sàn tầng 5', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 128, remainingM3: 0, totalAmount: 200960000 },
    { orderNo: 'DH-T02-2610-01', orderDate: '2026-10-04', deliveryDate: '2026-10-05', stationId: 'T02', customerId: 'KH001', projectId: 'CT002', contractNo: 'HD-2026-002', grade: 'M300', orderM3: 96, priceM3: 1380000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Nền xưởng', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 96, remainingM3: 0, totalAmount: 132480000 },
    { orderNo: 'DH-T02-2610-02', orderDate: '2026-10-11', deliveryDate: '2026-10-12', stationId: 'T02', customerId: 'KH001', projectId: 'CT002', contractNo: 'HD-2026-002', grade: 'M300', orderM3: 80, priceM3: 1380000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Nền xưởng', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 80, remainingM3: 0, totalAmount: 110400000 },
    { orderNo: 'DH-T02-2610-03', orderDate: '2026-10-18', deliveryDate: '2026-10-19', stationId: 'T02', customerId: 'KH001', projectId: 'CT002', contractNo: 'HD-2026-002', grade: 'M250', orderM3: 64, priceM3: 1320000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Sân bãi', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 64, remainingM3: 0, totalAmount: 84480000 },
    { orderNo: 'DH-T02-2610-04', orderDate: '2026-10-25', deliveryDate: '2026-10-26', stationId: 'T02', customerId: 'KH001', projectId: 'CT002', contractNo: 'HD-2026-002', grade: 'M300', orderM3: 112, priceM3: 1380000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Nền xưởng', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 112, remainingM3: 0, totalAmount: 154560000 },
    { orderNo: 'DH-T03-2610-01', orderDate: '2026-10-05', deliveryDate: '2026-10-06', stationId: 'T03', customerId: 'KH004', projectId: 'CT004', contractNo: '', grade: 'M250', orderM3: 32, priceM3: 1320000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Móng nhà', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 32, remainingM3: 0, totalAmount: 42240000 },
    { orderNo: 'DH-T03-2610-02', orderDate: '2026-10-12', deliveryDate: '2026-10-13', stationId: 'T03', customerId: 'KH005', projectId: 'CT005', contractNo: 'HD-2026-004', grade: 'M300', orderM3: 80, priceM3: 1400000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Sàn kho', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 80, remainingM3: 0, totalAmount: 112000000 },
    { orderNo: 'DH-T03-2610-03', orderDate: '2026-10-19', deliveryDate: '2026-10-20', stationId: 'T03', customerId: 'KH005', projectId: 'CT005', contractNo: 'HD-2026-004', grade: 'M300', orderM3: 96, priceM3: 1400000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Sàn kho', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 96, remainingM3: 0, totalAmount: 134400000 },
    { orderNo: 'DH-T03-2610-04', orderDate: '2026-10-26', deliveryDate: '2026-10-27', stationId: 'T03', customerId: 'KH005', projectId: 'CT005', contractNo: 'HD-2026-004', grade: 'M350', orderM3: 64, priceM3: 1500000, pourMethod: 'Đổ trực tiếp', pumpPriceM3: 0, location: 'Sàn kho', sales: 'NV004', status: 'Hoàn thành', deliveredM3: 64, remainingM3: 0, totalAmount: 96000000 }
  ],

  // KD07: Đối Soát Khối Lượng
  reconciliation: [
    { code: 'DS-2610-CT001', period: '2026-10-01', customerId: 'KH003', projectId: 'CT001', fromDate: '2026-10-01', toDate: '2026-10-31', ticketM3: 336, ticketAmount: 527520000, confirmedM3: 336, diffM3: 0, invoicedAmount: 527520000, uninvoicedAmount: 0, closedDate: '2026-11-02', status: 'Đã chốt' },
    { code: 'DS-2610-CT002', period: '2026-10-01', customerId: 'KH001', projectId: 'CT002', fromDate: '2026-10-01', toDate: '2026-10-31', ticketM3: 352, ticketAmount: 481920000, confirmedM3: 352, diffM3: 0, invoicedAmount: 481920000, uninvoicedAmount: 0, closedDate: '2026-11-02', status: 'Đã chốt' },
    { code: 'DS-2610-CT003', period: '2026-10-01', customerId: 'KH002', projectId: 'CT003', fromDate: '2026-10-01', toDate: '2026-10-31', ticketM3: 80, ticketAmount: 104000000, confirmedM3: 80, diffM3: 0, invoicedAmount: 104000000, uninvoicedAmount: 0, closedDate: '2026-11-02', status: 'Đã chốt' },
    { code: 'DS-2610-CT004', period: '2026-10-01', customerId: 'KH004', projectId: 'CT004', fromDate: '2026-10-01', toDate: '2026-10-31', ticketM3: 32, ticketAmount: 42240000, confirmedM3: 31.5, diffM3: -0.5, invoicedAmount: 42240000, uninvoicedAmount: 0, closedDate: '2026-11-02', status: 'Đã chốt' },
    { code: 'DS-2610-CT005', period: '2026-10-01', customerId: 'KH005', projectId: 'CT005', fromDate: '2026-10-01', toDate: '2026-10-31', ticketM3: 240, ticketAmount: 342400000, confirmedM3: 240, diffM3: 0, invoicedAmount: 342400000, uninvoicedAmount: 0, closedDate: '2026-11-02', status: 'Đã chốt' }
  ],

  // VT01: Danh Mục Vật Tư
  materials: [
    { code: 'VT001', name: 'Xi măng PCB40 (rời)', group: 'Xi măng', unit: 'tấn', isFuel: false, method: 'Bình quân gia quyền', minStock: 25, maxStock: 300, status: 'Đang dùng' },
    { code: 'VT002', name: 'Cát vàng bê tông', group: 'Cốt liệu', unit: 'tấn', isFuel: false, method: 'Bình quân gia quyền', minStock: 50, maxStock: 600, status: 'Đang dùng' },
    { code: 'VT003', name: 'Đá 1x2', group: 'Cốt liệu', unit: 'tấn', isFuel: false, method: 'Bình quân gia quyền', minStock: 60, maxStock: 600, status: 'Đang dùng' },
    { code: 'VT004', name: 'Phụ gia giảm nước', group: 'Phụ gia', unit: 'lít', isFuel: false, method: 'Bình quân gia quyền', minStock: 300, maxStock: 3000, status: 'Đang dùng' },
    { code: 'VT005', name: 'Tro bay', group: 'Phụ gia khoáng', unit: 'tấn', isFuel: false, method: 'Bình quân gia quyền', minStock: 2, maxStock: 150, status: 'Đang dùng' },
    { code: 'VT006', name: 'Dầu diesel DO 0,05S', group: 'Nhiên liệu', unit: 'lít', isFuel: true, method: 'Bình quân gia quyền', minStock: 400, maxStock: 10000, status: 'Đang dùng' },
    { code: 'VT007', name: 'Nhớt động cơ 15W40', group: 'Phụ tùng - dầu nhớt', unit: 'lít', isFuel: false, method: 'Bình quân gia quyền', minStock: 20, maxStock: 200, status: 'Đang dùng' },
    { code: 'VT008', name: 'Lọc nhớt', group: 'Phụ tùng - dầu nhớt', unit: 'cái', isFuel: false, method: 'Bình quân gia quyền', minStock: 2, maxStock: 20, status: 'Đang dùng' },
    { code: 'VT009', name: 'Lốp xe tải', group: 'Phụ tùng - dầu nhớt', unit: 'cái', isFuel: false, method: 'Bình quân gia quyền', minStock: 1, maxStock: 12, status: 'Đang dùng' },
    { code: 'VT010', name: 'Nhớt thủy lực', group: 'Phụ tùng - dầu nhớt', unit: 'lít', isFuel: false, method: 'Bình quân gia quyền', minStock: 10, maxStock: 100, status: 'Đang dùng' }
  ],

  // VT02: Định Mức Cấp Phối (Mix Design)
  mixDesigns: [
    { grade: 'M200', materialId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', ratePerM3: 0.30 },
    { grade: 'M200', materialId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', ratePerM3: 0.81 },
    { grade: 'M200', materialId: 'VT003', name: 'Đá 1x2', unit: 'tấn', ratePerM3: 1.08 },
    { grade: 'M200', materialId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', ratePerM3: 3.0 },
    { grade: 'M250', materialId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', ratePerM3: 0.34 },
    { grade: 'M250', materialId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', ratePerM3: 0.79 },
    { grade: 'M250', materialId: 'VT003', name: 'Đá 1x2', unit: 'tấn', ratePerM3: 1.07 },
    { grade: 'M250', materialId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', ratePerM3: 3.4 },
    { grade: 'M300', materialId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', ratePerM3: 0.38 },
    { grade: 'M300', materialId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', ratePerM3: 0.78 },
    { grade: 'M300', materialId: 'VT003', name: 'Đá 1x2', unit: 'tấn', ratePerM3: 1.06 },
    { grade: 'M300', materialId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', ratePerM3: 3.8 },
    { grade: 'M350', materialId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', ratePerM3: 0.40 },
    { grade: 'M350', materialId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', ratePerM3: 0.75 },
    { grade: 'M350', materialId: 'VT003', name: 'Đá 1x2', unit: 'tấn', ratePerM3: 1.05 },
    { grade: 'M350', materialId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', ratePerM3: 4.2 },
    { grade: 'M350', materialId: 'VT005', name: 'Tro bay', unit: 'tấn', ratePerM3: 0.05 },
    { grade: 'M400', materialId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', ratePerM3: 0.45 },
    { grade: 'M400', materialId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', ratePerM3: 0.73 },
    { grade: 'M400', materialId: 'VT003', name: 'Đá 1x2', unit: 'tấn', ratePerM3: 1.04 },
    { grade: 'M400', materialId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', ratePerM3: 4.8 },
    { grade: 'M400', materialId: 'VT005', name: 'Tro bay', unit: 'tấn', ratePerM3: 0.06 }
  ],

  // VT03: Giá Nhà Cung Cấp Thỏa Thuận
  agreedPrices: [
    { code: 'GIA-001', supplierId: 'NCC01', materialId: 'VT001', fromDate: '2026-09-01', toDate: '2026-10-19', price: 1100000, term: 'Giao tại trạm' },
    { code: 'GIA-002', supplierId: 'NCC01', materialId: 'VT001', fromDate: '2026-10-20', toDate: '2099-12-31', price: 1130000, term: 'Giao tại trạm' },
    { code: 'GIA-003', supplierId: 'NCC02', materialId: 'VT002', fromDate: '2026-09-01', toDate: '2026-10-19', price: 165000, term: 'Giao tại trạm' },
    { code: 'GIA-004', supplierId: 'NCC02', materialId: 'VT002', fromDate: '2026-10-20', toDate: '2099-12-31', price: 170000, term: 'Giao tại trạm' },
    { code: 'GIA-005', supplierId: 'NCC03', materialId: 'VT003', fromDate: '2026-09-01', toDate: '2026-10-19', price: 235000, term: 'Giao tại trạm' },
    { code: 'GIA-006', supplierId: 'NCC03', materialId: 'VT003', fromDate: '2026-10-20', toDate: '2099-12-31', price: 240000, term: 'Giao tại trạm' },
    { code: 'GIA-007', supplierId: 'NCC04', materialId: 'VT004', fromDate: '2026-09-01', toDate: '2026-10-19', price: 22000, term: 'Giao tại trạm' },
    { code: 'GIA-008', supplierId: 'NCC04', materialId: 'VT004', fromDate: '2026-10-20', toDate: '2099-12-31', price: 22500, term: 'Giao tại trạm' },
    { code: 'GIA-009', supplierId: 'NCC01', materialId: 'VT005', fromDate: '2026-09-01', toDate: '2099-12-31', price: 600000, term: 'Giao tại trạm' },
    { code: 'GIA-010', supplierId: 'NCC05', materialId: 'VT006', fromDate: '2026-10-01', toDate: '2026-10-23', price: 19500, term: 'Giao tại trạm' },
    { code: 'GIA-011', supplierId: 'NCC05', materialId: 'VT006', fromDate: '2026-10-24', toDate: '2099-12-31', price: 20100, term: 'Giao tại trạm' }
  ],

  // VT06: Chuyển Kho
  transfers: [
    { code: 'CK-2610-001', date: '2026-10-14', fromWh: 'KV01', toWh: 'KV02', materialId: 'VT001', qty: 10, unitPrice: 1106070, totalAmount: 11060700, sender: 'NV012', receiver: 'NV002', note: 'Hỗ trợ xi măng giữa các trạm' }
  ],

  // VT09: Kiểm Kê
  stocktakes: [
    { code: 'KK-2610-001', date: '2026-10-31', warehouse: 'KV01', materialId: 'VT001', bookQty: 36, actualQty: 35.2, diffQty: -0.8, unitPrice: 1106070, diffValue: -884856, cause: 'Hao hụt khi bơm silo', action: 'Theo dõi thêm', inspector: 'NV012' },
    { code: 'KK-2610-002', date: '2026-10-31', warehouse: 'BD01', materialId: 'VT006', bookQty: 1500, actualQty: 1488, diffQty: -12, unitPrice: 19765, diffValue: -237180, cause: 'Sai số thước đo bồn', action: 'Điều chỉnh sổ', inspector: 'NV012' }
  ],

  // TB01: Danh Mục Thiết Bị
  equipment: [
    {
        "id": "X001",
        "name": "50F09144",
        "plate": "50F09144",
        "type": "Xe bồn trộn",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X002",
        "name": "50H17142",
        "plate": "50H17142",
        "type": "Xe bồn trộn",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X003",
        "name": "50H29325",
        "plate": "50H29325",
        "type": "Xe bồn trộn",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X004",
        "name": "50H29906",
        "plate": "50H29906",
        "type": "Xe bồn trộn",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X005",
        "name": "50H34123",
        "plate": "50H34123",
        "type": "Xe bồn trộn",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X006",
        "name": "50H34149",
        "plate": "50H34149",
        "type": "Xe xi măng",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X007",
        "name": "50H34161",
        "plate": "50H34161",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X008",
        "name": "50H34220",
        "plate": "50H34220",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X009",
        "name": "50H34430",
        "plate": "50H34430",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X010",
        "name": "50H67737",
        "plate": "50H67737",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X011",
        "name": "50H67909",
        "plate": "50H67909",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X012",
        "name": "50H68270",
        "plate": "50H68270",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X013",
        "name": "50H68357",
        "plate": "50H68357",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X014",
        "name": "50H68470",
        "plate": "50H68470",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X015",
        "name": "50H68755",
        "plate": "50H68755",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X016",
        "name": "50H75622",
        "plate": "50H75622",
        "type": "Xe bồn trộn",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X017",
        "name": "50H75993",
        "plate": "50H75993",
        "type": "Xe xi măng",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X018",
        "name": "50H76449",
        "plate": "50H76449",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X019",
        "name": "50H76476",
        "plate": "50H76476",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X020",
        "name": "50H87234",
        "plate": "50H87234",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X021",
        "name": "50H89607",
        "plate": "50H89607",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X022",
        "name": "51B73212",
        "plate": "51B73212",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X023",
        "name": "51B73230",
        "plate": "51B73230",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X024",
        "name": "51B73369",
        "plate": "51B73369",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X025",
        "name": "51B73417",
        "plate": "51B73417",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X026",
        "name": "51B73471",
        "plate": "51B73471",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X027",
        "name": "51B73479",
        "plate": "51B73479",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X028",
        "name": "51B73652",
        "plate": "51B73652",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X029",
        "name": "51C09365",
        "plate": "51C09365",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X030",
        "name": "51C65955",
        "plate": "51C65955",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X031",
        "name": "51C74094",
        "plate": "51C74094",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X032",
        "name": "51C76326",
        "plate": "51C76326",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X033",
        "name": "51C85373",
        "plate": "51C85373",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X034",
        "name": "51C90171",
        "plate": "51C90171",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X035",
        "name": "51D77078",
        "plate": "51D77078",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X036",
        "name": "51D88744",
        "plate": "51D88744",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X037",
        "name": "51D88909",
        "plate": "51D88909",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X038",
        "name": "51D94357",
        "plate": "51D94357",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X039",
        "name": "51E00413",
        "plate": "51E00413",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X040",
        "name": "51E04141",
        "plate": "51E04141",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X041",
        "name": "51E04157",
        "plate": "51E04157",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X042",
        "name": "51E04175",
        "plate": "51E04175",
        "type": "Xe bồn trộn",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X043",
        "name": "51E05046",
        "plate": "51E05046",
        "type": "Xe xi măng",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X044",
        "name": "51E05050",
        "plate": "51E05050",
        "type": "Xe xi măng",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X045",
        "name": "51E05054",
        "plate": "51E05054",
        "type": "Xe xi măng",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X046",
        "name": "51E05066",
        "plate": "51E05066",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X047",
        "name": "51E05406",
        "plate": "51E05406",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X048",
        "name": "51E20005",
        "plate": "51E20005",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X049",
        "name": "51E20019",
        "plate": "51E20019",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X050",
        "name": "51E20033",
        "plate": "51E20033",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X051",
        "name": "51E20034",
        "plate": "51E20034",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X052",
        "name": "51E20072",
        "plate": "51E20072",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X053",
        "name": "51E20104",
        "plate": "51E20104",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X054",
        "name": "51E20124",
        "plate": "51E20124",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X055",
        "name": "51E20163",
        "plate": "51E20163",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X056",
        "name": "51E20181",
        "plate": "51E20181",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X057",
        "name": "51E20189",
        "plate": "51E20189",
        "type": "Xe bồn trộn",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X058",
        "name": "51H75706",
        "plate": "51H75706",
        "type": "Xe xi măng",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X059",
        "name": "51K01448",
        "plate": "51K01448",
        "type": "Xe ben",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X060",
        "name": "51M64044",
        "plate": "51M64044",
        "type": "Xe ben",
        "stationId": "T04",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X061",
        "name": "51M64240",
        "plate": "51M64240",
        "type": "Xe bồn trộn",
        "stationId": "T05",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X062",
        "name": "51M65700",
        "plate": "51M65700",
        "type": "Xe bồn trộn",
        "stationId": "T05",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X063",
        "name": "51M65880",
        "plate": "51M65880",
        "type": "Xe bồn trộn",
        "stationId": "T05",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X064",
        "name": "51M83220",
        "plate": "51M83220",
        "type": "Xe ben",
        "stationId": "T05",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X065",
        "name": "51M83224",
        "plate": "51M83224",
        "type": "Xe bồn trộn",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X066",
        "name": "51M83242",
        "plate": "51M83242",
        "type": "Xe bồn trộn",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X067",
        "name": "51M83260",
        "plate": "51M83260",
        "type": "Xe bồn trộn",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X068",
        "name": "51M83267",
        "plate": "51M83267",
        "type": "Xe bồn trộn",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X069",
        "name": "51M83297",
        "plate": "51M83297",
        "type": "Xe bồn trộn",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X070",
        "name": "51M87774",
        "plate": "51M87774",
        "type": "Xe xi măng",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X071",
        "name": "51M87790",
        "plate": "51M87790",
        "type": "Xe ben",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X072",
        "name": "51M87820",
        "plate": "51M87820",
        "type": "Xe ben",
        "stationId": "T06",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X073",
        "name": "51M87823",
        "plate": "51M87823",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X074",
        "name": "51M87843",
        "plate": "51M87843",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X075",
        "name": "51M87972",
        "plate": "51M87972",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X076",
        "name": "51M88200",
        "plate": "51M88200",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X077",
        "name": "51M92659",
        "plate": "51M92659",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X078",
        "name": "51M92984",
        "plate": "51M92984",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X079",
        "name": "51M93008",
        "plate": "51M93008",
        "type": "Xe bồn trộn",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X080",
        "name": "51M93011",
        "plate": "51M93011",
        "type": "Xe ben",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X081",
        "name": "51M93013",
        "plate": "51M93013",
        "type": "Xe xi măng",
        "stationId": "T07",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X082",
        "name": "51N04100",
        "plate": "51N04100",
        "type": "Xe bồn trộn",
        "stationId": "T08",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X083",
        "name": "51N04175",
        "plate": "51N04175",
        "type": "Xe bồn trộn",
        "stationId": "T08",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X084",
        "name": "51N04337",
        "plate": "51N04337",
        "type": "Xe bồn trộn",
        "stationId": "T08",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X085",
        "name": "51N04410",
        "plate": "51N04410",
        "type": "Xe bồn trộn",
        "stationId": "T08",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X086",
        "name": "51N04533",
        "plate": "51N04533",
        "type": "Xe bồn trộn",
        "stationId": "T08",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X087",
        "name": "51N09396",
        "plate": "51N09396",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X088",
        "name": "51N11478",
        "plate": "51N11478",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X089",
        "name": "51N11479",
        "plate": "51N11479",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X090",
        "name": "51N11507",
        "plate": "51N11507",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X091",
        "name": "51N11516",
        "plate": "51N11516",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X092",
        "name": "51N19156",
        "plate": "51N19156",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X093",
        "name": "51N19202",
        "plate": "51N19202",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X094",
        "name": "51N19255",
        "plate": "51N19255",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X095",
        "name": "51N19257",
        "plate": "51N19257",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X096",
        "name": "51N19275",
        "plate": "51N19275",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X097",
        "name": "61H03376",
        "plate": "61H03376",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X098",
        "name": "61H03377",
        "plate": "61H03377",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "X099",
        "name": "61H03379",
        "plate": "61H03379",
        "type": "Xe bồn trộn",
        "stationId": "T09",
        "status": "Hoạt động",
        "unit": "km",
        "source": "Quan_ly_Tram_Xe_May.xlsx:Xe"
    },
    {
        "id": "M001",
        "name": "Trạm trộn HZS90",
        "type": "Trạm trộn bê tông",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "giờ",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May",
        "maker": "Hongda",
        "model": "HZS90",
        "year": 2019,
        "odoCurrent": 0
    },
    {
        "id": "M002",
        "name": "Máy xúc lật 1",
        "type": "Máy xúc lật",
        "stationId": "T01",
        "status": "Hoạt động",
        "unit": "giờ",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May",
        "maker": "XCMG",
        "model": "LW500",
        "year": 2020,
        "odoCurrent": 0
    },
    {
        "id": "M003",
        "name": "Silo xi măng số 1",
        "type": "Silo xi măng",
        "stationId": "T02",
        "status": "Hoạt động",
        "unit": "giờ",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May",
        "maker": "Hongda",
        "model": "SC-100T",
        "year": 2019,
        "odoCurrent": 0
    },
    {
        "id": "M004",
        "name": "Máy nén khí",
        "type": "Máy nén khí",
        "stationId": "T03",
        "status": "Hoạt động",
        "unit": "giờ",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May",
        "maker": "Atlas Copco",
        "model": "GA37",
        "year": 2021,
        "odoCurrent": 0
    }
],

  // TB02: File Excel chưa có hạn giấy tờ xe; chờ nhập dữ liệu thực.
  legalRecords: [],
  documents: [],

  // TB03: Lịch bảo dưỡng 4 máy từ sheet May.
  maintPlans: [
    {
        "code": "BD-M001",
        "equipmentId": "M001",
        "name": "Trạm trộn HZS90",
        "item": "Bảo dưỡng định kỳ",
        "cycleOdo": 0,
        "cycleDays": 90,
        "lastDate": "2026-09-04",
        "lastOdo": 18500,
        "currentOdo": 18500,
        "dueDate": "2026-12-03",
        "status": "Đúng hạn",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May"
    },
    {
        "code": "BD-M002",
        "equipmentId": "M002",
        "name": "Máy xúc lật 1",
        "item": "Bảo dưỡng định kỳ",
        "cycleOdo": 0,
        "cycleDays": 60,
        "lastDate": "2026-10-24",
        "lastOdo": 6200,
        "currentOdo": 6200,
        "dueDate": "2026-12-23",
        "status": "Đúng hạn",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May"
    },
    {
        "code": "BD-M003",
        "equipmentId": "M003",
        "name": "Silo xi măng số 1",
        "item": "Bảo dưỡng định kỳ",
        "cycleOdo": 0,
        "cycleDays": 180,
        "lastDate": "2026-06-06",
        "lastOdo": 0,
        "currentOdo": 0,
        "dueDate": "2026-12-03",
        "status": "Đúng hạn",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May"
    },
    {
        "code": "BD-M004",
        "equipmentId": "M004",
        "name": "Máy nén khí",
        "item": "Bảo dưỡng định kỳ",
        "cycleOdo": 0,
        "cycleDays": 60,
        "lastDate": "2026-09-29",
        "lastOdo": 9800,
        "currentOdo": 9800,
        "dueDate": "2026-11-28",
        "status": "Đúng hạn",
        "source": "Quan_ly_Tram_Xe_May.xlsx:May"
    }
],

  // TB04: Chưa nhập phiếu sửa chữa khi chi phí nguồn còn trống.
  repairOrders: [],

  // NS01: Hồ Sơ Nhân Sự (14 Người)
  employees: [
    { code: 'NV001', name: 'Nguyễn Văn An', gender: 'Nam', dept: 'Điều hành trạm', title: 'Trưởng trạm', stationId: 'T01', baseSalary: 18000000, insSalary: 18000000, allowance: 1500000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV002', name: 'Trần Quốc Bảo', gender: 'Nam', dept: 'Điều hành trạm', title: 'Trưởng trạm', stationId: 'T02', baseSalary: 18000000, insSalary: 18000000, allowance: 1500000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV003', name: 'Lê Minh Cường', gender: 'Nam', dept: 'Điều hành trạm', title: 'Trưởng trạm', stationId: 'T03', baseSalary: 18000000, insSalary: 18000000, allowance: 1500000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV004', name: 'Phạm Thu Dung', gender: 'Nữ', dept: 'Kinh doanh', title: 'Nhân viên kinh doanh', stationId: 'VP', baseSalary: 12000000, insSalary: 12000000, allowance: 1000000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV005', name: 'Hoàng Thị Em', gender: 'Nữ', dept: 'Kế toán', title: 'Kế toán tổng hợp', stationId: 'VP', baseSalary: 14000000, insSalary: 14000000, allowance: 1000000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV006', name: 'Vũ Văn Phúc', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T01', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV006', licenseClass: 'E', licenseExp: '2027-03-15', licenseStatus: 'Còn hạn', status: 'Đang làm việc' },
    { code: 'NV007', name: 'Đặng Văn Quân', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T01', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV007', licenseClass: 'E', licenseExp: '2026-12-05', licenseStatus: 'Sắp hết hạn', status: 'Đang làm việc' },
    { code: 'NV008', name: 'Bùi Văn Sơn', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T02', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV008', licenseClass: 'E', licenseExp: '2026-11-10', licenseStatus: 'Quá hạn', status: 'Đang làm việc' },
    { code: 'NV009', name: 'Ngô Thanh Tùng', gender: 'Nam', dept: 'Điều hành trạm', title: 'Vận hành trạm trộn', stationId: 'T01', baseSalary: 10000000, insSalary: 10000000, allowance: 800000, outputRole: 'Vận hành trạm', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV010', name: 'Đỗ Văn Việt', gender: 'Nam', dept: 'Bơm bê tông', title: 'Vận hành bơm cần', stationId: 'T01', baseSalary: 10000000, insSalary: 10000000, allowance: 800000, outputRole: 'Vận hành bơm', license: 'MAU-GPLX-NV010', licenseClass: 'E', licenseExp: '2028-06-20', licenseStatus: 'Còn hạn', status: 'Đang làm việc' },
    { code: 'NV011', name: 'Lý Văn Xuân', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T03', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV011', licenseClass: 'E', licenseExp: '2027-08-01', licenseStatus: 'Còn hạn', status: 'Đang làm việc' },
    { code: 'NV012', name: 'Mai Thị Yến', gender: 'Nữ', dept: 'Kho', title: 'Thủ kho', stationId: 'T01', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Không áp dụng', license: '', licenseExp: '', licenseStatus: 'Không', status: 'Đang làm việc' },
    { code: 'NV013', name: 'Phan Văn Hải', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T02', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV013', licenseClass: 'E', licenseExp: '2027-05-10', licenseStatus: 'Còn hạn', status: 'Đang làm việc' },
    { code: 'NV014', name: 'Cao Văn Khoa', gender: 'Nam', dept: 'Vận chuyển', title: 'Lái xe trộn', stationId: 'T03', baseSalary: 9000000, insSalary: 9000000, allowance: 500000, outputRole: 'Lái xe trộn', license: 'MAU-GPLX-NV014', licenseClass: 'E', licenseExp: '2027-09-09', licenseStatus: 'Còn hạn', status: 'Đang làm việc' }
  ],

  // NS03: Đơn Giá Sản Lượng
  outputRates: [
    { code: 'SL-01', role: 'Lái xe trộn', unit: 'm3', rate: 12000, fromDate: '2026-01-01', toDate: '2099-12-31' },
    { code: 'SL-02', role: 'Vận hành bơm', unit: 'm3', rate: 10000, fromDate: '2026-01-01', toDate: '2099-12-31' },
    { code: 'SL-03', role: 'Vận hành trạm', unit: 'm3', rate: 3000, fromDate: '2026-01-01', toDate: '2099-12-31' }
  ],

  // NS04: Bảng Lương Tháng 10/2026
  payroll: [
    { period: '2026-10-01', empId: 'NV001', name: 'Nguyễn Văn An', stationId: 'T01', role: 'Không áp dụng', stdDays: 26, actualDays: 27, basePay: 18000000, salaryByDays: 18692308, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 1500000, overtime: 0, totalIncome: 20192308, employeeIns: 1890000, companyIns: 3870000, netPay: 18302308, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV002', name: 'Trần Quốc Bảo', stationId: 'T02', role: 'Không áp dụng', stdDays: 26, actualDays: 27, basePay: 18000000, salaryByDays: 18692308, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 1500000, overtime: 0, totalIncome: 20192308, employeeIns: 1890000, companyIns: 3870000, netPay: 18302308, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV003', name: 'Lê Minh Cường', stationId: 'T03', role: 'Không áp dụng', stdDays: 26, actualDays: 26, basePay: 18000000, salaryByDays: 18000000, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 1500000, overtime: 0, totalIncome: 19500000, employeeIns: 1890000, companyIns: 3870000, netPay: 17610000, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV004', name: 'Phạm Thu Dung', stationId: 'VP', role: 'Không áp dụng', stdDays: 26, actualDays: 27, basePay: 12000000, salaryByDays: 12461538, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 1000000, overtime: 0, totalIncome: 13461538, employeeIns: 1260000, companyIns: 2580000, netPay: 12201538, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV005', name: 'Hoàng Thị Em', stationId: 'VP', role: 'Không áp dụng', stdDays: 26, actualDays: 27, basePay: 14000000, salaryByDays: 14538462, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 1000000, overtime: 0, totalIncome: 15538462, employeeIns: 1470000, companyIns: 3010000, netPay: 14068462, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV006', name: 'Vũ Văn Phúc', stationId: 'T01', role: 'Lái xe trộn', stdDays: 26, actualDays: 27, basePay: 9000000, salaryByDays: 9346154, outputM3: 208, trips: 26, outputRate: 12000, outputPay: 2496000, allowance: 500000, overtime: 0, totalIncome: 12342154, employeeIns: 945000, companyIns: 1935000, netPay: 11397154, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV007', name: 'Đặng Văn Quân', stationId: 'T01', role: 'Lái xe trộn', stdDays: 26, actualDays: 26, basePay: 9000000, salaryByDays: 9000000, outputM3: 208, trips: 26, outputRate: 12000, outputPay: 2496000, allowance: 500000, overtime: 0, totalIncome: 11996000, employeeIns: 945000, companyIns: 1935000, netPay: 11051000, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV008', name: 'Bùi Văn Sơn', stationId: 'T02', role: 'Lái xe trộn', stdDays: 26, actualDays: 27, basePay: 9000000, salaryByDays: 9346154, outputM3: 176, trips: 22, outputRate: 12000, outputPay: 2112000, allowance: 500000, overtime: 0, totalIncome: 11958154, employeeIns: 945000, companyIns: 1935000, netPay: 11013154, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV009', name: 'Ngô Thanh Tùng', stationId: 'T01', role: 'Vận hành trạm', stdDays: 26, actualDays: 26, basePay: 10000000, salaryByDays: 10000000, outputM3: 416, trips: 0, outputRate: 3000, outputPay: 1248000, allowance: 800000, overtime: 0, totalIncome: 12048000, employeeIns: 1050000, companyIns: 2150000, netPay: 10998000, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV010', name: 'Đỗ Văn Việt', stationId: 'T01', role: 'Vận hành bơm', stdDays: 26, actualDays: 27, basePay: 10000000, salaryByDays: 10384615, outputM3: 336, trips: 0, outputRate: 10000, outputPay: 3360000, allowance: 800000, overtime: 0, totalIncome: 14544615, employeeIns: 1050000, companyIns: 2150000, netPay: 13494615, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV011', name: 'Lý Văn Xuân', stationId: 'T03', role: 'Lái xe trộn', stdDays: 26, actualDays: 26, basePay: 9000000, salaryByDays: 9000000, outputM3: 136, trips: 17, outputRate: 12000, outputPay: 1632000, allowance: 500000, overtime: 0, totalIncome: 11132000, employeeIns: 945000, companyIns: 1935000, netPay: 10187000, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV013', name: 'Phan Văn Hải', stationId: 'T02', role: 'Lái xe trộn', stdDays: 26, actualDays: 27, basePay: 9000000, salaryByDays: 9346154, outputM3: 176, trips: 22, outputRate: 12000, outputPay: 2112000, allowance: 500000, overtime: 0, totalIncome: 11958154, employeeIns: 945000, companyIns: 1935000, netPay: 11013154, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV014', name: 'Cao Văn Khoa', stationId: 'T03', role: 'Lái xe trộn', stdDays: 26, actualDays: 27, basePay: 9000000, salaryByDays: 9346154, outputM3: 136, trips: 17, outputRate: 12000, outputPay: 1632000, allowance: 500000, overtime: 0, totalIncome: 11478154, employeeIns: 945000, companyIns: 1935000, netPay: 10533154, status: 'Đã chi trả' },
    { period: '2026-10-01', empId: 'NV012', name: 'Mai Thị Yến', stationId: 'T01', role: 'Không áp dụng', stdDays: 26, actualDays: 27, basePay: 9000000, salaryByDays: 9346154, outputM3: 0, trips: 0, outputRate: 0, outputPay: 0, allowance: 500000, overtime: 0, totalIncome: 9846154, employeeIns: 945000, companyIns: 1935000, netPay: 8901154, status: 'Đã chi trả' }
  ],

  // TC01: Tài Khoản Ngân Hàng
  bankAccounts: [
    { code: 'TK01', name: 'TK thanh toán chính', bank: 'Vietcombank', acctNo: '0071000889988', type: 'Thanh toán', balance: 2500000000, creditLimit: 0, status: 'Hoạt động' },
    { code: 'TK02', name: 'Quỹ tiền mặt văn phòng', bank: '', acctNo: '', type: 'Quỹ tiền mặt', balance: 150000000, creditLimit: 0, status: 'Hoạt động' },
    { code: 'TK03', name: 'Vay vốn lưu động', bank: 'BIDV', acctNo: '1201000998877', type: 'Vay', balance: 3000000000, creditLimit: 5000000000, status: 'Hoạt động' }
  ],

  // TC02: Hóa Đơn Bán Ra (12 Hóa Đơn)
  salesInvoices: [
    { invoiceNo: '0000101', sign: 'C26TAA', date: '2026-10-10', customerId: 'KH003', projectId: 'CT001', reconNo: 'DS-2610-CT001', subtotal: 150720000, vatRate: 0.1, vatAmount: 15072000, total: 165792000, creditDays: 60, dueDate: '2026-12-09', paid: 165792000, debt: 0, overdueDays: 0, agingGroup: 'Đã thu' },
    { invoiceNo: '0000102', sign: 'C26TAA', date: '2026-10-16', customerId: 'KH003', projectId: 'CT001', reconNo: 'DS-2610-CT001', subtotal: 175840000, vatRate: 0.1, vatAmount: 17584000, total: 193424000, creditDays: 60, dueDate: '2026-12-15', paid: 116054400, debt: 77369600, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000103', sign: 'C26TAA', date: '2026-10-21', customerId: 'KH002', projectId: 'CT003', reconNo: 'DS-2610-CT003', subtotal: 104000000, vatRate: 0.1, vatAmount: 10400000, total: 114400000, creditDays: 30, dueDate: '2026-11-20', paid: 0, debt: 114400000, overdueDays: 5, agingGroup: 'Quá hạn 1-30' },
    { invoiceNo: '0000104', sign: 'C26TAA', date: '2026-10-28', customerId: 'KH003', projectId: 'CT001', reconNo: 'DS-2610-CT001', subtotal: 200960000, vatRate: 0.1, vatAmount: 20096000, total: 221056000, creditDays: 60, dueDate: '2026-12-27', paid: 0, debt: 221056000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000105', sign: 'C26TAA', date: '2026-10-12', customerId: 'KH001', projectId: 'CT002', reconNo: 'DS-2610-CT002', subtotal: 132480000, vatRate: 0.1, vatAmount: 13248000, total: 145728000, creditDays: 45, dueDate: '2026-11-26', paid: 72864000, debt: 72864000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000106', sign: 'C26TAA', date: '2026-10-19', customerId: 'KH001', projectId: 'CT002', reconNo: 'DS-2610-CT002', subtotal: 110400000, vatRate: 0.1, vatAmount: 11040000, total: 121440000, creditDays: 45, dueDate: '2026-12-03', paid: 0, debt: 121440000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000107', sign: 'C26TAA', date: '2026-10-26', customerId: 'KH001', projectId: 'CT002', reconNo: 'DS-2610-CT002', subtotal: 84480000, vatRate: 0.1, vatAmount: 8448000, total: 92928000, creditDays: 45, dueDate: '2026-12-10', paid: 0, debt: 92928000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000108', sign: 'C26TAA', date: '2026-11-02', customerId: 'KH001', projectId: 'CT002', reconNo: 'DS-2610-CT002', subtotal: 154560000, vatRate: 0.1, vatAmount: 15456000, total: 170016000, creditDays: 45, dueDate: '2026-12-17', paid: 0, debt: 170016000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000109', sign: 'C26TAA', date: '2026-10-13', customerId: 'KH004', projectId: 'CT004', reconNo: 'DS-2610-CT004', subtotal: 42240000, vatRate: 0.1, vatAmount: 4224000, total: 46464000, creditDays: 0, dueDate: '2026-10-13', paid: 0, debt: 46464000, overdueDays: 43, agingGroup: 'Quá hạn 31-60' },
    { invoiceNo: '0000110', sign: 'C26TAA', date: '2026-10-20', customerId: 'KH005', projectId: 'CT005', reconNo: 'DS-2610-CT005', subtotal: 112000000, vatRate: 0.1, vatAmount: 11200000, total: 123200000, creditDays: 30, dueDate: '2026-11-19', paid: 123200000, debt: 0, overdueDays: 0, agingGroup: 'Đã thu' },
    { invoiceNo: '0000111', sign: 'C26TAA', date: '2026-10-27', customerId: 'KH005', projectId: 'CT005', reconNo: 'DS-2610-CT005', subtotal: 134400000, vatRate: 0.1, vatAmount: 13440000, total: 147840000, creditDays: 30, dueDate: '2026-11-26', paid: 0, debt: 147840000, overdueDays: 0, agingGroup: 'Chưa đến hạn' },
    { invoiceNo: '0000112', sign: 'C26TAA', date: '2026-11-03', customerId: 'KH005', projectId: 'CT005', reconNo: 'DS-2610-CT005', subtotal: 96000000, vatRate: 0.1, vatAmount: 9600000, total: 105600000, creditDays: 30, dueDate: '2026-12-03', paid: 0, debt: 105600000, overdueDays: 0, agingGroup: 'Chưa đến hạn' }
  ],

  // TC03: Hóa Đơn Mua Vào (14 Hóa Đơn)
  purchaseInvoices: [
    { code: 'PM-2610-001', supplierInvoiceNo: '0005001', date: '2026-10-06', supplierId: 'NCC01', expenseType: 'Vật tư sản xuất', subtotal: 206320000, vatRate: 0.1, vatAmount: 20632000, total: 226952000, creditDays: 30, dueDate: '2026-11-05', paid: 113476000, payable: 113476000, overdueDays: 20, agingGroup: 'Quá hạn 1-30' },
    { code: 'PM-2610-002', supplierInvoiceNo: '0005002', date: '2026-10-23', supplierId: 'NCC01', expenseType: 'Vật tư sản xuất', subtotal: 211798000, vatRate: 0.1, vatAmount: 21179800, total: 232977800, creditDays: 30, dueDate: '2026-11-22', paid: 0, payable: 232977800, overdueDays: 3, agingGroup: 'Quá hạn 1-30' },
    { code: 'PM-2610-003', supplierInvoiceNo: '0005003', date: '2026-10-06', supplierId: 'NCC02', expenseType: 'Vật tư sản xuất', subtotal: 60951000, vatRate: 0.1, vatAmount: 6095100, total: 67046100, creditDays: 15, dueDate: '2026-10-21', paid: 67046100, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-004', supplierInvoiceNo: '0005004', date: '2026-10-23', supplierId: 'NCC02', expenseType: 'Vật tư sản xuất', subtotal: 62798000, vatRate: 0.1, vatAmount: 6279800, total: 69077800, creditDays: 15, dueDate: '2026-11-07', paid: 69077800, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-005', supplierInvoiceNo: '0005005', date: '2026-10-06', supplierId: 'NCC03', expenseType: 'Vật tư sản xuất', subtotal: 118651500, vatRate: 0.1, vatAmount: 11865150, total: 130516650, creditDays: 15, dueDate: '2026-10-21', paid: 130516650, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-006', supplierInvoiceNo: '0005006', date: '2026-10-23', supplierId: 'NCC03', expenseType: 'Vật tư sản xuất', subtotal: 121176000, vatRate: 0.1, vatAmount: 12117600, total: 133293600, creditDays: 15, dueDate: '2026-11-07', paid: 133293600, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-007', supplierInvoiceNo: '0005007', date: '2026-10-06', supplierId: 'NCC04', expenseType: 'Vật tư sản xuất', subtotal: 40414000, vatRate: 0.1, vatAmount: 4041400, total: 44455400, creditDays: 30, dueDate: '2026-11-05', paid: 44455400, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-008', supplierInvoiceNo: '0005008', date: '2026-10-23', supplierId: 'NCC04', expenseType: 'Vật tư sản xuất', subtotal: 41332500, vatRate: 0.1, vatAmount: 4133250, total: 45465750, creditDays: 30, dueDate: '2026-11-22', paid: 0, payable: 45465750, overdueDays: 3, agingGroup: 'Quá hạn 1-30' },
    { code: 'PM-2610-009', supplierInvoiceNo: '0005009', date: '2026-10-09', supplierId: 'NCC05', expenseType: 'Nhiên liệu', subtotal: 25350000, vatRate: 0.1, vatAmount: 2535000, total: 27885000, creditDays: 7, dueDate: '2026-10-16', paid: 27885000, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-010', supplierInvoiceNo: '0005010', date: '2026-10-25', supplierId: 'NCC05', expenseType: 'Nhiên liệu', subtotal: 26130000, vatRate: 0.1, vatAmount: 2613000, total: 28743000, creditDays: 7, dueDate: '2026-11-01', paid: 28743000, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-011', supplierInvoiceNo: '0005011', date: '2026-10-06', supplierId: 'NCC06', expenseType: 'Sửa chữa - phụ tùng', subtotal: 18800000, vatRate: 0.1, vatAmount: 1880000, total: 20680000, creditDays: 30, dueDate: '2026-11-05', paid: 20680000, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-SC1', supplierInvoiceNo: '0005012', date: '2026-10-23', supplierId: 'NCC06', expenseType: 'Sửa chữa - phụ tùng', subtotal: 5500000, vatRate: 0.1, vatAmount: 550000, total: 6050000, creditDays: 30, dueDate: '2026-11-22', paid: 6050000, payable: 0, overdueDays: 0, agingGroup: 'Đã trả' },
    { code: 'PM-2610-SC2', supplierInvoiceNo: '0005013', date: '2026-10-29', supplierId: 'NCC07', expenseType: 'Dịch vụ kiểm định', subtotal: 3000000, vatRate: 0.1, vatAmount: 300000, total: 3300000, creditDays: 0, dueDate: '2026-10-29', paid: 0, payable: 3300000, overdueDays: 27, agingGroup: 'Quá hạn 1-30' },
    { code: 'PM-2611-001', supplierInvoiceNo: '0005014', date: '2026-11-20', supplierId: 'NCC05', expenseType: 'Nhiên liệu', subtotal: 60000000, vatRate: 0.1, vatAmount: 6000000, total: 66000000, creditDays: 7, dueDate: '2026-11-27', paid: 0, payable: 66000000, overdueDays: 0, agingGroup: 'Chưa đến hạn' }
  ],

  // TC04: Phiếu Thu (5 Phiếu)
  receipts: [
    { code: 'PT-2611-001', date: '2026-11-05', customerId: 'KH003', invoiceNo: '0000101', acctCode: 'TK01', method: 'Chuyển khoản', amount: 165792000, content: 'Thanh toán đủ HĐ', creator: 'NV005' },
    { code: 'PT-2611-002', date: '2026-11-12', customerId: 'KH003', invoiceNo: '0000102', acctCode: 'TK01', method: 'Chuyển khoản', amount: 116054400, content: 'Thanh toán đợt 1 (60%)', creator: 'NV005' },
    { code: 'PT-2611-003', date: '2026-11-10', customerId: 'KH001', invoiceNo: '0000105', acctCode: 'TK01', method: 'Chuyển khoản', amount: 72864000, content: 'Thanh toán 50%', creator: 'NV005' },
    { code: 'PT-2611-004', date: '2026-11-10', customerId: 'KH005', invoiceNo: '0000110', acctCode: 'TK01', method: 'Chuyển khoản', amount: 123200000, content: 'Thanh toán đủ HĐ', creator: 'NV005' },
    { code: 'PT-2611-005', date: '2026-11-12', customerId: 'KH002', invoiceNo: '', acctCode: 'TK01', method: 'Chuyển khoản', amount: 50000000, content: 'Khách trả trước, chưa phân bổ HĐ', creator: 'NV005' }
  ],

  // TC05: Phiếu Chi (12 Phiếu)
  payments: [
    { code: 'PC-2610-001', date: '2026-11-03', targetType: 'Nhà cung cấp', targetId: 'NCC01', invoiceRef: 'PM-2610-001', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 113476000, content: 'Thanh toán HĐ PM-2610-001', status: 'Đã chi' },
    { code: 'PC-2610-002', date: '2026-10-28', targetType: 'Nhà cung cấp', targetId: 'NCC02', invoiceRef: 'PM-2610-003', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 67046100, content: 'Thanh toán HĐ PM-2610-003', status: 'Đã chi' },
    { code: 'PC-2610-003', date: '2026-11-20', targetType: 'Nhà cung cấp', targetId: 'NCC02', invoiceRef: 'PM-2610-004', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 69077800, content: 'Thanh toán HĐ PM-2610-004', status: 'Đã chi' },
    { code: 'PC-2610-004', date: '2026-10-28', targetType: 'Nhà cung cấp', targetId: 'NCC03', invoiceRef: 'PM-2610-005', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 130516650, content: 'Thanh toán HĐ PM-2610-005', status: 'Đã chi' },
    { code: 'PC-2610-005', date: '2026-11-20', targetType: 'Nhà cung cấp', targetId: 'NCC03', invoiceRef: 'PM-2610-006', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 133293600, content: 'Thanh toán HĐ PM-2610-006', status: 'Đã chi' },
    { code: 'PC-2610-006', date: '2026-10-28', targetType: 'Nhà cung cấp', targetId: 'NCC04', invoiceRef: 'PM-2610-007', group: 'Vật tư sản xuất', acctCode: 'TK01', method: 'Chuyển khoản', amount: 44455400, content: 'Thanh toán HĐ PM-2610-007', status: 'Đã chi' },
    { code: 'PC-2610-007', date: '2026-10-28', targetType: 'Nhà cung cấp', targetId: 'NCC05', invoiceRef: 'PM-2610-009', group: 'Nhiên liệu', acctCode: 'TK01', method: 'Chuyển khoản', amount: 27885000, content: 'Thanh toán HĐ PM-2610-009', status: 'Đã chi' },
    { code: 'PC-2610-008', date: '2026-11-20', targetType: 'Nhà cung cấp', targetId: 'NCC05', invoiceRef: 'PM-2610-010', group: 'Nhiên liệu', acctCode: 'TK01', method: 'Chuyển khoản', amount: 28743000, content: 'Thanh toán HĐ PM-2610-010', status: 'Đã chi' },
    { code: 'PC-2610-009', date: '2026-11-20', targetType: 'Nhà cung cấp', targetId: 'NCC06', invoiceRef: 'PM-2610-011', group: 'Sửa chữa - phụ tùng', acctCode: 'TK01', method: 'Chuyển khoản', amount: 20680000, content: 'Thanh toán HĐ PM-2610-011', status: 'Đã chi' },
    { code: 'PC-2610-010', date: '2026-11-20', targetType: 'Nhà cung cấp', targetId: 'NCC06', invoiceRef: 'PM-2610-SC1', group: 'Sửa chữa - phụ tùng', acctCode: 'TK01', method: 'Chuyển khoản', amount: 6050000, content: 'Thanh toán HĐ PM-2610-SC1', status: 'Đã chi' },
    { code: 'PC-2611-011', date: '2026-11-05', targetType: 'Nhân viên', targetId: '', invoiceRef: '', group: 'Lương - BHXH', acctCode: 'TK01', method: 'Chuyển khoản', amount: 200000000, content: 'Lương tháng 10/2026', status: 'Đã chi' },
    { code: 'PC-2611-012', date: '2026-11-20', targetType: 'Cơ quan nhà nước', targetId: '', invoiceRef: '', group: 'Thuế', acctCode: 'TK01', method: 'Chuyển khoản', amount: 90000000, content: 'Nộp thuế GTGT tháng 10', status: 'Đã chi' }
  ],

  // TC06: Kế Hoạch Dòng Tiền Dự Kiến
  cashflowPlans: [
    { code: 'KHDT-001', date: '2026-11-30', type: 'Chi', group: 'Lương & BHXH', desc: 'Lương tháng 11', planAmount: 210000000 },
    { code: 'KHDT-002', date: '2026-12-31', type: 'Chi', group: 'Lương & BHXH', desc: 'Lương tháng 12', planAmount: 210000000 },
    { code: 'KHDT-003', date: '2027-01-31', type: 'Chi', group: 'Lương & BHXH', desc: 'Lương tháng 01 (có thưởng Tết)', planAmount: 320000000 },
    { code: 'KHDT-004', date: '2026-12-20', type: 'Chi', group: 'Thuế', desc: 'Thuế GTGT tháng 11', planAmount: 100000000 },
    { code: 'KHDT-005', date: '2027-01-20', type: 'Chi', group: 'Thuế', desc: 'Thuế GTGT tháng 12', planAmount: 100000000 },
    { code: 'KHDT-006', date: '2026-12-25', type: 'Chi', group: 'Trả nợ vay', desc: 'Lãi vay tháng 12', planAmount: 25000000 },
    { code: 'KHDT-007', date: '2027-01-25', type: 'Chi', group: 'Trả nợ vay', desc: 'Lãi vay tháng 01', planAmount: 25000000 },
    { code: 'KHDT-008', date: '2027-01-15', type: 'Chi', group: 'Đầu tư thiết bị', desc: 'Đặt cọc mua xe trộn mới', planAmount: 600000000 },
    { code: 'KHDT-009', date: '2026-12-05', type: 'Chi', group: 'Chi phí cố định', desc: 'Thuê văn phòng, điện nước', planAmount: 40000000 },
    { code: 'KHDT-010', date: '2027-01-05', type: 'Chi', group: 'Chi phí cố định', desc: 'Thuê văn phòng, điện nước', planAmount: 40000000 },
    { code: 'KHDT-011', date: '2027-01-10', type: 'Thu', group: 'Giải ngân vay', desc: 'Giải ngân vốn lưu động (dự kiến)', planAmount: 500000000 },
    { code: 'KHDT-012', date: '2026-12-10', type: 'Thu', group: 'Thu khác', desc: 'Thu từ doanh thu tháng 11 chưa xuất hóa đơn (dự kiến)', planAmount: 400000000 }
  ],

  // BC00: Tổng Quan CEO
  ceoOverview: {
    period: '2026-10-01 đến 2026-10-31',
    reportDate: '2026-11-25',
    volumeDeliveredM3: 1040,
    revenue: 1498080000,
    directCost: 1395307551,
    grossProfit: 102772449,
    grossMargin: 0.0686027775552708,
    grossProfitPerM3: 98819.66,
    totalAR: 1169977600,
    overdueAR: 160864000,
    overdueARRatio: 0.13749323,
    customersOverLimit: 0,
    totalAP: 461219550,
    overdueAP: 395219550,
    cashBalance: 2650000000,
    lowest3MBalance: 2322191650,
    monthsUnderMinimum: 0,
    inventoryValue: 426801468.72,
    lowStockLines: 3,
    varianceLines: 1,
    varianceCost: 19977273.13,
    overFuelEvents: 2,
    docExpiredCount: 2,
    docExpiringCount: 2,
    maintOverdueCount: 3,
    maintUpcomingCount: 2,
    repairingCount: 1,
    totalEquipmentCost: 212247742,
    totalPayrollPaid: 179073001,
    licenseExpired: 1,
    licenseExpiring: 1
  },

  // BC01: Lợi Nhuận Gộp Quản Trị Theo Trạm
  profitByStation: [
    { code: 'T01', name: 'Trạm bê tông 01', volumeM3: 416, revenue: 631520000, materialCost: 387685123, fuelCost: 23164580, laborCost: 94944231, maintCost: 10520000, docCost: 0, deprecCost: 66305555, totalCost: 582619489, grossProfit: 48900511, margin: 0.077433, revPerM3: 1518076.92, costPerM3: 1400527.62, profitPerM3: 117549.31 },
    { code: 'T02', name: 'Trạm bê tông 02', volumeM3: 352, revenue: 481920000, materialCost: 318073095, fuelCost: 13439520, laborCost: 51848616, maintCost: 9800000, docCost: 0, deprecCost: 39277778, totalCost: 432439009, grossProfit: 49480991, margin: 0.102675, revPerM3: 1369090.91, costPerM3: 1228519.91, profitPerM3: 140571.00 },
    { code: 'T03', name: 'Trạm bê tông 03', volumeM3: 272, revenue: 384640000, materialCost: 246068590, fuelCost: 10395864, laborCost: 49850154, maintCost: 3000000, docCost: 1150000, deprecCost: 35194445, totalCost: 345659053, grossProfit: 38980947, margin: 0.101344, revPerM3: 1414117.65, costPerM3: 1270805.34, profitPerM3: 143312.31 },
    { code: 'VP', name: 'Văn phòng công ty', volumeM3: 0, revenue: 0, materialCost: 0, fuelCost: 0, laborCost: 34590000, maintCost: 0, docCost: 0, deprecCost: 0, totalCost: 34590000, grossProfit: -34590000, margin: 0, revPerM3: 0, costPerM3: 0, profitPerM3: 0 },
    { code: 'TỔNG', name: 'Toàn công ty', volumeM3: 1040, revenue: 1498080000, materialCost: 951826808, fuelCost: 46999964, laborCost: 231233001, maintCost: 23320000, docCost: 1150000, deprecCost: 140777778, totalCost: 1395307551, grossProfit: 102772449, margin: 0.068603, revPerM3: 1440461.54, costPerM3: 1341641.88, profitPerM3: 98819.66 }
  ],

  // BC02: Công Nợ Phải Thu Theo Khách Hàng & Tuổi Nợ
  arAging: [
    { code: 'KH001', name: 'Công ty CP Xây dựng An Phát (mẫu)', rating: 'A', limit: 2000000000, totalDebt: 457248000, notDue: 457248000, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advance: 0, netDebt: 457248000, comparison: 'Trong hạn mức' },
    { code: 'KH002', name: 'Công ty TNHH Xây lắp Bình Minh (mẫu)', rating: 'B', limit: 1000000000, totalDebt: 114400000, notDue: 0, over1_30: 114400000, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 114400000, advance: 50000000, netDebt: 64400000, comparison: 'Trong hạn mức' },
    { code: 'KH003', name: 'Công ty CP Địa ốc Sao Mai (mẫu)', rating: 'A', limit: 3000000000, totalDebt: 298425600, notDue: 298425600, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advance: 0, netDebt: 298425600, comparison: 'Trong hạn mức' },
    { code: 'KH004', name: 'Anh Trần Văn Cường (mẫu)', rating: 'C', limit: 100000000, totalDebt: 46464000, notDue: 0, over1_30: 0, over31_60: 46464000, over61_90: 0, over90: 0, totalOverdue: 46464000, advance: 0, netDebt: 46464000, comparison: 'Trong hạn mức' },
    { code: 'KH005', name: 'Công ty TNHH TM-XD Đại Phong (mẫu)', rating: 'B', limit: 800000000, totalDebt: 253440000, notDue: 253440000, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advance: 0, netDebt: 253440000, comparison: 'Trong hạn mức' }
  ],

  // BC03: Công Nợ Phải Trả Nhà Cung Cấp
  apAging: [
    { code: 'NCC01', name: 'Công ty Xi măng - Tro bay A (mẫu)', group: 'Xi măng - phụ gia khoáng', limit: 2000000000, totalPayable: 346453800, notDue: 0, over1_30: 346453800, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 346453800, advancePaid: 0, netPayable: 346453800, comparison: 'Trong hạn mức' },
    { code: 'NCC02', name: 'Công ty Cát sỏi B (mẫu)', group: 'Cốt liệu', limit: 500000000, totalPayable: 0, notDue: 0, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advancePaid: 0, netPayable: 0, comparison: 'Trong hạn mức' },
    { code: 'NCC03', name: 'Công ty Đá xây dựng C (mẫu)', group: 'Cốt liệu', limit: 500000000, totalPayable: 0, notDue: 0, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advancePaid: 0, netPayable: 0, comparison: 'Trong hạn mức' },
    { code: 'NCC04', name: 'Công ty Phụ gia hóa học D (mẫu)', group: 'Phụ gia hóa học', limit: 2000000000, totalPayable: 45465750, notDue: 0, over1_30: 45465750, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 45465750, advancePaid: 0, netPayable: 45465750, comparison: 'Trong hạn mức' },
    { code: 'NCC05', name: 'Công ty Xăng dầu E (mẫu)', group: 'Nhiên liệu', limit: 500000000, totalPayable: 66000000, notDue: 66000000, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advancePaid: 0, netPayable: 66000000, comparison: 'Trong hạn mức' },
    { code: 'NCC06', name: 'Gara - Phụ tùng F (mẫu)', group: 'Phụ tùng - sửa chữa', limit: 2000000000, totalPayable: 0, notDue: 0, over1_30: 0, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 0, advancePaid: 0, netPayable: 0, comparison: 'Trong hạn mức' },
    { code: 'NCC07', name: 'Trung tâm kiểm định - hiệu chuẩn G (mẫu)', group: 'Dịch vụ kiểm định - hiệu chuẩn', limit: 500000000, totalPayable: 3300000, notDue: 0, over1_30: 3300000, over31_60: 0, over61_90: 0, over90: 0, totalOverdue: 3300000, advancePaid: 0, netPayable: 3300000, comparison: 'Trong hạn mức' }
  ],

  // BC04: Nhập - Xuất - Tồn (Tóm lược kho chính)
  inventoryBalances: [
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT001', matName: 'Xi măng PCB40 (rời)', unit: 'tấn', openQty: 81.8, inQty: 147.2, outQty: 173.5, closeQty: 55.5, openVal: 89162000, inVal: 164128000, outVal: 191903122, closeVal: 61386878, avgPrice: 1106070, minStock: 25, alert: 'Đạt' },
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT002', matName: 'Cát vàng bê tông', unit: 'tấn', openQty: 161.6, inQty: 290.8, outQty: 323.1, closeQty: 129.3, openVal: 26340800, inVal: 48709000, outVal: 53599890, closeVal: 21449910, avgPrice: 165893, minStock: 50, alert: 'Đạt' },
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT003', matName: 'Đá 1x2', unit: 'tấn', openQty: 223.6, inQty: 402.4, outQty: 447.2, closeQty: 178.8, openVal: 52098800, inVal: 95570000, outVal: 105491194, closeVal: 42177606, avgPrice: 235893, minStock: 60, alert: 'Đạt' },
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT004', matName: 'Phụ gia giảm nước', unit: 'lít', openQty: 850, inQty: 1530, outQty: 1700, closeQty: 680, openVal: 18530000, inVal: 34042500, outVal: 37551786, closeVal: 15020714, avgPrice: 22089, minStock: 300, alert: 'Đạt' },
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT005', matName: 'Tro bay', unit: 'tấn', openQty: 8.5, inQty: 15.4, outQty: 17, closeQty: 6.9, openVal: 5100000, inVal: 9240000, outVal: 10200000, closeVal: 4140000, avgPrice: 600000, minStock: 2, alert: 'Đạt' },
    { whCode: 'KV01', whName: 'Kho vật tư trạm 01', stationId: 'T01', matId: 'VT007', matName: 'Nhớt động cơ 15W40', unit: 'lít', openQty: 60, inQty: 0, outQty: 48, closeQty: 12, openVal: 4800000, inVal: 0, outVal: 3840000, closeVal: 960000, avgPrice: 80000, minStock: 20, alert: 'Dưới tồn tối thiểu' },
    { whCode: 'BD01', whName: 'Bồn dầu trạm 01', stationId: 'T01', matId: 'VT006', matName: 'Dầu diesel DO 0,05S', unit: 'lít', openQty: 700, inQty: 1280, outQty: 1172, closeQty: 808, openVal: 13790000, inVal: 25344000, outVal: 23164166, closeVal: 15969834, avgPrice: 19765, minStock: 400, alert: 'Đạt' },
    
    { whCode: 'KV02', whName: 'Kho vật tư trạm 02', stationId: 'T02', matId: 'VT001', matName: 'Xi măng PCB40 (rời)', unit: 'tấn', openQty: 68.8, inQty: 133.8, outQty: 137.5, closeQty: 65.1, openVal: 74992000, inVal: 149097700, outVal: 152084569, closeVal: 72005131, avgPrice: 1106070, minStock: 25, alert: 'Đạt' },
    { whCode: 'KV02', whName: 'Kho vật tư trạm 02', stationId: 'T02', matId: 'VT002', matName: 'Cát vàng bê tông', unit: 'tấn', openQty: 141.1, inQty: 253.8, outQty: 282.1, closeQty: 112.8, openVal: 22999300, inVal: 42511500, outVal: 46798168, closeVal: 18712632, avgPrice: 165892, minStock: 50, alert: 'Đạt' },
    { whCode: 'KV02', whName: 'Kho vật tư trạm 02', stationId: 'T02', matId: 'VT003', matName: 'Đá 1x2', unit: 'tấn', openQty: 190.6, inQty: 343, outQty: 381.2, closeQty: 152.4, openVal: 44409800, inVal: 81462500, outVal: 89922265, closeVal: 35950035, avgPrice: 235893, minStock: 60, alert: 'Đạt' },
    { whCode: 'KV02', whName: 'Kho vật tư trạm 02', stationId: 'T02', matId: 'VT004', matName: 'Phụ gia giảm nước', unit: 'lít', openQty: 662, inQty: 1192, outQty: 1325, closeQty: 529, openVal: 14431600, inVal: 26522000, outVal: 29268350, closeVal: 11685250, avgPrice: 22089, minStock: 300, alert: 'Đạt' },
    { whCode: 'BD02', whName: 'Bồn dầu trạm 02', stationId: 'T02', matId: 'VT006', matName: 'Dầu diesel DO 0,05S', unit: 'lít', openQty: 410, inQty: 740, outQty: 680, closeQty: 470, openVal: 8077000, inVal: 14652000, outVal: 13439757, closeVal: 9289243, avgPrice: 19764, minStock: 400, alert: 'Đạt' },

    { whCode: 'KV03', whName: 'Kho vật tư trạm 03', stationId: 'T03', matId: 'VT001', matName: 'Xi măng PCB40 (rời)', unit: 'tấn', openQty: 52.3, inQty: 94.2, outQty: 104.6, closeQty: 41.9, openVal: 57007000, inVal: 105033000, outVal: 115695454, closeVal: 46344546, avgPrice: 1106075, minStock: 25, alert: 'Đạt' },
    { whCode: 'KV03', whName: 'Kho vật tư trạm 03', stationId: 'T03', matId: 'VT002', matName: 'Cát vàng bê tông', unit: 'tấn', openQty: 107.9, inQty: 194.2, outQty: 215.8, closeQty: 86.3, openVal: 17587700, inVal: 32528500, outVal: 35799656, closeVal: 14316544, avgPrice: 165893, minStock: 50, alert: 'Đạt' },
    { whCode: 'KV03', whName: 'Kho vật tư trạm 03', stationId: 'T03', matId: 'VT003', matName: 'Đá 1x2', unit: 'tấn', openQty: 146.9, inQty: 264.4, outQty: 293.8, closeQty: 117.5, openVal: 34227700, inVal: 62795000, outVal: 69305298, closeVal: 27717402, avgPrice: 235893, minStock: 60, alert: 'Đạt' },
    { whCode: 'KV03', whName: 'Kho vật tư trạm 03', stationId: 'T03', matId: 'VT004', matName: 'Phụ gia giảm nước', unit: 'lít', openQty: 528, inQty: 952, outQty: 1057, closeQty: 423, openVal: 11510400, inVal: 21182000, outVal: 23348559, closeVal: 9343841, avgPrice: 22089, minStock: 300, alert: 'Đạt' },
    { whCode: 'KV03', whName: 'Kho vật tư trạm 03', stationId: 'T03', matId: 'VT005', matName: 'Tro bay', unit: 'tấn', openQty: 1.6, inQty: 2.8, outQty: 3.2, closeQty: 1.2, openVal: 960000, inVal: 1680000, outVal: 1920000, closeVal: 720000, avgPrice: 600000, minStock: 2, alert: 'Dưới tồn tối thiểu' },
    { whCode: 'BD03', whName: 'Bồn dầu trạm 03', stationId: 'T03', matId: 'VT006', matName: 'Dầu diesel DO 0,05S', unit: 'lít', openQty: 320, inQty: 580, outQty: 526, closeQty: 374, openVal: 6304000, inVal: 11484000, outVal: 10396098, closeVal: 7391902, avgPrice: 19764, minStock: 400, alert: 'Dưới tồn tối thiểu' }
  ],

  // BC05: So Sánh Định Mức vs Thực Tế Xuất (Hao Hụt)
  materialVariance: [
    { stationId: 'T01', matId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', volumeM3: 416, stdQty: 161.6, actualQty: 163.5, diffQty: 1.9, diffPct: 0.0118, diffAmount: 2101533, alert: 'Đạt' },
    { stationId: 'T01', matId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', volumeM3: 416, stdQty: 315.2, actualQty: 323.1, diffQty: 7.9, diffPct: 0.0251, diffAmount: 1310555, alert: 'Đạt' },
    { stationId: 'T01', matId: 'VT003', name: 'Đá 1x2', unit: 'tấn', volumeM3: 416, stdQty: 438.4, actualQty: 447.2, diffQty: 8.8, diffPct: 0.0201, diffAmount: 2075858, alert: 'Đạt' },
    { stationId: 'T01', matId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', volumeM3: 416, stdQty: 1683.2, actualQty: 1700, diffQty: 16.8, diffPct: 0.0100, diffAmount: 371095, alert: 'Đạt' },
    { stationId: 'T01', matId: 'VT005', name: 'Tro bay', unit: 'tấn', volumeM3: 416, stdQty: 16.8, actualQty: 17, diffQty: 0.2, diffPct: 0.0119, diffAmount: 120000, alert: 'Đạt' },
    
    { stationId: 'T02', matId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', volumeM3: 352, stdQty: 131.2, actualQty: 137.5, diffQty: 6.3, diffPct: 0.0480, diffAmount: 6968241, alert: 'Vượt ngưỡng' },
    { stationId: 'T02', matId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', volumeM3: 352, stdQty: 275.2, actualQty: 282.1, diffQty: 6.9, diffPct: 0.0251, diffAmount: 1144655, alert: 'Đạt' },
    { stationId: 'T02', matId: 'VT003', name: 'Đá 1x2', unit: 'tấn', volumeM3: 352, stdQty: 373.76, actualQty: 381.2, diffQty: 7.44, diffPct: 0.0199, diffAmount: 1755044, alert: 'Đạt' },
    { stationId: 'T02', matId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', volumeM3: 352, stdQty: 1312, actualQty: 1325, diffQty: 13, diffPct: 0.0099, diffAmount: 287157, alert: 'Đạt' },
    
    { stationId: 'T03', matId: 'VT001', name: 'Xi măng PCB40 (rời)', unit: 'tấn', volumeM3: 272, stdQty: 103.36, actualQty: 104.6, diffQty: 1.24, diffPct: 0.0120, diffAmount: 1371533, alert: 'Đạt' },
    { stationId: 'T03', matId: 'VT002', name: 'Cát vàng bê tông', unit: 'tấn', volumeM3: 272, stdQty: 210.56, actualQty: 215.8, diffQty: 5.24, diffPct: 0.0249, diffAmount: 869279, alert: 'Đạt' },
    { stationId: 'T03', matId: 'VT003', name: 'Đá 1x2', unit: 'tấn', volumeM3: 272, stdQty: 288, actualQty: 293.8, diffQty: 5.8, diffPct: 0.0201, diffAmount: 1368179, alert: 'Đạt' },
    { stationId: 'T03', matId: 'VT004', name: 'Phụ gia giảm nước', unit: 'lít', volumeM3: 272, stdQty: 1046.4, actualQty: 1057, diffQty: 10.6, diffPct: 0.0101, diffAmount: 234143, alert: 'Đạt' },
    { stationId: 'T03', matId: 'VT005', name: 'Tro bay', unit: 'tấn', volumeM3: 272, stdQty: 3.2, actualQty: 3.2, diffQty: 0, diffPct: 0, diffAmount: 0, alert: 'Đạt' }
  ],

  // BC06: Chi Phí Thiết Bị Trong Kỳ
  equipmentCosts: [],

  // BC07: Kế Hoạch Dòng Tiền 3 Tháng
  cashflow3Months: [
    { month: 'Tháng 1', from: '2026-11-25', to: '2026-12-22', openBal: 2650000000, arIn: 854029440, otherIn: 400000000, totalIn: 1254029440, apOut: 461219550, salaryOut: 210000000, taxOut: 100000000, loanOut: 0, capexOut: 0, fixedOut: 40000000, totalOut: 811219550, netFlow: 442809890, closeBal: 3092809890, lowestBal: 2322191650, alert: 'Đạt' },
    { month: 'Tháng 2', from: '2026-12-23', to: '2027-01-19', openBal: 3092809890, arIn: 198950400, otherIn: 500000000, totalIn: 698950400, apOut: 0, salaryOut: 210000000, taxOut: 0, loanOut: 25000000, capexOut: 600000000, fixedOut: 40000000, totalOut: 875000000, netFlow: -176049600, closeBal: 2916760290, lowestBal: 2916760290, alert: 'Đạt' },
    { month: 'Tháng 3', from: '2027-01-20', to: '2027-02-23', openBal: 2916760290, arIn: 0, otherIn: 0, totalIn: 0, apOut: 0, salaryOut: 320000000, taxOut: 100000000, loanOut: 25000000, capexOut: 0, fixedOut: 0, totalOut: 445000000, netFlow: -445000000, closeBal: 2471760290, lowestBal: 2471760290, alert: 'Đạt' }
  ]
};

// KD06: Phiếu Giao Hàng Chi Tiết
window.ERP_DB.deliveries = [
  { slipNo: 'PG-T01-261003-01', date: '2026-10-03', timeOut: '07:00:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '07:28:00', timeDone: '08:08:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-02', date: '2026-10-03', timeOut: '07:15:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '07:43:00', timeDone: '08:23:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-03', date: '2026-10-03', timeOut: '08:04:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '08:32:00', timeDone: '09:12:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-04', date: '2026-10-03', timeOut: '08:19:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '08:47:00', timeDone: '09:17:00', durationMin: 30, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-05', date: '2026-10-03', timeOut: '09:08:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '09:36:00', timeDone: '10:06:00', durationMin: 30, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-06', date: '2026-10-03', timeOut: '09:23:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '09:51:00', timeDone: '10:31:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-07', date: '2026-10-03', timeOut: '10:12:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '10:40:00', timeDone: '11:10:00', durationMin: 30, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-08', date: '2026-10-03', timeOut: '10:27:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '10:55:00', timeDone: '11:20:00', durationMin: 25, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-09', date: '2026-10-03', timeOut: '11:16:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '11:44:00', timeDone: '12:24:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-10', date: '2026-10-03', timeOut: '11:31:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '11:59:00', timeDone: '12:34:00', durationMin: 35, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-11', date: '2026-10-03', timeOut: '12:20:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB004', driverId: 'NV006', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '12:48:00', timeDone: '13:18:00', durationMin: 30, status: 'Hoàn thành' },
  { slipNo: 'PG-T01-261003-12', date: '2026-10-03', timeOut: '12:35:00', stationId: 'T01', orderNo: 'DH-T01-2610-01', customerId: 'KH003', projectId: 'CT001', grade: 'M350', slump: 14, volM3: 8, truckId: 'TB005', driverId: 'NV007', hasPump: 'Có', pumpId: 'TB008', pumpOperator: 'NV010', pumpM3: 8, distanceKm: 8, priceM3: 1480000, pumpPriceM3: 90000, subtotal: 12560000, timeArrive: '13:03:00', timeDone: '13:28:00', durationMin: 25, status: 'Hoàn thành' },
  
  // Trạm T02 M300
  { slipNo: 'PG-T02-261005-01', date: '2026-10-05', timeOut: '07:00:00', stationId: 'T02', orderNo: 'DH-T02-2610-01', customerId: 'KH001', projectId: 'CT002', grade: 'M300', slump: 14, volM3: 8, truckId: 'TB006', driverId: 'NV008', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 12, priceM3: 1380000, pumpPriceM3: 0, subtotal: 11040000, timeArrive: '07:32:00', timeDone: '07:57:00', durationMin: 25, status: 'Hoàn thành' },
  { slipNo: 'PG-T02-261005-02', date: '2026-10-05', timeOut: '07:15:00', stationId: 'T02', orderNo: 'DH-T02-2610-01', customerId: 'KH001', projectId: 'CT002', grade: 'M300', slump: 14, volM3: 8, truckId: 'TB011', driverId: 'NV013', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 12, priceM3: 1380000, pumpPriceM3: 0, subtotal: 11040000, timeArrive: '07:47:00', timeDone: '08:17:00', durationMin: 30, status: 'Hoàn thành' },
  { slipNo: 'PG-T02-261005-03', date: '2026-10-05', timeOut: '08:16:00', stationId: 'T02', orderNo: 'DH-T02-2610-01', customerId: 'KH001', projectId: 'CT002', grade: 'M300', slump: 12, volM3: 8, truckId: 'TB006', driverId: 'NV008', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 12, priceM3: 1380000, pumpPriceM3: 0, subtotal: 11040000, timeArrive: '08:48:00', timeDone: '09:23:00', durationMin: 35, status: 'Hoàn thành' },
  { slipNo: 'PG-T02-261005-04', date: '2026-10-05', timeOut: '08:31:00', stationId: 'T02', orderNo: 'DH-T02-2610-01', customerId: 'KH001', projectId: 'CT002', grade: 'M300', slump: 12, volM3: 8, truckId: 'TB011', driverId: 'NV013', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 12, priceM3: 1380000, pumpPriceM3: 0, subtotal: 11040000, timeArrive: '09:03:00', timeDone: '09:28:00', durationMin: 25, status: 'Hoàn thành' },

  // Trạm T03 M250 & M300
  { slipNo: 'PG-T03-261006-01', date: '2026-10-06', timeOut: '07:00:00', stationId: 'T03', orderNo: 'DH-T03-2610-01', customerId: 'KH004', projectId: 'CT004', grade: 'M250', slump: 12, volM3: 8, truckId: 'TB007', driverId: 'NV011', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 6, priceM3: 1320000, pumpPriceM3: 0, subtotal: 10560000, timeArrive: '07:26:00', timeDone: '08:06:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T03-261006-02', date: '2026-10-06', timeOut: '07:15:00', stationId: 'T03', orderNo: 'DH-T03-2610-01', customerId: 'KH004', projectId: 'CT004', grade: 'M250', slump: 14, volM3: 8, truckId: 'TB012', driverId: 'NV014', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 6, priceM3: 1320000, pumpPriceM3: 0, subtotal: 10560000, timeArrive: '07:41:00', timeDone: '08:21:00', durationMin: 40, status: 'Hoàn thành' },
  { slipNo: 'PG-T03-261013-01', date: '2026-10-13', timeOut: '07:00:00', stationId: 'T03', orderNo: 'DH-T03-2610-02', customerId: 'KH005', projectId: 'CT005', grade: 'M300', slump: 10, volM3: 8, truckId: 'TB007', driverId: 'NV011', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 18, priceM3: 1400000, pumpPriceM3: 0, subtotal: 11200000, timeArrive: '07:38:00', timeDone: '08:03:00', durationMin: 25, status: 'Hoàn thành' },
  { slipNo: 'PG-T03-261013-02', date: '2026-10-13', timeOut: '07:15:00', stationId: 'T03', orderNo: 'DH-T03-2610-02', customerId: 'KH005', projectId: 'CT005', grade: 'M300', slump: 12, volM3: 8, truckId: 'TB012', driverId: 'NV014', hasPump: 'Không', pumpId: '', pumpOperator: '', pumpM3: 0, distanceKm: 18, priceM3: 1400000, pumpPriceM3: 0, subtotal: 11200000, timeArrive: '07:53:00', timeDone: '08:23:00', durationMin: 30, status: 'Hoàn thành' }
];

// VT04: Phiếu Nhập Kho
window.ERP_DB.receiptSlips = [
  { slipNo: 'PN-T01-2610-001', date: '2026-10-03', whCode: 'KV01', stationId: 'T01', supplierId: 'NCC01', invoiceRef: 'PM-2610-001', materialId: 'VT001', qty: 73.6, unitPrice: 1100000, total: 80960000, weighSlipNo: 'CAN-T01-001', quality: 'Đạt', receiver: 'NV012' },
  { slipNo: 'PN-T01-2610-002', date: '2026-10-03', whCode: 'KV01', stationId: 'T01', supplierId: 'NCC02', invoiceRef: 'PM-2610-003', materialId: 'VT002', qty: 145.4, unitPrice: 165000, total: 23991000, weighSlipNo: 'CAN-T01-002', quality: 'Đạt', receiver: 'NV012' },
  { slipNo: 'PN-T01-2610-003', date: '2026-10-03', whCode: 'KV01', stationId: 'T01', supplierId: 'NCC03', invoiceRef: 'PM-2610-005', materialId: 'VT003', qty: 201.2, unitPrice: 235000, total: 47282000, weighSlipNo: 'CAN-T01-003', quality: 'Đạt', receiver: 'NV012' },
  { slipNo: 'PN-T01-2610-004', date: '2026-10-03', whCode: 'KV01', stationId: 'T01', supplierId: 'NCC04', invoiceRef: 'PM-2610-007', materialId: 'VT004', qty: 765, unitPrice: 22000, total: 16830000, weighSlipNo: 'CAN-T01-004', quality: 'Đạt', receiver: 'NV012' },
  { slipNo: 'PN-T01-2610-005', date: '2026-10-03', whCode: 'KV01', stationId: 'T01', supplierId: 'NCC01', invoiceRef: 'PM-2610-001', materialId: 'VT005', qty: 7.7, unitPrice: 600000, total: 4620000, weighSlipNo: 'CAN-T01-005', quality: 'Đạt', receiver: 'NV012' },
  
  { slipNo: 'PN-T02-2610-001', date: '2026-10-04', whCode: 'KV02', stationId: 'T02', supplierId: 'NCC01', invoiceRef: 'PM-2610-001', materialId: 'VT001', qty: 61.9, unitPrice: 1100000, total: 68090000, weighSlipNo: 'CAN-T02-001', quality: 'Đạt', receiver: 'NV002' },
  { slipNo: 'PN-T02-2610-002', date: '2026-10-04', whCode: 'KV02', stationId: 'T02', supplierId: 'NCC02', invoiceRef: 'PM-2610-003', materialId: 'VT002', qty: 126.9, unitPrice: 165000, total: 20938500, weighSlipNo: 'CAN-T02-002', quality: 'Đạt', receiver: 'NV002' },
  { slipNo: 'PN-T02-2610-003', date: '2026-10-04', whCode: 'KV02', stationId: 'T02', supplierId: 'NCC03', invoiceRef: 'PM-2610-005', materialId: 'VT003', qty: 171.5, unitPrice: 235000, total: 40302500, weighSlipNo: 'CAN-T02-003', quality: 'Đạt', receiver: 'NV002' },
  { slipNo: 'PN-T02-2610-004', date: '2026-10-04', whCode: 'KV02', stationId: 'T02', supplierId: 'NCC04', invoiceRef: 'PM-2610-007', materialId: 'VT004', qty: 596, unitPrice: 22000, total: 13112000, weighSlipNo: 'CAN-T02-004', quality: 'Đạt', receiver: 'NV002' },
  { slipNo: 'PN-T02-2610-005', date: '2026-10-05', whCode: 'KV02', stationId: 'T02', supplierId: 'NCC06', invoiceRef: 'PM-2610-011', materialId: 'VT009', qty: 4, unitPrice: 4700000, total: 18800000, weighSlipNo: 'CAN-T02-005', quality: 'Đạt', receiver: 'NV002' },
  
  { slipNo: 'PN-T03-2610-001', date: '2026-10-05', whCode: 'KV03', stationId: 'T03', supplierId: 'NCC01', invoiceRef: 'PM-2610-001', materialId: 'VT001', qty: 47.1, unitPrice: 1100000, total: 51810000, weighSlipNo: 'CAN-T03-001', quality: 'Đạt', receiver: 'NV003' },
  { slipNo: 'PN-T01-2610-006', date: '2026-10-08', whCode: 'BD01', stationId: 'T01', supplierId: 'NCC05', invoiceRef: 'PM-2610-009', materialId: 'VT006', qty: 640, unitPrice: 19500, total: 12480000, weighSlipNo: 'CAN-T01-006', quality: 'Đạt', receiver: 'NV012' },
  { slipNo: 'PN-T02-2610-006', date: '2026-10-08', whCode: 'BD02', stationId: 'T02', supplierId: 'NCC05', invoiceRef: 'PM-2610-009', materialId: 'VT006', qty: 370, unitPrice: 19500, total: 7215000, weighSlipNo: 'CAN-T02-006', quality: 'Đạt', receiver: 'NV002' },
  { slipNo: 'PN-T03-2610-006', date: '2026-10-08', whCode: 'BD03', stationId: 'T03', supplierId: 'NCC05', invoiceRef: 'PM-2610-009', materialId: 'VT006', qty: 290, unitPrice: 19500, total: 5655000, weighSlipNo: 'CAN-T03-006', quality: 'Đạt', receiver: 'NV003' }
];

// VT05: Phiếu Xuất Kho
window.ERP_DB.issueSlips = [
  { slipNo: 'PX-KV01-2610-001', date: '2026-10-31', whCode: 'KV01', stationId: 'T01', materialId: 'VT001', qty: 163.5, unitPrice: 1106070, total: 180842445, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV01-2610-002', date: '2026-10-31', whCode: 'KV01', stationId: 'T01', materialId: 'VT002', qty: 323.1, unitPrice: 165893, total: 53600028, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV01-2610-003', date: '2026-10-31', whCode: 'KV01', stationId: 'T01', materialId: 'VT003', qty: 447.2, unitPrice: 235893, total: 105491350, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV01-2610-004', date: '2026-10-31', whCode: 'KV01', stationId: 'T01', materialId: 'VT004', qty: 1700, unitPrice: 22089, total: 37551300, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV01-2610-005', date: '2026-10-31', whCode: 'KV01', stationId: 'T01', materialId: 'VT005', qty: 17, unitPrice: 600000, total: 10200000, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  
  { slipNo: 'PX-KV02-2610-001', date: '2026-10-31', whCode: 'KV02', stationId: 'T02', materialId: 'VT001', qty: 137.5, unitPrice: 1106070, total: 152084625, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV02-2610-002', date: '2026-10-31', whCode: 'KV02', stationId: 'T02', materialId: 'VT002', qty: 282.1, unitPrice: 165892, total: 46798133, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV02-2610-003', date: '2026-10-31', whCode: 'KV02', stationId: 'T02', materialId: 'VT003', qty: 381.2, unitPrice: 235893, total: 89922412, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV02-2610-004', date: '2026-10-31', whCode: 'KV02', stationId: 'T02', materialId: 'VT004', qty: 1325, unitPrice: 22089, total: 29267925, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  
  { slipNo: 'PX-KV03-2610-001', date: '2026-10-31', whCode: 'KV03', stationId: 'T03', materialId: 'VT001', qty: 104.6, unitPrice: 1106075, total: 115695445, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV03-2610-002', date: '2026-10-31', whCode: 'KV03', stationId: 'T03', materialId: 'VT002', qty: 215.8, unitPrice: 165893, total: 35799709, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV03-2610-003', date: '2026-10-31', whCode: 'KV03', stationId: 'T03', materialId: 'VT003', qty: 293.8, unitPrice: 235893, total: 69305363, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV03-2610-004', date: '2026-10-31', whCode: 'KV03', stationId: 'T03', materialId: 'VT004', qty: 1057, unitPrice: 22089, total: 23348073, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },
  { slipNo: 'PX-KV03-2610-005', date: '2026-10-31', whCode: 'KV03', stationId: 'T03', materialId: 'VT005', qty: 3.2, unitPrice: 600000, total: 1920000, purpose: 'Sản xuất bê tông', equipmentId: '', repairRef: '' },

  // Xuất Sửa Chữa (Gắn TB & Phiếu Sửa Chữa)
  { slipNo: 'PX-KV02-2610-SC01', date: '2026-10-09', whCode: 'KV02', stationId: 'T02', materialId: 'VT009', qty: 2, unitPrice: 4700000, total: 9400000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB006', repairRef: 'SC-2610-001' },
  { slipNo: 'PX-KV01-2610-SC02', date: '2026-10-15', whCode: 'KV01', stationId: 'T01', materialId: 'VT007', qty: 28, unitPrice: 80000, total: 2240000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB004', repairRef: 'SC-2610-002' },
  { slipNo: 'PX-KV01-2610-SC03', date: '2026-10-15', whCode: 'KV01', stationId: 'T01', materialId: 'VT008', qty: 2, unitPrice: 340000, total: 680000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB004', repairRef: 'SC-2610-002' },
  { slipNo: 'PX-KV01-2610-SC04', date: '2026-10-22', whCode: 'KV01', stationId: 'T01', materialId: 'VT010', qty: 20, unitPrice: 90000, total: 1800000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB008', repairRef: 'SC-2610-003' },
  { slipNo: 'PX-KV01-2610-SC05', date: '2026-10-27', whCode: 'KV01', stationId: 'T01', materialId: 'VT007', qty: 20, unitPrice: 80000, total: 1600000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB009', repairRef: 'SC-2610-004' },
  { slipNo: 'PX-KV01-2610-SC06', date: '2026-10-27', whCode: 'KV01', stationId: 'T01', materialId: 'VT008', qty: 1, unitPrice: 340000, total: 340000, purpose: 'Sửa chữa - bảo dưỡng', equipmentId: 'TB009', repairRef: 'SC-2610-004' }
];

// VT07: Cấp Phát Nhiên Liệu Theo Thiết Bị
window.ERP_DB.fuelIssues = [];

// TB06: Nhật Trình Vận Hành Mẫu
window.ERP_DB.dailyLogs = [];
