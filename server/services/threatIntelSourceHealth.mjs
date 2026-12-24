const FEED_STATUSES = new Set(['not_checked','ok','empty','unavailable']);
const AI_STATUSES = new Set(['not_checked','not_configured','unavailable','web_grounded','ungrounded']);

function safeCount(value) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}
function safeText(value, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function normalizeFeedStatus(value) {
  return FEED_STATUSES.has(value) ? value : 'not_checked';
}
function normalizeFeedHealth(value, name) {
  const source = value && typeof value === 'object' ? value : {};
  const fetchedAt = typeof source.fetchedAt === 'string' && Number.isFinite(Date.parse(source.fetchedAt))
    ? new Date(source.fetchedAt).toISOString()
    : null;
  return {
    name,
    status: normalizeFeedStatus(source.status),
    itemCount: safeCount(source.itemCount),
    fetchedAt,
    errorCode: safeText(source.errorCode, 64) || null,
  };
}

/**
 * Keep operational source health separate from the content itself. A configured
 * Claude model is not treated as current web intelligence unless it actually
 * returns source metadata. Official feeds report their own status independently.
 */
export function buildThreatIntelSourceHealth(input = {}) {
  const aiConfigured = input.aiConfigured === true;
  const aiSucceeded = input.aiSucceeded === true;
  const aiSourceCount = safeCount(input.aiSourceCount);
  const aiStatus = !aiConfigured
    ? 'not_configured'
    : !aiSucceeded
      ? 'unavailable'
      : aiSourceCount > 0
        ? 'web_grounded'
        : 'ungrounded';
  return {
    ai: {
      status: aiStatus,
      provider: safeText(input.aiProvider, 40) || null,
      model: safeText(input.aiModel, 120) || null,
      sourceCount: aiSourceCount,
    },
    bca: normalizeFeedHealth({
      status: input.bcaFeed?.status,
      itemCount: Array.isArray(input.bcaFeed?.items) ? input.bcaFeed.items.length : 0,
      fetchedAt: input.bcaFeed?.fetchedAt,
      errorCode: input.bcaFeed?.errorCode,
    }, 'Bộ Công an'),
    cisaKev: normalizeFeedHealth({
      status: input.cisaKevFeed?.status,
      itemCount: Array.isArray(input.cisaKevFeed?.items) ? input.cisaKevFeed.items.length : 0,
      fetchedAt: input.cisaKevFeed?.fetchedAt,
      errorCode: input.cisaKevFeed?.errorCode,
    }, 'CISA KEV'),
  };
}

/** Validate persisted JSON instead of trusting a stale cache from an older release. */
export function normalizeThreatIntelSourceHealth(value) {
  const source = value && typeof value === 'object' ? value : {};
  const ai = source.ai && typeof source.ai === 'object' ? source.ai : {};
  return {
    ai: {
      status: AI_STATUSES.has(ai.status) ? ai.status : 'not_checked',
      provider: safeText(ai.provider, 40) || null,
      model: safeText(ai.model, 120) || null,
      sourceCount: safeCount(ai.sourceCount),
    },
    bca: normalizeFeedHealth(source.bca, 'Bộ Công an'),
    cisaKev: normalizeFeedHealth(source.cisaKev, 'CISA KEV'),
  };
}
