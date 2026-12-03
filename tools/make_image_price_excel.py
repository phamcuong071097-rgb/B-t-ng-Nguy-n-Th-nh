from pathlib import Path
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font,Alignment,PatternFill,Border,Side
from openpyxl.worksheet.pagebreak import Break
from openpyxl.utils import get_column_letter

wb=Workbook();ws=wb.active;ws.title='Báo giá từ ảnh'
ws.sheet_view.showGridLines=False
def merged(row,text,last=6,size=11,bold=False,color='000000',height=23,align='left'):
 ws.merge_cells(start_row=row,start_column=1,end_row=row,end_column=last)
 c=ws.cell(row,1,text);c.font=Font(name='Times New Roman',size=size,bold=bold,color=color);c.alignment=Alignment(horizontal=align,vertical='center',wrap_text=True);ws.row_dimensions[row].height=height
merged(1,'CÔNG TY TNHH BÊ TÔNG MÊ KÔNG THƯƠNG TÍN',size=14,bold=True,color='277E69',height=28,align='center')
merged(2,'Địa chỉ: 26/7A Chánh Hưng, xã Phước Lộc, Huyện Nhà Bè, TP.HCM',size=10)
merged(3,'MST: 0314833098     Email: mekongthuongtin@meinvoice.vn     Hotline: 0903 071 734',size=10)
merged(5,'Ngày      tháng      năm 2026',align='right')
merged(7,'BÁO GIÁ BÊ TÔNG',size=18,bold=True,height=33,align='center')
merged(9,'Công ty:                     QUÝ CÔNG TY',bold=True)
merged(10,'Địa chỉ:',bold=True)
merged(12,'Bê tông Mê Kông Thương Tín chân thành cảm ơn Quý khách hàng đã quan tâm đến sản phẩm của công ty chúng tôi. Chúng tôi hân hạnh gửi đến Quý khách bảng Báo giá bê tông thương phẩm như sau:',bold=True,height=44)
merged(14,'1.  Đơn giá bê tông:',size=12,bold=True,color='2B6679')
headers=['STT','MÁC BÊ TÔNG\nĐạt cường độ sau 28 ngày','ĐVT','ĐỘ SỤT\n(CM)','ĐƠN GIÁ\n(VND/M3)','GHI CHÚ']
thin=Side(style='thin',color='000000')
for c,text in enumerate(headers,1):
 cell=ws.cell(15,c,text);cell.font=Font(name='Times New Roman',size=11,bold=True);cell.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True);cell.border=Border(left=thin,right=thin,top=thin,bottom=thin)
ws.row_dimensions[15].height=47
for i,(grade,price) in enumerate(zip(['M100R28','M150R28','M200R28','M250R28','M300R28','M350R28','M400R28'],[1050000,1100000,1150000,1200000,1250000,1300000,1350000]),16):
 vals=[i-15,grade,'M³','10±2',price,'Mẫu 150x150mm' if i==16 else '']
 for c,v in enumerate(vals,1):
  cell=ws.cell(i,c,v);cell.font=Font(name='Times New Roman',size=11,bold=c==5);cell.alignment=Alignment(horizontal='center' if c!=5 else 'right',vertical='center',wrap_text=True);cell.border=Border(left=thin,right=thin,top=thin,bottom=thin)
  if c==5:cell.number_format='#,##0';cell.fill=PatternFill('solid',fgColor='E9FAF3')
  if c==1:cell.number_format='00'
 ws.row_dimensions[i].height=23
merged(23,'Ghi chú:',bold=True)
notes=[('Đơn giá trên bao gồm VAT 8%',23),('Nếu phát sinh tăng cấp độ sụt lên thêm mỗi 2cm thì đơn giá trên cộng thêm 20.000 đồng/m³',32),('Nếu Tăng/ Giảm cấp mác thì đơn giá Cộng/Trừ 50.000đ/m³',23),('Bê Tông Đá Xanh cộng thêm 150.000đ/m3',23),('Xe Nước cộng 700.000đ/ Xe',23),('Trường hợp Bên mua đặt hàng bê tông cho mỗi lần đổ nhỏ lẻ có khối lượng mỗi xe: <4.5m3 thì chịu thêm 550.000 VNĐ/xe.',36)]
for row,(txt,height) in enumerate(notes,24):merged(row,'-  '+txt,height=height)
merged(31,'4. Hình Thức Thanh Toán:',size=12,bold=True,color='2B6679')
merged(32,'- Thanh toán trước khi cấp hàng.',bold=True)
merged(34,'Mọi thông tin chi tiết xin liên hệ trực tiếp với chúng tôi theo số điện thoại sau:',height=28)
merged(35,'0903.071.734 Mr Đạt',size=14,bold=True,color='C00000',height=30)
ws.merge_cells('A38:B38');ws['A38']='Xác nhận của Khách hàng.';ws['A38'].alignment=Alignment(horizontal='center');ws['A38'].font=Font(name='Times New Roman',size=10)
ws.merge_cells('C38:F38');ws['C38']='CÔNG TY TNHH BÊ TÔNG MÊ KÔNG THƯƠNG TÍN';ws['C38'].alignment=Alignment(horizontal='center',wrap_text=True);ws['C38'].font=Font(name='Times New Roman',size=10,bold=True);ws.row_dimensions[38].height=30
ws.merge_cells('C42:F42');ws['C42']='Nguyễn Tấn Đạt';ws['C42'].font=Font(name='Times New Roman',size=13,italic=True);ws['C42'].alignment=Alignment(horizontal='center')
for col,width in zip('ABCDEF',[7,27,8,14,21,26]):ws.column_dimensions[col].width=width
ws.print_area='A1:F43';ws.sheet_properties.pageSetUpPr.fitToPage=True;ws.page_setup.orientation='portrait';ws.page_setup.paperSize=ws.PAPERSIZE_A4;ws.page_setup.fitToWidth=1;ws.page_setup.fitToHeight=1
ws.page_margins.left=.25;ws.page_margins.right=.25;ws.page_margins.top=.3;ws.page_margins.bottom=.3
guide=wb.create_sheet('Ghi chú chuyển đổi');guide.append(['Nội dung','Ghi chú'])
for r in [
 ['Nguồn','Ảnh báo giá do người dùng gửi trong cuộc trò chuyện.'],
 ['Dữ liệu','Đơn giá giữ nguyên từ ảnh, là số có thể chỉnh sửa. Độ sụt giữ nguyên 10±2.'],
 ['Ngày báo giá','Ảnh để trống ngày/tháng, ghi năm 2026; file giữ nguyên.'],
 ['Bố cục','Giữ nội dung và thứ tự mục, kể cả số mục 1 và 4 trong ảnh.'],
 ['Con dấu / chữ ký','Không tái tạo con dấu và nét chữ ký. Tên người ký được chép thành chữ để tham khảo.'],
 ['Đối chiếu','Địa chỉ, email và tên người ký chép theo phần chữ nhỏ/viết tay trong ảnh; cần đối chiếu bản gốc trước khi phát hành.'],
 ['Phụ phí','Các mức phụ phí là nội dung mô tả, chưa có công thức tự tính.'],
 ['Mục đích','Bản chuyển đổi để người dùng chỉnh sửa, không tự nhập các giá này vào phần mềm.']]:guide.append(r)
guide.sheet_view.showGridLines=False;guide.column_dimensions['A'].width=25;guide.column_dimensions['B'].width=95
for row in guide:
 for cell in row:cell.font=Font(name='Arial',size=10);cell.alignment=Alignment(vertical='center',wrap_text=True)
 guide.row_dimensions[row[0].row].height=38
out=Path(__file__).resolve().parent/'outputs'/'price_template'/'Bao_Gia_Tu_Anh.xlsx';out.parent.mkdir(parents=True,exist_ok=True);wb.save(out)
check=load_workbook(out);assert check.worksheets[0]['E16'].value==1050000;assert check.worksheets[0]['E22'].value==1350000
print(out)
