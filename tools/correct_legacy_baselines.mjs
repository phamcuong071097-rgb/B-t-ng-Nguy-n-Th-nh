import { readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { DatabaseSync,backup } from 'node:sqlite';
import { openMaintenanceStore } from '../backend/maintenance_store.mjs';
const source=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')),saved=source.current;
if(saved?.version!==2||saved.maintenanceTrackingResetVersion!==1)throw Error('Thiếu bản gốc và marker bỏ mốc.');
const store=openMaintenanceStore('database/erp.sqlite');
try{
 const current=store.read(),state=current.state,ignored=new Set(state.maintenanceTrackingReset?.baselineIds||[]),corrections=[];
 for(const old of saved.baselines||[]){
  if(!old.deletedAt||!/^legacy-baseline-/.test(old.id))continue;
  const row=state.baselines.find(r=>r.id===old.id);
  if(!row||row.manualAnchor||ignored.has(row.id))continue;
  if(['assetId','planId','lastDate','lastKm','lastHours'].some(k=>(row[k]??null)!==(old[k]??null)))throw Error('Mốc '+old.id+' đã được sửa; cần đối chiếu.');
  ignored.add(row.id);corrections.push({id:row.id,assetId:row.assetId,lastDate:row.lastDate,lastHours:row.lastHours,originalDeletedAt:old.deletedAt});
 }
 if(!corrections.length){console.log('No corrections needed.');process.exitCode=0}
 else{
  const folder='backups/baseline-correction-'+new Date().toISOString().replace(/[:.]/g,'-');mkdirSync(folder,{recursive:true});
  const snapshot=new DatabaseSync('database/erp.sqlite',{readOnly:true});try{await backup(snapshot,folder+'/erp.sqlite')}finally{snapshot.close()}
  writeFileSync(folder+'/before.json',JSON.stringify(current));
  state.maintenanceTrackingReset={...state.maintenanceTrackingReset,baselineIds:[...ignored]};
  state.audit.unshift({id:'baseline-correction-'+Date.now(),entity:'maintenanceTracking',action:'excludeRestoredLegacyBaselines',createdAt:new Date().toISOString(),createdBy:'Local data correction',after:corrections});
  const assets=[];for(let p=1;;p++){const r=store.listEquipment(p,100);assets.push(...r.items);if(p*100>=r.total)break}
  const result=store.write(state,assets,current.revision);writeFileSync(folder+'/report.json',JSON.stringify({corrections,...result},null,2));console.log(JSON.stringify({corrections,...result,backup:folder},null,2));
 }
}finally{store.close()}
