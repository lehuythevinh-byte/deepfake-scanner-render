import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('retired scanner modules are no longer part of the application tree', () => {
  assert.equal(existsSync(new URL('../src/components/LinkScannerModule.tsx', import.meta.url)), false);
  assert.equal(existsSync(new URL('../server/services/urlAnalysisCore.mjs', import.meta.url)), false);
  assert.equal(existsSync(new URL('../server/services/urlAnalysisCore.d.ts', import.meta.url)), false);
});

test('legacy Link Scanner stays retired while the standalone URL reputation page is available', () => {
  const app = read('../src/App.tsx');
  const header = read('../src/components/Header.tsx');
  const routes = read('../src/lib/routes.ts');
  const server = read('../server.ts');

  assert.doesNotMatch(app, /LinkScannerModule|link-scanner/);
  assert.ok(header.includes('link-scanner.html'));
  const schools = read('../public/schools.html');
  assert.doesNotMatch(header, /schools\\.html|Trường học/);
  assert.match(schools, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(routes, /link-scanner|LinkScannerModule/);
  assert.doesNotMatch(server, /\/api\/link-scan|urlAnalysisCore\.mjs/);
});

test('Social Post Scanner mode and its input payload are no longer accepted', () => {
  const scanner = read('../src/components/ScannerModule.tsx');
  const server = read('../server.ts');
  const types = read('../src/types/index.ts');
  const report = read('../src/components/ScanResultReport.tsx');

  assert.doesNotMatch(scanner, /social_post|Social Post Scanner|postData|postCaption/);
  assert.doesNotMatch(server, /social_post|postData|socialPostAnalysis/);
  assert.doesNotMatch(types, /social_post|'link'|LinkScanResult|LinkFinding/);
  assert.doesNotMatch(report, /social_post|link: 'Liên kết'/);
});
