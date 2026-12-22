import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, History, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';

type ModerationEvent = { id: string; fromStatus: string | null; toStatus: string; note: string; actorName: string; createdAt: string };
type ModerationDraft = { status: 'pending' | 'under_review' | 'published' | 'rejected' | 'taken_down'; publicTitle: string; publicSummary: string; sourceUrl: string; reviewerNote: string };
type CommunityReport = {
  id: string;
  reportKind: string;
  url: string | null;
  domain: string | null;
  summary: string;
  status: 'pending' | 'under_review' | 'published' | 'rejected' | 'taken_down';
  publicTitle: string | null;
  publicSummary: string | null;
  sourceUrl: string | null;
  reviewerNote: string;
  createdAt: string;
  reviewedAt: string | null;
  lastCheckedAt: string | null;
  expiresAt: string | null;
  submitterName: string;
};
const labels: Record<CommunityReport['status'], string> = {
  pending: 'Chờ duyệt', under_review: 'Đang xem xét', published: 'Đã công bố',
  rejected: 'Từ chối', taken_down: 'Đã gỡ',
};
const kindLabels: Record<string, string> = {
  phishing_url: 'URL nghi giả mạo', impersonation: 'Mạo danh',
  deepfake_abuse: 'Lạm dụng Deepfake', scam_message: 'Tin nhắn lừa đảo', other: 'Khác',
};

export const CommunityThreatModerationPanel: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ModerationDraft>>({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expandedEventsId, setExpandedEventsId] = useState<string | null>(null);
  const [eventsByReport, setEventsByReport] = useState<Record<string, ModerationEvent[]>>({});
  const [eventsLoadingId, setEventsLoadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/community-threat-reports?status=' + encodeURIComponent(statusFilter), { credentials: 'same-origin', cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Không tải được báo cáo.');
      const next = Array.isArray(data.reports) ? data.reports as CommunityReport[] : [];
      setReports(next);
      setDrafts(Object.fromEntries(next.map((report) => [report.id, {
        status: report.status,
        publicTitle: report.publicTitle || '',
        publicSummary: report.publicSummary || '',
        sourceUrl: report.sourceUrl || '',
        reviewerNote: report.reviewerNote || '',
      }])));
    } catch (err: any) { setError(err?.message || 'Không tải được hàng đợi kiểm duyệt.'); }
    finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const update = (id: string, field: keyof ModerationDraft, value: string) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], [field]: value } as ModerationDraft }));
  };

  const toggleEvents = async (reportId: string) => {
    if (expandedEventsId === reportId) { setExpandedEventsId(null); return; }
    setExpandedEventsId(reportId);
    if (eventsByReport[reportId]) return;
    setEventsLoadingId(reportId);
    try {
      const response = await fetch('/api/admin/community-threat-reports/' + encodeURIComponent(reportId) + '/events', { credentials: 'same-origin', cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Không tải được lịch sử kiểm duyệt.');
      setEventsByReport((current) => ({ ...current, [reportId]: Array.isArray(data.events) ? data.events : [] }));
    } catch (err: any) {
      setError(err?.message || 'Không tải được lịch sử kiểm duyệt.');
    } finally { setEventsLoadingId(null); }
  };

  const save = async (report: CommunityReport) => {
    const draft = drafts[report.id];
    if (!draft) return;
    setSavingId(report.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/community-threat-reports/' + encodeURIComponent(report.id), {
        method: 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Không lưu được quyết định.');
      setNotice('Đã lưu trạng thái kiểm duyệt cho báo cáo #' + report.id + '.');
      await load();
    } catch (err: any) { setError(err?.message || 'Không lưu được quyết định kiểm duyệt.'); }
    finally { setSavingId(null); }
  };

  return (
    <section className="rounded-2xl border border-[#243956] bg-[#13233b] overflow-hidden space-y-0">
      <div className="p-4 sm:p-5 border-b border-[#243956] flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-lg font-bold text-white"><ShieldCheck className="w-5 h-5 text-violet-200" /> Kiểm duyệt báo cáo cộng đồng</h2><p className="mt-1 text-xs text-slate-400">Chỉ cảnh báo đã duyệt với nguồn HTTPS, tiêu đề và tóm tắt được biên tập mới xuất hiện trong feed công khai.</p></div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-[#35506d] px-3 py-2 text-xs text-slate-200 disabled:opacity-50"><RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Làm mới</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 p-4 border-b border-[#243956]">
        {(['pending','under_review','published','rejected','taken_down','all'] as const).map((status) => <button key={status} type="button" onClick={() => setStatusFilter(status)} className={'rounded-lg border px-3 py-2 text-xs ' + (statusFilter === status ? 'border-[#55DDF2]/50 bg-[#55DDF2]/10 text-[#a9eaf5]' : 'border-[#35506d] text-slate-400')}>{status === 'all' ? 'Tất cả' : labels[status]}</button>)}
      </div>
      {notice && <div role="status" className="m-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"><CheckCircle2 className="mr-2 inline h-4 w-4" />{notice}</div>}
      {error && <div role="alert" className="m-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"><AlertTriangle className="mr-2 inline h-4 w-4" />{error}</div>}
      {loading && reports.length === 0 ? <div className="p-10 text-center text-slate-400"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Đang tải hàng đợi…</div> : reports.length === 0 ? <p className="p-8 text-center text-xs text-slate-500">Không có báo cáo trong bộ lọc này.</p> : (
        <div className="divide-y divide-[#243956]">
          {reports.map((report) => {
            const draft = drafts[report.id];
            if (!draft) return null;
            return <article key={report.id} className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h3 className="text-sm font-bold text-white">#{report.id} · {kindLabels[report.reportKind] || 'Báo cáo khác'}</h3><p className="mt-1 text-[10px] text-slate-500">Gửi {new Date(report.createdAt).toLocaleString('vi-VN')} · {report.submitterName}</p></div>
                <span className="rounded-full border border-slate-600 px-2 py-1 text-[10px] text-slate-300">{labels[report.status]}</span>
              </div>
              {report.domain && <p className="break-all text-xs text-cyan-200">Tên miền: {report.domain}</p>}
              {report.url && <p className="break-all text-[11px] text-slate-400">URL đã lưu (query đã loại bỏ): {report.url}</p>}
              {report.expiresAt && <p className="text-[10px] text-amber-200">Hạn công khai hiện tại: {new Date(report.expiresAt).toLocaleString('vi-VN')} (công bố lại sẽ gia hạn 30 ngày).</p>}
              <p className="whitespace-pre-wrap rounded-xl border border-slate-700 bg-[#0e1a2d] p-3 text-xs leading-relaxed text-slate-200">{report.summary}</p>
              <button type="button" onClick={() => void toggleEvents(report.id)} className="inline-flex items-center gap-2 text-[11px] text-cyan-200 hover:underline">
                <History className="h-3.5 w-3.5" /> {expandedEventsId === report.id ? 'Ẩn lịch sử kiểm duyệt' : 'Xem lịch sử kiểm duyệt'}
              </button>
              {expandedEventsId === report.id && (
                <div className="space-y-2 rounded-xl border border-slate-700 bg-[#0e1a2d] p-3">
                  {eventsLoadingId === report.id ? <p className="text-xs text-slate-400">Đang tải lịch sử…</p> :
                    (eventsByReport[report.id] || []).length === 0 ? <p className="text-xs text-slate-500">Chưa có sự kiện kiểm duyệt.</p> :
                    (eventsByReport[report.id] || []).map((event) => (
                      <div key={event.id} className="border-b border-slate-700 pb-2 last:border-0 last:pb-0">
                        <p className="text-[11px] font-semibold text-slate-200">{event.fromStatus || 'Tạo mới'} → {event.toStatus} · {event.actorName}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{new Date(event.createdAt).toLocaleString('vi-VN')}</p>
                        {event.note && <p className="mt-1 text-xs text-slate-400">{event.note}</p>}
                      </div>
                    ))}
                </div>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-[11px] text-slate-400">Trạng thái<select value={draft.status} onChange={(event) => update(report.id,'status',event.target.value)} className="mt-1 block w-full rounded-lg border border-[#35506d] bg-[#091426] p-2 text-sm text-white">{(['under_review','published','rejected','taken_down'] as const).map((status) => <option key={status} value={status}>{labels[status]}</option>)}</select></label>
                <label className="text-[11px] text-slate-400">Nguồn HTTPS công khai (bắt buộc để công bố)<input value={draft.sourceUrl} onChange={(event) => update(report.id,'sourceUrl',event.target.value)} placeholder="https://..." className="mt-1 block w-full rounded-lg border border-[#35506d] bg-[#091426] p-2 text-sm text-white" /></label>
                <label className="text-[11px] text-slate-400 md:col-span-2">Tiêu đề công khai (8–160 ký tự)<input value={draft.publicTitle} onChange={(event) => update(report.id,'publicTitle',event.target.value)} maxLength={160} className="mt-1 block w-full rounded-lg border border-[#35506d] bg-[#091426] p-2 text-sm text-white" /></label>
                <label className="text-[11px] text-slate-400 md:col-span-2">Tóm tắt công khai (40–1.200 ký tự)<textarea value={draft.publicSummary} onChange={(event) => update(report.id,'publicSummary',event.target.value)} maxLength={1200} rows={3} className="mt-1 block w-full rounded-lg border border-[#35506d] bg-[#091426] p-2 text-sm text-white" /></label>
                <label className="text-[11px] text-slate-400 md:col-span-2">Ghi chú kiểm duyệt (từ chối/gỡ cần ít nhất 8 ký tự)<textarea value={draft.reviewerNote} onChange={(event) => update(report.id,'reviewerNote',event.target.value)} maxLength={1000} rows={2} className="mt-1 block w-full rounded-lg border border-[#35506d] bg-[#091426] p-2 text-sm text-white" /></label>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] text-slate-500">Công bố sẽ yêu cầu nguồn HTTPS + nội dung đã biên tập + ghi chú duyệt.</p>
                <button type="button" onClick={() => void save(report)} disabled={savingId === report.id} className="inline-flex items-center gap-2 rounded-lg bg-[#55DDF2] px-4 py-2 text-xs font-bold text-[#101C32] disabled:opacity-50">{savingId === report.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Lưu quyết định</button>
              </div>
            </article>;
          })}
        </div>
      )}
    </section>
  );
};
