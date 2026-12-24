export function hasResembleCredentials(env?: NodeJS.ProcessEnv): boolean;
export function submitResembleDetection(options: {
  apiKey?: string; buffer: Buffer; mediaType: 'audio' | 'pdf'; mimeType: string;
  fileName: string; pageCountEstimate?: number; timeoutMs?: number; fetchImpl?: typeof fetch;
}): Promise<{ item: any; httpStatus: number }>;
export function getResembleDetection(options: {
  apiKey?: string; uuid: string; timeoutMs?: number; fetchImpl?: typeof fetch;
}): Promise<{ item: any; httpStatus: number }>;
