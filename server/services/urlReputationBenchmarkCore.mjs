function ratio(numerator, denominator) {
  return denominator > 0 ? numerator / denominator : null;
}

/**
 * Calculates binary risk-detection metrics.
 * expected and predicted are booleans: true means malicious/risky.
 */
export function calculateBinaryMetrics(observations = []) {
  let truePositive = 0;
  let falsePositive = 0;
  let trueNegative = 0;
  let falseNegative = 0;

  for (const item of observations) {
    if (typeof item?.expected !== 'boolean' || typeof item?.predicted !== 'boolean') {
      throw new TypeError('Each benchmark observation must contain boolean expected and predicted values.');
    }
    if (item.expected && item.predicted) truePositive += 1;
    else if (!item.expected && item.predicted) falsePositive += 1;
    else if (!item.expected && !item.predicted) trueNegative += 1;
    else falseNegative += 1;
  }

  const evaluated = observations.length;
  return {
    evaluated,
    truePositive,
    falsePositive,
    trueNegative,
    falseNegative,
    precision: ratio(truePositive, truePositive + falsePositive),
    recall: ratio(truePositive, truePositive + falseNegative),
    falsePositiveRate: ratio(falsePositive, falsePositive + trueNegative),
    falseNegativeRate: ratio(falseNegative, falseNegative + truePositive),
    accuracy: ratio(truePositive + trueNegative, evaluated),
  };
}
