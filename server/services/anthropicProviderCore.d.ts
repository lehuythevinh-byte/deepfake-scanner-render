export interface AnthropicImageBlock {
  type: 'image';
  source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'; data: string };
}
export function parseAnthropicImageDataUri(imageDataUri: string): AnthropicImageBlock | null;
export function buildAnthropicRequestBody(options: {
  model: string; systemPrompt: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  imageDataUri?: string; maxOutputTokens?: number; temperature?: number;
}): {
  model: string; max_tokens: number; system: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string | Array<AnthropicImageBlock | { type: 'text'; text: string }> }>;
  temperature?: number;
};
export function extractAnthropicResponseText(payload: unknown): string;