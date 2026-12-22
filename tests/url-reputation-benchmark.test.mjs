import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBinaryMetrics } from '../server/services/urlReputationBenchmarkCore.mjs';

test('calculates confusion matrix and FP/FN rates from labeled URL observations', () => {
  const metrics = calculateBinaryMetrics([
    { expected: true, predicted: true },
    { expected: true, predicted: false },
    { expected: false, predicted: true },
    { expected: false, predicted: false },
    { expected: false, predicted: false },
  ]);
  assert.equal(metrics.evaluated, 5);
  assert.equal(metrics.truePositive, 1);
  assert.equal(metrics.falsePositive, 1);
  assert.equal(metrics.trueNegative, 2);
  assert.equal(metrics.falseNegative, 1);
  assert.equal(metrics.precision, 0.5);
  assert.equal(metrics.recall, 0.5);
  assert.equal(metrics.falsePositiveRate, 1 / 3);
  assert.equal(metrics.falseNegativeRate, 0.5);
  assert.equal(metrics.accuracy, 0.6);
});

test('returns null instead of misleading zero rates when a denominator is empty', () => {
  const metrics = calculateBinaryMetrics([{ expected: false, predicted: false }]);
  assert.equal(metrics.precision, null);
  assert.equal(metrics.recall, null);
  assert.equal(metrics.falsePositiveRate, 0);
  assert.equal(metrics.falseNegativeRate, null);
});

test('rejects malformed observations', () => {
  assert.throws(() => calculateBinaryMetrics([{ expected: 'malicious', predicted: false }]), /boolean/);
});
