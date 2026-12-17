export interface SightengineScore { generator: string; score: number; }
export interface SightengineImageResult {
  status: 'completed'; requestId: string; operations: number | null;
  aiGeneratedScore: number | null; deepfakeScore: number | null; generatorScores: SightengineScore[];
}
export interface SightengineVideoFrame {
  frameIndex: number; timestampSeconds: number | null;
  aiGeneratedScore: number | null; deepfakeScore: number | null; generatorScores: SightengineScore[];
}
export interface SightengineVideoResult {
  status: 'completed'; requestId: string; operations: number | null; frames: SightengineVideoFrame[];
  summary: {
    aiGenerated: { max: number | null; average: number | null; sampledFrames: number };
    deepfake: { max: number | null; average: number | null; sampledFrames: number };
  };
}
export function hasSightengineCredentials(env?: Record<string, string | undefined>): boolean;
export function normalizeSightengineImageResponse(payload: any): SightengineImageResult;
export function normalizeSightengineVideoResponse(payload: any): SightengineVideoResult;
export function analyzeSightengineImage(options: { buffer: Buffer; mimeType: string; fileName?: string; timeoutMs?: number }): Promise<SightengineImageResult>;
export function analyzeSightengineVideo(options: { buffer: Buffer; mimeType: string; fileName?: string; intervalSeconds?: number; timeoutMs?: number }): Promise<SightengineVideoResult>;
export function buildForensicComparison(sightengine: any, claude: { status?: string; model?: string | null; assessment?: string; summary?: string }): any;
