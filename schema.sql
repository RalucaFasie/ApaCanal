CREATE TABLE app_meta (
 id INTEGER PRIMARY KEY CHECK(id=1),
 revision INTEGER NOT NULL,
 token TEXT NOT NULL
);

CREATE TABLE app_records (
 kind TEXT NOT NULL,
 id TEXT NOT NULL,
 payload TEXT NOT NULL,
 PRIMARY KEY(kind,id)
);

CREATE TABLE app_members (
 user_id TEXT PRIMARY KEY,
 role TEXT NOT NULL CHECK(role IN ('admin','technical','finance','auditor')),
 created_at TEXT NOT NULL
);

CREATE TABLE app_audit (
 revision INTEGER PRIMARY KEY,
 event_id TEXT NOT NULL UNIQUE,
 actor_id TEXT NOT NULL,
 actor_role TEXT NOT NULL,
 action TEXT NOT NULL,
 subject TEXT NOT NULL,
 detail TEXT NOT NULL,
 created_at TEXT NOT NULL
);

CREATE TABLE app_backups (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 actor_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 object_key TEXT NOT NULL
);
CREATE TABLE local_credentials (
 user_id TEXT PRIMARY KEY,
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE local_sessions (
 token_hash TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES local_credentials(user_id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX session_expiry ON local_sessions(expires_at);
CREATE TABLE login_attempts (
 key TEXT PRIMARY KEY,
 count INTEGER NOT NULL,
 until_at INTEGER NOT NULL
);
CREATE TABLE local_auth_events (
 id INTEGER PRIMARY KEY,
 user_id TEXT,
 event TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE local_objects (
 key TEXT PRIMARY KEY,
 body BLOB NOT NULL,
 content_type TEXT NOT NULL
);
