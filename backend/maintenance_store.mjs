import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { migrateEquipmentReferences } from './equipment_reference_migration.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const databaseDir = join(root, '..', 'database');
const entities = [
  ['plans','maintenance_plans'],['boms','maintenance_boms'],['baselines','maintenance_baselines'],
  ['readings','maintenance_readings'],['anomalies','maintenance_anomalies'],
  ['workOrders','maintenance_work_orders'],['repairRequests','maintenance_repair_requests'],['paymentRequests','procurement_payment_requests'],
  ['tires','maintenance_tires'],['tireEvents','maintenance_tire_events'],
  ['alerts','maintenance_alerts'],['audit','maintenance_audit_logs']
];

export function openMaintenanceStore(filename) {
  const database = new DatabaseSync(filename);
  database.exec(readFileSync(join(databaseDir,'maintenance_schema.sql'),'utf8'));
  const metaGet = database.prepare('SELECT value FROM maintenance_meta WHERE key = ?');
  const metaSet = database.prepare('INSERT INTO maintenance_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const revision = () => Number(metaGet.get('revision')?.value || 0);
  const statements = new Map(entities.map(([key,table])=>[key,database.prepare(`INSERT INTO ${table}(id,asset_id,${key==='boms'||key==='baselines'||key==='workOrders'?'plan_id,':''}${key==='tireEvents'?'tire_id,':''}station_id,status,event_date,created_at,updated_at,created_by,deleted_at,payload_json) VALUES(?,? ,${key==='boms'||key==='baselines'||key==='workOrders'?'?,':''}${key==='tireEvents'?'?,':''}?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET asset_id=excluded.asset_id,${key==='boms'||key==='baselines'||key==='workOrders'?'plan_id=excluded.plan_id,':''}${key==='tireEvents'?'tire_id=excluded.tire_id,':''}station_id=excluded.station_id,status=excluded.status,event_date=excluded.event_date,updated_at=excluded.updated_at,deleted_at=excluded.deleted_at,payload_json=excluded.payload_json`)]));
  const assetUpsert = database.prepare('INSERT INTO maintenance_equipment_ref(id,station_id,equipment_type,name,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET station_id=excluded.station_id,equipment_type=excluded.equipment_type,name=excluded.name,updated_at=excluded.updated_at');
  function read() {
    const rev = revision();if(!rev)return {revision:0,state:null};
    const state={...JSON.parse(metaGet.get('stateMetadata')?.value || '{}'),version:2};
    for(const [key,table] of entities) state[key]=database.prepare(`SELECT payload_json FROM ${table} ORDER BY rowid`).all().map(row=>JSON.parse(row.payload_json));
    state.settings=JSON.parse(metaGet.get('settings')?.value || '{}');
    state.legacyLogs=JSON.parse(metaGet.get('legacyLogs')?.value || '[]');
    return {revision:rev,state};
  }
  function write(state,assets,baseRevision) {
    if(state?.version!==2 || !Array.isArray(assets))throw new Error('Dữ liệu bảo dưỡng v2 không hợp lệ.');
    database.exec('BEGIN IMMEDIATE');
    try {
      const old=revision();if(Number(baseRevision)!==old){const error=new Error('Dữ liệu máy chủ đã thay đổi. Cần đối soát trước khi ghi.');error.code='CONFLICT';throw error;}
      const now=new Date().toISOString();
      for(const item of assets) if(item?.id) assetUpsert.run(String(item.id),item.stationId||null,item.type||null,item.plate||item.name||null,now);
      migrateEquipmentReferences(database,assets);
      for(const [key] of entities) {
        if(!Array.isArray(state[key]))throw new Error(`Thiếu danh sách ${key}.`);
        const incomingIds=new Set(state[key].map(row=>row?.id).filter(Boolean));
        for(const row of state[key]) {
          if(!row?.id)throw new Error(`${key} thiếu id.`);
          const args=[row.id,row.assetId||null];
          if(['boms','baselines','workOrders'].includes(key))args.push(row.planId||null);
          if(key==='tireEvents')args.push(row.tireId||null);
          args.push(row.stationId||null,row.status||null,(row.date||row.lastDate||row.createdAt||'').slice(0,10)||null,row.createdAt||now,row.updatedAt||now,row.createdBy||'Không rõ',row.deletedAt||null,JSON.stringify(row));
          statements.get(key).run(...args);
        }
        if(key!=='audit') {
          const table=entities.find(([name])=>name===key)[1];
          const oldRows=database.prepare(`SELECT id,payload_json FROM ${table} WHERE deleted_at IS NULL`).all();
          const softDelete=database.prepare(`UPDATE ${table} SET deleted_at=?,updated_at=?,payload_json=? WHERE id=?`);
          for(const old of oldRows)if(!incomingIds.has(old.id)){
            const payload=JSON.parse(old.payload_json);payload.deletedAt=now;payload.updatedAt=now;
            softDelete.run(now,now,JSON.stringify(payload),old.id);
          }
        }
      }
      metaSet.run('settings',JSON.stringify(state.settings||{}));
      metaSet.run('legacyLogs',JSON.stringify(state.legacyLogs||[]));
      // Persist non-table metadata as well as collections (migration/reset markers included).
      const tableKeys=new Set(entities.map(([key])=>key));
      metaSet.run('stateMetadata',JSON.stringify(Object.fromEntries(Object.entries(state).filter(([key])=>!tableKeys.has(key)&&!['settings','legacyLogs'].includes(key)))));
      metaSet.run('revision',String(old+1));
      database.exec('COMMIT');return {revision:old+1};
    } catch(error){database.exec('ROLLBACK');throw error;}
  }
  function listEquipment(page=1,limit=25,station='ALL') {
    const safePage=Math.max(1,Math.floor(Number(page)||1)),safeLimit=Math.min(100,Math.max(1,Math.floor(Number(limit)||25)));
    const where=station==='ALL'?'':' WHERE station_id = ?';
    const args=station==='ALL'?[]:[station];
    const total=database.prepare(`SELECT COUNT(*) AS total FROM maintenance_equipment_ref${where}`).get(...args).total;
    const items=database.prepare(`SELECT id,station_id AS stationId,equipment_type AS type,name FROM maintenance_equipment_ref${where} ORDER BY id LIMIT ? OFFSET ?`).all(...args,safeLimit,(safePage-1)*safeLimit);
    return {items,total,page:safePage,limit:safeLimit};
  }
  function close(){database.close();}
  return {read,write,listEquipment,revision,close};
}
