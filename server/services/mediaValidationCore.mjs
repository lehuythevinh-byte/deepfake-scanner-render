const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function fail(format, error, extra = {}) {
  return { valid: false, format, mimeType: null, width: null, height: null, errors: [error], ...extra };
}
function dimensionsAreSafe(width, height, maxDimension, maxPixels) {
  return Number.isInteger(width) && Number.isInteger(height)
    && width > 0 && height > 0 && width <= maxDimension && height <= maxDimension
    && width * height <= maxPixels;
}
function crc32(bytes, start, end) {
  let crc = 0xffffffff;
  for (let index = start; index < end; index += 1) {
    crc ^= bytes[index];
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function validatePng(bytes, options) {
  if (bytes.length < 45 || !PNG_SIGNATURE.every((value, index) => bytes[index] === value)) return fail('png', 'PNG_SIGNATURE_INVALID');
  let offset = 8, width = 0, height = 0, sawHeader = false, sawData = false, sawEnd = false, chunkCount = 0;
  while (offset + 12 <= bytes.length && chunkCount < 10000) {
    const length = bytes.readUInt32BE(offset);
    const typeOffset = offset + 4, dataOffset = offset + 8, crcOffset = dataOffset + length, nextOffset = crcOffset + 4;
    if (length > options.maxBytes || nextOffset > bytes.length) return fail('png', 'PNG_CHUNK_LENGTH_INVALID');
    const type = bytes.toString('ascii', typeOffset, typeOffset + 4);
    if (bytes.readUInt32BE(crcOffset) !== crc32(bytes, typeOffset, crcOffset)) return fail('png', 'PNG_CRC_MISMATCH_' + type);
    if (!sawHeader) {
      if (type !== 'IHDR' || length !== 13) return fail('png', 'PNG_IHDR_MISSING');
      width = bytes.readUInt32BE(dataOffset); height = bytes.readUInt32BE(dataOffset + 4);
      if (!dimensionsAreSafe(width, height, options.maxDimension, options.maxPixels)) return fail('png', 'IMAGE_DIMENSIONS_UNSAFE', { width, height });
      const bitDepth = bytes[dataOffset + 8], colorType = bytes[dataOffset + 9];
      const validDepths = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
      if (!validDepths[colorType]?.includes(bitDepth) || bytes[dataOffset + 10] !== 0
        || bytes[dataOffset + 11] !== 0 || bytes[dataOffset + 12] > 1) return fail('png', 'PNG_IHDR_UNSUPPORTED', { width, height });
      sawHeader = true;
    } else if (type === 'IHDR') return fail('png', 'PNG_DUPLICATE_IHDR', { width, height });
    if (type === 'IDAT' && length > 0) sawData = true;
    if (type === 'IEND') {
      if (length !== 0 || !sawData) return fail('png', 'PNG_IEND_INVALID', { width, height });
      sawEnd = true; offset = nextOffset; break;
    }
    offset = nextOffset; chunkCount += 1;
  }
  if (!sawHeader || !sawData || !sawEnd || offset !== bytes.length) return fail('png', 'PNG_TRUNCATED_OR_TRAILING_DATA', { width, height });
  return { valid: true, format: 'png', mimeType: 'image/png', width, height, errors: [] };
}
function isStartOfFrame(marker) {
  return [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker);
}
function validateJpeg(bytes, options) {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return fail('jpeg', 'JPEG_SOI_MISSING');
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return fail('jpeg', 'JPEG_EOI_MISSING');
  let offset = 2, width = 0, height = 0, sawFrame = false, sawScan = false, segmentCount = 0;
  while (offset < bytes.length - 2 && segmentCount < 10000) {
    if (bytes[offset] !== 0xff) return fail('jpeg', 'JPEG_MARKER_INVALID', { width, height });
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return fail('jpeg', 'JPEG_MARKER_TRUNCATED', { width, height });
    const marker = bytes[offset++];
    if (marker === 0xd9) break;
    if (marker === 0x00 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { segmentCount += 1; continue; }
    if (offset + 2 > bytes.length) return fail('jpeg', 'JPEG_SEGMENT_TRUNCATED', { width, height });
    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return fail('jpeg', 'JPEG_SEGMENT_LENGTH_INVALID', { width, height });
    const dataOffset = offset + 2;
    if (isStartOfFrame(marker)) {
      if (segmentLength < 8) return fail('jpeg', 'JPEG_SOF_INVALID', { width, height });
      const componentCount = bytes[dataOffset + 5];
      if (!componentCount || componentCount > 4 || segmentLength < 8 + componentCount * 3) return fail('jpeg', 'JPEG_SOF_COMPONENTS_INVALID', { width, height });
      height = bytes.readUInt16BE(dataOffset + 1); width = bytes.readUInt16BE(dataOffset + 3);
      if (!dimensionsAreSafe(width, height, options.maxDimension, options.maxPixels)) return fail('jpeg', 'IMAGE_DIMENSIONS_UNSAFE', { width, height });
      sawFrame = true;
    }
    if (marker === 0xda) {
      if (!sawFrame) return fail('jpeg', 'JPEG_SOF_MISSING', { width, height });
      const scanComponentCount = bytes[dataOffset];
      if (!scanComponentCount || scanComponentCount > 4 || segmentLength < 6 + scanComponentCount * 2) return fail('jpeg', 'JPEG_SOS_INVALID', { width, height });
      if (offset + segmentLength >= bytes.length - 2) return fail('jpeg', 'JPEG_SCAN_DATA_MISSING', { width, height });
      sawScan = true; break;
    }
    offset += segmentLength; segmentCount += 1;
  }
  if (!sawFrame || !sawScan) return fail('jpeg', 'JPEG_FRAME_OR_SCAN_MISSING', { width, height });
  return { valid: true, format: 'jpeg', mimeType: 'image/jpeg', width, height, errors: [] };
}
function validateWebp(bytes, options) {
  if (bytes.length < 26 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') return fail('webp', 'WEBP_RIFF_HEADER_INVALID');
  const riffEnd = bytes.readUInt32LE(4) + 8;
  if (riffEnd !== bytes.length || riffEnd < 20) return fail('webp', 'WEBP_RIFF_LENGTH_INVALID');

  let offset = 12;
  let canvasWidth = 0, canvasHeight = 0, payloadWidth = 0, payloadHeight = 0;
  let sawCanvasHeader = false, sawImagePayload = false, chunkCount = 0;

  while (offset + 8 <= riffEnd && chunkCount < 10000) {
    const type = bytes.toString('ascii', offset, offset + 4);
    const chunkSize = bytes.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;
    const paddedSize = chunkSize + (chunkSize % 2);
    if (dataOffset + paddedSize > riffEnd) return fail('webp', 'WEBP_CHUNK_LENGTH_INVALID');

    if (type === 'VP8X') {
      if (chunkSize < 10 || sawCanvasHeader) return fail('webp', 'WEBP_VP8X_INVALID');
      canvasWidth = 1 + bytes.readUIntLE(dataOffset + 4, 3);
      canvasHeight = 1 + bytes.readUIntLE(dataOffset + 7, 3);
      sawCanvasHeader = true;
    } else if (type === 'VP8 ') {
      if (chunkSize < 11) return fail('webp', 'WEBP_VP8_INVALID');
      if (bytes[dataOffset + 3] !== 0x9d || bytes[dataOffset + 4] !== 0x01 || bytes[dataOffset + 5] !== 0x2a) {
        return fail('webp', 'WEBP_VP8_FRAME_MARKER_INVALID');
      }
      payloadWidth = bytes.readUInt16LE(dataOffset + 6) & 0x3fff;
      payloadHeight = bytes.readUInt16LE(dataOffset + 8) & 0x3fff;
      sawImagePayload = true;
    } else if (type === 'VP8L') {
      if (chunkSize < 6 || bytes[dataOffset] !== 0x2f) return fail('webp', 'WEBP_VP8L_INVALID');
      const b1 = bytes[dataOffset + 1], b2 = bytes[dataOffset + 2];
      const b3 = bytes[dataOffset + 3], b4 = bytes[dataOffset + 4];
      payloadWidth = 1 + (((b2 & 0x3f) << 8) | b1);
      payloadHeight = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | (b2 >> 6));
      sawImagePayload = true;
    }
    offset = dataOffset + paddedSize;
    chunkCount += 1;
  }

  if (offset !== riffEnd || !sawImagePayload) return fail('webp', 'WEBP_IMAGE_CHUNK_MISSING');
  if (!payloadWidth || !payloadHeight) return fail('webp', 'WEBP_DIMENSIONS_MISSING');
  if (!dimensionsAreSafe(payloadWidth, payloadHeight, options.maxDimension, options.maxPixels)) {
    return fail('webp', 'WEBP_PAYLOAD_DIMENSIONS_UNSAFE', { width: payloadWidth, height: payloadHeight });
  }

  const width = sawCanvasHeader ? canvasWidth : payloadWidth;
  const height = sawCanvasHeader ? canvasHeight : payloadHeight;
  if (sawCanvasHeader && (!dimensionsAreSafe(width, height, options.maxDimension, options.maxPixels)
    || payloadWidth > width || payloadHeight > height)) {
    return fail('webp', 'IMAGE_DIMENSIONS_UNSAFE', { width, height });
  }

  return { valid: true, format: 'webp', mimeType: 'image/webp', width, height, errors: [] };
}
export function validateImageBuffer(input, declaredMimeType, overrides = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  const options = {
    maxBytes: Number.isFinite(overrides.maxBytes) ? overrides.maxBytes : 20 * 1024 * 1024,
    maxDimension: Number.isFinite(overrides.maxDimension) ? overrides.maxDimension : 8192,
    maxPixels: Number.isFinite(overrides.maxPixels) ? overrides.maxPixels : 40_000_000,
  };
  if (!bytes.length) return fail('unknown', 'IMAGE_EMPTY');
  if (bytes.length > options.maxBytes) return fail('unknown', 'IMAGE_TOO_LARGE');
  let result;
  if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) result = validatePng(bytes, options);
  else if (bytes[0] === 0xff && bytes[1] === 0xd8) result = validateJpeg(bytes, options);
  else if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') result = validateWebp(bytes, options);
  else return fail('unknown', 'IMAGE_SIGNATURE_UNSUPPORTED');
  if (!result.valid) return result;
  if (declaredMimeType && declaredMimeType.toLowerCase() !== result.mimeType) return fail(result.format, 'IMAGE_MIME_MISMATCH', { width: result.width, height: result.height });
  return result;
}

/**
 * Decode a canonical Base64 payload without accepting Buffer.from's permissive
 * handling of misplaced padding or non-Base64 characters.
 */
function decodeBase64Strict(value) {
  if (typeof value !== 'string' || value.length === 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null;
  const paddingIndex = value.indexOf('=');
  if (paddingIndex !== -1) {
    const paddingLength = value.length - paddingIndex;
    if (value.length % 4 !== 0) return null;
    if (paddingLength === 1 && paddingIndex % 4 !== 3) return null;
    if (paddingLength === 2 && paddingIndex % 4 !== 2) return null;
  } else if (value.length % 4 === 1) {
    return null;
  }

  const bytes = Buffer.from(value, 'base64');
  if (!bytes.length) return null;
  const canonical = bytes.toString('base64').replace(/=+$/, '');
  if (canonical !== value.replace(/=+$/, '')) return null;
  return bytes;
}

export function isValidBase64Payload(value) {
  return Boolean(decodeBase64Strict(value));
}

function estimateBase64Bytes(value) {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(value.length * 3 / 4) - padding);
}

/**
 * Validate all sampled video frames before either AI provider is called.
 * This catches malformed data URIs, MIME/signature mismatches, oversized frames,
 * repeated/out-of-order timestamps, and timestamps outside the source video.
 */
export function validateVideoFramePayloads(input, durationSeconds, overrides = {}) {
  const maxFrameBytes = Number.isFinite(overrides.maxFrameBytes) ? overrides.maxFrameBytes : 5 * 1024 * 1024;
  const maxTotalBytes = Number.isFinite(overrides.maxTotalBytes) ? overrides.maxTotalBytes : 15 * 1024 * 1024;
  const maxFrameCount = Number.isInteger(overrides.maxFrameCount) ? Math.max(1, Math.min(12, overrides.maxFrameCount)) : 5;
  const maxDimension = Number.isFinite(overrides.maxDimension) ? overrides.maxDimension : 8192;
  const maxPixels = Number.isFinite(overrides.maxPixels) ? overrides.maxPixels : 40_000_000;
  const errors = [];
  const frames = [];

  if (!Number.isFinite(Number(durationSeconds)) || Number(durationSeconds) <= 0 || Number(durationSeconds) >= 60) {
    return { valid: false, totalBytes: 0, frames, errors: [{ code: 'VIDEO_DURATION_UNSUPPORTED' }] };
  }
  if (!Array.isArray(input) || input.length < 1 || input.length > maxFrameCount) {
    return { valid: false, totalBytes: 0, frames, errors: [{ code: 'VIDEO_FRAME_COUNT_INVALID' }] };
  }

  const duration = Number(durationSeconds);
  let totalBytes = 0;
  let previousTimestamp = -1;

  input.forEach((frame, index) => {
    const rawTimestamp = frame?.timestampSeconds;
    const timestamp = Number(rawTimestamp);
    const timestampIsNumber = typeof rawTimestamp === 'number' && Number.isFinite(timestamp);
    if (!timestampIsNumber) {
      errors.push({ code: 'VIDEO_FRAME_TIMESTAMP_INVALID', index: index + 1 });
    } else if (timestamp < 0 || timestamp > duration) {
      errors.push({ code: 'VIDEO_FRAME_TIMESTAMP_OUT_OF_RANGE', index: index + 1 });
    } else if (timestamp <= previousTimestamp) {
      errors.push({ code: 'VIDEO_FRAME_TIMESTAMPS_NOT_INCREASING', index: index + 1 });
    }
    if (timestampIsNumber && timestamp >= 0 && timestamp <= duration) {
      previousTimestamp = timestamp;
    }

    if (typeof frame?.imageDataUri !== 'string') {
      errors.push({ code: 'VIDEO_FRAME_DATA_URI_INVALID', index: index + 1 });
      return;
    }

    const match = frame.imageDataUri.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]*)$/i);
    if (!match) {
      errors.push({ code: 'VIDEO_FRAME_DATA_URI_INVALID', index: index + 1 });
      return;
    }

    const declaredMimeType = match[1].toLowerCase();
    const encoded = match[2];
    if (!encoded || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 === 1) {
      errors.push({ code: 'VIDEO_FRAME_BASE64_INVALID', index: index + 1 });
      return;
    }

    const estimatedBytes = estimateBase64Bytes(encoded);
    if (estimatedBytes > maxFrameBytes) {
      errors.push({ code: 'VIDEO_FRAME_TOO_LARGE', index: index + 1 });
      return;
    }
    if (totalBytes + estimatedBytes > maxTotalBytes) {
      errors.push({ code: 'VIDEO_FRAMES_TOTAL_TOO_LARGE', index: index + 1 });
      return;
    }
    totalBytes += estimatedBytes;

    const bytes = decodeBase64Strict(encoded);
    if (!bytes) {
      errors.push({ code: 'VIDEO_FRAME_BASE64_INVALID', index: index + 1 });
      return;
    }

    const validation = validateImageBuffer(bytes, declaredMimeType, {
      maxBytes: maxFrameBytes,
      maxDimension,
      maxPixels,
    });
    if (!validation.valid) {
      errors.push({ code: validation.errors[0] || 'VIDEO_FRAME_IMAGE_INVALID', index: index + 1 });
      return;
    }

    frames.push({
      timestampSeconds: timestamp,
      mimeType: validation.mimeType,
      format: validation.format,
      width: validation.width,
      height: validation.height,
      byteLength: bytes.length,
    });
  });

  return { valid: errors.length === 0 && frames.length === input.length, totalBytes, frames, errors };
}

