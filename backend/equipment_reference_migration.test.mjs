import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {migrateEquipmentReferences} from './equipment_reference_migration.mjs';
test('SQLite đổi khóa tham chiếu cùng giao dịch cho bảo dưỡng và nhiên liệu, giữ tiền và chặn ứng dụng cũ',()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec(readFileSync(new URL('../database/maintenance_schema.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('../database/fuel_schema.sql',import.meta.url),'utf8'));
 const asset=db.prepare('INSERT INTO maintenance_equipment_ref(id,updated_at) VALUES(?,?)');asset.run('X001','now');asset.run('X00001','now');
 for(const table of ['maintenance_readings','fuel_readings']){const column=table==='fuel_readings'?'reading_date':'event_date';db.prepare(`INSERT INTO ${table}(id,asset_id,${column},created_at,updated_at,created_by,payload_json) VALUES(?,?,?,?,?,?,?)`).run('R','X001','2026-01-01','now','now','test',JSON.stringify({id:'R',assetId:'X001',cost:123,km:456}))}
 db.prepare('INSERT INTO maintenance_meta(key,value) VALUES(?,?)').run('legacyLogs',JSON.stringify([{assetId:'X001',cost:789}]));db.exec('BEGIN');migrateEquipmentReferences(db,[{id:'X00001',legacyAssetId:'X001',type:'Xe bồn'}]);db.exec('COMMIT');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM maintenance_equipment_ref').get().n,1);for(const table of ['maintenance_readings','fuel_readings']){const row=db.prepare(`SELECT asset_id,payload_json FROM ${table}`).get();assert.equal(row.asset_id,'X00001');assert.equal(JSON.parse(row.payload_json).cost,123);assert.equal(JSON.parse(row.payload_json).km,456)}assert.equal(JSON.parse(db.prepare("SELECT value FROM maintenance_meta WHERE key='legacyLogs'").get().value)[0].assetId,'X00001');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);assert.throws(()=>migrateEquipmentReferences(db,[{id:'X001'}]),/Tải lại ứng dụng/);
 }finally{db.close()}
});
test('lỗi chuyển khóa SQLite được hoàn tác cùng dữ liệu gốc',()=>{const db=new DatabaseSync(':memory:');try{db.exec(readFileSync(new URL('../database/maintenance_schema.sql',import.meta.url),'utf8'));db.prepare('INSERT INTO maintenance_equipment_ref(id,updated_at) VALUES(?,?)').run('X001','now');db.exec('BEGIN');assert.throws(()=>{db.prepare('INSERT INTO maintenance_equipment_ref(id,updated_at) VALUES(?,?)').run('X00001','now');migrateEquipmentReferences(db,[{id:'X00001',legacyAssetId:'X001',type:'Xe'}]);throw Error('simulate failure')});db.exec('ROLLBACK');assert.equal(db.prepare('SELECT id FROM maintenance_equipment_ref').get().id,'X001');assert.equal(db.prepare("SELECT value FROM maintenance_meta WHERE key='equipment_identifier_version'").get(),undefined)}finally{db.close()}});
