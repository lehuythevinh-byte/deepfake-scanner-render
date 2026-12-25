const DEFAULT_MAX_ENTRIES = 20000;
const DEFAULT_SWEEP_EVERY = 128;

/**
 * In-process, bounded fixed-window limiter for the current single-instance service.
 * Expired entries are swept opportunistically and map size is hard-capped so IP churn
 * cannot grow memory without limit on a long-lived free instance.
 */
export function createBoundedRateLimiter(options) {
  const {
    name,
    limit,
    windowMs,
    maxEntries = DEFAULT_MAX_ENTRIES,
    sweepEvery = DEFAULT_SWEEP_EVERY,
    keySuffix,
    includeRetryAfter = false,
    errorCode = 'RATE_LIMIT_EXCEEDED',
    message,
    now = Date.now,
  } = options;

  if (!name || !Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs < 1) {
    throw new TypeError('Invalid rate limiter configuration');
  }
  const capacity = Math.max(100, Math.min(100000, Math.floor(maxEntries)));
  const sweepInterval = Math.max(1, Math.min(10000, Math.floor(sweepEvery)));
  const buckets = new Map();
  let operations = 0;

  const sweepExpired = (timestamp) => {
    for (const [key, record] of buckets) {
      if (record.resetAt <= timestamp) buckets.delete(key);
    }
  };

  const limiter = (req, res, next) => {
    const timestamp = now();
    operations += 1;
    if (operations % sweepInterval === 0) sweepExpired(timestamp);

    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 128);
    const suffix = typeof keySuffix === 'function' ? String(keySuffix(req) || '').slice(0, 160) : '';
    const key = `${name}:${ip}${suffix ? ':' + suffix : ''}`;
    let record = buckets.get(key);

    if (!record || timestamp >= record.resetAt) {
      if (record) buckets.delete(key);
      if (buckets.size >= capacity) sweepExpired(timestamp);
      while (buckets.size >= capacity) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
      buckets.set(key, { count: 1, resetAt: timestamp + windowMs });
      next();
      return;
    }

    if (record.count >= limit) {
      const retryAfterSec = Math.max(1, Math.ceil((record.resetAt - timestamp) / 1000));
      if (includeRetryAfter) res.setHeader('Retry-After', String(retryAfterSec));
      const errorMessage = typeof message === 'function'
        ? message(record.count, retryAfterSec)
        : `Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ${retryAfterSec} giây.`;
      res.status(429).json({ error: errorCode, message: errorMessage });
      return;
    }

    record.count += 1;
    // Move frequently used entries to the tail so capacity pressure evicts older keys first.
    buckets.delete(key);
    buckets.set(key, record);
    next();
  };

  limiter.getBucketCount = () => buckets.size;
  return limiter;
}

/** Baseline security headers that do not impose a CSP incompatible with current inline UI. */
export function applySecurityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  // Report-only first: collect real violation telemetry without blocking user flows.
  // Tighten remote origins / inline directives only after a review of production reports.
  res.setHeader('Content-Security-Policy-Report-Only', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; connect-src 'self' wss:; worker-src 'self' blob:; frame-src 'self' https:; report-uri /api/csp-report");


  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '')
    .split(',')[0].trim().toLowerCase();
  if (req.secure === true || forwardedProto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  }
  next();
}
