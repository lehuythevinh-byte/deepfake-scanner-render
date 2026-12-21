import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMediaRegionBenchmark, intersectionOverUnion } from '../server/services/mediaRegionBenchmarkCore.mjs';

const box = (x, y, width, height, regionType = 'face') => ({ x, y, width, height, regionType });
const sample = (id, expectedRegions, predictedRegions) => ({ id, split: 'test', expectedRegions, predictedRegions });

test('IoU and one-to-one matching reward accurate region localization', () => {
  assert.equal(intersectionOverUnion(box(0,0,100,100), box(0,0,100,100)), 1);
  const result = evaluateMediaRegionBenchmark([
    sample('exact', [box(100,100,200,200)], [box(100,100,200,200)]),
    sample('overlap', [box(0,0,100,100)], [box(25,0,100,100)]),
  ], { iouThreshold: 0.7 });
  assert.equal(result.totals.tp, 1);
  assert.equal(result.totals.fp, 1);
  assert.equal(result.totals.fn, 1);
  assert.ok(result.classes.face.meanMatchedIoU >= 0.5);
});

test('matching cannot reuse one prediction for multiple annotated regions', () => {
  const result = evaluateMediaRegionBenchmark([
    sample('one-prediction', [box(100,100,100,100), box(120,100,100,100)], [box(100,100,100,100)]),
  ]);
  assert.equal(result.totals.tp, 1);
  assert.equal(result.totals.fn, 1);
});

test('class mismatch is not counted as a spatial true positive and abstention is visible', () => {
  const result = evaluateMediaRegionBenchmark([
    sample('wrong-class', [box(10,10,100,100,'face')], [box(10,10,100,100,'object')]),
    sample('abstain', [box(10,10,100,100,'face')], null),
  ]);
  assert.equal(result.totals.tp, 0);
  assert.equal(result.totals.fp, 1);
  assert.equal(result.totals.fn, 2);
  assert.equal(result.abstainedSamples, 1);
  assert.equal(result.sampleCoverage, 0.5);
});

test('rejects duplicate ids and invalid bounding boxes', () => {
  assert.throws(() => evaluateMediaRegionBenchmark([sample('x', [], []), sample('x', [], [])]), /DUPLICATE_ID/);
  assert.throws(() => evaluateMediaRegionBenchmark([sample('y', [], [box(980, 0, 40, 20)])]), /INVALID_BOUNDS/);
});
