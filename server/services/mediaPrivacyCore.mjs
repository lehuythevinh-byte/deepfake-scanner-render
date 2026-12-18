const EMAIL_PATTERN = /(?:^|[^\p{L}\p{N}._%+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}(?![\p{L}\p{N}.-])/giu;
const NATIONAL_ID_PATTERN = /(?:^|[^\d])\d{12}(?!\d)/g;
const VIETNAM_PHONE_PATTERN = /(?:^|[^\d])(?:\+84|0084|0)(?:[\s().-]*\d){8,10}(?!\d)/g;
const ADDRESS_PATTERN = /(?:^|[^\p{L}\p{N}])\d{1,5}\s+(?:đường|duong|ngõ|ngo|ngách|ngach|phố|pho|thôn|thon|xóm|xom|tổ|to|ấp|ap)(?=$|[^\p{L}\p{N}])/iu;
const QR_PATTERN = /(?:mã\s*qr|qr\s*code|qr\s*thanh\s*toán|quét\s*mã)/iu;

function stringsOnly(values) {
  if (Array.isArray(values)) return values.filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim());
  return typeof values === 'string' && values.trim() ? [values.trim()] : [];
}
function countMatches(text, pattern) {
  pattern.lastIndex = 0;
  let count = 0;
  while (pattern.exec(text)) count += 1;
  pattern.lastIndex = 0;
  return count;
}

/** Return category labels only: never return, log or persist matched private values. */
export function detectPersonalDataExposure(textParts = [], visualCues = []) {
  const combinedText = stringsOnly(textParts).join('\n');
  const cues = stringsOnly(visualCues).join('\n');
  const categories = [];
  const categoryCounts = {};
  const add = (label, count) => {
    if (count > 0 && !categories.includes(label)) {
      categories.push(label);
      categoryCounts[label] = count;
    }
  };
  add('Email', countMatches(combinedText, EMAIL_PATTERN));
  add('Số định danh 12 chữ số', countMatches(combinedText, NATIONAL_ID_PATTERN));
  add('Số điện thoại', countMatches(combinedText, VIETNAM_PHONE_PATTERN));
  if (ADDRESS_PATTERN.test(combinedText)) add('Địa chỉ', 1);
  if (QR_PATTERN.test(cues) || QR_PATTERN.test(combinedText)) add('Mã QR có thể chứa dữ liệu riêng tư', 1);
  return {
    detected: categories.length > 0,
    categories,
    categoryCounts,
    note: categories.length ? 'Đã phát hiện loại dữ liệu có thể nhận diện cá nhân. Hãy che hoặc xóa trước khi chia sẻ công khai.' : '',
  };
}

/** Minimal audit projection: do not retain OCR, media text, filenames or raw model evidence. */
export function buildPrivacySafeMediaAuditSnapshot(report = {}) {
  const evidence = report?.evidenceReport && typeof report.evidenceReport === 'object' ? report.evidenceReport : {};
  const sources = Array.isArray(evidence.sources) ? evidence.sources : [];
  const findings = Array.isArray(report?.mediaAuthenticityFindings) ? report.mediaAuthenticityFindings : [];
  const privacy = report?.imageContentAnalysis?.privacyExposure || {};
  const allowedStatuses = new Set(['suspicious', 'inconclusive', 'no_obvious_anomalies', 'insufficient_data']);
  return {
    version: 'privacy-minimized-v1',
    overallStatus: allowedStatuses.has(report?.overallStatus) ? report.overallStatus : 'inconclusive',
    evidenceCoverage: ['two_engine_review', 'partial_review', 'insufficient'].includes(evidence.evidenceCoverage) ? evidence.evidenceCoverage : 'insufficient',
    providers: sources.map((source) => ({
      provider: String(source?.provider || '').slice(0, 40),
      status: String(source?.status || 'unknown').slice(0, 40),
      scoreCoverage: String(source?.scoreCoverage || 'unavailable').slice(0, 30),
      sampledFrameCount: Number.isInteger(source?.sampledFrameCount) ? source.sampledFrameCount : null,
    })),
    findingTypes: findings.map((finding) => ({
      type: String(finding?.type || 'unknown').slice(0, 80),
      status: String(finding?.status || 'unknown').slice(0, 40),
      evidenceSource: String(finding?.evidenceSource || 'unknown').slice(0, 60),
    })),
    privacyExposure: { detected: Boolean(privacy?.detected), categories: stringsOnly(privacy?.categories).slice(0, 12) },
  };
}
