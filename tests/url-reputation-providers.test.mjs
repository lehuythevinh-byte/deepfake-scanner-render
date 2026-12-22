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

test('Google Safe Browsing calls Lookup API with explicit URL and recognized threat types', async () => {
  let call;
  const result = await lookupGoogleSafeBrowsingUrl('https://example.com/path', 'google-key', async (...args) => {
    call = args;
    return response(200, { matches: [{ threatType: 'SOCIAL_ENGINEERING' }] });
  });
  const endpoint = new URL(call[0]);
  const body = JSON.parse(call[1].body);
  assert.equal(endpoint.origin, 'https://safebrowsing.googleapis.com');
  assert.equal(endpoint.pathname, '/v4/threatMatches:find');
  assert.equal(endpoint.searchParams.get('key'), 'google-key');
  assert.equal(call[1].method, 'POST');
  assert.deepEqual(body.threatInfo.threatEntries, [{ url: 'https://example.com/path' }]);
  assert.ok(body.threatInfo.threatTypes.includes('SOCIAL_ENGINEERING'));
  assert.equal(result.verdict, 'malicious');
});

test('Google Safe Browsing empty matches are no-match, and errors are not clean', async () => {
  const clean = await lookupGoogleSafeBrowsingUrl('https://example.com', 'key', async () => response(200, {}));
  const unavailable = await lookupGoogleSafeBrowsingUrl('https://example.com', 'key', async () => response(503, {}));
  assert.equal(clean.verdict, 'no_match');
  assert.equal(unavailable.status, 'error');
});
