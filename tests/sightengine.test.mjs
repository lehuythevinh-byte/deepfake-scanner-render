import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSightengineImageResponse,
  normalizeSightengineVideoResponse,
  buildForensicComparison,
} from '../server/services/sightengine.mjs';

test('normalizes image scores and generator attribution', () => {
  const result = normalizeSightengineImageResponse({
    status: 'success',
    request: { id: 'image_1', operations: 10 },
    type: { ai_generated: 0.82, deepfake: 0.17, ai_generators: { sora: 0.1, midjourney: 0.76 } },
  });
  assert.equal(result.aiGeneratedScore, 0.82);
  assert.equal(result.deepfakeScore, 0.17);
  assert.equal(result.generatorScores[0].generator, 'midjourney');
  assert.equal(result.operations, 10);
});
test('normalizes video frames with timestamps and summaries', () => {
  const result = normalizeSightengineVideoResponse({
    status: 'success',
    request: { id: 'video_1', operations: 20 },
    data: { frames: [
      { info: { position: 0 }, type: { ai_generated: 0.1, deepfake: 0.2 } },
      { info: { position: 1 }, type: { ai_generated: 0.8, deepfake: 0.7 } },
      { info: { position: 2 }, type: { ai_generated: 0.3, deepfake: 0.1 } },
    ] },
  });
  assert.equal(result.frames[1].timestampSeconds, 1);
  assert.equal(result.summary.aiGenerated.max, 0.8);
  assert.equal(result.summary.deepfake.max, 0.7);
  assert.equal(result.summary.aiGenerated.sampledFrames, 3);
});
test('compares provider directions without averaging incompatible confidence scales', () => {
  const detector = { status: 'completed', aiGeneratedScore: 0.8, deepfakeScore: 0.2 };
  assert.equal(buildForensicComparison(detector, { status: 'completed', assessment: 'suspicious' }).status, 'consistent_signal');
  assert.equal(buildForensicComparison(detector, { status: 'completed', assessment: 'no_obvious_anomalies' }).status, 'disagreement');
  assert.equal(buildForensicComparison(detector, { status: 'completed', assessment: 'inconclusive' }).status, 'needs_review');
});
test('never converts provider failures or missing scores into a negative result', () => {
  assert.equal(buildForensicComparison({ status: 'failed' }, { status: 'completed', assessment: 'suspicious' }).status, 'detector_unavailable');
  assert.equal(buildForensicComparison({ status: 'completed', aiGeneratedScore: null, deepfakeScore: null }, { status: 'completed', assessment: 'suspicious' }).status, 'no_detector_score');
});
test('rejects failed provider payloads instead of treating them as authentic media', () => {
  assert.throws(() => normalizeSightengineImageResponse({ status: 'failure' }), /SIGHTENGINE_REQUEST_FAILED/);
});
