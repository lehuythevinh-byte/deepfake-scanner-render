-- Stage 4: private report shares and minimal access audit.
-- scan_report_shares.scan_audit_id receives its FK after the legacy bootstrap creates scan_audit.
-- Tokens are random bearer secrets; only SHA-256 hashes are stored.
CREATE TABLE IF NOT EXISTS scan_report_shares (
  id BIGSERIAL PRIMARY KEY,
  owner_user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  scan_audit_id BIGINT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  report_digest CHAR(64) NOT NULL,
  public_snapshot JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ,
  access_count INTEGER NOT NULL DEFAULT 0 CHECK (access_count >= 0),
  CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS scan_report_shares_owner_scan_idx
  ON scan_report_shares(owner_user_id, scan_audit_id, created_at DESC);
CREATE INDEX IF NOT EXISTS scan_report_shares_expiry_idx
  ON scan_report_shares(expires_at)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS scan_report_share_access (
  id BIGSERIAL PRIMARY KEY,
  share_id BIGINT NOT NULL REFERENCES scan_report_shares(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('created', 'view', 'verify', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS scan_report_share_access_share_idx
  ON scan_report_share_access(share_id, created_at DESC);
