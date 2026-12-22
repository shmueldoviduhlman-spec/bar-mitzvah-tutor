-- Migration 0008: Personal Tutor Rules for My Agent (Layer 3 Memory) & Chat History Fallback
-- Stores per-tutor global and student-scoped operational habits with strict school_id + tutor_user_id isolation.

CREATE TABLE IF NOT EXISTS agent_rules (
  id TEXT PRIMARY KEY,
  tutor_user_id TEXT NOT NULL,
  school_id TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'student')),
  student_id TEXT DEFAULT NULL,
  rule_text TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_rules_tutor ON agent_rules(tutor_user_id, school_id, enabled);
CREATE INDEX IF NOT EXISTS idx_agent_rules_student ON agent_rules(school_id, student_id);

CREATE TABLE IF NOT EXISTS ai_chat_histories (
  user_id TEXT NOT NULL,
  school_id TEXT NOT NULL,
  messages_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, school_id)
);
