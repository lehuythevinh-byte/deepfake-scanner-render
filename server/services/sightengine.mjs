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
    return {
      max: values.length ? Math.max(...values) : null,
      average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
      sampledFrames: values.length,
    };
  };
  return {
    status: 'completed',
    requestId: String(payload?.request?.id || ''),
    operations: Number.isFinite(Number(payload?.request?.operations)) ? Number(payload.request.operations) : null,
    frames,
    summary: {
      aiGenerated: summarize('aiGeneratedScore'),
      deepfake: summarize('deepfakeScore'),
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
export function buildSightengineAuthenticity(detector, threshold = 0.5) {
  const isVideo = Array.isArray(detector?.frames);
  const aiScore = isVideo ? score(detector?.summary?.aiGenerated?.max) : score(detector?.aiGeneratedScore);
  const deepfakeScore = isVideo ? score(detector?.summary?.deepfake?.max) : score(detector?.deepfakeScore);
  const thresholdValue = Number.isFinite(Number(threshold)) ? Number(threshold) : 0.5;
  const pct = (value) => value === null ? 'không có điểm' : (value * 100).toFixed(1) + '%';

  if (detector?.status !== 'completed') {
    return {
      status: 'inconclusive',
      statusLabel: detector?.status === 'not_configured' ? 'Chưa cấu hình Sightengine' : 'Sightengine chưa trả kết quả',
      confidenceLevel: 'low',
      observations: [],
      technicalNote: String(detector?.message || 'Không có kết quả detector hợp lệ. Không thể kết luận ảnh/video thật hay giả.'),
      detectorSummary: 'Không có điểm AI-generated/Deepfake hợp lệ từ Sightengine.',
      aiGeneratedScore: aiScore,
      deepfakeScore,
      source: 'Sightengine',
      reviewThreshold: thresholdValue,
    };
  }

  if (aiScore === null || deepfakeScore === null) {
    return {
      status: 'inconclusive',
      statusLabel: 'Sightengine trả thiếu điểm detector',
      confidenceLevel: 'low',
      observations: [
        { category: 'AI-generated', observation: 'Điểm detector: ' + pct(aiScore), severity: 'low' },
        { category: 'Deepfake', observation: 'Điểm detector: ' + pct(deepfakeScore), severity: 'low' },
      ],
      technicalNote: 'Cần đủ cả điểm AI-generated và Deepfake để đưa ra trạng thái tổng hợp. Không xem trường bị thiếu là 0%.',
      detectorSummary: 'AI-generated: ' + pct(aiScore) + '; Deepfake: ' + pct(deepfakeScore) + '.',
      aiGeneratedScore: aiScore,
      deepfakeScore,
      source: 'Sightengine',
      reviewThreshold: thresholdValue,
    };
  }

  const aiFlag = aiScore >= thresholdValue;
  const deepfakeFlag = deepfakeScore >= thresholdValue;
  const suspicious = aiFlag || deepfakeFlag;
  const maxScore = Math.max(aiScore, deepfakeScore);
  const observations = [
    {
      category: 'AI-generated',
      observation: 'Sightengine trả điểm ' + pct(aiScore) + (aiFlag ? ', đạt ngưỡng rà soát.' : ', dưới ngưỡng rà soát.'),
      severity: aiFlag ? 'high' : 'low',
    },
    {
      category: 'Deepfake',
      observation: 'Sightengine trả điểm ' + pct(deepfakeScore) + (deepfakeFlag ? ', đạt ngưỡng rà soát.' : ', dưới ngưỡng rà soát.'),
      severity: deepfakeFlag ? 'high' : 'low',
    },
  ];
  const detectorSummary = 'AI-generated: ' + pct(aiScore) + '; Deepfake: ' + pct(deepfakeScore) + '.'
    + (isVideo ? ' Điểm video là giá trị cao nhất trong ' + String(detector?.frames?.length || 0) + ' khung hình được Sightengine trả về.' : '');
  return {
    status: suspicious ? 'suspicious' : 'no_obvious_anomalies',
    statusLabel: suspicious ? 'Sightengine phát hiện tín hiệu AI/Deepfake cần kiểm tra' : 'Sightengine chưa phát hiện tín hiệu vượt ngưỡng rà soát',
    confidenceLevel: maxScore >= 0.85 ? 'high' : maxScore >= thresholdValue ? 'medium' : 'low',
    observations,
    technicalNote: 'Nguồn điểm: Sightengine. Ngưỡng ' + thresholdValue + ' chỉ là ngưỡng rà soát ban đầu của ứng dụng, chưa thay thế hiệu chuẩn trên bộ dữ liệu thật/giả của dự án. Điểm thấp không chứng minh nội dung là thật.',
    detectorSummary,
    aiGeneratedScore: aiScore,
    deepfakeScore,
    source: 'Sightengine',
    reviewThreshold: thresholdValue,
  };
}

export function buildForensicComparison(sightengine, claude) {
  const detector = sightengine || { status: 'not_configured' };
  const isReady = detector.status === 'completed';
  return {
    status: isReady ? 'role_separated' : 'detector_unavailable',
    label: isReady
      ? 'Sightengine phát hiện AI/Deepfake; Claude phân tích nội dung ảnh/video'
      : 'Chưa có kết quả detector để xác định AI/Deepfake',
    note: isReady
      ? 'Hai hệ thống đảm nhiệm hai nhiệm vụ bổ sung nhau, không bỏ phiếu và không lấy trung bình điểm: Sightengine cung cấp điểm detector; Claude mô tả nội dung, chữ, vật thể, bối cảnh và rủi ro khác.'
      : 'Claude vẫn có thể mô tả nội dung, nhưng không được dùng thay cho kết quả AI-generated/Deepfake của Sightengine.',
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
