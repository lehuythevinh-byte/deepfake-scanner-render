export interface BoundedRateLimitOptions {
  name: string;
  limit: number;
  windowMs: number;
  maxEntries?: number;
  sweepEvery?: number;
  keySuffix?: (req: any) => string;
  includeRetryAfter?: boolean;
  errorCode?: string;
  message?: (count: number, retryAfterSeconds: number) => string;
  now?: () => number;
}
export type ExpressLikeMiddleware = (req: any, res: any, next: () => void) => void;
export function createBoundedRateLimiter(options: BoundedRateLimitOptions): ExpressLikeMiddleware & { getBucketCount(): number };
export function applySecurityHeaders(req: any, res: any, next: () => void): void;
