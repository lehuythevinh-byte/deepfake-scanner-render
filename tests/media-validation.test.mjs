import test from 'node:test';
import assert from 'node:assert/strict';
import { validateImageBuffer, isValidBase64Payload, validateVideoFramePayloads } from '../server/services/mediaValidationCore.mjs';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let value = n;
  for (let k = 0; k < 8; k += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  CRC_TABLE[n] = value >>> 0;
}
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii'), length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, checksum]);
}
function validPng(width = 2, height = 2) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', Buffer.from([0x78, 0x9c, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01])), pngChunk('IEND', Buffer.alloc(0))]);
}
function validJpeg(width = 2, height = 2) {
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255, 0x01, 0x01, 0x11, 0x00]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x11, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, sos]);
}
function validWebp(width = 2, height = 2) {
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('VP8L', 0, 'ascii');
  chunkHeader.writeUInt32LE(6, 4);
  const w = width - 1, h = height - 1;
  const packed = Buffer.from([
    0x2f,
    w & 255,
    ((w >> 8) & 0x3f) | ((h & 0x03) << 6),
    (h >> 2) & 255,
    (h >> 10) & 0x0f,
    0,
  ]);
  const body = Buffer.concat([Buffer.from('WEBP'), chunkHeader, packed]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}
function webpExtendedWithCanvas(canvasWidth, canvasHeight, payloadWidth = 2, payloadHeight = 2) {
  const canvas = Buffer.alloc(10);
  canvas[4] = (canvasWidth - 1) & 255; canvas[5] = ((canvasWidth - 1) >> 8) & 255; canvas[6] = ((canvasWidth - 1) >> 16) & 255;
  canvas[7] = (canvasHeight - 1) & 255; canvas[8] = ((canvasHeight - 1) >> 8) & 255; canvas[9] = ((canvasHeight - 1) >> 16) & 255;
  const vp8xHeader = Buffer.alloc(8); vp8xHeader.write('VP8X', 0, 'ascii'); vp8xHeader.writeUInt32LE(canvas.length, 4);
  const w = payloadWidth - 1, h = payloadHeight - 1;
  const payload = Buffer.from([0x2f, w & 255, ((w >> 8) & 0x3f) | ((h & 0x03) << 6), (h >> 2) & 255, (h >> 10) & 0x0f, 0]);
  const vp8lHeader = Buffer.alloc(8); vp8lHeader.write('VP8L', 0, 'ascii'); vp8lHeader.writeUInt32LE(payload.length, 4);
  const body = Buffer.concat([Buffer.from('WEBP'), vp8xHeader, canvas, vp8lHeader, payload]);
  const header = Buffer.alloc(8); header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}
function webpCanvasHeaderOnly(width = 2, height = 2) {
  const data = Buffer.alloc(10);
  data[4] = (width - 1) & 255; data[5] = ((width - 1) >> 8) & 255; data[6] = ((width - 1) >> 16) & 255;
  data[7] = (height - 1) & 255; data[8] = ((height - 1) >> 8) & 255; data[9] = ((height - 1) >> 16) & 255;
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('VP8X', 0, 'ascii'); chunkHeader.writeUInt32LE(data.length, 4);
  const body = Buffer.concat([Buffer.from('WEBP'), chunkHeader, data]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}
test('valid PNG with CRCs is accepted', () => {
  const result = validateImageBuffer(validPng(), 'image/png');
  assert.equal(result.valid, true); assert.equal(result.width, 2); assert.equal(result.height, 2);
});
test('valid JPEG structure is accepted', () => {
  const result = validateImageBuffer(validJpeg(), 'image/jpeg');
  assert.equal(result.valid, true); assert.equal(result.format, 'jpeg');
});
test('valid WebP RIFF structure is accepted', () => {
  const result = validateImageBuffer(validWebp(), 'image/webp');
  assert.equal(result.valid, true); assert.equal(result.format, 'webp');
});
test('WebP extended canvas dimensions cannot be hidden by a small payload', () => {
  const result = validateImageBuffer(webpExtendedWithCanvas(9000, 9000), 'image/webp');
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('IMAGE_DIMENSIONS_UNSAFE'));
});
test('WebP extended canvas metadata without an image payload is rejected', () => {
  const result = validateImageBuffer(webpCanvasHeaderOnly(), 'image/webp');
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('WEBP_IMAGE_CHUNK_MISSING'));
});
test('declared MIME cannot disguise another image format', () => {
  const result = validateImageBuffer(validPng(), 'image/jpeg');
  assert.equal(result.valid, false); assert.ok(result.errors.includes('IMAGE_MIME_MISMATCH'));
});
test('empty PNG image data and JPEG scan headers without image bytes are rejected', () => {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 6;
  const emptyDataPng = Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', Buffer.alloc(0)), pngChunk('IEND', Buffer.alloc(0))]);
  const jpeg = validJpeg();
  const jpegWithoutScanData = Buffer.concat([jpeg.subarray(0, -3), Buffer.from([0xff, 0xd9])]);
  assert.equal(validateImageBuffer(emptyDataPng, 'image/png').valid, false);
  assert.ok(validateImageBuffer(jpegWithoutScanData, 'image/jpeg').errors.includes('JPEG_SCAN_DATA_MISSING'));
});
test('PNG CRC tampering and truncated JPEG are rejected', () => {
  const png = validPng(); png[png.length - 8] ^= 1;
  assert.equal(validateImageBuffer(png, 'image/png').valid, false);
  assert.equal(validateImageBuffer(validJpeg().subarray(0, -2), 'image/jpeg').valid, false);
});
test('unsafe image dimensions are rejected', () => {
  assert.equal(validateImageBuffer(validPng(9000, 2), 'image/png').valid, false);
  assert.equal(validateImageBuffer(validJpeg(8192, 8192), 'image/jpeg').valid, false);
});
test('unknown and empty media buffers are rejected', () => {
  assert.equal(validateImageBuffer(Buffer.alloc(0), 'image/png').valid, false);
  assert.equal(validateImageBuffer(Buffer.from('not an image'), 'image/png').valid, false);
});

test('strict Base64 validation rejects misplaced padding and invalid alphabet', () => {
  assert.equal(isValidBase64Payload('AQ=='), true);
  assert.equal(isValidBase64Payload('AQ'), true);
  assert.equal(isValidBase64Payload('AQ='), false);
  assert.equal(isValidBase64Payload('AA=A'), false);
  assert.equal(isValidBase64Payload('A==='), false);
  assert.equal(isValidBase64Payload('@@=='), false);
  assert.equal(isValidBase64Payload(''), false);
});

test('video frame validation accepts real JPEG data with ordered timestamps inside duration', () => {
  const imageDataUri = 'data:image/jpeg;base64,' + validJpeg(320, 240).toString('base64');
  const result = validateVideoFramePayloads([
    { timestampSeconds: 0.05, imageDataUri },
    { timestampSeconds: 2.5, imageDataUri },
    { timestampSeconds: 9.5, imageDataUri },
  ], 10);
  assert.equal(result.valid, true);
  assert.equal(result.frames.length, 3);
  assert.equal(result.frames[0].mimeType, 'image/jpeg');
  assert.equal(result.frames[0].width, 320);
  assert.equal(result.frames[2].timestampSeconds, 9.5);
  assert.equal(result.errors.length, 0);
});

test('video frame validation rejects invalid image bytes and MIME/signature mismatches', () => {
  const jpeg = validJpeg().toString('base64');
  const notImage = Buffer.from('not an image').toString('base64');
  const result = validateVideoFramePayloads([
    { timestampSeconds: 0.1, imageDataUri: 'data:image/png;base64,' + jpeg },
    { timestampSeconds: 0.2, imageDataUri: 'data:image/jpeg;base64,' + notImage },
    { timestampSeconds: 0.3, imageDataUri: 'data:image/jpeg;base64,@@@' },
  ], 1);
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors.map((error) => error.index), [1, 2, 3]);
  assert.ok(result.errors.some((error) => error.code === 'IMAGE_MIME_MISMATCH'));
  assert.ok(result.errors.some((error) => error.code === 'IMAGE_SIGNATURE_UNSUPPORTED'));
  assert.ok(result.errors.some((error) => error.code === 'VIDEO_FRAME_BASE64_INVALID'));
});

test('video frame validation rejects duplicate, reversed and out-of-range timestamps', () => {
  const imageDataUri = 'data:image/jpeg;base64,' + validJpeg().toString('base64');
  const result = validateVideoFramePayloads([
    { timestampSeconds: 0.5, imageDataUri },
    { timestampSeconds: 0.5, imageDataUri },
    { timestampSeconds: 0.4, imageDataUri },
    { timestampSeconds: 10.1, imageDataUri },
  ], 10);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.code === 'VIDEO_FRAME_TIMESTAMPS_NOT_INCREASING' && error.index === 2));
  assert.ok(result.errors.some((error) => error.code === 'VIDEO_FRAME_TIMESTAMPS_NOT_INCREASING' && error.index === 3));
  assert.ok(result.errors.some((error) => error.code === 'VIDEO_FRAME_TIMESTAMP_OUT_OF_RANGE' && error.index === 4));
});

test('video frame validation enforces per-frame and aggregate byte limits', () => {
  const imageDataUri = 'data:image/jpeg;base64,' + validJpeg().toString('base64');
  const tooLargePerFrame = validateVideoFramePayloads([{ timestampSeconds: 0.1, imageDataUri }], 1, {
    maxFrameBytes: 8,
    maxTotalBytes: 1000,
  });
  assert.equal(tooLargePerFrame.valid, false);
  assert.equal(tooLargePerFrame.errors[0].code, 'VIDEO_FRAME_TOO_LARGE');

  const totalLimited = validateVideoFramePayloads([
    { timestampSeconds: 0.1, imageDataUri },
    { timestampSeconds: 0.2, imageDataUri },
  ], 1, { maxFrameBytes: 1000, maxTotalBytes: 35 });
  assert.equal(totalLimited.valid, false);
  assert.ok(totalLimited.errors.some((error) => error.code === 'VIDEO_FRAMES_TOTAL_TOO_LARGE'));
});

test('video frame validation rejects invalid durations and frame counts', () => {
  assert.equal(validateVideoFramePayloads([], 10).errors[0].code, 'VIDEO_FRAME_COUNT_INVALID');
  assert.equal(validateVideoFramePayloads([{ timestampSeconds: 0, imageDataUri: 'bad' }], 0).errors[0].code, 'VIDEO_DURATION_UNSUPPORTED');
  const invalidTimestamp = validateVideoFramePayloads([{ timestampSeconds: null, imageDataUri: 'bad' }], 10);
  assert.ok(invalidTimestamp.errors.some((error) => error.code === 'VIDEO_FRAME_TIMESTAMP_INVALID'));
  const stringTimestamp = validateVideoFramePayloads([{ timestampSeconds: '0.1', imageDataUri: 'bad' }], 10);
  assert.ok(stringTimestamp.errors.some((error) => error.code === 'VIDEO_FRAME_TIMESTAMP_INVALID'));
  assert.equal(validateVideoFramePayloads(Array.from({ length: 8 }, () => ({})), 10, { maxFrameCount: 7 }).errors[0].code, 'VIDEO_FRAME_COUNT_INVALID');
  const imageDataUri = 'data:image/jpeg;base64,' + validJpeg().toString('base64');
  const sevenFrames = validateVideoFramePayloads(Array.from({ length: 7 }, (_, index) => ({ timestampSeconds: index + 0.1, imageDataUri })), 10, { maxFrameCount: 7 });
  assert.equal(sevenFrames.valid, true);
  assert.equal(sevenFrames.frames.length, 7);
});
