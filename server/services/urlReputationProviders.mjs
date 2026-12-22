/** @typedef {import('./urlReputationProviders.d.ts').UrlProviderResult} UrlProviderResult */

function result(provider, status, extra = {}) {
  return { provider, status, ...extra };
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
    const stats = payload?.data?.attributes?.last_analysis_stats;
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      return result('virustotal', 'error', { message: 'INVALID_PROVIDER_RESPONSE' });
    }
    const numeric = (field) => {
      const value = Number(stats[field]);
      return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
    };
    const malicious = numeric('malicious');
    const suspicious = numeric('suspicious');
    const totalScans = Object.values(stats).reduce((sum, value) => {
      const parsed = Number(value);
      return sum + (Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0);
    }, 0);
    return result('virustotal', 'ok', {
      verdict: malicious > 0 ? 'malicious' : suspicious > 0 ? 'suspicious' : 'no_match',
      malicious,
      suspicious,
      totalScans,
    });
  } catch (error) {
    return result('virustotal', 'error', {
      message: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR',
    });
  }
}

/**
 * Google Web Risk Lookup API. The raw URL is sent to Google only after the
 * caller has obtained explicit end-user consent. We do not cache or persist
 * Web Risk responses. UI attribution/advisory is required by Google terms.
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
    const matched = threatTypes.length > 0;
    const expiresAt = typeof threat?.expireTime === 'string' && Number.isFinite(Date.parse(threat.expireTime))
      ? new Date(threat.expireTime).toISOString()
      : undefined;
    return result('google_web_risk', 'ok', {
      verdict: matched ? 'malicious' : 'no_match',
      ...(expiresAt ? { expiresAt } : {}),
    });
  } catch (error) {
    return result('google_web_risk', 'error', {
      message: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR',
    });
  }
}
