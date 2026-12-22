export interface UrlProviderResult {
  provider: 'virustotal' | 'google_safe_browsing';
  status: 'ok' | 'not_found' | 'not_configured' | 'error';
  verdict?: 'malicious' | 'suspicious' | 'no_match';
  malicious?: number;
  suspicious?: number;
  totalScans?: number;
  message?: string;
}
export function lookupVirusTotalUrl(url: string, apiKey: string, fetchImpl?: typeof fetch): Promise<UrlProviderResult>;
export function lookupGoogleSafeBrowsingUrl(url: string, apiKey: string, fetchImpl?: typeof fetch): Promise<UrlProviderResult>;
