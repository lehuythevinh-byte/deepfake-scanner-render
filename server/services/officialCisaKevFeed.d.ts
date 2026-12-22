export interface CisaKevItem {
  id: string;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  fetchedAt: string;
  evidenceType: 'reported_pattern';
  signs: string[];
  safetySteps: string[];
  technicalCategory: 'known_exploited_vulnerability';
  ransomwareCampaignUse: string;
}
export interface CisaKevFeed {
  status: 'ok' | 'empty' | 'unavailable';
  items: CisaKevItem[];
  catalogVersion?: string;
  catalogCount?: number | null;
  dateReleased?: string | null;
  source: { title: string; url: string } | null;
  fetchedAt?: string;
  errorCode?: string;
}
export const CISA_KEV_FEED_URL: string;
export const CISA_KEV_CATALOG_URL: string;
export function parseCisaKevCatalog(payload: unknown, options?: { now?: number; maxAgeDays?: number; maxItems?: number }): CisaKevItem[];
export function fetchCisaKevFeed(options?: { now?: number; maxAgeDays?: number; maxItems?: number; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<CisaKevFeed>;
