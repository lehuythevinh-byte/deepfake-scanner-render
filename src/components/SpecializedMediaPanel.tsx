import React, { useEffect, useRef, useState } from 'react';

type MediaKind = 'audio' | 'document';
type ApiResult = {
  success?: boolean;
  reportId?: string;
  job?: { id: string; status: string };
  data?: any;
  error?: string;
  message?: string;
};

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BYTES = 12 * 1024 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function percent(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    ? (value * 100).toFixed(1) + '%'
    : 'Không có điểm';
}

function statusLabel(value: string): string {
  if (value === 'suspicious') return 'Có tín hiệu cần xác minh';
  if (value === 'no_obvious_anomalies') return 'Chưa ghi nhận tín hiệu rõ';
  return 'Chưa đủ dữ liệu để kết luận';
}

function resolvedAudioMime(file: File): string {
  if (file.type) return file.type;
  const extension = file.name.toLowerCase().split('.').pop() || '';
  const map: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', flac: 'audio/flac', aac: 'audio/aac' };
  return map[extension] || '';
}

function fileKindIsValid(file: File, kind: MediaKind): boolean {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (kind === 'document') return ext === 'pdf' && (file.type === 'application/pdf' || file.type === '');
  const audioTypes: Record<string, string[]> = {
    mp3: ['audio/mpeg', 'audio/mp3', 'audio/mpeg; codecs=mp3'],
    wav: ['audio/wav', 'audio/x-wav', 'audio/wave'],
    m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
    ogg: ['audio/ogg', 'application/ogg'],
    flac: ['audio/flac', 'audio/x-flac'],
    aac: ['audio/aac', 'audio/x-aac'],
  };
  return Boolean(audioTypes[ext]?.includes(file.type.toLowerCase()) || (audioTypes[ext] && file.type === ''));
}

interface SpecializedMediaPanelProps {
  /** Hide the legacy PDF surface while keeping its implementation available. */
  showDocument?: boolean;
}

export const SpecializedMediaPanel: React.FC<SpecializedMediaPanelProps> = ({ showDocument = true }) => {
  const [kind, setKind] = useState<MediaKind>('audio');
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [jobId, setJobId] = useState('');
  const [jobState, setJobState] = useState('');
  const [reportId, setReportId] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const savedJob = window.sessionStorage.getItem('dfscan_stage6_pdf_job') || '';
    if (savedJob && showDocument) {
      setJobId(savedJob);
      setKind('document');
      void pollDocument(savedJob);
    }
    return () => { mountedRef.current = false; };
  }, [showDocument]);

  const pollDocument = async (id: string) => {
    setBusy(true);
    setJobState('running');
    setProgress('Đang chờ detector PDF xử lý hình ảnh nhúng…');
    let retryDelayMs = 2000;
    for (let attempt = 0; attempt < 180; attempt += 1) {
      await wait(retryDelayMs);
      if (!mountedRef.current) return;
      let response: Response;
      try {
        response = await fetch('/api/scan/document-jobs/' + encodeURIComponent(id), {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });
      } catch {
        setProgress('Mất kết nối tạm thời. Tiến trình vẫn được lưu; hãy tải lại trang để tiếp tục kiểm tra.');
        setBusy(false);
        return;
      }
      const payload: ApiResult = await response.json().catch(() => ({}));
      if (response.status === 429 || response.status >= 500) {
        retryDelayMs = 5000;
        setProgress('Detector đang bận hoặc tạm thời không phản hồi. Hệ thống sẽ giảm nhịp kiểm tra và thử lại.');
        continue;
      }
      retryDelayMs = 2000;
      if (!response.ok || !payload.success) {
        setError(payload.message || 'Không thể lấy trạng thái tiến trình PDF.');
        setBusy(false);
        setJobState('failed');
        if (response.status === 410 || response.status === 404) {
          window.sessionStorage.removeItem('dfscan_stage6_pdf_job');
          setJobId('');
        }
        return;
      }
      if (payload.data) setResult(payload.data);
      if (payload.data?.reportId) setReportId(payload.data.reportId);
      const state = payload.job?.status || 'running';
      setJobState(state);
      if (state !== 'running') {
        window.sessionStorage.removeItem('dfscan_stage6_pdf_job');
        setJobId('');
        setBusy(false);
        setProgress(state === 'completed' ? 'Đã nhận kết quả cuối cùng.' : 'Detector không hoàn thành; các lớp bằng chứng khác vẫn được giữ riêng.');
        return;
      }
    }
    setBusy(false);
    setProgress('Quá thời gian chờ trong màn hình này. Tiến trình còn lưu tối đa 24 giờ; tải lại trang để tiếp tục polling.');
  };

  const chooseKind = (next: MediaKind) => {
    if (busy) return;
    setKind(next);
    setFile(null);
    setConsent(false);
    setError('');
    setResult(null);
    setProgress('');
    setJobState('');
    setReportId('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const chooseFile = (candidate?: File) => {
    if (!candidate) return;
    setError('');
    setResult(null);
    setReportId('');
    setProgress('');
    setJobState('');
    const limit = kind === 'audio' ? MAX_AUDIO_BYTES : MAX_PDF_BYTES;
    if (candidate.size <= 0 || candidate.size > limit) {
      setFile(null);
      setError(kind === 'audio' ? 'Âm thanh phải có dung lượng từ 1 byte đến 15MB.' : 'PDF phải có dung lượng từ 1 byte đến 12MB.');
      return;
    }
    if (!fileKindIsValid(candidate, kind)) {
      setFile(null);
      setError(kind === 'audio'
        ? 'Chỉ hỗ trợ MP3, WAV, M4A, OGG, FLAC hoặc AAC.'
        : 'Chỉ hỗ trợ PDF.');
      return;
    }
    setFile(candidate);
    setConsent(false);
  };

  const startScan = async () => {
    if (!file || !consent || busy) return;
    setBusy(true);
    setError('');
    setResult(null);
    setProgress('Đang kiểm tra dữ liệu tệp và gửi tới detector chuyên dụng…');
    try {
      const dataUrl = await readAsDataUrl(file);
      const base64Payload = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const response = await fetch(kind === 'audio' ? '/api/scan/audio' : '/api/scan/document', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kind === 'audio'
          ? { consent: true, mimeType: resolvedAudioMime(file), fileName: file.name, audioBase64: base64Payload }
          : { consent: true, mimeType: 'application/pdf', fileName: file.name, documentBase64: base64Payload }),
      });
      const payload: ApiResult = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || payload.error || 'Không thể phân tích tệp.');
      }
      if (payload.data) setResult(payload.data);
      if (payload.reportId) setReportId(payload.reportId);
      if (kind === 'document' && payload.job?.id) {
        const id = payload.job.id;
        setJobId(id);
        window.sessionStorage.setItem('dfscan_stage6_pdf_job', id);
        setJobState('running');
        setProgress('PDF đã được tiếp nhận. Đang theo dõi job lưu trạng thái trong tài khoản…');
        await pollDocument(id);
      } else {
        setJobState('completed');
        setProgress('Đã hoàn thành lượt kiểm tra.');
        setBusy(false);
      }
    } catch (err: any) {
      setError(err?.message || 'Không thể hoàn thành lượt kiểm tra. Không có kết luận âm tính khi provider lỗi.');
      setBusy(false);
      setProgress('');
    }
  };

  const audio = result?.audioEvidence;
  const documentEvidence = result?.documentEvidence;
  const chunks = Array.isArray(audio?.chunks) ? audio.chunks : [];
  const docSignals = Array.isArray(documentEvidence?.structure?.signals) ? documentEvidence.structure.signals : [];
  const embeddedImages = Array.isArray(documentEvidence?.resemble?.images) ? documentEvidence.resemble.images : [];
  const docCoverage = documentEvidence?.coverage || {};
  const skippedMedia = Array.isArray(docCoverage.skipped) ? docCoverage.skipped : [];
  const skipReasonLabels: Record<string, string> = {
    too_small: 'Ảnh quá nhỏ',
    duplicate: 'Ảnh trùng lặp',
    unsupported: 'Không hỗ trợ định dạng',
    extraction_failed: 'Không trích xuất được ảnh',
    page_not_selected: 'Trang không nằm trong phạm vi chọn',
    image_limit_reached: 'Vượt giới hạn số ảnh',
    unknown: 'Không rõ lý do',
  };

  return (
    <section className="df-media-audio-panel mt-6 rounded-2xl border border-cyan-400/20 bg-[#101c32]/80 p-4 sm:p-5 space-y-4" aria-labelledby="media-audio-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-300">{showDocument ? 'DETECTOR CHUYÊN DỤNG' : 'PHÂN TÍCH ĐA PHƯƠNG TIỆN'}</div>
          <h2 id="media-audio-title" className="mt-1 text-base font-bold text-white">{showDocument ? 'Âm thanh & tài liệu' : 'Phân tích âm thanh'}</h2>
          <p className="mt-1 text-xs text-slate-400">{showDocument ? 'Quét giả giọng và rà soát tài liệu theo từng lớp bằng chứng.' : 'Âm thanh được xử lý ngay trong khu vực phân tích đa phương tiện; detector đánh giá theo từng đoạn, không suy đoán danh tính người nói.'}</p>
        </div>
        <span className="rounded-full border border-white/10 bg-slate-950/30 px-3 py-1 text-[10px] text-slate-300">Không lưu tệp gốc</span>
      </div>

      {showDocument && <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => chooseKind('audio')} disabled={busy}
          className={`rounded-xl border px-3 py-3 text-left transition ${kind === 'audio' ? 'border-cyan-300 bg-cyan-400/10 text-white' : 'border-slate-700 bg-slate-900/40 text-slate-400'}`}>
          <span className="block text-sm font-semibold">Âm thanh</span>
          <span className="mt-1 block text-[10px] opacity-75">MP3 · WAV · M4A · OGG · FLAC · AAC</span>
        </button>
        <button type="button" onClick={() => chooseKind('document')} disabled={busy}
          className={`rounded-xl border px-3 py-3 text-left transition ${kind === 'document' ? 'border-cyan-300 bg-cyan-400/10 text-white' : 'border-slate-700 bg-slate-900/40 text-slate-400'}`}>
          <span className="block text-sm font-semibold">Tài liệu PDF</span>
          <span className="mt-1 block text-[10px] opacity-75">Kiểm tra cấu trúc + nội dung + ảnh nhúng</span>
        </button>
      </div>}

      <div className="rounded-xl border border-dashed border-slate-600 bg-slate-950/30 p-4">
        <input ref={inputRef} type="file" className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-400/15 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-cyan-100"
          accept={kind === 'audio' || !showDocument ? '.mp3,.wav,.m4a,.ogg,.flac,.aac,audio/*' : 'application/pdf,.pdf'}
          disabled={busy} onChange={(event) => chooseFile(event.target.files?.[0])} />
        {file && <p className="mt-2 text-[11px] text-slate-300">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          {kind === 'audio'
            ? 'Giới hạn 15MB. Detector đánh giá âm thanh tổng hợp theo đoạn. Không tự động chép lời hoặc nhận diện danh tính người nói.'
            : 'Giới hạn 12MB. PDF được kiểm tra cấu trúc cục bộ, Claude đọc nội dung và Resemble rà các ảnh nhúng khi API đã cấu hình.'}
        </p>
      </div>

      <label className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
        <input type="checkbox" className="mt-0.5 accent-cyan-400" checked={consent} disabled={busy} onChange={(event) => setConsent(event.target.checked)} />
        <span>
          Tôi đồng ý gửi {kind === 'audio' ? 'tệp âm thanh' : 'tài liệu PDF'} đến dịch vụ phân tích tương ứng. Kết quả sẽ được lưu dưới dạng metadata và bằng chứng đã lọc; tệp gốc, transcript/OCR thô không được lưu trong lịch sử.
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void startScan()} disabled={!file || !consent || busy}
          className="rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? 'Đang phân tích…' : kind === 'audio' ? 'Phân tích âm thanh' : 'Phân tích PDF'}
        </button>
        {busy && <span className="text-[11px] text-cyan-200">{progress}</span>}
        {!busy && progress && <span className="text-[11px] text-slate-400">{progress}</span>}
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div>}

      {result && (
        <div className="rounded-xl border border-cyan-300/20 bg-slate-950/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-white">{statusLabel(result.overallStatus)}</div>
            <div className="text-[10px] font-mono text-slate-400">{result.reportId || reportId || 'Báo cáo chưa có mã'}</div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{result.summary}</p>
          {kind === 'audio' && audio && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Nhãn detector</div><div className="mt-1 text-sm font-bold text-white">{audio.verdict}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Điểm tổng hợp</div><div className="mt-1 text-sm font-bold text-white">{percent(audio.aggregateScore)}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Consistency</div><div className="mt-1 text-sm font-bold text-white">{percent(audio.consistency)}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">C2PA</div><div className="mt-1 text-sm font-bold text-white">{audio.c2pa?.validationState || 'unknown'}</div></div>
              </div>
              {chunks.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-[11px]"><thead className="text-slate-500"><tr><th className="py-2">Đoạn</th><th>Bắt đầu</th><th>Kết thúc</th><th>Điểm</th></tr></thead><tbody>{chunks.map((chunk: any) => <tr key={chunk.index} className="border-t border-white/5 text-slate-300"><td className="py-2">{chunk.index + 1}</td><td>{chunk.startSeconds}s</td><td>{chunk.endSeconds}s</td><td>{percent(chunk.score)}</td></tr>)}</tbody></table></div>}
              <p className="text-[10px] text-slate-500">Nhãn “real” không chứng minh danh tính người nói, nguồn ghi âm hay nội dung là thật. Điểm detector không phải xác suất pháp lý.</p>
            </div>
          )}
          {showDocument && kind === 'document' && documentEvidence && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Số trang ước lượng</div><div className="mt-1 text-sm font-bold text-white">{documentEvidence.structure?.pageCountEstimate ?? '—'}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Claude</div><div className="mt-1 text-sm font-bold text-white">{documentEvidence.claude?.status || 'unknown'}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Resemble PDF</div><div className="mt-1 text-sm font-bold text-white">{documentEvidence.resemble?.status || 'unknown'}</div></div>
                <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-500">Ảnh gắn nhãn fake</div><div className="mt-1 text-sm font-bold text-white">{documentEvidence.resemble?.fakeCount ?? '—'}</div></div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-white">Độ phủ kiểm tra</div>
                  <span className="text-[10px] text-cyan-200">{docCoverage.label || 'Chưa xác định được độ phủ'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                  <div><div className="text-slate-500">Trang đã quét</div><div className="mt-1 font-semibold text-white">{docCoverage.pagesScanned ?? '—'} / {docCoverage.pageCount ?? documentEvidence.resemble?.pageCount ?? '—'}</div></div>
                  <div><div className="text-slate-500">Trang chưa quét</div><div className="mt-1 font-semibold text-white">{docCoverage.pagesNotScanned ?? '—'}</div></div>
                  <div><div className="text-slate-500">Ảnh đã phân tích</div><div className="mt-1 font-semibold text-white">{docCoverage.imagesAnalyzed ?? documentEvidence.resemble?.imagesAnalyzed ?? '—'} / {docCoverage.imagesFound ?? documentEvidence.resemble?.imagesFound ?? '—'}</div></div>
                  <div><div className="text-slate-500">Ảnh lỗi / bỏ qua</div><div className="mt-1 font-semibold text-white">{docCoverage.imagesFailed ?? '—'} / {docCoverage.skippedCount ?? '—'}</div></div>
                </div>
                {docCoverage.pagesSelected && <p className="text-[10px] text-slate-400">Phạm vi trang gửi detector: {docCoverage.pagesSelected}</p>}
                {skippedMedia.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold text-amber-200">Một số mục bị bỏ qua</div>
                    {skippedMedia.slice(0, 8).map((entry: any, index: number) => (
                      <div key={(entry.page ?? 'x') + '-' + (entry.index ?? index) + '-' + index} className="text-[10px] text-slate-400">
                        Trang {entry.page ?? '—'} · ảnh {entry.index ?? '—'} · {skipReasonLabels[entry.reason] || skipReasonLabels.unknown}
                      </div>
                    ))}
                    {skippedMedia.length > 8 && <div className="text-[10px] text-slate-500">Còn {skippedMedia.length - 8} mục khác đã được rút gọn.</div>}
                  </div>
                )}
              </div>
              {docSignals.length > 0 && <div className="space-y-2"><div className="text-xs font-semibold text-white">Tín hiệu cấu trúc PDF</div>{docSignals.map((signal: any, index: number) => <div key={signal.code + index} className="rounded-lg bg-slate-900 p-3"><div className="text-xs font-semibold text-amber-200">{signal.title}</div><div className="mt-1 text-[11px] text-slate-300">{signal.explanation}</div><div className="mt-1 text-[10px] text-slate-500">{signal.limitation}</div></div>)}</div>}
              {documentEvidence.claude?.observations?.length > 0 && <div className="space-y-2"><div className="text-xs font-semibold text-white">Claude · nội dung cần đối chiếu</div>{documentEvidence.claude.observations.map((observation: any, index: number) => <div key={index} className="rounded-lg bg-slate-900 p-3"><div className="text-xs font-semibold text-cyan-200">{observation.category} · trang {observation.page ?? '—'}</div><div className="mt-1 text-[11px] text-slate-300">{observation.description}</div></div>)}</div>}
              {embeddedImages.length > 0 && <div className="text-[11px] text-slate-400">Ảnh nhúng đã xem: {documentEvidence.resemble.imagesAnalyzed ?? embeddedImages.length}; tổng trang đã quét: {documentEvidence.resemble.pagesScanned ?? '—'}.</div>}
              <p className="text-[10px] leading-relaxed text-slate-500">Resemble kiểm tra ảnh nhúng, không kiểm tra toàn bộ lớp chữ/vector. Marker chữ ký chưa phải xác thực chữ ký số. Tín hiệu cấu trúc có thể xuất hiện trong PDF hợp lệ.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

