const finiteTimestamp = (value) => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const validScore = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : null;
};
const closestWithin = (items, timestamp, tolerance) => {
  if (timestamp === null) return null;
  let best = null;
  let bestDelta = Infinity;
  for (const item of items) {
    if (item.timestampSeconds === null) continue;
    const delta = Math.abs(item.timestampSeconds - timestamp);
    if (delta <= tolerance && delta < bestDelta) {
      best = item;
      bestDelta = delta;
    }
  }
  return best;
};

/**
 * Prepare provider evidence for honest presentation without changing detector outputs.
 * Claude's selected sample frames, Claude's narrative, and Sightengine's detector frames
 * remain separate sources and are only associated when timestamps are close enough.
 */
export function buildVideoEvidencePresentation(options = {}) {
  const durationValue = finiteTimestamp(options.durationSeconds);
  const durationSeconds = durationValue !== null && durationValue > 0 ? durationValue : null;
  const toleranceValue = Number(options.matchToleranceSeconds);
  const matchToleranceSeconds = Number.isFinite(toleranceValue) && toleranceValue >= 0
    ? Math.min(3, toleranceValue)
    : 0.75;

  const detectorFrames = (Array.isArray(options.detectorFrames) ? options.detectorFrames : [])
    .slice(0, 600)
    .map((frame, index) => ({
      frameIndex: frame?.frameIndex !== null && frame?.frameIndex !== undefined
        && Number.isInteger(Number(frame.frameIndex)) && Number(frame.frameIndex) >= 0
        ? Number(frame.frameIndex) : index,
      timestampSeconds: finiteTimestamp(frame?.timestampSeconds),
      aiGeneratedScore: validScore(frame?.aiGeneratedScore),
      deepfakeScore: validScore(frame?.deepfakeScore),
      generatorScores: (Array.isArray(frame?.generatorScores) ? frame.generatorScores : [])
        .slice(0, 5)
        .map((item) => ({
          generator: typeof item?.generator === 'string' ? item.generator.slice(0, 80) : '',
          score: validScore(item?.score),
        }))
        .filter((item) => item.generator || item.score !== null),
    }))
    .sort((a, b) => {
      if (a.timestampSeconds === null && b.timestampSeconds === null) return a.frameIndex - b.frameIndex;
      if (a.timestampSeconds === null) return 1;
      if (b.timestampSeconds === null) return -1;
      return a.timestampSeconds - b.timestampSeconds || a.frameIndex - b.frameIndex;
    });

  const claudeAnalyses = (Array.isArray(options.claudeAnalyses) ? options.claudeAnalyses : [])
    .slice(0, 30)
    .map((analysis) => ({
      timestampSeconds: finiteTimestamp(analysis?.timestampSeconds),
      summary: typeof analysis?.summary === 'string' ? analysis.summary.slice(0, 1400) : '',
      visualChanges: (Array.isArray(analysis?.visualChanges) ? analysis.visualChanges : [])
        .filter((value) => typeof value === 'string' && value.trim())
        .slice(0, 8)
        .map((value) => value.slice(0, 500)),
      confidenceLevel: ['low', 'medium', 'high'].includes(String(analysis?.confidenceLevel))
        ? String(analysis.confidenceLevel) : 'low',
      evidenceSource: 'claude_visual_review',
    }))
    .filter((analysis) => analysis.timestampSeconds !== null && (analysis.summary || analysis.visualChanges.length))
    .sort((a, b) => a.timestampSeconds - b.timestampSeconds);

  const matchableDetectorFrames = detectorFrames.filter((frame) =>
    frame.timestampSeconds !== null && (durationSeconds === null || frame.timestampSeconds <= durationSeconds + 0.25));

  const samples = (Array.isArray(options.sampledFrames) ? options.sampledFrames : [])
    .slice(0, 12)
    .map((sample, index) => {
      const timestampSeconds = finiteTimestamp(sample?.timestampSeconds);
      return {
        ...sample,
        sampleIndex: index,
        timestampSeconds,
        claudeAnalysis: closestWithin(claudeAnalyses, timestampSeconds, matchToleranceSeconds),
        nearestDetectorFrame: closestWithin(matchableDetectorFrames, timestampSeconds, matchToleranceSeconds),
      };
    });

  const timestampedDetectorFrames = detectorFrames.filter((frame) =>
    frame.timestampSeconds !== null && (durationSeconds === null || frame.timestampSeconds <= durationSeconds + 0.25));
  const outOfRangeTimestampFrameCount = detectorFrames.filter((frame) =>
    frame.timestampSeconds !== null && durationSeconds !== null && frame.timestampSeconds > durationSeconds + 0.25).length;
  const scoredAiFrames = detectorFrames.filter((frame) => frame.aiGeneratedScore !== null);
  const scoredDeepfakeFrames = detectorFrames.filter((frame) => frame.deepfakeScore !== null);
  const fullyScoredFrames = detectorFrames.filter((frame) =>
    frame.aiGeneratedScore !== null && frame.deepfakeScore !== null);
  const reviewFrames = detectorFrames.filter((frame) =>
    (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.5)
    || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.5));
  const strongFrames = detectorFrames.filter((frame) =>
    (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.8)
    || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.8));

  return {
    durationSeconds,
    samples,
    claudeAnalyses,
    detectorFrames,
    timelineFrames: timestampedDetectorFrames,
    metrics: {
      claudeSampleCount: samples.length,
      claudeNarrativeCount: samples.filter((sample) => sample.claudeAnalysis !== null).length,
      detectorFrameCount: detectorFrames.length,
      timestampedDetectorFrameCount: timestampedDetectorFrames.length,
      outOfRangeTimestampFrameCount,
      aiScoredFrameCount: scoredAiFrames.length,
      deepfakeScoredFrameCount: scoredDeepfakeFrames.length,
      fullyScoredFrameCount: fullyScoredFrames.length,
      reviewFrameCount: reviewFrames.length,
      strongFrameCount: strongFrames.length,
    },
  };
}
