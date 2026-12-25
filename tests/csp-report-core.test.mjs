import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCspReport, normalizeCspReportBatch } from '../server/services/cspReportCore.mjs';

test('CSP legacy report keeps only directive and URL origins', () => {
  const report = normalizeCspReport({
    'csp-report': {
      'effective-directive': 'script-src-elem',
      'blocked-uri': 'https://cdn.example.test/path/library.js?token=do-not-log',
      'document-uri': 'https://app.example.test/private/report?id=123',
      'source-file': 'https://app.example.test/assets/main.js?v=1',
      'status-code': 200,
      'script-sample': 'private user content must not be logged',
    },
  });
  assert.deepEqual(report, {
    directive: 'script-src-elem',
    disposition: null,
    blockedSource: 'https://cdn.example.test',
    documentOrigin: 'https://app.example.test',
    sourceOrigin: 'https://app.example.test',
    statusCode: 200,
  });
  assert.equal(JSON.stringify(report).includes('do-not-log'), false);
  assert.equal(JSON.stringify(report).includes('private'), false);
});

test('Reporting API envelope accepts a batch and caps output to five items', () => {
  const normalized = normalizeCspReportBatch(Array.from({length: 8}, () => ({
    type: 'csp-violation',
    body: {
      effectiveDirective: 'connect-src',
      blockedURL: 'https://tracker.example.test/pixel?secret=abc',
      documentURL: 'https://app.example.test/home',
      disposition: 'report',
    },
  })));
  assert.equal(normalized.length, 5);
  assert.equal(normalized[0].blockedSource, 'https://tracker.example.test');
  assert.equal(normalized[0].disposition, 'report');
});

test('CSP report normalizer ignores malformed reports and does not retain raw source strings', () => {
  assert.deepEqual(normalizeCspReportBatch(null), []);
  assert.deepEqual(normalizeCspReportBatch('not a report'), []);
  const report = normalizeCspReport({ effectiveDirective: 'style-src', blockedURL: 'data:text/html,secret' });
  assert.equal(report.blockedSource, 'data:');
  assert.equal(JSON.stringify(report).includes('secret'), false);
});
