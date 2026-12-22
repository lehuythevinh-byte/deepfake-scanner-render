/** @typedef {import('./urlReputationProviders.d.ts').UrlProviderResult} UrlProviderResult */
/** @param {'not_found'|'not_configured'|'error'} status
 * @param {string} [message]
 * @returns {UrlProviderResult}
 */
function safeProviderStatus(status, message) {
  return { provider: 'virustotal', status, ...(message ? { message } : {}) };
}

/** @returns {Promise<UrlProviderResult>} */
export async function lookupVirusTotalUrl(url, apiKey, fetchImpl = fetch) {
  const key = String(apiKey || '').trim();
  if (!key) return safeProviderStatus('not_configured');
  try {
    // Lookup only: GET the existing URL report; never submit or rescan it.
    const identifier = Buffer.from(url, 'utf8').toString('base64url');
    const response = await fetchImpl('https://www.virustotal.com/api/v3/urls/' + identifier, {
      method: 'GET',
      headers: { 'x-apikey': key, accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (response.status === 404) return safeProviderStatus('not_found');
    if (!response.ok) return safeProviderStatus('error', response.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE');
    const payload = await response.json().catch(() => null);
    const stats = payload?.data?.attributes?.last_analysis_stats;
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) return safeProviderStatus('error', 'INVALID_PROVIDER_RESPONSE');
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
    return {
      provider: 'virustotal',
      status: 'ok',
      verdict: malicious > 0 ? 'malicious' : suspicious > 0 ? 'suspicious' : 'no_match',
      malicious,
      suspicious,
      totalScans,
    };
  } catch (error) {
    return safeProviderStatus('error', error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR');
  }
}

/**
 * Google Safe Browsing API v5 urls.search. This API is restricted to
 * non-commercial use; revenue-generating products must use Google Web Risk.
 * @returns {Promise<UrlProviderResult>}
 */
export async function lookupGoogleSafeBrowsingUrl(url, apiKey, fetchImpl = fetch) {
  const key = String(apiKey || '').trim();
  if (!key) return { provider: 'google_safe_browsing', status: 'not_configured' };
  try {
    const endpoint = new URL('https://safebrowsing.googleapis.com/v5/urls:search');
    endpoint.searchParams.set('key', key);
    endpoint.searchParams.append('urls', url);
    const response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { accept: 'application/json', 'user-agent': 'DeepfakeScanner/5.0.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) {
      return { provider: 'google_safe_browsing', status: 'error', message: response.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE' };
    }
    const payload = await response.json().catch(() => null);
    if (!payload || (payload.threats !== undefined && !Array.isArray(payload.threats))) {
      return { provider: 'google_safe_browsing', status: 'error', message: 'INVALID_PROVIDER_RESPONSE' };
    }
    const threats = Array.isArray(payload.threats) ? payload.threats : [];
    const count = threats.length;
    return {
      provider: 'google_safe_browsing',
      status: 'ok',
      verdict: count > 0 ? 'malicious' : 'no_match',
      malicious: count,
      suspicious: 0,
      totalScans: count,
    };
  } catch (error) {
    return { provider: 'google_safe_browsing', status: 'error', message: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR' };
  }
}
