import EquipmentCodes from '../frontend/equipment_codes.js';

// Called within the caller's SQLite transaction, after inserting the new references.
export function migrateEquipmentReferences(database,assets){
  const version=database.prepare("SELECT value FROM maintenance_meta WHERE key='equipment_identifier_version'").get();
  if(version&&assets.some(a=>!/^([XM])\d{5}$/.test(a.id||'')))throw Error('Máy chủ đã dùng mã thiết bị mới. Tải lại ứng dụng trước khi đồng bộ.');
  const changed=assets.filter(a=>a.legacyAssetId&&a.legacyAssetId!==a.id);
  if(!changed.length)return;
  const codes=EquipmentCodes.create(assets),map=new Map(changed.map(a=>[a.legacyAssetId,a.id]));
  const tables=database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name).filter(name=>/^[a-z_]+$/.test(name)&&name!=='maintenance_equipment_ref');
  for(const table of tables){const columns=new Set(database.prepare(`PRAGMA table_info(${table})`).all().map(c=>c.name));if(!columns.has('asset_id')||!columns.has('payload_json')||!columns.has('id'))continue;
    const update=database.prepare(`UPDATE ${table} SET asset_id=?,payload_json=? WHERE id=?`);
    for(const row of database.prepare(`SELECT id,asset_id,payload_json FROM ${table}`).all()){const value=JSON.parse(row.payload_json),converted=codes.remap(value),payload=JSON.stringify(converted),id=map.get(row.asset_id)||row.asset_id;if(id!==row.asset_id||payload!==row.payload_json)update.run(id,payload,row.id)}
  }
  const updateMeta=database.prepare('UPDATE maintenance_meta SET value=? WHERE key=?');for(const row of database.prepare("SELECT key,value FROM maintenance_meta WHERE key IN ('stateMetadata','legacyLogs')").all())updateMeta.run(JSON.stringify(codes.remap(JSON.parse(row.value))),row.key);
  const remove=database.prepare('DELETE FROM maintenance_equipment_ref WHERE id=?');for(const old of map.keys())remove.run(old);
  database.prepare("INSERT INTO maintenance_meta(key,value) VALUES('equipment_identifier_version','1') ON CONFLICT(key) DO UPDATE SET value='1'").run();
}
