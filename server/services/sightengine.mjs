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
export function buildForensicComparison(sightengine, claude) {
  const detector = sightengine || { status: 'not_configured' };
  const isVideo = Array.isArray(detector.frames);
  const aiScore = isVideo ? detector.summary?.aiGenerated?.max : detector.aiGeneratedScore;
  const deepfakeScore = isVideo ? detector.summary?.deepfake?.max : detector.deepfakeScore;
  const hasScore = aiScore !== null && aiScore !== undefined || deepfakeScore !== null && deepfakeScore !== undefined;
  const detectorFlag = (Number.isFinite(aiScore) && aiScore >= 0.5) || (Number.isFinite(deepfakeScore) && deepfakeScore >= 0.5);
  const claudeAssessment = claude?.assessment || 'inconclusive';
  let status = 'detector_unavailable';
  let label = 'Chưa thể đối chiếu hai hệ thống';
  let note = 'Cần kết quả hợp lệ từ cả hai hệ thống để đối chiếu.';
  if (detector.status === 'completed' && claude?.status === 'completed' && hasScore) {
    if (claudeAssessment === 'inconclusive' || claudeAssessment === 'insufficient_data') {
      status = 'needs_review';
      label = 'Cần kiểm chứng thêm';
      note = 'Claude chưa đủ bằng chứng để đánh giá; không ép kết quả thành kết luận thật hoặc giả.';
    } else {
      const claudeFlag = claudeAssessment === 'suspicious';
      if (Boolean(detectorFlag) === claudeFlag) {
        status = 'consistent_signal';
        label = claudeFlag ? 'Hai hệ thống cùng ghi nhận tín hiệu đáng chú ý' : 'Hai hệ thống chưa ghi nhận tín hiệu đáng chú ý';
        note = 'Hai kết quả đồng hướng. Đây không phải xác nhận tuyệt đối nội dung thật hay giả.';
      } else {
        status = 'disagreement';
        label = 'Hai hệ thống có nhận định khác nhau';
        note = 'Không lấy trung bình confidence score khác thang đo. Cần kiểm tra khung hình và bằng chứng độc lập.';
      }
    }
  } else if (detector.status === 'completed' && !hasScore) {
    status = 'no_detector_score';
    label = 'Detector không trả về điểm số cần thiết';
    note = 'Không đủ dữ liệu detector để đối chiếu; kết luận được giữ ở trạng thái chưa xác định.';
  }
  return {
    status,
    label,
    note,
    referenceThreshold: 0.5,
    sightengine: detector,
    claude: {
      status: claude?.status || 'unknown',
      model: claude?.model || null,
      assessment: claudeAssessment,
      summary: claude?.summary || '',
    },
  };
}
