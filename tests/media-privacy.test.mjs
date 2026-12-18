import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPersonalDataExposure, buildPrivacySafeMediaAuditSnapshot } from '../server/services/mediaPrivacyCore.mjs';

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
