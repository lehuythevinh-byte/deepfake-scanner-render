import test from 'node:test';
import assert from 'node:assert/strict';
import { visualRegionPercentBox, visualRegionDisplayRect } from '../src/utils/visualRegionGeometry.mjs';

const region = { x: 120, y: 220, width: 360, height: 410 };

test('normalized overlay coordinates remain invariant across landscape, portrait and square displays', () => {
  const expected = { left: 12, top: 22, width: 36, height: 41 };
  for (const size of [[1600, 900], [900, 1600], [1000, 1000], [320, 568], [568, 320], [2560, 1440]]) {
    assert.deepEqual(visualRegionPercentBox(region), expected);
    const rect = visualRegionDisplayRect(region, size[0], size[1]);
    assert.ok(Math.abs(rect.left / size[0] * 100 - expected.left) < 1e-9);
    assert.ok(Math.abs(rect.top / size[1] * 100 - expected.top) < 1e-9);
    assert.ok(Math.abs(rect.width / size[0] * 100 - expected.width) < 1e-9);
    assert.ok(Math.abs(rect.height / size[1] * 100 - expected.height) < 1e-9);
  }
});

test('clips partially out-of-bounds regions without generating invalid CSS geometry', () => {
  assert.deepEqual(visualRegionPercentBox({ x: 940, y: 880, width: 120, height: 200 }), {
    left: 94, top: 88, width: 6, height: 12,
  });
  assert.equal(visualRegionPercentBox({ x: 200, y: 200, width: 0, height: 30 }), null);
  assert.equal(visualRegionDisplayRect(region, 0, 400), null);
});
