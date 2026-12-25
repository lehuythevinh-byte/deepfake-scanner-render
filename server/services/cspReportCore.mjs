const MAX_REPORTS = 5;
const MAX_LABEL_LENGTH = 80;

function normalizeLabel(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, MAX_LABEL_LENGTH);
  return normalized || null;
}

function normalizeSource(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const source = value.trim().slice(0, 2048);
  const label = normalizeLabel(source);
  if (['inline', 'eval', 'wasm-eval', 'self', 'trusted-types-sink'].includes(label)) return label;
  if (/^data:/i.test(source)) return 'data:';
  if (/^blob:/i.test(source)) {
    try {
      const parsed = new URL(source);
      return parsed.origin && parsed.origin !== 'null' ? parsed.origin : 'blob:';
    } catch { return 'blob:'; }
  }
  try {
    const parsed = new URL(source);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin;
    return parsed.protocol.toLowerCase();
  } catch {
    return null;
  }
}

/** Reduce both legacy CSP report objects and Reporting API envelopes to safe telemetry. */
export function normalizeCspReport(value) {
  const report = value && typeof value === 'object'
    ? (value.body && typeof value.body === 'object' ? value.body
      : value['csp-report'] && typeof value['csp-report'] === 'object' ? value['csp-report']
        : value)
    : {};

  const directive = normalizeLabel(
    report.effectiveDirective || report['effective-directive']
    || report.violatedDirective || report['violated-directive'],
  );
  const disposition = normalizeLabel(report.disposition);
  const statusCode = Number(report.statusCode ?? report['status-code']);
  return {
    directive,
    disposition,
    blockedSource: normalizeSource(report.blockedURL || report.blockedUri || report['blocked-uri']),
    documentOrigin: normalizeSource(report.documentURL || report.documentUri || report['document-uri']),
    sourceOrigin: normalizeSource(report.sourceFile || report['source-file']),
    statusCode: Number.isInteger(statusCode) && statusCode >= 0 && statusCode <= 999 ? statusCode : null,
  };
}

export function normalizeCspReportBatch(payload) {
  const candidates = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' ? [payload] : [];
  return candidates.slice(0, MAX_REPORTS)
    .map(normalizeCspReport)
    .filter(report => report.directive || report.blockedSource || report.documentOrigin || report.sourceOrigin);
}
