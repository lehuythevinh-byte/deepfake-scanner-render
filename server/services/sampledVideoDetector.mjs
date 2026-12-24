const score = (value) => typeof value === 'number'
  && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;

function buildRanges(frames, threshold) {
  const ranges = [];
  for (const frame of frames) {
    const signal = (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= threshold)
      || (frame.deepfakeScore !== null && frame.deepfakeScore >= threshold);
    if (!signal) continue;
    const at = frame.timestampSeconds;
    const last = ranges[ranges.length - 1];
    if (at !== null && last && last.endSeconds !== null && at > last.endSeconds && at - last.endSeconds <= 1.5) {
      last.endSeconds = at;
      last.frameCount += 1;
      last.peakAiGeneratedScore = Math.max(last.peakAiGeneratedScore ?? 0, frame.aiGeneratedScore ?? 0);
      last.peakDeepfakeScore = Math.max(last.peakDeepfakeScore ?? 0, frame.deepfakeScore ?? 0);
    } else {
      ranges.push({ startSeconds: at, endSeconds: at, frameCount: 1,
        peakAiGeneratedScore: frame.aiGeneratedScore, peakDeepfakeScore: frame.deepfakeScore });
    }
  }
  return ranges.slice(0, 12);
}

/** Combine real per-frame Sightengine image responses into a sparse, timestamped video detector result. */
export function buildSampledVideoDetectorResult(samples, outcomes) {
  const inputSamples = Array.isArray(samples) ? samples.slice(0, 12) : [];
  const results = Array.isArray(outcomes) ? outcomes : [];
  const frames = inputSamples.map((sample, index) => {
    const outcome = results[index];
    const value = outcome?.status === 'completed' ? outcome : null;
    return {
      frameIndex: index,
      timestampSeconds: typeof sample?.timestampSeconds === 'number'
        && Number.isFinite(sample.timestampSeconds)
        && sample.timestampSeconds >= 0 && sample.timestampSeconds <= 600
        ? sample.timestampSeconds : null,
      aiGeneratedScore: score(value?.aiGeneratedScore),
      deepfakeScore: score(value?.deepfakeScore),
      generatorScores: Array.isArray(value?.generatorScores) ? value.generatorScores.slice(0, 5).map((item) => ({
        generator: String(item?.generator || '').slice(0, 80), score: score(item?.score),
      })) : [],
      providerStatus: ['completed', 'failed', 'unavailable', 'not_configured', 'partial'].includes(outcome?.status)
        ? outcome.status : 'unavailable',
      requestId: String(outcome?.requestId || '').slice(0, 100) || null,
    };
  });
  const ai = frames.map((frame) => frame.aiGeneratedScore).filter((value) => value !== null);
  const deepfake = frames.map((frame) => frame.deepfakeScore).filter((value) => value !== null);
  const completedCount = frames.filter((frame) => frame.providerStatus === 'completed'
    && (frame.aiGeneratedScore !== null || frame.deepfakeScore !== null)).length;
  const reviewFrameCount = frames.filter((frame) =>
    (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.5)
    || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.5)).length;
  const highSignalFrameCount = frames.filter((frame) =>
    (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.8)
    || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.8)).length;
  const requestIds = frames.map((frame) => frame.requestId).filter(Boolean);
  const sum = (values) => values.length ? values.reduce((total, value) => total + value, 0) : null;
  // Keep frame order/index untouched for evidence overlays, but build timeline
  // ranges from timestamps in chronological order.
  const orderedFrames = [...frames].sort((left, right) => {
    if (left.timestampSeconds === null) return right.timestampSeconds === null ? left.frameIndex - right.frameIndex : 1;
    if (right.timestampSeconds === null) return -1;
    return left.timestampSeconds - right.timestampSeconds || left.frameIndex - right.frameIndex;
  });
  const reviewRanges = buildRanges(orderedFrames, 0.5);
  return {
    status: completedCount > 0 ? 'completed' : results.some((item) => item?.status === 'failed') ? 'failed' : 'unavailable',
    summary: {
      aiGenerated: { max: ai.length ? Math.max(...ai) : null, min: ai.length ? Math.min(...ai) : null, count: ai.length,
        average: ai.length ? sum(ai) / ai.length : null, sampledFrames: ai.length },
      deepfake: { max: deepfake.length ? Math.max(...deepfake) : null, min: deepfake.length ? Math.min(...deepfake) : null, count: deepfake.length,
        average: deepfake.length ? sum(deepfake) / deepfake.length : null, sampledFrames: deepfake.length },
      sampledFrames: frames.length,
      reviewFramesCount: reviewFrameCount,
      highSignalFramesCount: highSignalFrameCount,
      reviewCoveragePercent: frames.length ? Number((reviewFrameCount / frames.length * 100).toFixed(1)) : 0,
    },
    frames, reviewRanges,
    sampledFrameCount: frames.length, scoredFrameCount: completedCount,
    requestIds, operations: frames.reduce((total, _frame, index) => {
      const value = results[index]?.operations;
      if (!Number.isSafeInteger(value) || value < 0) return total;
      return Math.min(Number.MAX_SAFE_INTEGER, total + value);
    }, 0),
    coverage: frames.length ? completedCount / frames.length : 0,
    message: completedCount === frames.length
      ? 'Sightengine đã kiểm tra từng ảnh khung hình được lấy mẫu; đây không phải quét mọi frame video.'
      : 'Sightengine chỉ trả kết quả cho một phần khung hình mẫu; dữ liệu thiếu không được coi là kết quả âm tính.',
  };
}
