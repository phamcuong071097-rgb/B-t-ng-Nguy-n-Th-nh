import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { inScope,isAdmin } from './security.mjs';
import EquipmentCodes from '../frontend/equipment_codes.js';

const groups={equipment:['equipment','legalRecords','documents','dailyLogs'],maintenance:['maintPlans','repairOrders','equipmentCosts'],fuel:['fuelIssues'],sales:['customers','projects','contracts','priceList','orders','reconciliation','agreedPrices','deliveries'],inventory:['warehouses','suppliers','materials','mixDesigns','transfers','stocktakes','inventoryBalances','materialVariance','receiptSlips','issueSlips'],procurement:['suppliers'],finance:['bankAccounts','salesInvoices','purchaseInvoices','receipts','payments','cashflowPlans','arAging','apAging','cashflow3Months'],hr:['employees','outputRates','payroll'],reports:['ceoOverview','profitByStation','arAging','apAging','inventoryBalances','materialVariance','equipmentCosts']};
export function loadBootstrap(filename){const context={window:{}};runInNewContext(readFileSync(filename,'utf8'),context,{timeout:3000});const data=JSON.parse(JSON.stringify(context.window.ERP_DB||{})),codes=EquipmentCodes.create(data.equipment||[]);return Object.fromEntries(Object.entries(data).map(([key,value])=>[key,key==='equipment'?codes.equipment(value):codes.remap(value)]))}
export function bootstrapFor(data,session){
 const allowed=new Set(['stations','concreteGrades','equipmentDatasetVersion']);
 for(const[m,keys]of Object.entries(groups))if(session.permissions[m]?.view)for(const key of keys)allowed.add(key);
 const out={};
 for(const[key,value]of Object.entries(data)){
  if(!allowed.has(key)){out[key]=Array.isArray(value)?[]:typeof value==='object'?{}:null;continue;}
  if(Array.isArray(value))out[key]=value.filter(r=>session.user.stationScope==='ALL'||inScope(session.user,key==='stations'?r.id:r.stationId||r.plantId||r.stationCode)||['materials','concreteGrades','mixDesigns'].includes(key));
  else out[key]=session.user.stationScope==='ALL'?value:typeof value==='object'?{}:value;
 }
 if(!session.permissions.hr?.view&&(session.permissions.equipment?.view||session.permissions.maintenance?.view))out.employees=(data.employees||[]).filter(r=>inScope(session.user,r.stationId)).map(r=>({id:r.id,code:r.code,name:r.name,stationId:r.stationId,title:r.title||r.position||''}));
 return out;
}
