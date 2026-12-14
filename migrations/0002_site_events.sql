-- Accept the repository's six-column schema or its contract-defined predecessor without sid.
-- Fail before replacing an unrecognized table; D1 applies this migration atomically.
CREATE TABLE shipsite_events_schema_guard (
  valid INTEGER NOT NULL CONSTRAINT known_site_events_schema CHECK (valid = 1)
);

INSERT INTO shipsite_events_schema_guard (valid)
SELECT count(*) IN (5, 6)
   AND count(CASE WHEN name IN ('id', 'name', 'path', 'props', 'occurred_at') THEN 1 END) = 5
   AND count(CASE WHEN name IN ('id', 'name', 'path', 'props', 'occurred_at', 'sid')
                   AND upper(type) = 'TEXT' THEN 1 END) = count(*)
   AND count(CASE WHEN name = 'id' AND pk = 1 THEN 1 END) = 1
FROM pragma_table_xinfo('shipsite_events');

CREATE TABLE shipsite_events_next (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

-- SQLite resolves sid first in the inner table. In the five-column schema
-- it instead resolves to the outer NULL, preserving the row without inventing a visit.
INSERT INTO shipsite_events_next (id, name, path, props, occurred_at, sid)
SELECT legacy.id, legacy.name, legacy.path, legacy.props, legacy.occurred_at,
       (SELECT sid FROM shipsite_events AS original WHERE original.id = legacy.id)
FROM shipsite_events AS legacy CROSS JOIN (SELECT NULL AS sid) AS legacy_default;

DROP TABLE shipsite_events;
ALTER TABLE shipsite_events_next RENAME TO shipsite_events;
CREATE INDEX shipsite_events_occurred_at_idx ON shipsite_events (occurred_at);
DROP TABLE shipsite_events_schema_guard;
