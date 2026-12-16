import { inspectC2paMarkers } from './mediaProvenanceCore.mjs';
import type { MediaProvenanceReport } from '../types';

export async function inspectOriginalMedia(file: File): Promise<MediaProvenanceReport> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const c2pa = inspectC2paMarkers(bytes, file.type);
  let sha256: string | null = null;

  try {
    if (globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      sha256 = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fingerprinting is supplementary; an unavailable Web Crypto API must not block a scan.
  }

  return {
    fileName: file.name.slice(0, 180),
    mimeType: file.type || 'unknown',
    sizeBytes: file.size,
    sha256,
    c2pa: {
      markerStatus: c2pa.status as MediaProvenanceReport['c2pa']['markerStatus'],
      markers: c2pa.markers,
      verification: 'not_performed',
    },
  };
}
