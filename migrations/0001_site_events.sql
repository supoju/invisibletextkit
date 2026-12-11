-- The repository snapshot has no legacy schema. Do not rebuild an unknown table.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);

-- If a required column is missing, stop rather than marking the migration applied.
SELECT id, name, path, props, occurred_at, sid FROM shipsite_events LIMIT 0;
CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at_idx ON shipsite_events (occurred_at);
