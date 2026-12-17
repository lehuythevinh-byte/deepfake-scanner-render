import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMultipleIndependentRiskSignals, resolveScanClaudeTask } from '../server/services/modelRouting.mjs';

test('routes uploaded images, face-swap inputs, and video frames to Opus', () => {
  assert.equal(resolveScanClaudeTask({ hasImage: true, scanMode: 'image' }), 'image_forensics');
  assert.equal(resolveScanClaudeTask({ hasImage: true, scanMode: 'social_post' }), 'image_forensics');
  assert.equal(resolveScanClaudeTask({ mediaType: 'video', scanMode: 'image' }), 'image_forensics');
  assert.equal(resolveScanClaudeTask({ scanMode: 'video_frame' }), 'image_forensics');
});

test('escalates complex text scams only when multiple independent risk groups are present', () => {
  const complex = 'Kẻ lạ mạo danh công an, yêu cầu gửi mã OTP để xác minh tài khoản.';
  assert.equal(hasMultipleIndependentRiskSignals(complex), true);
  assert.equal(resolveScanClaudeTask({ scanMode: 'message_scam', evidenceText: complex }), 'complex_case');
});

test('keeps ordinary text analysis on Sonnet when evidence is simple or only one risk group appears', () => {
  assert.equal(hasMultipleIndependentRiskSignals('Nội dung bài đăng nói về một chương trình khuyến mãi.'), false);
  assert.equal(resolveScanClaudeTask({ scanMode: 'social_post', evidenceText: 'Bài đăng yêu cầu chuyển tiền.' }), 'text_analysis');
  assert.equal(resolveScanClaudeTask({ scanMode: 'message_scam', evidenceText: 'Xin mã OTP để xác minh.' }), 'text_analysis');
});

test('does not classify generic urgency as a complex case by itself', () => {
  assert.equal(resolveScanClaudeTask({ evidenceText: 'Hãy làm ngay hôm nay để không bỏ lỡ.' }), 'text_analysis');
});
