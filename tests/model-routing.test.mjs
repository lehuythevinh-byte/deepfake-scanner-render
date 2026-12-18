import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMultipleIndependentRiskSignals, resolveScanClaudeTask } from '../server/services/modelRouting.mjs';

test('routes uploaded images, face-swap inputs, and video frames to the dedicated vision task', () => {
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


test('selects only threat-intelligence scenarios relevant to the evidence', async () => {
  const { selectRelevantThreatScenarios } = await import('../server/services/modelRouting.mjs');
  const scenarios = [
    { title: 'Giả danh ngân hàng xin OTP', evidenceType: 'reported_pattern', summary: 'Tin nhắn giả danh ngân hàng yêu cầu mã OTP để chiếm tài khoản.', signs: ['Yêu cầu OTP', 'Đường dẫn đăng nhập giả', 'Đe dọa khóa tài khoản'] },
    { title: 'Mạo danh người thân bằng giọng nói', evidenceType: 'emerging_pattern', summary: 'Kẻ gian dùng giọng nói giả để yêu cầu chuyển tiền gấp.', signs: ['Giọng nói bất thường', 'Yêu cầu chuyển tiền'] },
    { title: 'Tin giả về lịch nghỉ học', evidenceType: 'proactive_scenario', summary: 'Thông báo lịch học giả mạo lan truyền trong nhóm lớp.', signs: ['Không có nguồn trường học', 'Ảnh chụp thông báo bị chỉnh sửa'] },
  ];
  const selected = selectRelevantThreatScenarios(
    'Người gửi giả danh ngân hàng và yêu cầu em cung cấp mã OTP để tránh khóa tài khoản.',
    scenarios,
    2,
  );
  assert.equal(selected.length, 1);
  assert.equal(selected[0].title, 'Giả danh ngân hàng xin OTP');
  assert.ok(selected[0].summary.length <= 180);
  assert.ok(selected[0].signs.length <= 2);
});

test('returns no irrelevant threat scenarios and never exceeds the configured limit', async () => {
  const { selectRelevantThreatScenarios } = await import('../server/services/modelRouting.mjs');
  const scenarios = Array.from({ length: 7 }, (_, index) => ({
    title: 'Tài khoản giả mạo OTP an toàn số ' + index,
    evidenceType: 'proactive_scenario',
    summary: 'Tài khoản giả mạo dùng OTP để chiếm quyền.',
    signs: ['Giả mạo tài khoản', 'Yêu cầu mã OTP'],
  }));
  assert.deepEqual(selectRelevantThreatScenarios('Hôm nay trời đẹp.', scenarios, 3), []);
  const related = selectRelevantThreatScenarios('Tài khoản giả mạo OTP', scenarios, 3);
  assert.equal(related.length, 3);
});
