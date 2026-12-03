// Local recovery: union saved records with live SQLite; preserve current data on ties.
import { readFileSync,writeFileSync,mkdirSync,copyFileSync } from 'node:fs';
import { resolve,dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync,backup } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { openMaintenanceStore } from '../backend/maintenance_store.mjs';
import { openFuelStore } from '../backend/fuel_store.mjs';
import { loadBootstrap } from '../backend/bootstrap.mjs';
import Codes from '../frontend/equipment_codes.js';
import Core from '../frontend/maintenance_core.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),source=resolve(process.argv[2]||'');
if(!process.argv[2])throw Error('Specify the saved reconciliation JSON.');
const apply=process.argv.includes('--apply'),doc=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''));
const saved=doc.current||doc.payload?.maintenance||doc;
if(saved.version!==2||!Array.isArray(saved.repairRequests))throw Error('Not a maintenance v2 recovery source.');
const filename=join(root,'database/erp.sqlite'),data=loadBootstrap(join(root,'database/bootstrap.cjs'));
const originalData=structuredClone(data),browserArg=process.argv.indexOf('--browser'),storage={};
if(browserArg>=0){
 const browser=JSON.parse(readFileSync(resolve(process.argv[browserArg+1]),'utf8'));
 for(const r of browser.records.sort((a,b)=>a.sequence-b.sequence))if(r.origin==='file://'){if(r.live&&r.value!==null)storage[r.key]=r.value;else delete storage[r.key]}
 const master=JSON.parse(storage.beton_equipment_master_v1||'null');
 if(!Array.isArray(master)||master.length<100)throw Error('Recovery equipment catalog is missing.');
 const byId=new Map(data.equipment.map(r=>[r.id,r]));for(const row of master)byId.set(row.id,row);data.equipment=[...byId.values()];
 for(const [key,storageKey] of [['stations','beton_station_master_v1']])if(storage[storageKey])data[key]=JSON.parse(storage[storageKey]);
 const operations=JSON.parse(storage.beton_equipment_operations_v1||'{}');
 for(const key of ['documents','legalRecords','dailyLogs'])if(Array.isArray(operations[key])){const identity=r=>r.id||JSON.stringify(r),rows=new Map((data[key]||[]).map(r=>[identity(r), r]));for(const r of operations[key])rows.set(identity(r),r);data[key]=[...rows.values()]}
}
const store=openMaintenanceStore(filename),current=store.read();
const fuel=openFuelStore(filename),currentFuel=fuel.read();
try{
 const numbering=Codes.create(data.equipment),incoming=numbering.maintenance(saved,current.state||{});
 const merged=Core.mergeStates(current.state||{version:2},incoming);
 const state={...incoming,...current.state,...merged.state};
 const recoveredFuel=numbering.remap(JSON.parse(storage.beton_fuel_v1||'{"version":1}'));
 const fuelState={version:1};
 for(const key of ['norms','issues','readings','anomalies','audit']){
  const rows=new Map((recoveredFuel[key]||[]).map(r=>[r.id,r]));
  for(const row of currentFuel.state[key]||[]){const prior=rows.get(row.id);if(!prior||String(row.updatedAt||row.createdAt||'')>=String(prior.updatedAt||prior.createdAt||''))rows.set(row.id,row)}
  fuelState[key]=[...rows.values()];
 }
 state.acceptanceSequence=Math.max(Number(incoming.acceptanceSequence)||0,Number(current.state?.acceptanceSequence)||0);
 state.identifierVersion=1;
 const assets=[...data.equipment],assetIds=new Set(assets.map(a=>a.id));
 for(let page=1;;page++){const r=store.listEquipment(page,100);for(const a of r.items)if(!assetIds.has(a.id)){assetIds.add(a.id);assets.push(a)}if(page*100>=r.total)break}
 const missing=[...new Set(Object.values(state).filter(Array.isArray).flat().map(r=>r?.assetId).filter(id=>id&&!assetIds.has(id)))];
 if(missing.length)throw Error('Unknown equipment IDs require review: '+missing.join(','));
 const counts=s=>Object.fromEntries(Object.entries(s||{}).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]));
 const report={source:source.split(/[\\/]/).at(-1),sha256:createHash('sha256').update(readFileSync(source)).digest('hex'),baseRevision:current.revision,duplicates:merged.duplicates,conflicts:merged.conflicts,before:counts(current.state),after:counts(state),equipment:data.equipment.length,documents:data.documents?.length,legalRecords:data.legalRecords?.length,fuelBefore:counts(currentFuel.state),fuelAfter:counts(fuelState),applied:false};
 if(apply){
  const folder=join(root,'backups','recovery-'+new Date().toISOString().replace(/[:.]/g,'-'));mkdirSync(folder,{recursive:true});
  for(const name of ['erp.sqlite','auth.sqlite']){const db=new DatabaseSync(join(root,'database',name),{readOnly:true});try{await backup(db,join(folder,name))}finally{db.close()}}
  copyFileSync(source,join(folder,'source-reconciliation.json'));copyFileSync(join(root,'database/bootstrap.cjs'),join(folder,'bootstrap.cjs'));
  if(browserArg>=0)copyFileSync(resolve(process.argv[browserArg+1]),join(folder,'browser-app-storage.json'));
  writeFileSync(join(folder,'before-maintenance.json'),JSON.stringify(current));
  // Validate all foreign keys and transactions on a copy before touching live rows.
  copyFileSync(join(folder,'erp.sqlite'),join(folder,'validated.sqlite'));
  const trial=openMaintenanceStore(join(folder,'validated.sqlite'));try{trial.write(state,assets,current.revision)}finally{trial.close()}
  const fuelTrial=openFuelStore(join(folder,'validated.sqlite'));try{fuelTrial.write(fuelState,assets,currentFuel.revision)}finally{fuelTrial.close()}
  const check=new DatabaseSync(join(folder,'validated.sqlite'),{readOnly:true});try{if(check.prepare('PRAGMA foreign_key_check').all().length)throw Error('Recovery has broken foreign keys.');if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Recovery integrity check failed.')}finally{check.close()}
  state.audit.push({id:'recovery-'+Date.now(),action:'restoreLegacySnapshot',date:new Date().toISOString().slice(0,10),createdAt:new Date().toISOString(),createdBy:'Local recovery',source:report.source,sha256:report.sha256});
  const result=store.write(state,assets,current.revision);fuel.write(fuelState,assets,currentFuel.revision);report.applied=true;report.revision=result.revision;report.backupFolder=folder;report.after=counts(store.read().state);
  // Keep the source file's historical aliases; loadBootstrap canonicalizes these for HTTP.
  const aliases=new Map(data.equipment.filter(r=>r.legacyAssetId).map(r=>[r.id,r.legacyAssetId]));
  const legacy=value=>typeof value==='string'?aliases.get(value)||value:Array.isArray(value)?value.map(legacy):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[aliases.get(k)||k,legacy(v)])):value;
  writeFileSync(join(root,'database/bootstrap.cjs'),'window.ERP_DB = '+JSON.stringify(legacy(data),null,2)+';\n');
  const allowed=new Set(['beton_equipment_master_v1','beton_equipment_operations_v1','beton_legal_records_v1','beton_legal_appointments','beton_legal_history','beton_purchase_orders','beton_asset_maintenance_boms','beton_maintenance_logs','beton_fleet_cache','beton_fleet_cache_v2','beton_machines_cache','beton_station_master_v1','beton_stations_cache','beton_admin_plants_v1','beton_sales_module_v2','beton_fuel_v1']);
  const recoveredStorage=Object.fromEntries(Object.entries(storage).filter(([k])=>allowed.has(k)));
  recoveredStorage.beton_equipment_master_v1=JSON.stringify(data.equipment);recoveredStorage.beton_fuel_v1=JSON.stringify(fuelState);
  const baseStorage={beton_equipment_master_v1:JSON.stringify(originalData.equipment),beton_station_master_v1:JSON.stringify(originalData.stations)};
  const recovery={id:folder.split(/[\\/]/).at(-1),storage:recoveredStorage,baseStorage};
  writeFileSync(join(root,'database/recovered_browser_storage.json'),JSON.stringify(recovery));
  report.restoredCacheKeys=Object.keys(recoveredStorage);
  writeFileSync(join(folder,'recovery-report.json'),JSON.stringify(report,null,2));
 }
 console.log(JSON.stringify(report,null,2));
}finally{fuel.close();store.close()}
