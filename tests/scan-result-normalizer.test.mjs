import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeThreatScanResult } from '../server/services/scanResultNormalizer.mjs';

function validResult() {
  return {
    scanMode: 'video_frame',
    overallStatus: 'inconclusive',
    overallStatusLabel: 'Chưa đủ thông tin',
    summary: 'Kết quả chỉ dựa trên các khung hình được cung cấp.',
    matchedScenarioCodes: [],
    imageAuthenticity: {
      status: 'inconclusive',
      statusLabel: 'Chưa đủ thông tin',
      confidenceLevel: 'low',
      observations: [{ category: 'Chi tiết', observation: 'Chỉ nhìn thấy ở khung đầu.', severity: 'low', frameIndex: 0 }],
      technicalNote: 'Không thể xác minh toàn bộ video.',
    },
    scamRisks: { detected: false, riskLevel: 'low', title: 'Chưa thấy dấu hiệu rõ', deceptiveTactics: [], exactQuotes: [], explanation: 'Không đủ căn cứ.' },
    impersonationRisks: { detected: false, riskLevel: 'low', suspiciousIndicators: [], accountVerificationNeeds: [], explanation: 'Không đủ căn cứ.' },
    youthRisks: { detected: false, riskLevel: 'low', riskTypes: [], studentGuidance: 'Hãy kiểm chứng nguồn.', emergencyNotice: '' },
    sourcesAndEvidence: { analyzedLinks: [], unverifiedGaps: ['Không có metadata nguồn gốc.'] },
    actionGuidance: { step1Stop: 'Dừng lại để kiểm chứng.', step2Verify: [], step3Protect: [], step4GetHelp: [] },
    scientificDisclaimer: 'Chỉ là công cụ hỗ trợ.',
  };
}

test('normalizer returns a complete typed result and keeps valid frame references', () => {
  const result = normalizeThreatScanResult(validResult(), 'video_frame', [
    { frameIndex: 0, timestampSeconds: 0 },
    { frameIndex: 1, timestampSeconds: 3.2 },
  ]);
  assert.equal(result.imageAuthenticity.observations[0].frameIndex, 0);
  assert.deepEqual(result.sourcesAndEvidence.analyzedLinks, []);
  assert.equal(result.scanMode, 'video_frame');
});

test('normalizer rejects missing required sections rather than returning a crash-prone partial result', () => {
  const input = validResult();
  delete input.youthRisks;
  assert.throws(() => normalizeThreatScanResult(input, 'video_frame', [{ frameIndex: 0, timestampSeconds: 0 }]), /AI_RESPONSE_SCHEMA_INVALID/);
});

test('normalizer rejects mismatched scan mode and invalid frame indexes', () => {
  assert.throws(() => normalizeThreatScanResult(validResult(), 'image'), /AI_RESPONSE_SCHEMA_INVALID/);
  const input = validResult();
  input.imageAuthenticity.observations[0].frameIndex = 4;
  assert.throws(() => normalizeThreatScanResult(input, 'video_frame', [{ frameIndex: 0, timestampSeconds: 0 }]), /AI_RESPONSE_SCHEMA_INVALID/);
});

test('normalizer rejects malformed link evidence and unsupported risk categories', () => {
  const input = validResult();
  input.sourcesAndEvidence.analyzedLinks = [{ url: 'https://example.com', warning: 'test', isDeceptiveOrShortened: 'no' }];
  assert.throws(() => normalizeThreatScanResult(input, 'video_frame', [{ frameIndex: 0, timestampSeconds: 0 }]), /AI_RESPONSE_SCHEMA_INVALID/);
  const second = validResult();
  second.youthRisks.riskTypes = ['unknown-risk'];
  assert.throws(() => normalizeThreatScanResult(second, 'video_frame', [{ frameIndex: 0, timestampSeconds: 0 }]), /AI_RESPONSE_SCHEMA_INVALID/);
});


test('scenario labels are short Vietnamese explanations and never expose legacy internal codes', () => {
  const input = validResult();
  input.matchedScenarioCodes = [
    'SCENARIO_6_OTP_THEFT',
    'SCENARIO_2_VOICE_CLONE_MONEY',
    'Tin nhắn thúc giục chuyển tiền',
    'Tin nhắn thúc giục chuyển tiền',
    'SCENARIO_999_INTERNAL_ONLY',
    'OTP_THEFT_INTERNAL',
  ];
  const result = normalizeThreatScanResult(input, 'video_frame', [{ frameIndex: 0, timestampSeconds: 0 }]);
  assert.deepEqual(result.matchedScenarioCodes, [
    'Yêu cầu cung cấp mã OTP',
    'Giả giọng người thân, đòi tiền',
    'Tin nhắn thúc giục chuyển tiền',
  ]);
  for (const label of result.matchedScenarioCodes) {
    assert.ok(!/^SCENARIO_/i.test(label));
    assert.ok(label.split(/\s+/).length <= 10);
  }
});
