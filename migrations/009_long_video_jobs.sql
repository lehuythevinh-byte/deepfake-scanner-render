CREATE TABLE IF NOT EXISTS media_analysis_jobs (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-f0-9]{32}$'),
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed')),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  stage TEXT NOT NULL DEFAULT 'Đang chờ worker',
  duration_seconds NUMERIC(10,3) NOT NULL CHECK (duration_seconds > 60 AND duration_seconds <= 600),
  sampled_frame_count SMALLINT NOT NULL DEFAULT 0 CHECK (sampled_frame_count BETWEEN 0 AND 12),
  processed_frame_count SMALLINT NOT NULL DEFAULT 0 CHECK (processed_frame_count BETWEEN 0 AND 12),
  report_id TEXT,
  result_json JSONB,
  error_code TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_media_analysis_jobs_user_created
  ON media_analysis_jobs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_analysis_jobs_queue
  ON media_analysis_jobs(status, updated_at)
  WHERE status IN ('queued','running');

COMMENT ON TABLE media_analysis_jobs IS
  'Owner-scoped long-video job status and private report cache. Raw video and frame media are never persisted in this table; completed result JSON expires after 24 hours.';
