import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAnthropicImageDataUri, buildAnthropicRequestBody, extractAnthropicResponseText, readAnthropicStream } from '../server/services/anthropicProviderCore.mjs';

test('builds a Messages API request with system separated from conversation turns', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5', systemPrompt: 'Return valid JSON.',
    messages: [
      { role: 'system', content: 'Do not duplicate.' },
      { role: 'user', content: 'Analyze this content.' },
      { role: 'assistant', content: 'Previous response.' },
      { role: 'user', content: 'Now return the report.' },
    ],
    maxOutputTokens: 3500, temperature: 0.1, reasoningEffort: 'medium',
  });
  assert.equal(body.model, 'claude-sonnet-5');
  assert.deepEqual(body.system, [{
    type: 'text',
    text: 'Return valid JSON.',
    cache_control: { type: 'ephemeral' },
  }]);
  assert.equal(body.messages.length, 3);
  assert.deepEqual(body.messages.map((message) => message.role), ['user', 'assistant', 'user']);
  assert.equal(body.max_tokens, 3500);
  assert.equal(Object.hasOwn(body, 'temperature'), false);
  assert.equal(body.stream, true);
  assert.deepEqual(body.thinking, { type: 'adaptive' });
  assert.deepEqual(body.output_config, { effort: 'medium' });
});

test('defaults to the full Claude Sonnet 5 output allowance when no feature cap is supplied', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5',
    systemPrompt: 'Return the complete result.',
    messages: [{ role: 'user', content: 'Analyze this input.' }],
  });
  assert.equal(body.max_tokens, 128000);
});

test('supports high adaptive thinking effort for image-forensics requests', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5-5',
    systemPrompt: 'Perform careful image forensics.',
    messages: [{ role: 'user', content: 'Inspect the image.' }],
    maxOutputTokens: 16000,
    reasoningEffort: 'high',
  });
  assert.equal(body.max_tokens, 16000);
  assert.deepEqual(body.thinking, { type: 'adaptive' });
  assert.deepEqual(body.output_config, { effort: 'high' });
});

test('attaches a supported base64 image to the last user turn before its text', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5', systemPrompt: 'Analyze.',
    messages: [{ role: 'user', content: 'Inspect the image.' }],
    imageDataUri: 'data:image/jpeg;base64,aGVsbG8=',
  });
  const blocks = body.messages[0].content;
  assert.equal(blocks[0].type, 'image');
  assert.deepEqual(blocks[0].source, { type: 'base64', media_type: 'image/jpeg', data: 'aGVsbG8=' });
  assert.deepEqual(blocks[1], { type: 'text', text: 'Inspect the image.' });
});

test('attaches multiple timestamped video frames to the last Claude user turn', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5-5',
    systemPrompt: 'Analyze the video frames.',
    messages: [{ role: 'user', content: 'Inspect frames at 1s and 3s.' }],
    imageDataUris: [
      'data:image/jpeg;base64,YWJj',
      'data:image/webp;base64,ZGVm',
    ],
    maxOutputTokens: 16000,
  });
  const blocks = body.messages[0].content;
  assert.equal(blocks.length, 3);
  assert.deepEqual(blocks[0].source, { type: 'base64', media_type: 'image/jpeg', data: 'YWJj' });
  assert.deepEqual(blocks[1].source, { type: 'base64', media_type: 'image/webp', data: 'ZGVm' });
  assert.deepEqual(blocks[2], { type: 'text', text: 'Inspect frames at 1s and 3s.' });
});

test('validates image MIME type and data URI structure', () => {
  assert.equal(parseAnthropicImageDataUri('data:image/png;base64,YWJj').source.media_type, 'image/png');
  assert.throws(() => parseAnthropicImageDataUri('data:image/svg+xml;base64,PHN2Zz4='), /MEDIA_TYPE_UNSUPPORTED/);
  assert.throws(() => parseAnthropicImageDataUri('not-a-data-uri'), /DATA_URI_INVALID/);
  assert.throws(() => parseAnthropicImageDataUri('data:image/png;base64,='), /BASE64_INVALID/);
});

test('accepts images up to 10 MB and rejects larger Claude API image payloads', () => {
  const allowed = 'A'.repeat(10 * 1024 * 1024);
  assert.equal(parseAnthropicImageDataUri('data:image/png;base64,' + allowed).source.data.length, allowed.length);
  const tooLarge = 'A'.repeat(10 * 1024 * 1024 + 4);
  assert.throws(() => parseAnthropicImageDataUri('data:image/png;base64,' + tooLarge), /IMAGE_TOO_LARGE/);
});

test('bounds output tokens and requires a user message', () => {
  assert.throws(() => buildAnthropicRequestBody({ model: 'claude-sonnet-5', systemPrompt: 'System', messages: [] }), /USER_MESSAGE_REQUIRED/);
  assert.throws(() => buildAnthropicRequestBody({ model: 'claude-sonnet-5', systemPrompt: 'System', messages: [{ role: 'user', content: 'Hi' }], maxOutputTokens: 0 }), /MAX_TOKENS_INVALID/);
});

test('extracts only text blocks from a Messages API response', () => {
  assert.equal(extractAnthropicResponseText({ content: [
    { type: 'thinking', thinking: 'hidden' },
    { type: 'text', text: '{"success":' },
    { type: 'tool_use', name: 'tool' },
    { type: 'text', text: 'true}' },
  ] }), '{"success":\ntrue}');
  assert.equal(extractAnthropicResponseText({ content: [] }), '');
});

test('reads Anthropic SSE text deltas and captures model/stop reason', async () => {
  const frames = [
    'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-sonnet-5","usage":{"input_tokens":1200,"cache_creation_input_tokens":1200,"cache_read_input_tokens":0}}}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"{\\\"ok\\\":"}}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"true}"}}\n\n',
    'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":42}}\n\n',
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
  ];
  const stream = new ReadableStream({
    start(controller) {
      for (const frame of frames) controller.enqueue(new TextEncoder().encode(frame));
      controller.close();
    },
  });
  const parsed = await readAnthropicStream({ body: stream });
  assert.equal(parsed.text, '{"ok":true}');
  assert.equal(parsed.model, 'claude-sonnet-5');
  assert.equal(parsed.stopReason, 'end_turn');
  assert.deepEqual(parsed.usage, {
    inputTokens: 1200,
    outputTokens: 42,
    cacheCreationInputTokens: 1200,
    cacheReadInputTokens: 0,
  });
});

test('turns Anthropic streaming error events into a safe error object', async () => {
  const frame = 'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded","status":529}}\n\n';
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(frame));
      controller.close();
    },
  });
  await assert.rejects(() => readAnthropicStream({ body: stream }), (error) => {
    assert.equal(error.name, 'AnthropicStreamError');
    assert.equal(error.status, 529);
    assert.equal(error.code, 'overloaded_error');
    return true;
  });
});


test('attaches a validated PDF document block to the last Claude user turn', async () => {
  const { parseAnthropicDocumentDataUri } = await import('../server/services/anthropicProviderCore.mjs');
  const parsed = parseAnthropicDocumentDataUri('data:application/pdf;base64,JVBERi0xLjQK');
  assert.equal(parsed.type, 'document');
  assert.equal(parsed.source.media_type, 'application/pdf');
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5-5',
    systemPrompt: 'Review this PDF safely.',
    messages: [{ role: 'user', content: 'Analyze the document.' }],
    documentDataUri: 'data:application/pdf;base64,JVBERi0xLjQK',
  });
  assert.equal(body.messages[0].content[0].type, 'document');
  assert.deepEqual(body.messages[0].content[1], { type: 'text', text: 'Analyze the document.' });
  assert.throws(() => parseAnthropicDocumentDataUri('data:application/octet-stream;base64,AA=='), /DOCUMENT_DATA_URI_INVALID/);
  assert.throws(() => parseAnthropicDocumentDataUri('data:application/pdf;base64,'), /DOCUMENT_BASE64_INVALID/);
});
