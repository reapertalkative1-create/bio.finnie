CREATE TABLE IF NOT EXISTS records (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
 fullname TEXT NOT NULL, position TEXT NOT NULL, introducer TEXT NOT NULL, search_text TEXT NOT NULL,
 meta TEXT NOT NULL, bytes INTEGER NOT NULL, sha256 TEXT NOT NULL,
 storage TEXT NOT NULL DEFAULT 'pending' CHECK(storage IN ('pending','r2','drive')),
 drive_id TEXT, r2_present INTEGER NOT NULL DEFAULT 1, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS records_storage ON records(deleted,storage,seq);
CREATE INDEX IF NOT EXISTS records_date ON records(created_at);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY, bucket INTEGER NOT NULL, count INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS maintenance(id INTEGER PRIMARY KEY CHECK(id=1), owner TEXT, expires INTEGER NOT NULL DEFAULT 0, last_ok TEXT, last_error TEXT, moved INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO maintenance(id) VALUES(1);
CREATE INDEX IF NOT EXISTS records_r2_present ON records(r2_present);
