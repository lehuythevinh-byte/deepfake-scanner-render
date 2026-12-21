import type { Request, Response } from 'express';
import type { Pool } from 'pg';
import { getStableVisitorHash } from './trafficAnalytics';

type LearningActivityType =
  | 'lesson_opened'
  | 'lesson_completed'
  | 'scenario_answered'
  | 'scenario_completed';

type CompletionStatus = 'in_progress' | 'completed' | 'failed';
type AssessmentResult = 'passed' | 'needs_retry' | 'partial' | 'not_scored';

type LearningBody = {
  activityType?: unknown;
  activityKey?: unknown;
  score?: unknown;
  maxScore?: unknown;
  assessmentResult?: unknown;
  completionStatus?: unknown;
  title?: unknown;
  category?: unknown;
  elapsedSeconds?: unknown;
};

type Dependencies = {
  dbPool: Pool | null;
  ensureDatabase: () => Promise<void>;
};

const ACTIVITY_TYPES = new Set<LearningActivityType>([
  'lesson_opened',
  'lesson_completed',
  'scenario_answered',
  'scenario_completed',
]);
const COMPLETION_STATUSES = new Set<CompletionStatus>(['in_progress', 'completed', 'failed']);
const ASSESSMENT_RESULTS = new Set<AssessmentResult>(['passed', 'needs_retry', 'partial', 'not_scored']);

function cleanLabel(value: unknown, max = 120): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  return cleaned || null;
}

function cleanMetadata(body: LearningBody): Record<string, string | number> {
  const metadata: Record<string, string | number> = {};
  const title = cleanLabel(body.title, 120);
  const category = cleanLabel(body.category, 80);
  const elapsed = Number(body.elapsedSeconds);
  if (title) metadata.title = title;
  if (category) metadata.category = category;
  if (Number.isFinite(elapsed)) metadata.elapsedSeconds = Math.max(0, Math.min(86400, Math.round(elapsed)));
  return metadata;
}

function parseAssessmentNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) return null;
  return Math.round(parsed * 100) / 100;
}

export function createLearningTracking({ dbPool, ensureDatabase }: Dependencies) {
  async function record(req: Request, res: Response, body: LearningBody) {
    if (!dbPool) throw new Error('DATABASE_NOT_CONFIGURED');

    const activityType = String(body.activityType || '') as LearningActivityType;
    const activityKey = cleanLabel(body.activityKey, 120);
    const completionStatus = String(body.completionStatus || 'in_progress') as CompletionStatus;
    const assessmentResult = String(body.assessmentResult || 'not_scored') as AssessmentResult;
    const score = parseAssessmentNumber(body.score);
    const maxScore = parseAssessmentNumber(body.maxScore ?? 100);

    if (!ACTIVITY_TYPES.has(activityType) || !activityKey || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(activityKey)) {
      throw new Error('INVALID_LEARNING_ACTIVITY');
    }
    if (!COMPLETION_STATUSES.has(completionStatus) || !ASSESSMENT_RESULTS.has(assessmentResult)) {
      throw new Error('INVALID_LEARNING_RESULT');
    }
    if ((score === null) !== (maxScore === null) || (score !== null && maxScore !== null && (maxScore <= 0 || score > maxScore))) {
      throw new Error('INVALID_LEARNING_SCORE');
    }

    await ensureDatabase();
    const visitorHash = getStableVisitorHash(req, res);
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO anonymous_learners(visitor_hash, first_seen_at, last_seen_at)
         VALUES($1, NOW(), NOW())
         ON CONFLICT(visitor_hash) DO UPDATE SET last_seen_at = NOW()`,
        [visitorHash],
      );

      const inserted = await client.query(
        `INSERT INTO learning_records(
           visitor_hash, activity_type, activity_key, assessment_score, assessment_max_score,
           assessment_result, completion_status, completed_at, metadata
         )
         VALUES($1, $2, $3, $4, $5, $6, $7,
           CASE WHEN $7 = 'completed' THEN NOW() ELSE NULL END, $8::jsonb)
         RETURNING id, created_at`,
        [
          visitorHash,
          activityType,
          activityKey,
          score,
          maxScore,
          assessmentResult,
          completionStatus,
          JSON.stringify(cleanMetadata(body)),
        ],
      );

      const progressResult = await client.query(
        `WITH totals AS (
           SELECT
             COUNT(*)::int AS total_activities,
             COUNT(*) FILTER (WHERE completion_status = 'completed')::int AS completed_activities,
             COUNT(*) FILTER (WHERE activity_type = 'lesson_completed' AND completion_status = 'completed')::int AS lessons_completed,
             COUNT(*) FILTER (WHERE activity_type = 'scenario_completed' AND completion_status = 'completed')::int AS scenarios_completed,
             AVG(CASE WHEN assessment_score IS NOT NULL AND assessment_max_score > 0
                 THEN assessment_score * 100.0 / assessment_max_score END) AS average_score,
             MAX(created_at) AS last_activity_at
           FROM learning_records
           WHERE visitor_hash = $1
         )
         INSERT INTO user_progress(
           visitor_hash, total_activities, completed_activities, lessons_completed,
           scenarios_completed, average_score, last_activity_at, updated_at
         )
         SELECT $1, total_activities, completed_activities, lessons_completed,
           scenarios_completed, average_score, last_activity_at, NOW()
         FROM totals
         ON CONFLICT(visitor_hash) DO UPDATE SET
           total_activities = EXCLUDED.total_activities,
           completed_activities = EXCLUDED.completed_activities,
           lessons_completed = EXCLUDED.lessons_completed,
           scenarios_completed = EXCLUDED.scenarios_completed,
           average_score = EXCLUDED.average_score,
           last_activity_at = EXCLUDED.last_activity_at,
           updated_at = NOW()
         RETURNING total_activities, completed_activities, lessons_completed,
           scenarios_completed, average_score, last_activity_at, updated_at`,
        [visitorHash],
      );

      const newlyUnlocked = await client.query(
        `WITH stats AS (
           SELECT
             COUNT(*)::int AS total_activities,
             COUNT(*) FILTER (WHERE completion_status = 'completed')::int AS completed_activities,
             COUNT(*) FILTER (WHERE activity_type = 'lesson_completed' AND completion_status = 'completed')::int AS lessons_completed,
             COUNT(*) FILTER (WHERE activity_type = 'scenario_completed' AND completion_status = 'completed')::int AS scenarios_completed,
             AVG(CASE WHEN assessment_score IS NOT NULL AND assessment_max_score > 0
                 THEN assessment_score * 100.0 / assessment_max_score END) AS average_score
           FROM learning_records
           WHERE visitor_hash = $1
         ),
         candidates AS (
           SELECT 'first_activity'::varchar AS code FROM stats WHERE total_activities >= 1
           UNION ALL SELECT 'first_lesson' FROM stats WHERE lessons_completed >= 1
           UNION ALL SELECT 'first_scenario' FROM stats WHERE scenarios_completed >= 1
           UNION ALL SELECT 'five_activities' FROM stats WHERE total_activities >= 5
           UNION ALL SELECT 'three_lessons' FROM stats WHERE lessons_completed >= 3
           UNION ALL SELECT 'score_80' FROM stats WHERE average_score >= 80
         )
         INSERT INTO user_achievements(visitor_hash, achievement_code, details)
         SELECT $1, candidates.code, jsonb_build_object('source', 'automatic_rule')
         FROM candidates
         ON CONFLICT(visitor_hash, achievement_code) DO NOTHING
         RETURNING achievement_code`,
        [visitorHash],
      );

      await client.query('COMMIT');
      const progress = progressResult.rows[0] || {};
      return {
        recordId: String(inserted.rows[0]?.id || ''),
        createdAt: inserted.rows[0]?.created_at ? new Date(inserted.rows[0].created_at).toISOString() : new Date().toISOString(),
        progress: {
          totalActivities: Number(progress.total_activities || 0),
          completedActivities: Number(progress.completed_activities || 0),
          lessonsCompleted: Number(progress.lessons_completed || 0),
          scenariosCompleted: Number(progress.scenarios_completed || 0),
          averageScore: progress.average_score === null || progress.average_score === undefined ? null : Number(progress.average_score),
          updatedAt: progress.updated_at ? new Date(progress.updated_at).toISOString() : null,
        },
        newlyUnlocked: newlyUnlocked.rows.map((row: any) => row.achievement_code as string),
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async function getDashboard(days: number) {
    if (!dbPool) throw new Error('DATABASE_NOT_CONFIGURED');
    await ensureDatabase();
    const [summaryResult, dailyResult, activityResult, achievementResult, recentResult] = await Promise.all([
      dbPool.query(
        `SELECT
           COUNT(DISTINCT visitor_hash)::int AS learners,
           COUNT(*)::int AS records,
           COUNT(*) FILTER (WHERE completion_status = 'completed')::int AS completed,
           COUNT(*) FILTER (WHERE completion_status = 'failed')::int AS failed,
           AVG(CASE WHEN assessment_score IS NOT NULL AND assessment_max_score > 0
             THEN assessment_score * 100.0 / assessment_max_score END) AS average_score,
           COUNT(DISTINCT (visitor_hash, achievement_code))::int AS unused_achievement_count
         FROM learning_records
         WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')`,
        [days],
      ),
      dbPool.query(
        `WITH days AS (
           SELECT generate_series(
             ((NOW() AT TIME ZONE 'Asia/Bangkok')::date - ($1::int - 1))::timestamp,
             ((NOW() AT TIME ZONE 'Asia/Bangkok')::date)::timestamp,
             INTERVAL '1 day'
           )::date AS day
         ),
         per_day AS (
           SELECT
             (created_at AT TIME ZONE 'Asia/Bangkok')::date AS day,
             COUNT(DISTINCT visitor_hash)::int AS learners,
             COUNT(*)::int AS records,
             COUNT(*) FILTER (WHERE completion_status = 'completed')::int AS completed
           FROM learning_records
           WHERE created_at >= NOW() - (($1::int + 2) * INTERVAL '1 day')
           GROUP BY 1
         )
         SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
           COALESCE(per_day.learners, 0)::int AS learners,
           COALESCE(per_day.records, 0)::int AS records,
           COALESCE(per_day.completed, 0)::int AS completed
         FROM days LEFT JOIN per_day ON per_day.day = days.day
         ORDER BY days.day ASC`,
        [days],
      ),
      dbPool.query(
        `SELECT activity_type, COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE completion_status = 'completed')::int AS completed,
           COUNT(*) FILTER (WHERE completion_status = 'failed')::int AS failed,
           AVG(CASE WHEN assessment_score IS NOT NULL AND assessment_max_score > 0
             THEN assessment_score * 100.0 / assessment_max_score END) AS average_score
         FROM learning_records
         WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
         GROUP BY activity_type
         ORDER BY total DESC`,
        [days],
      ),
      dbPool.query(
        `SELECT achievement_code, COUNT(*)::int AS unlocked
         FROM user_achievements
         WHERE unlocked_at >= NOW() - ($1::int * INTERVAL '1 day')
         GROUP BY achievement_code
         ORDER BY unlocked DESC, achievement_code ASC
         LIMIT 12`,
        [days],
      ),
      dbPool.query(
        `SELECT id, LEFT(visitor_hash, 8) AS visitor_code, activity_type, activity_key,
           assessment_score, assessment_max_score, assessment_result, completion_status,
           created_at, completed_at, metadata
         FROM learning_records
         WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
         ORDER BY created_at DESC
         LIMIT 30`,
        [days],
      ),
    ]);
    const summary = summaryResult.rows[0] || {};
    const total = Number(summary.records || 0);
    const completed = Number(summary.completed || 0);
    return {
      days,
      generatedAt: new Date().toISOString(),
      summary: {
        learners: Number(summary.learners || 0),
        records: total,
        completed,
        failed: Number(summary.failed || 0),
        completionRate: total ? Number((completed * 100 / total).toFixed(1)) : 0,
        averageScore: summary.average_score === null || summary.average_score === undefined
          ? null : Number(Number(summary.average_score).toFixed(1)),
      },
      daily: dailyResult.rows.map((row: any) => ({
        date: row.date,
        learners: Number(row.learners || 0),
        records: Number(row.records || 0),
        completed: Number(row.completed || 0),
      })),
      activities: activityResult.rows.map((row: any) => ({
        activityType: row.activity_type,
        total: Number(row.total || 0),
        completed: Number(row.completed || 0),
        failed: Number(row.failed || 0),
        averageScore: row.average_score === null || row.average_score === undefined
          ? null : Number(Number(row.average_score).toFixed(1)),
      })),
      achievements: achievementResult.rows.map((row: any) => ({
        achievementCode: row.achievement_code,
        unlocked: Number(row.unlocked || 0),
      })),
      recent: recentResult.rows.map((row: any) => ({
        id: String(row.id),
        visitorCode: row.visitor_code,
        activityType: row.activity_type,
        activityKey: row.activity_key,
        score: row.assessment_score === null ? null : Number(row.assessment_score),
        maxScore: row.assessment_max_score === null ? null : Number(row.assessment_max_score),
        assessmentResult: row.assessment_result,
        completionStatus: row.completion_status,
        createdAt: new Date(row.created_at).toISOString(),
        completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
        metadata: row.metadata || {},
      })),
    };
  }

  return { record, getDashboard };
}
