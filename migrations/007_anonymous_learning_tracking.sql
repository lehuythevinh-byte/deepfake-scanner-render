-- Anonymous learning activity, aggregate progress and achievements.
-- One persistent first-party visitor hash is shared across all three tables.
CREATE TABLE IF NOT EXISTS anonymous_learners (
  visitor_hash CHAR(64) PRIMARY KEY,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Backfill anonymous visitors already known by traffic analytics without exposing them.
INSERT INTO anonymous_learners(visitor_hash, first_seen_at, last_seen_at)
SELECT visitor_hash, MIN(created_at), MAX(created_at)
FROM analytics_events
GROUP BY visitor_hash
ON CONFLICT(visitor_hash) DO UPDATE SET
  first_seen_at = LEAST(anonymous_learners.first_seen_at, EXCLUDED.first_seen_at),
  last_seen_at = GREATEST(anonymous_learners.last_seen_at, EXCLUDED.last_seen_at);

CREATE TABLE IF NOT EXISTS learning_records (
  id BIGSERIAL PRIMARY KEY,
  visitor_hash CHAR(64) NOT NULL REFERENCES anonymous_learners(visitor_hash) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN (
    'lesson_opened', 'lesson_completed', 'scenario_answered', 'scenario_completed'
  )),
  activity_key VARCHAR(120) NOT NULL,
  assessment_score NUMERIC(7,2),
  assessment_max_score NUMERIC(7,2),
  assessment_result TEXT NOT NULL DEFAULT 'not_scored'
    CHECK (assessment_result IN ('passed', 'needs_retry', 'partial', 'not_scored')),
  completion_status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (completion_status IN ('in_progress', 'completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CHECK (assessment_score IS NULL OR assessment_score >= 0),
  CHECK (assessment_max_score IS NULL OR assessment_max_score > 0),
  CHECK (assessment_score IS NULL OR assessment_max_score IS NULL OR assessment_score <= assessment_max_score)
);

CREATE TABLE IF NOT EXISTS user_progress (
  visitor_hash CHAR(64) PRIMARY KEY REFERENCES anonymous_learners(visitor_hash) ON DELETE CASCADE,
  total_activities INTEGER NOT NULL DEFAULT 0,
  completed_activities INTEGER NOT NULL DEFAULT 0,
  lessons_completed INTEGER NOT NULL DEFAULT 0,
  scenarios_completed INTEGER NOT NULL DEFAULT 0,
  average_score NUMERIC(7,2),
  last_activity_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id BIGSERIAL PRIMARY KEY,
  visitor_hash CHAR(64) NOT NULL REFERENCES anonymous_learners(visitor_hash) ON DELETE CASCADE,
  achievement_code VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(visitor_hash, achievement_code)
);

CREATE INDEX IF NOT EXISTS idx_learning_records_visitor_created
  ON learning_records(visitor_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_records_activity_created
  ON learning_records(activity_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_records_status_created
  ON learning_records(completion_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_progress_updated
  ON user_progress(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_achievements_code_unlocked
  ON user_achievements(achievement_code, unlocked_at DESC);
