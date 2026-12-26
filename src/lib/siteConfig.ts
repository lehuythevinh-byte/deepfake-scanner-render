/**
 * Public, database-backed site customization settings.
 * These fields intentionally contain plain text only; never accept executable HTML.
 */
export interface SiteConfig {
  siteName: string;
  brandSubtitle: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroEyebrow: string;
  heroTitle: string;
  heroAccentTitle: string;
  heroDescription: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  aboutEyebrow: string;
  aboutTitle: string;
  aboutDescription: string;
  introCard1Title: string;
  introCard1Description: string;
  introCard2Title: string;
  introCard2Description: string;
  introCard3Title: string;
  introCard3Description: string;
  featuresEyebrow: string;
  featuresTitle: string;
  featuresDescription: string;
  feature1Title: string;
  feature1Description: string;
  feature1ActionLabel: string;
  feature2Title: string;
  feature2Description: string;
  feature2ActionLabel: string;
  feature3Title: string;
  feature3Description: string;
  feature3ActionLabel: string;
  faqTitle: string;
  faqDescription: string;
  faqQ1: string;
  faqA1: string;
  faqQ2: string;
  faqA2: string;
  faqQ3: string;
  faqA3: string;
  faqQ4: string;
  faqA4: string;
  accentColor: string;
  backgroundColor: string;
  showHero: boolean;
  showAbout: boolean;
  showFeatures: boolean;
  showAiLimitations: boolean;
  showHowItWorks: boolean;
  showSafetyGuide: boolean;
  showPrivacy: boolean;
  showFaq: boolean;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'DEEPFAKE SCANNER',
  brandSubtitle: 'DIGITAL SAFETY CENTER',
  announcementEnabled: false,
  announcementText: 'Chào mừng bạn đến với Trung tâm An toàn số.',
  heroEyebrow: 'PREMIUM AI SECURITY PLATFORM',
  heroTitle: 'Nhìn thấy dấu hiệu giả mạo.',
  heroAccentTitle: 'Hiểu rõ bằng chứng. Bảo vệ chính mình.',
  heroDescription: 'Nền tảng AI hỗ trợ phân tích ảnh, video và phát hiện dấu hiệu bất thường trong nội dung số. Kiểm chứng trước khi tin tưởng hoặc chia sẻ.',
  primaryCtaLabel: 'Bắt đầu ngay',
  secondaryCtaLabel: 'Kiểm tra liên kết',
  aboutEyebrow: 'MỤC TIÊU',
  aboutTitle: 'Phân tích có trách nhiệm. Bằng chứng rõ ràng. Quyết định có cơ sở.',
  aboutDescription: 'DEEPFAKE SCANNER kết hợp phân tích đa phương tiện, kiểm tra danh tiếng URL và hướng dẫn kiểm chứng độc lập. Mỗi kết quả được trình bày cùng nguồn dữ liệu, trạng thái engine và giới hạn cần lưu ý.',
  introCard1Title: 'Phân tích nội dung số',
  introCard1Description: 'Tìm dấu hiệu bất thường trong ảnh và khung hình video.',
  introCard2Title: 'Kiểm tra liên kết',
  introCard2Description: 'Đánh giá cấu trúc đường dẫn và các mẫu lừa đảo thường gặp.',
  introCard3Title: 'Kiến thức an toàn số',
  introCard3Description: 'Hướng dẫn, tình huống mô phỏng và trợ lý SafeBot.',
  featuresEyebrow: 'Tính năng cốt lõi',
  featuresTitle: 'Bộ công cụ AI Security & Digital Safety',
  featuresDescription: 'Phân tích ảnh và video, kiểm tra danh tiếng liên kết, đối chiếu bằng chứng và nhận hướng dẫn xử lý trong một nền tảng thống nhất.',
  feature1Title: 'AI Image Analysis',
  feature1Description: 'Phân tích ảnh PNG, JPEG và WEBP để tìm dấu hiệu AI tạo sinh, Face Swap, chỉnh sửa cục bộ và vùng cần xác minh.',
  feature1ActionLabel: 'Mở phân tích ảnh →',
  feature2Title: 'URL Reputation Scanner',
  feature2Description: 'Phân tích cấu trúc URL, DNS và các nguồn reputation VirusTotal / Google Web Risk theo sự đồng ý và cấu hình quyền sử dụng.',
  feature2ActionLabel: 'Kiểm tra URL →',
  feature3Title: 'SafeBot AI',
  feature3Description: 'Hỗ trợ phân tích tình huống an toàn số, đề xuất các bước xử lý và hướng dẫn tìm người đáng tin cậy. Không thay thế chuyên gia tâm lý hoặc dịch vụ khẩn cấp.',
  feature3ActionLabel: 'Trò chuyện cùng SafeBot →',
  faqTitle: 'Câu Hỏi Thường Gặp',
  faqDescription: 'Giải đáp các thắc mắc về bảo mật và cách vận hành',
  faqQ1: 'Khi quét, ảnh/video và kết quả được xử lý, lưu trữ như thế nào?',
  faqA1: 'Ảnh/video bạn chủ động gửi để quét được chuyển qua máy chủ đến các dịch vụ phân tích đã cấu hình (Claude/Anthropic và Sightengine). Mỗi nhà cung cấp có chính sách xử lý dữ liệu riêng. Ứng dụng có thể lưu thông tin tài khoản, metadata lượt quét và tóm tắt kết quả trong lịch sử/báo cáo; dữ liệu chia sẻ công khai là bản tóm tắt đã lọc. Không tải lên nội dung riêng tư, giấy tờ hoặc dữ liệu nhạy cảm nếu bạn không có quyền chia sẻ.',
  faqQ2: 'Khi kiểm tra đường link, dữ liệu nào được gửi tới nhà cung cấp bên ngoài?',
  faqA2: 'Máy quét không mở hoặc thu thập nội dung trang đích và không chạy JavaScript. Khi bạn dùng tính năng tra cứu danh tiếng URL, đường dẫn được gửi tới nhà cung cấp đang bật (VirusTotal và/hoặc Google Web Risk). Nếu bật Claude tổng hợp, chỉ ngữ cảnh đã giảm thiểu mới được gửi. Không quét link riêng tư, link đặt lại mật khẩu hoặc link chứa OTP, token hay dữ liệu cá nhân. Cookie đăng nhập của trình duyệt không được gửi tới các nhà cung cấp này.',
  faqQ3: 'Nền tảng có thu phí truy cập không?',
  faqA3: 'Hiện tại nền tảng không thu phí truy cập và không hiển thị quảng cáo. Một số dịch vụ bên thứ ba có hạn mức hoặc điều kiện sử dụng riêng; tính năng có thể bị giới hạn khi hết quota hoặc khi dịch vụ gặp sự cố.',
  faqQ4: 'Nếu lỡ gửi tiền hoặc bị kẻ xấu tống tiền bằng ảnh ghép Deepfake thì phải làm gì?',
  faqA4: 'Hãy giữ lại bằng chứng, không chuyển tiền hoặc cung cấp mã OTP, khóa tài khoản bị ảnh hưởng và liên hệ người thân đáng tin cậy hoặc cơ quan chức năng. Nếu trẻ em có nguy cơ bị xâm hại, hãy liên hệ Tổng đài Quốc gia Bảo vệ Trẻ em 111.',
  accentColor: '#22D3EE',
  backgroundColor: '#07111F',
  showHero: true,
  showAbout: true,
  showFeatures: true,
  showAiLimitations: true,
  showHowItWorks: true,
  showSafetyGuide: true,
  showPrivacy: true,
  showFaq: true,
};

export const SITE_CONFIG_TEXT_LIMITS: Partial<Record<keyof SiteConfig, number>> = {
  siteName: 60,
  brandSubtitle: 80,
  announcementText: 240,
  heroEyebrow: 80,
  heroTitle: 120,
  heroAccentTitle: 120,
  heroDescription: 600,
  primaryCtaLabel: 40,
  secondaryCtaLabel: 40,
  aboutEyebrow: 80,
  aboutTitle: 180,
  aboutDescription: 900,
  introCard1Title: 100,
  introCard1Description: 240,
  introCard2Title: 100,
  introCard2Description: 240,
  introCard3Title: 100,
  introCard3Description: 240,
  featuresEyebrow: 80,
  featuresTitle: 180,
  featuresDescription: 500,
  feature1Title: 120,
  feature1Description: 600,
  feature1ActionLabel: 50,
  feature2Title: 120,
  feature2Description: 600,
  feature2ActionLabel: 50,
  feature3Title: 120,
  feature3Description: 600,
  feature3ActionLabel: 50,
  faqTitle: 120,
  faqDescription: 300,
  faqQ1: 240,
  faqA1: 900,
  faqQ2: 240,
  faqA2: 900,
  faqQ3: 240,
  faqA3: 900,
  faqQ4: 240,
  faqA4: 900,
};

export const SITE_CONFIG_BOOLEAN_KEYS: (keyof SiteConfig)[] = [
  'announcementEnabled', 'showHero', 'showAbout', 'showFeatures', 'showAiLimitations',
  'showHowItWorks', 'showSafetyGuide', 'showPrivacy', 'showFaq',
];
