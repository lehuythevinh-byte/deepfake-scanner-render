import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMessageTransaction,
  extractTransactionAmounts,
  MESSAGE_RISK_RULE_GROUPS,
  MESSAGE_RISK_RULE_COUNT,
  normalizeVietnamese,
} from '../src/utils/messageTransactionAnalysisCore.mjs';

const screenshotLikeMessage = [
  'Kế toán báo đã nhận cọc của khách anh nhé.',
  'Bán vé 42.000.000 đồng, thanh toán trước 70% bên em gửi file cho anh là 29.400.000 đồng.',
  'Trừ đi cọc của khách anh chỉ cần thanh toán 19.400.000 đồng để bên em gửi file cho anh nhé,',
  'sau đó anh thu số tiền 32.000.000 đồng phía khách luôn anh nhé.',
].join(' ');

test('screenshot-style ticket transaction extracts visible amounts and infers the deposit separately', () => {
  const result = analyzeMessageTransaction(screenshotLikeMessage);
  const visible = result.amounts.filter((amount) => amount.sourceType === 'visible');
  const inferred = result.amounts.filter((amount) => amount.sourceType === 'inferred');

  assert.deepEqual(visible.map((amount) => amount.amount), [42000000, 29400000, 19400000, 32000000]);
  assert.equal(visible[0].kind, 'total_price');
  assert.equal(visible[1].kind, 'prepayment');
  assert.equal(visible[2].kind, 'due_payment');
  assert.equal(visible[3].kind, 'collection');
  assert.equal(inferred.length, 1);
  assert.equal(inferred[0].amount, 10000000);
  assert.match(inferred[0].evidence, /chưa phải số tiền cọc được xác nhận trực tiếp/i);
  assert.equal(result.verdict, 'needs_verification');
  assert.match(result.verdictLabel, /chưa đủ căn cứ kết luận lừa đảo/i);
});

test('checks 70 percent arithmetic, implied deposit and remaining collection without mixing cash-flow directions', () => {
  const result = analyzeMessageTransaction(screenshotLikeMessage);
  const percentage = result.calculations.find((item) => item.id === 'percentage-prepayment');
  const deposit = result.calculations.find((item) => item.id === 'implied-deposit');
  const balance = result.calculations.find((item) => item.id === 'remaining-after-deposit');

  assert.equal(percentage.calculatedResult, 29400000);
  assert.equal(percentage.matchesClaim, true);
  assert.equal(percentage.validation, 'verified');
  assert.equal(deposit.calculatedResult, 10000000);
  assert.equal(deposit.validation, 'computed');
  assert.equal(balance.calculatedResult, 32000000);
  assert.equal(balance.matchesClaim, true);
  assert.equal(balance.validation, 'computed');
  assert.equal(result.inconsistencies.length, 0);
});

test('separates incoming and outgoing amounts as a flow ambiguity instead of adding them together', () => {
  const result = analyzeMessageTransaction(screenshotLikeMessage);
  const flow = result.flowWarnings.find((item) => item.id === 'opposite-money-flows');
  assert.ok(flow);
  assert.deepEqual(flow.outgoingAmounts, [29400000, 19400000]);
  assert.deepEqual(flow.incomingAmounts, [32000000]);
  assert.match(flow.explanation, /không tự cộng chúng thành một sai lệch/i);
});

test('flags payment-before-delivery as a verification task, not proof of fraud', () => {
  const result = analyzeMessageTransaction(screenshotLikeMessage);
  assert.ok(result.flowWarnings.some((item) => item.id === 'payment-before-delivery'));
  assert.equal(result.verdict, 'needs_verification');
  assert.doesNotMatch(result.summary, /chắc chắn lừa đảo|là lừa đảo/i);
});

test('accepts common Vietnamese amount formats and units', () => {
  const values = extractTransactionAmounts([
    'Thanh toán 19,4 triệu đồng, đặt cọc 1,5tr, phí 500k, tổng cộng 2 tỷ và thu thêm 250 nghìn đồng.',
  ].join(' '));
  assert.deepEqual(values.map((item) => item.amount), [19400000, 1500000, 500000, 2000000000, 250000]);
});

test('does not treat phone numbers, IDs, times or percentages alone as currency', () => {
  const values = extractTransactionAmounts('Gọi 0912345678 lúc 14:10, mã 079123456789, giảm 70%, hoàn tất trước 17:30.');
  assert.deepEqual(values, []);
});

test('keeps ordinary payment records inconclusive when no supporting risk context exists', () => {
  const result = analyzeMessageTransaction('Hóa đơn 450.000 đồng đã thanh toán qua ngân hàng. Biên nhận được gửi kèm để đối chiếu.');
  assert.equal(result.amounts[0].amount, 450000);
  assert.equal(result.verdict, 'needs_verification');
  assert.equal(result.signals.length, 0);
  assert.equal(result.inconsistencies.length, 0);
  assert.doesNotMatch(result.summary, /lừa đảo/i);
});

test('does not warn on explicitly protective instructions telling the reader not to pay or disclose OTP', () => {
  const result = analyzeMessageTransaction('Đừng chuyển tiền, không gửi mã OTP, không cung cấp mật khẩu. Hãy gọi lại người thân qua số đã lưu.');
  assert.equal(result.signals.length, 0);
});

test('reports an explicit arithmetic mismatch when percentage and claimed advance differ', () => {
  const result = analyzeMessageTransaction('Giá bán 10.000.000 đồng, thanh toán trước 50% là 7.000.000 đồng.');
  const calculation = result.calculations.find((item) => item.id === 'percentage-prepayment');
  assert.equal(calculation.calculatedResult, 5000000);
  assert.equal(calculation.matchesClaim, false);
  assert.ok(result.inconsistencies.length > 0);
});

test('does not use an unrelated discount percentage to validate an advance payment', () => {
  const result = analyzeMessageTransaction('Giá bán 10.000.000 đồng, giảm giá 20%, thanh toán trước là 4.000.000 đồng.');
  assert.equal(result.calculations.some((item) => item.id === 'percentage-prepayment'), false);
});

test('does not flag a protective instruction as payment-before-delivery', () => {
  const result = analyzeMessageTransaction('Không thanh toán trước khi nhận và kiểm tra file. Đừng chuyển tiền nếu chưa xác minh người bán.');
  assert.equal(result.flowWarnings.some((item) => item.id === 'payment-before-delivery'), false);
});

test('includes 300 unique Vietnamese phrase rules across multiple categories', () => {
  const all = MESSAGE_RISK_RULE_GROUPS.flatMap((group) => group.phrases.map((phrase) => normalizeVietnamese(phrase)));
  assert.equal(MESSAGE_RISK_RULE_COUNT, all.length);
  assert.equal(MESSAGE_RISK_RULE_COUNT, 300);
  assert.equal(MESSAGE_RISK_RULE_GROUPS.length, 30);
  assert.equal(new Set(all).size, all.length);
  assert.ok(MESSAGE_RISK_RULE_GROUPS.length >= 20);
});

test('runs a generated regression case for every phrase in the 300-item rule library', () => {
  let generatedCases = 0;
  for (const group of MESSAGE_RISK_RULE_GROUPS) {
    for (const phrase of group.phrases) {
      const result = analyzeMessageTransaction('Nội dung minh họa: ' + phrase + '.');
      assert.ok(result.signals.some((signal) => signal.id === group.id), 'Expected category ' + group.id + ' for phrase: ' + phrase);
      generatedCases += 1;
    }
  }
  assert.equal(generatedCases, 300);
  assert.equal(generatedCases, MESSAGE_RISK_RULE_COUNT);
});
