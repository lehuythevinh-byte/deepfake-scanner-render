import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLegacySiteConfig } from '../server/services/siteConfigCopyCore.mjs';

test('known obsolete public copy is normalized to current providers and truthful disclosures', () => {
  const legacy = {
    featuresTitle: 'Bộ Công Cụ Phòng Vệ Toàn Diện Cho Học Đường',
    faqQ3: 'Học sinh THCS và phụ huynh có phải trả phí để sử dụng không?',
    faqA4: 'Hãy lập tức giữ bình tĩnh, chụp ảnh màn hình lưu bằng chứng, không làm theo lời đe dọa, chia sẻ ngay với cha mẹ/thầy cô và gọi đến Tổng đài Quốc gia Bảo vệ Trẻ em 111 hoặc đầu số 156/5656.',
    featuresDescription: 'Kết hợp trí tuệ nhân tạo Gemini đa phương thức và quy tắc an toàn thông tin chuyên sâu.',
    feature3Title: 'SafeBot — Trợ Lý An Toàn 24/7',
    faqA1: 'Tuyệt đối không. Hệ thống tuân thủ chính sách quyền riêng tư nghiêm ngặt: hình ảnh và khung hình video chỉ được nén tạm thời trên bộ nhớ đệm trình duyệt để đối chiếu và không bao giờ được lưu vĩnh viễn trong cơ sở dữ liệu.',
    faqA2: 'Không. Máy quét liên kết hoạt động theo nguyên tắc Zero-SSRF (Server-Side Request Forgery Safe): phân tích cú pháp tĩnh, cấu trúc tên miền, chứng chỉ và các mẫu tấn công đã biết mà không thực thi mã JavaScript độc hại hay gửi cookie người dùng ra ngoài.',
    faqA3: 'Không. Toàn bộ nền tảng được phát triển phục vụ đề tài nghiên cứu khoa học an toàn số học đường, hoàn toàn miễn phí, không thu phí và không có quảng cáo thương mại.',
  };
  const normalized = normalizeLegacySiteConfig(legacy);
  assert.equal(normalized.featuresDescription, "Phân tích ảnh và video, kiểm tra danh tiếng liên kết, đối chiếu bằng chứng và nhận hướng dẫn xử lý trong một nền tảng thống nhất.");
  assert.equal(normalized.featuresTitle, 'Bộ công cụ AI Security & Digital Safety');
  assert.equal(normalized.faqQ3, 'Nền tảng có thu phí truy cập không?');
  assert.doesNotMatch(normalized.feature3Title, /24\/7/);
  assert.match(normalized.faqA1, /nhà cung cấp có chính sách xử lý dữ liệu riêng/i);
  assert.match(normalized.faqA4, /Nếu trẻ em có nguy cơ bị xâm hại/);
  assert.match(normalized.faqA2, /VirusTotal/);
  assert.match(normalized.faqA2, /link riêng tư/);
  assert.match(normalized.faqA3, /hạn mức/i);
  assert.equal(normalized.faqA4, "Hãy giữ lại bằng chứng, không chuyển tiền hoặc cung cấp mã OTP, khóa tài khoản bị ảnh hưởng và liên hệ người thân đáng tin cậy hoặc cơ quan chức năng. Nếu trẻ em có nguy cơ bị xâm hại, hãy liên hệ Tổng đài Quốc gia Bảo vệ Trẻ em 111.");
});

test('administrator-authored content is preserved unless it exactly matches a known legacy string', () => {
  const custom = {
    featuresDescription: 'Phần giới thiệu do quản trị viên tự viết.',
    feature3Title: 'Trợ lý hỗ trợ theo lịch của nhà trường',
    faqA1: 'Nội dung quyền riêng tư đã được quản trị viên cập nhật.',
    customProperty: 'keep me',
  };
  const result = normalizeLegacySiteConfig(custom);
  assert.deepEqual(result, custom);
  assert.notEqual(result, custom);
});

test('normalizer safely handles invalid values without mutating the input', () => {
  assert.deepEqual(normalizeLegacySiteConfig(null), {});
  assert.deepEqual(normalizeLegacySiteConfig(['not', 'a', 'config']), {});
  const original = { feature3Title: 'SafeBot — Trợ Lý An Toàn 24/7' };
  normalizeLegacySiteConfig(original);
  assert.equal(original.feature3Title, 'SafeBot — Trợ Lý An Toàn 24/7');
});

test('legacy persisted school-oriented feature and pricing copy is replaced only on exact match', () => {
  const old = {
    featuresTitle: 'Bộ Công Cụ Phòng Vệ Toàn Diện Cho Học Đường',
    faqQ3: 'Học sinh THCS và phụ huynh có phải trả phí để sử dụng không?',
  };
  const result = normalizeLegacySiteConfig(old);
  assert.equal(result.featuresTitle, 'Bộ công cụ AI Security & Digital Safety');
  assert.equal(result.faqQ3, 'Nền tảng có thu phí truy cập không?');
  const custom = { featuresTitle: 'Học viện Cybersecurity doanh nghiệp' };
  assert.deepEqual(normalizeLegacySiteConfig(custom), custom);
});

test('persisted homepage defaults are updated by exact match while administrator copy is preserved', () => {
  const legacy = {
    heroEyebrow: 'AI-ASSISTED DIGITAL SAFETY',
    heroTitle: 'Tin tưởng có cơ sở.',
    heroAccentTitle: 'An toàn trong thế giới số.',
    heroDescription: 'Phát hiện dấu hiệu đáng ngờ trong nội dung số, kiểm tra liên kết và học cách bảo vệ bản thân trước các chiêu trò lừa đảo trực tuyến.',
    secondaryCtaLabel: 'Khám phá nền tảng',
    aboutTitle: 'Giúp bạn dừng lại, kiểm tra và quyết định có cơ sở.',
    aboutDescription: 'DEEPFAKE SCANNER là trung tâm an toàn số hỗ trợ nhận diện tín hiệu đáng ngờ trong ảnh, video, tin nhắn và liên kết, đồng thời cung cấp kiến thức để người dùng tự bảo vệ mình.',
    introCard3Title: 'Học an toàn số',
    feature1Title: 'Quét Ảnh & Khung Hình Video',
    feature1Description: 'Rà soát các bất thường thị giác: đồng tử không đều, biên mặt mờ nhòe, ánh sáng phi lý, văn bản cắt ghép và thủ đoạn mạo danh người thân.',
    feature1ActionLabel: 'Mở máy quét ảnh →',
    feature2Title: 'Máy Quét Liên Kết & Lừa Đảo',
    feature2Description: 'Phát hiện liên kết giả mạo ngân hàng, mạng xã hội, tên miền đồng hình Punycode, link rút gọn giấu mặt và lộ mã OTP nguy hiểm.',
    feature2ActionLabel: 'Kiểm tra đường link →',
    feature3Title: 'SafeBot — Trợ lý an toàn số',
    accentColor: '#55DDF2',
    backgroundColor: '#101C32',
  };
  const result = normalizeLegacySiteConfig(legacy);
  assert.equal(result.heroTitle, 'Nhìn thấy dấu hiệu giả mạo.');
  assert.equal(result.heroAccentTitle, 'Hiểu rõ bằng chứng. Bảo vệ chính mình.');
  assert.equal(result.secondaryCtaLabel, 'Kiểm tra liên kết');
  assert.equal(result.aboutTitle, 'Phân tích có trách nhiệm. Bằng chứng rõ ràng. Quyết định có cơ sở.');
  assert.equal(result.introCard3Title, 'Kiến thức an toàn số');
  assert.equal(result.feature1Title, 'AI Image Analysis');
  assert.equal(result.feature2Title, 'URL Reputation Scanner');
  assert.equal(result.feature3Title, 'SafeBot AI');
  assert.equal(result.accentColor, '#22D3EE');
  assert.equal(result.backgroundColor, '#07111F');

  const custom = { heroTitle: 'Cổng bảo vệ dữ liệu của doanh nghiệp' };
  assert.deepEqual(normalizeLegacySiteConfig(custom), custom);
});

test('persisted intermediate Claude/Sightengine overview copy is normalized to the current product scope', () => {
  const legacy = {
    featuresDescription: 'Kết hợp phân tích của Claude (Anthropic) với tín hiệu nhận diện chuyên biệt từ Sightengine cho ảnh/video khi dịch vụ tương ứng sẵn sàng.',
  };
  const result = normalizeLegacySiteConfig(legacy);
  assert.equal(result.featuresDescription, "Phân tích ảnh và video, kiểm tra danh tiếng liên kết, đối chiếu bằng chứng và nhận hướng dẫn xử lý trong một nền tảng thống nhất.");
  const custom = { featuresDescription: 'Mô tả do quản trị viên tự viết.' };
  assert.deepEqual(normalizeLegacySiteConfig(custom), custom);
});
