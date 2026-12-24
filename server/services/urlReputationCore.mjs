import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const SHORTENER_HOSTS = new Set(['bit.ly','t.co','tinyurl.com','is.gd','cutt.ly','rebrand.ly','rb.gy','shorturl.at','ow.ly','buff.ly','lnkd.in','tiny.cc']);
const CONTROL_OR_SPACE = /[\u0000-\u0020\u007f]/;
const SENSITIVE_QUERY_KEY = /(?:^|[_-])(?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|secret|password|passwd|pwd|otp|auth|session|cookie|signature|sig|jwt|email|phone|mobile|account|card|verification|verify|reset|nonce|state|ticket|client[_-]?secret|api[_-]?key)(?:$|[_-])/i;
const SENSITIVE_PATH_CONTEXT = /(?:token|secret|password|passwd|pwd|otp|auth|session|cookie|signature|jwt|verify|verification|reset|invite|ticket|access|refresh)/i;

export function normalizeUrlTarget(input) {
  if (typeof input !== 'string') throw Object.assign(new Error('INVALID_URL'), { code: 'INVALID_URL' });
  const raw = input.trim();
  if (!raw || raw.length > 2048 || CONTROL_OR_SPACE.test(raw)) throw Object.assign(new Error('INVALID_URL'), { code: 'INVALID_URL' });
  let parsed;
  try { parsed = new URL(raw); } catch { throw Object.assign(new Error('INVALID_URL'), { code: 'INVALID_URL' }); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw Object.assign(new Error('UNSUPPORTED_PROTOCOL'), { code: 'UNSUPPORTED_PROTOCOL' });
  if (!parsed.hostname || parsed.username || parsed.password) throw Object.assign(new Error('URL_CREDENTIALS_OR_HOST_INVALID'), { code: 'URL_CREDENTIALS_OR_HOST_INVALID' });
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  const ipVersion = isIP(hostname);
  if (!ipVersion && (!hostname.includes('.') || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local'))) {
    throw Object.assign(new Error('NON_PUBLIC_HOSTNAME'), { code: 'NON_PUBLIC_HOSTNAME' });
  }
  if (parsed.port && parsed.port !== (parsed.protocol === 'https:' ? '443' : '80')) throw Object.assign(new Error('NON_STANDARD_PORT'), { code: 'NON_STANDARD_PORT' });
  parsed.hash = '';
  return { normalizedUrl: parsed.toString(), hostname, protocol: parsed.protocol, ipVersion, hasQuery: Boolean(parsed.search) };
}

function looksLikePrivateValue(value) {
  const text = String(value || '').trim();
  if (!text) return false;
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(text)) return true;
  if (/^\+?[0-9 ()-]{8,18}$/.test(text)) return true;
  if (/^[A-Za-z0-9_-]{18,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(text)) return true;
  if (/^[a-f0-9]{24,}$/i.test(text)) return true;
  return text.length >= 28
    && /[A-Za-z]/.test(text)
    && /\d/.test(text)
    && /^[A-Za-z0-9_~+/-]+={0,2}$/.test(text);
}

function decodeForPrivacyInspection(value) {
  let decoded = String(value || '');
  for (let pass = 0; pass < 2 && decoded.includes('%'); pass += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return { value: decoded, malformed: true };
    }
  }
  return { value: decoded, malformed: false };
}

/**
 * Detect URL fragments that commonly contain credentials or personal data.
 * Only reason codes are returned; query values are never copied into output.
 */
export function detectSensitiveUrlData(target) {
  const reasons = new Set();
  let parsed;
  try { parsed = new URL(String(target?.normalizedUrl || '')); } catch { return []; }

  for (const [key, value] of parsed.searchParams.entries()) {
    const inspectedKey = decodeForPrivacyInspection(key);
    const inspectedValue = decodeForPrivacyInspection(value);
    if (inspectedKey.malformed || SENSITIVE_QUERY_KEY.test(inspectedKey.value)) reasons.add('SENSITIVE_QUERY_KEY');
    if (inspectedValue.malformed || looksLikePrivateValue(inspectedValue.value)) reasons.add('SENSITIVE_QUERY_VALUE');
    if ((/^key$/i.test(inspectedKey.value) || /^code$/i.test(inspectedKey.value)) && inspectedValue.value.length >= 16) {
      reasons.add('SENSITIVE_QUERY_VALUE');
    }
  }

  let previousSegment = '';
  for (const rawSegment of parsed.pathname.split('/').filter(Boolean)) {
    let segment;
    try { segment = decodeURIComponent(rawSegment); } catch { reasons.add('SENSITIVE_PATH_SEGMENT'); continue; }
    const inspectedSegment = decodeForPrivacyInspection(segment);
    if (inspectedSegment.malformed || SENSITIVE_PATH_CONTEXT.test(inspectedSegment.value) || looksLikePrivateValue(inspectedSegment.value)) {
      reasons.add('SENSITIVE_PATH_SEGMENT');
    } else if (previousSegment && SENSITIVE_PATH_CONTEXT.test(previousSegment) && inspectedSegment.value.length >= 6) {
      reasons.add('SENSITIVE_PATH_SEGMENT');
    }
    previousSegment = inspectedSegment.value;
  }
  return [...reasons];
}

function parseIpv4(value) {
  if (isIP(value) !== 4) return null;
  const parts = value.split('.').map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? parts : null;
}
function inCidrV4(parts, base, prefix) {
  const toInt = (xs) => (((xs[0] << 24) >>> 0) + (xs[1] << 16) + (xs[2] << 8) + xs[3]) >>> 0;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((toInt(parts) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
}
function isPublicIpv4(value) {
  const parts = parseIpv4(value);
  if (!parts) return false;
  const denied = [
    ['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],
    ['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],
    ['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4],
  ];
  return !denied.some(([base,prefix]) => inCidrV4(parts, base.split('.').map(Number), prefix));
}
function expandIpv6(value) {
  let input = String(value).toLowerCase();
  if (input.includes('.')) {
    const lastColon = input.lastIndexOf(':');
    const v4 = parseIpv4(input.slice(lastColon + 1));
    if (!v4) return null;
    input = input.slice(0, lastColon) + ':' + ((v4[0] << 8) | v4[1]).toString(16) + ':' + ((v4[2] << 8) | v4[3]).toString(16);
  }
  const halves = input.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const words = [...left, ...Array(missing).fill('0'), ...right].map((word) => Number.parseInt(word || '0', 16));
  return words.length === 8 && words.every((word) => Number.isInteger(word) && word >= 0 && word <= 0xffff) ? words : null;
}
export function isPublicIpAddress(value) {
  const version = isIP(String(value || ''));
  if (version === 4) return isPublicIpv4(String(value));
  if (version !== 6) return false;
  const words = expandIpv6(value);
  if (!words) return false;
  if (words.slice(0, 5).every((word) => word === 0) && words[5] === 0xffff) {
    const a = words[6], b = words[7];
    return isPublicIpv4((a >> 8) + '.' + (a & 255) + '.' + (b >> 8) + '.' + (b & 255));
  }
  if (words[0] < 0x2000 || words[0] > 0x3fff) return false;
  if (words[0] === 0x2001 && (words[1] <= 0x01ff || words[1] === 0x0db8)) return false;
  if (words[0] === 0x2002) return false;
  if (words[0] === 0x3fff && words[1] < 0x1000) return false;
  return true;
}

export function collectLocalUrlSignals(target) {
  const signals = [];
  if (target.protocol !== 'https:') signals.push({ code:'HTTP_NOT_HTTPS',severity:'medium',message:'Liên kết không dùng HTTPS; dữ liệu truyền tải có thể không được mã hóa.' });
  if (target.ipVersion) signals.push({ code:'IP_LITERAL_HOST',severity:'medium',message:'Liên kết dùng địa chỉ IP trực tiếp thay vì tên miền thông thường.' });
  if (target.hostname.split('.').some((label) => label.startsWith('xn--'))) signals.push({ code:'IDN_PUNYCODE',severity:'low',message:'Tên miền có nhãn Punycode; hãy kiểm tra kỹ ký tự và thương hiệu bị giả mạo.' });
  if (SHORTENER_HOSTS.has(target.hostname)) signals.push({ code:'URL_SHORTENER',severity:'medium',message:'Đây là dịch vụ rút gọn liên kết; công cụ không tự mở hoặc theo chuyển hướng.' });
  const labels = target.hostname.split('.');
  if (labels.length >= 5) signals.push({ code:'MANY_SUBDOMAINS',severity:'low',message:'Tên miền có nhiều cấp tên miền phụ; cần kiểm tra toàn bộ tên miền chính xác.' });
  if (labels.some((label) => label.length > 35)) signals.push({ code:'LONG_HOST_LABEL',severity:'low',message:'Tên miền có nhãn dài bất thường; cần kiểm tra nguồn chia sẻ.' });
  if (target.normalizedUrl.length > 1500) signals.push({ code:'LONG_URL',severity:'low',message:'Đường dẫn rất dài; không tự nó chứng minh liên kết độc hại.' });
  if (detectSensitiveUrlData(target).length) {
    signals.push({ code:'POSSIBLE_PRIVATE_URL_DATA',severity:'medium',message:'URL có thành phần giống mã truy cập hoặc dữ liệu cá nhân. Công cụ sẽ tự chặn việc gửi URL đầy đủ tới nhà cung cấp bên ngoài.' });
  }
  return signals;
}

export async function inspectUrlTarget(input, options = {}) {
  const target = normalizeUrlTarget(input);
  const localSignals = collectLocalUrlSignals(target);
  const privacyWarningCodes = detectSensitiveUrlData(target);
  const privacyRestricted = privacyWarningCodes.length > 0;
  if (target.ipVersion) {
    const isPublic = isPublicIpAddress(target.hostname);
    return { ...target, localSignals, privacyRestricted, privacyWarningCodes, dnsStatus:isPublic ? 'public' : 'private_or_reserved', resolvedAddressCount:1, blocked:!isPublic };
  }
  if (!options.allowDnsLookup) return { ...target, localSignals, privacyRestricted, privacyWarningCodes, dnsStatus:'not_checked', resolvedAddressCount:0, blocked:false };
  const resolver = options.lookup || dnsLookup;
  const timeoutMs = Math.max(500, Math.min(5000, Number(options.timeoutMs) || 2500));
  let timer;
  try {
    const result = await Promise.race([
      resolver(target.hostname, { all:true, verbatim:true }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('DNS_LOOKUP_TIMEOUT'),{code:'DNS_LOOKUP_TIMEOUT'})), timeoutMs); }),
    ]);
    const addresses = Array.isArray(result) ? result.map((item) => item.address).filter(Boolean) : [];
    if (!addresses.length) throw Object.assign(new Error('DNS_NO_ADDRESSES'), { code:'DNS_NO_ADDRESSES' });
    const blocked = addresses.some((address) => !isPublicIpAddress(address));
    return { ...target, localSignals, privacyRestricted, privacyWarningCodes, dnsStatus:blocked ? 'private_or_reserved' : 'public', resolvedAddressCount:addresses.length, blocked };
  } catch (error) {
    return { ...target, localSignals, privacyRestricted, privacyWarningCodes, dnsStatus:'unresolved', resolvedAddressCount:0, blocked:false, dnsErrorCode:String(error?.code || 'DNS_LOOKUP_FAILED').slice(0,50) };
  } finally { if (timer) clearTimeout(timer); }
}

export function getExternalUrlLookupBlockReason(inspection, options = {}) {
  if (inspection?.blocked) return 'PRIVATE_TARGET_BLOCKED';
  if (inspection?.privacyRestricted) return 'SENSITIVE_URL_DATA_BLOCKED';
  if (options.allowExternalLookup !== true) return 'EXTERNAL_LOOKUP_NOT_CONSENTED';
  if (options.allowDnsLookup !== true || inspection?.dnsStatus !== 'public') return 'PUBLIC_DNS_CHECK_REQUIRED';
  return null;
}

const REQUIRED_REPUTATION_PROVIDERS = Object.freeze(['virustotal', 'google_web_risk']);

/**
 * A negative reputation result is only complete when both supported providers
 * returned a valid lookup response and explicitly reported no match. A single
 * response, a 404/no-report, an error, a missing key or a license restriction
 * must never produce a clean-looking result.
 */
export function combineUrlReputationSignals(inspection, providerResults = []) {
  if (inspection?.blocked === true) return 'blocked';
  const localSignals = Array.isArray(inspection?.localSignals) ? inspection.localSignals : [];
  const results = Array.isArray(providerResults) ? providerResults : [];
  const recognizedSuccessful = results.filter((provider) =>
    REQUIRED_REPUTATION_PROVIDERS.includes(provider?.provider) && provider?.status === 'ok'
  );

  if (recognizedSuccessful.some((provider) => provider.verdict === 'malicious')) return 'malicious';
  if (recognizedSuccessful.some((provider) => provider.verdict === 'suspicious')
    || localSignals.some((signal) => signal?.severity === 'high')) return 'suspicious';
  if (localSignals.some((signal) => signal?.severity === 'medium')) return 'needs_review';

  if (recognizedSuccessful.length > 0) {
    const completeNoMatchCoverage = REQUIRED_REPUTATION_PROVIDERS.every((name) => {
      const matches = recognizedSuccessful.filter((provider) => provider.provider === name);
      return matches.length === 1 && matches[0].verdict === 'no_match';
    });
    return completeNoMatchCoverage ? 'no_known_threats' : 'limited_coverage';
  }

  if (localSignals.length) return 'needs_review';
  return 'inconclusive';
}
