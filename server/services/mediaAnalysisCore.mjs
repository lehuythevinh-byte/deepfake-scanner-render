const asObject = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const asText = (value) => typeof value === 'string' ? value.trim() : '';
const hasText = (value) => asText(value).length >= 3;
const hasItems = (value) => Array.isArray(value) && value.some((item) => {
  if (typeof item === 'string') return hasText(item);
  if (!item || typeof item !== 'object') return false;
  return Object.values(item).some((field) => typeof field === 'string' && hasText(field));
});

/**
 * A syntactically valid JSON object is not automatically a successful vision result.
 * Require at least one concrete observation or extracted piece of content.
 */
export function hasUsableClaudeMediaAnalysis(value) {
  const root = asObject(value);
  const image = asObject(root.imageContentAnalysis);
  const context = asObject(root.contextAnalysis);
  const evidence = asObject(root.sourcesAndEvidence);
  const textFields = [
    root.summary,
    image.contentType,
    image.description,
    image.sceneContext,
    context.primaryTopic,
    context.executiveSummary,
    context.userQuestionAnswer,
    evidence.extractedOcrText,
  ];
  if (textFields.some(hasText)) return true;

  const listFields = [
    image.objectsAndEntities,
    image.visibleText,
    image.visualRegions,
    image.additionalDetections,
    image.recommendedChecks,
    context.keyFacts,
    context.participants,
    context.timeline,
    context.inconsistencies,
    context.financialAnalysis?.amounts,
    context.financialAnalysis?.calculations,
    root.mediaAuthenticityFindings,
    root.documentIntegrityChecks,
    root.videoFrameAnalyses,
    evidence.analyzedLinks,
  ];
  return listFields.some(hasItems);
}

function normalizeEvidence(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Keep only exact quotes that can be found in OCR/visible/user supplied evidence.
 * This prevents a generated explanation from becoming a fraud finding by itself.
 */
export function keepGroundedQuotes(quotes, evidenceParts = []) {
  if (!Array.isArray(quotes)) return [];
  const evidence = normalizeEvidence(evidenceParts.filter((part) => typeof part === 'string').join('\n'));
  if (!evidence) return [];
  const seen = new Set();
  return quotes
    .filter((quote) => typeof quote === 'string' && quote.trim())
    .map((quote) => quote.trim())
    .filter((quote) => {
      const normalized = normalizeEvidence(quote);
      if (normalized.length < 3 || !evidence.includes(normalized) || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

/**
 * Combine two separate roles:
 * - Sightengine: only source for AI-generated / Deepfake detector verdicts.
 * - Claude: content/OCR/context; its suspicions require evidence and cannot replace the detector.
 */
export function combineMediaVerdict({
  detectorStatus = 'inconclusive',
  detectorHasCompleteData = false,
  claudeAvailable = false,
  hasGroundedContentRisk = false,
  hasReviewCue = false,
} = {}) {
  if (detectorStatus === 'suspicious') {
    return {
      status: 'suspicious',
      label: 'CÓ TÍN HIỆU AI/DEEPFAKE ĐÁNG NGỜ',
      reason: 'detector_signal',
    };
  }
  if (hasGroundedContentRisk) {
    return {
      status: 'suspicious',
      label: 'NỘI DUNG CÓ DẤU HIỆU RỦI RO',
      reason: 'grounded_content_risk',
    };
  }
  if (detectorStatus === 'inconclusive' || hasReviewCue) {
    return {
      status: 'inconclusive',
      label: 'CHƯA ĐỦ CĂN CỨ',
      reason: 'review_required',
    };
  }
  if (detectorStatus === 'no_obvious_anomalies' && detectorHasCompleteData && claudeAvailable) {
    return {
      status: 'no_obvious_anomalies',
      label: 'CHƯA PHÁT HIỆN DẤU HIỆU ĐÁNG NGỜ',
      reason: 'two_engine_review',
    };
  }
  if (detectorStatus === 'no_obvious_anomalies' && detectorHasCompleteData) {
    return {
      status: 'inconclusive',
      label: 'DETECTOR ĐÃ QUÉT, NHƯNG AI CHƯA ĐỌC ĐƯỢC NỘI DUNG',
      reason: 'detector_only',
    };
  }
  if (claudeAvailable) {
    return {
      status: 'inconclusive',
      label: 'ĐÃ ĐỌC NỘI DUNG, CHƯA ĐỦ DỮ LIỆU AI/DEEPFAKE',
      reason: 'content_only',
    };
  }
  return {
    status: 'insufficient_data',
    label: 'KHÔNG THỂ ĐÁNH GIÁ',
    reason: 'both_unavailable',
  };
}
