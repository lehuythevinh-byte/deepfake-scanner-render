export interface NormalizedContextCalculation {
  label: string;
  operation: 'add' | 'subtract' | 'multiply' | 'divide' | 'unknown';
  operands: number[];
  claimedResult: number | null;
  calculatedResult: number | null;
  matchesClaim: boolean | null;
  evidence: string;
  explanation: string;
  validation: 'verified' | 'mismatch' | 'computed' | 'not_checkable';
}
export function normalizeContextIntelligence(
  raw: any,
  options?: { mediaType?: 'image' | 'video'; fallbackDescription?: string; userQuestion?: string }
): any;
