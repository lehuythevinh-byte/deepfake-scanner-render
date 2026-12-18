import { inspectC2paMarkers } from './mediaProvenanceCore.mjs';
import type { MediaProvenanceReport } from '../types';

const SUPPORTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export async function inspectOriginalMedia(file: File): Promise<MediaProvenanceReport> {
  const mimeType = String(file.type || 'unknown').toLowerCase();
  if (!SUPPORTED_IMAGE_TYPES.has(mimeType)) {
    return {
      fileName: file.name.slice(0, 180), mimeType, sizeBytes: file.size, sha256: null,
      c2pa: { markerStatus: 'unsupported', markers: [], verification: 'not_performed' },
    };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const c2pa = inspectC2paMarkers(bytes, mimeType);
  let sha256: string | null = null;
  try {
    if (globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      sha256 = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* Fingerprinting is supplementary and must not block a scan. */ }
  return {
    fileName: file.name.slice(0, 180), mimeType, sizeBytes: file.size, sha256,
    c2pa: { markerStatus: c2pa.status as MediaProvenanceReport['c2pa']['markerStatus'], markers: c2pa.markers, verification: 'not_performed' },
  };
}
