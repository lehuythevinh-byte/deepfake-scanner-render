export function normalizeAnalysisHostname(hostname: string): string;
export function hostnameHasBrandToken(hostname: string, brandKey: string): boolean;
export function findUrlIntentKeywords(hostname: string, pathname: string, search: string, keywords: string[]): string[];
export function hasSensitiveQueryParameter(search: string, sensitiveNames?: string[]): boolean;
export function urlContainsCredentials(url: URL): boolean;

export function sanitizeUrlForDisplay(url: URL, sensitiveNames?: string[]): string;

export function classifyUrlIntentKeywordRisk(matchedKeywords: string[]): 'high' | 'contextual' | 'none';
