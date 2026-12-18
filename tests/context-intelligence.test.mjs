import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeContextIntelligence } from '../server/services/contextIntelligence.mjs';

test('normalizes a chat screenshot into a concise topic-first report', () => {
  const result = normalizeContextIntelligence({
    contentCategory: 'Hội thoại giao dịch',
    title: 'Trao đổi thanh toán bản vẽ thiết kế',
    executiveSummary: 'Bên thiết kế báo giá 42 triệu đồng và yêu cầu thanh toán trước khi bàn giao file.',
    keyFacts: [
      { label: 'Tổng giá trị', value: '42 triệu đồng', evidence: 'Bản vẽ 42.000.000 đồng', sourceType: 'visible', priority: 'high' },
      { label: 'Tiền cọc suy ra', value: '10 triệu đồng', evidence: '29.400.000 trừ 19.400.000', sourceType: 'inferred', priority: 'high' },
    ],
    financialAnalysis: {
      applicable: true,
      currency: 'VND',
      amounts: [
        { label: 'Tổng giá trị bản vẽ', amount: 42000000, kind: 'contract_total', sourceType: 'visible', evidence: '42.000.000 đồng' },
        { label: 'Tiền cọc suy ra', amount: 10000000, kind: 'deposit', sourceType: 'inferred', evidence: '29.400.000 − 19.400.000' },
      ],
      calculations: [
        { label: 'Suy ra tiền cọc', operation: 'subtract', operands: [29400000, 19400000], claimedResult: 10000000, evidence: 'Cần trả 19.400.000 sau khi trừ cọc', explanation: 'Đợt thanh toán 29.400.000 đồng đã gồm khoản cọc.' },
      ],
    },
    riskAssessment: { level: 'low', rationale: 'Ảnh thể hiện trao đổi giao dịch, chưa có dấu hiệu ép buộc rõ ràng.', flags: [] },
  });
  assert.equal(result.contentCategory, 'Hội thoại giao dịch');
  assert.equal(result.title, 'Trao đổi thanh toán bản vẽ thiết kế');
  assert.equal(result.financialAnalysis.amounts[1].sourceType, 'inferred');
  assert.equal(result.financialAnalysis.calculations[0].calculatedResult, 10000000);
  assert.equal(result.financialAnalysis.calculations[0].matchesClaim, true);
  assert.equal(result.financialAnalysis.calculations[0].validation, 'verified');
});

test('flags an arithmetic mismatch instead of trusting the model claimed result', () => {
  const result = normalizeContextIntelligence({
    financialAnalysis: {
      applicable: true,
      currency: 'VND',
      calculations: [
        { label: 'Tổng phải trả', operation: 'subtract', operands: [29400000, 19400000], claimedResult: 12000000 },
      ],
    },
  });
  assert.equal(result.financialAnalysis.calculations[0].calculatedResult, 10000000);
  assert.equal(result.financialAnalysis.calculations[0].matchesClaim, false);
  assert.equal(result.financialAnalysis.calculations[0].validation, 'mismatch');
  assert.equal(result.financialCheckNotes.length, 1);
});

test('does not invent a finance report for ordinary portraits', () => {
  const result = normalizeContextIntelligence({
    contentCategory: 'Ảnh chân dung',
    title: 'Ảnh chân dung',
    executiveSummary: 'Một người đứng trước phông nền tối.',
    financialAnalysis: { applicable: false, amounts: [], calculations: [] },
    riskAssessment: { level: 'none', rationale: 'Không thấy yêu cầu thanh toán hay nội dung đáng ngờ.', flags: [] },
  });
  assert.equal(result.financialAnalysis.applicable, false);
  assert.equal(result.financialAnalysis.amounts.length, 0);
  assert.equal(result.riskAssessment.level, 'none');
});

test('invalid and oversized model values are safely discarded', () => {
  const result = normalizeContextIntelligence({
    title: '   Tiêu đề   ',
    keyFacts: Array.from({ length: 20 }, (_, i) => ({ label: 'L' + i, value: 'V' + i, sourceType: 'made_up' })),
    financialAnalysis: {
      applicable: true,
      currency: 'VND',
      amounts: [{ label: 'Bad', amount: 'Infinity', sourceType: 'visible' }],
      calculations: [{ operation: 'divide', operands: [10, 0] }],
    },
  });
  assert.equal(result.title, 'Tiêu đề');
  assert.equal(result.keyFacts.length, 8);
  assert.equal(result.financialAnalysis.amounts.length, 0);
  assert.equal(result.financialAnalysis.calculations[0].calculatedResult, null);
  assert.equal(result.financialAnalysis.calculations[0].validation, 'not_checkable');
});


test('normalizes THCS suitability and defaults unsupported values to unverified', () => {
  const assessed = normalizeContextIntelligence({
    studentSuitability: {
      status: 'caution',
      rationale: 'Có yêu cầu chuyển tiền gấp; học sinh cần người lớn hỗ trợ xác minh.',
      concerns: ['Yêu cầu thanh toán khẩn cấp', 'Người gửi chưa được xác minh'],
    },
  });
  assert.equal(assessed.studentSuitability.status, 'caution');
  assert.equal(assessed.studentSuitability.concerns.length, 2);

  const unknown = normalizeContextIntelligence({
    studentSuitability: { status: 'safe_for_everyone', rationale: 'Tự nhận là an toàn.' },
  });
  assert.equal(unknown.studentSuitability.status, 'unverified');
  assert.match(unknown.studentSuitability.rationale, /Chưa đủ dữ liệu/);
});


test('normalizes observed and inferred source labels for clear evidence badges', () => {
  const result = normalizeContextIntelligence({
    keyFacts: [
      { label: 'Chữ trong ảnh', value: 'Không có', sourceType: 'observed' },
      { label: 'Nguồn gốc', value: 'Có thể đã qua chỉnh sửa', sourceType: 'inferred' },
      { label: 'Danh tính', value: 'Chưa xác minh', sourceType: 'unknown_value' },
    ],
    financialAnalysis: {
      applicable: true,
      amounts: [
        { label: 'Giá hiển thị', amount: 100000, sourceType: 'direct observation' },
      ],
    },
  });
  assert.equal(result.keyFacts[0].sourceType, 'visible');
  assert.equal(result.keyFacts[1].sourceType, 'inferred');
  assert.equal(result.keyFacts[2].sourceType, 'unclear');
  assert.equal(result.financialAnalysis.amounts[0].sourceType, 'visible');
});

test('limits long summaries, repeated facts, actions and timeline to report-friendly sizes', () => {
  const result = normalizeContextIntelligence({
    executiveSummary: 'S'.repeat(2000),
    keyFacts: Array.from({ length: 12 }, (_, i) => ({ label: 'Dữ kiện ' + i, value: 'Giá trị ' + i, sourceType: 'visible' })),
    timeline: Array.from({ length: 10 }, (_, i) => ({ event: 'Mốc ' + i })),
    recommendedActions: Array.from({ length: 8 }, (_, i) => 'Hành động ' + i),
  });
  assert.equal(result.executiveSummary.length, 480);
  assert.equal(result.keyFacts.length, 6);
  assert.equal(result.timeline.length, 6);
  assert.equal(result.recommendedActions.length, 4);
});
