export type C2paMarkerStatus = 'found' | 'not_found' | 'malformed' | 'unsupported';
export function inspectC2paMarkers(input: Uint8Array, mimeType: string): { status: C2paMarkerStatus; markers: string[] };
