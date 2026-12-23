-- A user may have at most one active long-video job, even when two enqueue requests race.
-- Keep the oldest active job (most likely already owned by the in-process worker) and fail duplicate queued jobs.
WITH ranked_active_jobs AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at ASC, id ASC) AS position
  FROM media_analysis_jobs
  WHERE status IN ('queued', 'running')
)
UPDATE media_analysis_jobs AS jobs
SET status = 'failed',
    progress = LEAST(progress, 99),
    stage = 'Đã đóng job video trùng',
    error_code = 'DUPLICATE_ACTIVE_JOB',
    error_message = 'Tài khoản đã có một job video khác đang hoạt động. Hãy kiểm tra lịch sử và gửi lại nếu cần.',
    completed_at = COALESCE(completed_at, NOW()),
    updated_at = NOW(),
    expires_at = NOW() + INTERVAL '24 hours'
FROM ranked_active_jobs
WHERE jobs.id = ranked_active_jobs.id
  AND ranked_active_jobs.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_media_analysis_jobs_one_active_per_user
  ON media_analysis_jobs(user_id)
  WHERE status IN ('queued', 'running');
