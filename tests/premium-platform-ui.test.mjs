import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = relative => readFile(path.join(ROOT, relative), 'utf8');

test('primary navigation is compact, consistent and keeps the existing destinations', async () => {
  const header = await readText('src/components/Header.tsx');
  assert.match(header, /Trang chủ/);
  assert.match(header, /Quét AI/);
  assert.match(header, /Kiểm tra liên kết/);
  assert.match(header, /Lịch sử/);
  assert.match(header, /SafeBot/);
  assert.match(header, /Hướng dẫn/);
  assert.match(header, /aria-current/);
  assert.match(header, /aria-expanded/);
  assert.doesNotMatch(header, /schools\.html|Trường học|Dành cho trường học|\bSchool\b/i);
});

test('features, how-it-works and safety-guide retain their distinct public routes', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const app = await readText('src/App.tsx');
  const routes = await readText('src/lib/routes.ts');
  assert.match(app, /<LandingPage\s+activeTab=\{activeTab\}/);
  assert.match(landing, /activeTab !== 'home' && activeTab !== 'landing'/);
  assert.match(landing, /Một nền tảng\. Năm lớp công cụ an toàn số/);
  assert.match(landing, /Từ dữ liệu đầu vào đến báo cáo có căn cứ/);
  assert.match(landing, /Dừng lại\. Kiểm chứng\. Bảo vệ\./);
  assert.match(routes, /features: '\/features'/);
  assert.match(routes, /'how-it-works': '\/how-it-works'/);
  assert.match(routes, /'safety-guide': '\/safety-guide'/);
});

test('homepage follows a short hierarchy and does not repeat the tool catalogue in cards', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const config = await readText('src/lib/siteConfig.ts');
  const header = await readText('src/components/Header.tsx');
  const footer = await readText('src/components/Footer.tsx');
  assert.match(landing, /df-home-title/);
  assert.ok(config.includes("heroTitle: 'Kiểm chứng nội dung số.'"));
  assert.ok(config.includes("heroAccentTitle: 'An tâm trong thế giới AI.'"));
  assert.match(landing, /df-home-tools/);
  assert.match(landing, /df-home-tool-list/);
  assert.match(landing, /df-home-evidence/);
  assert.match(landing, /Evidence Lab/);
  assert.match(landing, /df-home-privacy/);
  assert.match(landing, /extension-privacy\.html/);
  assert.doesNotMatch(landing, /df-feature-card df-feature-card-premium/);
  assert.doesNotMatch(landing, /Audio Scanner|Trường học|học đường/i);
  assert.match(header, /href="\/link-scanner\.html"/);
  assert.match(footer, /Chính sách quyền riêng tư/);
  assert.doesNotMatch(footer, /học sinh THCS|học đường|nhà trường/i);
});

test('legacy saved homepage defaults are normalized only for public display', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const config = await readText('src/lib/siteConfig.ts');
  assert.ok(landing.includes('normalizePublicSiteCopy(siteConfig)'));
  assert.ok(config.includes('Site Customizer values that differ from the previous defaults remain untouched.'));
  assert.ok(config.includes("previous: 'Nhìn thấy dấu hiệu giả mạo.'"));
  assert.ok(config.includes("current: 'Kiểm chứng nội dung số.'"));
  assert.ok(config.includes("previous: 'Hiểu rõ bằng chứng. Bảo vệ chính mình.'"));
  assert.ok(config.includes("current: 'An tâm trong thế giới AI.'"));
});
test('public process copy avoids unnecessary English technical terms', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  assert.ok(landing.includes('máy chủ và nhà cung cấp dịch vụ phân tích'));
  assert.ok(landing.includes('Phân tích qua từng hệ thống'));
  assert.ok(landing.includes('Trạng thái của từng dịch vụ được hiển thị riêng.'));
  assert.ok(landing.includes('thông tin kỹ thuật và tóm tắt kết quả'));
  assert.ok(!landing.includes('máy chủ/provider'));
  assert.ok(!landing.includes('Phân tích từng engine'));
  assert.ok(!landing.includes('metadata và tóm tắt kết quả'));
});

test('responsive navigation explicitly keeps desktop and mobile controls mutually exclusive', async () => {
  const header = await readText('src/components/Header.tsx');
  const css = await readText('src/index.css');
  assert.match(header, /df-primary-navigation/);
  assert.ok(css.includes('@media (min-width: 1280px)'));
  assert.ok(css.includes('@media (max-width: 1279.98px)'));
});

test('audio stays integrated within the media workflow and is not promoted as a standalone tool', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const scanner = await readText('src/components/ScannerModule.tsx');
  assert.match(landing, /Âm thanh được hỗ trợ bên trong khu vực phân tích đa phương tiện/);
  assert.match(scanner, /Âm thanh/);
  assert.match(scanner, /<SpecializedMediaPanel showDocument=\{false\} \/>/);
  assert.doesNotMatch(landing, /Audio Scanner/);
});

test('Trust & Security Center reads actual server configuration and avoids claiming live provider availability', async () => {
  const trust = await readText('src/components/TrustSecuritySection.tsx');
  assert.match(trust, /fetch\('\/api\/health'/);
  assert.match(trust, /aiConfigured/);
  assert.match(trust, /sightengineConfigured/);
  assert.match(trust, /resembleConfigured/);
  assert.match(trust, /Đã cấu hình/);
  assert.match(trust, /không chứng minh mọi yêu cầu tới nhà cung cấp đều thành công/);
  assert.ok(!trust.includes('Backend health: OK'));
  assert.ok(!trust.includes('Database configuration is present.'));
  assert.ok(!trust.includes('TRUST & SECURITY CENTER'));
  assert.ok(!trust.includes('URL reputation không tự mở website'));
  assert.ok(!trust.includes('Lịch sử có thể lưu metadata và tóm tắt'));
  assert.ok(!trust.includes('tới provider đều thành công'));
  assert.ok(!trust.includes('Lỗi, quota hoặc kết quả thiếu dữ liệu'));
  assert.doesNotMatch(trust, /Đang hoạt động 100%|100% online|live guaranteed/i);
});

test('legacy school surface stays hidden and URL aliases remain available', async () => {
  const app = await readText('src/App.tsx');
  const routes = await readText('src/lib/routes.ts');
  const schools = await readText('public/schools.html');
  assert.doesNotMatch(app, /AcademyModule|activeTab === 'academy'/);
  assert.match(routes, /'\/academy': 'safety-guide'/);
  assert.match(schools, /name="robots" content="noindex, nofollow"/);
});

test('SEO metadata and sitemap continue to cover the existing public pages', async () => {
  const index = await readText('index.html');
  const robots = await readText('public/robots.txt');
  const sitemap = await readText('public/sitemap.xml');
  assert.ok(index.includes('<title>Deepfake Scanner | Kiểm chứng nội dung số</title>'));
  assert.match(index, /og:description/);
  assert.match(robots, /Disallow: \/app/);
  assert.match(sitemap, /<loc>https:\/\/deepfake-scanner-safety-center\.onrender\.com\/features<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/deepfake-scanner-safety-center\.onrender\.com\/link-scanner\.html<\/loc>/);
  assert.doesNotMatch(sitemap, /schools\.html|\/academy/);
});

test('reduced motion preference is respected by the shared design system', async () => {
  const css = await readText('src/index.css');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /df-home-tool/);
  assert.match(css, /df-media-subnav-button\.is-active/);
});
