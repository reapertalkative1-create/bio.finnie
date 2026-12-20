CREATE TABLE IF NOT EXISTS local_email_recovery (
 id INTEGER PRIMARY KEY CHECK(id=1), active_config TEXT, pending_config TEXT,
 setup_hash TEXT, setup_expires INTEGER NOT NULL DEFAULT 0, setup_revision INTEGER, setup_session TEXT,
 reset_hash TEXT, reset_expires INTEGER NOT NULL DEFAULT 0, reset_revision INTEGER,
 setup_sent INTEGER NOT NULL DEFAULT 0, reset_sent INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO local_email_recovery(id) VALUES(1);
