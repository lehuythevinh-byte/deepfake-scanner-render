import React, { useEffect, useRef, useState } from 'react';
import { ActiveTab, ThreatScanResult } from '../types';
import { compressImage } from '../utils/imageCompressor';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, Clock, FileImage, FileVideo, Info,
  LoaderCircle, RotateCcw, ScanSearch, ShieldAlert, ShieldCheck, Upload, X
} from 'lucide-react';

interface StudentScannerModuleProps {
  onTabChange: (tab: ActiveTab) => void;
  aiConfigured: boolean | null;
}

type ScanFileMode = 'image' | 'video_frame';

function getStatus(status: ThreatScanResult['overallStatus']) {
  if (status === 'suspicious') {
    return {
      title: 'Có dấu hiệu cần kiểm tra thêm',
      description: 'AI ghi nhận một số điểm bất thường. Điều này chưa đủ để kết luận nội dung là giả.',
      className: 'border-rose-300/30 bg-rose-300/10 text-rose-100',
      icon: AlertTriangle,
    };
  }
  if (status === 'no_obvious_anomalies') {
    return {
      title: 'Chưa phát hiện dấu hiệu rõ ràng',
      description: 'Kết quả này không chứng minh nội dung là thật. Một số dạng giả mạo có thể không được nhận ra.',
      className: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100',
      icon: CheckCircle2,
    };
  }
  return {
    title: 'Chưa đủ thông tin để nhận định',
    description: 'Ảnh hoặc khung hình hiện tại chưa cung cấp đủ căn cứ. Em nên kiểm tra nguồn gốc nội dung.',
    className: 'border-amber-300/30 bg-amber-300/10 text-amber-100',
    icon: Info,
  };
}

interface VideoFrameSample {
  file: File;
  timestampSeconds: number;
}

function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function extractVideoFrames(file: File): Promise<VideoFrameSample[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(file);
    let finished = false;
    let nextIndex = 0;
    let sampleTimes: number[] = [];
    const frames: VideoFrameSample[] = [];
    const timeoutId = window.setTimeout(() => fail('Đọc video quá lâu. Hãy thử một tệp MP4 hoặc WebM ngắn hơn.'), 20000);

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };
    const fail = (message: string) => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error(message));
    };

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) {
        fail('Video không có thông tin khung hình hợp lệ.');
        return;
      }
      const maxTime = Math.max(0, video.duration - 0.05);
      sampleTimes = [0.15, 0.5, 0.85]
        .map((ratio) => Math.min(maxTime, Math.max(0, video.duration * ratio)))
        .map((time) => Math.round(time * 1000) / 1000)
        .filter((time, index, values) => values.findIndex((value) => Math.abs(value - time) < 0.04) === index);
      if (!sampleTimes.length) {
        fail('Không tìm được thời điểm phù hợp để lấy khung hình.');
        return;
      }
      video.currentTime = sampleTimes[0];
    };

    video.onseeked = () => {
      if (finished) return;
      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      const scale = Math.min(1, 1280 / Math.max(sourceWidth, sourceHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        fail('Trình duyệt không hỗ trợ xử lý khung hình video.');
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const timestampSeconds = sampleTimes[nextIndex];
      canvas.toBlob((blob) => {
        if (finished) return;
        if (!blob) {
          fail('Không thể trích xuất khung hình từ video.');
          return;
        }
        frames.push({
          file: new File([blob], `video-frame-${nextIndex + 1}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }),
          timestampSeconds,
        });
        nextIndex += 1;
        if (nextIndex >= sampleTimes.length) {
          finished = true;
          cleanup();
          resolve(frames);
        } else {
          video.currentTime = sampleTimes[nextIndex];
        }
      }, 'image/jpeg', 0.84);
    };

    video.onerror = () => fail('Không đọc được video. Hãy thử tệp MP4 hoặc WebM khác.');
    video.src = objectUrl;
    video.load();
  });
}

export const StudentScannerModule: React.FC<StudentScannerModuleProps> = ({ onTabChange, aiConfigured }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFrames, setSelectedFrames] = useState<VideoFrameSample[]>([]);
  const [videoFramePreviews, setVideoFramePreviews] = useState<Array<{ timestampSeconds: number; url: string }>>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [originalFileName, setOriginalFileName] = useState('');
  const [scanMode, setScanMode] = useState<ScanFileMode>('image');
  const [videoSampled, setVideoSampled] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ThreatScanResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      videoFramePreviews.forEach((sample) => URL.revokeObjectURL(sample.url));
    };
  }, [videoFramePreviews]);

  const clearSelection = () => {
    setSelectedFile(null);
    setSelectedFrames([]);
    setVideoFramePreviews([]);
    setOriginalFileName('');
    setScanMode('image');
    setVideoSampled(false);
    setNotes('');
    setError('');
    setResult(null);
    setPreviewUrl('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const selectFile = async (file?: File) => {
    if (!file) return;
    setError('');
    setResult(null);
    setSelectedFile(null);
    setSelectedFrames([]);
    setVideoFramePreviews([]);
    setPreviewUrl('');

    if (file.size > 40 * 1024 * 1024) {
      setError('Tệp quá lớn. Hãy chọn ảnh hoặc video có dung lượng dưới 40 MB.');
      return;
    }

    const name = file.name.toLowerCase();
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(name);
    const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || /\.(jpg|jpeg|png|webp)$/i.test(name);

    if (!isVideo && !isImage) {
      setError('Định dạng chưa được hỗ trợ. Hãy dùng ảnh JPG, PNG, WEBP hoặc video MP4, WEBM.');
      return;
    }

    try {
      if (isVideo) {
        const frames = await extractVideoFrames(file);
        if (frames.length < 2) {
          throw new Error('Video quá ngắn hoặc không có đủ thời điểm khác nhau để lấy mẫu. Hãy chọn video dài hơn và thử lại.');
        }
        const previews = frames.map((sample) => ({
          timestampSeconds: sample.timestampSeconds,
          url: URL.createObjectURL(sample.file),
        }));
        setSelectedFrames(frames);
        setVideoFramePreviews(previews);
        setSelectedFile(frames[0]?.file || null);
        setOriginalFileName(file.name);
        setScanMode('video_frame');
        setVideoSampled(true);
      } else {
        const nextUrl = URL.createObjectURL(file);
        setPreviewUrl(nextUrl);
        setSelectedFile(file);
        setOriginalFileName(file.name);
        setScanMode('image');
        setVideoSampled(false);
      }
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể đọc tệp này.');
    }
  };

  const handleScan = async () => {
    if (!selectedFile || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      let mediaPayload: Record<string, unknown>;
      if (videoSampled) {
        if (selectedFrames.length < 2 || selectedFrames.length > 3) {
          throw new Error('Video chưa có đủ khung hình mẫu. Hãy chọn lại video khác.');
        }
        const compressedFrames = await Promise.all(selectedFrames.map(async (sample) => {
          const compressed = await compressImage(sample.file, 1280, 0.8);
          return {
            imageBase64: compressed.base64,
            mimeType: compressed.mimeType,
            timestampSeconds: sample.timestampSeconds,
          };
        }));
        mediaPayload = { imageFrames: compressedFrames };
      } else {
        const compressed = await compressImage(selectedFile, 1280, 0.82);
        mediaPayload = { imageBase64: compressed.base64, mimeType: compressed.mimeType };
      }

      const contextParts = [
        notes.trim(),
        videoSampled ? 'Đây là video được lấy mẫu tối đa 3 khung hình ở các thời điểm khác nhau. Chỉ đánh giá các ảnh mẫu; không phân tích toàn bộ chuyển động hoặc âm thanh.' : '',
      ].filter(Boolean);
      const response = await fetch('/api/scan', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scanMode,
          ...mediaPayload,
          fileName: originalFileName || selectedFile.name,
          contextualNotes: contextParts.join('\n'),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(payload.message || 'Chưa thể phân tích nội dung. Hãy thử lại sau.');
      }
      setResult({
        ...payload.data,
        isHeuristicNotice: Boolean(payload.isHeuristicNotice),
      } as ThreatScanResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Có lỗi khi phân tích. Hãy kiểm tra kết nối mạng và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const status = result ? getStatus(result.overallStatus) : null;
  const StatusIcon = status?.icon;

  return (
    <div className="min-h-screen bg-[#0b1424] text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <button type="button" onClick={() => onTabChange('home')} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Trang chủ
        </button>

        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-cyan-300">
            <ScanSearch className="h-4 w-4" />
            AI DEEPFAKE SCANNER
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold">Kiểm tra ảnh hoặc video</h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-300">
            Tải nội dung em đang nghi ngờ. Hệ thống sẽ tìm các dấu hiệu bất thường và giải thích kết quả bằng ngôn ngữ dễ hiểu.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <section className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#111f34] p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">1. Chọn nội dung</h2>
              <span className="text-[11px] text-slate-500">Tối đa 40 MB</span>
            </div>

            {!selectedFile ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-4 flex min-h-52 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-cyan-300/30 bg-[#0b1729] px-5 py-7 text-center transition hover:border-cyan-200/70 hover:bg-cyan-300/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-200">
                  <Upload className="h-7 w-7" />
                </span>
                <span className="mt-4 font-bold">Chạm để chọn tệp</span>
                <span className="mt-2 text-xs leading-relaxed text-slate-400">Ảnh JPG, PNG, WEBP hoặc video MP4, WEBM</span>
              </button>
            ) : (
              <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#0b1729]">
                {videoSampled ? (
                  <div className="grid grid-cols-3 gap-2 bg-black p-2">
                    {videoFramePreviews.map((sample, index) => (
                      <div key={sample.timestampSeconds} className="min-w-0">
                        <img src={sample.url} alt={`Khung hình mẫu ${index + 1}`} className="aspect-video w-full rounded bg-[#101c30] object-contain" />
                        <p className="mt-1 flex items-center justify-center gap-1 text-[10px] text-cyan-100"><Clock className="h-3 w-3" /> {formatTimestamp(sample.timestampSeconds)}</p>
                      </div>
                    ))}
                  </div>
                ) : previewUrl ? (
                  <img src={previewUrl} alt="Ảnh được chọn để phân tích" className="max-h-64 w-full bg-black object-contain" />
                ) : null}
                <div className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      {videoSampled ? <FileVideo className="h-4 w-4 shrink-0 text-cyan-200" /> : <FileImage className="h-4 w-4 shrink-0 text-cyan-200" />}
                      <span className="truncate">{originalFileName}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {videoSampled ? `Đã lấy ${selectedFrames.length} khung hình mẫu ở các thời điểm khác nhau; chưa phân tích toàn bộ video.` : 'Ảnh sẽ được gửi đi phân tích sau khi em nhấn nút bên dưới.'}
                    </p>
                  </div>
                  <button type="button" onClick={clearSelection} aria-label="Bỏ tệp đã chọn" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              className="hidden"
              onChange={(event) => void selectFile(event.target.files?.[0])}
            />

            <label className="mt-5 block text-sm font-semibold text-slate-200" htmlFor="student-scan-context">
              Thông tin thêm (không bắt buộc)
            </label>
            <textarea
              id="student-scan-context"
              value={notes}
              onChange={(event) => setNotes(event.target.value.slice(0, 1000))}
              rows={3}
              maxLength={1000}
              placeholder="Ví dụ: Em nhận được video này trong một nhóm chat..."
              className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#0b1729] p-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-300/60"
            />
            <div className="mt-1 text-right text-[10px] text-slate-500">{notes.length}/1000</div>

            {error && (
              <div role="alert" className="mt-4 rounded-xl border border-rose-300/30 bg-rose-300/10 p-3 text-sm leading-relaxed text-rose-100">
                {error}
              </div>
            )}

            {aiConfigured === false && (
              <div role="status" className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-xs leading-relaxed text-amber-100">
                Máy chủ chưa xác nhận được dịch vụ AI. Lượt kiểm tra có thể chưa thực hiện được; em hãy thử lại sau hoặc báo cho giáo viên quản lý website.
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleScan()}
              disabled={!selectedFile || loading}
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-bold text-[#071321] transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ScanSearch className="h-5 w-5" />}
              {loading ? 'Đang phân tích...' : 'Bắt đầu kiểm tra'}
            </button>

            <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
              <p>Video được lấy tối đa 3 khung hình ở các thời điểm khác nhau và gửi chung trong một lượt phân tích. Công cụ chưa phân tích toàn bộ chuyển động hoặc âm thanh.</p>
            </div>
          </section>

          <section className="lg:col-span-3 rounded-2xl border border-white/10 bg-[#111f34] p-5 sm:p-6 min-h-[360px]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">2. Kết quả kiểm tra</h2>
              {result && <button type="button" onClick={clearSelection} className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-200 hover:underline"><RotateCcw className="h-3.5 w-3.5" /> Kiểm tra nội dung khác</button>}
            </div>

            {!result && !loading && (
              <div className="flex min-h-[290px] flex-col items-center justify-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-200">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <h3 className="mt-5 text-lg font-bold">Kết quả sẽ hiển thị ở đây</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">Sau khi kiểm tra, em sẽ thấy phần nhận định, dấu hiệu được phát hiện và hướng dẫn các bước tiếp theo.</p>
              </div>
            )}

            {loading && (
              <div className="flex min-h-[290px] flex-col items-center justify-center text-center" role="status" aria-live="polite">
                <LoaderCircle className="h-10 w-10 animate-spin text-cyan-200" />
                <h3 className="mt-5 text-lg font-bold">AI đang phân tích nội dung</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">{videoSampled ? 'AI đang đối chiếu các khung hình mẫu; kết quả chỉ áp dụng trong phạm vi đã lấy mẫu.' : 'AI đang xem xét ảnh và tìm những dấu hiệu có thể quan sát được.'} Không đóng trang trong lúc kiểm tra.</p>
              </div>
            )}

            {result && status && StatusIcon && (
              <div className="mt-5 space-y-5">
                <div className={'rounded-xl border p-4 ' + status.className}>
                  <div className="flex items-start gap-3">
                    <StatusIcon className="mt-0.5 h-6 w-6 shrink-0" />
                    <div>
                      <h3 className="font-bold">{status.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed opacity-90">{result.summary || status.description}</p>
                    </div>
                  </div>
                  <p className="mt-3 border-t border-current/15 pt-3 text-xs leading-relaxed opacity-80">{status.description}</p>
                </div>

                {result.isHeuristicNotice && (
                  <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-xs leading-relaxed text-amber-100">
                    AI chưa hoàn tất phân tích hình ảnh. Kết quả dự phòng không thể xác định ảnh thật hay giả. Hãy kiểm tra nguồn bằng các cách khác.
                  </div>
                )}

                <div>
                  <h3 className="font-bold">Dấu hiệu được ghi nhận</h3>
                  {result.imageAuthenticity?.observations?.length ? (
                    <ul className="mt-3 space-y-2">
                      {result.imageAuthenticity.observations.slice(0, 6).map((item, index) => (
                        <li key={index} className="rounded-lg border border-white/10 bg-[#0b1729] p-3 text-sm leading-relaxed text-slate-300">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">{item.category}</span>
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${item.severity === 'high' ? 'bg-rose-300/15 text-rose-200' : item.severity === 'medium' ? 'bg-amber-300/15 text-amber-100' : 'bg-slate-500/20 text-slate-300'}`}>{item.severity === 'high' ? 'Cần chú ý' : item.severity === 'medium' ? 'Mức vừa' : 'Mức thấp'}</span>
                            {videoSampled && Number.isInteger(item.frameIndex) && (
                              <span className="rounded bg-cyan-300/10 px-1.5 py-0.5 text-[10px] text-cyan-100">
                                Khung hình {Number(item.frameIndex) + 1}{(() => {
                                  const sample = result.videoFrameSamples?.find((entry) => entry.frameIndex === item.frameIndex);
                                  return sample && sample.timestampSeconds !== null ? ` · ${formatTimestamp(sample.timestampSeconds)}` : '';
                                })()}
                              </span>
                            )}
                          </div>
                          <p>{item.observation}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">Hệ thống không ghi nhận được dấu hiệu cụ thể. Điều này không đồng nghĩa nội dung đã được xác minh là thật.</p>
                  )}
                </div>

                {(result.scamRisks?.detected || result.impersonationRisks?.detected || result.youthRisks?.detected) && (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4">
                    <h3 className="font-bold text-amber-100">Lưu ý về rủi ro đi kèm</h3>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-300">
                      {result.scamRisks?.detected && <li>• Có nội dung cần chú ý về nguy cơ lừa đảo.</li>}
                      {result.impersonationRisks?.detected && <li>• Có dấu hiệu cần xác minh về việc mạo danh.</li>}
                      {result.youthRisks?.detected && <li>• Có thể có rủi ro liên quan đến quyền riêng tư hoặc an toàn học sinh.</li>}
                    </ul>
                  </div>
                )}

                {(result.sourcesAndEvidence?.unverifiedGaps?.length || result.sourcesAndEvidence?.analyzedLinks?.length) ? (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4">
                    <h3 className="font-bold text-amber-100">Điều chưa thể xác minh</h3>
                    {result.sourcesAndEvidence?.unverifiedGaps?.length ? (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-300">
                        {result.sourcesAndEvidence.unverifiedGaps.slice(0, 5).map((gap, index) => <li key={index}>{gap}</li>)}
                      </ul>
                    ) : <p className="mt-2 text-sm text-slate-300">AI chưa ghi nhận khoảng trống xác minh cụ thể; điều này không có nghĩa nguồn đã được xác thực.</p>}
                    {result.sourcesAndEvidence?.analyzedLinks?.length ? (
                      <div className="mt-3 border-t border-amber-200/10 pt-3">
                        <p className="text-xs font-bold text-slate-200">Đường dẫn nhìn thấy trong nội dung</p>
                        {result.sourcesAndEvidence.analyzedLinks.slice(0, 3).map((link, index) => (
                          <div key={index} className="mt-2 break-all text-xs text-slate-300">
                            <span className="font-semibold">{link.url}</span>
                            <p className="mt-1 text-slate-400">{link.warning}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {videoSampled && result.videoFrameSamples?.length ? (
                  <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4">
                    <h3 className="font-bold text-cyan-100">Phạm vi video đã kiểm tra</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.videoFrameSamples.map((sample) => (
                        <span key={sample.frameIndex} className="rounded-lg bg-[#0b1729] px-2.5 py-1.5 text-xs text-slate-200">
                          Khung {sample.frameIndex + 1}{sample.timestampSeconds !== null ? ` · ${formatTimestamp(sample.timestampSeconds)}` : ''}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">Các mốc trên là ảnh mẫu, không đại diện cho mọi thời điểm trong video. Âm thanh và chuyển động liên tục chưa được phân tích.</p>
                  </div>
                ) : null}

                <div>
                  <h3 className="font-bold">Em nên làm gì tiếp theo?</h3>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-white/10 bg-[#0b1729] p-3">
                      <p className="text-xs font-bold text-cyan-200">1. DỪNG LẠI</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{result.actionGuidance?.step1Stop || 'Không vội chia sẻ, chuyển tiền hoặc làm theo yêu cầu trong nội dung.'}</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#0b1729] p-3">
                      <p className="text-xs font-bold text-cyan-200">2. KIỂM CHỨNG</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{result.actionGuidance?.step2Verify?.slice(0, 2).join(' ') || 'Tìm nguồn đăng ban đầu và đối chiếu với kênh đáng tin cậy.'}</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#0b1729] p-3">
                      <p className="text-xs font-bold text-cyan-200">3. BẢO VỆ</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{result.actionGuidance?.step3Protect?.slice(0, 2).join(' ') || 'Không gửi mã OTP, mật khẩu, hình ảnh riêng tư hoặc thông tin cá nhân.'}</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#0b1729] p-3">
                      <p className="text-xs font-bold text-cyan-200">4. TÌM TRỢ GIÚP</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{result.actionGuidance?.step4GetHelp?.slice(0, 2).join(' ') || 'Trao đổi với cha mẹ, thầy cô hoặc người lớn đáng tin cậy.'}</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0b1729] p-4 text-xs leading-relaxed text-slate-400">
                  <div className="flex items-center gap-2 font-bold text-slate-200"><Info className="h-4 w-4 text-cyan-200" /> Giới hạn của công cụ</div>
                  <p className="mt-2">AI có thể nhận diện sai hoặc bỏ sót. Không dùng kết quả này để khẳng định một người đã tạo deepfake, buộc tội hoặc lan truyền nội dung. Hãy xác minh với nguồn độc lập.</p>
                  {result.scientificDisclaimer && <p className="mt-2">{result.scientificDisclaimer}</p>}
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="mt-6 rounded-xl border border-white/10 bg-[#101c30] p-4 text-xs leading-relaxed text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-200"><ShieldAlert className="h-4 w-4 text-cyan-200" /> Quyền riêng tư</div>
          <p className="mt-2">Tệp chỉ được gửi đến máy chủ để yêu cầu phân tích khi em nhấn “Bắt đầu kiểm tra”. Máy chủ chuyển nội dung tới nhà cung cấp AI đã cấu hình. Không tải ảnh riêng tư hoặc thông tin nhạy cảm của bản thân hay người khác.</p>
        </div>
      </div>
    </div>
  );
};
