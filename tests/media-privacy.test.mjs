import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPersonalDataExposure, buildPrivacySafeMediaAuditSnapshot, buildSafeBotReportContext } from '../server/services/mediaPrivacyCore.mjs';

test('detects Vietnamese email, phone and 12-digit identity categories without returning values', () => {
  const privateValues = ['vinh.example@gmail.com', '0912345678', '079123456789'];
  const result = detectPersonalDataExposure(['Liên hệ ' + privateValues[0] + ' hoặc ' + privateValues[1] + '. Mã định danh: ' + privateValues[2]]);
  for (const category of ['Email', 'Số điện thoại', 'Số định danh 12 chữ số']) assert.ok(result.categories.includes(category));
  for (const value of privateValues) assert.equal(JSON.stringify(result).includes(value), false);
});

test('detects address cues and QR references without returning the matching text', () => {
  const result = detectPersonalDataExposure(['Địa chỉ giao hàng: 12 đường Lê Lợi, phường A.'], ['Mã QR thanh toán ở góc ảnh']);
  assert.ok(result.categories.includes('Địa chỉ'));
  assert.ok(result.categories.some((item) => item.includes('QR')));
  assert.doesNotMatch(JSON.stringify(result), /Lê Lợi|12 đường/);
});

test('does not flag harmless text without personal-data patterns', () => {
  const result = detectPersonalDataExposure(['Một bức ảnh phong cảnh và nội dung giới thiệu trường học.'], ['Phong cảnh ngoài trời']);
  assert.deepEqual(result.categories, []);
  assert.equal(result.detected, false);
});

test('audit projection excludes OCR, filenames, media descriptions and raw evidence', () => {
  const report = {
    overallStatus: 'inconclusive', summary: '0901234567 đã xuất hiện', fileName: '0901234567.png',
    sourcesAndEvidence: { extractedOcrText: 'vinh.example@gmail.com' },
    imageContentAnalysis: { description: 'Địa chỉ 12 đường Lê Lợi', privacyExposure: { detected: true, categories: ['Email', 'Địa chỉ'] } },
    evidenceReport: { evidenceCoverage: 'partial_review', sources: [{ provider: 'Sightengine', status: 'completed', scoreCoverage: 'partial', sampledFrameCount: 4 }] },
    mediaAuthenticityFindings: [{ type: 'ai_generated_or_ai_edited', status: 'suspected', evidence: 'private text', evidenceSource: 'sightengine' }],
  };
  const safe = buildPrivacySafeMediaAuditSnapshot(report), serialized = JSON.stringify(safe);
  for (const value of ['0901234567', 'vinh.example@gmail.com', 'Lê Lợi', 'private text']) assert.equal(serialized.includes(value), false);
  assert.deepEqual(safe.privacyExposure.categories, ['Email', 'Địa chỉ']);
  assert.equal(safe.providers[0].sampledFrameCount, 4);
});


test('media audit and SafeBot context do not clamp invalid timestamps into false evidence times', () => {
  const report = {
    overallStatus: 'inconclusive',
    videoEvidence: {
      durationSeconds: 900,
      sightengineFrames: [
        { frameIndex: -1, timestampSeconds: -2, aiGeneratedScore: 0.8, deepfakeScore: 0.1 },
        { frameIndex: 1, timestampSeconds: 601, aiGeneratedScore: 0.1, deepfakeScore: 0.9 },
        { frameIndex: 2, timestampSeconds: 12.5, aiGeneratedScore: 0.2, deepfakeScore: 0.3 },
      ],
    },
  };
  const safe = buildPrivacySafeMediaAuditSnapshot(report, { scanMode: 'video_frame' });
  assert.equal(safe.videoEvidence.durationSeconds, null);
  assert.deepEqual(safe.videoEvidence.frames.map((frame) => frame.timestampSeconds), [null, null, 12.5]);
  assert.deepEqual(safe.videoEvidence.frames.map((frame) => frame.frameIndex), [0, 1, 2]);

  const context = buildSafeBotReportContext({
    scanMode: 'video_frame',
    videoEvidence: {
      durationSeconds: -1,
      sampledFrameCount: 99,
      frames: [
        { frameIndex: -1, timestampSeconds: -1, aiGeneratedScore: 0.8 },
        { frameIndex: 600, timestampSeconds: 601, deepfakeScore: 0.9 },
        { frameIndex: 2, timestampSeconds: 12.5 },
      ],
    },
  });
  assert.equal(context.videoEvidence.durationSeconds, null);
  assert.equal(context.videoEvidence.sampledFrameCount, 3);
  assert.deepEqual(context.videoEvidence.frames.map((frame) => frame.timestampSeconds), [null, null, 12.5]);
  assert.deepEqual(context.videoEvidence.frames.map((frame) => frame.frameIndex), [0, 1, 2]);
});


test('audio and PDF audit snapshots preserve allowlisted evidence but exclude transcript, OCR and private narratives', () => {
  const report = {
    overallStatus: 'inconclusive',
    evidenceReport: { evidenceCoverage: 'two_engine_partial_scope', sources: [] },
    audioEvidence: {
      provider: 'Resemble Detect', status: 'completed', verdict: 'fake',
      aggregateScore: 0.91, consistency: 0.8, durationSeconds: 8,
      chunks: [{ index: 0, startSeconds: 0, endSeconds: 4, score: 0.9 }],
      transcript: 'alice@example.com voice transcript',
      c2pa: { validationState: 'NotPresent' },
      sourceTracing: 'elevenlabs',
      watermark: { status: 'completed', hasWatermark: true, synthid: false },
    },
    documentEvidence: {
      coverage: {
        status: 'partial', label: 'Öffentliche Freitext-Notiz soll nicht durchgereicht werden',
        pageCount: 2, pagesSelected: '1-2', pagesScanned: 2, pagesNotScanned: 0,
        pagesMissing: 0, imagesFound: 3, imagesAnalyzed: 2, imagesFailed: 0,
        skippedCount: 1, skipped: [{ page: 2, index: 2, reason: 'too_small' }],
      },
      structure: {
        valid: true, code: null, sizeBytes: 5000, pageCountEstimate: 2,
        signatureMarker: 'present_not_verified',
        signals: [{ code: 'PDF_ACTIVE_CONTENT', severity: 'high', title: 'private title', explanation: 'private explanation' }],
      },
      resemble: {
        status: 'completed', pageCount: 2, pagesSelected: '1-2', pagesScanned: 2, pagesNotScanned: 0,
        pagesMissing: 0, imagesFound: 3, imagesAnalyzed: 2, imagesFailed: 0, skippedCount: 1,
        skipped: [{ page: 2, index: 2, reason: 'too_small' }],
        fakeCount: 1, uncertainCount: 0, realCount: 2,
        images: [{ page: 1, index: 1, label: 'fake', score: 0.95, status: 'completed', rawText: 'private' }],
      },
      claude: {
        status: 'completed', riskLevel: 'high',
        documentType: 'Invoice',
        summary: 'alice@example.com phone 0912345678',
        observations: [{ category: 'amount_mismatch', description: 'secret OCR content', severity: 'high', page: 1 }],
        extractedTextStored: false,
      },
    },
  };
  const safe = buildPrivacySafeMediaAuditSnapshot(report, { scanMode: 'document' });
  const serialized = JSON.stringify(safe);
  for (const forbidden of ['alice@example.com', '0912345678', 'secret OCR content', 'private explanation', 'private title']) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.equal(safe.documentEvidence.resemble.fakeCount, 1);
  assert.equal(safe.documentEvidence.coverage.status, 'partial');
  assert.equal(safe.documentEvidence.coverage.imagesFound, 3);
  assert.equal(safe.documentEvidence.coverage.imagesAnalyzed, 2);
  assert.equal(safe.documentEvidence.coverage.skipped[0].reason, 'too_small');
  assert.equal(serialized.includes('Öffentliche Freitext-Notiz'), false);
  assert.equal(safe.documentEvidence.structure.signatureMarker, 'present_not_verified');
  assert.equal(safe.documentEvidence.claude.riskLevel, 'high');
  assert.equal(safe.evidenceCoverage, 'two_engine_partial_scope');
  assert.deepEqual(safe.documentEvidence.claude.observationCategories, ['amount_mismatch']);

  const audio = buildPrivacySafeMediaAuditSnapshot(report, { scanMode: 'audio' });
  assert.equal(audio.audioEvidence.verdict, 'fake');
  assert.equal(audio.audioEvidence.aggregateScore, 0.91);
  assert.equal(JSON.stringify(audio).includes('voice transcript'), false);
  const safeBot = buildSafeBotReportContext(audio);
  assert.equal(safeBot.audioEvidence.verdict, 'fake');
  assert.equal(safeBot.audioEvidence.chunks[0].score, 0.9);
  const documentSafeBot = buildSafeBotReportContext(safe);
  assert.equal(documentSafeBot.documentEvidence.coverage.status, 'partial');
  assert.equal(documentSafeBot.documentEvidence.resemble.imagesAnalyzed, 2);
  assert.equal(documentSafeBot.evidenceCoverage, 'two_engine_partial_scope');
});
