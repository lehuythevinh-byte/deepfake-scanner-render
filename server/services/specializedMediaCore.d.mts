export interface SpecializedSignal {
  code: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  explanation: string;
  limitation: string;
}
export interface AudioUploadValidation {
  valid: boolean;
  code?: string;
  mimeType?: string;
  extension?: string;
  sizeBytes?: number;
}
export interface PdfStructuralInspection {
  valid: boolean;
  code: string | null;
  sizeBytes: number;
  pdfVersion?: string | null;
  pageCountEstimate: number | null;
  structuralCounts?: Record<string, number>;
  signatureMarker: 'present_not_verified' | 'not_found' | 'not_checked';
  signatureVerification?: 'not_performed';
  signals: SpecializedSignal[];
  limitations?: string[];
}
export function validateAudioUpload(options: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  maxBytes?: number;
}): AudioUploadValidation;
export function inspectPdfStructure(buffer: Buffer, maxBytes?: number): PdfStructuralInspection;
export function normalizeResembleAudioResult(item?: unknown, frameLengthSeconds?: number): any;
export function normalizeResemblePdfResult(item?: unknown): any;
export function normalizeClaudeDocumentAssessment(value?: unknown): any;
export function buildAudioForensicResult(provider?: any, metadata?: any): any;
export function buildDocumentForensicResult(input?: any): any;
