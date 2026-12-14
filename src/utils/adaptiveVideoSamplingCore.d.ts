export interface FrameDescriptor {
  histogram: number[];
  meanLuma: number;
  luminanceStdDev: number;
  edgeEnergy: number;
}
export interface VideoFrameCandidate<T = unknown> {
  timestampSeconds: number;
  descriptor: FrameDescriptor;
  payload?: T;
  [key: string]: unknown;
}
export function computeFrameDescriptor(data: Uint8ClampedArray | Uint8Array, width: number, height: number): FrameDescriptor;
export function frameDescriptorDistance(left: FrameDescriptor, right: FrameDescriptor): number;
export function selectDiverseFrames<T extends VideoFrameCandidate>(
  candidates: T[], options?: { maxSamples?: number; minDiversityDistance?: number }
): T[];

export function computeSampleTimestamps(durationSeconds: number, candidateCount: number): number[];
