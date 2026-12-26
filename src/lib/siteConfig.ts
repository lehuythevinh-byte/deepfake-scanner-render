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
  heroEyebrow: 'AI-ASSISTED DIGITAL SAFETY',
  heroTitle: 'Tin tưởng có cơ sở.',
  heroAccentTitle: 'An toàn trong thế giới số.',
  heroDescription: 'Phát hiện dấu hiệu đáng ngờ trong ảnh, video và âm thanh; kiểm tra liên kết, tin nhắn và học cách bảo vệ bản thân trước các chiêu trò lừa đảo trực tuyến.',
  primaryCtaLabel: 'Bắt đầu ngay',
  secondaryCtaLabel: 'Khám phá nền tảng',
  aboutEyebrow: 'MỤC TIÊU',
  aboutTitle: 'Giúp bạn dừng lại, kiểm tra và quyết định có cơ sở.',
  aboutDescription: 'DEEPFAKE SCANNER là trung tâm an toàn số hỗ trợ nhận diện tín hiệu đáng ngờ trong ảnh, video, tin nhắn và liên kết, đồng thời cung cấp kiến thức để người dùng tự bảo vệ mình.',
  introCard1Title: 'Phân tích nội dung số',
  introCard1Description: 'Tìm dấu hiệu bất thường trong ảnh và khung hình video.',
  introCard2Title: 'Kiểm tra liên kết',
  introCard2Description: 'Đánh giá cấu trúc đường dẫn và các mẫu lừa đảo thường gặp.',
  introCard3Title: 'Học an toàn số',
  introCard3Description: 'Hướng dẫn, tình huống mô phỏng và trợ lý SafeBot.',
  featuresEyebrow: 'Tính năng cốt lõi',
  featuresTitle: 'Bộ Công Cụ Phòng Vệ Toàn Diện Cho Học Đường',
  featuresDescription: 'Kết hợp phân tích của Claude (Anthropic) với tín hiệu nhận diện chuyên biệt từ Sightengine cho ảnh/video khi dịch vụ tương ứng sẵn sàng.',
  feature1Title: 'Phân tích đa phương tiện',
  feature1Description: 'Phân tích ảnh, khung hình video và âm thanh trong cùng một khu vực: nhận diện dấu hiệu AI tạo sinh, Face Swap, giả giọng và chi tiết cần xác minh.',
  feature1ActionLabel: 'Mở phân tích đa phương tiện →',
  feature2Title: 'Máy Quét Liên Kết & Lừa Đảo',
  feature2Description: 'Phát hiện liên kết giả mạo ngân hàng, mạng xã hội, tên miền đồng hình Punycode, link rút gọn giấu mặt và lộ mã OTP nguy hiểm.',
  feature2ActionLabel: 'Kiểm tra đường link →',
  feature3Title: 'SafeBot — Trợ lý an toàn số',
  feature3Description: 'Hỗ trợ phân tích tình huống an toàn số, đề xuất các bước xử lý và hướng dẫn tìm người đáng tin cậy. Không thay thế chuyên gia tâm lý hoặc dịch vụ khẩn cấp.',
  feature3ActionLabel: 'Trò chuyện cùng SafeBot →',
  faqTitle: 'Câu Hỏi Thường Gặp',
  faqDescription: 'Giải đáp các thắc mắc về bảo mật và cách vận hành',
  faqQ1: 'Khi quét, ảnh/video và kết quả được xử lý, lưu trữ như thế nào?',
  faqA1: 'Ảnh/video bạn chủ động gửi để quét được chuyển qua máy chủ đến các dịch vụ phân tích đã cấu hình (Claude/Anthropic và Sightengine). Mỗi nhà cung cấp có chính sách xử lý dữ liệu riêng. Ứng dụng có thể lưu thông tin tài khoản, metadata lượt quét và tóm tắt kết quả trong lịch sử/báo cáo; dữ liệu chia sẻ công khai là bản tóm tắt đã lọc. Không tải lên nội dung riêng tư, giấy tờ hoặc dữ liệu nhạy cảm nếu bạn không có quyền chia sẻ.',
  faqQ2: 'Khi kiểm tra đường link, dữ liệu nào được gửi tới nhà cung cấp bên ngoài?',
  faqA2: 'Máy quét không mở hoặc thu thập nội dung trang đích và không chạy JavaScript. Khi bạn dùng tính năng tra cứu danh tiếng URL, đường dẫn được gửi tới nhà cung cấp đang bật (VirusTotal và/hoặc Google Web Risk). Nếu bật Claude tổng hợp, chỉ ngữ cảnh đã giảm thiểu mới được gửi. Không quét link riêng tư, link đặt lại mật khẩu hoặc link chứa OTP, token hay dữ liệu cá nhân. Cookie đăng nhập của trình duyệt không được gửi tới các nhà cung cấp này.',
  faqQ3: 'Học sinh THCS và phụ huynh có phải trả phí để sử dụng không?',
  faqA3: 'Hiện tại nền tảng không thu phí truy cập và không hiển thị quảng cáo. Một số dịch vụ bên thứ ba có hạn mức hoặc điều kiện sử dụng riêng; tính năng có thể bị giới hạn khi hết quota hoặc khi dịch vụ gặp sự cố.',
  faqQ4: 'Nếu lỡ gửi tiền hoặc bị kẻ xấu tống tiền bằng ảnh ghép Deepfake thì phải làm gì?',
  faqA4: 'Hãy lập tức giữ bình tĩnh, chụp ảnh màn hình lưu bằng chứng, không làm theo lời đe dọa, chia sẻ ngay với cha mẹ/thầy cô và gọi đến Tổng đài Quốc gia Bảo vệ Trẻ em 111 hoặc đầu số 156/5656.',
  accentColor: '#55DDF2',
  backgroundColor: '#101C32',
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
