import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
const req=createRequire('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt/dependencies/node/package.json');
const {Workbook, SpreadsheetFile}=await import(pathToFileURL(req.resolve('@oai/artifact-tool')).href);
const wb=Workbook.create();
const sh=wb.worksheets.add('Nghiem thu');
const dir=new URL('.',import.meta.url);
sh.showGridLines=false;
sh.getRange('B2:H39').format.font={name:'Helvetica Neue',size:10,color:'#17212B'};
sh.getRange('B2:H39').format.verticalAlignment='center';
sh.getRange('B2:H39').format.wrapText=true;
sh.getRange('B2:H39').format.rowHeight=19;
const widths={A:2.83,B:5,C:28,D:12,E:9,F:15,G:16,H:20};
for(const [c,w] of Object.entries(widths))sh.getRange(`${c}1:${c}39`).format.columnWidth=w;
function merged(range,text=''){sh.getRange(range).merge();sh.getRange(range.split(':')[0]).values=[[text]];}
merged('B2:H2','BIÊN BẢN NGHIỆM THU SỬA CHỮA');
sh.getRange('B2:H2').format.font={name:'Helvetica Neue',size:14,bold:true};
sh.getRange('B2:H2').format.rowHeight=28;
sh.getRange('B2:H2').format.borders={bottom:{style:'thin',color:'#B8C7D0'}};
merged('B3:H3','BÊ TÔNG NGUYÊN THỊNH');
function field(row,label){merged(`B${row}:C${row}`,label);merged(`D${row}:H${row}`);sh.getRange(`D${row}:H${row}`).format.fill='#FFF4D6';}
field(5,'Số biên bản:');field(6,'Mã phiếu sửa chữa:');field(7,'Thiết bị / Biển số:');field(8,'Trạm:');
merged('B9:C9','Ngày đề nghị sửa chữa:');sh.getRange('D9').format.fill='#FFF4D6';merged('E9:G9','Ngày nghiệm thu:');sh.getRange('H9').format.fill='#FFF4D6';
merged('B10:G10','Thời gian sửa chữa từ ngày đề nghị (ngày):');sh.getRange('H10').formulas=[['=IF(OR(D9="",H9=""),"",H9-D9+1)']];
field(11,'Garage thực hiện:');
for(const [row,label] of [[12,'Đại diện garage:'],[13,'Người nghiệm thu:'],[14,'Người quản lý / sử dụng:']]){merged(`B${row}:C${row}`,label);merged(`D${row}:F${row}`);sh.getRange(`G${row}`).values=[['Chức vụ:']];sh.getRange(`D${row}:F${row}`).format.fill='#FFF4D6';sh.getRange(`H${row}`).format.fill='#FFF4D6';sh.getRange(`B${row}:H${row}`).format.rowHeight=30;}
merged('B15:H15','I. Hạng mục nghiệm thu (thành tiền gồm thuế, VNĐ)');
sh.getRange('B15:H15').format.fill='#E8EFF3';sh.getRange('B15:H15').format.font.bold=true;
sh.getRange('B16:H16').values=[['STT','Dịch vụ / Phụ tùng','ĐVT','SL','Đơn giá','Thành tiền','Ghi chú / Bảo hành']];
sh.getRange('B16:H16').format.fill='#F2F2F2';sh.getRange('B16:H16').format.font.bold=true;sh.getRange('B16:H16').format.horizontalAlignment='center';sh.getRange('B16:H16').format.rowHeight=30;
for(let r=17;r<=26;r++){sh.getRange(`B${r}:H${r}`).values=[['','','','','','','']];sh.getRange(`B${r}:H${r}`).format.rowHeight=26;sh.getRange(`B${r}:H${r}`).format.borders={bottom:{style:'thin',color:'#E1E5E8'}};}
sh.getRange('E17:E26').setNumberFormat('#,##0.00');sh.getRange('F17:G27').setNumberFormat('#,##0');sh.getRange('D9').setNumberFormat('dd/mm/yyyy');sh.getRange('H9').setNumberFormat('dd/mm/yyyy');
sh.getRange('B17:B26').format.horizontalAlignment='center';sh.getRange('E17:G27').format.horizontalAlignment='right';
merged('B27:F27','Tổng chi phí nghiệm thu (VNĐ):');sh.getRange('G27').formulas=[['=SUM(G17:G26)']];sh.getRange('B27:H27').format.font.bold=true;
merged('B28:H28','II. Kết luận nghiệm thu');sh.getRange('B28:H28').format.fill='#E8EFF3';
merged('B29:H30');sh.getRange('B29:H30').format.fill='#FFF4D6';sh.getRange('B29:H30').format.rowHeight=21;
merged('B31:H31','Các bên kiểm tra nội dung trên và ký xác nhận kết quả nghiệm thu.');
merged('B33:D33','ĐẠI DIỆN GARAGE');merged('E33:F33','NGƯỜI NGHIỆM THU');merged('G33:H33','QUẢN LÝ / SỬ DỤNG');
for(const r of ['B33:D33','E33:F33','G33:H33']){sh.getRange(r).format.font.bold=true;sh.getRange(r).format.horizontalAlignment='center';sh.getRange(r).format.rowHeight=30;}
merged('B34:D34','(Ký, ghi rõ họ tên)');merged('E34:F34','(Ký, ghi rõ họ tên)');merged('G34:H34','(Ký, ghi rõ họ tên)');
for(const r of ['B34:D34','E34:F34','G34:H34'])sh.getRange(r).format.horizontalAlignment='center';
merged('B37:D37');merged('E37:F37');merged('G37:H37');merged('B38:D38');merged('E38:F38');merged('G38:H38');merged('B39:H39');
for(const r of ['B37:D37','E37:F37','G37:H37','B38:D38','E38:F38','G38:H38'])sh.getRange(r).format.horizontalAlignment='center';
wb.recalculate();
console.log((await wb.inspect({kind:'table',range:'Nghiem thu!B5:H16',include:'values,formulas',tableMaxRows:12,tableMaxCols:7,maxChars:2000})).ndjson);
await (await SpreadsheetFile.exportXlsx(wb)).save(fileURLToPath(new URL('mau-bien-ban-nghiem-thu.xlsx',dir)));
const preview=await wb.render({sheetName:'Nghiem thu',range:'B2:H39',scale:1.5,format:'png'});
await fs.writeFile(new URL('acceptance-preview.png',dir),new Uint8Array(await preview.arrayBuffer()));
