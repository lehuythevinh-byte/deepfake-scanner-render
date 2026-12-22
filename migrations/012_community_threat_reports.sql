-- Stage 5: user-submitted threat reports with explicit human moderation.
CREATE TABLE IF NOT EXISTS community_threat_reports (
  id BIGSERIAL PRIMARY KEY,
  report_kind TEXT NOT NULL CHECK (report_kind IN ('phishing_url','impersonation','deepfake_abuse','scam_message','other')),
  submitted_by BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
  submitted_url TEXT,
  submitted_domain TEXT,
  summary TEXT NOT NULL CHECK (char_length(summary) BETWEEN 20 AND 800),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','published','rejected','taken_down')),
  public_title TEXT,
  public_summary TEXT,
  source_url TEXT,
  reviewer_note TEXT,
  reviewed_by BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  last_checked_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (source_url IS NULL OR source_url ~ '^https://'),
  CHECK (status <> 'published' OR (public_title IS NOT NULL AND char_length(public_title) BETWEEN 8 AND 160
    AND public_summary IS NOT NULL AND char_length(public_summary) BETWEEN 40 AND 1200
    AND source_url IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND expires_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_community_threat_reports_status_created
  ON community_threat_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_threat_reports_domain
  ON community_threat_reports(submitted_domain, created_at DESC);

CREATE TABLE IF NOT EXISTS community_threat_report_events (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL REFERENCES community_threat_reports(id) ON DELETE CASCADE,
  actor_user_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_community_threat_report_events_report
  ON community_threat_report_events(report_id, created_at DESC);
