PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS sales_orders (
  id TEXT PRIMARY KEY,
  order_no TEXT NOT NULL UNIQUE,
  order_date TEXT NOT NULL,
  station_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  quote_id TEXT,
  no_quote INTEGER NOT NULL DEFAULT 0 CHECK (no_quote IN (0, 1)),
  contract_no TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL DEFAULT '',
  payment_terms TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  sales_owner TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Nháp','Chờ duyệt','Chờ điều phối','Đang thực hiện','Hoàn thành','Tạm dừng','Đã hủy')),
  approval_required INTEGER NOT NULL DEFAULT 0 CHECK (approval_required IN (0, 1)),
  approval_reasons_json TEXT NOT NULL DEFAULT '[]',
  debt_warning_json TEXT,
  capacity_warning_json TEXT,
  total_ordered_m3 REAL NOT NULL DEFAULT 0 CHECK (total_ordered_m3 >= 0),
  total_delivered_m3 REAL NOT NULL DEFAULT 0 CHECK (total_delivered_m3 >= 0),
  total_remaining_m3 REAL NOT NULL DEFAULT 0 CHECK (total_remaining_m3 >= 0),
  subtotal_ex_vat REAL NOT NULL DEFAULT 0,
  vat_amount REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  dispatched_trip_count INTEGER NOT NULL DEFAULT 0 CHECK (dispatched_trip_count >= 0),
  source_order_no TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_by TEXT,
  submitted_at TEXT,
  approved_by TEXT,
  approved_at TEXT,
  paused_by TEXT,
  paused_at TEXT,
  pause_reason TEXT,
  cancelled_by TEXT,
  cancelled_at TEXT,
  cancel_reason TEXT
);

CREATE TABLE IF NOT EXISTS sales_order_lines (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  structure_item TEXT NOT NULL,
  grade TEXT NOT NULL,
  grade_label TEXT NOT NULL DEFAULT '',
  slump TEXT NOT NULL DEFAULT '',
  additive TEXT NOT NULL DEFAULT '',
  special_requirements TEXT NOT NULL DEFAULT '',
  ordered_m3 REAL NOT NULL CHECK (ordered_m3 > 0),
  delivered_m3 REAL NOT NULL DEFAULT 0 CHECK (delivered_m3 >= 0),
  remaining_m3 REAL NOT NULL CHECK (remaining_m3 >= 0),
  quote_unit_price REAL,
  unit_price REAL NOT NULL CHECK (unit_price >= 0),
  price_diff_pct REAL,
  pump_price_m3 REAL NOT NULL DEFAULT 0 CHECK (pump_price_m3 >= 0),
  vat_rate REAL NOT NULL DEFAULT 10 CHECK (vat_rate >= 0 AND vat_rate <= 100),
  line_subtotal REAL NOT NULL DEFAULT 0,
  line_vat_amount REAL NOT NULL DEFAULT 0,
  line_total REAL NOT NULL DEFAULT 0,
  planned_pour_at TEXT NOT NULL,
  pour_method TEXT NOT NULL CHECK (pour_method IN ('Bơm cần','Bơm tĩnh','Đổ trực tiếp')),
  pour_location TEXT NOT NULL DEFAULT '',
  site_road_access TEXT NOT NULL DEFAULT '',
  site_weight_limit TEXT NOT NULL DEFAULT '',
  site_ban_hours TEXT NOT NULL DEFAULT '',
  line_status TEXT NOT NULL DEFAULT 'Chờ điều phối',
  note TEXT NOT NULL DEFAULT '',
  UNIQUE(order_id, line_no)
);

CREATE TABLE IF NOT EXISTS sales_order_attachments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 1048576),
  content_blob BLOB NOT NULL,
  uploaded_by TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS sales_order_audit (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  order_no TEXT NOT NULL,
  station_id TEXT NOT NULL,
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  reason TEXT NOT NULL DEFAULT '',
  diff_json TEXT NOT NULL,
  actor TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sales_order_sequences (
  station_id TEXT NOT NULL,
  yymm TEXT NOT NULL,
  last_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (station_id, yymm)
);

CREATE INDEX IF NOT EXISTS idx_sales_orders_tree ON sales_orders(station_id, customer_id, project_id, status);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status_date ON sales_orders(status, order_date);
CREATE INDEX IF NOT EXISTS idx_sales_orders_created ON sales_orders(created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_orders_quote ON sales_orders(quote_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_order ON sales_order_lines(order_id, line_no);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_pour_grade ON sales_order_lines(planned_pour_at, grade);
CREATE INDEX IF NOT EXISTS idx_sales_order_attachments_order ON sales_order_attachments(order_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_order_audit_order ON sales_order_audit(order_id, created_at DESC);
