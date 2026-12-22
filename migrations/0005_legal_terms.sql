-- Migration 0005: Terms of Service & Privacy Policy Acceptance Tracking
ALTER TABLE users ADD COLUMN terms_accepted_version TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN terms_accepted_at TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN terms_accepted_role TEXT DEFAULT '';

ALTER TABLE students ADD COLUMN terms_accepted_version TEXT DEFAULT '';
ALTER TABLE students ADD COLUMN terms_accepted_at TEXT DEFAULT '';
ALTER TABLE students ADD COLUMN terms_accepted_role TEXT DEFAULT '';
