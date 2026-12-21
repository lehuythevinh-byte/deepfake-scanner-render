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
