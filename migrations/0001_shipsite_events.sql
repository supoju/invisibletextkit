CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX shipsite_events_occurred_at_idx ON shipsite_events (occurred_at);
