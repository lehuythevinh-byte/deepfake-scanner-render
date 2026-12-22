const SOURCE_ORIGIN = 'https://bocongan.gov.vn';
export const BCA_THREAT_CATEGORY_URL = SOURCE_ORIGIN + '/chuyen-muc/canh-bao-toi-pham-1750063351';

const DIGITAL_CONTEXT_TERMS = [
  'website', 'trang web', 'web gia', 'duong link', 'link la',
  'khong gian mang', 'mang xa hoi', 'facebook', 'tiktok', 'zalo',
  'telegram', 'internet', 'truc tuyen', 'online', 'livestream',
  'otp', 'sms', 'email', 'tin nhan', 'cuoc goi', 'ung dung',
  'tai khoan ngan hang', 'du lieu ca nhan', 'thong tin ca nhan',
  'chuyen khoan', 'ma xac thuc', 'dien thoai',
];
const DIGITAL_RISK_TERMS = [
  'lua dao', 'gia mao', 'mao danh', 'chiem doat', 'danh cap',
  'canh giac', 'canh bao', 'xam nhap', 'tan cong', 'phat tan',
  'doc hai', 'hack', 'trom cap', 'gia giong',
];
const SPECIFIC_DIGITAL_THREATS = ['ma doc', 'deepfake', 'phishing', 'bat coc online'];

function decodeEntities(value) {
  return String(value || '')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_match, code) => {
      const number = code[0].toLowerCase() === 'x'
        ? Number.parseInt(code.slice(1), 16)
        : Number.parseInt(code, 10);
      return Number.isFinite(number) && number >= 0 && number <= 0x10ffff
        ? String.fromCodePoint(number)
        : ' ';
    })
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function textFromHtml(value) {
  return decodeEntities(String(value || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVietnameseDate(value) {
  const match = String(value || '').match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('vi-VN');
}

function isRelevant(title, summary) {
  const searchable = normalizeSearchText(title + ' ' + summary);
  if (SPECIFIC_DIGITAL_THREATS.some((term) => searchable.includes(term))) return true;
  const hasDigitalContext = DIGITAL_CONTEXT_TERMS.some((term) => searchable.includes(term));
  const hasThreatSignal = DIGITAL_RISK_TERMS.some((term) => searchable.includes(term));
  return hasDigitalContext && hasThreatSignal;
}

/**
 * Parse semantic article cards from the Ministry of Public Security's
 * official "Cảnh báo tội phạm" category. Only same-origin /bai-viet URLs
 * with explicit Vietnamese publication dates are admitted.
 */
export function parseBcaThreatCategoryHtml(html, options = {}) {
  if (typeof html !== 'string' || html.length > 2_000_000) return [];
  const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
  const maxAgeDays = Math.max(1, Math.min(90, Number(options.maxAgeDays) || 45));
  const maxItems = Math.max(1, Math.min(12, Number(options.maxItems) || 6));
  const oldestAllowed = now - maxAgeDays * 24 * 60 * 60 * 1000;
  const cards = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)];
  const seen = new Set();
  const items = [];

  for (const match of cards) {
    const card = match[1] || '';
    const titleMatch = card.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
    const summaryMatch = card.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    if (!titleMatch) continue;
    const title = textFromHtml(titleMatch[1]).slice(0, 180);
    const summary = textFromHtml(summaryMatch?.[1] || '').slice(0, 1200);
    if (title.length < 8 || !summary || !isRelevant(title, summary)) continue;

    const hrefs = [...card.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)]
      .map((item) => item[1]);
    let articleUrl = '';
    for (const href of hrefs) {
      try {
        const parsed = new URL(decodeEntities(href), BCA_THREAT_CATEGORY_URL);
        if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'bocongan.gov.vn' ||
            !parsed.pathname.startsWith('/bai-viet/') || parsed.username || parsed.password) continue;
        parsed.search = '';
        parsed.hash = '';
        articleUrl = parsed.toString();
        break;
      } catch { /* Ignore malformed hrefs. */ }
    }
    if (!articleUrl || seen.has(articleUrl)) continue;

    const dateTexts = [...card.matchAll(/<(?:span|time)\b[^>]*>([\s\S]*?)<\/(?:span|time)>/gi)]
      .map((item) => textFromHtml(item[1]));
    const publishedDate = dateTexts.map(parseVietnameseDate).find(Boolean);
    if (!publishedDate || publishedDate.getTime() > now + 24 * 60 * 60 * 1000 ||
        publishedDate.getTime() < oldestAllowed) continue;

    seen.add(articleUrl);
    items.push({
      id: articleUrl.match(/-(\d{6,})$/)?.[1] || articleUrl,
      title,
      summary,
      sourceName: 'Cổng Thông tin điện tử Bộ Công an',
      sourceUrl: articleUrl,
      publishedAt: publishedDate.toISOString(),
      fetchedAt: new Date(now).toISOString(),
      evidenceType: 'reported_pattern',
    });
    if (items.length >= maxItems) break;
  }

  return items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export async function fetchOfficialBcaThreatFeed(options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = Math.max(1000, Math.min(12000, Number(options.timeoutMs) || 8000));
  try {
    const response = await fetchImpl(BCA_THREAT_CATEGORY_URL, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        accept: 'text/html,application/xhtml+xml',
        'user-agent': 'DeepfakeScanner-ThreatIntel/1.0 (+https://deepfake-scanner-safety-center.onrender.com)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const finalUrl = new URL(response.url || BCA_THREAT_CATEGORY_URL);
    if (!response.ok || finalUrl.protocol !== 'https:' || finalUrl.hostname !== 'bocongan.gov.vn' ||
        !finalUrl.pathname.startsWith('/chuyen-muc/')) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_UNAVAILABLE' };
    }
    const contentType = String(response.headers?.get?.('content-type') || '');
    if (contentType && !contentType.toLowerCase().includes('text/html')) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'INVALID_CONTENT_TYPE' };
    }
    const length = Number(response.headers?.get?.('content-length') || 0);
    if (length > 2_000_000) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    }
    const html = await response.text();
    if (html.length > 2_000_000) {
      return { status: 'unavailable', items: [], source: null, errorCode: 'SOURCE_TOO_LARGE' };
    }
    const items = parseBcaThreatCategoryHtml(html, options);
    return {
      status: items.length ? 'ok' : 'empty',
      items,
      source: { title: 'Cảnh báo tội phạm — Bộ Công an', url: BCA_THREAT_CATEGORY_URL },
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

/** Return true only when the persisted source metadata includes a real BCA article URL. */
export function hasOfficialBcaSource(sources) {
  if (!Array.isArray(sources)) return false;
  return sources.some((source) => {
    if (typeof source?.url !== 'string') return false;
    try {
      const parsed = new URL(source.url);
      return parsed.protocol === 'https:' &&
        parsed.hostname.toLowerCase() === 'bocongan.gov.vn' &&
        parsed.pathname.startsWith('/bai-viet/');
    } catch {
      return false;
    }
  });
}

export const OFFICIAL_BCA_SOURCE_VERSION = 2;

export function hasCurrentOfficialBcaSourceCache(sources, parserVersion) {
  return Number(parserVersion) === OFFICIAL_BCA_SOURCE_VERSION && hasOfficialBcaSource(sources);
}
