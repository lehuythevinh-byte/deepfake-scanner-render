import React, { useState } from 'react';
import { ActiveTab } from '../types';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, ClipboardCheck, Info,
  LockKeyhole, MessageSquareText, RotateCcw, ShieldAlert, ShieldCheck
} from 'lucide-react';

interface MessageCheckerModuleProps {
  onTabChange: (tab: ActiveTab) => void;
}

type SignalLevel = 'priority' | 'review';

interface MessageSignal {
  id: string;
  title: string;
  description: string;
  level: SignalLevel;
  pattern: RegExp;
}

interface MatchedSignal extends Omit<MessageSignal, 'pattern'> {
  examples: string[];
}

const SIGNAL_RULES: MessageSignal[] = [
  {
    id: 'credentials',
    title: 'Yêu cầu mã xác thực hoặc mật khẩu',
    description: 'Mã OTP, mật khẩu và thông tin thẻ là dữ liệu bí mật. Không đọc, gửi hoặc nhập chúng theo yêu cầu từ một tin nhắn chưa được xác minh.',
    level: 'priority',
    pattern: /(?:gửi|cung cấp|đọc|nhập|chia sẻ|tiết lộ|cho biết).{0,28}(?:otp|mã\s*(?:xác thực|đăng nhập|bảo mật)|mật khẩu|password|mã pin|cvv|số thẻ)|(?:otp|mã\s*(?:xác thực|đăng nhập|bảo mật)|mật khẩu|password|mã pin|cvv|số thẻ).{0,28}(?:gửi|cung cấp|đọc|nhập|chia sẻ|tiết lộ|cho biết)/gi,
  },
  {
    id: 'money',
    title: 'Yêu cầu chuyển tiền hoặc thanh toán',
    description: 'Yêu cầu chuyển tiền, nạp tiền hoặc đóng phí cần được xác minh bằng một kênh độc lập, nhất là khi người gửi tự nhận là người thân, nhà trường hay tổ chức.',
    level: 'priority',
    pattern: /(?:chuyển\s*(?:tiền|khoản)|nạp\s*tiền|thanh\s*toán|đóng\s*(?:phí|tiền)|mua\s*thẻ|gửi\s*tiền|hoàn\s*tiền)/gi,
  },
  {
    id: 'urgency',
    title: 'Tạo áp lực phải hành động ngay',
    description: 'Ngôn ngữ thúc ép như “khẩn cấp”, “ngay lập tức” hoặc giới hạn thời gian có thể khiến người đọc bỏ qua bước kiểm chứng.',
    level: 'review',
    pattern: /(?:khẩn cấp|ngay lập tức|ngay bây giờ|trong\s+\d+\s*(?:phút|giờ)|trước\s+\d+\s*(?:phút|giờ)|hết hạn|sắp khóa|tạm khóa|gấp)/gi,
  },
  {
    id: 'secrecy',
    title: 'Yêu cầu giữ bí mật hoặc xóa dấu vết',
    description: 'Yêu cầu không nói với cha mẹ, thầy cô hoặc xóa tin nhắn là lý do nên dừng lại và hỏi người lớn đáng tin cậy.',
    level: 'priority',
    pattern: /(?:đừng nói với|không được nói với|giữ bí mật|đừng kể với|không báo cho|xóa tin nhắn|xóa đoạn chat)/gi,
  },
  {
    id: 'impersonation',
    title: 'Nhắc đến vai trò hoặc tổ chức có uy tín',
    description: 'Tin nhắn có thể tự nhận là giáo viên, nhà trường, ngân hàng hoặc cơ quan chức năng. Việc nhắc đến các tên gọi này không chứng minh người gửi là thật.',
    level: 'review',
    pattern: /(?:(?:tôi|mình|chúng tôi|bên cô|bên thầy).{0,24}(?:là|đại diện|từ).{0,24}(?:giáo viên|nhà trường|hiệu trưởng|ngân hàng|công an|cơ quan chức năng|bưu điện))|(?:(?:giáo viên|nhà trường|hiệu trưởng|ngân hàng|công an|cơ quan chức năng|bưu điện).{0,24}(?:yêu cầu|đề nghị|nhắn|gọi|bảo em))/gi,
  },
];

const LINK_PATTERN = /(?:https?:\/\/|www\.)[^\s<>()]+/gi;

function isNegatedAction(message: string, match: RegExpExecArray): boolean {
  const start = match.index ?? 0;
  const context = message
    .slice(Math.max(0, start - 32), Math.min(message.length, start + match[0].length))
    .toLocaleLowerCase('vi');
  return /(?:không|đừng|chớ|tuyệt đối không)\s+(?:(?:nên|cần|được|bao giờ|vội|yêu cầu)\s+)*(?:gửi|cung cấp|đọc|nhập|chia sẻ|tiết lộ|cho biết|chuyển|nạp|thanh toán|đóng|mua|bấm|nhấp|mở|truy cập)(?:\s+vào)?/i.test(context);
}

function collectMatches(message: string, pattern: RegExp): string[] {
  return Array.from(message.matchAll(pattern))
    .filter((match) => !isNegatedAction(message, match))
    .map((match) => (match[0] || '').trim())
    .filter(Boolean)
    .filter((value, index, values) => values.findIndex((item) => item.toLocaleLowerCase('vi') === value.toLocaleLowerCase('vi')) === index)
    .slice(0, 4);
}

function analyzeMessage(message: string): MatchedSignal[] {
  const signals: MatchedSignal[] = SIGNAL_RULES
    .map(({ pattern, ...rule }) => ({ ...rule, examples: collectMatches(message, pattern) }))
    .filter((rule) => rule.examples.length > 0);

  const links = collectMatches(message, LINK_PATTERN);
  if (links.length > 0) {
    signals.push({
      id: 'links',
      title: 'Tin nhắn có chứa đường liên kết',
      description: 'Đường liên kết có thể dẫn tới trang giả mạo. Không mở vội; hãy tự tìm trang chính thức hoặc hỏi người lớn kiểm tra cùng.',
      level: 'review',
      examples: links,
    });
  }
  return signals;
}

const SAMPLE_MESSAGES = [
  {
    label: 'Mẫu yêu cầu mã OTP',
    value: 'Tôi là nhân viên ngân hàng. Hãy gửi mã OTP để xác minh tài khoản ngay bây giờ.',
  },
  {
    label: 'Mẫu thúc ép chuyển tiền',
    value: 'Nhà trường cần xác nhận khoản phí gấp trong 10 phút. Em hãy chuyển tiền ngay và giữ bí mật.',
  },
  {
    label: 'Mẫu thông báo bình thường',
    value: 'Ngày mai lớp mình nhớ mang sách và vở bài tập theo thời khóa biểu nhé.',
  },
];

export const MessageCheckerModule: React.FC<MessageCheckerModuleProps> = ({ onTabChange }) => {
  const [message, setMessage] = useState('');
  const [findings, setFindings] = useState<MatchedSignal[] | null>(null);
  const [error, setError] = useState('');

  const handleAnalyze = () => {
    const trimmed = message.trim();
    if (!trimmed) {
      setError('Em hãy nhập nội dung tin nhắn hoặc chọn một mẫu để thử.');
      setFindings(null);
      return;
    }
    setError('');
    setFindings(analyzeMessage(trimmed));
  };

  const reset = () => {
    setMessage('');
    setFindings(null);
    setError('');
  };

  const priorityCount = findings?.filter((item) => item.level === 'priority').length ?? 0;
  const resultTitle = findings === null
    ? ''
    : priorityCount > 0
      ? 'Dừng lại và kiểm chứng trước khi làm theo'
      : findings.length > 0
        ? 'Có dấu hiệu cần chú ý thêm'
        : 'Chưa thấy nhóm dấu hiệu phổ biến';

  return (
    <div className="min-h-screen bg-[#0b1424] text-white">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12">
        <button type="button" onClick={() => onTabChange('home')} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Trang chủ
        </button>

        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-cyan-300">
            <MessageSquareText className="h-4 w-4" /> KIỂM TRA TIN NHẮN ĐÁNG NGHI
          </div>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Đọc kỹ trước khi phản hồi</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            Dán nội dung tin nhắn để rà soát một số dấu hiệu thường gặp như yêu cầu mã bí mật, chuyển tiền, thúc ép hoặc mạo danh.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
          <section className="space-y-5 rounded-2xl border border-white/10 bg-[#111f34] p-5 sm:p-6 lg:col-span-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">1. Nội dung cần kiểm tra</h2>
              <span className="text-[11px] text-slate-500">{message.length}/5.000</span>
            </div>
            <textarea
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setFindings(null);
                setError('');
              }}
              maxLength={5000}
              rows={9}
              placeholder="Dán nội dung tin nhắn vào đây. Không cần thêm tên, số điện thoại hoặc thông tin cá nhân..."
              className="w-full resize-y rounded-xl border border-slate-700 bg-[#0b1729] px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
            />
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleAnalyze} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-2.5 text-sm font-bold text-[#07111f] transition hover:bg-cyan-200">
                <ClipboardCheck className="h-4 w-4" /> Phân tích dấu hiệu
              </button>
              <button type="button" onClick={reset} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5">
                <RotateCcw className="h-4 w-4" /> Xóa nội dung
              </button>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Thử bằng ví dụ minh họa</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_MESSAGES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setMessage(sample.value);
                      setFindings(null);
                      setError('');
                    }}
                    className="rounded-lg border border-cyan-300/20 bg-cyan-300/5 px-3 py-2 text-left text-xs text-cyan-100 hover:bg-cyan-300/10"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <aside className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/5 p-5">
              <div className="flex items-center gap-2 text-emerald-100">
                <LockKeyhole className="h-5 w-5" />
                <h2 className="font-bold">Xử lý ngay trên thiết bị</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Nội dung được rà soát trong trình duyệt bằng các quy tắc đơn giản; công cụ không gửi tin nhắn lên máy chủ hoặc dịch vụ AI và không lưu vào lịch sử tài khoản.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111f34] p-5">
              <h2 className="font-bold">Những nhóm dấu hiệu được rà soát</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                <li>• Yêu cầu mã OTP, mật khẩu hoặc dữ liệu thẻ.</li>
                <li>• Yêu cầu chuyển tiền, nạp tiền hoặc đóng phí.</li>
                <li>• Thúc ép hành động hoặc bắt giữ bí mật.</li>
                <li>• Tự nhận là người có thẩm quyền hoặc có uy tín.</li>
                <li>• Có đường liên kết cần kiểm tra riêng.</li>
              </ul>
            </div>
          </aside>
        </div>

        {findings !== null && (
          <section className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-[#111f34] p-5 sm:p-6" aria-live="polite">
            <div className="flex items-start gap-3">
              {priorityCount > 0 ? (
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
              ) : findings.length > 0 ? (
                <Info className="mt-0.5 h-6 w-6 shrink-0 text-cyan-200" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-300" />
              )}
              <div>
                <h2 className="text-lg font-bold text-white">{resultTitle}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">
                  {findings.length === 0
                    ? 'Không tìm thấy các mẫu câu trong danh sách rà soát. Điều này không chứng minh người gửi là thật hoặc tin nhắn an toàn.'
                    : 'Công cụ đã tìm thấy ' + findings.length + ' nhóm dấu hiệu. Đây là gợi ý để em kiểm tra kỹ hơn, không phải kết luận người gửi đang lừa đảo.'}
                </p>
              </div>
            </div>

            {findings.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {findings.map((finding) => (
                  <article key={finding.id} className="rounded-xl border border-white/10 bg-[#0b1729] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-white">{finding.title}</h3>
                      <span className={'rounded-full px-2 py-0.5 text-[10px] font-semibold ' + (finding.level === 'priority' ? 'bg-amber-300/15 text-amber-100' : 'bg-cyan-300/10 text-cyan-100')}>
                        {finding.level === 'priority' ? 'Ưu tiên kiểm chứng' : 'Dấu hiệu tham khảo'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{finding.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {finding.examples.map((example) => (
                        <span key={example} className="break-all rounded-md bg-white/5 px-2 py-1 text-[11px] text-slate-200">
                          “{example}”
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-300/15 bg-emerald-300/5 p-4 text-sm text-slate-300">
                Hãy tiếp tục kiểm tra người gửi và ngữ cảnh. Tin nhắn có thể nguy hiểm dù không chứa các cụm từ mà công cụ nhận diện.
              </div>
            )}

            <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4">
              <h3 className="flex items-center gap-2 font-bold text-cyan-100"><ShieldCheck className="h-4 w-4" /> Cách xử lý an toàn</h3>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-200">
                <li>Dừng lại; không chuyển tiền, không gửi OTP hoặc mật khẩu và không bấm vào liên kết vội vàng.</li>
                <li>Tự liên hệ người gửi qua số điện thoại hoặc kênh đã biết từ trước, không dùng thông tin liên hệ trong tin nhắn đáng nghi.</li>
                <li>Hỏi cha mẹ, thầy cô hoặc người lớn đáng tin cậy trước khi làm theo yêu cầu liên quan đến tiền hay thông tin cá nhân.</li>
              </ol>
            </div>
          </section>
        )}

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-[#101c30] p-4 text-xs leading-relaxed text-slate-400">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
          <p>Đây là bộ rà soát từ khóa đơn giản, không phải công cụ xác minh danh tính hay kết luận lừa đảo. Có thể có cảnh báo nhầm hoặc bỏ sót. Nếu tin nhắn khiến em lo lắng, hãy nhờ người lớn đáng tin cậy kiểm tra cùng.</p>
        </div>
      </div>
    </div>
  );
};
