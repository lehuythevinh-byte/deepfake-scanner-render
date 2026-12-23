const OBJECT = (value) => value && typeof value === 'object' && !Array.isArray(value);
const ALLOWED_OVERALL = new Set(['suspicious', 'inconclusive', 'no_obvious_anomalies', 'insufficient_data']);
const ALLOWED_IMAGE_STATUS = new Set(['suspicious', 'inconclusive', 'no_obvious_anomalies']);
const ALLOWED_CONFIDENCE = new Set(['low', 'medium', 'high']);
const ALLOWED_RISK = new Set(['low', 'medium', 'high']);
const ALLOWED_SEVERITY = new Set(['low', 'medium', 'high']);
const ALLOWED_YOUTH_RISKS = new Set(['bullying', 'blackmail', 'privacy_breach', 'financial_loss', 'psychological_pressure', 'misinformation']);

function invalid(path) {
  const error = new Error('AI_RESPONSE_SCHEMA_INVALID');
  error.name = 'AiStructuredResponseError';
  error.path = path;
  return error;
}
function objectAt(parent, key, path) {
  const value = parent?.[key];
  if (!OBJECT(value)) throw invalid(path + '.' + key);
  return value;
}
function stringAt(parent, key, path, maxLength = 3000) {
  const value = parent?.[key];
  if (typeof value !== 'string' || !value.trim()) throw invalid(path + '.' + key);
  return value.trim().slice(0, maxLength);
}
function booleanAt(parent, key, path) {
  if (typeof parent?.[key] !== 'boolean') throw invalid(path + '.' + key);
  return parent[key];
}
function enumAt(parent, key, allowed, path) {
  const value = parent?.[key];
  if (typeof value !== 'string' || !allowed.has(value)) throw invalid(path + '.' + key);
  return value;
}
function stringArrayAt(parent, key, path, maxItems = 30, maxLength = 1200) {
  const values = parent?.[key];
  if (!Array.isArray(values) || values.length > maxItems
    || values.some((value) => typeof value !== 'string' || !value.trim())) throw invalid(path + '.' + key);
  return values.map((value) => value.trim().slice(0, maxLength));
}


const RISK_SCENARIO_LABELS = new Map([
  ['SCENARIO_1_CELEB_SCAM', 'Giả danh người nổi tiếng'],
  ['SCENARIO_2_VOICE_CLONE_MONEY', 'Giả giọng người thân, đòi tiền'],
  ['SCENARIO_3_CLONE_CLASSMATE_TEACHER', 'Giả danh bạn bè hoặc giáo viên'],
  ['SCENARIO_4_FAKE_PRIZE_FEE', 'Trúng thưởng giả, đòi đóng phí'],
  ['SCENARIO_5_PHISHING_LOGIN_LINK', 'Liên kết giả, dụ đăng nhập'],
  ['SCENARIO_6_OTP_THEFT', 'Yêu cầu cung cấp mã OTP'],
  ['SCENARIO_7_SHOCKING_VIRAL_NEWS', 'Tin gây sốc, chưa có nguồn xác nhận'],
  ['SCENARIO_8_CYBERBULLYING_BLACKMAIL', 'Đe dọa hoặc bắt nạt bằng hình ảnh'],
  ['SCENARIO_9_DECEPTIVE_DEEPFAKE_ADS', 'Quảng cáo dùng hình ảnh giả mạo'],
  ['SCENARIO_10_URGENCY_PRESSURE', 'Thúc ép hành động ngay lập tức'],
]);

/** Normalize old internal scenario IDs and free-form model labels for students. */
export function normalizeRiskScenarioLabels(values) {
  if (!Array.isArray(values)) return [];
  const output = [];
  const seen = new Set();
  for (const value of values.slice(0, 30)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    const code = trimmed.match(/^(SCENARIO_[A-Z0-9_]+)/i)?.[1]?.toUpperCase();
    let label = code
      ? (RISK_SCENARIO_LABELS.get(code) || '')
      : trimmed.replace(/[_-]+/g, ' ').replace(/^\d+[.)\s-]+/, '').replace(/\s+/g, ' ').trim();
    if (!label || (!code && /^[A-Z0-9_ .:-]+$/.test(label) && /[A-Z]/.test(label))) continue;
    const words = label.split(/\s+/).filter(Boolean);
    if (words.length > 10) label = words.slice(0, 10).join(' ');
    if (label.length > 100) label = label.slice(0, 97).replace(/\s+\S*$/, '') + '…';
    const key = label.toLocaleLowerCase('vi-VN');
    if (!seen.has(key)) { seen.add(key); output.push(label); }
    if (output.length >= 12) break;
  }
  return output;
}

export function normalizeThreatScanResult(input, expectedScanMode, videoFrameSamples = []) {
  if (!OBJECT(input)) throw invalid('root');
  if (input.scanMode !== expectedScanMode) throw invalid('scanMode');

  const image = objectAt(input, 'imageAuthenticity', 'root');
  const scam = objectAt(input, 'scamRisks', 'root');
  const impersonation = objectAt(input, 'impersonationRisks', 'root');
  const youth = objectAt(input, 'youthRisks', 'root');
  const evidence = objectAt(input, 'sourcesAndEvidence', 'root');
  const guidance = objectAt(input, 'actionGuidance', 'root');

  const observations = image.observations;
  if (!Array.isArray(observations) || observations.length > 40) throw invalid('imageAuthenticity.observations');
  const normalizedObservations = observations.map((item, index) => {
    if (!OBJECT(item)) throw invalid('imageAuthenticity.observations[' + index + ']');
    const normalized = {
      category: stringAt(item, 'category', 'imageAuthenticity.observations[' + index + ']', 160),
      observation: stringAt(item, 'observation', 'imageAuthenticity.observations[' + index + ']', 1800),
      severity: enumAt(item, 'severity', ALLOWED_SEVERITY, 'imageAuthenticity.observations[' + index + ']'),
    };
    if (item.frameIndex !== undefined) {
      const frameIndex = Number(item.frameIndex);
      if (expectedScanMode !== 'video_frame' || !Number.isInteger(frameIndex)
        || frameIndex < 0 || frameIndex >= videoFrameSamples.length) {
        throw invalid('imageAuthenticity.observations[' + index + '].frameIndex');
      }
      normalized.frameIndex = frameIndex;
    }
    return normalized;
  });

  const analyzedLinks = evidence.analyzedLinks;
  if (!Array.isArray(analyzedLinks) || analyzedLinks.length > 40) throw invalid('sourcesAndEvidence.analyzedLinks');
  const normalizedLinks = analyzedLinks.map((item, index) => {
    if (!OBJECT(item)) throw invalid('sourcesAndEvidence.analyzedLinks[' + index + ']');
    return {
      url: stringAt(item, 'url', 'sourcesAndEvidence.analyzedLinks[' + index + ']', 2048),
      warning: stringAt(item, 'warning', 'sourcesAndEvidence.analyzedLinks[' + index + ']', 1200),
      isDeceptiveOrShortened: booleanAt(item, 'isDeceptiveOrShortened', 'sourcesAndEvidence.analyzedLinks[' + index + ']'),
    };
  });

  const riskTypes = youth.riskTypes;
  if (!Array.isArray(riskTypes) || riskTypes.length > ALLOWED_YOUTH_RISKS.size
    || riskTypes.some((value) => !ALLOWED_YOUTH_RISKS.has(value))) throw invalid('youthRisks.riskTypes');

  const overallStatus = enumAt(input, 'overallStatus', ALLOWED_OVERALL, 'root');

  return {
    scanMode: expectedScanMode,
    overallStatus,
    overallStatusLabel: stringAt(input, 'overallStatusLabel', 'root', 180),
    summary: stringAt(input, 'summary', 'root', 4000),
    matchedScenarioCodes: normalizeRiskScenarioLabels(stringArrayAt(input, 'matchedScenarioCodes', 'root', 30, 120)),
    imageAuthenticity: {
      status: enumAt(image, 'status', ALLOWED_IMAGE_STATUS, 'imageAuthenticity'),
      statusLabel: stringAt(image, 'statusLabel', 'imageAuthenticity', 180),
      confidenceLevel: enumAt(image, 'confidenceLevel', ALLOWED_CONFIDENCE, 'imageAuthenticity'),
      observations: normalizedObservations,
      technicalNote: stringAt(image, 'technicalNote', 'imageAuthenticity', 2000),
    },
    scamRisks: {
      detected: booleanAt(scam, 'detected', 'scamRisks'),
      riskLevel: enumAt(scam, 'riskLevel', ALLOWED_RISK, 'scamRisks'),
      title: stringAt(scam, 'title', 'scamRisks', 220),
      deceptiveTactics: stringArrayAt(scam, 'deceptiveTactics', 'scamRisks', 30, 500),
      exactQuotes: stringArrayAt(scam, 'exactQuotes', 'scamRisks', 30, 500),
      explanation: stringAt(scam, 'explanation', 'scamRisks', 2000),
    },
    impersonationRisks: {
      detected: booleanAt(impersonation, 'detected', 'impersonationRisks'),
      riskLevel: enumAt(impersonation, 'riskLevel', ALLOWED_RISK, 'impersonationRisks'),
      suspiciousIndicators: stringArrayAt(impersonation, 'suspiciousIndicators', 'impersonationRisks', 30, 500),
      accountVerificationNeeds: stringArrayAt(impersonation, 'accountVerificationNeeds', 'impersonationRisks', 30, 500),
      explanation: stringAt(impersonation, 'explanation', 'impersonationRisks', 2000),
    },
    youthRisks: {
      detected: booleanAt(youth, 'detected', 'youthRisks'),
      riskLevel: enumAt(youth, 'riskLevel', ALLOWED_RISK, 'youthRisks'),
      riskTypes: [...new Set(riskTypes)],
      studentGuidance: stringAt(youth, 'studentGuidance', 'youthRisks', 1600),
      ...(typeof youth.emergencyNotice === 'string' && youth.emergencyNotice.trim()
        ? { emergencyNotice: youth.emergencyNotice.trim().slice(0, 1000) } : {}),
    },
    sourcesAndEvidence: {
      ...(typeof evidence.extractedOcrText === 'string'
        ? { extractedOcrText: evidence.extractedOcrText.slice(0, 12000) } : {}),
      analyzedLinks: normalizedLinks,
      unverifiedGaps: stringArrayAt(evidence, 'unverifiedGaps', 'sourcesAndEvidence', 30, 800),
    },
    actionGuidance: {
      step1Stop: stringAt(guidance, 'step1Stop', 'actionGuidance', 700),
      step2Verify: stringArrayAt(guidance, 'step2Verify', 'actionGuidance', 12, 700),
      step3Protect: stringArrayAt(guidance, 'step3Protect', 'actionGuidance', 12, 700),
      step4GetHelp: stringArrayAt(guidance, 'step4GetHelp', 'actionGuidance', 12, 700),
    },
    scientificDisclaimer: stringAt(input, 'scientificDisclaimer', 'root', 1500),
  };
}
