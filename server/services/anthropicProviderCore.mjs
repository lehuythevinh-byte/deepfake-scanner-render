const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 10 * 1024 * 1024;
const MAX_DOCUMENT_BASE64_CHARS = 16 * 1024 * 1024;

export function parseAnthropicImageDataUri(imageDataUri) {
  if (typeof imageDataUri !== 'string' || !imageDataUri) return null;
  const match = imageDataUri.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]*={0,2})$/i);
  if (!match) throw new TypeError('ANTHROPIC_IMAGE_DATA_URI_INVALID');
  const mediaType = match[1].toLowerCase();
  const data = match[2];
  if (!SUPPORTED_IMAGE_TYPES.has(mediaType)) throw new TypeError('ANTHROPIC_IMAGE_MEDIA_TYPE_UNSUPPORTED');
  if (!data || data.length % 4 === 1) throw new TypeError('ANTHROPIC_IMAGE_BASE64_INVALID');
  if (data.length > MAX_IMAGE_BASE64_CHARS) throw new RangeError('ANTHROPIC_IMAGE_TOO_LARGE');
  return { type: 'image', source: { type: 'base64', media_type: mediaType, data } };
}

export function parseAnthropicDocumentDataUri(documentDataUri) {
  if (typeof documentDataUri !== 'string' || !documentDataUri) return null;
  const match = documentDataUri.match(/^data:application\/pdf;base64,([A-Za-z0-9+/]*={0,2})$/i);
  if (!match) throw new TypeError('ANTHROPIC_DOCUMENT_DATA_URI_INVALID');
  const data = match[1];
  if (!data || data.length % 4 === 1) throw new TypeError('ANTHROPIC_DOCUMENT_BASE64_INVALID');
  if (data.length > MAX_DOCUMENT_BASE64_CHARS) throw new RangeError('ANTHROPIC_DOCUMENT_TOO_LARGE');
  return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } };
}

export function buildAnthropicRequestBody(options) {
  const model = String(options?.model || '').trim();
  const system = String(options?.systemPrompt || '').trim();
  const messages = Array.isArray(options?.messages) ? options.messages : [];
  const maxTokens = Number(options?.maxOutputTokens ?? 128000);
  const requestedEffort = String(options?.reasoningEffort || 'low');
  const effort = ['low', 'medium', 'high'].includes(requestedEffort) ? requestedEffort : 'low';
  if (!model) throw new TypeError('ANTHROPIC_MODEL_REQUIRED');
  if (!system) throw new TypeError('ANTHROPIC_SYSTEM_PROMPT_REQUIRED');
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 128000) throw new RangeError('ANTHROPIC_MAX_TOKENS_INVALID');
  const normalizedMessages = messages.filter((message) => message && (message.role === 'user' || message.role === 'assistant')).map((message) => ({ role: message.role, content: String(message.content || '') }));
  const lastUserIndex = normalizedMessages.map((message) => message.role).lastIndexOf('user');
  if (lastUserIndex < 0) throw new TypeError('ANTHROPIC_USER_MESSAGE_REQUIRED');
  const imageDataUris = [
    ...(options?.imageDataUri ? [options.imageDataUri] : []),
    ...(Array.isArray(options?.imageDataUris) ? options.imageDataUris : []),
  ].filter((value) => typeof value === 'string' && value.length > 0);
  if (imageDataUris.length > 6) throw new RangeError('ANTHROPIC_TOO_MANY_IMAGES');
  const attachmentBlocks = imageDataUris.map((imageDataUri) => parseAnthropicImageDataUri(imageDataUri));
  if (options?.documentDataUri) {
    attachmentBlocks.push(parseAnthropicDocumentDataUri(options.documentDataUri));
  }
  if (attachmentBlocks.length) {
    const userMessage = normalizedMessages[lastUserIndex];
    normalizedMessages[lastUserIndex] = { ...userMessage, content: [...attachmentBlocks, { type: 'text', text: userMessage.content }] };
  }
  return {
    model,
    max_tokens: maxTokens,
    // The system prompt and response schema are stable across scans of the same task.
    // Cache this prefix for Anthropic's default 5-minute ephemeral window.
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: normalizedMessages,
    stream: true,
    thinking: { type: 'adaptive' },
    output_config: { effort },
  };
}

export async function readAnthropicStream(response) {
  if (!response?.body || typeof response.body.getReader !== 'function') {
    throw new TypeError('ANTHROPIC_STREAM_BODY_MISSING');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = '';
  let dataLines = [];
  let text = '';
  let model = '';
  let stopReason = null;
  const usage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationInputTokens: 0,
    cacheReadInputTokens: 0,
  };

  const dispatch = () => {
    if (!dataLines.length) {
      eventName = '';
      return;
    }
    const raw = dataLines.join('\n');
    dataLines = [];
    if (raw === '[DONE]') {
      eventName = '';
      return;
    }
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new Error('ANTHROPIC_STREAM_INVALID_EVENT');
    }

    if (eventName === 'error' || payload?.type === 'error') {
      const providerError = payload?.error || {};
      const error = new Error(String(providerError.message || 'ANTHROPIC_STREAM_ERROR'));
      error.name = 'AnthropicStreamError';
      error.status = Number(providerError.status) || undefined;
      error.code = String(providerError.type || 'stream_error');
      throw error;
    }
    if (payload?.type === 'message_start' && payload?.message?.model) {
      model = String(payload.message.model);
      const messageUsage = payload.message.usage || {};
      usage.inputTokens = Number(messageUsage.input_tokens) || 0;
      usage.cacheCreationInputTokens = Number(messageUsage.cache_creation_input_tokens) || 0;
      usage.cacheReadInputTokens = Number(messageUsage.cache_read_input_tokens) || 0;
    }
    if (payload?.type === 'content_block_delta' && payload?.delta?.type === 'text_delta') {
      text += String(payload.delta.text || '');
    }
    if (payload?.type === 'message_delta') {
      if (payload?.delta?.stop_reason) stopReason = String(payload.delta.stop_reason);
      const messageUsage = payload.usage || {};
      usage.outputTokens = Number(messageUsage.output_tokens) || usage.outputTokens;
    }
    eventName = '';
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line) {
          dispatch();
        } else if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
    }
    buffer += decoder.decode();
    if (buffer) {
      if (buffer.startsWith('event:')) eventName = buffer.slice(6).trim();
      else if (buffer.startsWith('data:')) dataLines.push(buffer.slice(5).trimStart());
    }
    dispatch();
  } finally {
    try { reader.releaseLock(); } catch { /* stream already closed */ }
  }

  return { text: text.trim(), model, stopReason, usage };
}

export function extractAnthropicResponseText(payload) {
  if (!Array.isArray(payload?.content)) return '';
  return payload.content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n').trim();
}