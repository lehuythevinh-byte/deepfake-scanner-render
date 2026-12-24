export interface UrlReputationTarget {
  normalizedUrl: string;
  hostname: string;
  protocol: 'http:' | 'https:';
  ipVersion: number;
  hasQuery: boolean;
}
export interface UrlLocalSignal { code: string; severity: 'low' | 'medium' | 'high'; message: string; }
export interface UrlInspection extends UrlReputationTarget {
  localSignals: UrlLocalSignal[];
  privacyRestricted: boolean;
  privacyWarningCodes: string[];
  dnsStatus: 'not_checked' | 'public' | 'private_or_reserved' | 'unresolved';
  resolvedAddressCount: number;
  blocked: boolean;
  dnsErrorCode?: string;
}
export function normalizeUrlTarget(input: unknown): UrlReputationTarget;
export function detectSensitiveUrlData(target: UrlReputationTarget): string[];
export function getExternalUrlLookupBlockReason(
  inspection: Partial<UrlInspection>,
  options?: { allowExternalLookup?: boolean; allowDnsLookup?: boolean }
): 'PRIVATE_TARGET_BLOCKED' | 'SENSITIVE_URL_DATA_BLOCKED' | 'EXTERNAL_LOOKUP_NOT_CONSENTED' | 'PUBLIC_DNS_CHECK_REQUIRED' | null;
export function isPublicIpAddress(value: string): boolean;
export function collectLocalUrlSignals(target: UrlReputationTarget): UrlLocalSignal[];
export function inspectUrlTarget(input: unknown, options?: { allowDnsLookup?: boolean; lookup?: Function; timeoutMs?: number }): Promise<UrlInspection>;
export function combineUrlReputationSignals(inspection: UrlInspection, providerResults?: Array<{ status: string; verdict?: string }>): string;
