const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export function computeFrameDescriptor(data, width, height) {
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new TypeError('A non-empty pixel buffer and valid dimensions are required.');
  if (data.length < width * height * 4) throw new RangeError('Pixel buffer is smaller than the requested dimensions.');
  const histogram = new Array(16).fill(0), luma = new Float32Array(width * height);
  let sum = 0, squaredSum = 0;
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * 4, alpha = data[offset + 3] / 255;
    const value = (0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2]) * alpha + 255 * (1 - alpha);
    luma[pixel] = value; histogram[Math.min(15, Math.floor(value / 16))] += 1; sum += value; squaredSum += value * value;
  }
  const count = width * height, mean = sum / count;
  const standardDeviation = Math.sqrt(Math.max(0, squaredSum / count - mean * mean));
  let edgeTotal = 0, edgeCount = 0;
  for (let y = 0; y < height - 1; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const index = y * width + x;
      edgeTotal += Math.hypot(Math.abs(luma[index + 1] - luma[index]), Math.abs(luma[index + width] - luma[index]));
      edgeCount += 1;
    }
  }
  return {
    histogram: histogram.map((value) => value / count),
    meanLuma: mean / 255,
    luminanceStdDev: standardDeviation / 255,
    edgeEnergy: edgeCount ? edgeTotal / edgeCount / 360.624 : 0,
  };
}
export function frameDescriptorDistance(left, right) {
  if (!left || !right || !Array.isArray(left.histogram) || !Array.isArray(right.histogram) || left.histogram.length !== 16 || right.histogram.length !== 16) {
    throw new TypeError('Frame descriptors must contain 16-bin luminance histograms.');
  }
  let chiSquare = 0;
  for (let index = 0; index < 16; index += 1) {
    const a = clamp(Number(left.histogram[index]) || 0, 0, 1), b = clamp(Number(right.histogram[index]) || 0, 0, 1);
    if (a + b > 0) chiSquare += ((a - b) ** 2) / (a + b);
  }
  return clamp(chiSquare / 2, 0, 1) * 0.55
    + clamp(Math.abs(left.meanLuma - right.meanLuma), 0, 1) * 0.15
    + clamp(Math.abs(left.luminanceStdDev - right.luminanceStdDev), 0, 1) * 0.15
    + clamp(Math.abs(left.edgeEnergy - right.edgeEnergy), 0, 1) * 0.15;
}
export function selectDiverseFrames(candidates, options = {}) {
  const maxSamples = clamp(Math.floor(options.maxSamples ?? 6), 1, 6);
  const minDistance = clamp(Number(options.minDiversityDistance ?? 0.035), 0, 1);
  const ordered = (Array.isArray(candidates) ? candidates : [])
    .filter((candidate) => candidate && candidate.descriptor && Number.isFinite(candidate.timestampSeconds))
    .slice(0, 18).sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  if (ordered.length <= 1) return ordered.slice(0, maxSamples);
  const selected = [ordered[0]], remaining = ordered.slice(1);
  while (selected.length < maxSamples && remaining.length) {
    let bestIndex = -1, bestDistance = -1;
    for (let index = 0; index < remaining.length; index += 1) {
      const nearest = Math.min(...selected.map((chosen) => frameDescriptorDistance(remaining[index].descriptor, chosen.descriptor)));
      if (nearest > bestDistance) { bestDistance = nearest; bestIndex = index; }
    }
    if (bestIndex < 0 || bestDistance < minDistance) break;
    selected.push(remaining.splice(bestIndex, 1)[0]);
  }
  return selected.sort((a, b) => a.timestampSeconds - b.timestampSeconds);
}


/** Evenly spaced seek positions, never seeking exactly to duration where many decoders cannot produce a frame. */
export function computeSampleTimestamps(durationSeconds, candidateCount) {
  const duration = Number(durationSeconds);
  const count = Math.max(1, Math.min(18, Math.floor(candidateCount)));
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Video duration must be positive and finite.');
  const lastSafeTimestamp = Math.max(0, duration - Math.min(0.05, duration * 0.05));
  if (count === 1) return [lastSafeTimestamp / 2];
  return Array.from({ length: count }, (_, index) => Number((lastSafeTimestamp * index / (count - 1)).toFixed(3)));
}
