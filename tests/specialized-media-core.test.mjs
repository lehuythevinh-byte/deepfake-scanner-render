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
});

test('Resemble PDF normalizer keeps only bounded embedded-image findings', () => {
  const result = normalizeResemblePdfResult({
    status: 'completed',
    document: {
      page_count: 99, pages_scanned: 20, fake_count: 2, uncertain_count: 3, real_count: 4,
      images: [
        { page: 1, index: 1, label: 'fake', score: 0.95, status: 'completed', raw_text: 'private' },
        { page: 0, index: -1, label: 'random', score: 2, status: 'unknown' },
      ],
    },
  });
  assert.equal(result.pageCount, 99);
  assert.equal(result.fakeCount, 2);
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
});
