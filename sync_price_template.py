from pathlib import Path
import json
from openpyxl import load_workbook
root=Path(__file__).resolve().parent
w=load_workbook(root/'outputs/price_template/Mau_Bang_Gia_Be_Tong.xlsx',data_only=True);s=w.worksheets[0]
template={'companyName':s['C1'].value,'companyAddress':s['C2'].value.removeprefix('Địa chỉ: '),'companyTaxCode':'0310370177','companyEmail':'info@betongnguyenthinh.com','companyPhone':'0903 071 734','title':s['A7'].value,'recipientName':'QUÝ CÔNG TY','recipientAddress':'','introduction':s['A12'].value,'vatPercent':8,'vatIncluded':'yes','surcharges':'\n'.join(str(s.cell(r,1).value or '') for r in range(25,30)),'paymentTerms':s['A32'].value,'contactName':'','contactPhone':'','signerName':'','rows':[{'grade':s.cell(r,2).value,'slump':s.cell(r,5).value,'priceM3':s.cell(r,6).value,'note':s.cell(r,7).value or ''} for r in range(16,23)]}
(root/'sales_price_template.js').write_text('// Mẫu đồng bộ từ Mau_Bang_Gia_Be_Tong.xlsx; không tự tạo giao dịch.\nwindow.SalesPriceTemplate='+json.dumps(template,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
print('Updated sales_price_template.js from approved Excel form')
