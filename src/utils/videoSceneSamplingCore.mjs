function safeDuration(value) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration > 0 && duration <= 600 ? duration : null;
}
export function calculateFrameDifference(previous, current) {
  if (!(previous instanceof Uint8Array) || !(current instanceof Uint8Array) || previous.length === 0 || previous.length !== current.length) return 0;
  let total = 0;
  for (let index = 0; index < previous.length; index += 1) total += Math.abs(previous[index] - current[index]);
  return total / (previous.length * 255);
}

/** Selects coverage anchors plus high-change candidates; this is not an authenticity classifier. */
export function selectAdaptiveVideoTimestamps(candidates, durationSeconds, overrides = {}) {
  const duration = safeDuration(durationSeconds);
  if (!duration) throw new RangeError('VIDEO_DURATION_UNSUPPORTED');
  const maxSamples = Math.max(3, Math.min(12, Number.isInteger(overrides.maxSamples) ? overrides.maxSamples : 5));
  const minDistance = Math.max(0.15, Math.min(Number.isFinite(overrides.minDistanceSeconds) ? overrides.minDistanceSeconds : 1.1, duration / 4));
  const changeThreshold = Number.isFinite(overrides.changeThreshold) ? overrides.changeThreshold : 0.08;
  const upperBound = Math.max(0, duration - Math.min(0.03, duration * 0.01));
  const selected = [];
  const add = (value, force = false) => {
    const time = Math.max(0, Math.min(upperBound, Number(value)));
    if (!Number.isFinite(time) || selected.some((existing) => Math.abs(existing - time) < 0.001)) return false;
    if (!force && selected.some((existing) => Math.abs(existing - time) < minDistance)) return false;
    selected.push(time);
    return true;
  };
  for (const ratio of [0.05, 0.5, 0.95]) add(duration * ratio, true);
  const ranked = (Array.isArray(candidates) ? candidates : [])
    .map((candidate) => ({ timestampSeconds: Number(candidate?.timestampSeconds), changeScore: Number(candidate?.changeScore) }))
    .filter((candidate) => Number.isFinite(candidate.timestampSeconds) && Number.isFinite(candidate.changeScore)
      && candidate.timestampSeconds >= 0 && candidate.timestampSeconds <= duration && candidate.changeScore >= changeThreshold)
    .sort((a, b) => b.changeScore - a.changeScore);
  for (const candidate of ranked) { if (selected.length >= maxSamples) break; add(candidate.timestampSeconds); }
  for (const ratio of [0.25, 0.75, 0.35, 0.65, 0.15, 0.85, 0.4, 0.6]) {
    if (selected.length >= maxSamples) break;
    add(duration * ratio);
  }
  return selected.sort((a, b) => a - b).slice(0, maxSamples).map((value) => Number(value.toFixed(3)));
}
