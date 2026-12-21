import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFrameDifference, selectAdaptiveVideoTimestamps } from '../src/utils/videoSceneSamplingCore.mjs';

test('frame difference is normalized and detects an abrupt image change', () => {
  assert.equal(calculateFrameDifference(Uint8Array.from([0, 40]), Uint8Array.from([0, 40])), 0);
  assert.equal(calculateFrameDifference(Uint8Array.from([0, 0]), Uint8Array.from([255, 255])), 1);
});

test('adaptive selection preserves opening, middle and ending anchors, then adds scene candidates', () => {
  const times = selectAdaptiveVideoTimestamps([
    { timestampSeconds: 3, changeScore: 0.7 },
    { timestampSeconds: 6.5, changeScore: 0.45 },
    { timestampSeconds: 8, changeScore: 0.3 },
    { timestampSeconds: 4, changeScore: 0.02 },
  ], 10, { maxSamples: 5, minDistanceSeconds: 1.1 });
  for (const anchor of [0.5, 5, 9.5]) assert.ok(times.some((time) => Math.abs(time - anchor) < 0.01));
  assert.ok(times.includes(3)); assert.ok(times.length <= 5);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('fallback samples clip coverage when no scene change is strong enough', () => {
  const times = selectAdaptiveVideoTimestamps([], 20);
  assert.ok(times.length >= 5); assert.ok(times[0] < 2); assert.ok(times.at(-1) > 18);
});

test('obeys maximum sample limit and rejects invalid duration', () => {
  const candidates = Array.from({ length: 40 }, (_, index) => ({ timestampSeconds: index + 0.1, changeScore: 1 }));
  const times = selectAdaptiveVideoTimestamps(candidates, 50, { maxSamples: 5 });
  assert.ok(times.length <= 5); assert.equal(new Set(times).size, times.length);
  assert.throws(() => selectAdaptiveVideoTimestamps([], 601), /VIDEO_DURATION_UNSUPPORTED/);
});


test('supports 10-minute clips with up to 12 chronologically ordered, spread-out sample anchors', () => {
  const candidates = Array.from({ length: 60 }, (_, index) => ({
    timestampSeconds: index * 10 + 1, changeScore: 0.2 + (index % 5) / 10,
  }));
  const times = selectAdaptiveVideoTimestamps(candidates, 600, { maxSamples: 12, minDistanceSeconds: 20 });
  assert.ok(times.length <= 12);
  assert.ok(times[0] <= 30);
  assert.ok(times.at(-1) >= 570);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.throws(() => selectAdaptiveVideoTimestamps([], 601), /VIDEO_DURATION_UNSUPPORTED/);
});
