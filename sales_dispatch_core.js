(function(root){
'use strict';
const number=(value,label)=>{if(value==null||value===''||!Number.isFinite(Number(value))||Number(value)<0)throw Error(label+' phải là số không âm.');return Number(value)};
const cancelled=row=>/hủy|trả về/i.test(row.status||'');
function availableQuantity(order,line,data,excludeSlip=''){
 const deliveries=(data.deliveries||[]).filter(x=>x.orderNo===order.orderNo&&!cancelled(x)&&x.slipNo!==excludeSlip);
 const belongs=x=>x.orderLineId?x.orderLineId===line.id:order.lines[0]?.id===line.id;
 const assigned=deliveries.filter(belongs).reduce((sum,x)=>sum+Number(x.status==='Hoàn thành'?(x.confirmedM3??x.volM3):x.volM3||0),0);
 const dispatches=(data.dispatches||[]).filter(x=>x.orderNo===order.orderNo&&!cancelled(x)&&belongs(x)&&!(data.deliveries||[]).some(d=>d.dispatchNo===x.code));
 return Math.max(0,Math.round((line.orderedM3-assigned-dispatches.reduce((sum,x)=>sum+Number(x.totalM3||0),0))*100)/100);
}
function defaultLegs(from,to){return[{from:from||'',to:to||'',distanceKm:'',type:'loaded'},{from:to||'',to:from||'',distanceKm:'',type:'empty'}]}
function routes(raw,from,deliveryAt){
 if(!Array.isArray(raw)||raw.length<2||raw.length>30)throw Error('Lộ trình cần từ 2 đến 30 chặng.');
 let previous=String(from||'').trim();if(!previous)throw Error('Cần địa điểm xuất phát.');
 let loadedSeen=false;
 return raw.map((leg,index)=>{const fromPoint=String(leg?.from??previous).trim();if(!fromPoint)throw Error('Chặng '+(index+1)+': cần địa điểm đi.');const to=String(leg?.to||'').trim();if(!to)throw Error('Chặng '+(index+1)+': cần địa điểm đến.');if(!['loaded','empty'].includes(leg.type))throw Error('Loại chặng không hợp lệ.');const km=number(leg.distanceKm,'Km chặng '+(index+1)),result={id:leg.id||'leg-'+index,from:fromPoint,to,type:leg.type,group:leg.type==='loaded'?(loadedSeen?'A':'A+B'):'C',distanceKm:km,manualKm:km,kmReason:'Km theo lộ trình điều phối',departAt:leg.departAt||deliveryAt,arriveAt:leg.arriveAt||''};if(leg.type==='loaded')loadedSeen=true;previous=to;return result});
}
function prepare(order,payload,data,maintenance={}){
 if(!order||!['Chờ điều phối','Đang thực hiện'].includes(order.status))throw Error('Đơn chưa sẵn sàng điều phối.');
 if(!order.approvedAt)throw Error('Duyệt đơn hàng trước khi điều phối.');
 const line=order.lines.find(x=>x.id===payload.orderLineId);if(!line)throw Error('Vật tư không thuộc đơn hàng.');
 const quantity=number(payload.quantity,'Khối lượng');if(quantity<=0)throw Error('Khối lượng phải lớn hơn 0.');
 const available=availableQuantity(order,line,data);if(quantity>available+0.000001)throw Error('Khối lượng vượt phần chưa xếp xe ('+available+' '+(line.unit||'m³')+').');
 const time=String(payload.plannedDeliveryAt||'');if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)||!Number.isFinite(Date.parse(time+'Z'))||new Date(time+'Z').toISOString().slice(0,16)!==time)throw Error('Thời gian giao hàng không hợp lệ.');
 const truck=(data.equipment||[]).find(x=>x.id===payload.truckId);
 if(!truck||!/xe|truck/i.test(truck.type||''))throw Error('Chưa chọn xe vận chuyển hợp lệ.');
 const stationId=payload.stationId||order.stationId;if(!(data.stations||[]).some(s=>s.id===stationId)||truck.stationId!==stationId)throw Error('Xe không thuộc trạm đang chọn.');
 const driver=(data.employees||[]).find(x=>x.code===(truck.driverId||truck.driverCode));
 const warnings=[];if(truck.status!=='Hoạt động')warnings.push('Trạng thái xe: '+(truck.status||'Chưa cập nhật'));if([...(maintenance.workOrders||[]),...(maintenance.repairRequests||[])].some(x=>x.assetId===truck.id&&!x.deletedAt&&!['Hoàn thành','Đã hủy'].includes(x.status)))warnings.push('Xe có sửa chữa/bảo dưỡng chưa hoàn tất.');
 if((data.dispatches||[]).some(x=>!cancelled(x)&&x.status!=='Hoàn thành'&&(x.truckId||(data.dispatchRows||[]).find(r=>r.dispatchNo===x.code)?.truckId)===truck.id&&(x.plannedDeliveryAt||x.date+'T'+x.startTime)===time))throw Error('Xe đã có lệnh tại thời gian giao này.');
 const address=String(payload.deliveryAddress||order.deliveryAddress||'').trim();if(!address)throw Error('Cần địa điểm giao hàng.');
 const station=(data.stations||[]).find(x=>x.id===order.stationId),from=String(payload.from||station?.address||station?.name||order.stationId).trim();
 const legs=routes(payload.movementLegs,from,time);if(!legs.some(x=>x.to===address))throw Error('Lộ trình cần đi qua địa điểm giao hàng.');
 return{line,warnings,quantity,truck,driver,stationId,plannedDeliveryAt:time,deliveryAddress:address,from,movementLegs:legs,distanceKm:Math.round(legs.reduce((sum,l)=>sum+l.distanceKm,0)*100)/100};
}
const api={availableQuantity,defaultLegs,routes,prepare};root.SalesDispatchCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
