from pathlib import Path
from shutil import copy2
from openpyxl import load_workbook
from openpyxl.styles import Font,Alignment,PatternFill

root=Path(__file__).resolve().parent
folder=root/'outputs'/'price_template'
source=folder/'Bao_Gia_Tu_Anh.xlsx'
target=folder/'Mau_Bang_Gia_Be_Tong.xlsx'
backup=folder/'archive';backup.mkdir(exist_ok=True)
if target.exists() and not (backup/'Mau_Bang_Gia_Be_Tong_truoc_doi_form.xlsx').exists():copy2(target,backup/'Mau_Bang_Gia_Be_Tong_truoc_doi_form.xlsx')
w=load_workbook(source);s=w.worksheets[0];s.title='Bảng giá bê tông'
s['D38']=s['C1'].value
s['D42']=None
s['D38'].alignment=Alignment(horizontal='center',vertical='center',wrap_text=True)
s['D38'].font=Font(name='Times New Roman',size=10,bold=True)
s.row_dimensions[38].height=max(s.row_dimensions[38].height or 30,38)
s.print_area='A1:G43';s.sheet_properties.pageSetUpPr.fitToPage=True;s.page_setup.fitToWidth=1;s.page_setup.fitToHeight=1;s.page_setup.orientation='portrait';s.page_setup.paperSize=s.PAPERSIZE_A4
s.freeze_panes=None
if 'Ghi chú chuyển đổi' in w.sheetnames:del w['Ghi chú chuyển đổi']
meta=w.create_sheet('Quản lý bảng giá');meta.append(['Thông tin','Giá trị'])
for r in [['Mã bảng giá',None],['Trạm',None],['Phường / xã',None],['Tỉnh / thành phố',None],['Ngày tạo / bắt đầu hiệu lực',None],['Ngày hết hiệu lực',None],['Bảng giá thay thế',None],['Trạng thái',None]]:meta.append(r)
for r in [6,7]:meta.cell(r,2).number_format='dd/mm/yyyy'
guide=w.create_sheet('Hướng dẫn');guide.append(['Mục','Hướng dẫn'])
for r in [['Form','Bố cục, thông tin công ty, đơn giá và điều khoản lấy từ file Bao_Gia_Tu_Anh.xlsx người dùng chỉnh sửa.'],['Đơn giá','Giữ nguyên 7 mức giá từ file gửi; đây là dữ liệu trong mẫu Excel, chưa tự nhập vào phần mềm.'],['Thông tin quản lý','Điền sheet Quản lý bảng giá: trạm, phường, tỉnh và ngày hiệu lực.'],['Lịch sử hiệu lực','Khi bảng thay thế được duyệt, bảng cũ kết thúc ngày liền trước ngày hiệu lực bảng thay thế cùng phạm vi.'],['Chữ ký','Đã sửa tên đơn vị xác nhận thành Nguyên Thịnh; để trống tên người ký vì nguồn vẫn ghi người ký của công ty khác.'],['Liên hệ','Giữ email và hotline theo file người dùng gửi. Cần đối chiếu trước khi phát hành.'],['Phụ phí','Nội dung phụ phí và thanh toán giữ nguyên form gửi, chưa tự tính thành tiền.']]:guide.append(r)
for sh in [meta,guide]:
 sh.sheet_view.showGridLines=False;sh.column_dimensions['A'].width=34;sh.column_dimensions['B'].width=96
 for row in sh:
  for c in row:c.font=Font(name='Arial',size=10);c.alignment=Alignment(vertical='center',wrap_text=True)
  sh.row_dimensions[row[0].row].height=35 if sh is guide else 26
 for c in sh[1]:c.fill=PatternFill('solid',fgColor='1F4E78');c.font=Font(name='Arial',size=10,bold=True,color='FFFFFF')
for row in range(2,10):meta.cell(row,2).fill=PatternFill('solid',fgColor='FFF2CC')
w.save(target)
check=load_workbook(target);assert check.worksheets[0]['F16'].value==1050000;assert check.worksheets[0]['F22'].value==1350000;assert check.worksheets[0]['D38'].value==check.worksheets[0]['C1'].value;assert check.worksheets[0]['D42'].value is None
print(target)
