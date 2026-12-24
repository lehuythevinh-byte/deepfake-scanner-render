const API_BASE = 'https://app.resemble.ai/api/v2';
const DEFAULT_AUDIO_TIMEOUT_MS = 65000;
const DEFAULT_PDF_TIMEOUT_MS = 20000;

export function hasResembleCredentials(env = process.env) {
  const key = String(env.RESEMBLE_API_KEY || '').trim();
  return Boolean(key && !/^(?:MY_|YOUR_|PASTE_)/i.test(key));
}

function safeFileName(value, fallback) {
  const cleaned = String(value || fallback).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || fallback;
}

async function readJson(response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== 'object' || Array.isArray(payload) || payload.success === false) {
    const error = new Error('RESEMBLE_DETECT_REQUEST_FAILED');
    error.status = response.status || 502;
    error.code = response.status === 401 || response.status === 403 ? 'RESEMBLE_AUTH_OR_ACCESS_REJECTED'
      : response.status === 429 ? 'RESEMBLE_RATE_LIMITED'
        : response.status >= 500 ? 'RESEMBLE_PROVIDER_UNAVAILABLE'
          : 'RESEMBLE_INVALID_RESPONSE';
    throw error;
  }
  if (!payload.item || typeof payload.item !== 'object' || Array.isArray(payload.item)) {
    const error = new Error('RESEMBLE_INVALID_RESPONSE');
    error.status = 502;
    error.code = 'RESEMBLE_INVALID_RESPONSE';
    throw error;
  }
  return payload.item;
}

/**
 * Submit one file directly to Resemble Detect.
 * Audio uses the documented synchronous wait preference; PDF is always async.
 * Raw provider URLs and filenames are never returned by this adapter.
 */
export async function submitResembleDetection(options = {}) {
  const apiKey = String(options.apiKey ?? process.env.RESEMBLE_API_KEY ?? '').trim();
  if (!apiKey || /^(?:MY_|YOUR_|PASTE_)/i.test(apiKey)) {
    const error = new Error('RESEMBLE_NOT_CONFIGURED');
    error.status = 503;
    error.code = 'RESEMBLE_NOT_CONFIGURED';
    throw error;
  }
  const buffer = options.buffer;
  const mediaType = options.mediaType;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new TypeError('RESEMBLE_MEDIA_EMPTY');
  if (!['audio', 'pdf'].includes(mediaType)) throw new TypeError('RESEMBLE_MEDIA_TYPE_UNSUPPORTED');

  const form = new FormData();
  const fileName = safeFileName(options.fileName, mediaType === 'audio' ? 'audio-upload.bin' : 'document.pdf');
  form.append('file', new Blob([new Uint8Array(buffer)], { type: options.mimeType || 'application/octet-stream' }), fileName);
  if (mediaType === 'audio') {
    form.append('frame_length', '4');
    if (String(process.env.RESEMBLE_AUDIO_SOURCE_TRACING_ENABLED || '').toLowerCase() === 'true') {
      form.append('audio_source_tracing', 'true');
    }
    if (String(process.env.RESEMBLE_WATERMARK_ENABLED || '').toLowerCase() === 'true') {
      form.append('detect_watermark', 'true');
    }
  } else {
    form.append('pdf_max_images', '12');
    if (Number.isInteger(options.pageCountEstimate) && options.pageCountEstimate > 20) {
      form.append('pdf_pages', '1-20');
    }
  }
  if (String(process.env.RESEMBLE_ZERO_RETENTION_MODE || '').toLowerCase() === 'true') {
    // Resemble documents this option as Enterprise-only; configure it only after confirming the plan.
    form.append('zero_retention_mode', 'true');
  }

  const timeoutMs = mediaType === 'audio' ? DEFAULT_AUDIO_TIMEOUT_MS : DEFAULT_PDF_TIMEOUT_MS;
  const headers = { Authorization: 'Bearer ' + apiKey, accept: 'application/json' };
  if (mediaType === 'audio') headers.Prefer = 'wait';
  const response = await (options.fetchImpl || fetch)(API_BASE + '/detect', {
    method: 'POST',
    headers,
    body: form,
    signal: AbortSignal.timeout(options.timeoutMs || timeoutMs),
  });
  return {
    item: await readJson(response),
    httpStatus: response.status,
  };
}

export async function getResembleDetection(options = {}) {
  const apiKey = String(options.apiKey ?? process.env.RESEMBLE_API_KEY ?? '').trim();
  const uuid = String(options.uuid || '');
  if (!apiKey || /^(?:MY_|YOUR_|PASTE_)/i.test(apiKey)) {
    const error = new Error('RESEMBLE_NOT_CONFIGURED');
    error.status = 503;
    error.code = 'RESEMBLE_NOT_CONFIGURED';
    throw error;
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)) throw new TypeError('RESEMBLE_DETECTION_ID_INVALID');
  const response = await (options.fetchImpl || fetch)(API_BASE + '/detect/' + encodeURIComponent(uuid), {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + apiKey, accept: 'application/json' },
    signal: AbortSignal.timeout(options.timeoutMs || 12000),
  });
  return {
    item: await readJson(response),
    httpStatus: response.status,
  };
}
