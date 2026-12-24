export interface AnthropicImageBlock {
  type: 'image';
  source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'; data: string };
}
export function parseAnthropicImageDataUri(imageDataUri: string): AnthropicImageBlock | null;
export interface AnthropicDocumentBlock {
  type: 'document';
  source: { type: 'base64'; media_type: 'application/pdf'; data: string };
}
export function parseAnthropicDocumentDataUri(documentDataUri: string): AnthropicDocumentBlock | null;
export function buildAnthropicRequestBody(options: {
  model: string; systemPrompt: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  imageDataUri?: string; imageDataUris?: string[]; documentDataUri?: string; maxOutputTokens?: number; temperature?: number; reasoningEffort?: 'low' | 'medium' | 'high';
}): {
  model: string; max_tokens: number; system: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string | Array<AnthropicImageBlock | AnthropicDocumentBlock | { type: 'text'; text: string }> }>;
  stream: true;
  thinking: { type: 'adaptive' };
  output_config: { effort: 'low' | 'medium' | 'high' };
};
export function readAnthropicStream(response: Response): Promise<{ text: string; model: string; stopReason: string | null }>;
export function extractAnthropicResponseText(payload: unknown): string;