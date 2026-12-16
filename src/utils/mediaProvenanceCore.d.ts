export type C2paMarkerStatus = 'found' | 'not_found' | 'malformed' | 'unsupported';

export interface C2paMarkerInspection {
  status: C2paMarkerStatus;
  markers: string[];
}

/** Detect format-specific marker locations only; it does not validate a C2PA signature or trust chain. */
export function inspectC2paMarkers(input: Uint8Array, mimeType: string): C2paMarkerInspection;
