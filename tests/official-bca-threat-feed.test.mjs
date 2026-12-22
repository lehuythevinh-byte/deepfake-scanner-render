import test from 'node:test';
import assert from 'node:assert/strict';
import { BCA_THREAT_CATEGORY_URL, parseBcaThreatCategoryHtml, fetchOfficialBcaThreatFeed, hasOfficialBcaSource, hasCurrentOfficialBcaSourceCache, OFFICIAL_BCA_SOURCE_VERSION } from '../server/services/officialBcaThreatFeed.mjs';

const now = Date.parse('2026-12-22T12:00:00.000Z');
const card = (href, title, summary, date) => '<article><a href="' + href + '"><h2>' + title + '</h2></a><p>' + summary + '</p><span>' + date + '</span></article>';

test('parses only relevant, same-origin official article cards with publication dates', () => {
  const html = [
    card('/bai-viet/fake-service-1797843586', 'Cảnh giác với trang web giả mạo Cổng Dịch vụ công Quốc gia', 'Công an phát hiện nhiều trang web giả mạo nhằm lấy thông tin cá nhân.', '21/12/2026'),
    card('/bai-viet/old-scam-1780000000', 'Cảnh báo lừa đảo qua mạng xã hội', 'Người dân cần cảnh giác trước thủ đoạn lừa đảo trực tuyến.', '01/01/2025'),
    card('https://evil.example/bai-viet/lua-dao-123456', 'Cảnh báo lừa đảo trực tuyến', 'Không cung cấp thông tin cá nhân.', '20/12/2026'),
    card('/bai-viet/ordinary-news-1797843587', 'Hội nghị tổng kết công tác năm', 'Lễ tổng kết và trao bằng khen.', '21/12/2026'),
    card('/bai-viet/current-scam-1797843588', 'Công an cảnh báo lừa đảo livestream', 'Đối tượng giả mạo livestream thu mua hàng giá cao để chiếm đoạt tài sản.', '18/12/2026'),
  ].join('');
  const items = parseBcaThreatCategoryHtml(html, { now, maxAgeDays: 45 });
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Cảnh giác với trang web giả mạo Cổng Dịch vụ công Quốc gia');
  assert.equal(items[0].sourceUrl, 'https://bocongan.gov.vn/bai-viet/fake-service-1797843586');
  assert.equal(items[0].publishedAt, '2026-12-21T00:00:00.000Z');
  assert.equal(items[0].evidenceType, 'reported_pattern');
});

test('filters offline crimes while retaining phone and internet-based fraud warnings', () => {
  const html = [
    card('/bai-viet/offline-fraud-1797843590', 'Lừa đảo chiếm đoạt tài sản qua góp vốn đầu tư', 'Đối tượng huy động vốn mua bán nhà đất rồi chiếm đoạt tiền.', '21/12/2026'),
    card('/bai-viet/fake-car-keys-1797843591', 'Giả danh chủ xe lừa giao chìa khóa để chiếm đoạt ô tô', 'Đối tượng tiếp cận trực tiếp và lấy chìa khóa phương tiện.', '21/12/2026'),
    card('/bai-viet/otp-scam-1797843592', 'Cảnh báo cuộc gọi giả danh ngân hàng yêu cầu cung cấp OTP', 'Kẻ gian gọi điện và gửi tin nhắn giả mạo để lấy mã xác thực và chiếm đoạt tài khoản.', '21/12/2026'),
    card('/bai-viet/malware-1797843593', 'Cảnh báo phát tán mã độc qua ứng dụng giả mạo', 'Người dùng cần kiểm tra ứng dụng trước khi cài đặt.', '21/12/2026'),
  ].join('');
  const items = parseBcaThreatCategoryHtml(html, { now });
  assert.deepEqual(items.map((item) => item.id), ['1797843592', '1797843593']);
});
test('decodes HTML entities and rejects malformed calendar dates', () => {
  const html = [
    card('/bai-viet/scam-1797843586', 'Cảnh báo lừa đảo &amp; giả mạo', 'Phát hiện website giả mạo để chiếm đoạt thông tin.', '31/02/2026'),
    card('/bai-viet/scam-1797843587', 'Cảnh báo lừa đảo &amp; giả mạo', 'Phát hiện website giả mạo để chiếm đoạt thông tin.', '20/12/2026'),
  ].join('');
  const items = parseBcaThreatCategoryHtml(html, { now });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Cảnh báo lừa đảo & giả mạo');
});

test('caps input size and result count and deduplicates source URLs', () => {
  const same = card('/bai-viet/scam-1797843586', 'Cảnh báo lừa đảo trực tuyến', 'Công an cảnh báo lừa đảo qua đường link giả mạo.', '20/12/2026');
  assert.equal(parseBcaThreatCategoryHtml('x'.repeat(2_000_001), { now }).length, 0);
  assert.equal(parseBcaThreatCategoryHtml(same + same, { now, maxItems: 1 }).length, 1);
});

test('fetch adapter only follows back to the official BCA host and validates response type', async () => {
  let requestedUrl = '';
  const good = await fetchOfficialBcaThreatFeed({
    fetchImpl: async (url, init) => {
      requestedUrl = String(url);
      assert.equal(init.method, 'GET');
      assert.equal(init.redirect, 'follow');
      return {
        ok: true, status: 200, url: BCA_THREAT_CATEGORY_URL,
        headers: { get: (name) => name === 'content-type' ? 'text/html; charset=utf-8' : null },
        text: async () => card('/bai-viet/scam-1797843586', 'Cảnh báo lừa đảo trực tuyến', 'Phát hiện website giả mạo chiếm đoạt thông tin cá nhân.', '20/12/2026'),
      };
    },
    now,
  });
  assert.equal(requestedUrl, BCA_THREAT_CATEGORY_URL);
  assert.equal(good.status, 'ok');
  assert.equal(good.items.length, 1);

  const redirected = await fetchOfficialBcaThreatFeed({
    fetchImpl: async () => ({
      ok: true, status: 200, url: 'https://evil.example/chuyen-muc/canh-bao',
      headers: { get: () => 'text/html' }, text: async () => '<article></article>',
    }),
    now,
  });
  assert.equal(redirected.status, 'unavailable');
  assert.equal(redirected.items.length, 0);
});

test('requests a bootstrap refresh unless a persisted source is a BCA article URL', () => {
  assert.equal(hasOfficialBcaSource([{ title: 'Official', url: 'https://bocongan.gov.vn/bai-viet/alert-1797843586' }]), true);
  assert.equal(hasOfficialBcaSource([{ title: 'Spoofed', url: 'https://bocongan.gov.vn.evil.test/bai-viet/alert-1797843586' }]), false);
  assert.equal(hasOfficialBcaSource([{ title: 'Wrong path', url: 'https://bocongan.gov.vn/chuyen-muc/canh-bao-toi-pham' }]), false);
  assert.equal(hasOfficialBcaSource([{ title: 'Wrong scheme', url: 'http://bocongan.gov.vn/bai-viet/alert-1797843586' }]), false);
  assert.equal(hasOfficialBcaSource([]), false);
  assert.equal(hasOfficialBcaSource(null), false);
});

test('invalidates official threat cache when parser version changes', () => {
  const source = [{ title: 'Official', url: 'https://bocongan.gov.vn/bai-viet/alert-1797843586' }];
  assert.equal(OFFICIAL_BCA_SOURCE_VERSION, 2);
  assert.equal(hasCurrentOfficialBcaSourceCache(source, 2), true);
  assert.equal(hasCurrentOfficialBcaSourceCache(source, 1), false);
  assert.equal(hasCurrentOfficialBcaSourceCache(source, undefined), false);
  assert.equal(hasCurrentOfficialBcaSourceCache([], 2), false);
});
