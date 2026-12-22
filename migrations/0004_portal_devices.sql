-- Single-Use Rotating Access Codes & Multi-Device Session Tracking
CREATE TABLE IF NOT EXISTS portal_devices (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  portal_role TEXT NOT NULL DEFAULT 'student',
  user_id TEXT DEFAULT '',
  user_email TEXT DEFAULT '',
  device_label TEXT NOT NULL DEFAULT 'Web Device',
  user_agent TEXT DEFAULT '',
  ip_hint TEXT DEFAULT '',
  revoked_at TEXT DEFAULT '',
  last_seen_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_portal_devices_student ON portal_devices(student_id);
CREATE INDEX IF NOT EXISTS idx_portal_devices_school ON portal_devices(school_id);
CREATE INDEX IF NOT EXISTS idx_portal_devices_user ON portal_devices(user_id);
