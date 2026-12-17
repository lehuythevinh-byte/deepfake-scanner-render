const COMPLEX_RISK_SIGNAL_GROUPS = [
  /mạo danh|giả danh|nhận là|impersonat|spoof/i,
  /tống tiền|đe dọa|đe doạ|uy hiếp|bắt nạt|phát tán|bôi nhọ|blackmail|extort/i,
  /(?:\bOTP\b)|mã xác thực|mật khẩu|đăng nhập|chiếm quyền|tài khoản bị/i,
  /chuyển tiền|gửi tiền|thanh toán|ngân hàng|ví điện tử|mã giao dịch/i,
  /deepfake|face[\s-]?swap|giả giọng|giọng nói giả|voice clone|video giả|ảnh ghép/i,
  /chuyển (?:sang|qua) (?:zalo|telegram|whatsapp)|video call|gọi video|cuộc gọi|liên hệ qua/i,
];

/**
 * Escalate text-only scans only when at least two independent risk dimensions
 * are present. A single keyword or urgency phrase is not enough.
 */
export function hasMultipleIndependentRiskSignals(value = '') {
  const text = String(value ?? '').normalize('NFC');
  return COMPLEX_RISK_SIGNAL_GROUPS.reduce((count, pattern) => count + Number(pattern.test(text)), 0) >= 2;
}

/**
 * Select the Claude task tier. Images and extracted video frames always use Opus;
 * ordinary text scans use Sonnet unless multiple independent risk dimensions exist.
 */
export function resolveScanClaudeTask({
  hasImage = false,
  mediaType = '',
  scanMode = '',
  evidenceText = '',
} = {}) {
  const normalizedMediaType = String(mediaType ?? '').trim().toLowerCase();
  const normalizedScanMode = String(scanMode ?? '').trim().toLowerCase();

  if (Boolean(hasImage) || normalizedMediaType === 'video' || normalizedScanMode === 'video_frame') {
    return 'image_forensics';
  }
  return hasMultipleIndependentRiskSignals(evidenceText) ? 'complex_case' : 'text_analysis';
}


const SCENARIO_STOP_WORDS = new Set([
  'anh','chị','em','bạn','của','các','cho','có','cần','đang','được','để','đến','đó','đây',
  'do','gì','hay','khi','không','là','lại','làm','mà','một','này','nếu','như','những',
  'ra','rằng','sau','sẽ','theo','thì','trong','trên','từ','và','với','về','vào','rất',
  'nội','dung','thông','tin','trường','hợp','người','yêu','cầu','hệ','thống','tình','huống','danh',
]);

function tokenizeScenarioText(value) {
  const matches = String(value ?? '').normalize('NFC').toLocaleLowerCase('vi-VN').match(/[\p{L}\p{N}]{3,}/gu) || [];
  return new Set(matches.filter((token) => !SCENARIO_STOP_WORDS.has(token)));
}

/**
 * Keep only the few threat-intelligence notes that overlap with the actual
 * user evidence. The user evidence itself is never truncated or rewritten.
 * These notes are background hints, not a whitelist of known scam patterns.
 */
export function selectRelevantThreatScenarios(evidenceText, scenarios, limit = 3) {
  const safeLimit = Number.isInteger(limit) ? Math.max(0, Math.min(5, limit)) : 3;
  if (!safeLimit || !Array.isArray(scenarios) || scenarios.length === 0) return [];
  const evidenceTokens = tokenizeScenarioText(evidenceText);
  if (evidenceTokens.size === 0) return [];

  return scenarios.map((scenario, index) => {
    const titleTokens = tokenizeScenarioText(scenario?.title);
    const summaryTokens = tokenizeScenarioText(scenario?.summary);
    const signTokens = tokenizeScenarioText(Array.isArray(scenario?.signs) ? scenario.signs.join(' ') : '');
    let score = 0;
    for (const token of titleTokens) if (evidenceTokens.has(token)) score += 3;
    for (const token of signTokens) if (evidenceTokens.has(token)) score += 2;
    for (const token of summaryTokens) if (evidenceTokens.has(token)) score += 1;
    return { scenario, index, score };
  }).filter((item) => item.score >= 5)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, safeLimit)
    .map(({ scenario }) => ({
      title: String(scenario.title || '').slice(0, 120),
      evidenceType: ['reported_pattern', 'emerging_pattern', 'proactive_scenario'].includes(scenario.evidenceType)
        ? scenario.evidenceType : 'proactive_scenario',
      summary: String(scenario.summary || '').slice(0, 180),
      signs: (Array.isArray(scenario.signs) ? scenario.signs : []).slice(0, 2)
        .map((sign) => String(sign).slice(0, 120)),
    }));
}
