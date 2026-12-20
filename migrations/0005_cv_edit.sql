-- Immutable current object pointer and recoverable prior versions.
ALTER TABLE records ADD COLUMN object_key TEXT;
CREATE TABLE IF NOT EXISTS cv_revisions (
 object_key TEXT PRIMARY KEY, record_id TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('staging','history')),
 snapshot TEXT, bytes INTEGER NOT NULL, r2_present INTEGER NOT NULL DEFAULT 1, drive_id TEXT,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS cv_revisions_record ON cv_revisions(record_id,state,created_at);
