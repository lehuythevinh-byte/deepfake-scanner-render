export type ThreatIntelAiStatus = 'not_checked' | 'not_configured' | 'unavailable' | 'web_grounded' | 'ungrounded';
export type ThreatIntelFeedStatus = 'not_checked' | 'ok' | 'empty' | 'unavailable';
export interface ThreatIntelSourceHealth {
  ai: { status: ThreatIntelAiStatus; provider: string | null; model: string | null; sourceCount: number };
  bca: { name: string; status: ThreatIntelFeedStatus; itemCount: number; fetchedAt: string | null; errorCode: string | null };
  cisaKev: { name: string; status: ThreatIntelFeedStatus; itemCount: number; fetchedAt: string | null; errorCode: string | null };
}
export function buildThreatIntelSourceHealth(input?: Record<string, unknown>): ThreatIntelSourceHealth;
export function normalizeThreatIntelSourceHealth(value: unknown): ThreatIntelSourceHealth;
