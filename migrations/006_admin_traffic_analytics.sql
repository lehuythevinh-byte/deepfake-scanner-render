-- Admin-only, privacy-minimised traffic analytics.
-- Stores hashed random first-party visitor IDs; never stores IP addresses or submitted content.
CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  visitor_hash CHAR(64) NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'scan_started', 'scan_completed', 'scan_failed')),
  source TEXT,
  medium TEXT,
  campaign TEXT,
  referrer_host TEXT,
  page_path TEXT,
  scan_mode TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_visitor_created
  ON analytics_events(visitor_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type_created
  ON analytics_events(event_type, created_at DESC);
