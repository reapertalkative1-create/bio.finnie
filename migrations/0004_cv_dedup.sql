-- Existing records are preserved; their fingerprints are unknown until reprocessed.
ALTER TABLE records ADD COLUMN cv_fingerprint TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS records_cv_fingerprint_active
ON records(cv_fingerprint) WHERE cv_fingerprint IS NOT NULL AND deleted=0;
