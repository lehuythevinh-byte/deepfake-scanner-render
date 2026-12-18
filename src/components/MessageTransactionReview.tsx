import React, { useMemo } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, Info, LockKeyhole, ShieldCheck } from 'lucide-react';
import { analyzeMessageTransaction } from '../utils/messageTransactionAnalysisCore.mjs';

interface MessageTransactionReviewProps {
  text: string;
}

const money = (value: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Math.round(value)) + ' đồng';

export const MessageTransactionReview: React.FC<MessageTransactionReviewProps> = ({ text }) => {
  const analysis = useMemo(() => analyzeMessageTransaction(text), [text]);
  if (!text.trim()) return null;

  return (
    <section className="rounded-xl border border-cyan-300/20 bg-[#0b1729] p-4 space-y-4" aria-live="polite">
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-cyan-300/10 text-cyan-200 flex items-center justify-center shrink-0">
          <Calculator className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-bold text-white">Kiểm tra giao dịch ngay trên thiết bị</h3>
            <span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-2 py-0.5 text-[9px] font-semibold text-emerald-200">Không tốn token</span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{analysis.summary}</p>
        </div>
      </div>

      {analysis.amounts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-300">Các khoản tiền nhận diện được</h4>
            <span className="text-[9px] text-slate-500">{analysis.amounts.length} mục · dữ kiện hiển thị và suy ra tách riêng</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {analysis.amounts.map((amount) => (
              <article key={amount.id} className="rounded-lg border border-white/10 bg-white/[0.025] p-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-slate-300">{amount.label}</span>
                  <span className={'rounded-full px-2 py-0.5 text-[9px] font-semibold ' + (amount.sourceType === 'inferred' ? 'bg-violet-300/10 text-violet-200' : 'bg-cyan-300/10 text-cyan-100')}>
                    {amount.sourceType === 'inferred' ? 'Suy ra' : 'Đọc được'}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold tabular-nums text-white">{amount.formatted || money(amount.amount)}</p>
                {amount.evidence && <p className="mt-1 text-[10px] leading-relaxed text-slate-500 break-words">{amount.evidence}</p>}
              </article>
            ))}
          </div>
        </div>
      )}

      {analysis.calculations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-300">Kiểm tra phép tính</h4>
          {analysis.calculations.map((calculation) => (
            <div key={calculation.id} className="rounded-lg border border-white/10 bg-white/[0.025] p-3">
              <div className="flex items-start gap-2">
                {calculation.validation === 'verified'
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  : calculation.validation === 'mismatch'
                    ? <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    : <Info className="w-4 h-4 text-violet-200 shrink-0 mt-0.5" />}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-white">{calculation.label}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{calculation.explanation}</p>
                  <span className={'mt-2 inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ' + (
                    calculation.validation === 'verified' ? 'bg-emerald-300/10 text-emerald-200'
                      : calculation.validation === 'mismatch' ? 'bg-amber-300/10 text-amber-100'
                        : 'bg-violet-300/10 text-violet-200'
                  )}>
                    {calculation.validation === 'verified' ? 'Khớp phép tính'
                      : calculation.validation === 'mismatch' ? 'Không khớp — cần kiểm tra'
                        : 'Kết quả suy ra — chưa xác nhận trực tiếp'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {analysis.flowWarnings.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[10px] font-bold uppercase tracking-wide text-amber-100">Điểm cần làm rõ trong giao dịch</h4>
          {analysis.flowWarnings.map((warning) => (
            <div key={warning.id} className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3">
              <p className="text-[11px] font-semibold text-amber-100">{warning.title}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{warning.explanation}</p>
            </div>
          ))}
        </div>
      )}

      {analysis.inconsistencies.length > 0 && (
        <div className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3">
          <p className="text-[10px] font-bold text-amber-100">Các phép tính cần đối chiếu</p>
          <ul className="mt-1 list-disc pl-4 text-[10px] leading-relaxed text-slate-300">
            {analysis.inconsistencies.map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        </div>
      )}

      {analysis.signals.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-300">Nhóm dấu hiệu khớp quy tắc</h4>
            <span className="text-[9px] text-slate-500">{analysis.matchedRulePhraseCount} cụm · {analysis.signals.length} nhóm</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {analysis.signals.map((signal) => (
              <article key={signal.id} className="rounded-lg border border-white/10 p-3">
                <p className="text-[10px] font-semibold text-white">{signal.title}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{signal.description}</p>
                {signal.matchedPhrases.length > 0 && (
                  <p className="mt-2 text-[9px] text-slate-500">Cụm khớp: {signal.matchedPhrases.join(' · ')}</p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-emerald-300/15 bg-emerald-300/5 p-3">
        <LockKeyhole className="w-4 h-4 text-emerald-200 shrink-0 mt-0.5" />
        <p className="text-[10px] leading-relaxed text-slate-300">
          {analysis.rulePhraseCount} cụm từ trong {analysis.ruleGroupCount} nhóm được đối chiếu ngay trên trình duyệt. Phần này không gửi nội dung đi và không tự kết luận lừa đảo. Chỉ khi em xác nhận đồng ý và bấm nút phân tích chính, nội dung mới được gửi đến máy chủ/Claude theo thông báo quyền riêng tư.
        </p>
      </div>

      <div className="flex items-start gap-2 text-[10px] leading-relaxed text-slate-500">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-200" />
        <p>Kết quả cục bộ chỉ giúp đọc số tiền, kiểm tra quan hệ số học và chỉ ra điểm cần xác minh. Nó không kiểm tra số dư ngân hàng, không xác minh người nhận hoặc chứng từ.</p>
      </div>
    </section>
  );
};
