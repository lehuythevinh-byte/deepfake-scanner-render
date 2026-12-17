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
