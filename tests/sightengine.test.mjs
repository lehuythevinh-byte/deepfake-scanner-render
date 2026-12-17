import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSightengineImageResponse,
  normalizeSightengineVideoResponse,
  buildSightengineAuthenticity,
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

test('Sightengine alone determines image AI/deepfake status from its scores', () => {
  const detector = { status: 'completed', aiGeneratedScore: 0.82, deepfakeScore: 0.17 };
  const result = buildSightengineAuthenticity(detector);
  assert.equal(result.status, 'suspicious');
  assert.equal(result.aiGeneratedScore, 0.82);
  assert.equal(result.deepfakeScore, 0.17);
  assert.match(result.technicalNote, /không chứng minh nội dung là thật/);
});

test('low Sightengine scores are described as no signal above review threshold, not proof of authenticity', () => {
  const result = buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.12, deepfakeScore: 0.08 });
  assert.equal(result.status, 'no_obvious_anomalies');
  assert.match(result.statusLabel, /chưa phát hiện tín hiệu/);
});

test('missing or failed Sightengine scores remain inconclusive', () => {
  assert.equal(buildSightengineAuthenticity({ status: 'failed' }).status, 'inconclusive');
  assert.equal(buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.1, deepfakeScore: null }).status, 'inconclusive');
});

test('video uses maximum frame scores', () => {
  const video = normalizeSightengineVideoResponse({
    status: 'success',
    request: { id: 'video_2' },
    data: { frames: [
      { info: { position: 0 }, type: { ai_generated: 0.1, deepfake: 0.1 } },
      { info: { position: 4 }, type: { ai_generated: 0.7, deepfake: 0.2 } },
    ] },
  });
  const result = buildSightengineAuthenticity(video);
  assert.equal(result.status, 'suspicious');
  assert.equal(result.aiGeneratedScore, 0.7);
});

test('Claude content analysis never votes on Sightengine authenticity', () => {
  const detector = { status: 'completed', aiGeneratedScore: 0.8, deepfakeScore: 0.1 };
  const result = buildForensicComparison(detector, {
    status: 'completed',
    assessment: 'no_obvious_anomalies',
    summary: 'Ảnh chân dung một người trước nền tối.',
  });
  assert.equal(result.status, 'role_separated');
  assert.equal(result.claude.assessment, 'content_analysis_only');
  assert.match(result.label, /Sightengine phát hiện AI\/Deepfake/);
  assert.match(result.note, /không bỏ phiếu/);
});

test('detector failures are not replaced by Claude content descriptions', () => {
  const result = buildForensicComparison({ status: 'failed' }, {
    status: 'completed',
    summary: 'Ảnh chân dung.',
  });
  assert.equal(result.status, 'detector_unavailable');
});

test('rejects failed provider payloads instead of treating them as authentic media', () => {
  assert.throws(() => normalizeSightengineImageResponse({ status: 'failure' }), /SIGHTENGINE_REQUEST_FAILED/);
});
