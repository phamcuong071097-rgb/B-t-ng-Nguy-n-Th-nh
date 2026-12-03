(function(root){
'use strict';
const approved=p=>p.status==='Đã duyệt'||!!p.approvedBy||!p.status;
const norm=s=>String(s||'').trim().normalize('NFC').toLocaleLowerCase('vi');
const scope=p=>[p.priceType||'concrete',p.stationId,p.ward,p.province,p.customerId,p.projectId,p.contractNo].map(norm).join('|');
function endDate(p,rows){let next=rows.filter(x=>approved(x)&&scope(x)===scope(p)&&x.fromDate>p.fromDate).map(x=>x.fromDate).sort()[0];let end=p.toDate||p.manuallyExpiredDate||'';if(next){let dt=new Date(next+'T00:00:00Z');dt.setUTCDate(dt.getUTCDate()-1);let before=dt.toISOString().slice(0,10);if(!end||before<end)end=before}return end}
function status(p,rows,day){if(!approved(p))return 'Chờ duyệt';if(p.manualExpired)return 'Hết hạn';if(p.fromDate>day)return 'Chưa đến hiệu lực';let end=endDate(p,rows);return end&&end<day?'Hết hạn':'Còn hạn'}
function find(rows,g,st,kh,hd,day,ward='',province=''){let a=rows.filter(p=>p.grade===g&&approved(p)&&!p.manualExpired&&(!p.fromDate||p.fromDate<=day)&&(!endDate(p,rows)||endDate(p,rows)>=day)&&(!p.stationId||p.stationId===st)&&(!p.customerId||p.customerId===kh)&&(!p.contractNo||p.contractNo===hd)&&(!p.ward||norm(p.ward)===norm(ward))&&(!p.province||norm(p.province)===norm(province)));let rank=p=>(p.contractNo?16:0)+(p.customerId?8:0)+(p.stationId?4:0)+(p.ward?2:0)+(p.province?1:0);a.sort((a,b)=>rank(b)-rank(a)||String(b.fromDate||'').localeCompare(String(a.fromDate||'')));return a[0]}
function matchingSheets(rows,{stationId,customerId,projectId,day,ward='',province=''}){
 const groups=new Map();for(const p of rows||[]){if(p.status!=='Đã duyệt'||status(p,rows,day)!=='Còn hạn'||p.stationId!==stationId||p.customerId&&p.customerId!==customerId||p.projectId&&p.projectId!==projectId||ward&&p.ward&&norm(p.ward)!==norm(ward)||province&&p.province&&norm(p.province)!==norm(province))continue;const id=p.sheetCode||p.code;if(!groups.has(id))groups.set(id,{...p,id,rows:[]});groups.get(id).rows.push(p)}
 return [...groups.values()].sort((a,b)=>(Number(!!b.projectId)*2+Number(!!b.customerId))-(Number(!!a.projectId)*2+Number(!!a.customerId))||String(b.fromDate||'').localeCompare(String(a.fromDate||'')));
}
root.SalesPricing={approved,scope,endDate,status,find,matchingSheets};
if(typeof module!=='undefined')module.exports=root.SalesPricing;
})(typeof window!=='undefined'?window:globalThis);
