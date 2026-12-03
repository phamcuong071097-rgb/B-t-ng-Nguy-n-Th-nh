(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./maintenance_core.js'):root.MaintenanceCore);if(typeof module==='object'&&module.exports)module.exports=api;root.RepairHistoryCSV=api})(typeof window!=='undefined'?window:globalThis,function(C){
'use strict';
const headers=['assetId','equipmentName','reference','startDate','completedDate','provider','description','cause','system','partName','unit','price','qty','taxRate','taxAmount','warrantyDays'];
const description={assetId:'#HUONG_DAN: Mã thiết bị (giữ đúng mã trong danh mục)',equipmentName:'Tên hoặc biển số thiết bị (tham khảo)',reference:'Mã sửa chữa / số chứng từ cũ; để trống để tự tạo. Các dòng trống mã cùng thiết bị, ngày, garage và nội dung sẽ gộp một phiếu',startDate:'Ngày bắt đầu: DD/MM/YYYY hoặc YYYY-MM-DD (ví dụ 1/6/2026)',completedDate:'Ngày hoàn thành: DD/MM/YYYY hoặc YYYY-MM-DD; không trước ngày bắt đầu hoặc sau hôm nay',provider:'Garage / đơn vị sửa chữa',description:'Nội dung sửa chữa chung của phiếu',cause:'Nguyên nhân hư hỏng (có thể để trống)',system:'Hệ thống sửa chữa; ví dụ Động cơ / Phanh / Điện (trống là Khác)',partName:'Tên phụ tùng hoặc dịch vụ; mỗi dòng là một hạng mục',unit:'Đơn vị tính; ví dụ cái / bộ / công',price:'Đơn giá trước thuế (đồng); ví dụ 1000000 hoặc 1.000.000',qty:'Số lượng lớn hơn 0; ví dụ 2 hoặc 1,5',taxRate:'Thuế suất %; ví dụ 8; để trống là 0%, giữ nguyên chi phí không cộng thuế',taxAmount:'Tiền thuế (đồng); để trống để tự tính',warrantyDays:'Số ngày bảo hành không âm; để trống là 0'};
function normalizeDate(value){
 const raw=String(value??'').trim();let day=raw,match;
 if((match=raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)))day=match[1]+'-'+match[2].padStart(2,'0')+'-'+match[3].padStart(2,'0');
 else if((match=raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)))day=match[3]+'-'+match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00:00Z')))return null;
 return new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day?day:null;
}
function parseMoney(value){const vn=C.parseVnMoney(value);if(vn!=null)return vn;const raw=String(value??'').trim();return /^\d+\.\d{1,2}$/.test(raw)&&Number.isFinite(Number(raw))?Number(raw):null}
// Compact duplicate key; retain comparison with the old full fingerprint during migration.
function compactFingerprint(text){let a=2166136261,b=2166136261,c=2166136261,d=2166136261;for(let i=0;i<text.length;i++){const n=text.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b^(n+i),2246822519);c=Math.imul(c^(n*31),3266489917);d=Math.imul(d^(n+i*17),668265263)}return 'v2:'+text.length+':'+[a,b,c,d].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')}
function prepare(text,assets,existing,asOf,canEdit=()=>true){
 const rows=C.parseCSV(text);if(!rows.length)throw Error('File chưa có dòng dữ liệu.');
 for(const key of headers.filter(k=>!['equipmentName','cause','system','taxAmount','warrantyDays'].includes(k)))if(!(key in rows[0]))throw Error('Thiếu cột '+key+'. Hãy tải file mẫu.');
 const groups=new Map();let skipped=0;
 for(let i=0;i<rows.length;i++){const r=rows[i],fail=msg=>{throw Error('Dòng '+(i+2)+': '+msg)};
  if(r.assetId===description.assetId)continue;
  if(headers.filter(k=>!['assetId','equipmentName'].includes(k)).every(k=>!r[k])){skipped++;continue}
  const item=assets.find(a=>a.id===r.assetId||a.legacyAssetId===r.assetId);if(!item||!canEdit(item))fail('Thiết bị không tồn tại hoặc ngoài phạm vi chỉnh sửa.');r.assetId=item.id;
  r.reference=r.reference||'';
  const required={provider:'Garage / đơn vị sửa chữa (provider)',description:'Nội dung sửa chữa (description)',partName:'Tên phụ tùng / dịch vụ (partName)',unit:'Đơn vị tính (unit)'};
  const missing=Object.entries(required).filter(([key])=>!r[key]).map(([,label])=>label);
  if(missing.length)fail('Thiếu: '+missing.join('; ')+'. Điền các ô này trên dòng dữ liệu, không điền vào dòng hướng dẫn.');
  const start=normalizeDate(r.startDate),completed=normalizeDate(r.completedDate);
  if(!start)fail('Ngày bắt đầu (startDate) không hợp lệ: "'+(r.startDate||'để trống')+'". Dùng DD/MM/YYYY hoặc YYYY-MM-DD.');
  if(!completed)fail('Ngày hoàn thành (completedDate) không hợp lệ: "'+(r.completedDate||'để trống')+'". Dùng DD/MM/YYYY hoặc YYYY-MM-DD.');
  if(completed<start)fail('Ngày hoàn thành '+r.completedDate+' trước ngày bắt đầu '+r.startDate+'.');
  if(completed>asOf)fail('Ngày hoàn thành '+r.completedDate+' sau hôm nay.');
  r.startDate=start;r.completedDate=completed;
  if(r.reference&&existing.some(x=>!x.deletedAt&&x.assetId===item.id&&String(x.legacyReference||'').trim().toLocaleLowerCase('vi')===r.reference.toLocaleLowerCase('vi')))fail('Số chứng từ đã được nhập trên thiết bị này.');
  const part={name:r.partName,unit:r.unit,price:parseMoney(r.price),qty:C.parseVnQuantity(r.qty),taxRate:r.taxRate?C.parseVnQuantity(r.taxRate):0,warrantyDays:r.warrantyDays?Number(r.warrantyDays):0};
  if(part.price==null)fail('Đơn giá (price) không hợp lệ: "'+(r.price||'để trống')+'". Cần số tiền; không dùng chữ hoặc tự coi giá trống là 0.');
  if(part.price==null||part.qty==null||part.qty<=0||part.taxRate==null||part.taxRate>100||!Number.isInteger(part.warrantyDays)||part.warrantyDays<0)fail('Đơn giá, số lượng, thuế hoặc số ngày bảo hành không hợp lệ.');
  part.taxAmount=r.taxAmount?parseMoney(r.taxAmount):C.suggestedTax(part);part.amount=C.repairLineTotal(part);if(part.taxAmount==null||part.amount==null)fail('Tiền thuế/thành tiền không hợp lệ.');
  const key=JSON.stringify(r.reference?['manual',item.id,r.reference.toLocaleLowerCase('vi')]:['auto',item.id,r.startDate,r.completedDate,r.provider,r.description,r.cause||'',r.system||'Khác']),meta={assetId:item.id,stationId:item.stationId,legacyReference:r.reference,autoReference:!r.reference,date:r.startDate,completedDate:r.completedDate,provider:r.provider,description:r.description,cause:r.cause||'',system:r.system||'Khác'};
  let g=groups.get(key);if(g){for(const field of ['date','completedDate','provider','description','cause','system'])if(g[field]!==meta[field])fail('Thông tin chung không đồng nhất giữa các dòng cùng chứng từ.')}else{g={...meta,parts:[]};groups.set(key,g)}g.parts.push(part);
 }
 if(!groups.size)throw Error('Chưa có phiếu sửa chữa hoàn chỉnh; các dòng chỉ có mã thiết bị được bỏ qua.');
 const reserved=new Set([...existing,...groups.values()].filter(x=>x.legacyReference).map(x=>JSON.stringify([x.assetId,String(x.legacyReference).toLocaleLowerCase('vi')])));
 const records=[...groups.values()].map(g=>{
  if(g.autoReference){
   const fingerprint=JSON.stringify([g.assetId,g.date,g.completedDate,g.provider,g.description,g.cause,g.system,g.parts.map(p=>JSON.stringify(p)).sort()]);
   const compact=compactFingerprint(fingerprint);
   const partKey=parts=>JSON.stringify((parts||[]).map(p=>JSON.stringify([p.name,p.unit,Number(p.price),Number(p.qty),Number(p.taxRate)||0,Number(p.taxAmount)||0,Number(p.amount),Number(p.warrantyDays)||0])).sort());
   if(existing.some(x=>!x.deletedAt&&(x.importFingerprint===fingerprint||x.importFingerprint===compact||x.importFingerprint&&x.assetId===g.assetId&&x.date===g.date&&(x.completedDate||x.completedAt?.slice(0,10))===g.completedDate&&x.provider===g.provider&&x.description===g.description&&(x.cause||'')===g.cause&&(x.system||'Khác')===g.system&&partKey(x.parts)===partKey(g.parts))))throw Error('Phiếu sửa chữa để trống mã này đã được nhập trước đó. Không nhập lại để tránh trùng chi phí.');
   const prefix='SC-'+g.assetId+'-'+g.completedDate.replaceAll('-','')+'-';let n=1,code;do{code=prefix+String(n++).padStart(3,'0')}while(reserved.has(JSON.stringify([g.assetId,code.toLocaleLowerCase('vi')])));reserved.add(JSON.stringify([g.assetId,code.toLocaleLowerCase('vi')]));g.legacyReference=code;g.importFingerprint=compact;
  }
  return {...g,status:'Hoàn thành',source:'Nhập CSV lịch sử sửa chữa',completedAt:g.completedDate+'T12:00:00.000Z',actualCost:g.parts.reduce((s,p)=>s+p.amount,0),downtimeDays:C.downtimeDays(g.date,g.completedDate),downtimeHours:C.downtimeDays(g.date,g.completedDate)*24,warrantyUntil:g.parts.filter(p=>p.warrantyDays>0).map(p=>C.addDays(g.completedDate,p.warrantyDays)).sort().at(-1)||''};
 });return {records,skipped};
}
return {headers,description,normalizeDate,prepare};
});
