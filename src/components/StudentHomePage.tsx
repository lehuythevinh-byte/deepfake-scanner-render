import React from 'react';
import { ActiveTab } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import {
  ArrowRight, BookOpen, CheckCircle2, MessageSquareText, PlayCircle, ScanSearch, ShieldAlert, ShieldCheck
} from 'lucide-react';

interface StudentHomePageProps {
  onTabChange: (tab: ActiveTab) => void;
  aiConfigured: boolean | null;
  siteConfig?: SiteConfig;
}

const shortcuts: Array<{
  tab: ActiveTab;
  icon: React.ElementType;
  title: string;
  description: string;
  action: string;
}> = [
  {
    tab: 'scanner',
    icon: ScanSearch,
    title: 'Kiểm tra ảnh và video',
    description: 'Tải nội dung đáng ngờ lên để AI tìm các dấu hiệu cần kiểm chứng.',
    action: 'Mở máy quét',
  },
  {
    tab: 'message-checker',
    icon: MessageSquareText,
    title: 'Kiểm tra tin nhắn',
    description: 'Rà soát yêu cầu OTP, chuyển tiền, thúc ép và dấu hiệu mạo danh ngay trên thiết bị.',
    action: 'Kiểm tra nội dung',
  },
  {
    tab: 'academy',
    icon: BookOpen,
    title: 'Học cách nhận biết',
    description: 'Tìm hiểu deepfake bằng ví dụ ngắn, ngôn ngữ dễ hiểu và gần với đời sống.',
    action: 'Vào thư viện',
  },
  {
    tab: 'simulator',
    icon: PlayCircle,
    title: 'Thử xử lý tình huống',
    description: 'Luyện cách phản ứng khi gặp video giả, giả giọng hoặc tin nhắn mạo danh.',
    action: 'Bắt đầu thực hành',
  },
  {
    tab: 'emergency',
    icon: ShieldCheck,
    title: 'Cần người hỗ trợ?',
    description: 'Xem các bước bảo vệ bản thân và cách tìm người lớn đáng tin cậy.',
    action: 'Xem hướng dẫn',
  },
];

export const StudentHomePage: React.FC<StudentHomePageProps> = ({
  onTabChange,
  aiConfigured,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const accent = siteConfig.accentColor || '#55DDF2';

  return (
    <div className="min-h-screen bg-[#0b1424] text-white">
      <section className="relative isolate overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_25%,rgba(45,170,205,0.2),transparent_55%)]" />
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(rgba(125,211,252,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,.12) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b1424] to-transparent" />
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide text-cyan-100">
              <ShieldAlert className="h-4 w-4" />
              TRUNG TÂM AN TOÀN SỐ DÀNH CHO HỌC SINH THCS
            </div>
            <h1 className="mt-6 text-4xl sm:text-6xl font-extrabold leading-[1.08] tracking-tight">
              Nhìn kỹ trước khi <span style={{ color: accent }}>tin.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-300">
              Tìm hiểu dấu hiệu deepfake, kiểm tra ảnh hoặc video đáng ngờ và biết cách bảo vệ bản thân khi sử dụng Internet.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onTabChange('scanner')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-[#06101d] shadow-lg transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                style={{ backgroundColor: accent }}
              >
                <ScanSearch className="h-5 w-5" />
                Kiểm tra ngay
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onTabChange('academy')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <BookOpen className="h-5 w-5" />
                Tìm hiểu deepfake
              </button>
            </div>
            <div className="mt-5 inline-flex items-center gap-2 text-xs text-slate-400" role="status">
              <span className={'h-2 w-2 rounded-full ' + (aiConfigured === true ? 'bg-emerald-400' : aiConfigured === false ? 'bg-amber-400' : 'bg-slate-500')} />
              {aiConfigured === true ? 'Dịch vụ AI đã được cấu hình.' : aiConfigured === false ? 'Dịch vụ AI chưa sẵn sàng; hãy báo cho giáo viên quản lý.' : 'Đang kiểm tra kết nối tới dịch vụ AI…'}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Công cụ hỗ trợ cảnh báo, không thể khẳng định một nội dung là thật hay giả chỉ bằng một lần quét.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">BẮT ĐẦU TỪ ĐÂU?</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold">Năm việc thiết thực</h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">Không cần học kỹ thuật phức tạp. Chọn đúng việc em đang cần.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shortcuts.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onTabChange(item.tab)}
                className="group flex h-full flex-col rounded-2xl border border-white/10 bg-[#111f34] p-5 sm:p-6 text-left transition hover:-translate-y-0.5 hover:border-cyan-300/40 hover:bg-[#152943] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-mono text-slate-500">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-white">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{item.description}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan-200">
                  {item.action}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#111f34] p-6">
            <div className="flex items-center gap-2 text-cyan-200">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="font-bold">Cách sử dụng chỉ trong 3 bước</h2>
            </div>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <div className="text-2xl font-extrabold text-cyan-200">01</div>
                <h3 className="mt-2 text-sm font-bold">Chọn ảnh hoặc video</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">Chỉ chọn nội dung em có quyền sử dụng và không chứa thông tin riêng tư.</p>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-cyan-200">02</div>
                <h3 className="mt-2 text-sm font-bold">Đọc kết quả AI</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">Xem dấu hiệu được ghi nhận và phần hệ thống chưa thể xác minh.</p>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-cyan-200">03</div>
                <h3 className="mt-2 text-sm font-bold">Kiểm chứng trước khi tin</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">Đối chiếu nguồn và nhờ người lớn hỗ trợ khi nội dung gây lo lắng.</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-6">
            <div className="flex items-center gap-2 text-amber-200">
              <ShieldAlert className="h-5 w-5" />
              <h2 className="font-bold">Một lưu ý quan trọng</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Không tải lên ảnh riêng tư, ảnh nhạy cảm, giấy tờ cá nhân hoặc hình ảnh của bạn bè khi chưa được đồng ý. Tệp được gửi đến dịch vụ AI đã cấu hình để phân tích.
            </p>
            <button type="button" onClick={() => onTabChange('emergency')} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-amber-200 hover:underline">
              Cần trợ giúp? Xem hướng dẫn <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-r from-[#10243a] to-[#102c3b] p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-cyan-200">NGUYÊN TẮC AN TOÀN</p>
              <h2 className="mt-2 text-xl sm:text-2xl font-bold">Dừng lại · Kiểm chứng · Bảo vệ · Tìm trợ giúp</h2>
              <p className="mt-2 text-sm text-slate-300">Đừng vội chia sẻ hoặc buộc tội ai đó chỉ dựa trên kết quả của AI.</p>
            </div>
            <button type="button" onClick={() => onTabChange('simulator')} className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 bg-cyan-200/10 px-5 py-3 font-semibold text-cyan-100 hover:bg-cyan-200/15">
              <PlayCircle className="h-5 w-5" />
              Thử một tình huống
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
