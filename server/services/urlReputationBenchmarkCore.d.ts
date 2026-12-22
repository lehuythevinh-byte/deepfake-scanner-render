export interface BinaryObservation { expected: boolean; predicted: boolean; }
export interface BinaryMetrics {
  evaluated: number;
  truePositive: number;
  falsePositive: number;
  trueNegative: number;
  falseNegative: number;
  precision: number | null;
  recall: number | null;
  falsePositiveRate: number | null;
  falseNegativeRate: number | null;
  accuracy: number | null;
}
export function calculateBinaryMetrics(observations?: BinaryObservation[]): BinaryMetrics;
