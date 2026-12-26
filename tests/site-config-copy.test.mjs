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
  assert.match(normalized.featuresDescription, /Claude \(Anthropic\)/);
  assert.match(normalized.featuresDescription, /Sightengine/);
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
