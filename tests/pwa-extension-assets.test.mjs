import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = relative => readFile(path.join(ROOT, relative), 'utf8');

async function readPng(relative, expectedSize) {
  const buffer = await readFile(path.join(ROOT, relative));
  assert.deepEqual(
    [...buffer.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
    relative + ' must be a PNG file',
  );
  assert.equal(buffer.readUInt32BE(16), expectedSize, relative + ' width');
  assert.equal(buffer.readUInt32BE(20), expectedSize, relative + ' height');
  return buffer;
}

test('PWA manifest declares real 192px and 512px PNG icons', async () => {
  const manifest = JSON.parse(await readText('public/site.webmanifest'));
  assert.equal(manifest.name, 'Deepfake Scanner | Trung tâm An toàn số');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');

  const icon192 = manifest.icons.find(icon => icon.sizes === '192x192');
  const icon512 = manifest.icons.find(icon => icon.sizes === '512x512');
  assert.equal(icon192?.type, 'image/png');
  assert.equal(icon192?.purpose, 'any');
  assert.equal(icon512?.type, 'image/png');
  assert.match(icon512?.purpose || '', /maskable/);

  await readPng('public' + icon192.src, 192);
  await readPng('public' + icon512.src, 512);
});

test('HTML links the manifest and an iOS home-screen icon', async () => {
  const html = await readText('index.html');
  assert.match(html, /rel="manifest"\s+href="\/site\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon"\s+sizes="180x180"\s+href="\/icons\/apple-touch-icon\.png"/);
  await readPng('public/icons/apple-touch-icon.png', 180);
});

test('service worker caches only allowlisted static assets and keeps private APIs out', async () => {
  const sw = await readText('public/sw.js');
  assert.match(sw, /dfs-shell-v2/);
  assert.match(sw, /startsWith\('\/api\/'\)/);
  assert.match(sw, /req\.headers\.get\('authorization'\)/);
  assert.match(sw, /STATIC_PATHS\.has\(url\.pathname\)/);
  assert.match(sw, /'\/icons\/pwa-icon-192\.png'/);
  assert.match(sw, /'\/icons\/pwa-icon-512\.png'/);
  assert.match(sw, /caches\.match\('\/offline\.html'\)/);
  assert.doesNotMatch(sw, /cache\.add\('\/'\)/);
});

test('browser extension requests only the minimum user-gesture permissions', async () => {
  const manifest = JSON.parse(await readText('browser-extension/manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual([...manifest.permissions].sort(), ['activeTab', 'contextMenus'].sort());
  assert.equal(Object.hasOwn(manifest, 'host_permissions'), false);
  assert.equal(Object.hasOwn(manifest, 'content_scripts'), false);
  assert.ok(manifest.background?.service_worker);
});

test('browser extension validates URLs and opens the scanner using a fragment', async () => {
  const background = await readText('browser-extension/background.js');
  assert.match(background, /\['http:',\s*'https:'\]/);
  assert.match(background, /url\.username\s*\|\|\s*url\.password/);
  assert.match(background, /link-scanner\.html#url=/);
  assert.doesNotMatch(background, /<all_urls>|cookies|history/);
});

test('extension privacy policy discloses URL handoff and optional data recipients', async () => {
  const policy = await readText('public/extension-privacy.html');
  assert.match(policy, /fragment/);
  assert.match(policy, /không được gửi trong yêu cầu HTTP ban đầu/);
  assert.match(policy, /VirusTotal/);
  assert.match(policy, /Google Web Risk/);
  assert.match(policy, /Claude/);
  assert.match(policy, /không tự chạy kiểm tra/);
  assert.match(policy, /không đọc nội dung trang.*DOM.*cookie.*lịch sử duyệt web/i);
});

test('extension popup and URL scanner surface the privacy policy before scanning', async () => {
  const popup = await readText('browser-extension/popup.html');
  const scanner = await readText('public/link-scanner.html');
  const manifest = JSON.parse(await readText('browser-extension/manifest.json'));
  assert.match(popup, /\/extension-privacy\.html/);
  assert.match(scanner, /href="\/extension-privacy\.html"/);
  assert.equal(manifest.version, '1.0.1');
  assert.equal(manifest.homepage_url, 'https://deepfake-scanner-safety-center.onrender.com/');
});
