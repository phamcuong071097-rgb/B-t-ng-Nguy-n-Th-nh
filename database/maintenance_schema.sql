PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS maintenance_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_equipment_ref (
  id TEXT PRIMARY KEY,
  station_id TEXT,
  equipment_type TEXT,
  name TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_plans (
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
CREATE TABLE IF NOT EXISTS maintenance_boms (
  id TEXT PRIMARY KEY,
  asset_id TEXT REFERENCES maintenance_equipment_ref(id),
  plan_id TEXT REFERENCES maintenance_plans(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_baselines (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  plan_id TEXT REFERENCES maintenance_plans(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_readings (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_anomalies (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_work_orders (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  plan_id TEXT REFERENCES maintenance_plans(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_repair_requests (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS procurement_payment_requests (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_tires (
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
CREATE TABLE IF NOT EXISTS maintenance_tire_events (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  tire_id TEXT NOT NULL REFERENCES maintenance_tires(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_alerts (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES maintenance_equipment_ref(id),
  station_id TEXT,
  status TEXT,
  event_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  deleted_at TEXT,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS maintenance_audit_logs (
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
CREATE INDEX IF NOT EXISTS idx_maint_plans_asset_date ON maintenance_plans(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_baselines_asset_date ON maintenance_baselines(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_readings_asset_date ON maintenance_readings(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_work_asset_date ON maintenance_work_orders(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_repair_asset_date ON maintenance_repair_requests(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_payment_requests_asset_date ON procurement_payment_requests(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_tire_asset_date ON maintenance_tire_events(asset_id,event_date,status);
CREATE INDEX IF NOT EXISTS idx_maint_alert_asset_date ON maintenance_alerts(asset_id,event_date,status);
