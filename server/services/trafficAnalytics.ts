import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Pool } from 'pg';

type AnalyticsEventType = 'page_view' | 'scan_started' | 'scan_completed' | 'scan_failed';
type AnalyticsMeta = {
  pagePath?: unknown;
  source?: unknown;
  medium?: unknown;
  campaign?: unknown;
  referrerHost?: unknown;
  scanMode?: unknown;
  durationMs?: unknown;
};

type Dependencies = {
  dbPool: Pool | null;
  ensureDatabase: () => Promise<void>;
};

const COOKIE_NAME = 'df_analytics_visitor';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const SCAN_MODES = new Set(['image', 'message_scam', 'video_frame', 'audio', 'document']);

function readCookie(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const item of cookieHeader.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() === name) {
      return item.slice(separator + 1).trim() || null;
    }
  }
  return null;
}

function hashVisitorId(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * Stable, first-party anonymous identity shared by Analytics and Learning.
 * The raw random cookie remains HttpOnly; only its SHA-256 hash is stored in PostgreSQL.
 */
export function getStableVisitorHash(req: Request, res: Response): string {
  let visitorId = readCookie(req, COOKIE_NAME);
  if (!visitorId || !/^[a-f0-9]{64}$/i.test(visitorId)) {
    visitorId = randomBytes(32).toString('hex');
    if (!res.headersSent) {
      const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      res.append(
        'Set-Cookie',
        COOKIE_NAME + '=' + visitorId + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + COOKIE_MAX_AGE + secure,
      );
    }
  }
  return hashVisitorId(visitorId);
}

function cleanSlug(value: unknown, maximum = 80): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maximum);
  return cleaned || null;
}

function cleanHost(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const candidate = value.trim();
    const url = new URL(candidate.includes('://') ? candidate : 'https://' + candidate);
    return url.hostname.toLowerCase().replace(/^www\./, '').slice(0, 253) || null;
  } catch {
    return null;
  }
}

function inferSource(host: string | null): { source: string; medium: string } {
  if (!host) return { source: 'direct', medium: 'direct' };
  if (/google\./i.test(host)) return { source: 'google', medium: 'organic' };
  if (/bing\./i.test(host)) return { source: 'bing', medium: 'organic' };
  if (/yahoo\./i.test(host)) return { source: 'yahoo', medium: 'organic' };
  if (/duckduckgo\./i.test(host)) return { source: 'duckduckgo', medium: 'organic' };
  if (/facebook\.|fb\.com/i.test(host)) return { source: 'facebook', medium: 'social' };
  if (/instagram\./i.test(host)) return { source: 'instagram', medium: 'social' };
  if (/tiktok\./i.test(host)) return { source: 'tiktok', medium: 'social' };
  if (/youtube\./i.test(host) || /youtu\.be/i.test(host)) return { source: 'youtube', medium: 'social' };
  if (/zalo\./i.test(host)) return { source: 'zalo', medium: 'social' };
  if (/linkedin\./i.test(host)) return { source: 'linkedin', medium: 'social' };
  return { source: host, medium: 'referral' };
}

function safePagePath(value: unknown): string {
  if (typeof value !== 'string') return '/';
  const path = value.split('?')[0].slice(0, 120);
  return /^\/[a-z0-9/_-]*$/i.test(path) ? path : '/';
}

export function createTrafficAnalytics({ dbPool, ensureDatabase }: Dependencies) {
  async function recordEvent(
    req: Request,
    res: Response,
    eventType: AnalyticsEventType,
    meta: AnalyticsMeta = {},
  ): Promise<void> {
    if (!dbPool) return;
    try {
      const visitorHash = getStableVisitorHash(req, res);
      await ensureDatabase();

      const referrerHost = eventType === 'page_view' ? cleanHost(meta.referrerHost) : null;
      const inferred = inferSource(referrerHost);
      const source = eventType === 'page_view' ? (cleanSlug(meta.source) || inferred.source) : null;
      const medium = eventType === 'page_view' ? (cleanSlug(meta.medium) || inferred.medium) : null;
      const campaign = eventType === 'page_view' ? cleanSlug(meta.campaign) : null;
      const pagePath = eventType === 'page_view' ? safePagePath(meta.pagePath) : null;
      const scanMode = typeof meta.scanMode === 'string' && SCAN_MODES.has(meta.scanMode) ? meta.scanMode : null;
      const duration = Number(meta.durationMs);
      const durationMs = Number.isFinite(duration) ? Math.max(0, Math.min(600000, Math.round(duration))) : 0;

      await dbPool.query(
        `INSERT INTO analytics_events
          (visitor_hash, event_type, source, medium, campaign, referrer_host, page_path, scan_mode, duration_ms)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [visitorHash, eventType, source, medium, campaign, referrerHost, pagePath, scanMode, durationMs],
      );
    } catch (error: any) {
      // Analytics must never break a scan or the public application.
      console.warn('[Analytics] Event was not recorded:', String(error?.message || error).slice(0, 140));
    }
  }

  async function trackPageView(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    if (req.body?.type !== 'page_view') {
      res.status(400).json({ error: 'INVALID_ANALYTICS_EVENT' });
      return;
    }
    await recordEvent(req, res, 'page_view', {
      pagePath: req.body?.pagePath,
      source: req.body?.utmSource,
      medium: req.body?.utmMedium,
      campaign: req.body?.utmCampaign,
      referrerHost: req.body?.referrerHost,
    });
    res.status(204).end();
  }

  async function recordScanEvent(
    req: Request,
    res: Response,
    eventType: 'scan_started' | 'scan_completed' | 'scan_failed',
    scanMode: string,
    durationMs = 0,
  ): Promise<void> {
    await recordEvent(req, res, eventType, { scanMode, durationMs });
  }

  async function getDashboard(days: number) {
    if (!dbPool) throw new Error('DATABASE_NOT_CONFIGURED');
    await ensureDatabase();

    const [summaryResult, dailyResult, sourceResult, modeResult] = await Promise.all([
      dbPool.query(
        `WITH period_events AS (
           SELECT visitor_hash, event_type
           FROM analytics_events
           WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
         ),
         active_visitors AS (
           SELECT DISTINCT visitor_hash
           FROM period_events
           WHERE event_type = 'page_view'
         ),
         first_seen AS (
           SELECT e.visitor_hash, MIN(e.created_at) AS first_seen_at
           FROM analytics_events e
           INNER JOIN active_visitors a ON a.visitor_hash = e.visitor_hash
           WHERE e.event_type = 'page_view'
           GROUP BY e.visitor_hash
         )
         SELECT
           (SELECT COUNT(*)::int FROM active_visitors) AS active_visitors,
           (SELECT COUNT(*)::int FROM first_seen WHERE first_seen_at < NOW() - ($1::int * INTERVAL '1 day')) AS returning_visitors,
           (SELECT COUNT(*)::int FROM first_seen WHERE first_seen_at >= NOW() - ($1::int * INTERVAL '1 day')) AS new_visitors,
           (SELECT COUNT(*)::int FROM period_events WHERE event_type = 'page_view') AS page_views,
           (SELECT COUNT(*)::int FROM period_events WHERE event_type = 'scan_started') AS scan_started,
           (SELECT COUNT(*)::int FROM period_events WHERE event_type = 'scan_completed') AS scan_completed,
           (SELECT COUNT(*)::int FROM period_events WHERE event_type = 'scan_failed') AS scan_failed`,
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
             COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
             COUNT(DISTINCT visitor_hash) FILTER (WHERE event_type = 'page_view')::int AS active_users,
             COUNT(*) FILTER (WHERE event_type = 'scan_started')::int AS scan_started,
             COUNT(*) FILTER (WHERE event_type = 'scan_completed')::int AS scan_completed,
             COUNT(*) FILTER (WHERE event_type = 'scan_failed')::int AS scan_failed
           FROM analytics_events
           WHERE created_at >= NOW() - (($1::int + 2) * INTERVAL '1 day')
           GROUP BY 1
         )
         SELECT
           to_char(days.day, 'YYYY-MM-DD') AS date,
           COALESCE(per_day.active_users, 0)::int AS active_users,
           COALESCE(per_day.page_views, 0)::int AS page_views,
           COALESCE(per_day.scan_started, 0)::int AS scan_started,
           COALESCE(per_day.scan_completed, 0)::int AS scan_completed,
           COALESCE(per_day.scan_failed, 0)::int AS scan_failed
         FROM days
         LEFT JOIN per_day ON per_day.day = days.day
         ORDER BY days.day ASC`,
        [days],
      ),
      dbPool.query(
        `WITH active_visitors AS (
           SELECT DISTINCT visitor_hash
           FROM analytics_events
           WHERE event_type = 'page_view'
             AND created_at >= NOW() - ($1::int * INTERVAL '1 day')
         ),
         first_touch AS (
           SELECT DISTINCT ON (visitor_hash)
             visitor_hash,
             COALESCE(NULLIF(source, ''), 'direct') AS source
           FROM analytics_events
           WHERE event_type = 'page_view'
           ORDER BY visitor_hash, created_at ASC
         )
         SELECT first_touch.source, COUNT(*)::int AS visitors
         FROM active_visitors
         INNER JOIN first_touch USING (visitor_hash)
         GROUP BY first_touch.source
         ORDER BY visitors DESC
         LIMIT 10`,
        [days],
      ),
      dbPool.query(
        `SELECT COALESCE(scan_mode, 'other') AS scan_mode,
           COUNT(*) FILTER (WHERE event_type = 'scan_started')::int AS started,
           COUNT(*) FILTER (WHERE event_type = 'scan_completed')::int AS completed,
           COUNT(*) FILTER (WHERE event_type = 'scan_failed')::int AS failed
         FROM analytics_events
         WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
           AND event_type IN ('scan_started', 'scan_completed', 'scan_failed')
         GROUP BY scan_mode
         ORDER BY started DESC, completed DESC`,
        [days],
      ),
    ]);

    const row = summaryResult.rows[0] || {};
    const activeVisitors = Number(row.active_visitors || 0);
    const returningVisitors = Number(row.returning_visitors || 0);
    const scanCompleted = Number(row.scan_completed || 0);
    const scanFailed = Number(row.scan_failed || 0);
    const scanFinished = scanCompleted + scanFailed;

    return {
      days,
      generatedAt: new Date().toISOString(),
      summary: {
        activeVisitors,
        returningVisitors,
        newVisitors: Number(row.new_visitors || 0),
        returningRate: activeVisitors ? Number((returningVisitors * 100 / activeVisitors).toFixed(1)) : 0,
        pageViews: Number(row.page_views || 0),
        scanStarted: Number(row.scan_started || 0),
        scanCompleted,
        scanFailed,
        scanSuccessRate: scanFinished ? Number((scanCompleted * 100 / scanFinished).toFixed(1)) : 0,
      },
      daily: dailyResult.rows.map((item: any) => ({
        date: item.date,
        activeUsers: Number(item.active_users || 0),
        pageViews: Number(item.page_views || 0),
        scanStarted: Number(item.scan_started || 0),
        scanCompleted: Number(item.scan_completed || 0),
        scanFailed: Number(item.scan_failed || 0),
      })),
      sources: sourceResult.rows.map((item: any) => ({
        source: item.source || 'direct',
        visitors: Number(item.visitors || 0),
      })),
      scanModes: modeResult.rows.map((item: any) => ({
        scanMode: item.scan_mode || 'other',
        started: Number(item.started || 0),
        completed: Number(item.completed || 0),
        failed: Number(item.failed || 0),
      })),
    };
  }

  return { trackPageView, recordScanEvent, getDashboard };
}
