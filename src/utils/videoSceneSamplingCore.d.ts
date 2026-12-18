export function calculateFrameDifference(previous: Uint8Array, current: Uint8Array): number;
export function selectAdaptiveVideoTimestamps(
  candidates: Array<{ timestampSeconds: number; changeScore: number }>,
  durationSeconds: number,
  overrides?: { maxSamples?: number; minDistanceSeconds?: number; changeThreshold?: number }
): number[];
