PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS fuel_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fuel_norms (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fuel_issues (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  issue_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fuel_readings (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  reading_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fuel_anomalies (
  id TEXT PRIMARY KEY,
  asset_id TEXT REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fuel_audit_logs (
  id TEXT PRIMARY KEY,
  asset_id TEXT REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fuel_norms_asset_effective ON fuel_norms(asset_id,effective_from,effective_to,status);
CREATE INDEX IF NOT EXISTS idx_fuel_issues_asset_date ON fuel_issues(asset_id,issue_date,status);
CREATE INDEX IF NOT EXISTS idx_fuel_issues_station_date ON fuel_issues(station_id,issue_date,status);
CREATE INDEX IF NOT EXISTS idx_fuel_readings_asset_date ON fuel_readings(asset_id,reading_date,status);
CREATE INDEX IF NOT EXISTS idx_fuel_anomalies_station_status ON fuel_anomalies(station_id,status,event_date);
