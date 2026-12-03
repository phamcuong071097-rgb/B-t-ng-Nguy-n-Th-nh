import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateEquipmentReferences } from './equipment_reference_migration.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const databaseDir = join(root, '..', 'database');
const entities = [
  ['norms', 'fuel_norms', 'effective_from'],
  ['issues', 'fuel_issues', 'issue_date'],
  ['readings', 'fuel_readings', 'reading_date'],
  ['anomalies', 'fuel_anomalies', 'event_date'],
  ['audit', 'fuel_audit_logs', 'event_date']
];

export function openFuelStore(filename) {
  const database = new DatabaseSync(filename);
  database.exec(readFileSync(join(databaseDir, 'maintenance_schema.sql'), 'utf8'));
  database.exec(readFileSync(join(databaseDir, 'fuel_schema.sql'), 'utf8'));
  const metaGet = database.prepare('SELECT value FROM fuel_meta WHERE key=?');
  const metaSet = database.prepare('INSERT INTO fuel_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const revision = () => Number(metaGet.get('revision')?.value || 0);
  const refUpsert = database.prepare('INSERT INTO maintenance_equipment_ref(id,station_id,equipment_type,name,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET station_id=excluded.station_id,equipment_type=excluded.equipment_type,name=excluded.name,updated_at=excluded.updated_at');
  const rowUpserts = new Map(entities.map(([key, table, dateColumn]) => [key, database.prepare(`INSERT INTO ${table}(id,asset_id,station_id,status,${dateColumn},created_at,updated_at,created_by,deleted_at,payload_json) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET asset_id=excluded.asset_id,station_id=excluded.station_id,status=excluded.status,${dateColumn}=excluded.${dateColumn},updated_at=excluded.updated_at,created_by=excluded.created_by,deleted_at=excluded.deleted_at,payload_json=excluded.payload_json`)]));
  function read() {
    const rev = revision();
    const state = { version: 1 };
    for (const [key, table] of entities) state[key] = database.prepare(`SELECT payload_json FROM ${table} ORDER BY rowid`).all().map(row => JSON.parse(row.payload_json));
    return { revision: rev, state };
  }
  function write(state, assets, baseRevision) {
    if (state?.version !== 1 || !Array.isArray(assets)) throw new Error('Dữ liệu nhiên liệu không hợp lệ.');
    const norms = (state.norms || []).filter(row => !row.deletedAt && row.status !== 'Đã hủy');
    for (let i = 0; i < norms.length; i++) {
      const row = norms[i];
      if (!row.assetId || !/^\d{4}-\d{2}-\d{2}$/.test(row.effectiveFrom || '') || !(Number(row.value) > 0)) throw new Error('Định mức cần thiết bị, ngày hiệu lực và giá trị lớn hơn 0.');
      for (let j = i + 1; j < norms.length; j++) {
        const other = norms[j];
        if (row.assetId !== other.assetId || row.unit !== other.unit) continue;
        const rowEnd = row.effectiveTo || '9999-12-31', otherEnd = other.effectiveTo || '9999-12-31';
        if (row.effectiveFrom <= otherEnd && other.effectiveFrom <= rowEnd) throw new Error(`Định mức của ${row.assetId} bị chồng lấn hiệu lực.`);
      }
    }
    database.exec('BEGIN IMMEDIATE');
    try {
      const old = revision();
      if (Number(baseRevision) !== old) { const error = new Error('Dữ liệu nhiên liệu trên máy chủ đã thay đổi. Cần đồng bộ trước khi ghi.'); error.code = 'CONFLICT'; throw error; }
      const now = new Date().toISOString();
      for (const item of assets) if (item?.id) refUpsert.run(String(item.id), item.stationId || null, item.type || null, item.plate || item.name || null, now);
      migrateEquipmentReferences(database,assets);
      for (const [key, table, dateColumn] of entities) {
        if (!Array.isArray(state[key])) throw new Error(`Thiếu danh sách ${key}.`);
        const incoming = new Set(state[key].map(row => row?.id).filter(Boolean));
        for (const row of state[key]) {
          if (!row?.id) throw new Error(`${key} thiếu mã bản ghi.`);
          const eventDate = row.effectiveFrom || row.date || row.eventDate || row.createdAt || '';
          rowUpserts.get(key).run(row.id, row.assetId || null, row.stationId || null, row.status || null, String(eventDate).slice(0, 10) || null,
            row.createdAt || now, row.updatedAt || now, row.createdBy || 'Không rõ', row.deletedAt || null, JSON.stringify(row));
        }
        if (key !== 'audit') {
          const oldRows = database.prepare(`SELECT id,payload_json FROM ${table} WHERE deleted_at IS NULL`).all();
          const softDelete = database.prepare(`UPDATE ${table} SET deleted_at=?,updated_at=?,payload_json=? WHERE id=?`);
          for (const oldRow of oldRows) if (!incoming.has(oldRow.id)) {
            const payload = JSON.parse(oldRow.payload_json); payload.deletedAt = now; payload.updatedAt = now;
            softDelete.run(now, now, JSON.stringify(payload), oldRow.id);
          }
        }
      }
      metaSet.run('revision', String(old + 1));
      database.exec('COMMIT');
      return { revision: old + 1 };
    } catch (error) { database.exec('ROLLBACK'); throw error; }
  }
  function listEquipment(page = 1, limit = 25, station = 'ALL') {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 25)));
    const where = station === 'ALL' ? '' : ' WHERE station_id=?';
    const args = station === 'ALL' ? [] : [station];
    const total = database.prepare(`SELECT COUNT(*) AS total FROM maintenance_equipment_ref${where}`).get(...args).total;
    const items = database.prepare(`SELECT id,station_id AS stationId,equipment_type AS type,name FROM maintenance_equipment_ref${where} ORDER BY id LIMIT ? OFFSET ?`).all(...args, safeLimit, (safePage - 1) * safeLimit);
    return { items, total, page: safePage, limit: safeLimit };
  }
  function close() { database.close(); }
  return { read, write, listEquipment, revision, close };
}
