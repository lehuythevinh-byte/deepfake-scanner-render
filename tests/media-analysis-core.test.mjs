import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasUsableClaudeMediaAnalysis,
  keepGroundedQuotes,
  combineMediaVerdict,
} from '../server/services/mediaAnalysisCore.mjs';

test('rejects valid but empty Claude JSON as a completed vision analysis', () => {
  assert.equal(hasUsableClaudeMediaAnalysis({
    summary: '',
    imageContentAnalysis: { contentType: '', description: '', visibleText: [], objectsAndEntities: [] },
    contextAnalysis: { title: '', executiveSummary: '' },
    sourcesAndEvidence: { extractedOcrText: '', analyzedLinks: [] },
  }), false);
});

test('accepts a concrete description, OCR result, or extracted object as useful analysis', () => {
  assert.equal(hasUsableClaudeMediaAnalysis({ imageContentAnalysis: { description: 'Ảnh chụp màn hình hội thoại có nội dung thanh toán.' } }), true);
  assert.equal(hasUsableClaudeMediaAnalysis({ sourcesAndEvidence: { extractedOcrText: 'Số tiền: 2.000.000 đồng' } }), true);
  assert.equal(hasUsableClaudeMediaAnalysis({ imageContentAnalysis: { objectsAndEntities: ['Một hóa đơn bán hàng'] } }), true);
});

test('rejects generic summary text without any concrete image/OCR evidence', () => {
  assert.equal(hasUsableClaudeMediaAnalysis({
    summary: 'Đã phân tích ảnh và không có gì đáng chú ý.',
    imageContentAnalysis: { contentType: 'Ảnh', description: '', sceneContext: '', visibleText: [], objectsAndEntities: [] },
    contextAnalysis: { executiveSummary: 'Chưa đủ dữ liệu để đánh giá.' },
    sourcesAndEvidence: { extractedOcrText: '', analyzedLinks: [] },
  }), false);
});

test('keeps only exact quotes grounded in visible/OCR/user-supplied text', () => {
  const quotes = ['Chuyển tiền ngay', 'Gửi mã OTP', 'Tôi là ngân hàng'];
  assert.deepEqual(
    keepGroundedQuotes(quotes, ['Vui lòng chuyển tiền ngay để hoàn tất giao dịch. Tin nhắn không yêu cầu OTP.']),
    ['Chuyển tiền ngay'],
  );
});

test('removes duplicate grounded quotes and ignores non-text values', () => {
  assert.deepEqual(
    keepGroundedQuotes(['Mã OTP', 'Mã OTP', '', 42], ['Vui lòng nhập mã OTP']),
    ['Mã OTP'],
  );
});

test('uses Sightengine for AI/Deepfake verdict and does not let Claude overrule a strong detector result', () => {
  assert.deepEqual(
    combineMediaVerdict({
      detectorStatus: 'suspicious',
      detectorHasCompleteData: true,
      claudeAvailable: true,
      hasReviewCue: false,
    }),
    { status: 'suspicious', label: 'CÓ TÍN HIỆU AI/DEEPFAKE ĐÁNG NGỜ', reason: 'detector_signal' },
  );
});

test('content risk can be suspicious only when its supporting quote was grounded first', () => {
  assert.equal(combineMediaVerdict({ hasGroundedContentRisk: true }).status, 'suspicious');
  assert.equal(combineMediaVerdict({ hasReviewCue: true, claudeAvailable: true }).status, 'inconclusive');
});

test('Claude visual manipulation cues prevent a clean verdict but do not independently prove Deepfake', () => {
  assert.equal(combineMediaVerdict({
    detectorStatus: 'no_obvious_anomalies',
    detectorHasCompleteData: true,
    claudeAvailable: true,
    hasReviewCue: true,
  }).status, 'inconclusive');
});

test('requires both engines and complete detector data before saying no warning was found', () => {
  assert.equal(combineMediaVerdict({
    detectorStatus: 'no_obvious_anomalies',
    detectorHasCompleteData: true,
    claudeAvailable: true,
  }).status, 'no_obvious_anomalies');
  assert.equal(combineMediaVerdict({
    detectorStatus: 'no_obvious_anomalies',
    detectorHasCompleteData: false,
    claudeAvailable: true,
  }).status, 'inconclusive');
  assert.equal(combineMediaVerdict({
    detectorStatus: 'no_obvious_anomalies',
    detectorHasCompleteData: true,
    claudeAvailable: false,
  }).status, 'inconclusive');
});

test('returns insufficient data when both engines failed', () => {
  assert.equal(combineMediaVerdict({}).status, 'insufficient_data');
});
