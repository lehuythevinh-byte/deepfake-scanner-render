import React, { useEffect } from 'react';
import { ActiveTab, AuthUser } from '../types';
import { DEFAULT_SITE_CONFIG, normalizePublicSiteCopy, SiteConfig } from '../lib/siteConfig';
import { ArrowRight, ArrowUpRight, CheckCircle2, FileSearch, Film, Image, Link2, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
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
  // Guarding is handled centrally by the router (App.tsx): signed-out visitors land on
  // /login?next=<tool> and return to the chosen tool after signing in.
  const handleStartScan = (targetTab: ActiveTab = 'app') => {
    onTabChange(targetTab);
  };



  useEffect(() => {
    const pages: Partial<Record<ActiveTab, { title: string; description: string }>> = {
      home: { title: 'Deepfake Scanner | Kiểm chứng nội dung số', description: 'Nền tảng hỗ trợ nhận diện dấu hiệu giả mạo và cung cấp thông tin giúp bạn đưa ra quyết định có cơ sở.' },
      landing: { title: 'Deepfake Scanner | Kiểm chứng nội dung số', description: 'Nền tảng hỗ trợ nhận diện dấu hiệu giả mạo và cung cấp thông tin giúp bạn đưa ra quyết định có cơ sở.' },
      features: { title: 'Công cụ hiện có | Deepfake Scanner', description: 'Khám phá phân tích ảnh và video, kiểm tra liên kết, Evidence Lab và SafeBot của Deepfake Scanner.' },
      'how-it-works': { title: 'Cách hoạt động | Deepfake Scanner', description: 'Tìm hiểu quy trình gửi tệp có sự đồng ý, phân tích qua nhiều hệ thống, đối chiếu bằng chứng và đọc kết quả có giới hạn.' },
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
            <div className="df-route-eyebrow">{isFeatures ? 'CÔNG CỤ' : isProcess ? 'QUY TRÌNH' : 'CẨM NANG AN TOÀN'}</div>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-[-.035em] text-white sm:text-4xl lg:text-5xl">
              {isFeatures ? 'Một nền tảng. Năm lớp công cụ an toàn số.' : isProcess ? 'Từ dữ liệu đầu vào đến báo cáo có căn cứ.' : 'Dừng lại. Kiểm chứng. Bảo vệ.'}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              {isFeatures ? 'Đi thẳng vào các công cụ đang có trong sản phẩm. Mỗi chức năng được kết nối tới luồng xử lý thực tế, không phải bản demo giả lập.' : isProcess ? 'Các bước bên dưới mô tả quy trình hiện tại. Nhà cung cấp dịch vụ có thể tạm thời không khả dụng; trạng thái lỗi được hiển thị riêng và không được xem là kết luận an toàn.' : 'Một checklist ngắn để xử lý nội dung số đáng ngờ, kể cả khi chưa có đủ dữ liệu để kết luận.'}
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
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Các công cụ hiện có">
              <button onClick={() => handleStartScan('scanner')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon"><Image className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">PHÂN TÍCH ẢNH</span>
                <strong>Phân tích ảnh</strong>
                <span>Phân tích ảnh PNG, JPEG và WEBP để tìm dấu hiệu AI tạo sinh, Face Swap, chỉnh sửa cục bộ và vùng cần kiểm chứng.</span>
                <em>Mở AI Scanner <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <button onClick={() => handleStartScan('scanner')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon"><Film className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">PHÂN TÍCH VIDEO</span>
                <strong>Phân tích video</strong>
                <span>Phân tích video MP4/WEBM theo khung hình có timestamp và hiển thị timeline khi detector trả bằng chứng.</span>
                <em>Mở AI Scanner <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <a href="/link-scanner.html" className="df-route-feature-card">
                <span className="df-route-feature-icon is-blue"><Link2 className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">KIỂM TRA LIÊN KẾT</span>
                <strong>Kiểm tra liên kết</strong>
                <span>Phân tích cấu trúc URL, DNS và nguồn VirusTotal / Google Web Risk theo sự đồng ý và điều kiện cấu hình.</span>
                <em>Mở công cụ URL <ArrowRight className="h-3.5 w-3.5" /></em>
              </a>
              <button onClick={() => handleStartScan('evidence-lab')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon is-violet"><FileSearch className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">BẰNG CHỨNG</span>
                <strong>Evidence Lab</strong>
                <span>Đối chiếu nguồn độc lập, checklist xác minh và xem các bằng chứng được trả về trong báo cáo.</span>
                <em>Mở Evidence Lab <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
              <button onClick={() => handleStartScan('safebot')} className="df-route-feature-card text-left">
                <span className="df-route-feature-icon is-green"><MessageSquare className="h-5 w-5" /></span>
                <span className="df-route-feature-tag">TRỢ LÝ AN TOÀN</span>
                <strong>SafeBot</strong>
                <span>Trợ lý Claude hỗ trợ giải thích rủi ro, gợi ý bước xử lý và tham chiếu báo cáo khi bạn chủ động chọn.</span>
                <em>Trò chuyện với SafeBot <ArrowRight className="h-3.5 w-3.5" /></em>
              </button>
            </section>
            <p className="mt-6 text-xs leading-relaxed text-slate-500">Âm thanh được tích hợp trong cùng khu vực phân tích ảnh, video và âm thanh và sử dụng detector chuyên dụng; không phải trang/công cụ riêng.</p>
            <div className="mt-8"><TrustSecuritySection /></div>
          </>
        )}

        {isProcess && (
          <section className="grid gap-4 md:grid-cols-2" aria-label="Quy trình phân tích">
            {[
              ['01', 'Chọn nội dung & xác nhận', 'Chọn ảnh, video hoặc âm thanh trong khu vực đa phương tiện. Xem định dạng, giới hạn dung lượng và đồng ý trước khi gửi dữ liệu cần thiết đến máy chủ và nhà cung cấp dịch vụ phân tích.'],
              ['02', 'Chuẩn bị dữ liệu', 'Ảnh được kiểm tra định dạng và tối ưu phía trình duyệt; video được lấy khung hình kèm mốc thời gian theo giới hạn xử lý. Công cụ không tự mở URL hoặc tải nội dung trang đích.'],
              ['03', 'Phân tích qua từng hệ thống', 'Claude và Sightengine cung cấp các lớp phân tích ảnh/video khi được cấu hình; âm thanh dùng Resemble Detect. Trạng thái của từng dịch vụ được hiển thị riêng.'],
              ['04', 'Đối chiếu & đọc báo cáo', 'Evidence Lab tổng hợp tín hiệu, bằng chứng, giới hạn và hướng dẫn. “Không có dữ liệu phù hợp” hoặc dịch vụ gặp lỗi không được hiểu là nội dung an toàn.'],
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
              <div className="df-route-eyebrow">TÀI LIỆU HƯỚNG DẪN</div>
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

  const publicCopy = normalizePublicSiteCopy(siteConfig);

  return (
    <div className="df-home-page">
      {publicCopy.announcementEnabled && publicCopy.announcementText.trim() && (
        <div role="status" className="mx-auto max-w-[1320px] px-4 pt-4 sm:px-6">
          <p className="df-home-announcement">{publicCopy.announcementText}</p>
        </div>
      )}

      {publicCopy.showHero && (
        <section className="df-home-hero" aria-labelledby="hero-title">
          <div className="df-home-hero-inner">
            <div className="df-home-hero-copy">
              <p className="df-home-eyebrow"><Sparkles className="h-3.5 w-3.5" />{publicCopy.heroEyebrow}</p>
              <h1 id="hero-title" className="df-home-title">
                {publicCopy.heroTitle}
                <span>{publicCopy.heroAccentTitle}</span>
              </h1>
              <p className="df-home-description">{publicCopy.heroDescription}</p>
              <div className="df-home-actions">
                <button type="button" onClick={() => handleStartScan('scanner')} className="df-home-primary">
                  {currentUser ? 'Mở AI Scanner' : publicCopy.primaryCtaLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a href="/link-scanner.html" className="df-home-secondary">
                  {publicCopy.secondaryCtaLabel}
                  <Link2 className="h-4 w-4" />
                </a>
              </div>
              <div className="df-home-meta">
                <span className={'df-home-status ' + (aiConfigured === true ? 'is-ready' : aiConfigured === false ? 'is-warning' : 'is-checking')}>
                  <i />
                  {aiConfigured === true ? 'Dịch vụ AI đã được cấu hình' : aiConfigured === false ? 'Chưa xác nhận cấu hình AI' : 'Đang kiểm tra hệ thống'}
                </span>
                <span><CheckCircle2 className="h-3.5 w-3.5" /> Kết quả cần được kiểm chứng độc lập</span>
              </div>
            </div>

            <div className="df-home-visual" aria-hidden="true">
              <div className="df-home-visual-ring ring-one" />
              <div className="df-home-visual-ring ring-two" />
              <div className="df-home-visual-ring ring-three" />
              <div className="df-home-visual-core">
                <ShieldCheck className="h-12 w-12" />
                <span>KIỂM CHỨNG CÓ CĂN CỨ</span>
              </div>
              <div className="df-home-visual-label label-top"><Image className="h-4 w-4" /> ẢNH & VIDEO</div>
              <div className="df-home-visual-label label-side"><Link2 className="h-4 w-4" /> LIÊN KẾT</div>
              <div className="df-home-visual-label label-bottom"><MessageSquare className="h-4 w-4" /> HƯỚNG DẪN AN TOÀN</div>
            </div>
          </div>
        </section>
      )}

      {publicCopy.showAbout && (
        <section className="df-home-intro">
          <p className="df-home-section-kicker">{publicCopy.aboutEyebrow}</p>
          <h2>{publicCopy.aboutTitle}</h2>
          <p>{publicCopy.aboutDescription}</p>
        </section>
      )}

      {publicCopy.showFeatures && (
        <section id="features" className="df-home-tools" aria-labelledby="df-home-tools-title">
          <div className="df-home-section-heading">
            <div>
              <p className="df-home-section-kicker">{publicCopy.featuresEyebrow}</p>
              <h2 id="df-home-tools-title">{publicCopy.featuresTitle}</h2>
              <p>{publicCopy.featuresDescription}</p>
            </div>
          </div>
          <div className="df-home-tool-list">
            <button type="button" onClick={() => handleStartScan('scanner')} className="df-home-tool">
              <span className="df-home-tool-index">01</span>
              <span className="df-home-tool-copy">
                <strong>{publicCopy.feature1Title}</strong>
                <small>{publicCopy.feature1Description}</small>
              </span>
              <span className="df-home-tool-action">{publicCopy.feature1ActionLabel}<ArrowUpRight className="h-4 w-4" /></span>
            </button>
            <a href="/link-scanner.html" className="df-home-tool">
              <span className="df-home-tool-index">02</span>
              <span className="df-home-tool-copy">
                <strong>{publicCopy.feature2Title}</strong>
                <small>{publicCopy.feature2Description}</small>
              </span>
              <span className="df-home-tool-action">{publicCopy.feature2ActionLabel}<ArrowUpRight className="h-4 w-4" /></span>
            </a>
            <button type="button" onClick={() => handleStartScan('safebot')} className="df-home-tool">
              <span className="df-home-tool-index">03</span>
              <span className="df-home-tool-copy">
                <strong>{publicCopy.feature3Title}</strong>
                <small>{publicCopy.feature3Description}</small>
              </span>
              <span className="df-home-tool-action">{publicCopy.feature3ActionLabel}<ArrowUpRight className="h-4 w-4" /></span>
            </button>
            <button type="button" onClick={() => handleStartScan('history')} className="df-home-tool">
              <span className="df-home-tool-index">04</span>
              <span className="df-home-tool-copy">
                <strong>Lịch sử kiểm tra</strong>
                <small>Xem lại những lượt kiểm tra đã lưu trong tài khoản.</small>
              </span>
              <span className="df-home-tool-action">Mở lịch sử<ArrowUpRight className="h-4 w-4" /></span>
            </button>
          </div>
          <p className="df-home-tool-note">Âm thanh được hỗ trợ bên trong khu vực phân tích đa phương tiện, không phải một công cụ riêng.</p>
        </section>
      )}

      {publicCopy.showHowItWorks && (
        <section className="df-home-evidence" aria-labelledby="df-home-evidence-title">
          <div className="df-home-evidence-copy">
            <p className="df-home-section-kicker">BẰNG CHỨNG & KẾT QUẢ</p>
            <h2 id="df-home-evidence-title">Đọc kết luận. Kiểm tra bằng chứng. Tự quyết định.</h2>
            <p>
              Evidence Lab giúp bạn xem lại tín hiệu được ghi nhận, nguồn dữ liệu và giới hạn của từng lượt phân tích. Công cụ hỗ trợ kiểm chứng, không thay thế đánh giá độc lập.
            </p>
            <button type="button" onClick={() => handleStartScan('evidence-lab')} className="df-home-text-link">
              Khám phá Evidence Lab <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="df-home-evidence-steps">
            <div><span>01</span><p><strong>Tổng quan trước</strong><small>Đọc kết luận và mức độ rủi ro được trả về.</small></p></div>
            <div><span>02</span><p><strong>Mở bằng chứng</strong><small>Xem dấu hiệu, vị trí hoặc thời điểm liên quan khi có dữ liệu.</small></p></div>
            <div><span>03</span><p><strong>Đọc giới hạn</strong><small>Kiểm tra nguồn và điều hệ thống chưa thể xác minh.</small></p></div>
          </div>
        </section>
      )}

      {publicCopy.showPrivacy && (
        <section className="df-home-privacy" aria-labelledby="df-home-privacy-title">
          <div className="df-home-privacy-icon"><ShieldCheck className="h-5 w-5" /></div>
          <div className="df-home-privacy-copy">
            <p className="df-home-section-kicker">QUYỀN RIÊNG TƯ</p>
            <h2 id="df-home-privacy-title">Bạn chủ động kiểm soát dữ liệu được gửi đi.</h2>
            <p>
              Nội dung chỉ được gửi tới dịch vụ phân tích tương ứng khi bạn chủ động thực hiện thao tác. Lịch sử có thể lưu thông tin tài khoản, thông tin kỹ thuật và tóm tắt kết quả; tránh tải lên tệp hoặc đường dẫn chứa thông tin riêng tư mà bạn không có quyền chia sẻ.
            </p>
            {publicCopy.showAiLimitations && (
              <p className="df-home-privacy-note">Trạng thái “đã cấu hình” không bảo đảm mọi yêu cầu đều thành công. Kết quả không phát hiện tín hiệu cũng không chứng minh nội dung là thật.</p>
            )}
            <a href="/extension-privacy.html" className="df-home-text-link">
              Đọc chính sách quyền riêng tư <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
};
