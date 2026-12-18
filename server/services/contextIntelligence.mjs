const MAX_TEXT = 1400;
const MAX_LIST = 8;

function cleanText(value, max = MAX_TEXT) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function cleanList(value, maxItems = MAX_LIST, itemMax = 1200) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string' && item.trim())
    .slice(0, maxItems)
    .map((item) => cleanText(item, itemMax));
}

function normalizeSourceType(value) {
  if (typeof value !== 'string') return 'unclear';
  const normalized = value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_-]+/g, '');
  if (['visible', 'observed', 'direct', 'directobservation', 'directlyobserved', 'quan sat truc tiep', 'quansattructiep', 'nhinthay', 'ocr'].includes(normalized)) return 'visible';
  if (['inferred', 'inference', 'derived', 'estimated', 'suyra', 'suyluan', 'suytu'].includes(normalized)) return 'inferred';
  return 'unclear';
}
function safeNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= 1e15 ? number : null;
}
function evaluate(operation, operands) {
  if (!Array.isArray(operands) || operands.length < 2) return null;
  const values = operands.map(safeNumber);
  if (values.some((value) => value === null)) return null;
  const [first, second, ...rest] = values;
  switch (operation) {
    case 'add': return values.reduce((sum, value) => sum + value, 0);
    case 'subtract': return values.slice(1).reduce((result, value) => result - value, first);
    case 'multiply': return values.reduce((result, value) => result * value, 1);
    case 'divide':
      if (second === 0 || rest.some((value) => value === 0)) return null;
      return values.slice(1).reduce((result, value) => result / value, first);
    default: return null;
  }
}
function normalizeCalculation(raw, currency) {
  const operation = ['add', 'subtract', 'multiply', 'divide'].includes(String(raw?.operation))
    ? String(raw.operation)
    : 'unknown';
  const operands = Array.isArray(raw?.operands)
    ? raw.operands.map(safeNumber).filter((value) => value !== null)
    : [];
  const calculatedResult = operation === 'unknown' ? null : evaluate(operation, operands);
  const claimedResult = safeNumber(raw?.claimedResult);
  let matchesClaim = null;
  let validation = 'not_checkable';
  if (calculatedResult !== null) {
    if (claimedResult === null) {
      validation = 'computed';
    } else {
      const tolerance = String(currency || '').toUpperCase() === 'VND' ? 1 : 0.01;
      matchesClaim = Math.abs(calculatedResult - claimedResult) <= tolerance;
      validation = matchesClaim ? 'verified' : 'mismatch';
    }
  }
  return {
    label: cleanText(raw?.label, 100) || 'Phép tính',
    operation,
    operands,
    claimedResult,
    calculatedResult,
    matchesClaim,
    evidence: cleanText(raw?.evidence, 240),
    explanation: cleanText(raw?.explanation, 240),
    validation,
  };
}

export function normalizeContextIntelligence(raw, options = {}) {
  const financialRaw = raw?.financialAnalysis && typeof raw.financialAnalysis === 'object'
    ? raw.financialAnalysis
    : {};
  const currency = cleanText(financialRaw.currency, 8).toUpperCase() || 'VND';
  const amounts = (Array.isArray(financialRaw.amounts) ? financialRaw.amounts : [])
    .slice(0, 8)
    .map((item) => ({
      label: cleanText(item?.label, 220) || 'Khoản tiền',
      amount: safeNumber(item?.amount) ?? 0,
      currency: cleanText(item?.currency, 8).toUpperCase() || currency,
      kind: cleanText(item?.kind, 50) || 'other',
      sourceType: normalizeSourceType(item?.sourceType),
      evidence: cleanText(item?.evidence, 1200),
    }))
    .filter((item) => item.amount > 0);

  const calculations = (Array.isArray(financialRaw.calculations) ? financialRaw.calculations : [])
    .slice(0, 6)
    .map((item) => normalizeCalculation(item, currency));
  const autoMismatchNotes = calculations
    .filter((item) => item.validation === 'mismatch')
    .map((item) => item.label + ': kết quả ghi trong nội dung không khớp với phép tính máy chủ.');
  const riskLevel = ['none', 'low', 'medium', 'high', 'unverified'].includes(String(raw?.riskAssessment?.level))
    ? String(raw.riskAssessment.level)
    : 'unverified';
  const suitabilityStatusIsValid = ['appropriate', 'caution', 'not_appropriate', 'unverified'].includes(String(raw?.studentSuitability?.status));
  const suitabilityStatus = suitabilityStatusIsValid ? String(raw.studentSuitability.status) : 'unverified';

  return {
    contentCategory: cleanText(raw?.contentCategory, 70) || (options.mediaType === 'video' ? 'Video' : 'Ảnh'),
    title: cleanText(raw?.title, 260) || 'Phân tích nội dung media',
    primaryTopic: cleanText(raw?.primaryTopic, 600),
    executiveSummary: cleanText(raw?.executiveSummary, 480)
      || cleanText(options.fallbackDescription, 1200)
      || 'Chưa thể tạo tóm tắt đáng tin cậy: Claude chưa trả về mô tả nội dung có thể kiểm chứng. Hãy thử ảnh rõ hơn hoặc quét lại.',
    userQuestionAnswer: cleanText(raw?.userQuestionAnswer, 500),
    keyFacts: (Array.isArray(raw?.keyFacts) ? raw.keyFacts : [])
      .slice(0, 6)
      .map((item) => ({
        label: cleanText(item?.label, 220) || 'Thông tin',
        value: cleanText(item?.value, 1000),
        evidence: cleanText(item?.evidence, 1200),
        sourceType: normalizeSourceType(item?.sourceType),
        priority: ['high', 'medium', 'low'].includes(String(item?.priority))
          ? String(item.priority)
          : 'medium',
      }))
      .filter((item) => item.value),
    participants: (Array.isArray(raw?.participants) ? raw.participants : [])
      .slice(0, 5)
      .map((item) => ({
        role: cleanText(item?.role, 220),
        action: cleanText(item?.action, 1200),
        evidence: cleanText(item?.evidence, 1000),
      }))
      .filter((item) => item.role || item.action),
    financialAnalysis: {
      applicable: Boolean(financialRaw.applicable),
      currency,
      amounts,
      calculations,
      inconsistencies: cleanList(financialRaw.inconsistencies, 5),
      note: cleanText(financialRaw.note, 260),
    },
    timeline: (Array.isArray(raw?.timeline) ? raw.timeline : [])
      .slice(0, 6)
      .map((item) => ({
        time: cleanText(item?.time, 40),
        actorRole: cleanText(item?.actorRole, 70),
        event: cleanText(item?.event, 1200),
        evidence: cleanText(item?.evidence, 1000),
      }))
      .filter((item) => item.event),
    inconsistencies: (Array.isArray(raw?.inconsistencies) ? raw.inconsistencies : [])
      .slice(0, 5)
      .map((item) => ({
        title: cleanText(item?.title, 240),
        evidence: cleanText(item?.evidence, 1200),
        whyItMatters: cleanText(item?.whyItMatters, 1200),
        severity: ['low', 'medium', 'high'].includes(String(item?.severity))
          ? String(item.severity)
          : 'low',
      }))
      .filter((item) => item.title && (item.evidence || item.whyItMatters)),
    riskAssessment: {
      level: riskLevel,
      rationale: cleanText(raw?.riskAssessment?.rationale, 1200)
        || 'Chưa có đủ căn cứ để đánh giá rủi ro ngữ cảnh.',
      flags: cleanList(raw?.riskAssessment?.flags, 5),
    },
    studentSuitability: {
      status: suitabilityStatus,
      rationale: (suitabilityStatusIsValid ? cleanText(raw?.studentSuitability?.rationale, 360) : '')
        || 'Chưa đủ dữ liệu để xác định mức độ phù hợp với học sinh THCS.',
      concerns: cleanList(raw?.studentSuitability?.concerns, 3, 220),
    },
    recommendedActions: cleanList(raw?.recommendedActions, 4, 360),
    openQuestions: cleanList(raw?.openQuestions, 3, 300),
    financialCheckNotes: autoMismatchNotes,
    userQuestion: cleanText(options.userQuestion, 300),
  };
}
