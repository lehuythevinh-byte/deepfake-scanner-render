export type ScanClaudeTask = 'image_forensics' | 'complex_case' | 'text_analysis';
export function hasMultipleIndependentRiskSignals(value?: unknown): boolean;
export function resolveScanClaudeTask(options?: {
  hasImage?: boolean;
  mediaType?: string;
  scanMode?: string;
  evidenceText?: string;
}): ScanClaudeTask;
