export const MEDIA_BENCHMARK_CLASSES = Object.freeze(['ai_generated', 'deepfake', 'ai_edited', 'composited']);

function validateRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new TypeError('BENCHMARK_ROWS_REQUIRED');
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    const path = 'rows[' + index + ']';
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new TypeError(path + ': OBJECT_REQUIRED');
    if (typeof row.id !== 'string' || !/^[a-zA-Z0-9._:-]{1,80}$/.test(row.id)) throw new TypeError(path + ': INVALID_ID');
    if (seen.has(row.id)) throw new TypeError(path + ': DUPLICATE_ID');
    seen.add(row.id);
    if (!['train', 'validation', 'test'].includes(row.split)) throw new TypeError(path + ': INVALID_SPLIT');
    for (const key of MEDIA_BENCHMARK_CLASSES) {
      if (typeof row.expected?.[key] !== 'boolean') throw new TypeError(path + '.expected.' + key + ': BOOLEAN_REQUIRED');
      if (!(typeof row.predicted?.[key] === 'boolean' || row.predicted?.[key] === null)) throw new TypeError(path + '.predicted.' + key + ': BOOLEAN_OR_NULL_REQUIRED');
    }
  }
}

/**
 * Wilson score interval for a binomial proportion.
 * Returns null when the denominator is zero; no metric is fabricated.
 */
export function wilsonInterval95(successes, total) {
  if (!Number.isInteger(successes) || !Number.isInteger(total)
    || successes < 0 || total < 0 || successes > total) {
    throw new TypeError('BENCHMARK_INTERVAL_COUNTS_INVALID');
  }
  if (total === 0) return null;
  const z = 1.959963984540054;
  const zSquared = z * z;
  const proportion = successes / total;
  const denominator = 1 + zSquared / total;
  const center = (proportion + zSquared / (2 * total)) / denominator;
  const margin = (z * Math.sqrt((proportion * (1 - proportion) + zSquared / (4 * total)) / total)) / denominator;
  return {
    confidenceLevel: 0.95,
    lower: Math.max(0, center - margin),
    upper: Math.min(1, center + margin),
  };
}

/** Evaluates human-reviewed labels; null prediction means abstention, not a negative result. */
export function evaluateMediaBenchmark(rows, options = {}) {
  validateRows(rows);
  const split = options.split || 'test';
  if (!['all', 'train', 'validation', 'test'].includes(split)) throw new TypeError('BENCHMARK_SPLIT_INVALID');
  const selected = split === 'all' ? rows : rows.filter((row) => row.split === split);
  if (!selected.length) throw new TypeError('BENCHMARK_SPLIT_EMPTY');
  const classes = {};
  for (const key of MEDIA_BENCHMARK_CLASSES) {
    const stats = { tp: 0, fp: 0, tn: 0, fn: 0, abstained: 0 };
    for (const row of selected) {
      const expected = row.expected[key], predicted = row.predicted[key];
      if (predicted === null) { stats.abstained += 1; continue; }
      if (expected && predicted) stats.tp += 1;
      else if (!expected && predicted) stats.fp += 1;
      else if (expected && !predicted) stats.fn += 1;
      else stats.tn += 1;
    }
    const precision = stats.tp + stats.fp ? stats.tp / (stats.tp + stats.fp) : null;
    const recall = stats.tp + stats.fn ? stats.tp / (stats.tp + stats.fn) : null;
    const f1 = precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall) : precision === 0 && recall === 0 ? 0 : null;
    const negativeCount = stats.tn + stats.fp;
    const evaluated = stats.tp + stats.fp + stats.tn + stats.fn;
    const precisionDenominator = stats.tp + stats.fp;
    const recallDenominator = stats.tp + stats.fn;
    classes[key] = {
      ...stats, total: selected.length, evaluated,
      coverage: selected.length ? evaluated / selected.length : null,
      precision, recall, f1,
      falsePositiveRate: negativeCount ? stats.fp / negativeCount : null,
      precisionWilson95: wilsonInterval95(stats.tp, precisionDenominator),
      recallWilson95: wilsonInterval95(stats.tp, recallDenominator),
      falsePositiveRateWilson95: wilsonInterval95(stats.fp, negativeCount),
    };
  }
  return {
    schemaVersion: '1.0', split, sampleCount: selected.length, classes,
    note: 'Chỉ số phản ánh tập mẫu được gán nhãn; không đại diện cho mọi loại ảnh/video ngoài tập kiểm thử.',
  };
}
