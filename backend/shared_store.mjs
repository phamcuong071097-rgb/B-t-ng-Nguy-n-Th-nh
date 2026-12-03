import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import keys from '../frontend/shared_keys.js';
import { HttpError,isAdmin,inScope,requirePermission } from './security.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=v=>JSON.parse(JSON.stringify(v));
const identity=r=>String(r?.id||r?.code||r?.slipNo||(r?.whCode&&r?.matId?JSON.stringify([r.whCode,r.matId]):r?.grade&&(r?.materialId||r?.matId)?JSON.stringify([r.stationId||'',r.grade,r.materialId||r.matId]):JSON.stringify(r)));
const approvedStatus=/đã duyệt|phê duyệt|từ chối|hoàn thành|nghiệm thu|approved|rejected|completed/i;
const approvalFields=['approval','approvedBy','approvedAt','rejectedBy','rejectedAt','rejectionReason','acceptance','acceptedAt'];
export function openSharedStore(filename,seed={}){
 const db=new DatabaseSync(filename);db.exec(`PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS app_shared_state(key TEXT PRIMARY KEY,value_json TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL,updated_by TEXT NOT NULL);CREATE TABLE IF NOT EXISTS app_shared_audit(id TEXT PRIMARY KEY,key TEXT NOT NULL,revision INTEGER NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL);`);
 for(const[k,text]of Object.entries(seed))if(keys[k])db.prepare('INSERT OR IGNORE INTO app_shared_state VALUES(?,?,1,?,?)').run(k,typeof text==='string'?JSON.stringify(JSON.parse(text)):JSON.stringify(text),new Date().toISOString(),'Recovered data');
 const read=key=>{const r=db.prepare('SELECT * FROM app_shared_state WHERE key=?').get(key);return r?{value:JSON.parse(r.value_json),revision:r.revision}:{value:null,revision:0}};
 function overlay(base){
  const out={...base},master=read('beton_equipment_master_v1').value,stations=read('beton_station_master_v1').value,ops=read('beton_equipment_operations_v1').value,sales=read('beton_sales_module_v2').value;
  for(const[key,config]of Object.entries(keys))if(config.dataset){const value=read(key).value;if(value!==null)out[config.dataset]=value}
  if(Array.isArray(master))out.equipment=master;if(Array.isArray(stations))out.stations=stations;
  if(ops)for(const k of ['documents','legalRecords','dailyLogs'])if(Array.isArray(ops[k]))out[k]=ops[k];
  const legal=read('beton_legal_records_v1').value;if(Array.isArray(legal))out.legalRecords=legal;
  if(sales)for(const k of ['customers','projects','contracts','priceList','orders','reconciliation','deliveries','quotes','dispatches','invoiceRequests'])if(Array.isArray(sales[k]))out[k]=sales[k];
  return out;
 }
 function scopeTools(session,data,config){
  const assets=new Map((data.equipment||[]).map(r=>[r.id,r.stationId]));
  const station=row=>config.kind==='stations'?row.id:row.assetId||row.equipmentId?assets.get(row.assetId||row.equipmentId):config.kind==='assets'?assets.get(row.id)||row.stationId:row.stationId||row.plantId||row.stationCode;
  const allowed=row=>session.user.stationScope==='ALL'||inScope(session.user,station(row));
  return{assets,station,allowed};
 }
 function visible(value,session,data,config){
  if(value===null)return null;
  if(session.user.stationScope==='ALL'||config.kind==='catalog')return copy(value);
  const {allowed,assets}=scopeTools(session,data,config);
  if(Array.isArray(value))return value.filter(allowed);
  if(config.kind==='assetMap')return Object.fromEntries(Object.entries(value).filter(([id])=>inScope(session.user,assets.get(id))));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,Array.isArray(v)?v.filter(allowed):k==='version'?v:{}]));
  return null;
 }
 function snapshot(session,data){
  const out={};for(const key of Object.keys(keys))if(session.permissions[keys[key].module]?.view){const r=read(key);out[key]={...r,value:visible(r.value,session,data,keys[key])}}
  return out;
 }
 function write(key,payload,session,data,inTransaction=false){
  const config=keys[key];if(!config)throw new HttpError(404,'Khóa dữ liệu không được hỗ trợ.');requirePermission(session,config.module);
  if(config.adminWrite&&!isAdmin(session.user))throw new HttpError(403,'Cấu hình chung chỉ dành cho quản trị hệ thống.');
  if(config.kind==='catalog'&&session.user.stationScope!=='ALL')throw new HttpError(403,'Danh mục dùng chung cần phạm vi ALL.');
  if(payload?.value===undefined||payload.value===null||typeof payload.value!=='object')throw new HttpError(400,'Dữ liệu phải là danh sách hoặc đối tượng JSON.');
  const size=Buffer.byteLength(JSON.stringify(payload.value));if(size>8*1024*1024)throw new HttpError(413,'Dữ liệu vượt giới hạn.');
  if(!inTransaction)db.exec('BEGIN IMMEDIATE');try{
   const old=read(key);if(Number(payload.baseRevision)!==old.revision){const current=visible(old.value,session,data,config);if(same(current,payload.value)){if(!inTransaction)db.exec('COMMIT');return{value:current,revision:old.revision}}throw new HttpError(409,'Dữ liệu máy chủ đã thay đổi. Bản trên máy được giữ lại để đối chiếu.');}
   const {allowed,assets}=scopeTools(session,data,config),policy=session.permissions[config.module];
   const need=a=>{if(!policy[a])throw new HttpError(403,'Thiếu quyền '+a+' cho phân hệ này.');};
   function rows(before=[],incoming=[]){
    if(!Array.isArray(incoming)||incoming.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw new HttpError(400,'Danh sách bản ghi không hợp lệ.');
    const prior=new Map(before.map(r=>[identity(r),r])),seen=new Set(),result=[];
    for(const row of incoming){const id=identity(row),prev=prior.get(id);if(seen.has(id))throw new HttpError(400,'Trùng mã bản ghi.');seen.add(id);
     if(!allowed(row)||prev&&!allowed(prev))throw new HttpError(403,'Bản ghi nằm ngoài phạm vi trạm.');
     if(config.kind==='assets'&&assets.has(row.id)&&row.stationId!==assets.get(row.id)&&!isAdmin(session.user))throw new HttpError(403,'Chuyển trạm thiết bị cần quản trị hệ thống.');
     if(!same(prev,row)){need(prev?'edit':'create');if((prev?.status!==row.status&&approvedStatus.test(row.status||''))||approvalFields.some(k=>!same(prev?.[k],row[k])))need('approve')}
     result.push(row);
    }
    for(const row of before)if(!seen.has(identity(row))){if(allowed(row)){need('edit');if(approvedStatus.test(row.status||''))need('approve')}else result.push(row)}
    return result;
   }
   let value;
   if(Array.isArray(payload.value))value=rows(Array.isArray(old.value)?old.value:[],payload.value);
   else if(config.kind==='assetMap'){
    value={...(old.value||{})};for(const[id,v]of Object.entries(payload.value)){if(!inScope(session.user,assets.get(id)))throw new HttpError(403,'BOM ngoài phạm vi trạm.');if(!same(value[id],v))need(value[id]?'edit':'create');value[id]=v}
    for(const id of Object.keys(value))if(!(id in payload.value)&&inScope(session.user,assets.get(id))){need('edit');delete value[id]}
   }else{
    value={...(old.value||{})};for(const[k,v]of Object.entries(payload.value)){
     if(k==='audit'){if(isAdmin(session.user)&&Array.isArray(v))value[k]=v;continue;}
     if(config.kind==='operations'&&['maintPlans','repairOrders','equipmentCosts'].includes(k)&&!same(value[k],v)&&!session.permissions.maintenance?.edit)throw new HttpError(403,'Thiếu quyền bảo dưỡng.');
     if(Array.isArray(v))value[k]=rows(Array.isArray(value[k])?value[k]:[],v);
     else if(k==='version')value[k]=v;
     else if(!same(value[k],v)){if(!isAdmin(session.user)){if(v&&typeof v==='object'&&!Object.keys(v).length)continue;throw new HttpError(403,'Cấu hình chung cần quản trị hệ thống.');}need(old.revision?'edit':'create');value[k]=v}
    }
   }
   if(same(old.value,value)){if(!inTransaction)db.exec('COMMIT');return old}
   const revision=old.revision+1,now=new Date().toISOString();db.prepare('INSERT INTO app_shared_state VALUES(?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,revision=excluded.revision,updated_at=excluded.updated_at,updated_by=excluded.updated_by').run(key,JSON.stringify(value),revision,now,session.user.username);
   db.prepare('INSERT INTO app_shared_audit VALUES(?,?,?,?,?)').run(randomUUID(),key,revision,session.user.username,now);if(!inTransaction)db.exec('COMMIT');return{value:visible(value,session,data,config),revision};
  }catch(error){if(!inTransaction)db.exec('ROLLBACK');throw error}
 }
 function writeBatch(items,session,data){
  if(!Array.isArray(items)||!items.length||items.length>64||new Set(items.map(r=>r.key)).size!==items.length)throw new HttpError(400,'Lô đồng bộ không hợp lệ.');
  db.exec('BEGIN IMMEDIATE');let key;
  try{const result={};for(const item of items){key=item.key;result[key]=write(key,item,session,overlay(data),true)}db.exec('COMMIT');return result}catch(error){db.exec('ROLLBACK');error.key=key;throw error}
 }
 return{read,write,writeBatch,snapshot,overlay,close:()=>db.close()};
}
