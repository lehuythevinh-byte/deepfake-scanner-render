import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEvidenceAgreement } from '../server/services/evidenceAgreementCore.mjs';

test('separates agreement, detector-only and Claude-only observations without score averaging', () => {
  const result = buildEvidenceAgreement({
    detector: { status: 'completed', aiGeneratedScore: 0.86, deepfakeScore: 0.12 },
    claudeAvailable: true,
    claudeFindings: [
      { type: 'ai_generated_or_ai_edited', status: 'visual_cue', label: 'Visual cue', evidence: 'Repeated texture' },
      { type: 'face_swap_or_deepfake', status: 'visual_cue', evidence: 'Uneven facial edge' },
    ],
  });
  assert.equal(result.categories[0].relation, 'both_signal');
  assert.equal(result.categories[1].relation, 'claude_observation_only');
  assert.equal(result.categories[0].detector.maxScore, 0.86);
  assert.equal(result.categories[0].claude.observations[0].confidenceLevel, 'low');
  assert.ok(!('combinedScore' in result.categories[0]));
  assert.match(result.limitations[0], /Không cộng/);
});

test('reports partial data rather than interpreting provider failure as a negative', () => {
  const result = buildEvidenceAgreement({
    detector: { status: 'failed' }, claudeAvailable: true,
    claudeFindings: [],
  });
  assert.equal(result.categories[0].relation, 'partial_data');
});

test('completed detector without a category score is not called a clean result', () => {
  const result = buildEvidenceAgreement({
    detector: { status: 'completed', frames: [{ frameIndex: 0, timestampSeconds: 1, aiGeneratedScore: null, deepfakeScore: 0.2 }] },
    claudeAvailable: true,
    claudeFindings: [],
  });
  assert.equal(result.categories[0].relation, 'partial_data');
  assert.equal(result.categories[0].detector.status, 'score_unavailable');
  assert.equal(result.categories[1].relation, 'neither_observed');
});

test('associates video narratives only with timestamped detector frames inside tolerance and duration', () => {
  const result = buildEvidenceAgreement({
    detector: { status: 'completed', frames: [
      { frameIndex: 1, timestampSeconds: 4.2, aiGeneratedScore: 0.9, deepfakeScore: 0.8 },
      { frameIndex: 2, timestampSeconds: 10.7, aiGeneratedScore: 0.95, deepfakeScore: 0.95 },
    ] },
    claudeAvailable: true, durationSeconds: 10,
    claudeFrameAnalyses: [
      { timestampSeconds: 4, summary: 'Face changes' },
      { timestampSeconds: 8, summary: 'No nearby frame' },
    ],
  });
  assert.equal(result.timeline[0].detector.frameIndex, 1);
  assert.equal(result.timeline[0].relation, 'detector_and_claude_sample');
  assert.equal(result.timeline[1].detector, null);
});
