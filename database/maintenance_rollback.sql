-- Chỉ chạy trên bản sao lưu khi thực sự cần gỡ schema v2.
PRAGMA foreign_keys = OFF;
DROP TABLE IF EXISTS maintenance_audit_logs;
DROP TABLE IF EXISTS maintenance_alerts;
DROP TABLE IF EXISTS maintenance_tire_events;
DROP TABLE IF EXISTS maintenance_tires;
DROP TABLE IF EXISTS maintenance_repair_requests;
DROP TABLE IF EXISTS procurement_payment_requests;
DROP TABLE IF EXISTS maintenance_work_orders;
DROP TABLE IF EXISTS maintenance_anomalies;
DROP TABLE IF EXISTS maintenance_readings;
DROP TABLE IF EXISTS maintenance_baselines;
DROP TABLE IF EXISTS maintenance_boms;
DROP TABLE IF EXISTS maintenance_plans;
DROP TABLE IF EXISTS maintenance_equipment_ref;
DROP TABLE IF EXISTS maintenance_meta;
PRAGMA foreign_keys = ON;
