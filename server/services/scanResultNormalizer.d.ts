import type { ThreatScanResult, ScanMode } from '../../src/types/index';

export function normalizeThreatScanResult(
  input: unknown,
  expectedScanMode: ScanMode,
  videoFrameSamples?: Array<{ frameIndex: number; timestampSeconds: number }>
): ThreatScanResult;
