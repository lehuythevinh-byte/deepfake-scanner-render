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
export function buildPrivacySafeMediaAuditSnapshot(report = {}, metadata = {}) {
  const evidence = report?.evidenceReport && typeof report.evidenceReport === 'object' ? report.evidenceReport : {};
  const sources = Array.isArray(evidence.sources) ? evidence.sources : [];
  const findings = Array.isArray(report?.mediaAuthenticityFindings) ? report.mediaAuthenticityFindings : [];
  const privacy = report?.imageContentAnalysis?.privacyExposure || report?.privacyExposure || {};
  const allowedStatuses = new Set(['suspicious', 'inconclusive', 'no_obvious_anomalies', 'insufficient_data']);
  const allowedRiskLevels = new Set(['low', 'medium', 'high']);
  const allowedFindingStatuses = new Set(['suspected', 'visual_cue', 'needs_external_verification', 'not_observed']);
  const allowedFindingTypes = new Set(['ai_generated_or_ai_edited', 'ai_generated_portrait', 'face_swap_or_deepfake', 'document_manipulation', 'synthetic_voice', 'other']);
  const allowedSources = new Set(['sightengine', 'claude_visual_review', 'native_detector_score', 'unknown']);
  const allowedModes = new Set(['image', 'video_frame', 'message_scam', 'link_scan', 'unknown']);
  const safeScore = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  const safeInt = (value, min = 0, max = 600) => Number.isInteger(value) && value >= min && value <= max ? value : null;
  const detector = report?.providerComparison?.sightengine || {};
  const detectorFrames = Array.isArray(report?.videoEvidence?.sightengineFrames) ? report.videoEvidence.sightengineFrames : [];
  const agreementCategories = Array.isArray(report?.evidenceAgreement?.categories) ? report.evidenceAgreement.categories : [];
  const safeRelations = new Set(['both_signal', 'detector_only', 'claude_observation_only', 'neither_observed', 'partial_data', 'insufficient_data']);
  const safeBands = new Set(['low', 'review', 'strong', 'unavailable']);
  const safeRiskTypes = new Set(['bullying', 'blackmail', 'privacy_breach', 'financial_loss', 'psychological_pressure', 'misinformation']);
  const safePrivacyCategories = new Set(['Email', 'Số định danh 12 chữ số', 'Số điện thoại', 'Địa chỉ', 'Mã QR có thể chứa dữ liệu riêng tư']);
  return {
    version: 'privacy-minimized-v2',
    scanMode: allowedModes.has(metadata?.scanMode) ? metadata.scanMode : 'unknown',
    overallStatus: allowedStatuses.has(report?.overallStatus) ? report.overallStatus : 'inconclusive',
    imageAuthenticity: {
      status: allowedStatuses.has(report?.imageAuthenticity?.status) ? report.imageAuthenticity.status : 'unknown',
      confidenceLevel: ['low', 'medium', 'high'].includes(report?.imageAuthenticity?.confidenceLevel) ? report.imageAuthenticity.confidenceLevel : 'unknown',
    },
    evidenceCoverage: ['two_engine_review', 'partial_review', 'insufficient'].includes(evidence.evidenceCoverage) ? evidence.evidenceCoverage : 'insufficient',
    providers: sources.slice(0, 6).map((source) => ({
      provider: ['Sightengine', 'Anthropic', 'Claude'].includes(source?.provider) ? source.provider : 'unknown',
      status: ['completed', 'failed', 'unavailable', 'not_configured', 'partial'].includes(source?.status) ? source.status : 'unknown',
      scoreCoverage: ['complete', 'partial', 'unavailable'].includes(source?.scoreCoverage) ? source.scoreCoverage : 'unavailable',
      sampledFrameCount: safeInt(source?.sampledFrameCount, 0, 600),
    })),
    detectorScores: {
      aiGenerated: safeScore(Array.isArray(detector?.frames) ? detector?.summary?.aiGenerated?.max : detector?.aiGeneratedScore),
      deepfake: safeScore(Array.isArray(detector?.frames) ? detector?.summary?.deepfake?.max : detector?.deepfakeScore),
    },
    findingTypes: findings.slice(0, 30).map((finding) => ({
      type: allowedFindingTypes.has(finding?.type) ? finding.type : 'other',
      status: allowedFindingStatuses.has(finding?.status) ? finding.status : 'needs_external_verification',
      evidenceSource: allowedSources.has(finding?.evidenceSource) ? finding.evidenceSource : 'unknown',
    })),
    evidenceAgreement: agreementCategories.slice(0, 6).map((category) => ({
      key: ['ai_generated', 'deepfake'].includes(category?.key) ? category.key : 'other',
      relation: safeRelations.has(category?.relation) ? category.relation : 'insufficient_data',
      detectorScore: safeScore(category?.detector?.maxScore),
      detectorBand: safeBands.has(category?.detector?.band) ? category.detector.band : 'unavailable',
      claudeObservationCount: safeInt(category?.claude?.observationCount, 0, 30) ?? 0,
    })),
    videoEvidence: {
      durationSeconds: typeof report?.videoEvidence?.durationSeconds === 'number'
        && Number.isFinite(report.videoEvidence.durationSeconds)
        && report.videoEvidence.durationSeconds >= 0 && report.videoEvidence.durationSeconds <= 600
        ? report.videoEvidence.durationSeconds : null,
      sampledFrameCount: Math.min(12, detectorFrames.length),
      frames: detectorFrames.slice(0, 12).map((frame, index) => ({
        frameIndex: safeInt(frame?.frameIndex, 0, 599) ?? index,
        timestampSeconds: typeof frame?.timestampSeconds === 'number'
          && Number.isFinite(frame.timestampSeconds)
          && frame.timestampSeconds >= 0 && frame.timestampSeconds <= 600
          ? frame.timestampSeconds : null,
        aiGeneratedScore: safeScore(frame?.aiGeneratedScore),
        deepfakeScore: safeScore(frame?.deepfakeScore),
      })),
    },
    scamRisk: {
      detected: typeof report?.scamRisks?.detected === 'boolean' ? report.scamRisks.detected : null,
      riskLevel: allowedRiskLevels.has(report?.scamRisks?.riskLevel) ? report.scamRisks.riskLevel : 'unknown',
    },
    impersonationRisk: {
      detected: typeof report?.impersonationRisks?.detected === 'boolean' ? report.impersonationRisks.detected : null,
      riskLevel: allowedRiskLevels.has(report?.impersonationRisks?.riskLevel) ? report.impersonationRisks.riskLevel : 'unknown',
    },
    youthRisk: {
      detected: typeof report?.youthRisks?.detected === 'boolean' ? report.youthRisks.detected : null,
      riskLevel: allowedRiskLevels.has(report?.youthRisks?.riskLevel) ? report.youthRisks.riskLevel : 'unknown',
      riskTypes: stringsOnly(report?.youthRisks?.riskTypes).filter((value) => safeRiskTypes.has(value)).slice(0, 8),
    },
    privacyExposure: {
      detected: typeof privacy?.detected === 'boolean' ? privacy.detected : null,
      categories: stringsOnly(privacy?.categories).filter((value) => safePrivacyCategories.has(value)).slice(0, 8),
    },
  };
}

/** Re-project a stored report snapshot into the tiny, strict shape SafeBot is allowed to see. */
export function buildSafeBotReportContext(snapshot = {}) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
  const statuses = new Set(['suspicious', 'inconclusive', 'no_obvious_anomalies', 'insufficient_data', 'unknown']);
  const relations = new Set(['both_signal', 'detector_only', 'claude_observation_only', 'neither_observed', 'partial_data', 'insufficient_data']);
  const bands = new Set(['low', 'review', 'strong', 'unavailable']);
  const score = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  const safeRisk = (value) => ['low', 'medium', 'high'].includes(value) ? value : 'unknown';
  const frames = Array.isArray(snapshot.videoEvidence?.frames) ? snapshot.videoEvidence.frames.slice(0, 12).map((frame, index) => ({
    frameIndex: Number.isInteger(frame?.frameIndex) && frame.frameIndex >= 0 && frame.frameIndex <= 599
      ? frame.frameIndex : index,
    timestampSeconds: typeof frame?.timestampSeconds === 'number'
      && Number.isFinite(frame.timestampSeconds)
      && frame.timestampSeconds >= 0 && frame.timestampSeconds <= 600
      ? frame.timestampSeconds : null,
    aiGeneratedScore: score(frame?.aiGeneratedScore),
    deepfakeScore: score(frame?.deepfakeScore),
  })) : [];
  return {
    version: 'SafeBotReportContext-v1',
    scanMode: ['image', 'video_frame', 'message_scam', 'link_scan', 'unknown'].includes(snapshot.scanMode) ? snapshot.scanMode : 'unknown',
    overallStatus: statuses.has(snapshot.overallStatus) ? snapshot.overallStatus : 'unknown',
    imageAuthenticity: { status: statuses.has(snapshot.imageAuthenticity?.status) ? snapshot.imageAuthenticity.status : 'unknown',
      confidenceLevel: ['low', 'medium', 'high'].includes(snapshot.imageAuthenticity?.confidenceLevel) ? snapshot.imageAuthenticity.confidenceLevel : 'unknown' },
    evidenceCoverage: ['two_engine_review', 'partial_review', 'insufficient'].includes(snapshot.evidenceCoverage) ? snapshot.evidenceCoverage : 'insufficient',
    providers: (Array.isArray(snapshot.providers) ? snapshot.providers : []).slice(0, 6).map((item) => ({
      provider: ['Sightengine', 'Anthropic', 'Claude', 'unknown'].includes(item?.provider) ? item.provider : 'unknown',
      status: ['completed', 'failed', 'unavailable', 'not_configured', 'partial', 'unknown'].includes(item?.status) ? item.status : 'unknown',
      scoreCoverage: ['complete', 'partial', 'unavailable'].includes(item?.scoreCoverage) ? item.scoreCoverage : 'unavailable',
      sampledFrameCount: Number.isInteger(item?.sampledFrameCount) ? Math.max(0, Math.min(600, item.sampledFrameCount)) : null,
    })),
    detectorScores: { aiGenerated: score(snapshot.detectorScores?.aiGenerated), deepfake: score(snapshot.detectorScores?.deepfake) },
    findingTypes: (Array.isArray(snapshot.findingTypes) ? snapshot.findingTypes : []).slice(0, 30).map((item) => ({
      type: ['ai_generated_or_ai_edited', 'ai_generated_portrait', 'face_swap_or_deepfake', 'document_manipulation', 'synthetic_voice', 'other'].includes(item?.type) ? item.type : 'other',
      status: ['suspected', 'visual_cue', 'needs_external_verification', 'not_observed'].includes(item?.status) ? item.status : 'needs_external_verification',
      evidenceSource: ['sightengine', 'claude_visual_review', 'native_detector_score', 'unknown'].includes(item?.evidenceSource) ? item.evidenceSource : 'unknown',
    })),
    evidenceAgreement: (Array.isArray(snapshot.evidenceAgreement) ? snapshot.evidenceAgreement : []).slice(0, 6).map((item) => ({
      key: ['ai_generated', 'deepfake'].includes(item?.key) ? item.key : 'other',
      relation: relations.has(item?.relation) ? item.relation : 'insufficient_data',
      detectorScore: score(item?.detectorScore),
      detectorBand: bands.has(item?.detectorBand) ? item.detectorBand : 'unavailable',
      claudeObservationCount: Number.isInteger(item?.claudeObservationCount) ? Math.max(0, Math.min(30, item.claudeObservationCount)) : 0,
    })),
    videoEvidence: {
      durationSeconds: typeof snapshot.videoEvidence?.durationSeconds === 'number'
        && Number.isFinite(snapshot.videoEvidence.durationSeconds)
        && snapshot.videoEvidence.durationSeconds >= 0 && snapshot.videoEvidence.durationSeconds <= 600
        ? snapshot.videoEvidence.durationSeconds : null,
      sampledFrameCount: frames.length,
      frames,
    },
    scamRisk: { detected: typeof snapshot.scamRisk?.detected === 'boolean' ? snapshot.scamRisk.detected : null, riskLevel: safeRisk(snapshot.scamRisk?.riskLevel) },
    impersonationRisk: { detected: typeof snapshot.impersonationRisk?.detected === 'boolean' ? snapshot.impersonationRisk.detected : null, riskLevel: safeRisk(snapshot.impersonationRisk?.riskLevel) },
    youthRisk: {
      detected: typeof snapshot.youthRisk?.detected === 'boolean' ? snapshot.youthRisk.detected : null,
      riskLevel: safeRisk(snapshot.youthRisk?.riskLevel),
      riskTypes: stringsOnly(snapshot.youthRisk?.riskTypes).filter((value) => ['bullying', 'blackmail', 'privacy_breach', 'financial_loss', 'psychological_pressure', 'misinformation'].includes(value)).slice(0, 8),
    },
    privacyExposure: {
      detected: typeof snapshot.privacyExposure?.detected === 'boolean' ? snapshot.privacyExposure.detected : null,
      categories: stringsOnly(snapshot.privacyExposure?.categories).filter((value) => ['Email', 'Số định danh 12 chữ số', 'Số điện thoại', 'Địa chỉ', 'Mã QR có thể chứa dữ liệu riêng tư'].includes(value)).slice(0, 8),
    },
  };
}
