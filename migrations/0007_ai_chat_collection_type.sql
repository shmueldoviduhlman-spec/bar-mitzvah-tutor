-- Migration 0007: Allow ai_chat_<userId> collection_type in curriculum_collections (H12)
-- Rebuilds curriculum_collections so My Agent chat history syncs across devices without CHECK failures.

CREATE TABLE IF NOT EXISTS curriculum_collections_new (
  school_id TEXT NOT NULL,
  collection_type TEXT NOT NULL CHECK (
    collection_type IN ('reading_materials', 'milestones', 'study_materials')
    OR collection_type LIKE 'ai_chat_%'
  ),
  data_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (school_id, collection_type)
);

INSERT OR IGNORE INTO curriculum_collections_new (school_id, collection_type, data_json, updated_at)
SELECT school_id, collection_type, data_json, updated_at FROM curriculum_collections;

DROP TABLE curriculum_collections;

ALTER TABLE curriculum_collections_new RENAME TO curriculum_collections;
