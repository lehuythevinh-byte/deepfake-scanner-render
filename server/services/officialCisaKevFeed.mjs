export const CISA_KEV_FEED_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
export const CISA_KEV_CATALOG_URL = 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog';

function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

function shortText(value, max) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

export function parseCisaKevCatalog(payload, options = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  if (!Array.isArray(payload.vulnerabilities) || payload.vulnerabilities.length > 10000) return [];
  const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
  const maxAgeDays = Math.max(1, Math.min(60, Number(options.maxAgeDays) || 21));
  const maxItems = Math.max(1, Math.min(10, Number(options.maxItems) || 5));
  const earliest = now - maxAgeDays * 24 * 60 * 60 * 1000;
  const seen = new Set();
  const items = [];

  for (const item of payload.vulnerabilities) {
    if (!item || typeof item !== 'object') continue;
    const cveId = shortText(item.cveID, 30);
    if (!/^CVE-\d{4}-\d{4,}$/.test(cveId) || seen.has(cveId)) continue;
    const date = parseIsoDate(item.dateAdded);
    if (!date || date.getTime() < earliest || date.getTime() > now + 24 * 60 * 60 * 1000) continue;

    const vendor = shortText(item.vendorProject, 100);
    const product = shortText(item.product, 120);
    const name = shortText(item.vulnerabilityName, 180);
    const description = shortText(item.shortDescription, 1000);
    const action = shortText(item.requiredAction, 800);
    if (!vendor || !product || !name || !description || !action) continue;

    seen.add(cveId);
    const ransomware = shortText(item.knownRansomwareCampaignUse, 30);
    items.push({
      id: cveId,
      title: cveId + ' · ' + name,
      summary: vendor + ' / ' + product + ': ' + description,
      sourceName: 'CISA Known Exploited Vulnerabilities (KEV)',
      sourceUrl: CISA_KEV_CATALOG_URL,
      publishedAt: date.toISOString(),
      fetchedAt: new Date(now).toISOString(),
      evidenceType: 'reported_pattern',
      signs: [
        cveId,
        'Nhà cung cấp: ' + vendor,
        'Sản phẩm: ' + product,
        ...(ransomware ? ['Sử dụng trong chiến dịch ransomware: ' + ransomware] : []),
      ].slice(0, 5),
      safetySteps: [action],
      technicalCategory: 'known_exploited_vulnerability',
      ransomwareCampaignUse: ransomware || 'Unknown',
    });
  }

  return items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, maxItems);
}

export async function fetchCisaKevFeed(options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = Math.max(1000, Math.min(20000, Number(options.timeoutMs) || 12000));
  try {
    const response = await fetchImpl(CISA_KEV_FEED_URL, {
      method: 'GET',
      redirect: 'follow',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    let finalUrl;
    try { finalUrl = new URL(response.url || CISA_KEV_FEED_URL); } catch {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_FINAL_URL' };
    }
    if (!response.ok || finalUrl.protocol !== 'https:' ||
        !['www.cisa.gov', 'cisa.gov'].includes(finalUrl.hostname.toLowerCase()) ||
        finalUrl.pathname !== '/sites/default/files/feeds/known_exploited_vulnerabilities.json') {
      return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_UNAVAILABLE' };
    }
    const contentType = String(response.headers?.get?.('content-type') || '');
    if (contentType && !contentType.toLowerCase().includes('json')) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_CONTENT_TYPE' };
    }
    const length = Number(response.headers?.get?.('content-length') || 0);
    if (length > 5_000_000) return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    const text = await response.text();
    if (text.length > 5_000_000) return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    const payload = JSON.parse(text);
    const items = parseCisaKevCatalog(payload, options);
    const releaseDate = typeof payload.dateReleased === 'string' && Number.isFinite(Date.parse(payload.dateReleased))
      ? new Date(payload.dateReleased).toISOString()
      : null;
    return {
      status: items.length ? 'ok' : 'empty',
      items,
      catalogVersion: shortText(payload.catalogVersion, 40) || 'unknown',
      catalogCount: Number.isFinite(Number(payload.count)) ? Number(payload.count) : null,
      dateReleased: releaseDate,
      source: { title: 'CISA Known Exploited Vulnerabilities Catalog', url: CISA_KEV_CATALOG_URL },
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: 'unavailable',
      items: [],
      source: null,
      errorCode: error?.name === 'TimeoutError' ? 'SOURCE_TIMEOUT' : error instanceof SyntaxError ? 'INVALID_JSON' : 'SOURCE_FETCH_FAILED',
    };
  }
}
