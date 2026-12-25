import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAudioUpload,
  inspectPdfStructure,
  normalizeResembleAudioResult,
  normalizeResemblePdfResult,
  normalizeClaudeDocumentAssessment,
  buildAudioForensicResult,
  buildDocumentForensicResult,
} from '../server/services/specializedMediaCore.mjs';

const audioFixtures = {
  mp3: Buffer.from('ID3\x04\x00\x00\x00abc'),
  wav: Buffer.from('RIFF0000WAVEfmt '),
  m4a: Buffer.from('0000ftypM4A '),
  ogg: Buffer.from('OggS0000'),
  flac: Buffer.from('fLaC0000'),
  aac: Buffer.from([0xff, 0xf1, 0x50, 0x80, 0x00, 0x1f, 0xfc, 0x00]),
};

test('audio upload requires matching extension, MIME, signature and size', () => {
  for (const [extension, buffer, mimeType] of [
    ['mp3', audioFixtures.mp3, 'audio/mpeg'],
    ['wav', audioFixtures.wav, 'audio/wav'],
    ['m4a', audioFixtures.m4a, 'audio/mp4'],
    ['ogg', audioFixtures.ogg, 'audio/ogg'],
    ['flac', audioFixtures.flac, 'audio/flac'],
    ['aac', audioFixtures.aac, 'audio/aac'],
  ]) {
    const result = validateAudioUpload({ buffer, mimeType, fileName: 'voice.' + extension });
    assert.equal(result.valid, true, extension);
  }
  assert.equal(validateAudioUpload({ buffer: audioFixtures.mp3, mimeType: 'audio/wav', fileName: 'voice.wav' }).valid, false);
  for (const [mimeType, extension, fixture, canonicalMime] of [
    ['audio/wave', 'wav', audioFixtures.wav, 'audio/wav'],
    ['audio/m4a', 'm4a', audioFixtures.m4a, 'audio/mp4'],
    ['application/ogg', 'ogg', audioFixtures.ogg, 'audio/ogg'],
    ['audio/x-flac', 'flac', audioFixtures.flac, 'audio/flac'],
    ['audio/x-aac', 'aac', audioFixtures.aac, 'audio/aac'],
  ]) {
    const alias = validateAudioUpload({ buffer: fixture, mimeType, fileName: 'alias.' + extension });
    assert.equal(alias.valid, true, mimeType);
    assert.equal(alias.mimeType, canonicalMime, mimeType);
  }
  assert.equal(validateAudioUpload({ buffer: audioFixtures.mp3, mimeType: 'audio/mpeg', fileName: 'voice.txt' }).code, 'AUDIO_TYPE_MISMATCH');
  assert.equal(validateAudioUpload({ buffer: Buffer.from('not-audio'), mimeType: 'audio/mpeg', fileName: 'voice.mp3' }).code, 'AUDIO_SIGNATURE_MISMATCH');
  assert.equal(validateAudioUpload({ buffer: audioFixtures.mp3, mimeType: 'audio/mpeg', fileName: 'voice.mp3', maxBytes: 2 }).code, 'AUDIO_TOO_LARGE');
});

test('PDF structural triage rejects malformed input and reports non-conclusive structural signals', () => {
  const invalid = inspectPdfStructure(Buffer.from('this is definitely not a valid pdf'));
  assert.equal(invalid.valid, false);
  assert.equal(invalid.code, 'PDF_HEADER_INVALID');

  const valid = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog /OpenAction 2 0 R /JavaScript (x) /ByteRange [0 1] >>\nendobj\n%%EOF');
  const result = inspectPdfStructure(valid);
  assert.equal(result.valid, true);
  assert.equal(result.pdfVersion, '1.7');
  assert.equal(result.signatureMarker, 'present_not_verified');
  assert.ok(result.signals.some((signal) => signal.code === 'PDF_ACTIVE_CONTENT'));
  assert.ok(result.signals.some((signal) => signal.code === 'PDF_SIGNATURE_MARKER'));
  assert.equal(result.signatureVerification, 'not_performed');

  const incremental = inspectPdfStructure(Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Prev 10 >>\n%%EOF\n%revision\n%%EOF'));
  assert.equal(incremental.valid, true);
  assert.ok(incremental.signals.some((signal) => signal.code === 'PDF_INCREMENTAL_REVISIONS'));
});

test('Resemble audio normalizer bounds scores, timestamps and provider labels', () => {
  const result = normalizeResembleAudioResult({
    status: 'completed',
    duration: 8,
    metrics: { label: 'fake', aggregated_score: 0.91, consistency: 0.8, score: [0.7, '0.8', 1.2, -1, null] },
    audio_source_tracing: { label: 'elevenlabs' },
    c2pa_manifest: { validation_state: 'NotPresent' },
    watermark: { status: 'completed', metrics: { has_watermark: true, synthid: false } },
  }, 4);
  assert.equal(result.verdict, 'fake');
  assert.equal(result.aggregateScore, 0.91);
  assert.equal(result.consistency, 0.8);
  assert.deepEqual(result.chunks.map((chunk) => chunk.startSeconds), [0, 4]);
  assert.deepEqual(result.chunks.map((chunk) => chunk.endSeconds), [4, 8]);
  assert.equal(result.sourceTracing, 'elevenlabs');
  assert.equal(result.c2pa.validationState, 'NotPresent');
  assert.equal(result.watermark.hasWatermark, true);
  assert.equal(result.watermark.synthid, false);
  const shortDuration = normalizeResembleAudioResult({
    status: 'completed', duration: 2,
    metrics: { label: 'real', aggregated_score: 0.12, consistency: 0.9, score: [0.1, 0.2] },
    audio_source_tracing: { label: 'real' },
  }, 4);
  assert.equal(shortDuration.chunks.length, 1);
  assert.deepEqual(shortDuration.chunks[0], { index: 0, startSeconds: 0, endSeconds: 2, score: 0.1 });
  assert.equal(shortDuration.sourceTracing, null); // 'real' is a verdict, never a generator/source label.
});

test('Resemble PDF normalizer keeps only bounded embedded-image findings', () => {
  const result = normalizeResemblePdfResult({
    status: 'completed',
    document: {
      page_count: 4, pages_selected: '1-2,4', pages_scanned: 3, pages_not_scanned: 0, pages_missing: 0,
      images_found: 3, images_analyzed: 1, images_failed: 0, skipped_count: 2,
      skipped: [{ page: 1, index: 2, reason: 'too_small' }, { page: 2, index: 1, reason: 'duplicate' }],
      uncertain_count: 3, real_count: 4,
      images: [
        { page: 1, index: 1, label: 'fake', score: 0.95, status: 'completed', raw_text: 'private' },
        { page: 0, index: -1, label: 'random', score: 2, status: 'unknown' },
      ],
    },
  });
  assert.equal(result.pageCount, 4);
  assert.equal(result.pagesSelectedCount, 3);
  assert.equal(result.allPagesSelected, false);
  assert.equal(result.fakeCount, 1);
  assert.equal(result.pagesMissing, 0);
  assert.equal(result.imagesFound, 3);
  assert.equal(result.skippedCount, 2);
  assert.equal(result.skipped[0].reason, 'too_small');
  const badSelection = normalizeResemblePdfResult({
    status: 'completed',
    document: { page_count: 4, pages_selected: '1-9', pages_scanned: 4 },
  });
  assert.equal(badSelection.pagesSelected, null);
  assert.equal(badSelection.pagesSelectedCount, null);
  assert.equal(badSelection.allPagesSelected, null);
  assert.equal(result.images[0].label, 'fake');
  assert.equal(result.images[1].page, null);
  assert.equal(result.images[1].score, null);
  assert.equal(JSON.stringify(result).includes('private'), false);
});

test('Claude PDF assessment redacts common personal identifiers and caps untrusted arrays', () => {
  const result = normalizeClaudeDocumentAssessment({
    documentType: 'Hóa đơn',
    summary: 'Liên hệ alice@example.com hoặc 0912345678',
    riskLevel: 'high',
    observations: [{
      category: 'Số CMND 079123456789',
      severity: 'high',
      description: 'Tài khoản 1234567890123456',
      page: 1,
    }],
    verificationChecks: ['Gọi 0912345678', 'Kiểm tra nguồn phát hành'],
  });
  const serialized = JSON.stringify(result);
  for (const value of ['alice@example.com', '0912345678', '079123456789', '1234567890123456']) {
    assert.equal(serialized.includes(value), false);
  }
  assert.equal(result.extractedTextStored, false);
});

test('audio result never treats an unavailable detector as a negative result', () => {
  const unavailable = buildAudioForensicResult({ status: 'not_configured', verdict: 'unknown' }, { reportId: 'REP-20261224-ABC123' });
  assert.equal(unavailable.overallStatus, 'inconclusive');
  const real = buildAudioForensicResult({ status: 'completed', verdict: 'real', aggregateScore: 0.1 });
  assert.equal(real.overallStatus, 'no_obvious_anomalies');
  assert.match(real.limitations.join(' '), /không đủ để xác nhận danh tính/);
});

test('PDF structure cues alone never establish forgery or authenticity', () => {
  const cueOnly = buildDocumentForensicResult({
    structural: { valid: true, pageCountEstimate: 1, signals: [{ code: 'PDF_INCREMENTAL_REVISIONS', severity: 'medium', title: 'Update', explanation: 'Saved again', limitation: 'Can be legitimate' }] },
    resemble: { status: 'not_configured' },
    claude: { status: 'failed' },
  });
  assert.equal(cueOnly.overallStatus, 'inconclusive');
  const fakeImage = buildDocumentForensicResult({
    structural: { valid: true, signals: [] },
    resemble: { status: 'completed', fakeCount: 1, images: [{ page: 1, index: 1, label: 'fake', score: 0.9, status: 'completed' }] },
    claude: { status: 'completed', assessment: normalizeClaudeDocumentAssessment({ riskLevel: 'medium' }) },
  });
  assert.equal(fakeImage.overallStatus, 'suspicious');
  assert.match(fakeImage.summary, /hình ảnh nhúng/);

  const inconsistentCounts = buildDocumentForensicResult({
    structural: { valid: true, pageCountEstimate: 4, signals: [] },
    resemble: {
      status: 'completed', fakeCount: 0, pageCount: 4, pagesSelected: '1-2,4',
      pagesSelectedCount: 3, allPagesSelected: false, pagesScanned: 3,
      pagesNotScanned: 0, pagesMissing: 0, imagesFound: 3, imagesAnalyzed: 1,
      imagesFailed: 0, skippedCount: 2,
      skipped: [{ page: 1, index: 2, reason: 'too_small' }],
      images: [{ page: 1, index: 1, label: 'fake', score: 0.95, status: 'completed' }],
    },
    claude: { status: 'completed', assessment: normalizeClaudeDocumentAssessment({ riskLevel: 'low' }) },
  });
  assert.equal(inconsistentCounts.overallStatus, 'suspicious');
  assert.equal(inconsistentCounts.documentEvidence.resemble.fakeCount, 1);
  assert.equal(inconsistentCounts.documentEvidence.coverage.status, 'partial');
  assert.equal(inconsistentCounts.evidenceCoverage, 'two_engine_partial_scope');
  assert.equal(inconsistentCounts.documentEvidence.coverage.imagesAnalyzed, 1);
  assert.equal(inconsistentCounts.documentEvidence.coverage.skipped[0].reason, 'too_small');

  const allCoverageCountersPresent = buildDocumentForensicResult({
    structural: { valid: true, pageCountEstimate: 2, signals: [] },
    resemble: {
      status: 'completed', fakeCount: 0, pageCount: 2, pagesSelected: '1-2',
      pagesSelectedCount: 2, allPagesSelected: true, pagesScanned: 2,
      pagesNotScanned: 0, pagesMissing: 0, imagesFound: 0, imagesAnalyzed: 0,
      imagesFailed: 0, skippedCount: 0, images: [],
    },
    claude: { status: 'completed', assessment: normalizeClaudeDocumentAssessment({ riskLevel: 'low' }) },
  });
  assert.equal(allCoverageCountersPresent.documentEvidence.coverage.status, 'complete');

  const unknownCoverageCounters = buildDocumentForensicResult({
    structural: { valid: true, pageCountEstimate: 2, signals: [] },
    resemble: { status: 'completed', fakeCount: 0, pageCount: 2, pagesScanned: 2, images: [] },
    claude: { status: 'completed', assessment: normalizeClaudeDocumentAssessment({ riskLevel: 'low' }) },
  });
  assert.equal(unknownCoverageCounters.documentEvidence.coverage.status, 'unknown');
  assert.equal(unknownCoverageCounters.evidenceCoverage, 'partial_review');
});
