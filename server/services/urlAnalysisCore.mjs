function escapeRegex(value) {
  return String(value).replace(/[|\\{}()[\]^$+*?.-]/g, '\\$&');
}

export function normalizeAnalysisHostname(hostname) {
  return String(hostname || '').trim().toLowerCase().replace(/\.$/, '');
}

export function hostnameHasBrandToken(hostname, brandKey) {
  const host = normalizeAnalysisHostname(hostname);
  const key = String(brandKey || '').trim().toLowerCase();
  if (!host || !key) return false;
  const labels = host.split('.').filter(Boolean);
  return labels.some((label) => {
    if (label === key) return true;
    const escaped = escapeRegex(key);
    return new RegExp('(^|[-_])' + escaped + '($|[-_])').test(label);
  });
}

export function findUrlIntentKeywords(hostname, pathname, search, keywords) {
  const queryNames = [];
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  for (const key of params.keys()) queryNames.push(key.toLowerCase());
  const normalizedText = [
    normalizeAnalysisHostname(hostname),
    String(pathname || '').toLowerCase(),
    queryNames.join('/'),
  ].join('/');
  return (Array.isArray(keywords) ? keywords : []).filter((keyword) => {
    const value = String(keyword || '').trim().toLowerCase();
    if (!value) return false;
    const escaped = escapeRegex(value);
    return new RegExp('(^|[^a-z0-9])' + escaped + '(?=$|[^a-z0-9])').test(normalizedText);
  });
}

export function hasSensitiveQueryParameter(search, sensitiveNames = []) {
  const sensitive = new Set(sensitiveNames.map((name) => String(name || '').toLowerCase()));
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  for (const [key, value] of params.entries()) {
    if (sensitive.has(key.trim().toLowerCase()) && value.length > 0) return true;
  }
  return false;
}

export function urlContainsCredentials(url) {
  return Boolean(url && (url.username || url.password));
}


export function sanitizeUrlForDisplay(url, sensitiveNames = []) {
  const safeUrl = new URL(url.href);
  safeUrl.username = '';
  safeUrl.password = '';
  const sensitive = new Set(sensitiveNames.map((name) => String(name || '').toLowerCase()));
  for (const key of [...safeUrl.searchParams.keys()]) {
    if (sensitive.has(key.toLowerCase())) safeUrl.searchParams.set(key, '[REDACTED]');
  }
  return safeUrl.href;
}


const HIGH_RISK_URL_INTENT = new Set([
  'otp', 'nhan-qua', 'nhanqua', 'binh-chon', 'binhchon',
  'nhan-tien', 'nap-the', 'napthe', 'vote-idol', 'free-gift',
  'free-skin', 'tang-qua', 'khoa-tai-khoan',
]);

export function classifyUrlIntentKeywordRisk(matchedKeywords) {
  const values = Array.isArray(matchedKeywords)
    ? matchedKeywords.map((value) => String(value || '').toLowerCase())
    : [];
  if (values.some((value) => HIGH_RISK_URL_INTENT.has(value))) return 'high';
  return values.length ? 'contextual' : 'none';
}
