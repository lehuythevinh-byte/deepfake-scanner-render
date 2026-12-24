-- Stage 6: persist only privacy-minimized PDF job metadata; never store the uploaded document.
CREATE TABLE IF NOT EXISTS specialized_media_jobs (
  id CHAR(32) PRIMARY KEY CHECK (id ~ '^[a-f0-9]{32}$'),
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  report_id TEXT NOT NULL UNIQUE,
  scan_mode TEXT NOT NULL CHECK (scan_mode = 'document'),
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed', 'expired')),
  provider TEXT NOT NULL DEFAULT 'resemble',
  provider_job_id TEXT,
  file_sha256 CHAR(64) NOT NULL CHECK (file_sha256 ~ '^[a-f0-9]{64}$'),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 12582912),
  result_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  audit_recorded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_specialized_media_one_active_document_per_user
  ON specialized_media_jobs(user_id)
  WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_specialized_media_jobs_user_created
  ON specialized_media_jobs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_specialized_media_jobs_expiry
  ON specialized_media_jobs(expires_at);
