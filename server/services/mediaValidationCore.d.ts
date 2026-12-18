export interface ImageValidationResult {
  valid: boolean;
  format: 'png' | 'jpeg' | 'webp' | 'unknown';
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | null;
  width: number | null;
  height: number | null;
  errors: string[];
}
export function validateImageBuffer(
  input: Uint8Array,
  declaredMimeType?: string,
  overrides?: { maxBytes?: number; maxDimension?: number; maxPixels?: number }
): ImageValidationResult;

export interface VideoFrameValidationError {
  code: string;
  index?: number;
}
export interface ValidatedVideoFrame {
  timestampSeconds: number;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  format: 'jpeg' | 'png' | 'webp';
  width: number;
  height: number;
  byteLength: number;
}
export interface VideoFrameValidationResult {
  valid: boolean;
  totalBytes: number;
  frames: ValidatedVideoFrame[];
  errors: VideoFrameValidationError[];
}
export function isValidBase64Payload(value: string): boolean;
export function validateVideoFramePayloads(
  frames: unknown,
  durationSeconds: number,
  overrides?: { maxFrameBytes?: number; maxTotalBytes?: number; maxDimension?: number; maxPixels?: number }
): VideoFrameValidationResult;
