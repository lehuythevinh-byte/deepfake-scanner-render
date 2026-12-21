import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVideoEvidencePresentation } from '../src/utils/videoEvidencePresentation.mjs';

test('aligns each Claude narrative and detector frame only to a nearby sampled timestamp', () => {
  const result = buildVideoEvidencePresentation({
    durationSeconds: 12,
    sampledFrames: [
      { timestampSeconds: 4, previewUrl: 'blob:frame-4' },
      { timestampSeconds: 1, previewUrl: 'blob:frame-1' },
    ],
    claudeAnalyses: [
      { timestampSeconds: 1.05, summary: 'Opening scene', visualChanges: [] },
      { timestampSeconds: 7, summary: 'A later scene', visualChanges: [] },
    ],
    detectorFrames: [
      { frameIndex: 2, timestampSeconds: 4.2, aiGeneratedScore: 0.92, deepfakeScore: 0.81 },
      { frameIndex: 0, timestampSeconds: 1, aiGeneratedScore: 0.12, deepfakeScore: 0.08 },
    ],
  });
  assert.equal(result.samples[0].claudeAnalysis, null);
  assert.equal(result.samples[0].nearestDetectorFrame.frameIndex, 2);
  assert.equal(result.samples[1].claudeAnalysis.summary, 'Opening scene');
  assert.equal(result.samples[1].nearestDetectorFrame.frameIndex, 0);
  assert.deepEqual(result.timelineFrames.map((frame) => frame.timestampSeconds), [1, 4.2]);
  assert.equal(result.metrics.claudeNarrativeCount, 1);
  assert.equal(result.metrics.reviewFrameCount, 1);
  assert.equal(result.metrics.strongFrameCount, 1);
});

test('does not invent associations when timestamps are absent, invalid or outside tolerance', () => {
  const result = buildVideoEvidencePresentation({
    durationSeconds: null,
    sampledFrames: [{ timestampSeconds: 8, previewUrl: 'blob:frame' }],
    claudeAnalyses: [{ timestampSeconds: null, summary: 'No timestamp' }],
    detectorFrames: [
      { frameIndex: 1, timestampSeconds: null, aiGeneratedScore: 0.9, deepfakeScore: null },
      { frameIndex: 2, timestampSeconds: 15, aiGeneratedScore: 0.2, deepfakeScore: 0.1 },
    ],
  });
  assert.equal(result.durationSeconds, null);
  assert.equal(result.samples[0].claudeAnalysis, null);
  assert.equal(result.samples[0].nearestDetectorFrame, null);
  assert.equal(result.timelineFrames.length, 1);
  assert.equal(result.metrics.detectorFrameCount, 2);
  assert.equal(result.metrics.timestampedDetectorFrameCount, 1);
  assert.equal(result.metrics.fullyScoredFrameCount, 1);
});

test('rejects detector scores outside the valid 0..1 interval and sorts frames chronologically', () => {
  const result = buildVideoEvidencePresentation({
    detectorFrames: [
      { frameIndex: 3, timestampSeconds: 3, aiGeneratedScore: 1.5, deepfakeScore: -0.1 },
      { frameIndex: 1, timestampSeconds: 1, aiGeneratedScore: 0.5, deepfakeScore: null },
      { frameIndex: 2, timestampSeconds: 2, aiGeneratedScore: 0.8, deepfakeScore: 0.7 },
    ],
  });
  assert.deepEqual(result.timelineFrames.map((frame) => frame.timestampSeconds), [1, 2, 3]);
  assert.equal(result.timelineFrames[2].aiGeneratedScore, null);
  assert.equal(result.timelineFrames[2].deepfakeScore, null);
  assert.equal(result.metrics.aiScoredFrameCount, 2);
  assert.equal(result.metrics.deepfakeScoredFrameCount, 1);
});

test('caps untrusted provider arrays and clamps association tolerance', () => {
  const frames = Array.from({ length: 700 }, (_, i) => ({
    frameIndex: i, timestampSeconds: i, aiGeneratedScore: 0.1, deepfakeScore: 0.1,
  }));
  const samples = Array.from({ length: 20 }, (_, i) => ({ timestampSeconds: i }));
  const result = buildVideoEvidencePresentation({
    sampledFrames: samples,
    detectorFrames: frames,
    matchToleranceSeconds: 20,
  });
  assert.equal(result.detectorFrames.length, 600);
  assert.equal(result.samples.length, 12);
  assert.ok(result.samples[0].nearestDetectorFrame);
});


test('does not place or match detector timestamps beyond the declared clip duration',()=>{
 const result = buildVideoEvidencePresentation({
  durationSeconds: 10,
  sampledFrames: [{timestampSeconds: 9.8}],
  detectorFrames: [
   {frameIndex: 8,timestampSeconds: 10.1,aiGeneratedScore:0.9,deepfakeScore:0.9},
   {frameIndex: 9,timestampSeconds: 10.8,aiGeneratedScore:0.95,deepfakeScore:0.95},
  ],
 });
 assert.equal(result.timelineFrames.length,1);
 assert.equal(result.metrics.outOfRangeTimestampFrameCount,1);
 assert.equal(result.samples[0].nearestDetectorFrame.frameIndex,8);
});
