-- Migration 0003: Parent Connect Codes + Super Admin Free Student Portal Comp Grants
-- Strictly additive migration preserving all existing data and student rosters.

ALTER TABLE users ADD COLUMN free_student_portals INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_invites ADD COLUMN free_student_portals INTEGER NOT NULL DEFAULT 0;
ALTER TABLE students ADD COLUMN parent_connect_code TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_parent_connect_code ON students(parent_connect_code);

UPDATE students
SET parent_connect_code = 'PAR-' || upper(substr(hex(randomblob(4)), 1, 6))
WHERE parent_connect_code IS NULL OR parent_connect_code = '';
