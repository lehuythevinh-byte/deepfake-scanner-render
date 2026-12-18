import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, CheckCircle, Send } from 'lucide-react';

interface ResultFeedbackProps {
  module: string;
  resultId: string;
}

export const ResultFeedback: React.FC<ResultFeedbackProps> = ({ module, resultId }) => {
  const [rating, setRating] = useState<'helpful' | 'unhelpful' | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showCommentBox, setShowCommentBox] = useState(false);

  const handleSubmit = async (selectedRating?: 'helpful' | 'unhelpful') => {
    const activeRating = selectedRating || rating;
    if (!activeRating) return;

    setSubmitting(true);
    try {
      await fetch('/api/result-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module,
          resultId,
          rating: activeRating,
          comment: comment.trim(),
        }),
      });
      setSubmitted(true);
    } catch {
      // Graceful fallback
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] px-4 py-3 text-xs text-emerald-100">
        <CheckCircle className="h-4 w-4 shrink-0 text-emerald-300" />
        <span>Cảm ơn bạn. Phản hồi đã được ghi nhận để cải thiện kết quả.</span>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-700/80 bg-[#111f33] p-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">Ý kiến của bạn</p>
          <h3 className="mt-1 text-sm font-bold text-white">Kết quả này có chính xác và hữu ích không?</h3>
          <p className="mt-1 text-[10px] text-slate-500">Phản hồi giúp hệ thống nhận ra phần cần cải thiện.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => { setRating('helpful'); setShowCommentBox(false); void handleSubmit('helpful'); }}
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-300/[0.07] px-3.5 py-2.5 text-xs font-bold text-emerald-100 transition hover:bg-emerald-300/[0.13] disabled:opacity-50"
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Chính xác
          </button>
          <button
            type="button"
            onClick={() => { setRating('unhelpful'); setShowCommentBox(true); }}
            disabled={submitting}
            className={'inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition disabled:opacity-50 ' + (rating === 'unhelpful' ? 'border-rose-300/40 bg-rose-300/10 text-rose-100' : 'border-slate-600 bg-slate-800/70 text-slate-300 hover:bg-slate-700')}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
            Chưa đúng
          </button>
        </div>
      </div>
      {showCommentBox && !submitted && rating === 'unhelpful' && (
        <div className="mt-3 flex flex-col gap-2 border-t border-slate-700/70 pt-3 sm:flex-row">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Góp ý phần nào chưa chính xác? (không bắt buộc)"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2.5 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/50"
          />
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? 'Đang gửi…' : 'Gửi góp ý'}
          </button>
        </div>
      )}
    </section>
  );
};
