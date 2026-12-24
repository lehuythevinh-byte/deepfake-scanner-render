import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSampledVideoDetectorResult } from '../server/services/sampledVideoDetector.mjs';

test('aggregates real image detector responses by submitted timestamp while preserving missing results', () => {
  const result = buildSampledVideoDetectorResult(
    [{ timestampSeconds: 2 }, { timestampSeconds: 10 }, { timestampSeconds: 20 }],
    [
      { status: 'completed', aiGeneratedScore: 0.9, deepfakeScore: 0.1, requestId: 'r1', operations: 1 },
      { status: 'failed', requestId: 'r2' },
      { status: 'completed', aiGeneratedScore: 0.2, deepfakeScore: 0.8, requestId: 'r3', operations: 1 },
    ],
  );
  assert.equal(result.status, 'completed');
  assert.equal(result.frames.length, 3);
  assert.equal(result.frames[1].aiGeneratedScore, null);
  assert.equal(result.frames[2].timestampSeconds, 20);
  assert.equal(result.summary.aiGenerated.max, 0.9);
  assert.equal(result.summary.deepfake.max, 0.8);
  assert.equal(result.coverage, 2 / 3);
});

test('reports review coverage and groups nearby real detector signals for timeline', () => {
  const result = buildSampledVideoDetectorResult(
    [{ timestampSeconds: 2 }, { timestampSeconds: 3 }, { timestampSeconds: 10 }],
    [
      { status: 'completed', aiGeneratedScore: 0.86, deepfakeScore: 0.1 },
      { status: 'completed', aiGeneratedScore: 0.12, deepfakeScore: 0.83 },
      { status: 'completed', aiGeneratedScore: 0.1, deepfakeScore: 0.2 },
    ],
  );
  assert.equal(result.summary.reviewFramesCount, 2);
  assert.equal(result.summary.highSignalFramesCount, 2);
  assert.equal(result.summary.reviewCoveragePercent, 66.7);
  assert.equal(result.reviewRanges[0].startSeconds, 2);
  assert.equal(result.reviewRanges[0].endSeconds, 3);
  assert.equal(result.reviewRanges[0].frameCount, 2);
});


test('rejects coerced scores, out-of-range timestamps and invalid operation counters', () => {
  const result = buildSampledVideoDetectorResult(
    [
      { timestampSeconds: -1 },
      { timestampSeconds: 601 },
      { timestampSeconds: '3' },
      { timestampSeconds: 4 },
    ],
    [
      { status: 'completed', aiGeneratedScore: true, deepfakeScore: '0.9', operations: -5 },
      { status: 'completed', aiGeneratedScore: 0.7, deepfakeScore: 0.2, operations: '9' },
      { status: 'completed', aiGeneratedScore: 0.8, deepfakeScore: false, operations: 2 },
      { status: 'completed', aiGeneratedScore: 1.1, deepfakeScore: 0.4, operations: 3 },
      { status: 'completed', operations: 999 },
    ],
  );
  assert.deepEqual(result.frames.map((frame) => frame.timestampSeconds), [null, null, null, 4]);
  assert.deepEqual(result.frames.map((frame) => frame.aiGeneratedScore), [null, 0.7, 0.8, null]);
  assert.deepEqual(result.frames.map((frame) => frame.deepfakeScore), [null, 0.2, null, 0.4]);
  assert.equal(result.operations, 5);
});

test('timeline ranges are chronological even when frame samples arrive out of timestamp order', () => {
  const result = buildSampledVideoDetectorResult(
    [{ timestampSeconds: 8 }, { timestampSeconds: 2 }, { timestampSeconds: 3 }],
    [
      { status: 'completed', aiGeneratedScore: 0.9 },
      { status: 'completed', aiGeneratedScore: 0.8 },
      { status: 'completed', aiGeneratedScore: 0.7 },
    ],
  );
  assert.deepEqual(result.frames.map((frame) => frame.frameIndex), [0, 1, 2]);
  assert.equal(result.reviewRanges[0].startSeconds, 2);
  assert.equal(result.reviewRanges[0].endSeconds, 3);
  assert.equal(result.reviewRanges[0].frameCount, 2);
  assert.equal(result.reviewRanges[1].startSeconds, 8);
});
