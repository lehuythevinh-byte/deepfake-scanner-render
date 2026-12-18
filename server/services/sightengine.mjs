const API_BASE = 'https://api.sightengine.com/1.0';
const DEFAULT_TIMEOUT_MS = 120000;

function score(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 1 ? number : null;
}
function generators(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value)
    .map(([generator, value]) => ({ generator, score: score(value) }))
    .filter((item) => item.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
function assertSuccess(payload, status) {
  if ((status && (status < 200 || status >= 300)) || payload?.status !== 'success') {
    const error = new Error('SIGHTENGINE_REQUEST_FAILED');
    error.status = status || 502;
    error.code = String(payload?.error?.code || 'provider_error');
    throw error;
  }
}
export function hasSightengineCredentials(env = process.env) {
  return Boolean(String(env.SIGHTENGINE_API_USER || '').trim() && String(env.SIGHTENGINE_API_SECRET || '').trim());
}
export function normalizeSightengineImageResponse(payload) {
  assertSuccess(payload, 200);
  return {
    status: 'completed',
    requestId: String(payload?.request?.id || ''),
    operations: Number.isFinite(Number(payload?.request?.operations)) ? Number(payload.request.operations) : null,
    aiGeneratedScore: score(payload?.type?.ai_generated),
    deepfakeScore: score(payload?.type?.deepfake),
    generatorScores: generators(payload?.type?.ai_generators),
  };
}
export function normalizeSightengineVideoResponse(payload) {
  assertSuccess(payload, 200);
  const sourceFrames = Array.isArray(payload?.data?.frames) ? payload.data.frames : [];
  const frames = sourceFrames.slice(0, 600).map((frame, index) => ({
    frameIndex: index,
    timestampSeconds: frame?.info?.position !== null && frame?.info?.position !== undefined && Number.isFinite(Number(frame.info.position)) ? Math.max(0, Number(frame.info.position)) : null,
    aiGeneratedScore: score(frame?.type?.ai_generated),
    deepfakeScore: score(frame?.type?.deepfake),
    generatorScores: generators(frame?.type?.ai_generators),
  }));
  const summarize = (key) => {
    const values = frames.map((frame) => frame[key]).filter((value) => value !== null);
    const reviewFrames = frames.filter((frame) => frame[key] !== null && frame[key] >= 0.5);
    const highSignalFrames = frames.filter((frame) => frame[key] !== null && frame[key] >= 0.8);
    return {
      max: values.length ? Math.max(...values) : null,
      average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
      sampledFrames: values.length,
      reviewFramesCount: reviewFrames.length,
      highSignalFramesCount: highSignalFrames.length,
      reviewCoveragePercent: frames.length ? Number((reviewFrames.length / frames.length * 100).toFixed(1)) : 0,
    };
  };
  const reviewFrames = frames.filter((frame) =>
    (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.5)
    || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.5));
  const reviewRanges = [];
  for (const frame of reviewFrames) {
    const at = frame.timestampSeconds;
    const last = reviewRanges[reviewRanges.length - 1];
    if (at !== null && last && at - last.endSeconds <= 1.5) {
      last.endSeconds = at;
      last.frameCount += 1;
      last.peakAiGeneratedScore = Math.max(last.peakAiGeneratedScore ?? 0, frame.aiGeneratedScore ?? 0);
      last.peakDeepfakeScore = Math.max(last.peakDeepfakeScore ?? 0, frame.deepfakeScore ?? 0);
    } else {
      reviewRanges.push({
        startSeconds: at,
        endSeconds: at,
        frameCount: 1,
        peakAiGeneratedScore: frame.aiGeneratedScore,
        peakDeepfakeScore: frame.deepfakeScore,
      });
    }
  }
  return {
    status: 'completed',
    requestId: String(payload?.request?.id || ''),
    operations: Number.isFinite(Number(payload?.request?.operations)) ? Number(payload.request.operations) : null,
    frames,
    reviewRanges: reviewRanges.slice(0, 12),
    summary: {
      aiGenerated: summarize('aiGeneratedScore'),
      deepfake: summarize('deepfakeScore'),
      sampledFrames: frames.length,
      reviewFramesCount: reviewFrames.length,
      highSignalFramesCount: frames.filter((frame) =>
        (frame.aiGeneratedScore !== null && frame.aiGeneratedScore >= 0.8)
        || (frame.deepfakeScore !== null && frame.deepfakeScore >= 0.8)).length,
      reviewCoveragePercent: frames.length ? Number((reviewFrames.length / frames.length * 100).toFixed(1)) : 0,
    },
  };
}
async function submitMedia(options) {
  const apiUser = String(process.env.SIGHTENGINE_API_USER || '').trim();
  const apiSecret = String(process.env.SIGHTENGINE_API_SECRET || '').trim();
  if (!apiUser || !apiSecret) throw new Error('SIGHTENGINE_NOT_CONFIGURED');
  if (!Buffer.isBuffer(options.buffer) || options.buffer.length === 0) throw new TypeError('SIGHTENGINE_MEDIA_EMPTY');
  const safeName = String(options.fileName || 'upload.bin').replace(/[^\w.-]/g, '_').slice(0, 120) || 'upload.bin';
  const form = new FormData();
  form.append('media', new Blob([new Uint8Array(options.buffer)], { type: options.mimeType }), safeName);
  form.append('models', 'genai,deepfake');
  form.append('api_user', apiUser);
  form.append('api_secret', apiSecret);
  if (Number.isFinite(options.intervalSeconds)) form.append('interval', String(options.intervalSeconds));
  const response = await fetch(API_BASE + '/' + options.endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(options.timeoutMs || DEFAULT_TIMEOUT_MS),
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    const error = new Error('SIGHTENGINE_INVALID_JSON_RESPONSE');
    error.status = response.status;
    throw error;
  }
  assertSuccess(payload, response.status);
  return payload;
}
export async function analyzeSightengineImage(options) {
  const payload = await submitMedia({
    endpoint: 'check.json',
    buffer: options.buffer,
    mimeType: options.mimeType,
    fileName: options.fileName,
    timeoutMs: options.timeoutMs,
  });
  return normalizeSightengineImageResponse(payload);
}
export async function analyzeSightengineVideo(options) {
  const payload = await submitMedia({
    endpoint: 'video/check-sync.json',
    buffer: options.buffer,
    mimeType: options.mimeType,
    fileName: options.fileName,
    intervalSeconds: options.intervalSeconds || 1,
    timeoutMs: options.timeoutMs,
  });
  return normalizeSightengineVideoResponse(payload);
}
function scoreBand(value, reviewThreshold = 0.5, strongThreshold = 0.8) {
  if (value === null || value === undefined) return { key: 'unavailable', label: 'Không có điểm' };
  if (value >= strongThreshold) return { key: 'strong', label: 'Tín hiệu mạnh' };
  if (value >= reviewThreshold) return { key: 'review', label: 'Cần kiểm chứng' };
  return { key: 'low', label: 'Dưới ngưỡng rà soát' };
}

function scoreTimestamp(value) {
  const number = Number(value);
  return value !== null && value !== undefined && value !== '' && Number.isFinite(number) && number >= 0 ? number : null;
}

function groupTemporalSignals(frames, threshold, maxGapSeconds = 1.5) {
  const ranges = [];
  for (const frame of frames) {
    const value = Math.max(score(frame?.aiGeneratedScore) ?? 0, score(frame?.deepfakeScore) ?? 0);
    if (value < threshold) continue;
    const timestamp = scoreTimestamp(frame?.timestampSeconds);
    const last = ranges[ranges.length - 1];
    if (timestamp !== null && last && last.endSeconds !== null && timestamp - last.endSeconds > 0 && timestamp - last.endSeconds <= maxGapSeconds) {
      last.endSeconds = timestamp; last.frameCount += 1; last.peakScore = Math.max(last.peakScore, value);
    } else ranges.push({ startSeconds: timestamp, endSeconds: timestamp, frameCount: 1, peakScore: value });
  }
  return ranges;
}

export function buildSightengineAuthenticity(detector, options = {}) {
  const reviewThreshold = Number.isFinite(Number(options.reviewThreshold)) ? Number(options.reviewThreshold) : 0.5;
  const strongThreshold = Number.isFinite(Number(options.strongThreshold)) ? Number(options.strongThreshold) : 0.8;
  const isVideo = Array.isArray(detector?.frames);
  const aiScore = isVideo ? score(detector?.summary?.aiGenerated?.max) : score(detector?.aiGeneratedScore);
  const deepfakeScore = isVideo ? score(detector?.summary?.deepfake?.max) : score(detector?.deepfakeScore);
  const aiBand = scoreBand(aiScore, reviewThreshold, strongThreshold);
  const deepfakeBand = scoreBand(deepfakeScore, reviewThreshold, strongThreshold);
  const frames = isVideo && Array.isArray(detector?.frames) ? detector.frames : [];
  const hasAnyScore = aiScore !== null || deepfakeScore !== null;
  const hasCompleteScores = isVideo
    ? frames.length > 0 && frames.every((frame) => score(frame?.aiGeneratedScore) !== null && score(frame?.deepfakeScore) !== null)
    : aiScore !== null && deepfakeScore !== null;
  const observations = [];
  if (aiScore !== null && aiBand.key !== 'low') observations.push({
    category: 'Tạo sinh hoặc chỉnh sửa bằng AI',
    observation: aiBand.key === 'strong' ? 'Detector ghi nhận tín hiệu đáng chú ý. Cần đối chiếu với tệp gốc và nguồn đăng.' : 'Detector ghi nhận tín hiệu cần kiểm chứng thêm.',
    severity: aiBand.key === 'strong' ? 'high' : 'medium',
  });
  if (deepfakeScore !== null && deepfakeBand.key !== 'low') observations.push({
    category: 'Thao túng khuôn mặt hoặc Deepfake',
    observation: deepfakeBand.key === 'strong' ? 'Detector ghi nhận tín hiệu đáng chú ý liên quan đến khuôn mặt. Cần đối chiếu với nguồn gốc video/ảnh.' : 'Detector ghi nhận tín hiệu cần kiểm chứng thêm.',
    severity: deepfakeBand.key === 'strong' ? 'high' : 'medium',
  });

  let status = 'inconclusive';
  let statusLabel = 'Chưa đủ dữ liệu detector';
  let confidenceLevel = 'low';
  let detectorSummary = 'Không có điểm detector hợp lệ.';
  if (detector?.status !== 'completed') {
    statusLabel = detector?.status === 'not_configured' ? 'Sightengine chưa được cấu hình' : 'Sightengine chưa trả kết quả';
    detectorSummary = String(detector?.message || 'Không thể xác định AI-generated hoặc Deepfake ở lượt quét này.');
  } else if (!hasAnyScore) {
    statusLabel = 'Sightengine không trả điểm cần thiết';
    detectorSummary = 'Không thể phân loại AI-generated/Deepfake vì dữ liệu điểm bị thiếu.';
  } else {
    const maxScore = Math.max(aiScore ?? 0, deepfakeScore ?? 0);
    const maxBand = scoreBand(maxScore, reviewThreshold, strongThreshold);
    if (isVideo) {
      const reviewFrameCount = frames.filter((frame) =>
        (score(frame?.aiGeneratedScore) !== null && score(frame.aiGeneratedScore) >= reviewThreshold)
        || (score(frame?.deepfakeScore) !== null && score(frame.deepfakeScore) >= reviewThreshold)).length;
      const strongRanges = groupTemporalSignals(frames, strongThreshold);
      const persistentStrongRange = strongRanges.some((range) => range.frameCount >= 2);
      const isolatedStrongFrame = strongRanges.some((range) => range.frameCount === 1);
      if (persistentStrongRange) {
        status = 'suspicious';
        statusLabel = 'Video có tín hiệu AI/Deepfake mạnh';
        confidenceLevel = 'high';
      } else if (reviewFrameCount > 0 || !hasCompleteScores || isolatedStrongFrame) {
        status = 'inconclusive';
        statusLabel = !hasCompleteScores ? 'Sightengine chỉ trả một phần dữ liệu video' : isolatedStrongFrame ? 'Có khung hình tín hiệu mạnh đơn lẻ, cần đối chiếu thêm' : 'Có khung hình cần kiểm chứng';
        confidenceLevel = 'medium';
      } else {
        status = 'no_obvious_anomalies';
        statusLabel = 'Chưa thấy tín hiệu vượt ngưỡng ở khung hình đã lấy mẫu';
        confidenceLevel = 'low';
      }
      detectorSummary = persistentStrongRange
        ? 'Có tín hiệu mạnh lặp lại trong các khung hình gần nhau; hãy kiểm tra khoảng thời gian được chỉ rõ.'
        : isolatedStrongFrame
          ? 'Có tín hiệu mạnh ở một khung hình đơn lẻ; chưa đủ để kết luận toàn bộ video là AI/Deepfake.'
          : reviewFrameCount > 0
            ? 'Có khung hình cần được kiểm chứng thêm.'
            : !hasCompleteScores
              ? 'Kết quả video thiếu một phần tín hiệu AI-generated/Deepfake; không xem dữ liệu thiếu là kết quả âm tính.'
              : 'Chưa ghi nhận tín hiệu vượt ngưỡng ở các khung hình đã lấy mẫu.';
    } else {
      if (maxBand.key === 'strong') {
        status = 'suspicious';
        statusLabel = 'Ảnh có tín hiệu AI/Deepfake mạnh';
        confidenceLevel = 'high';
      } else if (maxBand.key === 'review' || !hasCompleteScores) {
        status = 'inconclusive';
        statusLabel = hasCompleteScores ? 'Ảnh có tín hiệu cần kiểm chứng' : 'Sightengine chỉ trả một phần dữ liệu ảnh';
        confidenceLevel = 'medium';
      } else {
        status = 'no_obvious_anomalies';
        statusLabel = 'Chưa thấy tín hiệu vượt ngưỡng rà soát';
        confidenceLevel = 'low';
      }
      detectorSummary = hasCompleteScores
        ? 'Detector đã hoàn tất rà soát ảnh.'
        : 'Kết quả ảnh thiếu một trong hai tín hiệu AI-generated/Deepfake; không xem dữ liệu thiếu là kết quả âm tính.';
    }
  }

  return {
    status,
    statusLabel,
    confidenceLevel,
    observations,
    technicalNote: 'Điểm là confidence của detector, không phải kết luận pháp lý. Dưới 0,5 không chứng minh ảnh/video là thật.',
    detectorSummary,
    aiGeneratedScore: aiScore,
    deepfakeScore,
    aiGeneratedBand: aiBand,
    deepfakeBand,
    source: 'Sightengine',
    reviewThreshold,
    strongThreshold,
    sampledFrames: isVideo ? (detector.frames?.length || 0) : undefined,
    reviewFramesCount: isVideo ? (detector.summary?.reviewFramesCount || 0) : undefined,
    highSignalFramesCount: isVideo ? (detector.summary?.highSignalFramesCount || 0) : undefined,
    reviewCoveragePercent: isVideo ? (detector.summary?.reviewCoveragePercent || 0) : undefined,
    reviewRanges: isVideo ? (detector.reviewRanges || []) : undefined,
    strongRanges: isVideo ? groupTemporalSignals(frames, strongThreshold) : undefined,
    partialScores: !hasCompleteScores,
  };
}

export function buildForensicComparison(sightengine, claude) {
  const detector = sightengine || { status: 'not_configured' };
  const claudeReady = claude?.status === 'completed';
  const hasAnyDetectorScore = Array.isArray(detector.frames)
    ? detector.frames.some((frame) => score(frame?.aiGeneratedScore) !== null || score(frame?.deepfakeScore) !== null)
    : score(detector.aiGeneratedScore) !== null || score(detector.deepfakeScore) !== null;
  const hasCompleteDetectorScores = Array.isArray(detector.frames)
    ? detector.frames.length > 0 && detector.frames.every((frame) => score(frame?.aiGeneratedScore) !== null && score(frame?.deepfakeScore) !== null)
    : score(detector.aiGeneratedScore) !== null && score(detector.deepfakeScore) !== null;
  const detectorReady = detector.status === 'completed' && hasAnyDetectorScore;
  const bothReady = detectorReady && claudeReady && hasCompleteDetectorScores;
  return {
    status: bothReady ? 'role_separated' : detectorReady && claudeReady ? 'partial_review' : detectorReady ? 'detector_only' : claudeReady ? 'content_only' : 'both_unavailable',
    label: detectorReady
      ? 'Sightengine kiểm tra tín hiệu AI/Deepfake · Claude đọc nội dung, OCR và ngữ cảnh'
      : 'Chưa có đủ dữ liệu Sightengine để phân loại AI/Deepfake',
    note: bothReady
      ? 'Hai hệ thống chạy song song với nhiệm vụ riêng. Sightengine quyết định tín hiệu AI/Deepfake; Claude không thay thế detector.'
      : detectorReady && claudeReady
        ? 'Cả hai hệ thống đã phản hồi nhưng Sightengine thiếu một phần tín hiệu. Kết luận được giữ ở mức cần kiểm chứng.'
        : detectorReady
          ? 'Sightengine đã trả tín hiệu detector; Claude chưa tạo được bản đọc nội dung có cấu trúc.'
          : claudeReady
            ? 'Claude đã đọc nội dung; chưa có đủ kết quả detector để kết luận AI/Deepfake.'
            : 'Cả hai hệ thống chưa trả kết quả hợp lệ.',
    sightengine: detector,
    claude: {
      status: claude?.status || 'unknown',
      model: claude?.model || null,
      assessment: 'content_analysis_only',
      summary: claude?.summary || '',
      role: 'image_content_analysis',
    },
  };
}
