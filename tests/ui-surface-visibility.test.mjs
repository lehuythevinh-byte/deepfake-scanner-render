import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = relative => readFile(path.join(ROOT, relative), 'utf8');

test('school program is hidden from navigation and search indexing', async () => {
  const header = await readText('src/components/Header.tsx');
  const schools = await readText('public/schools.html');
  assert.doesNotMatch(header, /schools\.html|Trường học|Dành cho trường học|\bSchool\b/);
  assert.match(schools, /name="robots" content="noindex, nofollow"/);
});

test('link scanner is a first-level navigation link, not a broken app tab', async () => {
  const header = await readText('src/components/Header.tsx');
  assert.match(header, /href="\/link-scanner\.html"/);
  assert.doesNotMatch(header, /id: 'link-scanner' as ActiveTab/);
  const appNavStart = header.indexOf('aria-label="Điều hướng ứng dụng"');
  const appNav = header.slice(appNavStart, header.indexOf('</nav>', appNavStart));
  const scannerLinkIndex = appNav.indexOf('href="/link-scanner.html"');
  const moreMenuIndex = appNav.indexOf('ref={moreRef}');
  assert.ok(scannerLinkIndex >= 0 && moreMenuIndex > scannerLinkIndex, 'Link Scanner must appear before the More dropdown');
});

test('audio lives inside the image/video media workflow and hides legacy PDF UI', async () => {
  const scanner = await readText('src/components/ScannerModule.tsx');
  const media = await readText('src/components/SpecializedMediaPanel.tsx');
  assert.match(scanner, /Cùng một bộ phân tích đa phương tiện/);
  assert.match(scanner, /Ảnh & video/);
  assert.match(scanner, /Âm thanh/);
  assert.match(scanner, /<SpecializedMediaPanel showDocument=\{false\} \/>/);
  assert.match(scanner, /scanMode === 'audio' \? 'hidden' : ''/);
  assert.match(media, /showDocument \? 'Âm thanh & tài liệu' : 'Phân tích âm thanh'/);
  assert.match(media, /\{showDocument && <div className="grid grid-cols-2 gap-2">/);
  assert.match(media, /showDocument && kind === 'document' && documentEvidence/);
  assert.match(media, /savedJob && showDocument/);
});

test('old PDF history and report data remain available under a neutral display label', async () => {
  const history = await readText('src/components/HistoryModule.tsx');
  const report = await readText('src/components/ScanResultReport.tsx');
  assert.match(history, /case 'document':[\s\S]{0,50}return 'Tệp đã phân tích'/);
  assert.match(report, /document: 'Tệp đã phân tích'/);
});

test('new subtle media motion honors reduced-motion preference', async () => {
  const css = await readText('src/index.css');
  assert.match(css, /@keyframes df-media-enter/);
  assert.match(css, /df-media-subnav-button\.is-active/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)[\s\S]*df-media-audio-panel \{animation:none!important/);
});
