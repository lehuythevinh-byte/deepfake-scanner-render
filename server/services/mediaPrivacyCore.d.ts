export function detectPersonalDataExposure(textParts?: string[] | string, visualCues?: string[] | string): {
  detected: boolean;
  categories: string[];
  categoryCounts: Record<string, number>;
  note: string;
};
export function buildPrivacySafeMediaAuditSnapshot(report?: Record<string, any>): Record<string, any>;
