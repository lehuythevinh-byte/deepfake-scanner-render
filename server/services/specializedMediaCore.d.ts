export interface SpecializedSignal {
  code: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  explanation: string;
  limitation: string;
}
export function validateAudioUpload(options: { buffer: Buffer; mimeType: string; fileName: string; maxBytes?: number }): { valid: boolean; code?: string; mimeType?: string; extension?: string; sizeBytes?: number };
export function inspectPdfStructure(buffer: Buffer, maxBytes?: number): {
  valid: boolean; code: string | null; sizeBytes: number; pdfVersion?: string | null; pageCountEstimate: number | null;
  structuralCounts?: Record<string, number>; signatureMarker: string; signatureVerification?: string;
  signals: SpecializedSignal[]; limitations?: string[];
};
export function normalizeResembleAudioResult(item?: any, frameLengthSeconds?: number): any;
export function normalizeResemblePdfResult(item?: any): any;
export function normalizeClaudeDocumentAssessment(value?: any): any;
export function buildAudioForensicResult(provider?: any, metadata?: any): any;
export function buildDocumentForensicResult(input?: any): any;
