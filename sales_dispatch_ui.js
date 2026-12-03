(function(root){
'use strict';
const C=()=>root.SalesDispatchCore,U=()=>root.SalesOrdersCore,E=x=>root.ERPUtils.escapeHtml(x),N=x=>Number(x)||0;
let draft=null,busy=false,error='',notice='';
const filters={station:'',customer:'',project:'',date:'',view:'waiting'};
const tracking={customer:'',project:'',orders:false};
const requestId=()=>root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const orderOf=ctx=>(ctx.d.orders||[]).map(o=>U().normalizeOrder(o,ctx.db())).find(o=>o.orderNo===draft?.orderNo);
const stationFrom=(ctx,order)=>{const station=ctx.stations().find(s=>s.id===order?.stationId);return station?.address||station?.name||order?.stationId||''};
function resetTrip(ctx,order,lineId=''){
 const line=order.lines.find(l=>l.id===lineId)||order.lines.find(l=>C().availableQuantity(order,l,ctx.d)>0)||order.lines[0];
 const now=U().nowVNISO(new Date(Date.now()+3600000)),time=line?.plannedPourAt>=now?line.plannedPourAt:now,from=stationFrom(ctx,order),address=order.deliveryAddress||ctx.d.projects.find(p=>p.code===order.projectId)?.address||'';
 return{requestId:requestId(),reservationId:requestId(),stationId:order.stationId,orderNo:order.orderNo,deliverySlipNo:'',orderLineId:line?.id||'',truckId:'',driverId:'',quantity:Math.min(1,line?C().availableQuantity(order,line,ctx.d):0),plannedDeliveryAt:time,from,deliveryAddress:address,movementLegs:C().defaultLegs(from,address),returnKmEdited:false};
}
async function reserveNumber(ctx){
 const current=draft;if(!current||current.dispatchCode)return;
 current.numberLoading=true;ctx.render();
 try{const order=orderOf(ctx),response=await root.fetch('/api/sales/orders/'+encodeURIComponent(order.id||order.orderNo)+'/dispatch-number',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reservationId:current.reservationId})});const result=await response.json();if(!response.ok)throw Error(root.SalesOrdersUI.formatAPIError(response.status,result));if(draft===current)current.deliverySlipNo=result.slipNo}
 catch(e){if(draft===current)error=e.message}finally{if(draft===current){current.numberLoading=false;ctx.render()}}
}
function open(ctx,orderNo='',lineId=''){
 if(!ctx.permit('create'))return;
 const orders=(ctx.d.orders||[]).map(o=>U().normalizeOrder(o,ctx.db())).filter(o=>o.approvedAt&&['Chờ điều phối','Đang thực hiện'].includes(o.status)&&o.lines.some(l=>C().availableQuantity(o,l,ctx.d)>0));
 const order=orders.find(o=>o.orderNo===orderNo)||orders[0];
 if(!order){root.alert('Chưa có đơn sẵn sàng điều phối.');return}
 draft=resetTrip(ctx,order,lineId);error='';notice='';return reserveNumber(ctx);
}
function renderModal(ctx){
 if(!draft)return '';
 const order=orderOf(ctx);if(!order)return '';
 const orders=(ctx.d.orders||[]).filter(o=>o.approvedAt&&['Chờ điều phối','Đang thực hiện'].includes(o.status));
 const trucks=(ctx.db().equipment||[]).filter(e=>e.stationId===(draft.stationId||order.stationId)&&/xe|truck/i.test(e.type||''));
 const cls='mt-1 w-full rounded border p-2 text-sm',options=(rows,value,label,selected)=>rows.map(x=>`<option value="${E(value(x))}" ${value(x)===selected?'selected':''}>${E(label(x))}</option>`).join('');
 const input=(label,key,value,type='text',attrs='')=>`<label class="block text-xs font-semibold">${label}<input data-dispatch-field="${key}" type="${type}" value="${E(value)}" ${draft.dispatchCode&&['quantity','plannedDeliveryAt'].includes(key)?'readonly':''} ${attrs} class="${cls}"></label>`;
 const select=(label,key,rows,value,name,selected,empty)=>`<label class="block text-xs font-semibold">${label}<select data-dispatch-field="${key}" ${draft.dispatchCode&&['orderNo','stationId','truckId','orderLineId'].includes(key)?'disabled':''} class="${cls}"><option value="">${E(empty||'— Chọn —')}</option>${options(rows,value,name,selected)}</select></label>`;
 const km=Math.round(draft.movementLegs.reduce((sum,l)=>sum+N(l.distanceKm),0)*100)/100,loaded=Math.round(draft.movementLegs.filter(l=>l.type==='loaded').reduce((sum,l)=>sum+N(l.distanceKm),0)*100)/100;
 return `<div class="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-3"><section role="dialog" aria-modal="true" aria-labelledby="vehicle-dispatch-title" class="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-5"><div class="mb-4 flex justify-between"><div><h3 id="vehicle-dispatch-title" class="font-bold">Điều phối từng xe</h3><p class="text-xs text-slate-500">Một xe · một vật tư · một phiếu giao hàng cho mỗi lệnh.</p></div><button type="button" data-dispatch-close ${busy?'disabled':''}>Đóng</button></div>
 <form data-vehicle-dispatch class="space-y-4"><fieldset ${busy?'disabled':''} class="space-y-4"><div class="grid gap-3 sm:grid-cols-2">
 ${select('Đơn đặt hàng','orderNo',orders,x=>x.orderNo,x=>x.orderNo,draft.orderNo)}
 ${select('Trạm xe','stationId',ctx.stations(),x=>x.id,x=>x.name,draft.stationId)}
 ${select('Xe','truckId',trucks,x=>x.id,x=>(x.plate||x.code||x.id)+' · '+(x.name||x.type)+' · '+(x.status||'Chưa cập nhật'),draft.truckId)}
 ${select('Vật tư của đơn','orderLineId',order.lines,x=>x.id,x=>(x.itemName||x.gradeLabel||x.grade)+' · Còn xếp '+C().availableQuantity(order,x,ctx.d,draft.deliverySlipNo)+' '+(x.unit||'m³'),draft.orderLineId)}
 ${input('Số phiếu giao hàng','slipNumberDisplay',draft.deliverySlipNo||'','text','readonly')}
 ${input('Khối lượng / số lượng','quantity',draft.quantity,'number','required min="0.01" step="any"')}
 ${input('Thời gian giao hàng','plannedDeliveryAt',draft.plannedDeliveryAt,'datetime-local','required')}
 ${input('Địa điểm giao hàng','deliveryAddress',draft.deliveryAddress,'text','required')}
 ${input('Xuất phát','from',draft.from,'text','required')}
 </div>${vehicleWarning(ctx)}${draft.numberLoading?'<p role="status" class="text-xs text-slate-500">Đang lấy số phiếu…</p>':''}<div class="space-y-2"><div class="flex items-center justify-between"><b class="text-sm">Lộ trình chuyến đi và về</b><button type="button" data-dispatch-add-stop class="rounded border px-3 py-2 text-xs font-semibold">＋ Thêm địa điểm</button></div><div class="overflow-x-auto rounded border"><table class="min-w-full text-left text-xs"><thead class="bg-slate-100"><tr><th class="p-2">Chặng</th><th class="p-2">Từ</th><th class="p-2">Đến địa điểm</th><th class="p-2">Loại</th><th class="p-2">Số km</th><th></th></tr></thead><tbody>${draft.movementLegs.map((leg,i)=>`<tr class="border-t"><td class="whitespace-nowrap p-2">${i===0?'Chiều đi':i===1?'Chiều về':'Chặng thêm '+(i-1)}</td><td class="min-w-[180px] p-2"><input aria-label="Từ chặng ${i+1}" data-dispatch-leg="${i}" data-key="from" value="${E(leg.from??(i===0?draft.from:draft.movementLegs[i-1].to))}" required class="${cls}"></td><td class="min-w-[180px] p-2"><input aria-label="Địa điểm chặng ${i+1}" data-dispatch-leg="${i}" data-key="to" value="${E(leg.to)}"  required class="${cls}"></td><td class="p-2"><select aria-label="Loại chặng ${i+1}" data-dispatch-leg="${i}" data-key="type" class="${cls}"><option value="loaded" ${leg.type==='loaded'?'selected':''}>Có tải</option><option value="empty" ${leg.type==='empty'?'selected':''}>Không tải</option></select></td><td class="w-28 p-2"><input aria-label="Km chặng ${i+1}" data-dispatch-leg="${i}" data-key="distanceKm" type="number" required min="0" step="any" value="${E(leg.distanceKm)}" class="${cls}"></td><td class="p-2">${i>=2?`<button type="button" data-dispatch-remove-stop="${i}" aria-label="Xóa địa điểm ${i}">×</button>`:''}</td></tr>`).join('')}</tbody></table></div><p data-dispatch-route-summary class="text-xs">Tổng km: <b>${km}</b> · Có tải: ${loaded} km · Không tải: ${Math.round((km-loaded)*100)/100} km</p></div>
 ${error?`<p role="alert" class="rounded bg-red-50 p-3 text-sm text-red-700 whitespace-pre-line">${E(error)}</p>`:''}${notice?`<p role="status" class="rounded bg-emerald-50 p-3 text-sm text-emerald-800">${E(notice)}</p>`:''}
 <div class="flex justify-end border-t pt-3"><button type="submit" ${draft.numberLoading||!draft.deliverySlipNo?'disabled':''} class="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white">${busy?'Đang lưu…':draft.dispatchCode?'Lưu lộ trình (cần duyệt lại)':'Tạo lệnh cho xe'}</button></div></fieldset></form></section></div>`;
}
async function submit(ctx){
 if(!draft||busy||draft.numberLoading||!draft.deliverySlipNo||!ctx.permit(draft.dispatchCode?'edit':'create'))return;
 const order=orderOf(ctx);error='';notice='';
 try{
  if(draft.dispatchCode){C().routes(draft.movementLegs,draft.from,draft.plannedDeliveryAt)}else C().prepare(order,draft,{...ctx.db(),...ctx.d},root.MaintenanceStorage?.getSnapshot?.()||{});
  busy=true;ctx.render();
  if(root.SharedDataSync){await root.SharedDataSync.flush();if(root.SharedDataSync.status().pending)throw Error('Còn dữ liệu chưa đồng bộ; lưu xong trước khi điều phối.')}
  if(draft.dispatchCode){await transitionRequest(draft.dispatchCode,{action:'update',baseRevision:draft.baseRevision,movementLegs:draft.movementLegs,from:draft.from,deliveryAddress:draft.deliveryAddress},ctx);draft=null;notice='Đã lưu lộ trình. Duyệt lại lệnh trước khi xuất phiếu giao.';return}
  const response=await root.fetch('/api/sales/orders/'+encodeURIComponent(order.id||order.orderNo)+'/dispatches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...draft,baseRevision:order.revision})});
  const result=await response.json();if(!response.ok)throw Error(root.SalesOrdersUI.formatAPIError(response.status,result));
  root.SalesOrdersUI.acceptServerState(result.sharedSync,ctx);
  notice='Đã tạo '+result.dispatch.code+' · Phiếu '+result.dispatch.deliverySlipNo+' được giữ số; phiếu được tạo khi duyệt lệnh. Có thể chọn xe tiếp theo.';
  const next=orderOf(ctx),line=next.lines.find(l=>C().availableQuantity(next,l,ctx.d)>0);
  if(line){const previous=draft;draft=resetTrip(ctx,next,line.id);draft.deliveryAddress=previous.deliveryAddress;draft.from=previous.from;draft.stationId=previous.stationId;draft.movementLegs=C().defaultLegs(draft.from,draft.deliveryAddress);draft.plannedDeliveryAt=previous.plannedDeliveryAt;await reserveNumber(ctx)}
  else{draft=null;root.showToast?.(notice)}
 }catch(e){error=e.message;root.SalesOrdersUI?.syncListFromServer(ctx,true)}finally{busy=false;ctx.render()}
}
async function transitionRequest(code,payload,ctx){
 if(root.SharedDataSync){await root.SharedDataSync.flush();if(root.SharedDataSync.status().pending)throw Error('Còn dữ liệu chưa đồng bộ. Lưu xong trước khi thao tác.')}
 const response=await root.fetch('/api/sales/dispatches/'+encodeURIComponent(code)+'/transition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const result=await response.json();if(!response.ok)throw Error(root.SalesOrdersUI.formatAPIError(response.status,result));root.SalesOrdersUI.acceptServerState(result.sharedSync,ctx);return result;
}
async function act(ctx,action,code){
 const dispatch=(ctx.d.dispatches||[]).find(x=>x.code===code);if(!dispatch||busy)return;
 if(action==='update'){if(!ctx.permit('edit'))return;const order=(ctx.d.orders||[]).map(o=>U().normalizeOrder(o,ctx.db())).find(o=>o.orderNo===dispatch.orderNo);draft={...resetTrip(ctx,order,dispatch.orderLineId),...dispatch,dispatchCode:code,baseRevision:dispatch.revision||1,deliverySlipNo:dispatch.deliverySlipNo||'',quantity:dispatch.totalM3,movementLegs:(dispatch.movementLegs||C().defaultLegs(dispatch.from,dispatch.deliveryAddress)).map(l=>({...l}))};error='';notice='';ctx.render();return}
 if(action!=='approve'||!ctx.permit('approve'))return;
 busy=true;error='';try{await transitionRequest(code,{action,baseRevision:dispatch.revision||1},ctx);notice='Đã duyệt '+code+'. Phiếu giao hàng đã được tạo; xác nhận hoàn thành tại Phiếu giao hàng.'}catch(e){error=e.message}finally{busy=false;ctx.render()}
}
function vehicleWarning(ctx){
 const truck=(ctx.db().equipment||[]).find(x=>x.id===draft?.truckId);if(!truck)return '';
 const m=root.MaintenanceStorage?.getSnapshot?.()||{},warnings=[];
 if(truck.status!=='Hoạt động')warnings.push('Trạng thái xe: '+(truck.status||'Chưa cập nhật'));
 if([...(m.workOrders||[]),...(m.repairRequests||[])].some(x=>x.assetId===truck.id&&!x.deletedAt&&!['Hoàn thành','Đã hủy'].includes(x.status)))warnings.push('Xe có sửa chữa/bảo dưỡng chưa hoàn tất.');
 const check=ctx.vehicleCheck?.(truck.id,draft.plannedDeliveryAt.slice(0,10));if(check&&!check.ok&&check.message)warnings.push(check.message);
 return warnings.length?'<p role="status" class="rounded bg-amber-50 p-3 text-sm text-amber-800">'+E([...new Set(warnings)].join(' · '))+' — Vẫn có thể lập lệnh điều phối.</p>':'';
}
function renderTracking(ctx){
 const deliveries=ctx.d.deliveries||[],live=d=>!/hủy|trả về/i.test(d.status||'');
 const dps=o=>(ctx.d.dispatches||[]).filter(d=>d.orderNo===o.orderNo&&live(d)&&(!filters.station||d.stationId===filters.station)&&(!filters.date||(d.plannedDeliveryAt||d.date||'').slice(0,10)===filters.date));
 const pending=o=>['Chờ điều phối','Đang thực hiện'].includes(o.status)&&(!filters.station||o.stationId===filters.station)?o.lines.filter(l=>C().availableQuantity(o,l,ctx.d)>0&&(!filters.date||(l.plannedPourAt||o.plannedDeliveryAt||'').slice(0,10)===filters.date)):[];
 const done=d=>d.status==='Hoàn thành'||deliveries.some(t=>t.dispatchNo===d.code&&live(t))&&deliveries.filter(t=>t.dispatchNo===d.code&&live(t)).every(t=>t.status==='Hoàn thành');
 const eligible=(ctx.d.orders||[]).map(o=>U().normalizeOrder(o,ctx.db())).filter(o=>o.approvedAt&&!/hủy/i.test(o.status||'')&&(!filters.customer||o.customerId===filters.customer)&&(!filters.project||o.projectId===filters.project));
 const inView=(o,v)=>v==='waiting'?pending(o).length>0:v==='scheduled'?dps(o).some(d=>!done(d)):o.status==='Hoàn thành'&&(!filters.station||o.stationId===filters.station)&&(!filters.date||o.lines.some(l=>(l.plannedPourAt||o.plannedDeliveryAt||'').slice(0,10)===filters.date));
 const relevant=eligible.filter(o=>['waiting','scheduled','completed'].some(v=>inView(o,v)));
 const scoped=relevant.filter(o=>(!tracking.customer||o.customerId===tracking.customer)&&(!tracking.project||o.projectId===tracking.project));
 const customerName=id=>(ctx.d.customers||[]).find(x=>x.code===id)?.name||id||'Chưa có khách hàng';
 const projectName=id=>(ctx.d.projects||[]).find(x=>x.code===id)?.name||id||'Chưa có công trình';
 const select=(key,label,list,value,name)=>`<label class="text-xs font-semibold">${label}<select data-dispatch-filter="${key}" class="mt-1 w-full rounded border p-2"><option value="">Tất cả</option>${list.map(x=>`<option value="${E(value(x))}" ${filters[key]===value(x)?'selected':''}>${E(name(x))}</option>`).join('')}</select></label>`;
 const nav=(label,level,customer='',project='',view='')=>`<button type="button" data-dispatch-nav="${level}" data-customer="${E(customer)}" data-project="${E(project)}" data-view="${view}" class="text-left text-sm font-semibold text-blue-700 underline">${E(label)}</button>`;
 const action=(label,type,id,line='')=>`<button type="button" data-dispatch-action="${type}" data-id="${E(id)}" data-line="${E(line)}" ${busy?'disabled':''} class="rounded border bg-white px-3 py-2 text-xs font-semibold">${label}</button>`;
 const table=(heads,rows)=>`<div class="overflow-x-auto rounded border bg-white"><table class="w-full text-left text-sm"><thead class="bg-slate-100"><tr>${heads.map(h=>`<th class="p-3">${h}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${heads.length}" class="p-5 text-slate-500">Không có đơn phù hợp bộ lọc.</td></tr>`}</tbody></table></div>`;
 const labels=[['waiting','Đơn chờ xếp lịch'],['scheduled','Đơn đã xếp lịch'],['completed','Đơn hoàn thành']];
 let content='';
 if(!tracking.orders){
  const projects=!!tracking.customer,groups=new Map();
  for(const o of scoped){const id=projects?o.projectId:o.customerId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(o)}
  content=table(projects?['Công trình',...labels.map(x=>x[1])]:['Khách hàng','Công trình (Số lượng)',...labels.map(x=>x[1])],[...groups].map(([id,orders])=>{
   const customer=projects?tracking.customer:id,project=projects?id:'';
   const cells=[nav(projects?projectName(id):customerName(id),projects?'orders':'customer',customer,project)];
   if(!projects)cells.push(nav(new Set(orders.map(o=>o.projectId)).size,'customer',customer));
   for(const [view]of labels){const count=orders.filter(o=>inView(o,view)).length;cells.push(count?nav(count,'orders',customer,project,view):'0')}
   return `<tr class="border-t">${cells.map(c=>`<td class="p-3">${c}</td>`).join('')}</tr>`;
  }).join(''));
 }else{
  const rows=scoped.filter(o=>inView(o,filters.view));
  content=`<div class="flex flex-wrap gap-2">${labels.map(([view,label])=>`<button type="button" data-dispatch-view="${view}" aria-pressed="${filters.view===view}" class="rounded border px-4 py-2 text-sm font-bold ${filters.view===view?'bg-red-600 text-white':'bg-white'}">${label} (${scoped.filter(o=>inView(o,view)).length})</button>`).join('')}</div>`;
  content+=rows.map(o=>{
   let body;
   if(filters.view==='waiting')body=table(['Vật tư','Khối lượng chưa xếp lịch','Ngày giao','Thao tác xếp lịch'],pending(o).map(l=>`<tr class="border-t"><td class="p-3">${E(l.itemName||l.gradeLabel||l.grade)}</td><td class="p-3">${C().availableQuantity(o,l,ctx.d)} ${E(l.unit||'m³')}</td><td class="p-3">${E((l.plannedPourAt||o.plannedDeliveryAt||'').replace('T',' '))}</td><td class="p-3">${ctx.canPermit('create')?action('Xếp lịch','schedule',o.orderNo,l.id):'—'}</td></tr>`).join(''));
   else if(filters.view==='scheduled')body=table(['Vật tư','Xe','Trạm','Khối lượng','Ngày giao','Số km','Thao tác duyệt'],dps(o).filter(d=>!done(d)).map(d=>{
    const line=o.lines.find(l=>l.id===d.orderLineId),truck=(ctx.db().equipment||[]).find(x=>x.id===d.truckId),station=ctx.stations().find(x=>x.id===d.stationId);
    return `<tr class="border-t"><td class="p-3">${E(d.itemName||line?.itemName||d.grade||line?.grade||'')}<div class="text-xs text-slate-500">${E(d.code)}</div></td><td class="p-3">${E(truck?.plate||d.truckId)}</td><td class="p-3">${E(station?.name||d.stationId)}</td><td class="p-3">${N(d.totalM3)} ${E(d.unit||line?.unit||'m³')}</td><td class="p-3">${E((d.plannedDeliveryAt||d.date||'').replace('T',' '))}</td><td class="p-3">${N(d.distanceKm)}</td><td class="p-3"><div class="flex flex-wrap gap-2">${d.status==='Nháp'&&ctx.canPermit('approve')?action('Duyệt','approve',d.code):E(d.status)}${['Nháp','Đã duyệt'].includes(d.status)&&!deliveries.some(x=>x.dispatchNo===d.code&&x.status!=='Nháp')&&ctx.canPermit('edit')?action('Sửa lộ trình','update',d.code):''}${deliveries.some(x=>x.dispatchNo===d.code)?action('Phiếu giao hàng','delivery',d.code):''}</div></td></tr>`;
   }).join(''));
   else body=table(['Vật tư','Khối lượng đã giao','Ngày giao'],o.lines.map(l=>`<tr class="border-t"><td class="p-3">${E(l.itemName||l.gradeLabel||l.grade)}</td><td class="p-3">${N(l.deliveredM3)} ${E(l.unit||'m³')}</td><td class="p-3">${E((l.plannedPourAt||o.plannedDeliveryAt||'').replace('T',' '))}</td></tr>`).join(''));
   return `<section class="space-y-2 rounded border bg-white p-3"><h3 class="text-sm font-bold">${E(o.orderNo)} · ${E(projectName(o.projectId))} · ${E(o.status)}</h3>${body}${filters.view==='completed'?dps(o).filter(done).map(d=>root.MovementApp?.sourceLink(d.code)||'').join(''):''}</section>`;
  }).join('')||'<p class="rounded border bg-white p-5 text-sm text-slate-500">Không có đơn phù hợp bộ lọc.</p>';
 }
 const crumbs=nav('Khách hàng','root')+(tracking.customer?' / '+nav(customerName(tracking.customer),'customer',tracking.customer):'')+(tracking.project?' / '+nav(projectName(tracking.project),'orders',tracking.customer,tracking.project):'');
 return `<section class="space-y-4"><div class="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-4">${select('station','Trạm',ctx.stations(),x=>x.id,x=>x.name)}${select('customer','Khách hàng',ctx.d.customers||[],x=>x.code,x=>x.name)}${select('project','Công trình',(ctx.d.projects||[]).filter(x=>!filters.customer||x.customerId===filters.customer),x=>x.code,x=>x.name)}<label class="text-xs font-semibold">Ngày giao<input type="date" data-dispatch-filter="date" value="${E(filters.date)}" class="mt-1 w-full rounded border p-2"></label><button type="button" data-dispatch-reset class="text-left text-xs underline">Xóa bộ lọc</button></div><nav aria-label="Phân cấp điều phối">${crumbs}</nav>${error&&!draft?`<p role="alert" class="rounded bg-red-50 p-3 text-sm text-red-700 whitespace-pre-line">${E(error)}</p>`:''}${notice&&!draft?`<p role="status" class="rounded bg-emerald-50 p-3 text-sm">${E(notice)}</p>`:''}${content}</section>`;
}
function refreshRoute(el){
 if(!draft)return;
 const summary=el.querySelector('[data-dispatch-route-summary]'),km=Math.round(draft.movementLegs.reduce((sum,l)=>sum+N(l.distanceKm),0)*100)/100,loaded=Math.round(draft.movementLegs.filter(l=>l.type==='loaded').reduce((sum,l)=>sum+N(l.distanceKm),0)*100)/100;
 if(summary)summary.innerHTML='Tổng km: <b>'+km+'</b> · Có tải: '+loaded+' km · Không tải: '+Math.round((km-loaded)*100)/100+' km';
 const address=el.querySelector('[data-dispatch-field="deliveryAddress"]');if(address)address.value=draft.deliveryAddress;
}
function bindWorkspace(el,ctx){
 el.querySelectorAll('[data-dispatch-filter]').forEach(x=>x.onchange=()=>{filters[x.dataset.dispatchFilter]=x.value;if(x.dataset.dispatchFilter==='customer')filters.project='';Object.assign(tracking,{customer:'',project:'',orders:false});ctx.render()});
 el.querySelectorAll('[data-dispatch-nav]').forEach(x=>x.onclick=()=>{Object.assign(tracking,{customer:x.dataset.customer||'',project:x.dataset.project||'',orders:x.dataset.dispatchNav==='orders'});if(x.dataset.view)filters.view=x.dataset.view;ctx.render()});
 el.querySelectorAll('[data-dispatch-view]').forEach(x=>x.onclick=()=>{filters.view=x.dataset.dispatchView;ctx.render()});
 el.querySelectorAll('[data-dispatch-reset]').forEach(x=>x.onclick=()=>{Object.assign(filters,{station:'',customer:'',project:'',date:'',view:'waiting'});Object.assign(tracking,{customer:'',project:'',orders:false});ctx.render()});
 el.querySelectorAll('[data-dispatch-action]').forEach(x=>x.onclick=()=>{if(x.dataset.dispatchAction==='schedule')return open(ctx,x.dataset.id,x.dataset.line);if(x.dataset.dispatchAction==='delivery')return ctx.openScreen('deliveries');return act(ctx,x.dataset.dispatchAction,x.dataset.id)});
 el.querySelectorAll('[data-dispatch-close]').forEach(x=>x.onclick=()=>{if(!busy){draft=null;ctx.render()}});
 el.querySelectorAll('[data-dispatch-field]').forEach(x=>{const change=()=>{if(!draft||busy)return;const key=x.dataset.dispatchField;if(key==='slipNumberDisplay')return;draft.requestId=requestId();if(key==='orderNo'){const o=(ctx.d.orders||[]).find(o=>o.orderNo===x.value);if(o){draft=resetTrip(ctx,U().normalizeOrder(o,ctx.db()));reserveNumber(ctx)}}else{draft[key]=x.value;if(key==='stationId'){const old=draft.from;draft.truckId='';const station=ctx.stations().find(s=>s.id===x.value);draft.from=station?.address||station?.name||x.value;draft.movementLegs[0].from=draft.from;if(draft.movementLegs[1]?.to===old)draft.movementLegs[1].to=draft.from}if(key==='deliveryAddress')draft.movementLegs[0].to=x.value;if(key==='from')draft.movementLegs[0].from=x.value}error='';if(['orderNo','stationId','truckId','orderLineId'].includes(key))ctx.render();else refreshRoute(el)};x.onchange=change;if(['quantity','deliveryAddress','from'].includes(x.dataset.dispatchField))x.oninput=change;});
 el.querySelectorAll('[data-dispatch-leg]').forEach(x=>{const change=()=>{if(!draft||busy)return;const index=Number(x.dataset.dispatchLeg),key=x.dataset.key;draft.requestId=requestId();draft.movementLegs[index][key]=x.value;if(key==='to'&&index===0)draft.deliveryAddress=x.value;if(key==='from'&&index===0)draft.from=x.value;if(key==='distanceKm'&&index===draft.movementLegs.length-1)draft.returnKmEdited=true;if(key==='distanceKm'&&index===0&&draft.movementLegs.length===2&&!draft.returnKmEdited){draft.movementLegs[1].distanceKm=x.value;const input=el.querySelector('[data-dispatch-leg="1"][data-key="distanceKm"]');if(input)input.value=x.value}refreshRoute(el)};x.onchange=change;if(x.dataset.key!=='type')x.oninput=change;});
 el.querySelectorAll('[data-dispatch-add-stop]').forEach(x=>x.onclick=()=>{if(!draft||busy)return;draft.movementLegs.push({from:draft.movementLegs.at(-1).to,to:'',distanceKm:'',type:'empty'});draft.requestId=requestId();ctx.render()});
 el.querySelectorAll('[data-dispatch-remove-stop]').forEach(x=>x.onclick=()=>{if(!draft||busy)return;draft.movementLegs.splice(Number(x.dataset.dispatchRemoveStop),1);draft.requestId=requestId();ctx.render()});
 const form=el.querySelector('[data-vehicle-dispatch]');if(form)form.onsubmit=e=>{e.preventDefault();return submit(ctx)};
}
root.SalesDispatchUI={open,renderModal,renderTracking,bindWorkspace};
})(typeof window!=='undefined'?window:globalThis);
