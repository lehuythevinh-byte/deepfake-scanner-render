import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectC2paMarkers } from '../src/utils/mediaProvenanceCore.mjs';

function chunk(type, payload = new Uint8Array()) {
  const result = new Uint8Array(12 + payload.length);
  new DataView(result.buffer).setUint32(0, payload.length, false);
  result.set(new TextEncoder().encode(type), 4);
  result.set(payload, 8);
  return result;
}
function png(includeMarker) {
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [signature, chunk('IHDR', new Uint8Array(13)), ...(includeMarker ? [chunk('caBX', new TextEncoder().encode('jumbc2pa'))] : []), chunk('IEND')];
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0; for (const part of parts) { output.set(part, offset); offset += part.length; }
  return output;
}
function jpegWithMarker() {
  const payload = new TextEncoder().encode('JP\u0001\u0001jumbc2pa'), segment = new Uint8Array(4 + payload.length);
  segment.set([0xff, 0xeb, 0, payload.length + 2]); segment.set(payload, 4);
  return Uint8Array.from([0xff, 0xd8, ...segment, 0xff, 0xd9]);
}
function webp(type, payload) {
  const padded = payload.length + (payload.length % 2), chunkBytes = new Uint8Array(8 + padded);
  chunkBytes.set(new TextEncoder().encode(type)); new DataView(chunkBytes.buffer).setUint32(4, payload.length, true); chunkBytes.set(payload, 8);
  const output = new Uint8Array(12 + chunkBytes.length); output.set(new TextEncoder().encode('RIFF'));
  new DataView(output.buffer).setUint32(4, 4 + chunkBytes.length, true); output.set(new TextEncoder().encode('WEBP'), 8); output.set(chunkBytes, 12);
  return output;
}

test('finds C2PA/JUMBF marker locations in PNG, JPEG and WebP', () => {
  assert.equal(inspectC2paMarkers(png(true), 'image/png').status, 'found');
  assert.equal(inspectC2paMarkers(jpegWithMarker(), 'image/jpeg').status, 'found');
  assert.equal(inspectC2paMarkers(webp('C2PA', new TextEncoder().encode('manifest')), 'image/webp').status, 'found');
});

test('missing marker is not an authenticity verdict', () => {
  assert.equal(inspectC2paMarkers(png(false), 'image/png').status, 'not_found');
  assert.equal(inspectC2paMarkers(webp('XMP ', new TextEncoder().encode('ordinary metadata')), 'image/webp').status, 'not_found');
});

test('malformed and unsupported containers have explicit states', () => {
  assert.equal(inspectC2paMarkers(new Uint8Array([1, 2, 3]), 'image/png').status, 'malformed');
  assert.equal(inspectC2paMarkers(new Uint8Array([1, 2, 3]), 'video/mp4').status, 'unsupported');
});
