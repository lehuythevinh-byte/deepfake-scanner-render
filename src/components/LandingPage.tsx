import React, { useEffect, useState } from 'react';
import { ActiveTab, AuthUser } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import { Activity, ArrowRight, ArrowUpRight, CheckCircle2, FileSearch, Film, Image, Link2, LockKeyhole, MessageSquare, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react';
import { TrustSecuritySection } from './TrustSecuritySection';

interface LandingPageProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  currentUser: AuthUser | null;
  aiConfigured: boolean | null;
  siteConfig?: SiteConfig;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  activeTab,
  onTabChange,
  currentUser,
  aiConfigured,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Guarding is handled centrally by the router (App.tsx): signed-out visitors land on
  // /login?next=<tool> and return to the chosen tool after signing in.
  const handleStartScan = (targetTab: ActiveTab = 'app') => {
    onTabChange(targetTab);
  };

  const faqs = [
    {
      q: siteConfig.faqQ1,
      a: siteConfig.faqA1,
    },
    {
      q: siteConfig.faqQ2,
      a: siteConfig.faqA2,
    },
    {
      q: siteConfig.faqQ3,
      a: siteConfig.faqA3,
    },
    {
      q: siteConfig.faqQ4,
      a: siteConfig.faqA4,
    },
  ];

  useEffect(() => {
    const pages: Partial<Record<ActiveTab, { title: string; description: string }>> = {
      home: { title: 'Deepfake Scanner | Premium AI Security Platform', description: 'Phân tích ảnh, video và dấu hiệu giả mạo; kiểm tra danh tiếng liên kết và đối chiếu bằng chứng trước khi tin tưởng hoặc chia sẻ.' },
      landing: { title: 'Deepfake Scanner | Premium AI Security Platform', description: 'Phân tích ảnh, video và dấu hiệu giả mạo; kiểm tra danh tiếng liên kết và đối chiếu bằng chứng trước khi tin tưởng hoặc chia sẻ.' },
      features: { title: 'Tính năng AI Security | Deepfake Scanner', description: 'Khám phá phân tích ảnh AI, video Deepfake, URL Reputation, Evidence Lab và SafeBot của Deepfake Scanner.' },
      'how-it-works': { title: 'Cách hoạt động | Deepfake Scanner', description: 'Tìm hiểu quy trình tải tệp có sự đồng ý, phân tích đa engine, đối chiếu bằng chứng và đọc kết quả có giới hạn.' },
      'safety-guide': { title: 'Cẩm nang kiểm chứng an toàn số | Deepfake Scanner', description: 'Các bước kiểm chứng nguồn, bảo vệ tài khoản, xử lý liên kết đáng ngờ và ứng phó khi gặp nội dung giả mạo.' },
    };
    const metadata = pages[activeTab] || pages.home!;
    document.title = metadata.title;
    const update = (selector: string, attribute: string, value: string, tagName: string, attrs: Record<string, string>) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | HTMLLinkElement | null;
      if (!element) {
        element = document.createElement(tagName) as HTMLMetaElement | HTMLLinkElement;
        Object.entries(attrs).forEach(([key, attrValue]) => element!.setAttribute(key, attrValue));
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    update('meta[name="description"]', 'content', metadata.description, 'meta', { name: 'description' });
    update('meta[property="og:title"]', 'content', metadata.title, 'meta', { property: 'og:title' });
    update('meta[property="og:description"]', 'content', metadata.description, 'meta', { property: 'og:description' });
    update('meta[name="twitter:title"]', 'content', metadata.title, 'meta', { name: 'twitter:title' });
    update('meta[name="twitter:description"]', 'content', metadata.description, 'meta', { name: 'twitter:description' });
    update('meta[property="og:url"]', 'content', window.location.origin + window.location.pathname, 'meta', { property: 'og:url' });
    update('link[rel="canonical"]', 'href', window.location.origin + window.location.pathname, 'link', { rel: 'canonical' });
  }, [activeTab]);

  if (activeTab !== 'home' && activeTab !== 'landing') {
    const isFeatures = activeTab === 'features';
    const isProcess = activeTab === 'how-it-works';
    const isGuide = activeTab === 'safety-guide';
    return (
      <main className="df-public-route-page mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        <section className="df-route-hero mb-10 overflow-hidden rounded-[28px] border border-white/[.09] p-6 sm:p-9 lg:p-12">
          <div className="max-w-3xl">
            <div className="df-route-eyebrow">{isFeatures ? 'CAPABILITIES' : isProcess ? 'HOW IT WORKS' : 'SAFETY PLAYBOOK'}</div>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-[-.035em] text-white sm:text-4xl lg:text-5xl">
              {isFeatures ? 'Một nền tảng. Năm lớp công cụ an toàn số.' : isProcess ? 'Từ dữ liệu đầu vào đến báo cáo có căn cứ.' : 'Dừng lại. Kiểm chứng. Bảo vệ.'}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              {isFeatures ? 'Đi thẳng vào các công cụ đang có trong sản phẩm. Mỗi chức năng được kết nối tới luồng xử lý thực tế, không phải bản demo giả lập.' : isProcess ? 'Các bước bên dưới mô tả luồng xử lý hiện tại. Provider có thể không khả dụng ở từng lượt; hệ thống phải giữ riêng trạng thái lỗi và không biến lỗi thành kết luận an toàn.' : 'Một checklist ngắn để xử lý nội dung số đáng ngờ, kể cả khi chưa có đủ dữ liệu để kết luận.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => handleStartScan('scanner')} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-xs font-extrabold text-[#07111F] shadow-lg shadow-cyan-500/10 transition hover:-translate-y-0.5 hover:bg-cyan-200">
                Bắt đầu quét AI <ArrowRight className="h-4 w-4" />
              </button>
              <a href="/link-scanner.html" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[.035] px-5 py-3 text-xs font-semibold text-slate-100 transition hover:border-cyan-300/35 hover:bg-white/[.06]">
                Kiểm tra liên kết <Link2 className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        {isFeatures && (
          <>
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Các công cụ AI Security">
              <button onClick={() => handleStartScan('scanner')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon"><Image className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">IMAGE ANALYSIS</span>
                <strong>AI Image Analysis</strong>
                <span>Phân tích ảnh PNG, JPEG và WEBP để tìm dấu hiệu AI tạo sinh, Face Swap, chỉnh sửa cục bộ và vùng cần kiểm chứng.</span>
                <em>Mở AI Scanner <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <button onClick={() => handleStartScan('scanner')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon"><Film className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">VIDEO ANALYSIS</span>
                <strong>AI Video Analysis</strong>
                <span>Phân tích video MP4/WEBM theo khung hình có timestamp và hiển thị timeline khi detector trả bằng chứng.</span>
                <em>Mở AI Scanner <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <a href="/link-scanner.html" className="df-route-feature-card">
                <span className="df-route-feature-icon is-blue"><Link2 className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">URL REPUTATION</span>
                <strong>URL Reputation Scanner</strong>
                <span>Phân tích cấu trúc URL, DNS và nguồn VirusTotal / Google Web Risk theo sự đồng ý và điều kiện cấu hình.</span>
                <em>Mở công cụ URL <ArrowRight className="h-3.5 w-3.5" /></em>
              </a>
              <button onClick={() => handleStartScan('evidence-lab')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon is-violet"><FileSearch className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">EVIDENCE LAB</span>
                <strong>Evidence Lab</strong>
                <span>Đối chiếu nguồn độc lập, checklist xác minh và xem các bằng chứng được trả về trong báo cáo.</span>
                <em>Mở Evidence Lab <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <button onClick={() => handleStartScan('safebot')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon is-green"><MessageSquare className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">AI ASSISTANT</span>
                <strong>SafeBot AI</strong>
                <span>Trợ lý Claude hỗ trợ giải thích rủi ro, gợi ý bước xử lý và tham chiếu báo cáo khi bạn chủ động chọn.</span>
                <em>Trò chuyện với SafeBot <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
            </section>
            <p className="mt-6 text-xs leading-relaxed text-slate-500">Âm thanh được tích hợp trong cùng khu vực phân tích đa phương tiện của AI Scanner và sử dụng detector chuyên dụng; không phải trang/công cụ riêng.</p>
            <div className="mt-8"><TrustSecuritySection /></div>
          </>
        )}

        {isProcess && (
          <section className="grid gap-4 md:grid-cols-2" aria-label="Quy trình phân tích">
            {[
              ['01', 'Chọn nội dung & xác nhận', 'Chọn ảnh, video hoặc âm thanh trong khu vực đa phương tiện. Xem định dạng, giới hạn dung lượng và đồng ý trước khi gửi dữ liệu cần thiết đến máy chủ/provider.'],
              ['02', 'Chuẩn bị dữ liệu', 'Ảnh được kiểm tra định dạng và tối ưu phía trình duyệt; video được lấy khung hình có timestamp theo giới hạn xử lý. Công cụ không tự mở URL hoặc tải nội dung trang đích.'],
              ['03', 'Phân tích từng engine', 'Claude và Sightengine cung cấp các lớp phân tích ảnh/video khi được cấu hình; âm thanh dùng Resemble Detect. Trạng thái từng provider được giữ riêng.'],
              ['04', 'Đối chiếu & đọc báo cáo', 'Evidence Lab tổng hợp tín hiệu, bằng chứng, giới hạn và hướng dẫn. “Không có kết quả khớp” hoặc provider lỗi không được hiểu là nội dung an toàn.'],
            ].map(([number, title, description]) => (
              <article key={number} className="df-route-step-card">
                <span>{number}</span><h2>{title}</h2><p>{description}</p>
              </article>
            ))}
            <div className="md:col-span-2"><TrustSecuritySection /></div>
          </section>
        )}

        {isGuide && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Bốn bước ứng phó">
              {[
                ['DỪNG LẠI', 'Không chuyển tiền, không bấm liên kết lạ và không đọc mã OTP. Đừng phản hồi dưới áp lực thời gian.'],
                ['KIỂM CHỨNG', 'Gọi lại bằng số điện thoại đã lưu hoặc mở website chính thức bằng cách tự nhập địa chỉ. Đối chiếu nguồn độc lập.'],
                ['BẢO VỆ', 'Đổi mật khẩu bị lộ, thu hồi phiên đáng ngờ, bật xác thực nhiều yếu tố và lưu lại bằng chứng cần thiết.'],
                ['TÌM HỖ TRỢ', 'Báo cáo tài khoản/nội dung cho nền tảng, ngân hàng hoặc cơ quan chức năng phù hợp; tìm hỗ trợ khẩn cấp khi có đe dọa.'],
              ].map(([title, description], index) => (
                <article key={title} className="df-route-step-card">
                  <span>0{index + 1}</span><h2>{title}</h2><p>{description}</p>
                </article>
              ))}
            </section>
            <section className="mt-8 rounded-2xl border border-white/10 bg-[#0B1728] p-5 sm:p-7">
              <div className="df-route-eyebrow">READING ROOM</div>
              <h2 className="mt-2 text-xl font-bold text-white">Hướng dẫn chuyên sâu</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <a className="df-guide-link" href="/guides/nhan-biet-deepfake.html">Nhận biết video Deepfake <ArrowRight className="h-4 w-4" /></a>
                <a className="df-guide-link" href="/guides/kiem-tra-tin-nhan-lua-dao.html">Kiểm tra tin nhắn lừa đảo <ArrowRight className="h-4 w-4" /></a>
                <a className="df-guide-link" href="/guides/xu-ly-khi-bi-mao-danh-bang-deepfake.html">Xử lý khi bị mạo danh <ArrowRight className="h-4 w-4" /></a>
              </div>
            </section>
          </>
        )}
      </main>
    );
  }

  return (
    <div className="space-y-16 pb-16">
      {siteConfig.announcementEnabled && siteConfig.announcementText.trim() && (
        <div role="status" className="mx-auto max-w-6xl px-4 pt-4">
          <div className="rounded-xl border bg-white/[0.04] px-4 py-3 text-sm" style={{ borderColor: siteConfig.accentColor, color: siteConfig.accentColor }}>{siteConfig.announcementText}</div>
        </div>
      )}
      {/* Cinematic hero: pure CSS/SVG layers (no heavy image or video, so it loads instantly) */}
      {siteConfig.showHero && (
      <section className="df-hero relative isolate overflow-hidden -mt-16 border-b border-white/5" aria-labelledby="hero-title">
        <div className="df-hero-backdrop absolute inset-0 -z-10" aria-hidden="true">
          <div className="df-hero-glow absolute inset-0" />
          <div className="df-hero-grid absolute inset-x-0 bottom-0 h-[60%]" />
          <div className="df-hero-halo df-hero-halo-one" />
          <div className="df-hero-halo df-hero-halo-two" />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-28 md:pt-32 pb-14 md:pb-16">
          <div className="grid lg:grid-cols-[1.03fr_0.97fr] gap-12 xl:gap-16 items-center">
            <div className="df-hero-copy max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5 mb-7">
                <span className="df-hero-kicker"><Sparkles className="w-3.5 h-3.5" />{siteConfig.heroEyebrow}</span>
                <span className={"df-ai-state " + (aiConfigured === true ? 'is-ready' : aiConfigured === false ? 'is-manual' : 'is-checking')}>
                  <span className="df-ai-state-dot" />
                  {aiConfigured === true ? 'API ĐÃ CẤU HÌNH' : aiConfigured === false ? 'API CHƯA CẤU HÌNH' : 'ĐANG KIỂM TRA API'}
                </span>
              </div>
              <h1 id="hero-title" className="text-4xl sm:text-5xl xl:text-[4.25rem] font-extrabold text-white tracking-[-0.045em] leading-[1.08] text-balance">
                {siteConfig.heroTitle}
                <span className="df-hero-accent block" style={{ color: siteConfig.accentColor }}>{siteConfig.heroAccentTitle}</span>
              </h1>
              <p className="mt-7 text-base sm:text-lg text-slate-300/90 max-w-xl leading-relaxed">{siteConfig.heroDescription}</p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => handleStartScan('scanner')}
                  style={{ backgroundColor: siteConfig.accentColor }}
                  className="df-primary-cta w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-4 rounded-2xl text-[#06101d] font-extrabold text-sm sm:text-base shadow-xl hover:brightness-110 active:scale-[0.98] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {currentUser ? 'Mở AI Scanner' : siteConfig.primaryCtaLabel}
                  <ArrowRight className="w-5 h-5" />
                </button>
                <a href="/link-scanner.html" className="df-secondary-cta w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-slate-100 font-semibold text-sm sm:text-base border border-white/15 hover:border-white/35 hover:bg-white/[0.06] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
                  Kiểm tra liên kết <Link2 className="w-4 h-4" />
                </a>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-300" />Ảnh, video & âm thanh</span>
                <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-300" />Tin nhắn đáng ngờ</span>
                <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-300" />Kiến thức an toàn số</span>
              </div>
              <p className="mt-6 text-[11px] leading-relaxed text-slate-500 max-w-xl">AI hỗ trợ phát hiện tín hiệu bất thường, không thể bảo đảm chính xác tuyệt đối. Hãy đối chiếu nguồn độc lập trước khi đưa ra quyết định.</p>
            </div>

            <div className="df-hero-visual relative max-w-[620px] w-full mx-auto">
              <div className="df-visual-orbit df-visual-orbit-a" aria-hidden="true" />
              <div className="df-visual-orbit df-visual-orbit-b" aria-hidden="true" />
              <div className="df-hero-console relative">
                <div className="df-console-topbar">
                  <div className="flex items-center gap-2">
                    <span className="df-console-window-dot" /><span className="df-console-window-dot" /><span className="df-console-window-dot" />
                    <span className="ml-2 text-[10px] font-semibold tracking-[0.18em] text-slate-300">DF / ANALYSIS CONSOLE</span>
                  </div>
                  <span className="df-console-demo-label">GIAO DIỆN MINH HỌA</span>
                </div>
                <div className="p-5 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.22em] text-cyan-200/70 uppercase">Digital safety workspace</p>
                      <h2 className="mt-1.5 text-xl sm:text-2xl font-bold text-white">Bắt đầu kiểm chứng</h2>
                      <p className="mt-1 text-xs text-slate-400">Chọn loại nội dung bạn muốn rà soát.</p>
                    </div>
                    <div className="df-console-shield"><ShieldCheck className="w-6 h-6" /></div>
                  </div>

                  <div className="df-console-workspace mt-6">
                    <div className="df-scan-orb" aria-hidden="true">
                      <div className="df-scan-orb-ring ring-one" />
                      <div className="df-scan-orb-ring ring-two" />
                      <div className="df-scan-orb-ring ring-three" />
                      <div className="df-scan-orb-sweep" />
                      <div className="df-scan-orb-core"><ScanSearch className="w-10 h-10 sm:w-12 sm:h-12" /></div>
                      <span className="df-scan-orb-point point-one" />
                      <span className="df-scan-orb-point point-two" />
                      <span className="df-scan-orb-point point-three" />
                    </div>
                    <div className="df-console-inputs">
                      <div className="df-console-input-row">
                        <span className="df-input-icon"><Image className="w-4 h-4" /></span>
                        <span className="min-w-0"><strong>Ảnh & video</strong><small>Ảnh, video & âm thanh</small></span>
                        <span className="df-input-arrow"><ArrowUpRight className="w-4 h-4" /></span>
                      </div>
                      <div className="df-console-input-row">
                        <span className="df-input-icon is-purple"><MessageSquare className="w-4 h-4" /></span>
                        <span className="min-w-0"><strong>Tin nhắn & liên kết</strong><small>Rà soát nội dung đáng ngờ</small></span>
                        <span className="df-input-arrow"><ArrowUpRight className="w-4 h-4" /></span>
                      </div>
                      <div className="df-console-input-row">
                        <span className="df-input-icon is-green"><Sparkles className="w-4 h-4" /></span>
                        <span className="min-w-0"><strong>Trợ lý SafeBot</strong><small>Hướng dẫn xử lý an toàn</small></span>
                        <span className="df-input-arrow"><ArrowUpRight className="w-4 h-4" /></span>
                      </div>
                    </div>
                  </div>

                  <div className="df-console-bottom">
                    <div>
                      <span className="df-console-bottom-label">TRẠNG THÁI PHIÊN</span>
                      <p className="mt-1 text-sm font-semibold text-slate-100">Sẵn sàng nhận nội dung</p>
                    </div>
                    <span className="df-console-idle"><span /> Chưa bắt đầu quét</span>
                  </div>
                </div>
              </div>
              <div className="df-floating-note df-floating-note-top"><Activity className="w-4 h-4" /><span>Phân tích đa chiều</span></div>
              <div className="df-floating-note df-floating-note-bottom"><LockKeyhole className="w-4 h-4" /><span>Kiểm chứng có trách nhiệm</span></div>
            </div>
          </div>
          <div className="df-hero-bottom mt-14">
            <span className="df-hero-bottom-label">MỘT ĐIỂM BẮT ĐẦU CHO AN TOÀN SỐ</span>
            <div className="grid sm:grid-cols-3 gap-3 mt-4">
              <button type="button" onClick={() => handleStartScan('scanner')} className="df-hero-quicklink"><span className="df-quick-number">01</span><span><strong>Kiểm tra nội dung</strong><small>Ảnh, video, âm thanh, tin nhắn</small></span><ArrowUpRight className="w-4 h-4" /></button>
              <button type="button" onClick={() => handleStartScan('safebot')} className="df-hero-quicklink"><span className="df-quick-number">02</span><span><strong>Hỏi SafeBot</strong><small>Nhận hướng dẫn xử lý tình huống</small></span><ArrowUpRight className="w-4 h-4" /></button>
              <button type="button" onClick={() => handleStartScan('safety-guide')} className="df-hero-quicklink"><span className="df-quick-number">03</span><span><strong>Đọc hướng dẫn</strong><small>Kiểm chứng và xử lý rủi ro</small></span><ArrowUpRight className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Intro + three illustrative blocks (informational only: no live tools on the public page) */}
      {siteConfig.showAbout && (
      <section id="about" className="max-w-6xl mx-auto px-4 scroll-mt-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.3em] " style={{ color: siteConfig.accentColor }}>{siteConfig.aboutEyebrow}</p>
          <h2 className="mt-3 text-2xl md:text-3xl font-extrabold text-white">{siteConfig.aboutTitle}</h2>
          <p className="mt-3 text-slate-400 leading-relaxed">{siteConfig.aboutDescription}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { t: siteConfig.introCard1Title, d: siteConfig.introCard1Description, icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z' },
            { t: siteConfig.introCard2Title, d: siteConfig.introCard2Description, icon: 'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1m2 6a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1' },
            { t: siteConfig.introCard3Title, d: siteConfig.introCard3Description, icon: 'M12 3l9 4-9 4-9-4 9-4zm-5 8v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4' },
          ].map((item) => (
            <div key={item.t} className="df-card group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-6">
              <div className="w-11 h-11 rounded-xl border border-[#55DDF2]/30 bg-[#55DDF2]/10 text-[#55DDF2] flex items-center justify-center mb-4">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon} /></svg>
              </div>
              <h3 className="font-bold text-white">{item.t}</h3>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{item.d}</p>
            </div>
          ))}
        </div>
      </section>
      )}

      {siteConfig.showFeatures && (
      <section id="features" className="max-w-6xl mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: siteConfig.accentColor }}>{siteConfig.featuresEyebrow}</div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white">
            {siteConfig.featuresTitle}
          </h2>
          <p className="mt-3 text-sm md:text-base text-slate-400">
            {siteConfig.featuresDescription}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <button onClick={() => handleStartScan('scanner')} className="df-feature-card df-feature-card-premium text-left">
            <span className="df-route-feature-icon"><Image className="h-5 w-5" /></span><span className="df-route-feature-tag">IMAGE ANALYSIS</span>
            <h3>{siteConfig.feature1Title}</h3><p>{siteConfig.feature1Description}</p>
            <span className="df-feature-card-action">{siteConfig.feature1ActionLabel} <ArrowRight className="h-4 w-4" /></span>
          </button>
          <button onClick={() => handleStartScan('scanner')} className="df-feature-card df-feature-card-premium text-left">
            <span className="df-route-feature-icon"><Film className="h-5 w-5" /></span><span className="df-route-feature-tag">VIDEO ANALYSIS</span>
            <h3>AI Video Analysis</h3><p>Phân tích khung hình có timestamp và timeline bất thường khi detector trả dữ liệu.</p>
            <span className="df-feature-card-action">Mở AI Scanner <ArrowRight className="h-4 w-4" /></span>
          </button>
          <a href="/link-scanner.html" className="df-feature-card df-feature-card-premium">
            <span className="df-route-feature-icon is-blue"><Link2 className="h-5 w-5" /></span><span className="df-route-feature-tag">URL REPUTATION</span>
            <h3>{siteConfig.feature2Title}</h3><p>{siteConfig.feature2Description}</p>
            <span className="df-feature-card-action">{siteConfig.feature2ActionLabel} <ArrowRight className="h-4 w-4" /></span>
          </a>
          <button onClick={() => handleStartScan('evidence-lab')} className="df-feature-card df-feature-card-premium text-left">
            <span className="df-route-feature-icon is-violet"><FileSearch className="h-5 w-5" /></span><span className="df-route-feature-tag">EVIDENCE LAB</span>
            <h3>Evidence Lab</h3><p>Checklist kiểm chứng nguồn độc lập và xem xét bằng chứng được trả về trong báo cáo.</p>
            <span className="df-feature-card-action">Mở Evidence Lab <ArrowRight className="h-4 w-4" /></span>
          </button>
          <button onClick={() => handleStartScan('safebot')} className="df-feature-card df-feature-card-premium text-left">
            <span className="df-route-feature-icon is-green"><MessageSquare className="h-5 w-5" /></span><span className="df-route-feature-tag">AI ASSISTANT</span>
            <h3>{siteConfig.feature3Title}</h3><p>{siteConfig.feature3Description}</p>
            <span className="df-feature-card-action">{siteConfig.feature3ActionLabel} <ArrowRight className="h-4 w-4" /></span>
          </button>
        </div>
        <p className="mt-5 text-[11px] leading-relaxed text-slate-500">Âm thanh được tích hợp trong cùng khu vực phân tích đa phương tiện của AI Scanner và sử dụng detector chuyên dụng; không phải trang/công cụ riêng.</p>
      </section>
      )}

      <TrustSecuritySection />

      {/* 5.2 Section: Giới hạn của AI & Tính trung thực khoa học */}
      {siteConfig.showAiLimitations && (
      <section className="max-w-6xl mx-auto px-4">
        <div className="bg-[#111c30] border border-amber-500/30 rounded-2xl p-6 md:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <h3 className="text-base md:text-lg font-bold text-amber-300 uppercase tracking-wide">
              Minh Bạch Giới Hạn Của Trí Tuệ Nhân Tạo (AI Limitations)
            </h3>
          </div>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
            Ảnh/video được phân tích bằng Claude và tín hiệu chuyên biệt từ Sightengine khi dịch vụ sẵn sàng; âm thanh dùng Resemble Detect theo từng đoạn khi người dùng chủ động chọn; tin nhắn và SafeBot sử dụng Claude. Mỗi bộ phân tích có nguồn bằng chứng và giới hạn riêng:
          </p>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs text-slate-300">
            <li className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-white block mb-1">Không Phải Kết Luận Pháp Lý:</strong>
              Kết quả phân tích có giá trị cảnh báo sớm và giáo dục kỹ năng số, không thay thế cơ quan giám định tư pháp hoặc điều tra công an.
            </li>
            <li className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-white block mb-1">Không Bảo Đảm Tuyệt Đối 100%:</strong>
              Kết quả “Chưa phát hiện dấu hiệu bất thường” không đồng nghĩa với việc nội dung là thật 100%. Kẻ xấu liên tục cập nhật thủ đoạn tinh vi.
            </li>
            <li className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-white block mb-1">Luôn Xác Minh Độc Lập:</strong>
              Khi có yêu cầu liên quan đến tiền bạc hoặc thông tin cá nhân, luôn gọi điện thoại SIM truyền thống cho người thân để xác minh.
            </li>
          </ul>
        </div>
      </section>
      )}

      {/* How it Works Section */}
      {siteConfig.showHowItWorks && (
      <section id="how-it-works" className="max-w-6xl mx-auto px-4">
        <div className="bg-gradient-to-b from-[#131d33] to-[#0f172a] border border-slate-800 rounded-3xl p-8 md:p-12">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">Quy trình đơn giản</span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white mt-1">
              3 Bước Sử Dụng Dễ Dàng
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 font-extrabold text-xl flex items-center justify-center mb-4 shadow-lg shadow-blue-500/10">
                1
              </div>
              <h4 className="text-base font-bold text-white mb-1.5">Tải lên hoặc Dán Link</h4>
              <p className="text-xs md:text-sm text-slate-400">
                Chọn ảnh chụp màn hình tin nhắn, cuộc gọi video hoặc dán địa chỉ liên kết cần kiểm tra.
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 font-extrabold text-xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/10">
                2
              </div>
              <h4 className="text-base font-bold text-white mb-1.5">Phân Tích Đa Chiều</h4>
              <p className="text-xs md:text-sm text-slate-400">
                Hệ thống rà soát dấu hiệu thị giác, kịch bản đòi tiền khẩn cấp, mã OTP và nguy cơ bắt nạt trực tuyến.
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-purple-600/20 border border-purple-500/40 text-purple-400 font-extrabold text-xl flex items-center justify-center mb-4 shadow-lg shadow-purple-500/10">
                3
              </div>
              <h4 className="text-base font-bold text-white mb-1.5">Hành Động An Toàn</h4>
              <p className="text-xs md:text-sm text-slate-400">
                Thực hiện 4 bước Dừng lại - Kiểm chứng - Bảo vệ - Tìm sự trợ giúp để giảm nguy cơ bị lừa gạt hoặc tổn thất.
              </p>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Safety Guide Section */}
      {siteConfig.showSafetyGuide && (
      <section id="safety-guide" className="max-w-6xl mx-auto px-4">
        <div className="bg-[#142036] border border-blue-500/20 rounded-2xl p-6 md:p-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                CẨM NANG AN TOÀN SỐ
              </div>
              <h3 className="text-xl md:text-2xl font-bold text-white">
                Quy Tắc 4 Bước Xử Lý Khi Nghi Ngờ Deepfake & Lừa Đảo
              </h3>
              <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
                Quy trình gợi ý để xử lý nội dung đáng ngờ. Hãy đối chiếu nguồn độc lập và tìm sự trợ giúp phù hợp với từng tình huống.
              </p>
            </div>
            <button
              onClick={() => onTabChange('safety-guide')}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs md:text-sm font-semibold rounded-xl transition whitespace-nowrap cursor-pointer"
            >
              Xem Cẩm Nang Chi Tiết →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            <div className="p-4 rounded-xl bg-[#0e1728] border border-slate-700/60">
              <div className="text-rose-400 font-bold text-xs uppercase mb-1">Bước 1: DỪNG LẠI (STOP)</div>
              <p className="text-xs text-slate-300">Không chuyển tiền, không bấm link, không cung cấp mã OTP và không hoảng sợ.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1728] border border-slate-700/60">
              <div className="text-amber-400 font-bold text-xs uppercase mb-1">Bước 2: KIỂM CHỨNG (CHECK)</div>
              <p className="text-xs text-slate-300">Gọi điện thoại thông thường bằng số SIM danh bạ hoặc hỏi người thân đang ở cạnh.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1728] border border-slate-700/60">
              <div className="text-blue-400 font-bold text-xs uppercase mb-1">Bước 3: BẢO VỆ (PROTECT)</div>
              <p className="text-xs text-slate-300">Bật xác thực đa yếu tố, đổi mật khẩu đã lộ và không chia sẻ hình ảnh riêng tư.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1728] border border-slate-700/60">
              <div className="text-emerald-400 font-bold text-xs uppercase mb-1">Bước 4: TÌM SỰ TRỢ GIÚP</div>
              <p className="text-xs text-slate-300">Liên hệ người thân đáng tin cậy, báo cáo tài khoản giả mạo cho nền tảng hoặc cơ quan phù hợp; gọi 111 nếu trẻ em có nguy cơ bị xâm hại.</p>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Search-friendly safety guides: crawlable links to standalone public articles */}
      <section id="guides" className="max-w-6xl mx-auto px-4">
        <div className="max-w-3xl mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#55DDF2]">CẨM NANG MIỄN PHÍ</p>
          <h2 className="mt-3 text-2xl md:text-3xl font-extrabold text-white">Kiến thức an toàn số bạn có thể áp dụng ngay</h2>
          <p className="mt-3 text-sm md:text-base text-slate-400">Các hướng dẫn ngắn giúp nhận diện nội dung giả mạo, kiểm tra tin nhắn đáng ngờ và biết cách ứng phó khi bị mạo danh.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a href="/guides/nhan-biet-deepfake.html" className="group rounded-2xl border border-slate-700 bg-[#142036] p-5 hover:border-cyan-400/60 hover:bg-[#172941] transition">
            <span className="text-xs font-semibold text-cyan-300">DEEPFAKE · 7 BƯỚC</span>
            <h3 className="mt-2 font-bold text-white group-hover:text-cyan-200">Cách nhận biết video Deepfake</h3>
            <p className="mt-2 text-sm text-slate-400">Kiểm tra nguồn, bối cảnh, giọng nói và các dấu hiệu bất thường mà không vội kết luận.</p>
            <span className="inline-block mt-4 text-sm font-semibold text-cyan-300">Đọc hướng dẫn →</span>
          </a>
          <a href="/guides/kiem-tra-tin-nhan-lua-dao.html" className="group rounded-2xl border border-slate-700 bg-[#142036] p-5 hover:border-cyan-400/60 hover:bg-[#172941] transition">
            <span className="text-xs font-semibold text-cyan-300">TIN NHẮN · ĐƯỜNG LINK</span>
            <h3 className="mt-2 font-bold text-white group-hover:text-cyan-200">Kiểm tra tin nhắn lừa đảo</h3>
            <p className="mt-2 text-sm text-slate-400">Nhận ra dấu hiệu thúc ép, link giả mạo và yêu cầu mã OTP hoặc thông tin nhạy cảm.</p>
            <span className="inline-block mt-4 text-sm font-semibold text-cyan-300">Đọc hướng dẫn →</span>
          </a>
          <a href="/guides/xu-ly-khi-bi-mao-danh-bang-deepfake.html" className="group rounded-2xl border border-slate-700 bg-[#142036] p-5 hover:border-cyan-400/60 hover:bg-[#172941] transition">
            <span className="text-xs font-semibold text-cyan-300">ỨNG PHÓ · BẢO VỆ</span>
            <h3 className="mt-2 font-bold text-white group-hover:text-cyan-200">Khi bị mạo danh bằng Deepfake</h3>
            <p className="mt-2 text-sm text-slate-400">Cách lưu bằng chứng, bảo vệ tài khoản, báo cáo nội dung và tìm sự trợ giúp.</p>
            <span className="inline-block mt-4 text-sm font-semibold text-cyan-300">Đọc hướng dẫn →</span>
          </a>
        </div>
      </section>

      {/* 5.2 Section: Chính sách quyền riêng tư */}
      {siteConfig.showPrivacy && (
      <section className="max-w-6xl mx-auto px-4">
        <div className="bg-[#142036] border border-slate-800 rounded-2xl p-6 md:p-8 space-y-3">
          <h3 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            Chính Sách Bảo Vệ Quyền Riêng Tư & An Toàn Dữ Liệu
          </h3>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
            Hệ thống áp dụng nguyên tắc giảm thiểu dữ liệu, nhưng không đồng nghĩa với ẩn danh tuyệt đối. Khi dùng tài khoản, lịch sử hoặc báo cáo, một số dữ liệu tài khoản, metadata và tóm tắt kết quả được lưu để cung cấp dịch vụ. Nội dung quét có thể được gửi tới nhà cung cấp tương ứng với chức năng bạn chủ động sử dụng:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-400">
            <div className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-slate-200 block mb-0.5">Xử Lý Tệp Có Giới Hạn:</strong>
              Ảnh/video được gửi tới dịch vụ phân tích đã cấu hình khi bạn chủ động quét. Lịch sử có thể lưu metadata và tóm tắt; không tải nội dung riêng tư hoặc tệp bạn không có quyền chia sẻ.
            </div>
            <div className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-slate-200 block mb-0.5">Tra Cứu URL Có Kiểm Soát:</strong>
              Ứng dụng không mở trang đích; URL có thể được gửi tới VirusTotal/Google Web Risk. Tránh quét link riêng tư, link reset mật khẩu hoặc có OTP/token.
            </div>
            <div className="p-3 bg-[#0d1626] rounded-xl border border-slate-800">
              <strong className="text-slate-200 block mb-0.5">Bảo Vệ Phiên Đăng Nhập:</strong>
              Phiên đăng nhập dùng cookie HttpOnly; không lưu bearer token phiên trong localStorage. Hãy đăng xuất khi dùng thiết bị chung.
            </div>
          </div>
        </div>
      </section>
      )}

      {/* FAQ Section */}
      {siteConfig.showFaq && (
      <section className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-8">
          <h3 className="text-xl md:text-2xl font-bold text-white">{siteConfig.faqTitle}</h3>
          <p className="text-xs md:text-sm text-slate-400 mt-1">{siteConfig.faqDescription}</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={index} className="border border-slate-800 rounded-xl overflow-hidden bg-[#142036]">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-white hover:text-blue-300 transition cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <span className="text-slate-400 shrink-0">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs md:text-sm text-slate-300 leading-relaxed border-t border-slate-800/60 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}
    </div>
  );
};
