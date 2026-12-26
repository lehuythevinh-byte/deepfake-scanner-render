import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = relative => readFile(path.join(ROOT, relative), 'utf8');

test('public navigation exposes the main product destinations and keeps school navigation hidden', async () => {
  const header = await readText('src/components/Header.tsx');
  assert.match(header, /Quét AI/);
  assert.match(header, /Báo cáo & lịch sử/);
  assert.match(header, /SafeBot/);
  assert.match(header, /Kiểm tra liên kết/);
  assert.match(header, /Hướng dẫn/);
  assert.doesNotMatch(header, /schools\.html|Trường học|Học viện|school/i);
});

test('features, how-it-works and safety-guide are distinct route experiences', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const app = await readText('src/App.tsx');
  assert.match(app, /<LandingPage\s+activeTab=\{activeTab\}/);
  assert.match(landing, /activeTab !== 'home' && activeTab !== 'landing'/);
  assert.match(landing, /Một nền tảng\. Năm lớp công cụ an toàn số/);
  assert.match(landing, /Từ dữ liệu đầu vào đến báo cáo có căn cứ/);
  assert.match(landing, /Dừng lại\. Kiểm chứng\. Bảo vệ\./);
  assert.match(landing, /window\.location\.origin \+ window\.location\.pathname/);
});

test('homepage feature cards connect to real product destinations and retain admin copy fields', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  assert.equal((landing.match(/df-feature-card df-feature-card-premium/g) || []).length, 5);
  assert.match(landing, /siteConfig\.feature1Title/);
  assert.match(landing, /siteConfig\.feature2Title/);
  assert.match(landing, /siteConfig\.feature3Title/);
  assert.match(landing, /href="\/link-scanner\.html"/);
  assert.match(landing, /handleStartScan\('evidence-lab'\)/);
  assert.match(landing, /handleStartScan\('safebot'\)/);
});

test('audio remains integrated under the media scanner and not marketed as a separate app', async () => {
  const landing = await readText('src/components/LandingPage.tsx');
  const scanner = await readText('src/components/ScannerModule.tsx');
  assert.match(landing, /Âm thanh được tích hợp trong cùng khu vực phân tích đa phương tiện/);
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
  assert.match(trust, /không chứng minh mọi yêu cầu tới provider đều thành công/);
  assert.doesNotMatch(trust, /Đang hoạt động 100%|100% online|live guaranteed/i);
});

test('legacy school and Academy surfaces are no longer rendered from the app router', async () => {
  const app = await readText('src/App.tsx');
  const routes = await readText('src/lib/routes.ts');
  const footer = await readText('src/components/Footer.tsx');
  const schools = await readText('public/schools.html');
  assert.doesNotMatch(app, /AcademyModule|activeTab === 'academy'/);
  assert.match(routes, /'\/academy': 'safety-guide'/);
  assert.doesNotMatch(footer, /học sinh THCS|học đường|nhà trường/i);
  assert.match(schools, /name="robots" content="noindex, nofollow"/);
});

test('SEO metadata and sitemap cover the public product pages without listing school or protected app routes', async () => {
  const index = await readText('index.html');
  const robots = await readText('public/robots.txt');
  const sitemap = await readText('public/sitemap.xml');
  assert.match(index, /Premium AI Security Platform/);
  assert.match(index, /og:description/);
  assert.match(robots, /Disallow: \/app/);
  assert.match(sitemap, /<loc>https:\/\/deepfake-scanner-safety-center\.onrender\.com\/features<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/deepfake-scanner-safety-center\.onrender\.com\/link-scanner\.html<\/loc>/);
  assert.doesNotMatch(sitemap, /schools\.html|\/academy/);
});

test('reduced motion preference is respected on new product surfaces', async () => {
  const css = await readText('src/index.css');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /df-route-feature-card:hover \{transform:none!important/);
});
