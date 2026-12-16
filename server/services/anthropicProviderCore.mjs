const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 5 * 1024 * 1024;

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

export function buildAnthropicRequestBody(options) {
  const model = String(options?.model || '').trim();
  const system = String(options?.systemPrompt || '').trim();
  const messages = Array.isArray(options?.messages) ? options.messages : [];
  const maxTokens = Number(options?.maxOutputTokens ?? 2500);
  if (!model) throw new TypeError('ANTHROPIC_MODEL_REQUIRED');
  if (!system) throw new TypeError('ANTHROPIC_SYSTEM_PROMPT_REQUIRED');
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 128000) throw new RangeError('ANTHROPIC_MAX_TOKENS_INVALID');
  const normalizedMessages = messages.filter((message) => message && (message.role === 'user' || message.role === 'assistant')).map((message) => ({ role: message.role, content: String(message.content || '') }));
  const lastUserIndex = normalizedMessages.map((message) => message.role).lastIndexOf('user');
  if (lastUserIndex < 0) throw new TypeError('ANTHROPIC_USER_MESSAGE_REQUIRED');
  if (options?.imageDataUri) {
    const imageBlock = parseAnthropicImageDataUri(options.imageDataUri);
    const userMessage = normalizedMessages[lastUserIndex];
    normalizedMessages[lastUserIndex] = { ...userMessage, content: [imageBlock, { type: 'text', text: userMessage.content }] };
  }
  return { model, max_tokens: maxTokens, system, messages: normalizedMessages, ...(Number.isFinite(options?.temperature) ? { temperature: Math.min(1, Math.max(0, Number(options.temperature))) } : {}) };
}

export function extractAnthropicResponseText(payload) {
  if (!Array.isArray(payload?.content)) return '';
  return payload.content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n').trim();
}