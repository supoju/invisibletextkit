CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX shipsite_events_occurred_at ON shipsite_events (occurred_at);

-- Keep retention in the database so it also applies to future internal writers.
CREATE TRIGGER shipsite_events_retention
AFTER INSERT ON shipsite_events
BEGIN
  DELETE FROM shipsite_events
  WHERE occurred_at < strftime('%Y-%m-%dT%H:%M:%fZ', NEW.occurred_at, '-90 days');
END;
