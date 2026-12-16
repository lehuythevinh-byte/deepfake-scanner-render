import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFrameDescriptor, frameDescriptorDistance, selectDiverseFrames, computeSampleTimestamps } from '../src/utils/adaptiveVideoSamplingCore.mjs';

function solidPixels(width, height, value) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    data[offset] = value; data[offset + 1] = value; data[offset + 2] = value; data[offset + 3] = 255;
  }
  return data;
}
test('frame descriptors include normalized histogram and visual statistics', () => {
  const descriptor = computeFrameDescriptor(solidPixels(8, 8, 128), 8, 8);
  assert.equal(descriptor.histogram.length, 16);
  assert.equal(descriptor.histogram.reduce((sum, value) => sum + value, 0), 1);
  assert.ok(Math.abs(descriptor.meanLuma - 128 / 255) < 0.01);
  assert.equal(descriptor.luminanceStdDev, 0); assert.equal(descriptor.edgeEnergy, 0);
});
test('descriptor distance detects visibly different frames', () => {
  const dark = computeFrameDescriptor(solidPixels(8, 8, 20), 8, 8);
  const bright = computeFrameDescriptor(solidPixels(8, 8, 230), 8, 8);
  assert.ok(frameDescriptorDistance(dark, bright) > 0.5);
});
test('diversity selection removes near-duplicate frames and preserves time order', () => {
  const dark = computeFrameDescriptor(solidPixels(8, 8, 20), 8, 8);
  const nearlyDark = computeFrameDescriptor(solidPixels(8, 8, 21), 8, 8);
  const middle = computeFrameDescriptor(solidPixels(8, 8, 115), 8, 8);
  const bright = computeFrameDescriptor(solidPixels(8, 8, 235), 8, 8);
  const selected = selectDiverseFrames([
    { timestampSeconds: 0, descriptor: dark, id: 'first' },
    { timestampSeconds: 1, descriptor: nearlyDark, id: 'duplicate' },
    { timestampSeconds: 2, descriptor: middle, id: 'middle' },
    { timestampSeconds: 3, descriptor: bright, id: 'last' },
  ], { maxSamples: 3 });
  assert.deepEqual(selected.map((item) => item.id), ['first', 'middle', 'last']);
});
test('selection is bounded to six candidates and empty input is safe', () => {
  assert.deepEqual(selectDiverseFrames([]), []);
  const candidates = Array.from({ length: 18 }, (_, index) => ({
    timestampSeconds: index,
    descriptor: computeFrameDescriptor(solidPixels(4, 4, index * 14), 4, 4),
    id: index,
  }));
  assert.ok(selectDiverseFrames(candidates, { maxSamples: 6 }).length <= 6);
});
test('invalid pixel dimensions and undersized buffers are rejected', () => {
  assert.throws(() => computeFrameDescriptor(new Uint8Array(4), 0, 1), /valid dimensions/);
  assert.throws(() => computeFrameDescriptor(new Uint8Array(4), 2, 2), /smaller/);
});

test('video sample timestamps stay inside the decodable duration', () => {
  const timestamps = computeSampleTimestamps(12, 6);
  assert.equal(timestamps.length, 6);
  assert.equal(timestamps[0], 0);
  assert.ok(timestamps.at(-1) < 12);
  assert.ok(timestamps.every((value, index) => index === 0 || value > timestamps[index - 1]));
  const shortClip = computeSampleTimestamps(0.08, 2);
  assert.ok(shortClip.every((value) => value >= 0 && value < 0.08));
  assert.throws(() => computeSampleTimestamps(0, 2), /positive and finite/);
});
