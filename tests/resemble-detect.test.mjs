import test from 'node:test';
import assert from 'node:assert/strict';
import { hasResembleCredentials, submitResembleDetection, getResembleDetection } from '../server/services/resembleDetect.mjs';

const response = (status, item) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ success: status >= 200 && status < 300, item }),
});

test('Resemble credentials reject missing and placeholder values', () => {
  assert.equal(hasResembleCredentials({}), false);
  assert.equal(hasResembleCredentials({ RESEMBLE_API_KEY: 'YOUR_RESEMBLE_KEY' }), false);
  assert.equal(hasResembleCredentials({ RESEMBLE_API_KEY: 'test-secret-value' }), true);
});

test('audio submission uses documented wait preference and frame length without leaking filename', async () => {
  let request;
  const result = await submitResembleDetection({
    apiKey: 'test-key',
    buffer: Buffer.from('ID3\x04\x00\x00\x00abc'),
    mimeType: 'audio/mpeg',
    mediaType: 'audio',
    fileName: 'audio-upload.mp3',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, { status: 'completed', metrics: { label: 'fake' } });
    },
  });
  assert.equal(request.url, 'https://app.resemble.ai/api/v2/detect');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
  assert.equal(request.options.headers.Prefer, 'wait');
  assert.equal(request.options.body.get('frame_length'), '4');
  assert.equal(request.options.body.get('file').name, 'audio-upload.mp3');
  assert.equal(request.options.headers['Content-Type'], undefined);
  assert.equal(result.item.status, 'completed');
});

test('PDF submission is asynchronous and asks provider to cap embedded images', async () => {
  let request;
  await submitResembleDetection({
    apiKey: 'test-key',
    buffer: Buffer.from('%PDF-1.7\n%%EOF'),
    mimeType: 'application/pdf',
    mediaType: 'pdf',
    fileName: 'document.pdf',
    pageCountEstimate: 30,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, { status: 'processing', uuid: '12345678-abcd-1234-abcd-123456789012' });
    },
  });
  assert.equal(request.options.headers.Prefer, undefined);
  assert.equal(request.options.body.get('pdf_max_images'), '12');
  assert.equal(request.options.body.get('pdf_pages'), '1-20');
});

test('PDF status polling validates UUID and performs authenticated GET', async () => {
  let request;
  const result = await getResembleDetection({
    apiKey: 'test-key',
    uuid: '12345678-abcd-1234-abcd-123456789012',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, { status: 'completed', document: { fake_count: 1 } });
    },
  });
  assert.equal(request.url, 'https://app.resemble.ai/api/v2/detect/12345678-abcd-1234-abcd-123456789012');
  assert.equal(request.options.method, 'GET');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
  assert.equal(result.item.document.fake_count, 1);
  await assert.rejects(() => getResembleDetection({
    apiKey: 'test-key', uuid: 'not-a-valid-id',
    fetchImpl: async () => response(200, {}),
  }), /DETECTION_ID_INVALID/);
});

test('provider HTTP errors become safe typed errors', async () => {
  await assert.rejects(() => submitResembleDetection({
    apiKey: 'test-key',
    buffer: Buffer.from('ID3\x04\x00\x00\x00abc'),
    mimeType: 'audio/mpeg', mediaType: 'audio', fileName: 'audio-upload.mp3',
    fetchImpl: async () => response(429, {}),
  }), (error) => error.code === 'RESEMBLE_RATE_LIMITED' && error.status === 429);
});
