import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMediaBenchmark, MEDIA_BENCHMARK_CLASSES, wilsonInterval95 } from '../server/services/mediaBenchmarkCore.mjs';
function row(id, expected = {}, predicted = {}, split = 'test') {
  return { id, split,
    expected: Object.fromEntries(MEDIA_BENCHMARK_CLASSES.map((key) => [key, expected[key] === undefined ? false : expected[key]])),
    predicted: Object.fromEntries(MEDIA_BENCHMARK_CLASSES.map((key) => [key, predicted[key] === undefined ? false : predicted[key]])) };
}

test('computes confusion matrix, precision, recall, F1 and false-positive rate', () => {
  const rows = [
    row('a', { ai_generated: true }, { ai_generated: true }),
    row('b', { ai_generated: true }, { ai_generated: false }),
    row('c', {}, { ai_generated: true }),
    row('d', {}, {}),
  ];
  const m = evaluateMediaBenchmark(rows).classes.ai_generated;
  assert.deepEqual([m.tp, m.fp, m.tn, m.fn], [1, 1, 1, 1]);
  assert.equal(m.precision, 0.5); assert.equal(m.recall, 0.5); assert.equal(m.f1, 0.5);
  assert.equal(m.falsePositiveRate, 0.5); assert.equal(m.coverage, 1);
});

test('counts abstentions separately and reports real coverage', () => {
  const rows = [row('a', { deepfake: true }, { deepfake: null }), row('b', {}, {})];
  const m = evaluateMediaBenchmark(rows).classes.deepfake;
  assert.equal(m.abstained, 1); assert.equal(m.evaluated, 1); assert.equal(m.coverage, 0.5);
  assert.equal(m.recall, null);
});

test('filters train/test split and rejects duplicate IDs or incomplete labels', () => {
  const rows = [row('train-1', { ai_generated: true }, { ai_generated: true }, 'train'), row('test-1')];
  assert.equal(evaluateMediaBenchmark(rows, { split: 'test' }).sampleCount, 1);
  assert.throws(() => evaluateMediaBenchmark([rows[0], rows[0]]), /DUPLICATE_ID/);
  const incomplete = structuredClone(rows[0]); delete incomplete.expected.ai_generated;
  assert.throws(() => evaluateMediaBenchmark([incomplete]), /BOOLEAN_REQUIRED/);
});

test('returns null rather than fabricated metrics when a denominator is empty', () => {
  const m = evaluateMediaBenchmark([row('negative')]).classes.composited;
  assert.equal(m.precision, null); assert.equal(m.recall, null); assert.equal(m.falsePositiveRate, 0); assert.equal(m.f1, null);
});


test('computes 95% Wilson confidence intervals for precision, recall and false-positive rate', () => {
  const rows = [
    row('a', { ai_generated: true }, { ai_generated: true }),
    row('b', { ai_generated: true }, { ai_generated: false }),
    row('c', {}, { ai_generated: true }),
    row('d', {}, {}),
  ];
  const m = evaluateMediaBenchmark(rows).classes.ai_generated;
  for (const key of ['precisionWilson95', 'recallWilson95', 'falsePositiveRateWilson95']) {
    assert.equal(m[key].confidenceLevel, 0.95);
    assert.ok(m[key].lower < 0.5);
    assert.ok(m[key].upper > 0.5);
    assert.ok(m[key].lower >= 0 && m[key].upper <= 1);
  }
});

test('Wilson interval is stable for balanced 50/100 proportions and absent for empty denominators', () => {
  const interval = wilsonInterval95(50, 100);
  assert.ok(Math.abs(interval.lower - 0.4038) < 0.001);
  assert.ok(Math.abs(interval.upper - 0.5962) < 0.001);
  assert.equal(wilsonInterval95(0, 0), null);
  assert.throws(() => wilsonInterval95(2, 1), /COUNTS_INVALID/);
});
