export interface PublicReportSnapshot {
  schema: "deepfake-scanner.public-report.v1";
  reportId: string;
  issuedAt: string;
  scanMode: string;
  overallStatus: string;
  imageAuthenticityStatus: string;
  evidenceCoverage: string;
  providers: Array<{ provider: string; status: string; scoreCoverage: string; sampledFrameCount: number | null }>;
  detectorScores: { aiGenerated: number | null; deepfake: number | null };
  findings: Array<{ type: string; status: string; source: string }>;
  agreement: Array<{ category: string; relation: string; detectorScore: number | null; detectorBand: string; claudeObservationCount: number }>;
  videoEvidence: {
    durationSeconds: number | null;
    sampledFrameCount: number;
    frames: Array<{ frameIndex: number; timestampSeconds: number | null; aiGeneratedScore: number | null; deepfakeScore: number | null }>;
  };
  limitations: string[];
  integrityStatement: string;
}
export function canonicalJson(value: unknown): string;
export function calculateReportDigest(value: unknown): string;
export function buildPublicReportSnapshot(source?: Record<string, any>, metadata?: {
  reportId?: string; scanMode?: string; createdAt?: string | Date; fileName?: string;
}): PublicReportSnapshot;
export function validateReportExpiryDays(value: unknown): 1 | 7 | 30 | null;
export function isShareTokenFormatValid(value: unknown): boolean;
export function renderPrintableReportHtml(snapshot: PublicReportSnapshot, options?: {
  isPublic?: boolean; digest?: string; qrSvg?: string; verifyUrl?: string;
}): string;
