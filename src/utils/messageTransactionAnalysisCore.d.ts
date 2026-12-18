export type TransactionAmountKind = 'total_price' | 'prepayment' | 'deposit' | 'collection' | 'due_payment' | 'refund' | 'fee' | 'other';
export interface TransactionAmount {
  id: string;
  amount: number;
  formatted: string;
  label: string;
  kind: TransactionAmountKind;
  flow: 'inflow' | 'outflow' | 'unclear';
  sourceType: 'visible' | 'inferred';
  evidence: string;
  start?: number;
  end?: number;
}
export interface TransactionCalculation {
  id: string;
  label: string;
  operation: 'percentage' | 'subtract';
  operands: number[];
  claimedResult?: number;
  calculatedResult: number | null;
  matchesClaim: boolean | null;
  validation: 'verified' | 'mismatch' | 'computed';
  explanation: string;
  evidence: string;
}
export interface TransactionFlowWarning {
  id: string;
  title: string;
  explanation: string;
  outgoingAmounts?: number[];
  incomingAmounts?: number[];
}
export interface MessageRuleMatch {
  id: string;
  title: string;
  level: 'priority' | 'review';
  description: string;
  matchedPhrases: string[];
  matchCount: number;
}
export interface MessageTransactionAnalysis {
  summary: string;
  verdict: 'needs_verification';
  verdictLabel: string;
  amounts: TransactionAmount[];
  percentages: Array<{ value: number; index: number; evidence: string }>;
  calculations: TransactionCalculation[];
  inconsistencies: string[];
  flowWarnings: TransactionFlowWarning[];
  signals: MessageRuleMatch[];
  matchedRulePhraseCount: number;
  ruleGroupCount: number;
  rulePhraseCount: number;
  hasMoney: boolean;
  hasTransactionWords: boolean;
  notes: string[];
}
export const MESSAGE_RISK_RULE_GROUPS: Array<{ id: string; title: string; level: 'priority' | 'review'; description: string; phrases: string[] }>;
export const MESSAGE_RISK_RULE_COUNT: number;
export function normalizeVietnamese(value: string): string;
export function extractTransactionAmounts(text: string): TransactionAmount[];
export function analyzeMessageTransaction(text: string): MessageTransactionAnalysis;
