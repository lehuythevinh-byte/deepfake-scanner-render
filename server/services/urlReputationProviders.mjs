/** @typedef {import('./urlReputationProviders.d.ts').UrlProviderResult} UrlProviderResult */

function result(provider, status, extra = {}) {
  const wasQueried = ['ok', 'not_found', 'error'].includes(status);
  return { provider, status, ...(wasQueried ? { queriedAt: new Date().toISOString() } : {}), ...extra };
}

/**
 * VirusTotal API keys have different permitted use cases.
 * Public API is non-commercial only; commercial products require a licensed
 * Private API plan. The service cannot infer a key's contract, so the operator
 * must explicitly declare VIRUSTOTAL_API_TIER.
 *
 * @returns {Promise<UrlProviderResult>}
 */
export async function lookupVirusTotalUrl(url, apiKey, fetchImpl = fetch, licenseTier = '') {
  const key = String(apiKey || '').trim();
  if (!key) return result('virustotal', 'not_configured');
  const tier = String(licenseTier || '').trim().toLowerCase();
  if (!['private', 'public_noncommercial'].includes(tier)) {
    return result('virustotal', 'not_licensed', { message: 'LICENSE_TIER_REQUIRED' });
  }

  try {
    // Lookup only: GET the existing URL report. Never submit or rescan.
    const identifier = Buffer.from(url, 'utf8').toString('base64url');
    const response = await fetchImpl('https://www.virustotal.com/api/v3/urls/' + identifier, {
      method: 'GET',
      headers: { 'x-apikey': key, accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (response.status === 404) return result('virustotal', 'not_found');
    if (!response.ok) {
      const message = response.status === 429
        ? 'RATE_LIMITED'
        : response.status === 401 || response.status === 403
          ? 'AUTH_OR_PLAN_REJECTED'
          : 'PROVIDER_UNAVAILABLE';
      return result('virustotal', 'error', { message });
    }
    const payload = await response.json().catch(() => null);
    const attributes = payload?.data?.attributes;
    const stats = attributes?.last_analysis_stats;
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      return result('virustotal', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const readCount = (field) => {
      if (!Object.prototype.hasOwnProperty.call(stats, field)) return null;
      const value = stats[field];
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
    };
    const malicious = readCount('malicious');
    const suspicious = readCount('suspicious');
    if (malicious === null || suspicious === null) {
      return result('virustotal', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const statValues = Object.values(stats);
    if (!statValues.length || !statValues.every((value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)) {
      return result('virustotal', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const totalScans = statValues.reduce((sum, value) => sum + value, 0);
    if (!Number.isSafeInteger(totalScans)) {
      return result('virustotal', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const lastAnalysisSeconds = attributes?.last_analysis_date;
    const lastAnalysisAt = typeof lastAnalysisSeconds === 'number'
      && Number.isSafeInteger(lastAnalysisSeconds) && lastAnalysisSeconds > 0 && lastAnalysisSeconds <= 8640000000000
      ? new Date(lastAnalysisSeconds * 1000).toISOString()
      : undefined;
    return result('virustotal', 'ok', {
      verdict: malicious > 0 ? 'malicious' : suspicious > 0 ? 'suspicious' : 'no_match',
      malicious,
      suspicious,
      totalScans,
      ...(lastAnalysisAt ? { lastAnalysisAt } : {}),
    });
  } catch (error) {
    return result('virustotal', 'error', {
      message: error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
    });
  }
}

/**
 * Google Web Risk Lookup API. The raw URL is sent to Google only after the
 * caller has obtained explicit end-user consent and passed the public-DNS gate.
 * We do not cache or persist Web Risk responses. UI attribution/advisory is required.
 *
 * @returns {Promise<UrlProviderResult>}
 */
export async function lookupGoogleWebRiskUrl(url, apiKey, fetchImpl = fetch) {
  const key = String(apiKey || '').trim();
  if (!key) return result('google_web_risk', 'not_configured');
  try {
    const endpoint = new URL('https://webrisk.googleapis.com/v1/uris:search');
    endpoint.searchParams.set('key', key);
    endpoint.searchParams.set('uri', url);
    for (const threatType of ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE']) {
      endpoint.searchParams.append('threatTypes', threatType);
    }
    const response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { accept: 'application/json', 'user-agent': 'DeepfakeScanner/5.0.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) {
      const message = response.status === 429
        ? 'RATE_LIMITED'
        : response.status === 401 || response.status === 403
          ? 'AUTH_OR_API_NOT_ENABLED'
          : 'PROVIDER_UNAVAILABLE';
      return result('google_web_risk', 'error', { message });
    }
    const payload = await response.json().catch(() => null);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return result('google_web_risk', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const threat = payload.threat;
    if (threat !== undefined && (!threat || typeof threat !== 'object' || Array.isArray(threat))) {
      return result('google_web_risk', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const threatTypes = Array.isArray(threat?.threatTypes) ? threat.threatTypes : [];
    const allowedThreatTypes = new Set(['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE']);
    if (threatTypes.some((type) => !allowedThreatTypes.has(String(type)))) {
      return result('google_web_risk', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const matched = threatTypes.length > 0;
    const expiresAt = typeof threat?.expireTime === 'string' && Number.isFinite(Date.parse(threat.expireTime))
      ? new Date(threat.expireTime).toISOString()
      : undefined;
    return result('google_web_risk', 'ok', {
      verdict: matched ? 'malicious' : 'no_match',
      threatTypes,
      ...(expiresAt ? { expiresAt } : {}),
    });
  } catch (error) {
    return result('google_web_risk', 'error', {
      message: error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
    });
  }
}
