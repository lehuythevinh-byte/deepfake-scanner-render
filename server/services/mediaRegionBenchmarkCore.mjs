export const REGION_BENCHMARK_TYPES = Object.freeze([
  'face', 'object', 'text', 'background', 'edit_boundary', 'document_area', 'other',
]);

const finite = (value) => typeof value === 'number' && Number.isFinite(value);
function validateBox(box, path) {
  if (!box || typeof box !== 'object' || Array.isArray(box)) throw new TypeError(path + ': OBJECT_REQUIRED');
  if (!REGION_BENCHMARK_TYPES.includes(box.regionType)) throw new TypeError(path + '.regionType: INVALID_REGION_TYPE');
  for (const key of ['x', 'y', 'width', 'height']) {
    if (!finite(box[key]) || box[key] < 0 || box[key] > 1000) throw new TypeError(path + '.' + key + ': INVALID_COORDINATE');
  }
  if (box.width <= 0 || box.height <= 0 || box.x + box.width > 1000.001 || box.y + box.height > 1000.001) {
    throw new TypeError(path + ': INVALID_BOUNDS');
  }
}
function validateSamples(samples) {
  if (!Array.isArray(samples) || samples.length === 0) throw new TypeError('BENCHMARK_SAMPLES_REQUIRED');
  const ids = new Set();
  for (const [index, sample] of samples.entries()) {
    const path = 'samples[' + index + ']';
    if (!sample || typeof sample !== 'object' || Array.isArray(sample)) throw new TypeError(path + ': OBJECT_REQUIRED');
    if (typeof sample.id !== 'string' || !/^[a-zA-Z0-9._:-]{1,80}$/.test(sample.id)) throw new TypeError(path + ': INVALID_ID');
    if (ids.has(sample.id)) throw new TypeError(path + ': DUPLICATE_ID');
    ids.add(sample.id);
    if (!['train', 'validation', 'test'].includes(sample.split)) throw new TypeError(path + ': INVALID_SPLIT');
    if (!Array.isArray(sample.expectedRegions)) throw new TypeError(path + '.expectedRegions: ARRAY_REQUIRED');
    if (!(sample.predictedRegions === null || Array.isArray(sample.predictedRegions))) throw new TypeError(path + '.predictedRegions: ARRAY_OR_NULL_REQUIRED');
    if (sample.expectedRegions.length > 200 || (Array.isArray(sample.predictedRegions) && sample.predictedRegions.length > 200)) {
      throw new TypeError(path + ': TOO_MANY_REGIONS');
    }
    sample.expectedRegions.forEach((box, i) => validateBox(box, path + '.expectedRegions[' + i + ']'));
    if (sample.predictedRegions) sample.predictedRegions.forEach((box, i) => validateBox(box, path + '.predictedRegions[' + i + ']'));
  }
}
export function intersectionOverUnion(a, b) {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  const intersection = Math.max(0, right - left) * Math.max(0, bottom - top);
  const union = a.width * a.height + b.width * b.height - intersection;
  return union > 0 ? intersection / union : 0;
}

/** Greedy one-to-one IoU matching, restricted to the same human-labelled region class. */
export function evaluateMediaRegionBenchmark(samples, options = {}) {
  validateSamples(samples);
  const split = options.split || 'test';
  if (!['all', 'train', 'validation', 'test'].includes(split)) throw new TypeError('BENCHMARK_SPLIT_INVALID');
  const threshold = Number(options.iouThreshold ?? 0.5);
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) throw new TypeError('IOU_THRESHOLD_INVALID');
  const selected = split === 'all' ? samples : samples.filter((sample) => sample.split === split);
  if (!selected.length) throw new TypeError('BENCHMARK_SPLIT_EMPTY');
  const stats = Object.fromEntries(REGION_BENCHMARK_TYPES.map((type) => [type, { tp: 0, fp: 0, fn: 0, matchedIoU: [], expected: 0, predicted: 0 }]));
  let abstainedSamples = 0;
  let evaluatedSamples = 0;
  for (const sample of selected) {
    if (sample.predictedRegions === null) abstainedSamples += 1;
    else evaluatedSamples += 1;
    const predictions = sample.predictedRegions || [];
    for (const type of REGION_BENCHMARK_TYPES) {
      const expected = sample.expectedRegions.filter((box) => box.regionType === type);
      const predicted = predictions.filter((box) => box.regionType === type);
      const candidates = [];
      for (let i = 0; i < expected.length; i += 1) {
        for (let j = 0; j < predicted.length; j += 1) {
          const iou = intersectionOverUnion(expected[i], predicted[j]);
          if (iou >= threshold) candidates.push({ i, j, iou });
        }
      }
      candidates.sort((a, b) => b.iou - a.iou);
      const usedExpected = new Set(), usedPredicted = new Set();
      let matchedCount = 0;
      for (const candidate of candidates) {
        if (usedExpected.has(candidate.i) || usedPredicted.has(candidate.j)) continue;
        usedExpected.add(candidate.i);
        usedPredicted.add(candidate.j);
        matchedCount += 1;
        stats[type].matchedIoU.push(candidate.iou);
      }
      stats[type].expected += expected.length;
      stats[type].predicted += predicted.length;
      stats[type].tp += matchedCount;
      stats[type].fn += expected.length - matchedCount;
      stats[type].fp += predicted.length - matchedCount;
    }
  }
  const classes = {};
  for (const [type, value] of Object.entries(stats)) {
    const precision = value.tp + value.fp ? value.tp / (value.tp + value.fp) : null;
    const recall = value.tp + value.fn ? value.tp / (value.tp + value.fn) : null;
    const f1 = precision !== null && recall !== null && precision + recall > 0
      ? 2 * precision * recall / (precision + recall) : null;
    classes[type] = {
      ...value,
      meanMatchedIoU: value.matchedIoU.length ? value.matchedIoU.reduce((sum, score) => sum + score, 0) / value.matchedIoU.length : null,
      matchedIoU: undefined,
      precision, recall, f1,
    };
    delete classes[type].matchedIoU;
  }
  const total = Object.values(stats).reduce((sum, value) => ({
    tp: sum.tp + value.tp, fp: sum.fp + value.fp, fn: sum.fn + value.fn,
    matched: sum.matched + value.matchedIoU.length,
  }), { tp: 0, fp: 0, fn: 0, matched: 0 });
  const precision = total.tp + total.fp ? total.tp / (total.tp + total.fp) : null;
  const recall = total.tp + total.fn ? total.tp / (total.tp + total.fn) : null;
  return {
    schemaVersion: '1.0', split, sampleCount: selected.length, evaluatedSamples, abstainedSamples,
    iouThreshold: threshold, totals: total, precision, recall,
    f1: precision !== null && recall !== null && precision + recall > 0 ? 2 * precision * recall / (precision + recall) : null,
    sampleCoverage: evaluatedSamples / selected.length, classes,
    note: 'Chỉ số được tính trên dữ liệu có nhãn chuẩn do con người kiểm duyệt. Không thể suy ra độ chính xác thực tế nếu chưa có bộ dữ liệu đại diện.',
  };
}
