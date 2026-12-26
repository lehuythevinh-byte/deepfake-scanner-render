/**
 * Safely normalize only known, outdated default copy in persisted site settings.
 * Custom administrator text is deliberately preserved unless it exactly matches
 * one of the legacy strings listed below.
 */
const LEGACY_COPY_REPLACEMENTS = Object.freeze({
  featuresTitle: [
    'Bộ Công Cụ Phòng Vệ Toàn Diện Cho Học Đường',
    'Bộ công cụ AI Security & Digital Safety',
  ],
  featuresDescription: [
    'Kết hợp trí tuệ nhân tạo Gemini đa phương thức và quy tắc an toàn thông tin chuyên sâu.',
    'Kết hợp phân tích của Claude (Anthropic) với tín hiệu nhận diện chuyên biệt từ Sightengine cho ảnh/video khi dịch vụ tương ứng sẵn sàng.',
  ],
  feature3Title: ['SafeBot — Trợ Lý An Toàn 24/7', 'SafeBot — Trợ lý an toàn số'],
  feature3Description: [
    'Tư vấn tâm lý, hướng dẫn bình tĩnh khi gặp tin nhắn đe dọa, tống tiền bằng ảnh ghép và hướng dẫn liên hệ cha mẹ, thầy cô đúng cách.',
    'Hỗ trợ phân tích tình huống an toàn số, đề xuất các bước xử lý và hướng dẫn tìm người đáng tin cậy. Không thay thế chuyên gia tâm lý hoặc dịch vụ khẩn cấp.',
  ],
  faqQ1: ['Hệ thống có lưu trữ ảnh hoặc video tải lên của tôi không?', 'Khi quét, ảnh/video và kết quả được xử lý, lưu trữ như thế nào?'],
  faqQ3: ['Học sinh THCS và phụ huynh có phải trả phí để sử dụng không?', 'Nền tảng có thu phí truy cập không?'],
  faqA1: [
    'Tuyệt đối không. Hệ thống tuân thủ chính sách quyền riêng tư nghiêm ngặt: hình ảnh và khung hình video chỉ được nén tạm thời trên bộ nhớ đệm trình duyệt để đối chiếu và không bao giờ được lưu vĩnh viễn trong cơ sở dữ liệu.',
    'Ảnh/video bạn chủ động gửi để quét được chuyển qua máy chủ đến các dịch vụ phân tích đã cấu hình (Claude/Anthropic và Sightengine). Mỗi nhà cung cấp có chính sách xử lý dữ liệu riêng. Ứng dụng có thể lưu thông tin tài khoản, metadata lượt quét và tóm tắt kết quả trong lịch sử/báo cáo; dữ liệu chia sẻ công khai là bản tóm tắt đã lọc. Không tải lên nội dung riêng tư, giấy tờ hoặc dữ liệu nhạy cảm nếu bạn không có quyền chia sẻ.',
  ],
  faqQ2: ['Hệ thống kiểm tra liên kết (Link Scanner) có bị lộ thông tin khi bấm quét không?', 'Khi kiểm tra đường link, dữ liệu nào được gửi tới nhà cung cấp bên ngoài?'],
  faqA2: [
    'Không. Máy quét liên kết hoạt động theo nguyên tắc Zero-SSRF (Server-Side Request Forgery Safe): phân tích cú pháp tĩnh, cấu trúc tên miền, chứng chỉ và các mẫu tấn công đã biết mà không thực thi mã JavaScript độc hại hay gửi cookie người dùng ra ngoài.',
    'Máy quét không mở hoặc thu thập nội dung trang đích và không chạy JavaScript. Khi bạn dùng tính năng tra cứu danh tiếng URL, đường dẫn được gửi tới nhà cung cấp đang bật (VirusTotal và/hoặc Google Web Risk). Nếu bật Claude tổng hợp, chỉ ngữ cảnh đã giảm thiểu mới được gửi. Không quét link riêng tư, link đặt lại mật khẩu hoặc link chứa OTP, token hay dữ liệu cá nhân. Cookie đăng nhập của trình duyệt không được gửi tới các nhà cung cấp này.',
  ],
  faqA3: [
    'Không. Toàn bộ nền tảng được phát triển phục vụ đề tài nghiên cứu khoa học an toàn số học đường, hoàn toàn miễn phí, không thu phí và không có quảng cáo thương mại.',
    'Hiện tại nền tảng không thu phí truy cập và không hiển thị quảng cáo. Một số dịch vụ bên thứ ba có hạn mức hoặc điều kiện sử dụng riêng; tính năng có thể bị giới hạn khi hết quota hoặc khi dịch vụ gặp sự cố.',
  ],
  faqA4: [
    "Hãy lập tức giữ bình tĩnh, chụp ảnh màn hình lưu bằng chứng, không làm theo lời đe dọa, chia sẻ ngay với cha mẹ/thầy cô và gọi đến Tổng đài Quốc gia Bảo vệ Trẻ em 111 hoặc đầu số 156/5656.",
    "Hãy giữ lại bằng chứng, không chuyển tiền hoặc cung cấp mã OTP, khóa tài khoản bị ảnh hưởng và liên hệ người thân đáng tin cậy hoặc cơ quan chức năng. Nếu trẻ em có nguy cơ bị xâm hại, hãy liên hệ Tổng đài Quốc gia Bảo vệ Trẻ em 111.",
  ],
});

export function normalizeLegacySiteConfig(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const normalized = { ...value };
  for (const [key, [legacyText, currentText]] of Object.entries(LEGACY_COPY_REPLACEMENTS)) {
    if (normalized[key] === legacyText) normalized[key] = currentText;
  }
  return normalized;
}
