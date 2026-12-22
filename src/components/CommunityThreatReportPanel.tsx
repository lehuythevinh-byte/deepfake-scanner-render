import React, { useEffect, useState } from 'react';
import { ActiveTab } from '../types';
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, Send, ShieldCheck } from 'lucide-react';

type MyReport = {
  id: string;
  reportKind: string;
  status: 'pending' | 'under_review' | 'published' | 'rejected' | 'taken_down';
  createdAt: string;
  reviewedAt: string | null;
  lastCheckedAt: string | null;
  reviewerNote: string;
};
const kindOptions = [
  ['phishing_url', 'Website / đường link nghi giả mạo'],
  ['impersonation', 'Mạo danh cá nhân hoặc tổ chức'],
  ['deepfake_abuse', 'Lạm dụng Deepfake / hình ảnh giả'],
  ['scam_message', 'Tin nhắn hoặc thủ đoạn lừa đảo'],
  ['other', 'Tình huống an toàn số khác'],
] as const;
const statusLabel: Record<MyReport['status'], string> = {
  pending: 'Đang chờ duyệt',
  under_review: 'Đang được kiểm tra',
  published: 'Đã xác minh và công bố',
  rejected: 'Không đủ căn cứ công bố',
  taken_down: 'Đã gỡ khỏi cảnh báo công khai',
};

type PublicThreatAlert = {
  id: string; title: string; summary: string; sourceUrl: string;
  publishedAt: string | null; lastCheckedAt: string | null; expiresAt: string | null; reviewStatus: 'published';
};

interface CommunityThreatReportPanelProps { onTabChange: (tab: ActiveTab) => void; }
export const CommunityThreatReportPanel: React.FC<CommunityThreatReportPanelProps> = ({ onTabChange }) => {
  const [reportKind, setReportKind] = useState<string>('phishing_url');
  const [url, setUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [storePath, setStorePath] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reports, setReports] = useState<MyReport[]>([]);
  const [publicAlerts, setPublicAlerts] = useState<PublicThreatAlert[]>([]);

  const loadMine = async () => {
    setListLoading(true);
    try {
      const response = await fetch('/api/community-threat-reports/mine', { credentials: 'same-origin', cache: 'no-store' });
      if (response.status === 401) { setReports([]); return; }
      const data = await response.json().catch(() => ({}));
      if (response.ok) setReports(Array.isArray(data.reports) ? data.reports : []);
    } catch { /* The reporting form must remain usable when history is unavailable. */ }
    finally { setListLoading(false); }
  };

  useEffect(() => {
    void loadMine();
    fetch('/api/threat-intelligence/community', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => setPublicAlerts(Array.isArray(data?.alerts) ? data.alerts : []))
      .catch(() => setPublicAlerts([]));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('/api/community-threat-reports', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportKind, url: url.trim(), summary: summary.trim(), storePath }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setError('Bạn cần đăng nhập để gửi báo cáo và theo dõi trạng thái.');
        onTabChange('login');
        return;
      }
      if (!response.ok) throw new Error(data.message || 'Không gửi được báo cáo.');
      setMessage('Đã gửi báo cáo. Báo cáo đang ở trạng thái chờ kiểm duyệt và chưa hiển thị công khai.');
      setSummary('');
      setUrl('');
      setStorePath(false);
      await loadMine();
    } catch (submitError: any) {
      setError(submitError?.message || 'Đã xảy ra lỗi khi gửi báo cáo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-violet-400/25 bg-[#101C32] p-5 sm:p-7 space-y-5">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-violet-400/10 p-3 text-violet-200"><ShieldCheck className="w-6 h-6" /></div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-violet-200">COMMUNITY THREAT REPORTS</p>
          <h2 className="mt-1 text-xl font-extrabold text-white">Gửi báo cáo an toàn số</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">Báo cáo của bạn chỉ được gửi tới hàng đợi kiểm duyệt. Không tự động trở thành cảnh báo công khai; quản trị viên cần kiểm tra nội dung và nguồn đối chiếu trước khi công bố.</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <label className="block text-xs font-bold text-slate-200">Loại báo cáo
          <select value={reportKind} onChange={(event) => setReportKind(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-600 bg-[#091426] px-3 py-3 text-sm text-white">
            {kindOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block text-xs font-bold text-slate-200">Đường liên kết (không bắt buộc)
          <input type="url" maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/..." className="mt-1.5 w-full rounded-xl border border-slate-600 bg-[#091426] px-3 py-3 text-sm text-white placeholder:text-slate-500" />
        </label>
        <label className="flex items-start gap-2 rounded-xl border border-slate-700 bg-[#172941] p-3 text-[11px] text-slate-300">
          <input type="checkbox" checked={storePath} onChange={(event) => setStorePath(event.target.checked)} className="mt-0.5 accent-cyan-400" />
          <span>Cho phép lưu đường dẫn sau tên miền (path) để đội kiểm duyệt xem xét. Tham số truy vấn và phần fragment luôn bị loại bỏ. Nếu không chọn, hệ thống chỉ lưu tên miền gốc.</span>
        </label>
        <label className="block text-xs font-bold text-slate-200">Mô tả sự việc (20–800 ký tự)
          <textarea required minLength={20} maxLength={800} value={summary} onChange={(event) => setSummary(event.target.value)} rows={4} placeholder="Mô tả điều bạn quan sát được, thời điểm tương đối và vì sao bạn nghi ngờ. Không ghi tên thật, số điện thoại, email, OTP, tài khoản ngân hàng hoặc dữ liệu riêng tư." className="mt-1.5 w-full resize-y rounded-xl border border-slate-600 bg-[#091426] px-3 py-3 text-sm text-white placeholder:text-slate-500" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[10px] text-slate-500">{summary.length}/800 · Tối đa 5 báo cáo / 24 giờ / tài khoản.</p>
          <button type="submit" disabled={loading || summary.trim().length < 20} className="inline-flex items-center gap-2 rounded-xl bg-violet-300 px-4 py-2.5 text-xs font-extrabold text-[#101C32] disabled:opacity-50">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {loading ? 'Đang gửi…' : 'Gửi để kiểm duyệt'}
          </button>
        </div>
      </form>

      {message && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"><CheckCircle2 className="w-4 h-4 shrink-0" />{message}</div>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}

      <div className="border-t border-slate-700 pt-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div><h3 className="text-sm font-bold text-white">Cảnh báo cộng đồng đã được duyệt</h3><p className="mt-1 text-[10px] text-slate-500">Chỉ hiển thị báo cáo được quản trị viên biên tập, xác minh nguồn và công bố.</p></div>
          <span className="text-[10px] text-slate-400">{publicAlerts.length} cảnh báo</span>
        </div>
        {publicAlerts.length === 0 ? <p className="text-xs text-slate-500">Chưa có cảnh báo cộng đồng nào đủ điều kiện công bố.</p> : publicAlerts.map((alert) => (
          <article key={alert.id} className="rounded-xl border border-emerald-500/25 bg-[#091426] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-bold text-white">{alert.title}</h4><span className="text-[10px] text-emerald-200">Đã duyệt · đã công bố</span></div>
            <p className="text-xs leading-relaxed text-slate-300">{alert.summary}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
              {alert.publishedAt && <span>Công bố: {new Date(alert.publishedAt).toLocaleString('vi-VN')}</span>}
              {alert.lastCheckedAt && <span>Kiểm tra gần nhất: {new Date(alert.lastCheckedAt).toLocaleString('vi-VN')}</span>}
              {alert.expiresAt && <span>Hết hạn: {new Date(alert.expiresAt).toLocaleString('vi-VN')}</span>}
              <a href={alert.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-200 hover:underline">Nguồn tham chiếu HTTPS ↗</a>
            </div>
          </article>
        ))}
      </div>

      <div className="border-t border-slate-700 pt-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white"><ClipboardList className="w-4 h-4 text-violet-200" /> Báo cáo của tôi</h3>
          <button type="button" onClick={() => void loadMine()} disabled={listLoading} className="text-[11px] text-cyan-200 hover:underline disabled:opacity-50">{listLoading ? 'Đang tải…' : 'Làm mới'}</button>
        </div>
        {reports.length === 0 ? <p className="text-xs text-slate-500">Đăng nhập để gửi báo cáo và xem trạng thái các báo cáo của bạn.</p> : (
          <div className="space-y-2">
            {reports.map((report) => <article key={report.id} className="rounded-xl border border-slate-700 bg-[#091426] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold text-slate-200">#{report.id} · {kindOptions.find(([value]) => value === report.reportKind)?.[1] || 'Báo cáo khác'}</span><span className="text-[10px] text-cyan-200">{statusLabel[report.status]}</span></div>
              <p className="mt-1 text-[10px] text-slate-500">Gửi lúc {new Date(report.createdAt).toLocaleString('vi-VN')}</p>
              {report.reviewerNote && <p className="mt-2 text-xs text-slate-300">{report.reviewerNote}</p>}
              {report.lastCheckedAt && <p className="mt-1 text-[10px] text-slate-500">Kiểm tra gần nhất: {new Date(report.lastCheckedAt).toLocaleString('vi-VN')}</p>}
            </article>)}
          </div>
        )}
      </div>
    </section>
  );
};
