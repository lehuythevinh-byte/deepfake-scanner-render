export interface OfficialBcaThreatItem {
  id: string;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  fetchedAt: string;
  evidenceType: 'reported_pattern';
}
export interface OfficialBcaThreatFeed {
  status: 'ok' | 'empty' | 'unavailable';
  items: OfficialBcaThreatItem[];
  source: { title: string; url: string } | null;
  fetchedAt?: string;
  errorCode?: string;
}
export const BCA_THREAT_CATEGORY_URL: string;
export function parseBcaThreatCategoryHtml(html: string, options?: { now?: number; maxAgeDays?: number; maxItems?: number }): OfficialBcaThreatItem[];
export function fetchOfficialBcaThreatFeed(options?: { now?: number; maxAgeDays?: number; maxItems?: number; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<OfficialBcaThreatFeed>;

export function hasOfficialBcaSource(sources: Array<{ title?: string; url?: string }> | unknown): boolean;

export const OFFICIAL_BCA_SOURCE_VERSION: number;
export function hasCurrentOfficialBcaSourceCache(sources: unknown, parserVersion: unknown): boolean;
