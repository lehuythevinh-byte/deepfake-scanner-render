export interface MediaVerdictOptions {
  detectorStatus?: 'suspicious' | 'inconclusive' | 'no_obvious_anomalies' | 'insufficient_data' | string;
  detectorHasCompleteData?: boolean;
  claudeAvailable?: boolean;
  hasGroundedContentRisk?: boolean;
  hasReviewCue?: boolean;
}

export interface MediaVerdict {
  status: 'suspicious' | 'inconclusive' | 'no_obvious_anomalies' | 'insufficient_data';
  label: string;
  reason: 'detector_signal' | 'grounded_content_risk' | 'both_unavailable' | 'review_required' | 'two_engine_review' | 'detector_only' | 'content_only';
}

export function hasUsableClaudeMediaAnalysis(value: unknown): boolean;
export function keepGroundedQuotes(quotes: unknown, evidenceParts?: unknown[]): string[];
export function combineMediaVerdict(options?: MediaVerdictOptions): MediaVerdict;
