export const CISA_KEV_FEED_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
export const CISA_KEV_CATALOG_URL = 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog';
export const OFFICIAL_CISA_KEV_SOURCE_VERSION = 1;
const MAX_FEED_BYTES = 8_000_000;

function validIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function cleanText(value, max = 1200) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
    : '';
}
function safeCount(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

/**
 * Parse only recent additions to CISA's official KEV catalog. KEV inclusion
 * means CISA identifies evidence of exploitation in the wild; it does not
 * mean that every user/device is affected.
 */
export function parseCisaKevCatalog(payload, options = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  if (payload.title !== 'CISA Catalog of Known Exploited Vulnerabilities') return [];
  if (typeof payload.catalogVersion !== 'string' || !/^\d{4}\.\d{2}\.\d{2}$/.test(payload.catalogVersion)) return [];
  if (typeof payload.dateReleased !== 'string' || !Number.isFinite(Date.parse(payload.dateReleased))) return [];
  if (!Array.isArray(payload.vulnerabilities) || payload.vulnerabilities.length > 10000) return [];
  if (safeCount(payload.count) !== payload.vulnerabilities.length) return [];

  const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
  const maxAgeDays = Math.max(1, Math.min(90, Number(options.maxAgeDays) || 45));
  const maxItems = Math.max(1, Math.min(20, Number(options.maxItems) || 8));
  const currentDate = new Date(now).toISOString().slice(0, 10);
  const oldestDate = new Date(now - maxAgeDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const seen = new Set();
  const items = [];

  for (const row of payload.vulnerabilities) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const cveId = String(row.cveID || '').toUpperCase();
    if (!/^CVE-\d{4}-\d{4,}$/.test(cveId) || seen.has(cveId)) continue;
    if (!validIsoDate(row.dateAdded) || row.dateAdded < oldestDate || row.dateAdded > currentDate) continue;
    const vendor = cleanText(row.vendorProject, 100);
    const product = cleanText(row.product, 140);
    const vulnerabilityName = cleanText(row.vulnerabilityName, 180);
    const shortDescription = cleanText(row.shortDescription, 900);
    const requiredAction = cleanText(row.requiredAction, 900);
    if (!vendor || !product || !vulnerabilityName || !shortDescription || !requiredAction) continue;

    const dueDate = validIsoDate(row.dueDate) ? row.dueDate : null;
    const ransomwareUse = row.knownRansomwareCampaignUse === 'Known' ? 'Known' : 'Unknown';
    const forensicTriage = row.forensicTriage === 'Yes' ? 'Yes' : row.forensicTriage === 'No' ? 'No' : 'Unknown';
    const cwes = Array.isArray(row.cwes)
      ? row.cwes.filter((value) => typeof value === 'string' && /^CWE-\d{1,5}$/.test(value)).slice(0, 6)
      : [];

    seen.add(cveId);
    items.push({
      id: cveId.toLowerCase(),
      cveId,
      title: (vendor + ' ' + product + ': ' + vulnerabilityName).slice(0, 180),
      vendorProject: vendor,
      product,
      vulnerabilityName,
      summary: shortDescription,
      requiredAction,
      dueDate,
      knownRansomwareCampaignUse: ransomwareUse,
      forensicTriage,
      cwes,
      sourceName: 'CISA Known Exploited Vulnerabilities (KEV)',
      sourceUrls: [CISA_KEV_CATALOG_URL, CISA_KEV_FEED_URL],
      advisoryUrl: 'https://nvd.nist.gov/vuln/detail/' + cveId,
      publishedAt: new Date(row.dateAdded + 'T00:00:00.000Z').toISOString(),
      catalogVersion: payload.catalogVersion,
      evidenceType: 'reported_pattern',
      intelCategory: 'exploited_vulnerability',
    });
  }

  return items
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.cveId.localeCompare(b.cveId))
    .slice(0, maxItems);
}

export async function fetchOfficialCisaKevFeed(options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = Math.max(1500, Math.min(15000, Number(options.timeoutMs) || 9000));
  try {
    const response = await fetchImpl(CISA_KEV_FEED_URL, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        accept: 'application/json',
        'user-agent': 'DeepfakeScanner-ThreatIntel/1.0 (+https://deepfake-scanner-safety-center.onrender.com)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const finalUrl = new URL(response.url || CISA_KEV_FEED_URL);
    if (!response.ok || finalUrl.protocol !== 'https:' || finalUrl.hostname.toLowerCase() !== 'www.cisa.gov' ||
        finalUrl.pathname !== '/sites/default/files/feeds/known_exploited_vulnerabilities.json') {
      return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_UNAVAILABLE' };
    }
    const contentType = String(response.headers?.get?.('content-type') || '');
    if (contentType && !/application\/(?:[a-z0-9.+-]*\+)?json/i.test(contentType)) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_CONTENT_TYPE' };
    }
    const length = Number(response.headers?.get?.('content-length') || 0);
    if (length > MAX_FEED_BYTES) return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    const raw = await response.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_FEED_BYTES) return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    let payload;
    try { payload = JSON.parse(raw); } catch {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_JSON' };
    }
    const items = parseCisaKevCatalog(payload, options);
    if (payload?.title !== 'CISA Catalog of Known Exploited Vulnerabilities' ||
        !Array.isArray(payload?.vulnerabilities) || safeCount(payload?.count) !== payload.vulnerabilities.length) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_CATALOG_SCHEMA' };
    }
    return {
      status: items.length ? 'ok' : 'empty',
      items,
      source: { title: 'CISA KEV Catalog · ' + String(payload.catalogVersion).slice(0, 20), url: CISA_KEV_CATALOG_URL },
      feedUrl: CISA_KEV_FEED_URL,
      catalogVersion: String(payload.catalogVersion).slice(0, 20),
      dateReleased: new Date(payload.dateReleased).toISOString(),
      totalEntries: payload.vulnerabilities.length,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: 'unavailable',
      items: [],
      source: null,
      errorCode: error?.name === 'TimeoutError' ? 'SOURCE_TIMEOUT' : 'SOURCE_FETCH_FAILED',
    };
  }
}

export function hasOfficialCisaKevSource(sources) {
  if (!Array.isArray(sources)) return false;
  return sources.some((source) => source && source.url === CISA_KEV_CATALOG_URL);
}
export function hasCurrentOfficialCisaKevCache(sources, parserVersion) {
  return Number(parserVersion) === OFFICIAL_CISA_KEV_SOURCE_VERSION && hasOfficialCisaKevSource(sources);
}
export function isValidCisaAdvisoryUrl(value, cveId) {
  return typeof value === 'string' && value === 'https://nvd.nist.gov/vuln/detail/' + String(cveId || '').toUpperCase() &&
    /^CVE-\d{4}-\d{4,}$/.test(String(cveId || '').toUpperCase());
}
