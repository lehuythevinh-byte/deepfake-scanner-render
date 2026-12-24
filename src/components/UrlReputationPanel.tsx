import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe2, Loader2, Search, ShieldAlert } from 'lucide-react';

type ProviderResult = {
  provider: string;
  status: 'ok' | 'not_found' | 'not_requested' | 'not_configured' | 'not_licensed' | 'error';
  verdict?: 'malicious' | 'suspicious' | 'no_match' | 'not_seen';
  malicious?: number;
  suspicious?: number;
  totalScans?: number;
  queriedAt?: string;
  lastAnalysisAt?: string;
  threatTypes?: string[];
  expiresAt?: string;
  message?: string;
};
type ClaudeFinding = { basis: 'provider_result' | 'local_signal' | 'model_inference'; title: string; detail: string };
type ClaudeAssessment = { status: 'not_requested' | 'not_configured' | 'ok' | 'unavailable' | 'blocked'; provider?: string; model?: string; mode?: string; summary?: string; findings?: ClaudeFinding[]; recommendations?: string[]; limitations?: string[]; message?: string };
type ReputationResult = {
  claudeAnalysis?: ClaudeAssessment;
  hostname: string;
  protocol: string;
  checkedAt: string;
  status: 'blocked' | 'malicious' | 'suspicious' | 'no_known_threats' | 'limited_coverage' | 'needs_review' | 'inconclusive';
  dnsStatus: 'not_checked' | 'public' | 'private_or_reserved' | 'unresolved';
  resolvedAddressCount: number;
  localSignals: Array<{ code: string; severity: string; message: string }>;
  providers: ProviderResult[];
  limitations: string[];
  targetFetched: false;
  stored: false;
  privacyRestricted?: boolean;
  privacyWarningCodes?: string[];
  externalLookupBlocked?: boolean;
};
const statusText: Record<ReputationResult['status'], { title: string; detail: string }> = {
  blocked: { title: 'Đã chặn kiểm tra sâu', detail: 'Địa chỉ đích thuộc dải IP riêng hoặc dành riêng. Không gửi URL tới nguồn reputation.' },
  malicious: { title: 'Có kết quả độc hại từ nguồn kiểm tra', detail: 'Ít nhất một nhà cung cấp đã ghi nhận URL này. Không mở liên kết và hãy báo cáo qua kênh phù hợp.' },
  suspicious: { title: 'Có dấu hiệu đáng ngờ', detail: 'Có tín hiệu rủi ro nhưng chưa đủ để khẳng định URL độc hại. Hãy xác minh qua kênh chính thức.' },
  no_known_threats: { title: 'Các nguồn đã truy vấn chưa ghi nhận mối đe dọa đã biết', detail: 'Tất cả provider được gọi đều phản hồi hợp lệ nhưng không có kết quả khớp. Điều này KHÔNG chứng minh trang web an toàn.' },
  limited_coverage: { title: 'Độ phủ nguồn còn hạn chế', detail: 'Có ít nhất một nguồn trả lời, nhưng nguồn khác chưa cấu hình, thiếu quyền sử dụng hoặc gặp lỗi. Không được hiểu là không có mối đe dọa.' }, 
  needs_review: { title: 'Cần kiểm tra thêm', detail: 'Có dấu hiệu cấu trúc cần chú ý nhưng chưa có kết quả từ cơ sở dữ liệu uy tín.' },
  inconclusive: { title: 'Chưa đủ dữ liệu kết luận', detail: 'DNS hoặc nguồn reputation chưa cung cấp kết quả sử dụng được. Không được hiểu là an toàn.' },
};
const providerName: Record<string, string> = { virustotal: 'VirusTotal', google_web_risk: 'Google Web Risk' };

export const UrlReputationPanel: React.FC = () => {
  const [url, setUrl] = useState('');
  const [allowDnsLookup, setAllowDnsLookup] = useState(false);
  const [allowExternalLookup, setAllowExternalLookup] = useState(false);
  const [allowClaudeAnalysis, setAllowClaudeAnalysis] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReputationResult | null>(null);

  const runCheck = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/url-reputation/check', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, allowDnsLookup, allowExternalLookup, allowClaudeAnalysis }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Không thể kiểm tra liên kết lúc này.');
      setResult(data as ReputationResult);
    } catch (err: any) {
      setError(err?.message || 'Đã xảy ra lỗi khi kiểm tra liên kết.');
    } finally {
      setLoading(false);
    }
  };

  const selected = result ? statusText[result.status] : null;
  return (
    <section className="rounded-3xl border border-[#55DDF2]/25 bg-[#101C32] p-5 sm:p-7 space-y-5">
      <div className="flex items-start gap-3">
        <div className="p-3 rounded-2xl bg-[#55DDF2]/10 text-[#55DDF2]"><Globe2 className="w-6 h-6" /></div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest font-bold text-[#55DDF2]">STAGE 5 · URL REPUTATION</p>
          <h2 className="text-xl font-extrabold text-white mt-1">Kiểm tra độ tin cậy của đường liên kết</h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">Phân tích cấu trúc URL, tùy chọn kiểm tra DNS và đối chiếu cơ sở dữ liệu reputation. Công cụ không mở trang đích, không tải tệp và không chạy nội dung trên website.</p>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="url-reputation-input" className="block text-xs font-bold text-slate-200">Đường liên kết cần kiểm tra</label>
        <input id="url-reputation-input" type="url" maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/..." className="w-full rounded-xl border border-slate-600 bg-[#091426] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#55DDF2]" />
        <p className="text-[11px] text-slate-400">Không dán URL đặt lại mật khẩu, liên kết đăng nhập riêng tư hoặc URL chứa mã truy cập cá nhân. Khi bật đối chiếu ngoài, URL đầy đủ sẽ được gửi tới Google Web Risk và/hoặc VirusTotal. VirusTotal có thể thêm URL được truy vấn vào dataset; chỉ dùng Public API cho mục đích phi thương mại hoặc Private API có license phù hợp.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <label className="flex items-start gap-3 rounded-xl border border-slate-700 bg-[#172941] p-3 cursor-pointer">
          <input type="checkbox" checked={allowDnsLookup} onChange={(event) => setAllowDnsLookup(event.target.checked)} className="mt-0.5 accent-cyan-400" />
          <span><span className="block text-xs font-bold text-white">Cho phép tra cứu DNS</span><span className="block text-[11px] text-slate-400 mt-1">Tra cứu tên miền để phát hiện IP riêng, loopback hoặc IP dành riêng. IP literal được kiểm tra trực tiếp.</span></span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-slate-700 bg-[#172941] p-3 cursor-pointer">
          <input type="checkbox" checked={allowExternalLookup} onChange={(event) => setAllowExternalLookup(event.target.checked)} className="mt-0.5 accent-cyan-400" />
          <span><span className="block text-xs font-bold text-white">Cho phép đối chiếu bên ngoài</span><span className="block text-[11px] text-slate-400 mt-1">Khi có API key và quyền sử dụng phù hợp, URL đầy đủ được gửi tới Google Web Risk (phù hợp cho use case thương mại) và/hoặc VirusTotal. Google nhận URL đang kiểm tra; VirusTotal chỉ được gọi khi khai báo tier license. Không dùng với URL riêng tư/token. Bỏ chọn để chỉ phân tích cục bộ.</span></span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-violet-400/30 bg-violet-400/[.06] p-3 cursor-pointer">
          <input type="checkbox" checked={allowClaudeAnalysis} onChange={(event) => setAllowClaudeAnalysis(event.target.checked)} className="mt-0.5 accent-violet-400" />
          <span><span className="block text-xs font-bold text-white">Cho phép Claude phân tích bằng chứng</span><span className="block text-[11px] text-slate-400 mt-1">Claude tổng hợp DNS, tín hiệu cấu trúc và kết quả provider. Chỉ gửi tên miền, mẫu đường dẫn đã ẩn và metadata; không gửi giá trị query, không mở website.</span></span>
        </label>
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">
        Google Web Risk có thể bỏ sót URL nguy hiểm hoặc phân loại nhầm URL an toàn. Khi hiển thị cảnh báo dựa trên Web Risk, ứng dụng nêu rõ nguồn Google và giới hạn độ chính xác. Kết quả chỉ dùng cho lượt kiểm tra hiện tại, không lưu hoặc tái phân phối dữ liệu provider.
      </p>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <button type="button" onClick={runCheck} disabled={loading || !url.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#55DDF2] px-5 py-3 text-xs font-extrabold text-[#071426] disabled:opacity-50 hover:brightness-110">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {loading ? 'Đang phân tích…' : 'Kiểm tra liên kết'}
        </button>
        <span className="text-[11px] text-slate-500">Giới hạn nhập: 2.048 ký tự · Không lưu URL được gửi.</span>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div>}
      {result && selected && (
        <div className="rounded-2xl border border-slate-700 bg-[#091426] p-4 sm:p-5 space-y-4" aria-live="polite">
          <div className="flex items-start gap-3">
            {result.status === 'malicious' || result.status === 'blocked' ? <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" /> : result.status === 'suspicious' || result.status === 'needs_review' || result.status === 'limited_coverage' || result.status === 'no_known_threats' ? <AlertTriangle className="w-6 h-6 text-amber-300 shrink-0" /> : <CheckCircle2 className="w-6 h-6 text-slate-400 shrink-0" />}
            <div>
              <h3 className="text-sm font-extrabold text-white">{selected.title}</h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{selected.detail}</p>
              <p className="text-[11px] text-slate-400 mt-2">Tên miền: <span className="font-mono text-slate-200">{result.hostname}</span> · {result.protocol === 'https:' ? 'HTTPS' : 'HTTP'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#172941] p-3"><p className="text-[10px] uppercase text-slate-400">Kiểm tra DNS</p><p className="text-xs font-bold text-white mt-1">{result.dnsStatus === 'public' ? 'Địa chỉ đích là IP công khai' : result.dnsStatus === 'private_or_reserved' ? 'Phát hiện IP riêng / dành riêng' : result.dnsStatus === 'unresolved' ? 'Không phân giải được DNS' : 'Chưa yêu cầu DNS'}</p><p className="text-[10px] text-slate-500 mt-1">Số địa chỉ: {result.resolvedAddressCount}</p></div>
            <div className="rounded-xl bg-[#172941] p-3"><p className="text-[10px] uppercase text-slate-400">Thời điểm kiểm tra</p><p className="text-xs font-bold text-white mt-1">{new Date(result.checkedAt).toLocaleString('vi-VN')}</p><p className="text-[10px] text-slate-500 mt-1">URL được lưu phía máy chủ: {result.stored ? 'Có' : 'Không'}</p></div>
          </div>

          {result.privacyRestricted && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-xs text-amber-100">
              <strong>Đã bật bảo vệ URL riêng tư.</strong> Hệ thống phát hiện thành phần có thể là thông tin cá nhân hoặc mã truy cập và đã tự động chặn việc gửi URL đầy đủ tới Google Web Risk và VirusTotal. Hãy bỏ token, mã xác thực, email hoặc dữ liệu cá nhân khỏi URL trước khi thử lại.
            </div>
          )}

          {result.localSignals.length > 0 && <div className="space-y-2"><p className="text-xs font-bold text-white">Tín hiệu cấu trúc (không phải bằng chứng độc hại)</p>{result.localSignals.map((signal) => <div key={signal.code} className="flex gap-2 text-xs text-slate-300"><span className={signal.severity === 'medium' || signal.severity === 'high' ? 'text-amber-300' : 'text-slate-500'}>•</span><span>{signal.message}</span></div>)}</div>}

          <div className="space-y-2">
            <p className="text-xs font-bold text-white">Nguồn reputation</p>
            {result.providers.map((provider) => {
              let providerStatus = 'Không thể truy vấn';
              if (provider.status === 'ok') {
                providerStatus = provider.verdict === 'malicious'
                  ? 'Có phát hiện độc hại'
                  : provider.verdict === 'suspicious'
                    ? 'Có tín hiệu đáng ngờ'
                    : 'Không có kết quả khớp';
              } else if (provider.status === 'not_found') {
                providerStatus = 'Chưa có trong cơ sở dữ liệu';
              } else if (provider.status === 'not_configured') {
                providerStatus = 'Chưa cấu hình API key';
              } else if (provider.status === 'not_licensed') {
                providerStatus = 'Chưa xác nhận tier/license phù hợp';
              } else if (provider.status === 'not_requested') {
                providerStatus = provider.message === 'SENSITIVE_URL_DATA_BLOCKED'
                  ? 'Đã chặn vì URL có dữ liệu riêng tư'
                  : provider.message === 'PUBLIC_DNS_CHECK_REQUIRED'
                    ? 'Cần xác minh DNS công khai trước khi gửi'
                    : provider.message === 'PRIVATE_TARGET_BLOCKED'
                      ? 'Đã chặn địa chỉ IP riêng / dành riêng'
                      : 'Chưa được cho phép truy vấn';
              } else if (provider.message === 'RATE_LIMITED') {
                providerStatus = 'Provider đang giới hạn quota';
              } else if (provider.message === 'AUTH_OR_PLAN_REJECTED' || provider.message === 'AUTH_OR_API_NOT_ENABLED') {
                providerStatus = 'API key, billing hoặc quyền API chưa hợp lệ';
              } else if (provider.message) {
                providerStatus = 'Provider gặp lỗi (' + provider.message + ')';
              }
              return (
                <div key={provider.provider} className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs">
                  <span className="text-slate-200">{providerName[provider.provider] || provider.provider}</span>
                  <span className="text-slate-400">{providerStatus}</span>
                  {typeof provider.malicious === 'number' && (
                    <span className="w-full text-[10px] text-slate-500">
                      {provider.malicious} độc hại / {provider.suspicious || 0} đáng ngờ trong {provider.totalScans || 0} lượt phân tích
                    </span>
                  )}
                  {provider.queriedAt && <span className="w-full text-[10px] text-slate-500">Đã truy vấn: {new Date(provider.queriedAt).toLocaleString('vi-VN')}</span>}
                  {provider.lastAnalysisAt && <span className="w-full text-[10px] text-slate-500">Lần phân tích gần nhất của VirusTotal: {new Date(provider.lastAnalysisAt).toLocaleString('vi-VN')}</span>}
                  {provider.threatTypes && provider.threatTypes.length > 0 && <span className="w-full text-[10px] text-rose-200">Google ghi nhận: {provider.threatTypes.map((type) => type === 'SOCIAL_ENGINEERING' ? 'Lừa đảo xã hội' : type === 'MALWARE' ? 'Mã độc' : type === 'UNWANTED_SOFTWARE' ? 'Phần mềm không mong muốn' : type).join(', ')}</span>}
                  {provider.expiresAt && <span className="w-full text-[10px] text-slate-500">Cảnh báo Google hết hiệu lực theo phản hồi lúc: {new Date(provider.expiresAt).toLocaleString('vi-VN')}</span>}
                </div>
              );
            })}
          </div>

          {result.claudeAnalysis && result.claudeAnalysis.status !== 'not_requested' && (
            <div className="rounded-xl border border-violet-400/30 bg-violet-400/[.06] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-white">Claude · Tổng hợp bằng chứng</p>
                <span className="text-[10px] text-violet-200">{result.claudeAnalysis.status === 'ok' ? (result.claudeAnalysis.model || 'Đã phân tích') : result.claudeAnalysis.status === 'not_configured' ? 'Chưa cấu hình' : result.claudeAnalysis.status === 'blocked' ? 'Đã chặn theo an toàn' : 'Không khả dụng'}</span>
              </div>
              {result.claudeAnalysis.status === 'ok' ? (
                <>
                  <p className="text-xs leading-relaxed text-slate-200">{result.claudeAnalysis.summary}</p>
                  {(result.claudeAnalysis.findings || []).map((finding, index) => (
                    <div key={index} className="rounded-lg border border-slate-700 bg-[#091426]/70 p-3">
                      <p className="text-[11px] font-bold text-white">{finding.title}</p>
                      <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{finding.detail}</p>
                      <p className="text-[9px] uppercase tracking-wide text-violet-200 mt-2">{finding.basis === 'provider_result' ? 'Dữ liệu provider' : finding.basis === 'local_signal' ? 'Tín hiệu cấu trúc' : 'Suy luận của Claude · chưa xác minh'}</p>
                    </div>
                  ))}
                  {(result.claudeAnalysis.recommendations || []).map((item, index) => <p key={index} className="text-[11px] text-slate-300">• {item}</p>)}
                  {(result.claudeAnalysis.limitations || []).map((item, index) => <p key={'limit-' + index} className="text-[10px] text-slate-500">Giới hạn: {item}</p>)}
                </>
              ) : <p className="text-[11px] text-slate-300">{result.claudeAnalysis.message || 'Claude hiện không thể phân tích.'}</p>}
              <p className="text-[10px] text-violet-200/80 border-t border-violet-300/15 pt-2">Claude chỉ giải thích dữ liệu đã kiểm tra, không truy cập hoặc quan sát giao diện trang web và không thay thế kết quả VirusTotal / Google Web Risk.</p>
            </div>
          )}

          {result.providers.some((provider) => provider.provider === 'google_web_risk' && provider.status === 'ok' && provider.verdict === 'malicious') && (
            <p className="rounded-lg border border-amber-300/20 bg-amber-300/[.06] p-3 text-[10px] leading-relaxed text-amber-100">
              Cảnh báo có đối chiếu với <a href="https://cloud.google.com/security/products/web-risk" target="_blank" rel="noopener noreferrer" className="underline">Google Web Risk</a>. Google không bảo đảm dữ liệu đầy đủ hoặc không có sai sót; cần xác minh thêm qua kênh chính thức.
            </p>
          )}
          {result.limitations.map((limitation, index) => <p key={index} className="text-[11px] text-slate-400 leading-relaxed">• {limitation}</p>)}
          <p className="text-[10px] text-slate-500 border-t border-slate-800 pt-3">Không có thao tác mở URL hoặc truy xuất nội dung trang đích. Đối với liên kết rút gọn, kết quả chưa đánh giá được trang cuối sau chuyển hướng.</p>
        </div>
      )}
    </section>
  );
};
