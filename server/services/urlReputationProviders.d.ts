export interface UrlProviderResult {
  provider: 'virustotal' | 'google_web_risk';
  status: 'ok' | 'not_found' | 'not_requested' | 'not_configured' | 'not_licensed' | 'error';
  verdict?: 'malicious' | 'suspicious' | 'no_match';
  malicious?: number;
  suspicious?: number;
  totalScans?: number;
  queriedAt?: string;
  lastAnalysisAt?: string;
  threatTypes?: string[];
  expiresAt?: string;
  message?: string;
}
export function lookupVirusTotalUrl(url: string, apiKey: string, fetchImpl?: typeof fetch, licenseTier?: string): Promise<UrlProviderResult>;
export function lookupGoogleWebRiskUrl(url: string, apiKey: string, fetchImpl?: typeof fetch): Promise<UrlProviderResult>;
