export interface OfficialCisaKevItem {
  id: string;
  cveId: string;
  title: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  summary: string;
  requiredAction: string;
  dueDate: string | null;
  knownRansomwareCampaignUse: 'Known' | 'Unknown';
  forensicTriage: 'Yes' | 'No' | 'Unknown';
  cwes: string[];
  sourceName: string;
  sourceUrls: string[];
  advisoryUrl: string;
  publishedAt: string;
  catalogVersion: string;
  evidenceType: 'reported_pattern';
  intelCategory: 'exploited_vulnerability';
}
export interface OfficialCisaKevFeed {
  status: 'ok' | 'empty' | 'unavailable';
  items: OfficialCisaKevItem[];
  source: { title: string; url: string } | null;
  feedUrl?: string;
  catalogVersion?: string;
  dateReleased?: string;
  totalEntries?: number;
  fetchedAt?: string;
  errorCode?: string;
}
export const CISA_KEV_FEED_URL: string;
export const CISA_KEV_CATALOG_URL: string;
export const OFFICIAL_CISA_KEV_SOURCE_VERSION: number;
export function parseCisaKevCatalog(payload: unknown, options?: { now?: number; maxAgeDays?: number; maxItems?: number }): OfficialCisaKevItem[];
export function fetchOfficialCisaKevFeed(options?: { now?: number; maxAgeDays?: number; maxItems?: number; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<OfficialCisaKevFeed>;
export function hasOfficialCisaKevSource(sources: unknown): boolean;
export function hasCurrentOfficialCisaKevCache(sources: unknown, parserVersion: unknown): boolean;
export function isValidCisaAdvisoryUrl(value: unknown, cveId: unknown): boolean;
