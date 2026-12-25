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
  const allowedModes = new Set(['image', 'video_frame', 'message_scam', 'link_scan', 'audio', 'document', 'unknown']);
  const safeScore = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  const safeInt = (value, min = 0, max = 600) => Number.isInteger(value) && value >= min && value <= max ? value : null;
  const detector = report?.providerComparison?.sightengine || {};
  const detectorFrames = Array.isArray(report?.videoEvidence?.sightengineFrames) ? report.videoEvidence.sightengineFrames : [];
  const agreementCategories = Array.isArray(report?.evidenceAgreement?.categories) ? report.evidenceAgreement.categories : [];
  const safeRelations = new Set(['both_signal', 'detector_only', 'claude_observation_only', 'neither_observed', 'partial_data', 'insufficient_data']);
  const safeBands = new Set(['low', 'review', 'strong', 'unavailable']);
  const safeRiskTypes = new Set(['bullying', 'blackmail', 'privacy_breach', 'financial_loss', 'psychological_pressure', 'misinformation']);
  const safePrivacyCategories = new Set(['Email', 'Số định danh 12 chữ số', 'Số điện thoại', 'Địa chỉ', 'Mã QR có thể chứa dữ liệu riêng tư']);
  const audio = report?.audioEvidence && typeof report.audioEvidence === 'object' ? report.audioEvidence : {};
  const audioChunks = Array.isArray(audio.chunks) ? audio.chunks.slice(0, 60) : [];
  const document = report?.documentEvidence && typeof report.documentEvidence === 'object' ? report.documentEvidence : {};
  const structure = document.structure && typeof document.structure === 'object' ? document.structure : {};
  const resembleDocument = document.resemble && typeof document.resemble === 'object' ? document.resemble : {};
  const documentImages = Array.isArray(resembleDocument.images) ? resembleDocument.images.slice(0, 25) : [];
  const claudeDocument = document.claude && typeof document.claude === 'object' ? document.claude : {};
  const safePdfSignalCodes = new Set(['PDF_ACTIVE_CONTENT', 'PDF_INCREMENTAL_REVISIONS', 'PDF_INVISIBLE_TEXT_RENDERING', 'PDF_EMBEDDED_FILES', 'PDF_SIGNATURE_MARKER']);
  const safeDocCategories = new Set(['amount_mismatch', 'date_mismatch', 'issuer_identity', 'font_inconsistency', 'signature_missing', 'visible_edit_boundary', 'other']);
  return {
    version: 'privacy-minimized-v2',
    scanMode: allowedModes.has(metadata?.scanMode) ? metadata.scanMode : 'unknown',
    overallStatus: allowedStatuses.has(report?.overallStatus) ? report.overallStatus : 'inconclusive',
    imageAuthenticity: {
      status: allowedStatuses.has(report?.imageAuthenticity?.status) ? report.imageAuthenticity.status : 'unknown',
      confidenceLevel: ['low', 'medium', 'high'].includes(report?.imageAuthenticity?.confidenceLevel) ? report.imageAuthenticity.confidenceLevel : 'unknown',
    },
    evidenceCoverage: ['two_engine_review', 'two_engine_partial_scope', 'partial_review', 'insufficient'].includes(evidence.evidenceCoverage) ? evidence.evidenceCoverage : 'insufficient',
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
    audioEvidence: metadata?.scanMode === 'audio' ? {
      provider: 'Resemble Detect',
      status: ['completed', 'failed', 'processing', 'not_configured', 'unavailable'].includes(audio.status) ? audio.status : 'unknown',
      verdict: ['fake', 'real', 'uncertain', 'unknown'].includes(audio.verdict) ? audio.verdict : 'unknown',
      aggregateScore: safeScore(audio.aggregateScore),
      consistency: safeScore(audio.consistency),
      durationSeconds: typeof audio.durationSeconds === 'number' && Number.isFinite(audio.durationSeconds)
        && audio.durationSeconds >= 0 && audio.durationSeconds <= 86400 ? audio.durationSeconds : null,
      chunks: audioChunks.map((chunk, index) => ({
        index: safeInt(chunk?.index, 0, 59) ?? index,
        startSeconds: typeof chunk?.startSeconds === 'number' && Number.isFinite(chunk.startSeconds)
          && chunk.startSeconds >= 0 && chunk.startSeconds <= 86400 ? chunk.startSeconds : null,
        endSeconds: typeof chunk?.endSeconds === 'number' && Number.isFinite(chunk.endSeconds)
          && chunk.endSeconds >= 0 && chunk.endSeconds <= 86400 ? chunk.endSeconds : null,
        score: safeScore(chunk?.score),
      })),
      c2paValidationState: ['Valid', 'NotPresent', 'Unavailable', 'unknown'].includes(audio.c2pa?.validationState)
        ? audio.c2pa.validationState : 'unknown',
      sourceTracing: ['resemble_ai', 'elevenlabs', 'openai', 'google', 'suno', 'udio'].includes(audio.sourceTracing) ? audio.sourceTracing : null,
      watermark: audio.watermark && typeof audio.watermark === 'object' ? {
        status: ['completed', 'failed', 'processing', 'unknown'].includes(audio.watermark.status) ? audio.watermark.status : 'unknown',
        hasWatermark: typeof audio.watermark.hasWatermark === 'boolean' ? audio.watermark.hasWatermark : null,
        synthid: typeof audio.watermark.synthid === 'boolean' ? audio.watermark.synthid : null,
      } : null,
    } : null,
    documentEvidence: metadata?.scanMode === 'document' ? {
      coverage: {
        status: ['complete', 'partial', 'unknown', 'unavailable'].includes(document.coverage?.status) ? document.coverage.status : 'unknown',
        label: ({
          complete: 'Độ phủ provider đầy đủ trong phạm vi đã chọn',
          partial: 'Độ phủ chưa đầy đủ',
          unavailable: 'Detector chưa hoàn thành',
          unknown: 'Chưa xác định được độ phủ',
        })[document.coverage?.status] || 'Chưa xác định được độ phủ',
        pageCount: safeInt(document.coverage?.pageCount, 0, 5000),
        pagesSelected: typeof document.coverage?.pagesSelected === 'string' && /^[0-9,\s-]{1,120}$/.test(document.coverage.pagesSelected) ? document.coverage.pagesSelected : null,
        pagesSelectedCount: safeInt(document.coverage?.pagesSelectedCount, 0, 5000),
        pagesScanned: safeInt(document.coverage?.pagesScanned, 0, 5000),
        pagesNotScanned: safeInt(document.coverage?.pagesNotScanned, 0, 5000),
        pagesMissing: safeInt(document.coverage?.pagesMissing, 0, 5000),
        imagesFound: safeInt(document.coverage?.imagesFound, 0, 5000),
        imagesAnalyzed: safeInt(document.coverage?.imagesAnalyzed, 0, 5000),
        imagesFailed: safeInt(document.coverage?.imagesFailed, 0, 5000),
        skippedCount: safeInt(document.coverage?.skippedCount, 0, 5000),
        skipped: (Array.isArray(document.coverage?.skipped) ? document.coverage.skipped : []).slice(0, 100).map((entry) => ({
          page: safeInt(entry?.page, 1, 5000),
          index: safeInt(entry?.index, 1, 5000),
          reason: typeof entry?.reason === 'string' && /^[a-z0-9_-]{1,40}$/i.test(entry.reason) ? entry.reason : 'unknown',
        })),
      },
      structure: {
        valid: typeof structure.valid === 'boolean' ? structure.valid : null,
        code: ['PDF_EMPTY_OR_TRUNCATED', 'PDF_TOO_LARGE', 'PDF_HEADER_INVALID', 'PDF_EOF_MISSING'].includes(structure.code) ? structure.code : null,
        sizeBytes: safeInt(structure.sizeBytes, 1, 12 * 1024 * 1024),
        pageCountEstimate: safeInt(structure.pageCountEstimate, 1, 5000),
        signatureMarker: ['present_not_verified', 'not_found', 'not_checked'].includes(structure.signatureMarker) ? structure.signatureMarker : 'not_checked',
        signals: (Array.isArray(structure.signals) ? structure.signals : []).slice(0, 12).map((signal) => ({
          code: safePdfSignalCodes.has(signal?.code) ? signal.code : 'OTHER',
          severity: ['high', 'medium', 'low'].includes(signal?.severity) ? signal.severity : 'low',
        })),
      },
      resemble: {
        status: ['completed', 'failed', 'processing', 'not_configured', 'unavailable'].includes(resembleDocument.status) ? resembleDocument.status : 'unknown',
        pageCount: safeInt(resembleDocument.pageCount, 0, 5000),
        pagesSelected: typeof resembleDocument.pagesSelected === 'string' && /^[0-9,\s-]{1,120}$/.test(resembleDocument.pagesSelected) ? resembleDocument.pagesSelected : null,
        pagesScanned: safeInt(resembleDocument.pagesScanned, 0, 5000),
        pagesNotScanned: safeInt(resembleDocument.pagesNotScanned, 0, 5000),
        pagesMissing: safeInt(resembleDocument.pagesMissing, 0, 5000),
        imagesFound: safeInt(resembleDocument.imagesFound, 0, 5000),
        imagesAnalyzed: safeInt(resembleDocument.imagesAnalyzed, 0, 5000),
        imagesFailed: safeInt(resembleDocument.imagesFailed, 0, 5000),
        skippedCount: safeInt(resembleDocument.skippedCount, 0, 5000),
        skipped: (Array.isArray(resembleDocument.skipped) ? resembleDocument.skipped : []).slice(0, 100).map((entry) => ({
          page: safeInt(entry?.page, 1, 5000),
          index: safeInt(entry?.index, 1, 5000),
          reason: typeof entry?.reason === 'string' && /^[a-z0-9_-]{1,40}$/i.test(entry.reason) ? entry.reason : 'unknown',
        })),
        fakeCount: safeInt(resembleDocument.fakeCount, 0, 5000),
        uncertainCount: safeInt(resembleDocument.uncertainCount, 0, 5000),
        realCount: safeInt(resembleDocument.realCount, 0, 5000),
        images: documentImages.map((image, index) => ({
          page: safeInt(image?.page, 1, 5000),
          index: safeInt(image?.index, 1, 5000) ?? index + 1,
          label: ['fake', 'real', 'uncertain', 'unknown'].includes(image?.label) ? image.label : 'unknown',
          score: safeScore(image?.score),
          status: ['completed', 'failed', 'processing', 'unknown'].includes(image?.status) ? image.status : 'unknown',
        })),
      },
      claude: {
        status: ['completed', 'failed', 'not_configured', 'unavailable'].includes(claudeDocument.status) ? claudeDocument.status : 'unknown',
        riskLevel: ['high', 'medium', 'low', 'unknown'].includes(claudeDocument.riskLevel) ? claudeDocument.riskLevel : 'unknown',
        observationCategories: (Array.isArray(claudeDocument.observations) ? claudeDocument.observations : [])
          .slice(0, 12).map((item) => safeDocCategories.has(item?.category) ? item.category : 'other'),
        extractedTextStored: false,
      },
    } : null,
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
    scanMode: ['image', 'video_frame', 'message_scam', 'link_scan', 'audio', 'document', 'unknown'].includes(snapshot.scanMode) ? snapshot.scanMode : 'unknown',
    overallStatus: statuses.has(snapshot.overallStatus) ? snapshot.overallStatus : 'unknown',
    imageAuthenticity: { status: statuses.has(snapshot.imageAuthenticity?.status) ? snapshot.imageAuthenticity.status : 'unknown',
      confidenceLevel: ['low', 'medium', 'high'].includes(snapshot.imageAuthenticity?.confidenceLevel) ? snapshot.imageAuthenticity.confidenceLevel : 'unknown' },
    evidenceCoverage: ['two_engine_review', 'two_engine_partial_scope', 'partial_review', 'insufficient'].includes(snapshot.evidenceCoverage) ? snapshot.evidenceCoverage : 'insufficient',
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
    audioEvidence: snapshot.scanMode === 'audio' && snapshot.audioEvidence ? {
      provider: 'Resemble Detect',
      status: ['completed', 'failed', 'processing', 'not_configured', 'unavailable', 'unknown'].includes(snapshot.audioEvidence.status) ? snapshot.audioEvidence.status : 'unknown',
      verdict: ['fake', 'real', 'uncertain', 'unknown'].includes(snapshot.audioEvidence.verdict) ? snapshot.audioEvidence.verdict : 'unknown',
      aggregateScore: score(snapshot.audioEvidence.aggregateScore),
      consistency: score(snapshot.audioEvidence.consistency),
      durationSeconds: typeof snapshot.audioEvidence.durationSeconds === 'number' && Number.isFinite(snapshot.audioEvidence.durationSeconds)
        && snapshot.audioEvidence.durationSeconds >= 0 && snapshot.audioEvidence.durationSeconds <= 86400 ? snapshot.audioEvidence.durationSeconds : null,
      chunks: (Array.isArray(snapshot.audioEvidence.chunks) ? snapshot.audioEvidence.chunks : []).slice(0, 60).map((chunk, index) => ({
        index: Number.isInteger(chunk?.index) && chunk.index >= 0 && chunk.index <= 59 ? chunk.index : index,
        startSeconds: typeof chunk?.startSeconds === 'number' && Number.isFinite(chunk.startSeconds) && chunk.startSeconds >= 0 && chunk.startSeconds <= 86400 ? chunk.startSeconds : null,
        endSeconds: typeof chunk?.endSeconds === 'number' && Number.isFinite(chunk.endSeconds) && chunk.endSeconds >= 0 && chunk.endSeconds <= 86400 ? chunk.endSeconds : null,
        score: score(chunk?.score),
      })),
      c2paValidationState: ['Valid', 'NotPresent', 'Unavailable', 'unknown'].includes(snapshot.audioEvidence.c2paValidationState) ? snapshot.audioEvidence.c2paValidationState : 'unknown',
      sourceTracing: ['resemble_ai', 'elevenlabs', 'openai', 'google', 'suno', 'udio', 'real'].includes(snapshot.audioEvidence.sourceTracing) ? snapshot.audioEvidence.sourceTracing : null,
      watermark: snapshot.audioEvidence.watermark && typeof snapshot.audioEvidence.watermark === 'object' ? {
        status: ['completed', 'failed', 'processing', 'unknown'].includes(snapshot.audioEvidence.watermark.status) ? snapshot.audioEvidence.watermark.status : 'unknown',
        hasWatermark: typeof snapshot.audioEvidence.watermark.hasWatermark === 'boolean' ? snapshot.audioEvidence.watermark.hasWatermark : null,
        synthid: typeof snapshot.audioEvidence.watermark.synthid === 'boolean' ? snapshot.audioEvidence.watermark.synthid : null,
      } : null,
    } : null,
    documentEvidence: snapshot.scanMode === 'document' && snapshot.documentEvidence ? {
      coverage: {
        status: ['complete', 'partial', 'unknown', 'unavailable'].includes(snapshot.documentEvidence.coverage?.status) ? snapshot.documentEvidence.coverage.status : 'unknown',
        label: ({
          complete: 'Độ phủ provider đầy đủ trong phạm vi đã chọn',
          partial: 'Độ phủ chưa đầy đủ',
          unavailable: 'Detector chưa hoàn thành',
          unknown: 'Chưa xác định được độ phủ',
        })[snapshot.documentEvidence.coverage?.status] || 'Chưa xác định được độ phủ',
        pageCount: Number.isInteger(snapshot.documentEvidence.coverage?.pageCount) && snapshot.documentEvidence.coverage.pageCount >= 0 && snapshot.documentEvidence.coverage.pageCount <= 5000 ? snapshot.documentEvidence.coverage.pageCount : null,
        pagesSelected: typeof snapshot.documentEvidence.coverage?.pagesSelected === 'string' && /^[0-9,\s-]{1,120}$/.test(snapshot.documentEvidence.coverage.pagesSelected) ? snapshot.documentEvidence.coverage.pagesSelected : null,
        pagesScanned: Number.isInteger(snapshot.documentEvidence.coverage?.pagesScanned) && snapshot.documentEvidence.coverage.pagesScanned >= 0 && snapshot.documentEvidence.coverage.pagesScanned <= 5000 ? snapshot.documentEvidence.coverage.pagesScanned : null,
        pagesNotScanned: Number.isInteger(snapshot.documentEvidence.coverage?.pagesNotScanned) && snapshot.documentEvidence.coverage.pagesNotScanned >= 0 && snapshot.documentEvidence.coverage.pagesNotScanned <= 5000 ? snapshot.documentEvidence.coverage.pagesNotScanned : null,
        pagesMissing: Number.isInteger(snapshot.documentEvidence.coverage?.pagesMissing) && snapshot.documentEvidence.coverage.pagesMissing >= 0 && snapshot.documentEvidence.coverage.pagesMissing <= 5000 ? snapshot.documentEvidence.coverage.pagesMissing : null,
        imagesFound: Number.isInteger(snapshot.documentEvidence.coverage?.imagesFound) && snapshot.documentEvidence.coverage.imagesFound >= 0 && snapshot.documentEvidence.coverage.imagesFound <= 5000 ? snapshot.documentEvidence.coverage.imagesFound : null,
        imagesAnalyzed: Number.isInteger(snapshot.documentEvidence.coverage?.imagesAnalyzed) && snapshot.documentEvidence.coverage.imagesAnalyzed >= 0 && snapshot.documentEvidence.coverage.imagesAnalyzed <= 5000 ? snapshot.documentEvidence.coverage.imagesAnalyzed : null,
        imagesFailed: Number.isInteger(snapshot.documentEvidence.coverage?.imagesFailed) && snapshot.documentEvidence.coverage.imagesFailed >= 0 && snapshot.documentEvidence.coverage.imagesFailed <= 5000 ? snapshot.documentEvidence.coverage.imagesFailed : null,
        skippedCount: Number.isInteger(snapshot.documentEvidence.coverage?.skippedCount) && snapshot.documentEvidence.coverage.skippedCount >= 0 && snapshot.documentEvidence.coverage.skippedCount <= 5000 ? snapshot.documentEvidence.coverage.skippedCount : null,
      },
      structure: {
        valid: typeof snapshot.documentEvidence.structure?.valid === 'boolean' ? snapshot.documentEvidence.structure.valid : null,
        code: ['PDF_EMPTY_OR_TRUNCATED', 'PDF_TOO_LARGE', 'PDF_HEADER_INVALID', 'PDF_EOF_MISSING'].includes(snapshot.documentEvidence.structure?.code) ? snapshot.documentEvidence.structure.code : null,
        pageCountEstimate: Number.isInteger(snapshot.documentEvidence.structure?.pageCountEstimate)
          && snapshot.documentEvidence.structure.pageCountEstimate >= 1 && snapshot.documentEvidence.structure.pageCountEstimate <= 5000
          ? snapshot.documentEvidence.structure.pageCountEstimate : null,
        signatureMarker: ['present_not_verified', 'not_found', 'not_checked'].includes(snapshot.documentEvidence.structure?.signatureMarker) ? snapshot.documentEvidence.structure.signatureMarker : 'not_checked',
        signals: (Array.isArray(snapshot.documentEvidence.structure?.signals) ? snapshot.documentEvidence.structure.signals : []).slice(0, 12).map((signal) => ({
          code: ['PDF_ACTIVE_CONTENT', 'PDF_INCREMENTAL_REVISIONS', 'PDF_INVISIBLE_TEXT_RENDERING', 'PDF_EMBEDDED_FILES', 'PDF_SIGNATURE_MARKER'].includes(signal?.code) ? signal.code : 'OTHER',
          severity: ['high', 'medium', 'low'].includes(signal?.severity) ? signal.severity : 'low',
        })),
      },
      resemble: {
        status: ['completed', 'failed', 'processing', 'not_configured', 'unavailable', 'unknown'].includes(snapshot.documentEvidence.resemble?.status) ? snapshot.documentEvidence.resemble.status : 'unknown',
        pageCount: Number.isInteger(snapshot.documentEvidence.resemble?.pageCount) && snapshot.documentEvidence.resemble.pageCount >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.pageCount) : null,
        pagesSelected: typeof snapshot.documentEvidence.resemble?.pagesSelected === 'string' && /^[0-9,\s-]{1,120}$/.test(snapshot.documentEvidence.resemble.pagesSelected) ? snapshot.documentEvidence.resemble.pagesSelected : null,
        pagesScanned: Number.isInteger(snapshot.documentEvidence.resemble?.pagesScanned) && snapshot.documentEvidence.resemble.pagesScanned >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.pagesScanned) : null,
        pagesNotScanned: Number.isInteger(snapshot.documentEvidence.resemble?.pagesNotScanned) && snapshot.documentEvidence.resemble.pagesNotScanned >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.pagesNotScanned) : null,
        pagesMissing: Number.isInteger(snapshot.documentEvidence.resemble?.pagesMissing) && snapshot.documentEvidence.resemble.pagesMissing >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.pagesMissing) : null,
        imagesFound: Number.isInteger(snapshot.documentEvidence.resemble?.imagesFound) && snapshot.documentEvidence.resemble.imagesFound >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.imagesFound) : null,
        imagesAnalyzed: Number.isInteger(snapshot.documentEvidence.resemble?.imagesAnalyzed) && snapshot.documentEvidence.resemble.imagesAnalyzed >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.imagesAnalyzed) : null,
        imagesFailed: Number.isInteger(snapshot.documentEvidence.resemble?.imagesFailed) && snapshot.documentEvidence.resemble.imagesFailed >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.imagesFailed) : null,
        skippedCount: Number.isInteger(snapshot.documentEvidence.resemble?.skippedCount) && snapshot.documentEvidence.resemble.skippedCount >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.skippedCount) : null,
        fakeCount: Number.isInteger(snapshot.documentEvidence.resemble?.fakeCount) && snapshot.documentEvidence.resemble.fakeCount >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.fakeCount) : null,
        uncertainCount: Number.isInteger(snapshot.documentEvidence.resemble?.uncertainCount) && snapshot.documentEvidence.resemble.uncertainCount >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.uncertainCount) : null,
        realCount: Number.isInteger(snapshot.documentEvidence.resemble?.realCount) && snapshot.documentEvidence.resemble.realCount >= 0 ? Math.min(5000, snapshot.documentEvidence.resemble.realCount) : null,
        images: (Array.isArray(snapshot.documentEvidence.resemble?.images) ? snapshot.documentEvidence.resemble.images : []).slice(0, 25).map((image, index) => ({
          page: Number.isInteger(image?.page) && image.page >= 1 && image.page <= 5000 ? image.page : null,
          index: Number.isInteger(image?.index) && image.index >= 1 && image.index <= 5000 ? image.index : index + 1,
          label: ['fake', 'real', 'uncertain', 'unknown'].includes(image?.label) ? image.label : 'unknown',
          score: score(image?.score),
          status: ['completed', 'failed', 'processing', 'unknown'].includes(image?.status) ? image.status : 'unknown',
        })),
      },
      claude: {
        status: ['completed', 'failed', 'not_configured', 'unavailable', 'unknown'].includes(snapshot.documentEvidence.claude?.status) ? snapshot.documentEvidence.claude.status : 'unknown',
        riskLevel: ['high', 'medium', 'low', 'unknown'].includes(snapshot.documentEvidence.claude?.riskLevel) ? snapshot.documentEvidence.claude.riskLevel : 'unknown',
        observationCategories: stringsOnly(snapshot.documentEvidence.claude?.observationCategories)
          .filter((value) => ['amount_mismatch', 'date_mismatch', 'issuer_identity', 'font_inconsistency', 'signature_missing', 'visible_edit_boundary', 'other'].includes(value)).slice(0, 12),
      },
    } : null,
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
