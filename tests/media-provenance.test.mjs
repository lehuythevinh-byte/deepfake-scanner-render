import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectC2paMarkers } from '../src/utils/mediaProvenanceCore.mjs';

function pngChunk(type, payload = new Uint8Array()) {
  const chunk = new Uint8Array(12 + payload.length);
  new DataView(chunk.buffer).setUint32(0, payload.length, false);
  chunk.set(new TextEncoder().encode(type), 4);
  chunk.set(payload, 8);
  return chunk;
}
function pngFile(includeC2pa) {
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = pngChunk('IHDR', new Uint8Array(13));
  const provenance = includeC2pa ? pngChunk('caBX', new TextEncoder().encode('jumbc2pa')) : new Uint8Array();
  const end = pngChunk('IEND');
  const result = new Uint8Array(signature.length + header.length + provenance.length + end.length);
  let offset = 0;
  for (const part of [signature, header, provenance, end]) { result.set(part, offset); offset += part.length; }
  return result;
}
function jpegWithApp11(payload) {
  const segment = new Uint8Array(4 + payload.length);
  segment.set([0xff, 0xeb, 0, payload.length + 2], 0);
  segment.set(payload, 4);
  return Uint8Array.from([0xff, 0xd8, ...segment, 0xff, 0xd9]);
}
function webpChunk(type, payload) {
  const padded = payload.length + (payload.length % 2);
  const output = new Uint8Array(8 + padded);
  output.set(new TextEncoder().encode(type), 0);
  new DataView(output.buffer).setUint32(4, payload.length, true);
  output.set(payload, 8);
  return output;
}
function webpFile(type, payload) {
  const chunk = webpChunk(type, payload);
  const output = new Uint8Array(12 + chunk.length);
  output.set(new TextEncoder().encode('RIFF'), 0);
  new DataView(output.buffer).setUint32(4, 4 + chunk.length, true);
  output.set(new TextEncoder().encode('WEBP'), 8);
  output.set(chunk, 12);
  return output;
}

test('detects a PNG caBX C2PA/JUMBF container marker without claiming validation', () => {
  const result = inspectC2paMarkers(pngFile(true), 'image/png');
  assert.equal(result.status, 'found');
  assert.match(result.markers.join(' '), /caBX/);
});
test('reports no PNG marker without implying the image is authentic or fake', () => {
  assert.equal(inspectC2paMarkers(pngFile(false), 'image/png').status, 'not_found');
});
test('detects a JPEG APP11 JUMBF/C2PA marker', () => {
  const payload = new TextEncoder().encode('JP\u0001\u0001jumbc2pa');
  const result = inspectC2paMarkers(jpegWithApp11(payload), 'image/jpeg');
  assert.equal(result.status, 'found');
  assert.match(result.markers.join(' '), /APP11/);
});
test('detects a WebP C2PA chunk', () => {
  const result = inspectC2paMarkers(webpFile('C2PA', new TextEncoder().encode('manifest')), 'image/webp');
  assert.equal(result.status, 'found');
  assert.match(result.markers.join(' '), /WebP C2PA/);
});
test('does not mistake arbitrary WebP XMP text for a validated credential', () => {
  const result = inspectC2paMarkers(webpFile('XMP ', new TextEncoder().encode('ordinary metadata')), 'image/webp');
  assert.equal(result.status, 'not_found');
});
test('rejects malformed containers and unsupported media types', () => {
  assert.equal(inspectC2paMarkers(new Uint8Array([1, 2, 3]), 'image/png').status, 'malformed');
  assert.equal(inspectC2paMarkers(new Uint8Array([1, 2, 3]), 'image/gif').status, 'unsupported');
});
