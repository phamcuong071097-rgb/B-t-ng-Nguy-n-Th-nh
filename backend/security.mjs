import { createHash, randomUUID } from 'node:crypto';

export const ADMIN='Quản trị hệ thống';
export const ROLES=[ADMIN,'Giám Đốc Trạm','Điều Độ Trạm','Kế Toán Trạm','Kỹ thuật bảo trì','Lái Xe'];
export const MODULES=['reports','sales','inventory','procurement','finance','hr','equipment','maintenance','fuel','movements','admin'];
export const ACTIONS=['view','create','edit','approve'];
export const isAdmin=user=>user?.role===ADMIN&&user.stationScope==='ALL';
export function defaults(role,module){
  const p={view:false,create:false,edit:false,approve:false};
  if(role===ADMIN)return Object.fromEntries(ACTIONS.map(a=>[a,true]));
  if(module==='admin')return p;
  const access={
    'Giám Đốc Trạm':['movements','equipment','maintenance','fuel','reports'],
    'Điều Độ Trạm':['movements','sales','inventory','equipment'],
    'Kế Toán Trạm':['finance','inventory','procurement'],
    'Kỹ thuật bảo trì':['movements','equipment','maintenance','fuel'],
    'Lái Xe':['movements','equipment']
  };
  if(access[role]?.includes(module))p.view=true;
  if(role==='Giám Đốc Trạm'&&['equipment','maintenance','fuel','movements'].includes(module))p.create=p.edit=p.approve=true;
  if(role==='Điều Độ Trạm'&&['sales','inventory','movements'].includes(module))p.create=p.edit=true;
  if(role==='Kế Toán Trạm'&&['finance','inventory','procurement'].includes(module))p.create=p.edit=p.approve=true;
  if(role==='Kỹ thuật bảo trì'&&['maintenance','fuel','movements'].includes(module))p.create=p.edit=true;
  return p;
}
export function permissions(user,overrides){
  return Object.fromEntries(MODULES.map(m=>[m,isAdmin(user)?defaults(ADMIN,m):m==='admin'?defaults('',m):{...defaults(user.role,m),...(overrides[`${m}|${user.role}`]||{})}]));
}
export function scopeList(scope){return scope==='ALL'?null:String(scope||'').split(',').filter(Boolean)}
export function inScope(user,station){const list=scopeList(user.stationScope);return list===null||list.includes(station)}
export function contextId(user,revision){return createHash('sha256').update(JSON.stringify([user.id,user.role,user.stationScope,revision])).digest('hex').slice(0,24)}
export class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
export function requirePermission(session,module,action='view'){
  if(!session?.ok)throw new HttpError(401,'Cần đăng nhập.');
  if(!session.permissions?.[module]?.view||!session.permissions[module][action])throw new HttpError(403,'Bạn không có quyền thực hiện thao tác này.');
}
export function scopedState(state,user,refs){
  if(!state)return null;
  const stations=new Map(refs.map(r=>[r.id,r.stationId]));
  return Object.fromEntries(Object.entries(state).map(([k,v])=>[k,Array.isArray(v)?v.filter(r=>inScope(user,r.stationId||stations.get(r.assetId))||(!r.assetId&&!r.stationId&&['plans','boms','audit'].includes(k)&&user.stationScope==='ALL')):v]));
}
export function prepareWrite(payload,old,user,policy,refs,module){
  if(!old)old={version:2,settings:{},legacyLogs:[],plans:[],boms:[],baselines:[],readings:[],anomalies:[],workOrders:[],repairRequests:[],paymentRequests:[],tires:[],tireEvents:[],alerts:[],audit:[]};
  if(payload?.state?.version!==old.version||!Array.isArray(payload.assets))throw new HttpError(400,'Dữ liệu không hợp lệ.');
  const requireAction=action=>{if(!policy[module]?.view||!policy[module][action])throw new HttpError(403,'Thiếu quyền '+action+' cho phân hệ này.');};
  const known=new Map(refs.map(r=>[r.id,r.stationId])), assets=[];
  for(const item of payload.assets){
    if(!item?.id||!item.stationId||!inScope(user,item.stationId))throw new HttpError(403,'Thiết bị nằm ngoài phạm vi trạm.');
    if(known.has(item.id)&&known.get(item.id)!==item.stationId)throw new HttpError(403,'Không được thay trạm thiết bị qua gói đồng bộ.');
    if(!known.has(item.id))requireAction('create');
    known.set(item.id,item.stationId);assets.push(item);
  }
  const result={...old};
  for(const key of ['identifierVersion','legacyBomImports','legacyBomImportVersion'])if(payload.state[key]!==undefined&&old[key]===undefined){requireAction('edit');result[key]=payload.state[key]}
  for(const [key,rows] of Object.entries(old)){
    if(!Array.isArray(rows)){if(JSON.stringify(payload.state[key])!==JSON.stringify(rows)){requireAction('edit');if(key==='settings'&&!isAdmin(user))throw new HttpError(403,'Cấu hình dùng chung chỉ do Quản trị hệ thống thay đổi.');result[key]=payload.state[key]}continue;}
    if(key==='audit')continue;
    const incoming=payload.state[key];if(!Array.isArray(incoming))throw new HttpError(400,'Thiếu danh sách '+key);
    const previous=new Map(rows.map(r=>[r.id,r])),seen=new Set(),merged=[];
    const allowed=r=>inScope(user,r.stationId||known.get(r.assetId));
    for(const row of incoming){
      if(!row?.id||seen.has(row.id))throw new HttpError(400,'Mã dòng trống hoặc trùng.');seen.add(row.id);
      const prior=previous.get(row.id);
      if(!allowed(row)||prior&&!allowed(prior))throw new HttpError(403,'Chứng từ ngoài phạm vi trạm.');
      if(row.assetId&&(!known.has(row.assetId)||row.stationId&&known.get(row.assetId)!==row.stationId))throw new HttpError(403,'Thiết bị và trạm không khớp.');
      if(JSON.stringify(row)!==JSON.stringify(prior)){
        requireAction(prior?'edit':'create');
        if(['approvedBy','approvedAt','approved','approvalStatus','quoteApprovedBy','quoteApprovedAt','acceptedAt','acceptanceData'].some(k=>JSON.stringify(row[k])!==JSON.stringify(prior?.[k])))requireAction('approve');
        if((prior?.status!==row.status&&/đã duyệt|garage|duyệt bg|hoàn thành|hoàn tất|nghiệm thu/i.test(row.status||''))||JSON.stringify(row.approval)!==JSON.stringify(prior?.approval)||JSON.stringify(row.acceptance)!==JSON.stringify(prior?.acceptance))requireAction('approve');
        merged.push({...row,createdBy:prior?.createdBy||user.username,createdAt:prior?.createdAt||new Date().toISOString(),updatedBy:user.username,updatedAt:new Date().toISOString()});
      }else merged.push(prior);
    }
    for(const row of rows)if(!seen.has(row.id)){if(allowed(row)){requireAction('edit');if(/đã duyệt|garage|hoàn thành|hoàn tất|nghiệm thu/i.test(row.status||''))requireAction('approve')}else merged.push(row)}
    result[key]=merged;
  }
  result.audit=[...(old.audit||[]),{id:'SERVER-'+randomUUID(),entity:module,action:'sync',createdBy:user.username,createdAt:new Date().toISOString(),eventDate:new Date().toISOString().slice(0,10)}];
  return{state:result,assets};
}
