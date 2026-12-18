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

test('normalizes video samples, coverage counters and review time ranges', () => {
  const result = normalizeSightengineVideoResponse({
    status: 'success',
    request: { id: 'video_1', operations: 20 },
    data: { frames: [
      { info: { position: 0 }, type: { ai_generated: 0.1, deepfake: 0.2 } },
      { info: { position: 1 }, type: { ai_generated: 0.82, deepfake: 0.7 } },
      { info: { position: 2 }, type: { ai_generated: 0.83, deepfake: 0.1 } },
      { info: { position: 4 }, type: { ai_generated: 0.3, deepfake: 0.1 } },
    ] },
  });
  assert.equal(result.frames[1].timestampSeconds, 1);
  assert.equal(result.summary.aiGenerated.max, 0.83);
  assert.equal(result.summary.deepfake.max, 0.7);
  assert.equal(result.summary.sampledFrames, 4);
  assert.equal(result.summary.reviewFramesCount, 2);
  assert.equal(result.summary.highSignalFramesCount, 2);
  assert.equal(result.reviewRanges.length, 1);
  assert.equal(result.reviewRanges[0].startSeconds, 1);
  assert.equal(result.reviewRanges[0].endSeconds, 2);
});

test('image strong signal is classified as suspicious while scores stay separate', () => {
  const result = buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.82, deepfakeScore: 0.17 });
  assert.equal(result.status, 'suspicious');
  assert.equal(result.aiGeneratedScore, 0.82);
  assert.equal(result.deepfakeScore, 0.17);
  assert.equal(result.aiGeneratedBand.key, 'strong');
  assert.equal(result.deepfakeBand.key, 'low');
  assert.match(result.technicalNote, /không chứng minh ảnh\/video là thật/);
});

test('medium score asks for verification rather than claiming a confirmed deepfake', () => {
  const result = buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.68, deepfakeScore: 0.12 });
  assert.equal(result.status, 'inconclusive');
  assert.match(result.statusLabel, /cần kiểm chứng/);
});

test('low scores mean no signal above screening threshold, not proof of authenticity', () => {
  const result = buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.12, deepfakeScore: 0.08 });
  assert.equal(result.status, 'no_obvious_anomalies');
  assert.match(result.statusLabel, /chưa thấy tín hiệu/i);
});

test('one missing detector score does not erase the available independent score', () => {
  const result = buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: 0.91, deepfakeScore: null });
  assert.equal(result.status, 'suspicious');
  assert.equal(result.partialScores, true);
  assert.equal(result.aiGeneratedScore, 0.91);
  assert.equal(result.deepfakeScore, null);
});

test('video with one moderate frame remains review-needed; repeated strong frames raise a signal', () => {
  const oneFrame = normalizeSightengineVideoResponse({
    status: 'success',
    data: { frames: [{ info: { position: 2 }, type: { ai_generated: 0.72, deepfake: 0.1 } }] },
  });
  assert.equal(buildSightengineAuthenticity(oneFrame).status, 'inconclusive');

  const repeated = normalizeSightengineVideoResponse({
    status: 'success',
    data: { frames: [
      { info: { position: 2 }, type: { ai_generated: 0.88, deepfake: 0.1 } },
      { info: { position: 3 }, type: { ai_generated: 0.84, deepfake: 0.1 } },
      { info: { position: 4 }, type: { ai_generated: 0.3, deepfake: 0.1 } },
    ] },
  });
  assert.equal(buildSightengineAuthenticity(repeated).status, 'suspicious');
});

test('one isolated extreme video frame is not used to label the entire clip suspicious', () => {
  const video = normalizeSightengineVideoResponse({ status: 'success', data: { frames: [
    { info: { position: 0 }, type: { ai_generated: 0.1, deepfake: 0.1 } },
    { info: { position: 8 }, type: { ai_generated: 0.98, deepfake: 0.91 } },
    { info: { position: 18 }, type: { ai_generated: 0.1, deepfake: 0.1 } },
  ] } });
  const result = buildSightengineAuthenticity(video);
  assert.equal(result.status, 'inconclusive');
  assert.match(result.statusLabel, /đơn lẻ/i);
  assert.equal(result.strongRanges.length, 1);
  assert.equal(result.strongRanges[0].frameCount, 1);
});

test('strong video signals separated in time do not count as a persistent sequence', () => {
  const video = normalizeSightengineVideoResponse({ status: 'success', data: { frames: [
    { info: { position: 1 }, type: { ai_generated: 0.88, deepfake: 0.12 } },
    { info: { position: 9 }, type: { ai_generated: 0.1, deepfake: 0.89 } },
  ] } });
  const result = buildSightengineAuthenticity(video);
  assert.equal(result.status, 'inconclusive');
  assert.equal(result.strongRanges.length, 2);
  assert.ok(result.strongRanges.every((range) => range.frameCount === 1));
});

test('video with no frame above review threshold is not declared authentic', () => {
  const video = normalizeSightengineVideoResponse({
    status: 'success',
    data: { frames: [
      { info: { position: 0 }, type: { ai_generated: 0.12, deepfake: 0.1 } },
      { info: { position: 1 }, type: { ai_generated: 0.22, deepfake: 0.1 } },
    ] },
  });
  const result = buildSightengineAuthenticity(video);
  assert.equal(result.status, 'no_obvious_anomalies');
  assert.match(result.statusLabel, /khung hình đã lấy mẫu/);
});

test('Claude content analysis is complementary and never votes on detector scores', () => {
  const detector = { status: 'completed', aiGeneratedScore: 0.8, deepfakeScore: 0.1 };
  const result = buildForensicComparison(detector, {
    status: 'completed',
    summary: 'Ảnh chân dung một người trước nền tối.',
  });
  assert.equal(result.status, 'role_separated');
  assert.equal(result.claude.assessment, 'content_analysis_only');
  assert.match(result.label, /Sightengine kiểm tra tín hiệu AI\/Deepfake/);
  assert.match(result.note, /không thay thế detector/);
});

test('Claude-unavailable and detector-unavailable states are explicit', () => {
  const detectorOnly = buildForensicComparison({ status: 'completed', aiGeneratedScore: 0.7, deepfakeScore: 0.1 }, { status: 'unavailable' });
  assert.equal(detectorOnly.status, 'detector_only');
  const contentOnly = buildForensicComparison({ status: 'failed' }, { status: 'completed', summary: 'Chân dung.' });
  assert.equal(contentOnly.status, 'content_only');
});

test('failed or incomplete detector response never becomes a negative result', () => {
  assert.equal(buildSightengineAuthenticity({ status: 'failed' }).status, 'inconclusive');
  assert.equal(buildSightengineAuthenticity({ status: 'completed', aiGeneratedScore: null, deepfakeScore: null }).status, 'inconclusive');
  assert.throws(() => normalizeSightengineImageResponse({ status: 'failure' }), /SIGHTENGINE_REQUEST_FAILED/);
});

test('mixed video preserves timestamps and groups only adjacent suspicious frames',()=>{
 const result=normalizeSightengineVideoResponse({
  status:'success',
  request:{id:'mixed_video',operations:25},
  data:{frames:[
   {info:{position:0},type:{ai_generated:.08,deepfake:.06}},
   {info:{position:2},type:{ai_generated:.12,deepfake:.09}},
   {info:{position:4},type:{ai_generated:.87,deepfake:.82,ai_generators:{sora:.74}}},
   {info:{position:5},type:{ai_generated:.91,deepfake:.88,ai_generators:{sora:.8}}},
   {info:{position:9},type:{ai_generated:.1,deepfake:.07}}
  ]}
 });
 assert.deepEqual(result.frames.map(x=>x.timestampSeconds),[0,2,4,5,9]);
 assert.equal(result.reviewRanges.length,1);
 assert.equal(result.reviewRanges[0].startSeconds,4);
 assert.equal(result.reviewRanges[0].endSeconds,5);
 assert.equal(result.reviewRanges[0].frameCount,2);
 assert.equal(result.frames[2].generatorScores[0].generator,'sora');
});

test('one missing low detector dimension remains inconclusive, not a negative verdict',()=>{
 const result=buildSightengineAuthenticity({status:'completed',aiGeneratedScore:.12,deepfakeScore:null});
 assert.equal(result.status,'inconclusive');
 assert.equal(result.partialScores,true);
 assert.match(result.statusLabel,/một phần dữ liệu/i);
});

test('partial video frames cannot be used as a clean detector result',()=>{
 const video=normalizeSightengineVideoResponse({
  status:'success',
  data:{frames:[
   {info:{position:0},type:{ai_generated:.12,deepfake:.08}},
   {info:{position:1},type:{ai_generated:.14}}
  ]}
 });
 const result=buildSightengineAuthenticity(video);
 assert.equal(result.status,'inconclusive');
 assert.equal(result.partialScores,true);
});

test('comparison marks incomplete Sightengine output as partial review',()=>{
 const result=buildForensicComparison(
  {status:'completed',aiGeneratedScore:.12,deepfakeScore:null},
  {status:'completed',summary:'Ảnh chụp màn hình hội thoại.'}
 );
 assert.equal(result.status,'partial_review');
 assert.match(result.note,/thiếu một phần tín hiệu/i);
});
