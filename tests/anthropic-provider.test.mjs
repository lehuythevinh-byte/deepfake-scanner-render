import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAnthropicImageDataUri, buildAnthropicRequestBody, extractAnthropicResponseText } from '../server/services/anthropicProviderCore.mjs';

test('builds a Messages API request with system separated from conversation turns', () => {
  const body = buildAnthropicRequestBody({
    model: 'claude-sonnet-5', systemPrompt: 'Return valid JSON.',
    messages: [
      { role: 'system', content: 'Do not duplicate.' },
      { role: 'user', content: 'Analyze this content.' },
      { role: 'assistant', content: 'Previous response.' },
      { role: 'user', content: 'Now return the report.' },
    ],
    maxOutputTokens: 3500, temperature: 0.1,
  });
  assert.equal(body.model, 'claude-sonnet-5');
  assert.equal(body.system, 'Return valid JSON.');
  assert.equal(body.messages.length, 3);
  assert.deepEqual(body.messages.map((message) => message.role), ['user', 'assistant', 'user']);
  assert.equal(body.max_tokens, 3500);
  assert.equal(Object.hasOwn(body, 'temperature'), false);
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