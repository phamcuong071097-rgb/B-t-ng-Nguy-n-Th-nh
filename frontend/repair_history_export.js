(function(root){
  'use strict';
  function build(state,assets,stations,{assetId='',term=''}={}){
    const headers=['Mã phiếu','Mã thiết bị','Thiết bị / Biển số','Trạm','Ngày đề nghị sửa chữa','Ngày hoàn thành','Garage / Đơn vị sửa chữa','Nội dung sửa chữa','Nguyên nhân','Hệ thống','Phụ tùng / Dịch vụ','Đơn vị tính','Đơn giá (VNĐ)','Số lượng','Thuế suất (%)','Tiền thuế (VNĐ)','Thành tiền gồm thuế (VNĐ)','Bảo hành (ngày)','Nguồn','Mã / Chứng từ cũ'];
    const query=String(term).trim().toLocaleLowerCase('vi'),byAsset=new Map(assets.map(a=>[a.id,a])),byStation=new Map(stations.map(s=>[s.id,s.name]));
    const records=[...(state.repairRequests||[]).filter(r=>!r.deletedAt&&r.status==='Hoàn thành').map(r=>({...r,exportSource:'Phiếu sửa chữa'})),...(state.legacyLogs||[]).filter(r=>!r.deletedAt&&r.category==='repair').map(r=>({...r,completedAt:r.date,actualCost:r.cost,description:r.content||r.type,exportSource:'Lịch sử cũ',parts:[]}))].filter(r=>byAsset.has(r.assetId)&&(!assetId||r.assetId===assetId)).sort((a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||'')));
    const rows=[];for(const r of records){const a=byAsset.get(r.assetId),prefix=[/^RO-\d{8}$/.test(r.id||'')?r.id:r.legacyReference||r.id||'',r.assetId,a.plate||a.name||a.id,byStation.get(a.stationId)||a.stationId||'',r.startDate||r.startedAt?.slice(0,10)||r.date||'',r.completedAt?.slice(0,10)||'',r.provider||'',r.description||r.name||'',r.cause||'',r.system||''],parts=(r.parts||[]).filter(p=>p.name),oldReference=r.legacyReference||r.legacyOrderId||'';
      if(!parts.length){if(!query)rows.push([...prefix,'Chưa có chi tiết','',null,null,null,null,Number(r.actualCost)||0,null,r.exportSource,oldReference]);continue}
      for(const p of parts){if(query&&!String(p.name).toLocaleLowerCase('vi').includes(query))continue;const price=Number(p.price)||0,qty=Number(p.qty)||0,rate=Number(p.taxRate)||0,tax=p.taxAmount!=null?Number(p.taxAmount)||0:price*qty*rate/100;rows.push([...prefix,p.name,p.unit||'',price,qty,rate,tax,p.amount!=null?Number(p.amount)||0:price*qty+tax,Number(p.warrantyDays)||0,r.exportSource,oldReference])}
    }
    return {name:'Lịch sử sửa chữa',headers,rows,widths:[25,16,25,24,18,18,28,40,25,22,32,15,22,15,18,22,28,20,20,28]};
  }
  const api={build};if(typeof module!=='undefined')module.exports=api;else root.RepairHistoryExport=api;
})(typeof window!=='undefined'?window:globalThis);
