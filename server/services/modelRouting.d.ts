export type ScanClaudeTask = 'image_forensics' | 'complex_case' | 'text_analysis';
export function hasMultipleIndependentRiskSignals(value?: unknown): boolean;
export function resolveScanClaudeTask(options?: {
  hasImage?: boolean;
  mediaType?: string;
  scanMode?: string;
  evidenceText?: string;
}): ScanClaudeTask;

export interface CompactThreatScenario {
  title: string;
  evidenceType: 'reported_pattern' | 'emerging_pattern' | 'proactive_scenario';
  summary: string;
  signs: string[];
}
export function selectRelevantThreatScenarios(
  evidenceText: unknown,
  scenarios: unknown,
  limit?: number,
): CompactThreatScenario[];
