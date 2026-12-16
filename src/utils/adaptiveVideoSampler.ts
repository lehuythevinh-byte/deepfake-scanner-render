import { computeFrameDescriptor, selectDiverseFrames, computeSampleTimestamps } from './adaptiveVideoSamplingCore.mjs';

interface VideoFrameCandidate<T = unknown> {
  timestampSeconds: number;
  descriptor: ReturnType<typeof computeFrameDescriptor>;
  payload?: T;
  sourceCandidateIndex: number;
}

export interface VideoFrameSample {
  frameIndex: number;
  sourceCandidateIndex: number;
  timestampSeconds: number;
}
export interface AdaptiveVideoSamplingResult {
  contactSheetFile: File;
  samples: VideoFrameSample[];
  durationSeconds: number;
  width: number;
  height: number;
  candidateCount: number;
}
export interface AdaptiveVideoSamplingOptions {
  signal?: AbortSignal;
  maxCandidates?: number;
  maxSamples?: number;
  metadataTimeoutMs?: number;
  seekTimeoutMs?: number;
  totalTimeoutMs?: number;
}
function abortError(): Error {
  const error = new Error('Video frame extraction was cancelled.');
  error.name = 'AbortError';
  return error;
}
function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError();
}
function waitForVideoEvent(
  video: HTMLVideoElement,
  successEvent: 'loadedmetadata' | 'loadeddata' | 'seeked',
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      video.removeEventListener(successEvent, onSuccess);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
      if (error) reject(error); else resolve();
    };
    const onSuccess = () => finish();
    const onError = () => finish(new Error('Trình duyệt không thể giải mã video này.'));
    const onAbort = () => finish(abortError());
    const timeout = window.setTimeout(
      () => finish(new Error(successEvent === 'loadedmetadata'
        ? 'Video không tải được metadata trong thời hạn cho phép.'
        : successEvent === 'loadeddata'
          ? 'Video không giải mã được khung hình đầu tiên trong thời hạn cho phép.'
          : 'Một khung hình video mất quá nhiều thời gian để trích xuất.')),
      timeoutMs,
    );
    video.addEventListener(successEvent, onSuccess, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}
function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Không thể tạo ảnh tổng hợp từ các khung hình video.')), type, quality));
}
function drawContained(context: CanvasRenderingContext2D, image: ImageBitmap, x: number, y: number, width: number, height: number): void {
  const scale = Math.min(width / image.width, height / image.height);
  const drawWidth = image.width * scale, drawHeight = image.height * scale;
  context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}
export async function sampleVideoAdaptively(file: File, options: AdaptiveVideoSamplingOptions = {}): Promise<AdaptiveVideoSamplingResult> {
  const maxCandidates = Math.max(2, Math.min(18, Math.floor(options.maxCandidates ?? 18)));
  const maxSamples = Math.max(1, Math.min(6, Math.floor(options.maxSamples ?? 6)));
  const metadataTimeoutMs = options.metadataTimeoutMs ?? 4500;
  const seekTimeoutMs = options.seekTimeoutMs ?? 4500;
  const totalTimeoutMs = options.totalTimeoutMs ?? 30000;
  const startedAt = performance.now(), objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  const candidates: Array<VideoFrameCandidate<ImageBitmap> & { sourceCandidateIndex: number }> = [];
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true; video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(objectUrl);
    for (const candidate of candidates) candidate.payload?.close();
  };
  try {
    checkAbort(options.signal);
    video.preload = 'auto'; video.muted = true; video.playsInline = true; video.src = objectUrl;
    const metadataPromise = waitForVideoEvent(video, 'loadedmetadata', metadataTimeoutMs, options.signal);
    video.load(); await metadataPromise; checkAbort(options.signal);
    const firstFramePromise = waitForVideoEvent(video, 'loadeddata', metadataTimeoutMs, options.signal);
    await firstFramePromise; checkAbort(options.signal);
    const duration = video.duration, width = video.videoWidth, height = video.videoHeight;
    if (!Number.isFinite(duration) || duration <= 0 || !width || !height) throw new Error('Video không có thời lượng hoặc kích thước khung hình hợp lệ.');
    if (duration > 30 * 60) throw new Error('Video dài hơn 30 phút. Hãy chọn một đoạn video ngắn hơn.');

    const pixelCanvas = document.createElement('canvas');
    pixelCanvas.width = 32; pixelCanvas.height = 18;
    const pixelContext = pixelCanvas.getContext('2d', { willReadFrequently: true });
    if (!pixelContext) throw new Error('Trình duyệt không hỗ trợ phân tích khung hình video.');
    const plannedCandidates = Math.min(maxCandidates, Math.max(2, Math.ceil(duration / 2)));
    const candidateTimestamps = computeSampleTimestamps(duration, plannedCandidates);

    for (let index = 0; index < plannedCandidates; index += 1) {
      checkAbort(options.signal);
      if (performance.now() - startedAt >= totalTimeoutMs) break;
      const timestampSeconds = candidateTimestamps[index];
      if (Math.abs(video.currentTime - timestampSeconds) > 0.04) {
        const seekPromise = waitForVideoEvent(video, 'seeked', seekTimeoutMs, options.signal);
        video.currentTime = timestampSeconds;
        await seekPromise;
      }
      checkAbort(options.signal);
      if (performance.now() - startedAt >= totalTimeoutMs) break;
      pixelContext.drawImage(video, 0, 0, pixelCanvas.width, pixelCanvas.height);
      const pixels = pixelContext.getImageData(0, 0, pixelCanvas.width, pixelCanvas.height);
      const descriptor = computeFrameDescriptor(pixels.data, pixelCanvas.width, pixelCanvas.height);
      const thumbnailCanvas = document.createElement('canvas');
      const scale = Math.min(480 / width, 270 / height);
      thumbnailCanvas.width = Math.max(1, Math.round(width * scale));
      thumbnailCanvas.height = Math.max(1, Math.round(height * scale));
      const thumbnailContext = thumbnailCanvas.getContext('2d');
      if (!thumbnailContext) continue;
      thumbnailContext.drawImage(video, 0, 0, thumbnailCanvas.width, thumbnailCanvas.height);
      const bitmap = await createImageBitmap(thumbnailCanvas);
      candidates.push({ timestampSeconds, descriptor, payload: bitmap, sourceCandidateIndex: index });
    }

    checkAbort(options.signal);
    if (!candidates.length) throw new Error('Không trích xuất được khung hình hợp lệ từ video.');
    const selected = selectDiverseFrames(candidates, { maxSamples, minDiversityDistance: 0.035 });
    if (!selected.length) throw new Error('Không chọn được khung hình đại diện cho video.');

    const columns = 3, cellWidth = 426, imageHeight = 240, labelHeight = 36;
    const rows = Math.ceil(selected.length / columns);
    const sheet = document.createElement('canvas');
    sheet.width = columns * cellWidth; sheet.height = rows * (imageHeight + labelHeight);
    const sheetContext = sheet.getContext('2d');
    if (!sheetContext) throw new Error('Không thể tạo ảnh tổng hợp khung hình.');
    sheetContext.fillStyle = '#101827'; sheetContext.fillRect(0, 0, sheet.width, sheet.height);
    const samples: VideoFrameSample[] = [];

    selected.forEach((candidate, frameIndex) => {
      const x = (frameIndex % columns) * cellWidth, y = Math.floor(frameIndex / columns) * (imageHeight + labelHeight);
      sheetContext.fillStyle = '#17243a'; sheetContext.fillRect(x, y, cellWidth, imageHeight);
      if (candidate.payload) drawContained(sheetContext, candidate.payload, x, y, cellWidth, imageHeight);
      sheetContext.fillStyle = '#07101f'; sheetContext.fillRect(x, y + imageHeight, cellWidth, labelHeight);
      sheetContext.fillStyle = '#f1f5f9'; sheetContext.font = '600 18px system-ui, sans-serif';
      sheetContext.fillText('Khung ' + (frameIndex + 1) + ' · ' + candidate.timestampSeconds.toFixed(2) + ' giây', x + 14, y + imageHeight + 24);
      samples.push({ frameIndex, sourceCandidateIndex: candidate.sourceCandidateIndex, timestampSeconds: Number(candidate.timestampSeconds.toFixed(3)) });
    });

    const blob = await canvasToBlob(sheet, 'image/jpeg', 0.84);
    const safeBaseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 48) || 'video';
    const contactSheetFile = new File([blob], safeBaseName + '_frame-contact-sheet.jpg', { type: 'image/jpeg', lastModified: Date.now() });
    return { contactSheetFile, samples, durationSeconds: Number(duration.toFixed(3)), width, height, candidateCount: candidates.length };
  } finally {
    cleanup();
  }
}
