import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupVirusTotalUrl, lookupGoogleSafeBrowsingUrl } from '../server/services/urlReputationProviders.mjs';

const response = (status, payload) => ({
  status, ok: status >= 200 && status < 300,
  json: async () => payload,
});

test('VirusTotal does not send an unauthenticated or unconfigured request', async () => {
  let called = false;
  const result = await lookupVirusTotalUrl('https://example.com', '', async () => { called = true; });
  assert.equal(called, false);
  assert.equal(result.status, 'not_configured');
});

test('VirusTotal uses GET URL report with unpadded base64url identifier', async () => {
  let call;
  const result = await lookupVirusTotalUrl('https://example.com/a?x=1', 'test-key', async (...args) => {
    call = args;
    return response(200, { data: { attributes: { last_analysis_stats: { malicious: 2, suspicious: 1, harmless: 40, undetected: 5 } } } });
  });
  assert.equal(call[1].method, 'GET');
  assert.match(String(call[0]), /^https:\/\/www\.virustotal\.com\/api\/v3\/urls\/[A-Za-z0-9_-]+$/);
  assert.equal(String(call[0]).includes('='), false);
  assert.equal(call[1].headers['x-apikey'], 'test-key');
  assert.equal(result.status, 'ok');
  assert.equal(result.verdict, 'malicious');
  assert.equal(result.malicious, 2);
  assert.equal(result.suspicious, 1);
  assert.equal(result.totalScans, 48);
});

test('VirusTotal preserves no-match as no-match, not verified safe', async () => {
  const result = await lookupVirusTotalUrl('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 10 } } },
  }));
  assert.equal(result.verdict, 'no_match');
});

test('VirusTotal 404 is not found and rate limit is explicit', async () => {
  assert.equal((await lookupVirusTotalUrl('https://example.com', 'key', async () => response(404, {}))).status, 'not_found');
  assert.equal((await lookupVirusTotalUrl('https://example.com', 'key', async () => response(429, {}))).message, 'RATE_LIMITED');
});

test('Google Safe Browsing v5 calls urls.search with GET and the exact URL query parameter', async () => {
  let call;
  const result = await lookupGoogleSafeBrowsingUrl('https://example.com/path?q=1', 'google-key', async (...args) => {
    call = args;
    return response(200, { threats: [{ url: 'https://example.com/path?q=1', threatTypes: ['SOCIAL_ENGINEERING'] }] });
  });
  const endpoint = new URL(call[0]);
  assert.equal(endpoint.origin, 'https://safebrowsing.googleapis.com');
  assert.equal(endpoint.pathname, '/v5/urls:search');
  assert.equal(endpoint.searchParams.get('key'), 'google-key');
  assert.deepEqual(endpoint.searchParams.getAll('urls'), ['https://example.com/path?q=1']);
  assert.equal(call[1].method, 'GET');
  assert.equal(call[1].headers['user-agent'], 'DeepfakeScanner/5.0.0');
  assert.equal(result.verdict, 'malicious');
  assert.equal(result.malicious, 1);
});
test('Google Safe Browsing v5 empty threats are no-match, and errors are not clean', async () => {
  const clean = await lookupGoogleSafeBrowsingUrl('https://example.com', 'key', async () => response(200, { threats: [] }));
  const unavailable = await lookupGoogleSafeBrowsingUrl('https://example.com', 'key', async () => response(503, {}));
  const malformed = await lookupGoogleSafeBrowsingUrl('https://example.com', 'key', async () => response(200, { threats: 'invalid' }));
  assert.equal(clean.verdict, 'no_match');
  assert.equal(unavailable.status, 'error');
  assert.equal(malformed.message, 'INVALID_PROVIDER_RESPONSE');
});
