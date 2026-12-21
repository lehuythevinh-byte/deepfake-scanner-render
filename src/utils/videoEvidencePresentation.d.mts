export interface VideoEvidenceFrameInput {
  timestampSeconds?: number | string | null;
  previewUrl?: string;
  [key: string]: unknown;
}
export interface VideoEvidenceAnalysisInput {
  timestampSeconds?: number | string | null;
  summary?: string;
  visualChanges?: string[];
  confidenceLevel?: 'low' | 'medium' | 'high' | string;
}
export interface VideoEvidenceDetectorFrameInput {
  frameIndex?: number;
  timestampSeconds?: number | string | null;
  aiGeneratedScore?: number | null;
  deepfakeScore?: number | null;
  generatorScores?: Array<{ generator?: string; score?: number | null }>;
}
export interface NormalizedVideoDetectorFrame {
  frameIndex: number;
  timestampSeconds: number | null;
  aiGeneratedScore: number | null;
  deepfakeScore: number | null;
  generatorScores: Array<{ generator: string; score: number | null }>;
}
export interface PresentedVideoSample extends VideoEvidenceFrameInput {
  sampleIndex: number;
  timestampSeconds: number | null;
  claudeAnalysis: (VideoEvidenceAnalysisInput & { timestampSeconds: number; evidenceSource: string }) | null;
  nearestDetectorFrame: NormalizedVideoDetectorFrame | null;
}
export interface VideoEvidencePresentation {
  durationSeconds: number | null;
  samples: PresentedVideoSample[];
  claudeAnalyses: Array<VideoEvidenceAnalysisInput & { timestampSeconds: number; evidenceSource: string; visualChanges: string[]; summary: string; confidenceLevel: string }>;
  detectorFrames: NormalizedVideoDetectorFrame[];
  timelineFrames: Array<NormalizedVideoDetectorFrame & { timestampSeconds: number }>;
  metrics: {
    claudeSampleCount: number;
    claudeNarrativeCount: number;
    detectorFrameCount: number;
    timestampedDetectorFrameCount: number;
    outOfRangeTimestampFrameCount: number;
    aiScoredFrameCount: number;
    deepfakeScoredFrameCount: number;
    fullyScoredFrameCount: number;
    reviewFrameCount: number;
    strongFrameCount: number;
  };
}
export function buildVideoEvidencePresentation(options?: {
  durationSeconds?: number | string | null;
  sampledFrames?: VideoEvidenceFrameInput[];
  claudeAnalyses?: VideoEvidenceAnalysisInput[];
  detectorFrames?: VideoEvidenceDetectorFrameInput[];
  matchToleranceSeconds?: number;
}): VideoEvidencePresentation;
