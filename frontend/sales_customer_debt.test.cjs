const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(){
 const root={innerHTML:'',querySelectorAll(){return[]}},storage=new Map();
 const c={window:{ERP_DB:{salesInvoices:[],receipts:[]}},document:{readyState:'loading',addEventListener(){},getElementById(id){return id==='sales-workspace'?root:null}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},console,Intl,Date,FormData:class{constructor(form){this.values=form.values}entries(){return Object.entries(this.values)}},alert(msg){throw Error(msg)}};
 const source=fs.readFileSync(require('node:path').join(__dirname,'sales_module.js'),'utf8').replace('function init(){load()}','window.testAPI={debt,overdueInvoices,submit,action,today,customerCSVRows,csvText,quoteSummary,quoteApplySource,quoteReadRows};function init(){load()}');
 runWithERP(fs.readFileSync(require('node:path').join(__dirname,'sales_pricing.js'),'utf8'),c);runWithERP(fs.readFileSync(require('node:path').join(__dirname,'sales_price_template.js'),'utf8'),c);runWithERP(source,c);c.window.SalesModule.init();return {c,root,api:c.window.testAPI};
}
test('quá hạn cộng tiền còn nợ, loại hóa đơn đã thu và chưa đến hạn; phân biệt khách',()=>{
 const {c,api}=setup(),customer={code:'K1',creditDays:10};
 const date=days=>{const d=new Date(api.today()+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)};
 c.window.ERP_DB.salesInvoices=[{invoiceNo:'I1',customerId:'K1',total:100,dueDate:date(-5)},{invoiceNo:'I2',customerId:'K1',total:50,date:date(-20)},{invoiceNo:'I3',customerId:'K1',total:100,dueDate:date(1)},{invoiceNo:'I4',customerId:'K1',total:20,paid:20,dueDate:date(-30)},{invoiceNo:'I5',customerId:'K2',total:999,dueDate:date(-50)}];
 c.window.ERP_DB.receipts=[{invoiceNo:'I1',amount:40}];
 assert.equal(api.debt(customer).overdueAmount,110);assert.equal(api.debt(customer).over,10);assert.equal(api.overdueInvoices(customer).length,2);assert.equal(api.debt({code:'NEW'}).overdueAmount,0);
});
test('tạo bảng nhiều mác, quy đổi VAT, duyệt và tạo bảng thay thế giữ lịch sử',()=>{
 const {c,root,api}=setup();c.window.ERP_DB.stations=[{id:'T01',name:'Trạm một',type:'Trạm bê tông'}];
 const submit=v=>api.submit({preventDefault(){},currentTarget:{dataset:{form:'price'},values:v}});
 const values={code:'BG1',stationId:'T01',ward:'A',province:'B',fromDate:'2026-01-01',vatIncluded:'yes',vatPercent:'8',rowCount:'2',grade0:'M200',price0:'1080000',grade1:'M250',price1:'1188000'};
 submit(values);assert.equal(c.window.ERP_DB.priceList.length,2);assert.equal(c.window.ERP_DB.priceList[0].priceM3,1000000);
 const first=c.window.ERP_DB.priceList[0].sheetCode;assert.match(first,/^BG-T01-20260101-001$/);
 api.action('approve',first);assert.ok(c.window.ERP_DB.priceList.every(x=>x.status==='Đã duyệt'));
 submit({...values,code:'BG2',fromDate:'2026-06-01'});const second=c.window.ERP_DB.priceList[0].sheetCode;api.action('approve',second);assert.equal(c.window.ERP_DB.priceList.length,4);
 let old=c.window.ERP_DB.priceList.find(x=>x.sheetCode===first);assert.equal(c.window.SalesPricing.endDate(old,c.window.ERP_DB.priceList),'2026-05-31');
 c.window.SalesModule.open('prices');api.action('price-station','T01');assert.match(root.innerHTML,new RegExp(second));api.action('price-view',second);assert.match(root.innerHTML,/M250/);assert.match(root.innerHTML,new RegExp(first));assert.match(root.innerHTML,/Lịch sử bảng giá/);assert.match(root.innerHTML,/Xuất báo giá/);
});
test('mẫu Excel có trong form, lưu bản thông tin riêng và giữ nhãn R28',()=>{
 const {c,root,api}=setup();c.window.ERP_DB.stations=[{id:'T01',name:'Trạm một',type:'Trạm bê tông'}];
 api.action('price');assert.match(root.innerHTML,/NGUYÊN THỊNH/);assert.match(root.innerHTML,/M100R28/);assert.match(root.innerHTML,/1050000/);assert.match(root.innerHTML,/10±2/);assert.match(root.innerHTML,/Thanh toán trước khi cấp hàng/);
 const v={code:'TEMPLATE',stationId:'T01',ward:'A',province:'B',fromDate:'2026-01-01',vatIncluded:'yes',vatPercent:'8',rowCount:'1',grade0:'M200R28',price0:'1150000',companyName:'Công ty tại lúc lưu',companyAddress:'Địa chỉ riêng',introduction:'Lời giới thiệu riêng',signerName:'Người ký'};
 api.submit({preventDefault(){},currentTarget:{dataset:{form:'price'},values:v}});
 assert.equal(c.window.ERP_DB.priceList[0].grade,'M200');assert.equal(c.window.ERP_DB.priceList[0].gradeLabel,'M200R28');
 c.window.SalesPriceTemplate.companyName='Mẫu thay đổi';api.action('price-view',c.window.ERP_DB.priceList[0].sheetCode);assert.match(root.innerHTML,/Công ty tại lúc lưu/);assert.match(root.innerHTML,/Lời giới thiệu riêng/);assert.match(root.innerHTML,/Người ký/);assert.doesNotMatch(root.innerHTML,/Mẫu thay đổi/);
});
test('phụ phí ba trường, mã tự động, danh sách trạm và xuất nội dung báo giá',()=>{
 const {c,root,api}=setup();c.window.ERP_DB.stations=[{id:'T01',name:'Trạm một',address:'Địa chỉ trạm',type:'Trạm bê tông',status:'Đang vận hành'}];
 c.window.SalesModule.open('prices');assert.match(root.innerHTML,/Địa chỉ trạm/);assert.match(root.innerHTML,/Số lượng bảng giá/);assert.match(root.innerHTML,/Đang vận hành/);
 api.action('price');assert.doesNotMatch(root.innerHTML,/name="code"/);assert.match(root.innerHTML,/name="surchargeText0"/);assert.match(root.innerHTML,/name="surchargeAmount0"/);assert.match(root.innerHTML,/name="surchargeUnit0"/);
 let values={stationId:'T01',ward:'A',province:'B',fromDate:'2026-01-01',vatIncluded:'no',vatPercent:'8',rowCount:'1',grade0:'M200',price0:'1000000',surchargeCount:'1',surchargeText0:'Tăng độ sụt cộng thêm',surchargeAmount0:'20000',surchargeUnit0:'đồng/m³'};
 const submit=v=>api.submit({preventDefault(){},currentTarget:{dataset:{form:'price'},values:v}});submit(values);
 let first=c.window.ERP_DB.priceList[0];assert.equal(first.sheetCode,'BG-T01-20260101-001');assert.equal(first.surchargeLines[0].amount,20000);assert.match(first.surcharges,/20.000 đồng\/m³/);assert.match(root.innerHTML,/Xuất báo giá/);
 submit({...values,ward:'C'});assert.equal(c.window.ERP_DB.priceList[0].sheetCode,'BG-T01-20260101-002');
 api.action('approve',first.sheetCode);api.action('price-stations');api.action('price-station','T01');assert.match(root.innerHTML,new RegExp(first.sheetCode));assert.doesNotMatch(root.innerHTML,/BG-T01-20260101-002/);
 let printed='',calls=0;const originalGet=c.document.getElementById;c.document.getElementById=id=>id==='price-document'?{innerHTML:root.innerHTML.match(/<article id="price-document">([\s\S]*?)<\/article>/)[1]}:originalGet(id);
 c.window.open=()=>({document:{write(html){printed=html},close(){}},focus(){},print(){calls++}});
 api.action('price-export',first.sheetCode);assert.equal(calls,1);assert.match(printed,/20.000 đồng\/m³/);assert.match(printed,/M200/);assert.doesNotMatch(printed,/Lịch sử bảng giá|data-act=/);
});
test('tổng quan báo giá đếm khách duy nhất, theo dõi duyệt và tỷ lệ thành công',()=>{
 const {c,root,api}=setup();
 const stats=api.quoteSummary([{customerId:'A',status:'Chờ duyệt'},{customerId:'A',status:'Khách chấp nhận',approvedAt:'2026-01-01'},{customerId:'B',status:'Từ chối',approvedBy:'GD'},{customerId:'C',status:'Nháp'},{customerId:'D',status:'Đã gửi khách'}]);
 assert.equal(stats.customers,3);assert.equal(stats.approved,2);assert.equal(stats.pending,1);assert.equal(stats.rate,50);assert.equal(api.quoteSummary([]).rate,0);
 c.window.ERP_DB.stations=[{id:'T01',name:'Trạm một',type:'Trạm bê tông'},{id:'T02',name:'Trạm hai',type:'Trạm bê tông'}];
 const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'K1',name:'Khách mới'});
 submit('quote',{code:'Q1',stationId:'T01',customerId:'K1',date:api.today(),lines:'M200 | 10 | 1000000 | Đổ trực tiếp | 0 |'});
 assert.equal(c.window.ERP_DB.quotes[0].status,'Chờ duyệt');
 c.window.adminHasPermission=(module,action)=>action!=='approve';
 assert.throws(()=>api.action('quote-approve','Q1'),/Chưa được cấp quyền/);assert.equal(c.window.ERP_DB.quotes[0].status,'Chờ duyệt');
 c.window.adminHasPermission=()=>true;api.action('quote-approve','Q1');assert.equal(c.window.ERP_DB.quotes[0].status,'Đã duyệt');
 api.action('qstatus','Q1','Đã gửi khách');api.action('qstatus','Q1','Khách chấp nhận');
 assert.equal(api.quoteSummary(c.window.ERP_DB.quotes).rate,100);
 c.window.SalesModule.open('quotes');assert.match(root.innerHTML,/Tổng quan báo giá theo trạm/);assert.match(root.innerHTML,/Trạm hai/);assert.match(root.innerHTML,/100%/);
 api.action('quote-station','T02');assert.doesNotMatch(root.innerHTML,/>Q1 v1</);
 api.action('quote-all');api.action('quote-station','T01');assert.match(root.innerHTML,/Khách mới/);assert.doesNotMatch(root.innerHTML,/>Q1 v1</);api.action('quote-customer','K1');assert.match(root.innerHTML,/>Q1 v1</);
});
test('tự lấy niêm yết theo trạm/ngày; nhiều khu vực cần chọn; giá sửa lưu riêng cho báo giá',()=>{
 const {c,root,api}=setup();c.window.ERP_DB.stations=[{id:'T01',name:'Trạm một',type:'Trạm bê tông'}];
 const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'K1',name:'Khách một'});
 let base={stationId:'T01',ward:'A',province:'B',fromDate:'2026-01-01',vatIncluded:'yes',vatPercent:'8',rowCount:'1',grade0:'M200R28',price0:'1080000'};
 submit('price',base);let source=c.window.ERP_DB.priceList[0].sheetCode;api.action('approve',source);
 let p=api.quoteApplySource({stationId:'T01',date:'2026-11-30'});assert.equal(p.priceSource,source);assert.equal(p.rows[0].displayPriceM3,1080000);
 assert.equal(api.quoteApplySource({stationId:'T01',date:'2025-01-01'}).rows.length,0);
 submit('price',{...base,ward:'C'});api.action('approve',c.window.ERP_DB.priceList[0].sheetCode);
 assert.equal(api.quoteApplySource({stationId:'T01',date:'2026-11-30'}).rows.length,0);
 assert.equal(api.quoteApplySource({stationId:'T01',date:'2026-11-30',priceSource:source}).rows.length,1);
 submit('quote',{code:'STRUCTURED',stationId:'T01',customerId:'K1',date:'2026-11-30',validUntil:'2026-12-30',priceSource:source,quoteRowCount:'1',qgrade0:'M200R28',qslump0:'10±2',qqty0:'10',qprice0:'1188000',qpump0:'0',qnote0:'Giá thỏa thuận',vatIncluded:'yes',vatPercent:'8',companyName:'Nguyên Thịnh'});
 let q=c.window.ERP_DB.quotes[0];assert.equal(q.lines[0].priceM3,1100000);assert.equal(q.total,11000000);assert.equal(c.window.ERP_DB.priceList.find(x=>x.sheetCode===source).displayPriceM3,1080000);
 api.action('quote');assert.match(root.innerHTML,/Thêm mác \/ dòng/);assert.match(root.innerHTML,/Bảng giá niêm yết còn hiệu lực/);
 let printed='';c.window.open=()=>({document:{write(s){printed=s},close(){}},focus(){},print(){}});api.action('print','STRUCTURED');assert.match(printed,/Logo Nguyên Thịnh/);assert.match(printed,/Giá thỏa thuận/);
});
test('đầu mối sửa/xóa, lý do trạng thái, ngày công nợ và CSV',()=>{
 const {c,root,api}=setup();c.confirm=()=>true;
 const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'K1',name:'Khách, "An"',creditDays:'0'});
 submit('customer-status',{customerId:'K1',status:'Tạm ngừng',reason:'Chờ xác nhận'});
 c.window.SalesModule.open('customers');assert.match(root.innerHTML,/Chờ xác nhận/);
 api.action('credit-days','K1');assert.match(root.innerHTML,/Chỉnh sửa ngày công nợ/);
 submit('credit-days',{customerId:'K1',creditDays:'45'});assert.equal(c.window.ERP_DB.customers[0].creditDays,45);
 submit('contact',{customerId:'K1',name:'Đầu mối',role:'Vai trò cũ'});
 let state=JSON.parse(c.localStorage.getItem('beton_sales_module_v2')),id=state.contacts[0].id;
 api.action('contact-edit',id);assert.match(root.innerHTML,/Chỉnh sửa đầu mối/);
 submit('contact-edit',{id,customerId:'K1',name:'Tên mới',role:'Vai trò mới',phone:'0901234567',email:'b@example.com'});
 assert.match(root.innerHTML,/Tên mới/);assert.match(root.innerHTML,/Vai trò mới/);
 let rows=api.customerCSVRows();assert.equal(rows[0]['Ngày công nợ'],45);assert.equal(rows[0]['Lý do chuyển trạng thái'],'Chờ xác nhận');
 assert.match(api.csvText(rows,['Tên khách hàng']),/"Khách, ""An"""/);
 assert.match(api.csvText([{name:'=1+1'}],['name']),/'=1\+1/);
 api.action('contact-delete',id);assert.match(root.innerHTML,/Chưa có đầu mối liên hệ/);
 state=JSON.parse(c.localStorage.getItem('beton_sales_module_v2'));assert.equal(state.contacts.length,0);assert.ok(state.audit.some(x=>x.entity==='dauMoi'&&x.action==='xoa'));
});
test('khách mới mặc định giao dịch, chuyển trạng thái lưu bền và ghi nhật ký; chi tiết mở được',()=>{
 const {c,root,api}=setup();
 const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'K1',name:'Khách một',creditDays:'30',status:'Ngừng giao dịch'});
 assert.equal(c.window.ERP_DB.customers[0].status,'Đang giao dịch');
 submit('customer-status',{customerId:'K1',status:'Tạm ngừng',reason:'Theo yêu cầu'});
 c.window.SalesModule.open('dashboard');assert.match(root.innerHTML,/Tạm ngừng/);assert.match(root.innerHTML,/30 ngày/);
 api.action('overdue-invoices','K1');assert.match(root.innerHTML,/Không có hóa đơn còn nợ quá hạn/);
 c.window.SalesModule.refresh();assert.equal(c.window.ERP_DB.customers[0].status,'Tạm ngừng');
 assert.match(root.innerHTML,/Nợ quá hạn/);
});
test('ngày tạo giữ nguyên sau sửa, tuổi khách theo ngày và lịch sử giữ mọi lần chuyển',()=>{
 const {c,root,api}=setup();const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'AGE1',name:'Khách tuổi',creditDays:'30'});
 let created=c.window.ERP_DB.customers[0].createdAt;
 assert.ok(created);let row=api.customerCSVRows()[0];assert.equal(row['Ngày tạo khách hàng'],api.today());assert.equal(row['Tuổi khách hàng (ngày)'],0);
 submit('customer-status',{customerId:'AGE1',status:'Tạm ngừng',reason:'Lý do lần một'});
 submit('customer-status',{customerId:'AGE1',status:'Đang giao dịch',reason:'Lý do lần hai'});
 api.action('customer-edit','AGE1');assert.match(root.innerHTML,/Lịch sử chuyển trạng thái/);assert.match(root.innerHTML,/Lý do lần một/);assert.match(root.innerHTML,/Lý do lần hai/);assert.match(root.innerHTML,/Ngày tạo khách hàng/);assert.match(root.innerHTML,/Tuổi khách hàng/);
 submit('customer-edit',{customerId:'AGE1',name:'Đổi tên',creditDays:'45'});assert.equal(c.window.ERP_DB.customers[0].createdAt,created);
 c.window.SalesModule.refresh();api.action('customer-edit','AGE1');assert.match(root.innerHTML,/Lý do lần một/);assert.match(root.innerHTML,/Lý do lần hai/);
});
test('dự án theo khách lưu nhiều dòng, sửa giữ mã, bỏ dòng trống và chặn mã khách khác',()=>{
 const {c,root,api}=setup();const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'K1',name:'Khách một'});submit('customer',{code:'K2',name:'Khách hai'});
 submit('customer-edit',{customerId:'K1',name:'Khách một',creditDays:'30',projectCount:'3',projectName0:'Nhà xưởng',projectVolume0:'1000',projectContact0:'Anh An',projectTitle0:'Chỉ huy trưởng',projectPhone0:'0901234567',projectAddress0:'Địa chỉ công trình',projectNote0:'Ghi chú dự án',projectName1:'Kho hàng',projectVolume1:'2000'});
 assert.equal(c.window.ERP_DB.projects.length,2);const first=c.window.ERP_DB.projects[0].code;
 assert.equal(c.window.ERP_DB.projects[0].plannedM3,1000);assert.equal(c.window.ERP_DB.projects[0].contactPhone,'0901234567');assert.equal(c.window.ERP_DB.projects[1].customerId,'K1');
 api.action('customer-edit','K1');assert.match(root.innerHTML,/Dự án\/Công trình/);assert.doesNotMatch(root.innerHTML,/data-customer-projects/);
 api.action('customer-projects','K1');assert.match(root.innerHTML,/Danh mục dự án/);assert.match(root.innerHTML,/Nhà xưởng/);assert.match(root.innerHTML,/Chỉ huy trưởng/);
 api.action('customer-projects','K2');assert.doesNotMatch(root.innerHTML,/Nhà xưởng/);
 assert.throws(()=>submit('customer-edit',{customerId:'K2',name:'Tên không được lưu',creditDays:'30',projectCount:'1',projectCode0:first,projectName0:'Sai chủ'}),/không thuộc khách hàng/);
 assert.equal(c.window.ERP_DB.customers.find(x=>x.code==='K2').name,'Khách hai');
 assert.throws(()=>submit('customer-edit',{customerId:'K1',name:'Tên không được lưu',creditDays:'30',projectCount:'1',projectCode0:first,projectName0:'Nhà xưởng',projectVolume0:'-1'}),/khối lượng dự kiến/);
 submit('customer-edit',{customerId:'K1',name:'Khách một',creditDays:'30',projectCount:'1',projectCode0:first,projectName0:'Nhà xưởng mở rộng',projectVolume0:'1500'});
 assert.equal(c.window.ERP_DB.projects.length,2);assert.equal(c.window.ERP_DB.projects[0].code,first);assert.equal(c.window.ERP_DB.projects[0].plannedM3,1500);
 c.window.SalesModule.refresh();api.action('customer-projects','K1');assert.match(root.innerHTML,/Nhà xưởng mở rộng/);assert.match(root.innerHTML,/Kho hàng/);
 submit('customer-projects',{customerId:'K1',projectCount:'1',projectName0:'Dự án lưu riêng',projectVolume0:'300'});
 assert.match(root.innerHTML,/Dự án lưu riêng/);assert.match(root.innerHTML,/Lưu dự án/);assert.equal(c.window.ERP_DB.customers.find(x=>x.code==='K1').name,'Khách một');
 const state=JSON.parse(c.localStorage.getItem('beton_sales_module_v2'));assert.ok(state.audit.some(x=>x.entity==='congTrinh'&&x.id===first&&x.action==='sua'));
});
test('sửa khách giữ mã liên kết; hạn mức lưu trực tiếp và đầu mối hiển thị vai trò nhập tay',()=>{
 const {c,root,api}=setup();c.window.ERP_DB.employees=[{code:'NV1',name:'Nguyễn An',dept:'Kinh doanh'}];
 const submit=(kind,values)=>api.submit({preventDefault(){},currentTarget:{dataset:{form:kind},values}});
 submit('customer',{code:'KH1',name:'Khách cũ',manager:'NV1',taxCode:'123',creditLimit:'0'});
 c.window.SalesModule.open('customers');assert.match(root.innerHTML,/Nguyễn An/);assert.doesNotMatch(root.innerHTML,/<th[^>]*>MST<|<th[^>]*>Thao tác</);
 api.action('customer-edit','KH1');assert.match(root.innerHTML,/Thông tin khách hàng/);assert.match(root.innerHTML,/Đầu mối/);
 submit('customer-edit',{customerId:'KH1',name:'Khách mới',manager:'NV1',taxCode:'123',creditDays:'45'});
 assert.equal(c.window.ERP_DB.customers[0].code,'KH1');assert.equal(c.window.ERP_DB.customers[0].name,'Khách mới');
 submit('credit',{customerId:'KH1',creditLimit:'50000000',reason:'Đã thống nhất'});
 assert.equal(c.window.ERP_DB.customers[0].creditLimit,50000000);
 submit('contact',{customerId:'KH1',name:'Người liên hệ',title:'Trưởng phòng',role:'Phụ trách miền Nam',phone:'0900000000',email:'a@example.com'});
 assert.match(root.innerHTML,/Người liên hệ/);assert.match(root.innerHTML,/Phụ trách miền Nam/);assert.match(root.innerHTML,/0900000000/);assert.match(root.innerHTML,/a@example.com/);
 c.window.SalesModule.refresh();api.action('contact','KH1');assert.match(root.innerHTML,/Phụ trách miền Nam/);
});

function runWithERP(code,context={},...args){context.window ||= {};context.window.ERPUtils ||= require('./erp_logic.js');context.ERPUtils ||= context.window.ERPUtils;context.todayISO ||= context.ERPUtils.todayISO;context.escapeHtml ||= context.ERPUtils.escapeHtml;context.window.RecoveryCache ||= require('./recovery_cache.js');return vm.runInNewContext(code,context,...args)}
