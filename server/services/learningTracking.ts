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
  answerKey?: unknown;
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

const LESSON_IDS = new Set([
  'deepfake-co-ban',
  'cac-loai-deepfake-pho-bien',
  'lua-dao-mao-danh-nguoi-than',
  'bat-nat-xuc-pham-danh-du',
  'quy-trinh-4-buoc-an-toan',
  'dau-hieu-nhan-biet-deepfake',
  'xu-ly-khi-bi-mao-danh',
  'duong-day-nong-ho-tro',
]);

const SCENARIO_CHOICES: Record<string, { all: Set<string>; safe: Set<string> }> = {
  'scenario-a': { all: new Set(['a1','a2','a3','a4']), safe: new Set(['a2','a4']) },
  'scenario-b': { all: new Set(['b1','b2','b3','b4']), safe: new Set(['b2','b4']) },
  'scenario-c': { all: new Set(['c1','c2','c3','c4']), safe: new Set(['c3','c4']) },
  'scenario-d': { all: new Set(['d1','d2','d3']), safe: new Set(['d2','d3']) },
  'scenario-e': { all: new Set(['e1','e2','e3']), safe: new Set(['e2','e3']) },
  'scenario-f': { all: new Set(['f1','f2','f3','f4']), safe: new Set(['f2','f3']) },
  'scenario-g': { all: new Set(['g1','g2','g3']), safe: new Set(['g2','g3']) },
};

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

    const requestedType = String(body.activityType || '') as LearningActivityType;
    const activityKey = cleanLabel(body.activityKey, 120);
    if (!ACTIVITY_TYPES.has(requestedType) || !activityKey || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(activityKey)) {
      throw new Error('INVALID_LEARNING_ACTIVITY');
    }

    let activityType: LearningActivityType = requestedType;
    let completionStatus: CompletionStatus;
    let assessmentResult: AssessmentResult;
    let score: number | null = null;
    let maxScore: number | null = null;

    if (requestedType === 'lesson_opened' || requestedType === 'lesson_completed') {
      if (!LESSON_IDS.has(activityKey)) throw new Error('INVALID_LEARNING_ACTIVITY');
      completionStatus = requestedType === 'lesson_completed' ? 'completed' : 'in_progress';
      assessmentResult = 'not_scored';
    } else {
      const choices = SCENARIO_CHOICES[activityKey];
      const answerKey = cleanLabel(body.answerKey, 8);
      if (!choices || !answerKey || !choices.all.has(answerKey)) {
        throw new Error('INVALID_LEARNING_ANSWER');
      }
      const passed = choices.safe.has(answerKey);
      activityType = passed ? 'scenario_completed' : 'scenario_answered';
      completionStatus = passed ? 'completed' : 'failed';
      assessmentResult = passed ? 'passed' : 'needs_retry';
      score = passed ? 100 : 0;
      maxScore = 100;
    }

    await ensureDatabase();
    const visitorHash = getStableVisitorHash(req, res);
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');
      if (requestedType === 'lesson_completed') {
        const opened = await client.query(
          `SELECT 1 FROM learning_records
           WHERE visitor_hash = $1 AND activity_type = 'lesson_opened' AND activity_key = $2
           LIMIT 1`,
          [visitorHash, activityKey],
        );
        if (!opened.rowCount) throw new Error('INVALID_LEARNING_SEQUENCE');
      }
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
             COUNT(DISTINCT activity_key) FILTER (WHERE activity_type = 'lesson_completed' AND completion_status = 'completed')::int AS lessons_completed,
             COUNT(DISTINCT activity_key) FILTER (WHERE activity_type = 'scenario_completed' AND completion_status = 'completed')::int AS scenarios_completed,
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
             COUNT(DISTINCT activity_key) FILTER (WHERE activity_type = 'lesson_completed' AND completion_status = 'completed')::int AS lessons_completed,
             COUNT(DISTINCT activity_key) FILTER (WHERE activity_type = 'scenario_completed' AND completion_status = 'completed')::int AS scenarios_completed,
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

  async function getMyProgress(req: Request, res: Response) {
    if (!dbPool) throw new Error('DATABASE_NOT_CONFIGURED');
    await ensureDatabase();
    const visitorHash = getStableVisitorHash(req, res);
    const [progressResult, achievementResult, recentResult, completedLessonsResult] = await Promise.all([
      dbPool.query(
        `SELECT total_activities, completed_activities, lessons_completed, scenarios_completed,
                average_score, last_activity_at, updated_at
         FROM user_progress WHERE visitor_hash = $1 LIMIT 1`,
        [visitorHash],
      ),
      dbPool.query(
        `SELECT achievement_code, unlocked_at
         FROM user_achievements WHERE visitor_hash = $1
         ORDER BY unlocked_at DESC LIMIT 30`,
        [visitorHash],
      ),
      dbPool.query(
        `SELECT activity_type, activity_key, completion_status, assessment_result,
                assessment_score, assessment_max_score, created_at, metadata
         FROM learning_records WHERE visitor_hash = $1
         ORDER BY created_at DESC LIMIT 12`,
        [visitorHash],
      ),
      dbPool.query(
        `SELECT DISTINCT activity_key FROM learning_records
         WHERE visitor_hash = $1 AND activity_type = 'lesson_completed' AND completion_status = 'completed'`,
        [visitorHash],
      ),
    ]);
    const row = progressResult.rows[0] || {};
    return {
      progress: {
        totalActivities: Number(row.total_activities || 0),
        completedActivities: Number(row.completed_activities || 0),
        lessonsCompleted: Number(row.lessons_completed || 0),
        scenariosCompleted: Number(row.scenarios_completed || 0),
        averageScore: row.average_score === null || row.average_score === undefined ? null : Number(row.average_score),
        lastActivityAt: row.last_activity_at ? new Date(row.last_activity_at).toISOString() : null,
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
      },
      completedLessonKeys: completedLessonsResult.rows.map((item: any) => String(item.activity_key)),
      achievements: achievementResult.rows.map((item: any) => ({
        code: String(item.achievement_code),
        unlockedAt: new Date(item.unlocked_at).toISOString(),
      })),
      recent: recentResult.rows.map((item: any) => ({
        activityType: item.activity_type,
        activityKey: item.activity_key,
        completionStatus: item.completion_status,
        assessmentResult: item.assessment_result,
        score: item.assessment_score === null ? null : Number(item.assessment_score),
        maxScore: item.assessment_max_score === null ? null : Number(item.assessment_max_score),
        createdAt: new Date(item.created_at).toISOString(),
        title: typeof item.metadata?.title === 'string' ? item.metadata.title : null,
      })),
    };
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
             THEN assessment_score * 100.0 / assessment_max_score END) AS average_score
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

  return { record, getDashboard, getMyProgress };
}
