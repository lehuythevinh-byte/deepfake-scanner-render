-- Stage 5: persistent, shared Threat Intelligence cache.
-- Only the server writes this row; public users can read through the authenticated API.
CREATE TABLE IF NOT EXISTS threat_intelligence_cache (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  payload JSONB NOT NULL,
  source_status TEXT NOT NULL CHECK (source_status IN ('web_grounded', 'ai_only')),
  model TEXT NOT NULL DEFAULT 'unknown',
  updated_at TIMESTAMPTZ NOT NULL,
  next_refresh_at TIMESTAMPTZ NOT NULL,
  db_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_threat_intelligence_cache_next_refresh
  ON threat_intelligence_cache(next_refresh_at);
