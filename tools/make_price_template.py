from pathlib import Path
import json,subprocess
from datetime import datetime
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table,TableStyleInfo
from openpyxl.utils import get_column_letter

root=Path(__file__).resolve().parent
raw=subprocess.check_output(['node','-e',"const fs=require('fs'),vm=require('vm'),c={window:{}};vm.runInNewContext(fs.readFileSync('erp_data.js','utf8'),c);process.stdout.write(JSON.stringify(c.window.ERP_DB.stations))"],cwd=root)
stations=json.loads(raw.decode('utf-8'))
wb=Workbook();ws=wb.active;ws.title='Bảng giá'
ws.append(['BẢNG GIÁ BÊ TÔNG THƯƠNG PHẨM'])
for row in [['Mã bảng giá',''],['Mã trạm',''],['Tên trạm',''],['Phường / xã',''],['Tỉnh / thành phố',''],['Ngày tạo / bắt đầu hiệu lực',None],['Hiệu lực đến','Khi có bảng giá thay thế đã duyệt cùng trạm và khu vực'],['VAT (%)',None],['Đơn giá đã gồm VAT?',''],[],['STT','Mác bê tông','ĐVT','Độ sụt (cm)','Đơn giá (VND/m³)','Ghi chú']]:ws.append(row)
for i,g in enumerate(['M100','M150','M200','M250','M300','M350','M400'],1):ws.append([i,g,'m³',None,None,None])
ws.append([])
for row in [['Ghi chú / phụ phí',''],['Hình thức thanh toán',''],['Người liên hệ',''],['SĐT liên hệ','']]:ws.append(row)
ws['B7'].number_format='dd/mm/yyyy'
for r in range(13,20):ws.cell(r,5).number_format='#,##0.00';ws.cell(r,5).font=Font(name='Arial',size=10,color='0000FF')
for coord in ['B2','B3','B4','B5','B6','B7','B9','B10','B21','B22','B23','B24']:
 ws[coord].fill=PatternFill('solid',fgColor='FFF2CC');ws[coord].font=Font(name='Arial',size=10,color='0000FF')
for r in range(13,20):
 for c in [2,4,5,6]:ws.cell(r,c).fill=PatternFill('solid',fgColor='FFF2CC')
tab=Table(displayName='ConcretePrices',ref='A12:F19');tab.tableStyleInfo=TableStyleInfo(name='TableStyleMedium2',showRowStripes=True);ws.add_table(tab)
lists=wb.create_sheet('Danh mục trạm');lists.append(['Mã trạm','Tên trạm','Địa chỉ'])
for s in stations:
 if s.get('type')=='Trạm bê tông':lists.append([s['id'],s['name'],s.get('address','')])
dv=DataValidation(type='list',formula1="'Danh mục trạm'!$A$2:$A$"+str(lists.max_row));ws.add_data_validation(dv);dv.add(ws['B3'])
vat=DataValidation(type='decimal',operator='between',formula1=0,formula2=100);vat.errorTitle='VAT không hợp lệ';vat.error='Nhập số từ 0 đến 100';vat.showErrorMessage=True;ws.add_data_validation(vat);vat.add(ws['B9'])
yn=DataValidation(type='list',formula1='"Có,Không"');ws.add_data_validation(yn);yn.add(ws['B10'])
price=DataValidation(type='decimal',operator='greaterThan',formula1=0,allow_blank=True);price.showErrorMessage=True;price.error='Đơn giá phải lớn hơn 0.';ws.add_data_validation(price);price.add('E13:E19')
guide=wb.create_sheet('Hướng dẫn');guide.append(['Mục','Cách điền'])
for row in [
 ['Mục đích','Mẫu để chỉnh sửa nội dung bảng giá trước khi nhập vào tab Bảng giá. Phiên bản hiện tại nhập trực tiếp trên ứng dụng, chưa có nhập tự động XLSX.'],
 ['Ô màu vàng','Điền thông tin thực tế. Đơn giá, VAT và phụ phí để trống; không sử dụng giá của công ty trong ảnh tham khảo.'],
 ['Trạm','Chọn mã tại B3, điền tên trạm tại B4 theo sheet Danh mục trạm. Danh mục trong file lấy từ seed, có thể khác trạm Admin mới tạo.'],
 ['Khu vực','Một bảng cho một trạm và một phường/xã thuộc tỉnh/thành phố. Nhập tên thống nhất để tra giá.'],
 ['Ngày tạo','Chọn ngày tạo thực tế ở B7, đồng thời là ngày bắt đầu hiệu lực; được phép nhập ngày lịch sử.'],
 ['Bảng thay thế','Bảng cũ còn dùng tới ngày liền trước bảng mới đã duyệt cùng trạm/khu vực. Không ghi đè lịch sử.'],
 ['Trạng thái','Còn hạn / Hết hạn được tính theo ngày xem; bảng chờ duyệt hoặc tương lai có trạng thái tương ứng.'],
 ['Đơn giá','Nhập số VND/m³; bỏ trống mác không áp dụng. Có thể đổi mã mác trên dòng. Độ sụt có thể ghi 10±2.'],
 ['VAT','Nhập tỷ lệ và chọn Có/Không tại B10. Ứng dụng quy đổi giá đã gồm VAT thành trước VAT khi lập báo giá/đơn hàng.'],
 ['Phụ phí','Ghi rõ tăng độ sụt, đổi cấp mác, đá xanh, nước, chuyến nhỏ và điều kiện áp dụng. Hiện là điều khoản mô tả, không tự cộng vào giao dịch.'],
 ['Lịch sử phát sinh','Tra đúng trạm, phường, tỉnh và ngày giao dịch. Công trình thiếu khu vực cần bổ sung hoặc nhập giá thủ công.'],
 ['Thông tin mẫu','Không dùng tên, dấu, chữ ký hoặc liên hệ của đơn vị trong ảnh tham khảo.']]:guide.append(row)
for sh in wb:
 sh.sheet_view.showGridLines=False;sh.freeze_panes='A2'
 for row in sh:
  for cell in row:
   if cell.font.color is None or cell.font.color.type!='rgb':cell.font=Font(name='Arial',size=10)
   cell.alignment=Alignment(vertical='center',wrap_text=True)
 for cell in sh[1]:cell.font=Font(name='Arial',size=12,bold=True,color='17365D')
 if sh is not ws:
  for cell in sh[1]:cell.fill=PatternFill('solid',fgColor='1F4E78');cell.font=Font(name='Arial',size=10,bold=True,color='FFFFFF')
ws.freeze_panes='A2'
ws.merge_cells('A1:F1');ws.row_dimensions[1].height=30
for col,width in zip('ABCDEF',[31,32,12,22,26,40]):ws.column_dimensions[col].width=width
ws.row_dimensions[8].height=42
for r in [21,22]:ws.row_dimensions[r].height=48
for r in range(12,20):ws.row_dimensions[r].height=26
for c in ws[12]:c.font=Font(name='Arial',size=10,bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='1F4E78')
lists.column_dimensions['A'].width=16;lists.column_dimensions['B'].width=32;lists.column_dimensions['C'].width=60
guide.column_dimensions['A'].width=25;guide.column_dimensions['B'].width=105
for r in range(2,guide.max_row+1):guide.row_dimensions[r].height=45
ws.print_options.horizontalCentered=True;ws.sheet_properties.pageSetUpPr.fitToPage=True;ws.page_setup.orientation='landscape';ws.page_setup.paperSize=ws.PAPERSIZE_A4;ws.page_setup.fitToWidth=1;ws.page_setup.fitToHeight=1;ws.print_area='A1:F24'
out=root/'outputs'/'price_template';out.mkdir(parents=True,exist_ok=True);path=out/'Mau_Bang_Gia_Be_Tong.xlsx';wb.save(path)
check=load_workbook(path);assert check['Bảng giá']['E13'].value is None;assert check['Bảng giá'].max_row==24;assert check['Bảng giá']['B7'].value is None
print(str(path))
