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
export function buildVideoEvidencePresentation(options?: {
  durationSeconds?: number | string | null;
  sampledFrames?: VideoEvidenceFrameInput[];
  claudeAnalyses?: VideoEvidenceAnalysisInput[];
  detectorFrames?: VideoEvidenceDetectorFrameInput[];
  matchToleranceSeconds?: number;
}): {
  durationSeconds: number | null;
  samples: Array<VideoEvidenceFrameInput & {
    sampleIndex: number;
    timestampSeconds: number | null;
    claudeAnalysis: (VideoEvidenceAnalysisInput & { evidenceSource: string }) | null;
    nearestDetectorFrame: (VideoEvidenceDetectorFrameInput & { frameIndex: number; aiGeneratedScore: number | null; deepfakeScore: number | null }) | null;
  }>;
  claudeAnalyses: Array<VideoEvidenceAnalysisInput & { evidenceSource: string; timestampSeconds: number }>;
  detectorFrames: Array<{ frameIndex: number; timestampSeconds: number | null; aiGeneratedScore: number | null; deepfakeScore: number | null; generatorScores: Array<{generator: string;score:number|null}> }>;
  timelineFrames: Array<{ frameIndex: number; timestampSeconds: number; aiGeneratedScore: number | null; deepfakeScore: number | null; generatorScores: Array<{generator: string;score:number|null}> }>;
  metrics: {
    claudeSampleCount: number; claudeNarrativeCount: number; detectorFrameCount: number;
    timestampedDetectorFrameCount: number; outOfRangeTimestampFrameCount: number; aiScoredFrameCount: number; deepfakeScoredFrameCount: number;
    fullyScoredFrameCount: number; reviewFrameCount: number; strongFrameCount: number;
  };
};
