const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function hasBytes(bytes, text) {
  const needle = Array.from(text, (character) => character.charCodeAt(0));
  if (!needle.length || needle.length > bytes.length) return false;
  outer: for (let index = 0; index <= bytes.length - needle.length; index += 1) {
    for (let offset = 0; offset < needle.length; offset += 1) {
      const actual = bytes[index + offset];
      const expected = needle[offset];
      const lowerActual = actual >= 65 && actual <= 90 ? actual + 32 : actual;
      const lowerExpected = expected >= 65 && expected <= 90 ? expected + 32 : expected;
      if (lowerActual !== lowerExpected) continue outer;
    }
    return true;
  }
  return false;
}

function readU32BE(bytes, offset) {
  return bytes[offset] * 0x1000000 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
}
function readU32LE(bytes, offset) {
  return bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16) + bytes[offset + 3] * 0x1000000;
}
function ascii(bytes, start, end) {
  return String.fromCharCode(...bytes.subarray(start, end));
}

function inspectPng(bytes) {
  if (bytes.length < 20 || !PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
    return { status: 'malformed', markers: [] };
  }
  const markers = [];
  let offset = 8, sawEnd = false, count = 0;
  while (offset < bytes.length && count < 10000) {
    if (offset + 12 > bytes.length) return { status: 'malformed', markers };
    const length = readU32BE(bytes, offset);
    const dataStart = offset + 8;
    const next = dataStart + length + 4;
    if (next > bytes.length || next < dataStart) return { status: 'malformed', markers };
    const type = ascii(bytes, offset + 4, offset + 8);
    if (type === 'caBX') markers.push('PNG caBX chunk (C2PA/JUMBF container marker)');
    if (['iTXt', 'tEXt', 'zTXt'].includes(type) && hasBytes(bytes.subarray(dataStart, dataStart + length), 'c2pa')) {
      markers.push('PNG text metadata containing a C2PA reference');
    }
    offset = next;
    count += 1;
    if (type === 'IEND') { sawEnd = true; break; }
  }
  if (!sawEnd || count >= 10000) return { status: 'malformed', markers };
  return { status: markers.length ? 'found' : 'not_found', markers: [...new Set(markers)] };
}

function inspectJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { status: 'malformed', markers: [] };
  const markers = [];
  let offset = 2, segmentCount = 0, sawEnd = false;
  while (offset < bytes.length && segmentCount < 10000) {
    if (bytes[offset] !== 0xff) return { status: 'malformed', markers };
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return { status: 'malformed', markers };
    const marker = bytes[offset++];
    if (marker === 0xd9) { sawEnd = true; break; }
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      segmentCount += 1;
      continue;
    }
    if (offset + 2 > bytes.length) return { status: 'malformed', markers };
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return { status: 'malformed', markers };
    const payloadStart = offset + 2;
    const payloadEnd = offset + segmentLength;
    const payload = bytes.subarray(payloadStart, payloadEnd);
    if (marker === 0xeb && (hasBytes(payload, 'jumb') || hasBytes(payload, 'c2pa'))) {
      markers.push('JPEG APP11 segment containing a JUMBF/C2PA marker');
    }
    if (marker === 0xe1 && hasBytes(payload, 'c2pa')) {
      markers.push('JPEG APP1 metadata containing a C2PA reference');
    }
    offset += segmentLength;
    segmentCount += 1;
    if (marker === 0xda) break;
  }
  if (!sawEnd && !markers.length) {
    const hasEoi = bytes.length >= 2 && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
    if (!hasEoi) return { status: 'malformed', markers };
  }
  return { status: markers.length ? 'found' : 'not_found', markers: [...new Set(markers)] };
}

function inspectWebp(bytes) {
  if (bytes.length < 20 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 12) !== 'WEBP') {
    return { status: 'malformed', markers: [] };
  }
  const riffEnd = readU32LE(bytes, 4) + 8;
  if (riffEnd !== bytes.length || riffEnd < 20) return { status: 'malformed', markers: [] };
  const markers = [];
  let offset = 12, count = 0;
  while (offset + 8 <= riffEnd && count < 10000) {
    const type = ascii(bytes, offset, offset + 4);
    const length = readU32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const paddedLength = length + (length % 2);
    const next = dataStart + paddedLength;
    if (next > riffEnd || next < dataStart) return { status: 'malformed', markers };
    if (type === 'C2PA') markers.push('WebP C2PA chunk');
    if (type === 'XMP ' && hasBytes(bytes.subarray(dataStart, dataStart + length), 'c2pa')) {
      markers.push('WebP XMP metadata containing a C2PA reference');
    }
    offset = next;
    count += 1;
  }
  if (offset !== riffEnd || count >= 10000) return { status: 'malformed', markers };
  return { status: markers.length ? 'found' : 'not_found', markers: [...new Set(markers)] };
}

/**
 * Detects format-specific C2PA/JUMBF marker locations only.
 * It deliberately does not parse manifests, validate signatures, or establish trust.
 */
export function inspectC2paMarkers(input, mimeType) {
  if (!(input instanceof Uint8Array) || input.length === 0) return { status: 'malformed', markers: [] };
  const mime = String(mimeType || '').toLowerCase().split(';')[0].trim();
  if (mime === 'image/png') return inspectPng(input);
  if (mime === 'image/jpeg' || mime === 'image/jpg') return inspectJpeg(input);
  if (mime === 'image/webp') return inspectWebp(input);
  return { status: 'unsupported', markers: [] };
}
