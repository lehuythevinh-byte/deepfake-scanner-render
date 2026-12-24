import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupVirusTotalUrl, lookupGoogleWebRiskUrl } from '../server/services/urlReputationProviders.mjs';

const licensedVirusTotal = (url, key, fetchImpl) => lookupVirusTotalUrl(url, key, fetchImpl, 'private');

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
  const result = await licensedVirusTotal('https://example.com/a?x=1', 'test-key', async (...args) => {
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
  assert.ok(Number.isFinite(Date.parse(result.queriedAt)));
});

test('VirusTotal preserves no-match as no-match, not verified safe', async () => {
  const result = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 10 } } },
  }));
  assert.equal(result.verdict, 'no_match');
});

test('VirusTotal 404 is not found and rate limit is explicit', async () => {
  assert.equal((await licensedVirusTotal('https://example.com', 'key', async () => response(404, {}))).status, 'not_found');
  assert.equal((await licensedVirusTotal('https://example.com', 'key', async () => response(429, {}))).message, 'RATE_LIMITED');
});

test('VirusTotal refuses a key unless its permitted API tier is explicitly declared', async () => {
  let called = false;
  const result = await lookupVirusTotalUrl('https://example.com', 'public-key', async () => {
    called = true;
    return response(200, {});
  });
  assert.equal(called, false);
  assert.equal(result.status, 'not_licensed');
  assert.equal(result.message, 'LICENSE_TIER_REQUIRED');
});

test('Google Web Risk Lookup API sends the URL and supported threat types', async () => {
  let call;
  const result = await lookupGoogleWebRiskUrl('https://example.com/path?q=1', 'google-key', async (...args) => {
    call = args;
    return response(200, { threat: { threatTypes: ['SOCIAL_ENGINEERING'], expireTime: '2026-12-22T13:00:00Z' } });
  });
  const endpoint = new URL(call[0]);
  assert.equal(endpoint.origin, 'https://webrisk.googleapis.com');
  assert.equal(endpoint.pathname, '/v1/uris:search');
  assert.equal(endpoint.searchParams.get('key'), 'google-key');
  assert.equal(endpoint.searchParams.get('uri'), 'https://example.com/path?q=1');
  assert.deepEqual(endpoint.searchParams.getAll('threatTypes'), ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE']);
  assert.equal(call[1].method, 'GET');
  assert.equal(call[1].headers['user-agent'], 'DeepfakeScanner/5.0.0');
  assert.equal(result.provider, 'google_web_risk');
  assert.equal(result.status, 'ok');
  assert.equal(result.verdict, 'malicious');
  assert.equal(result.expiresAt, '2026-12-22T13:00:00.000Z');
  assert.deepEqual(result.threatTypes, ['SOCIAL_ENGINEERING']);
  assert.ok(Number.isFinite(Date.parse(result.queriedAt)));
});

test('Google Web Risk empty threat is a no-match, never a safe verdict', async () => {
  const clean = await lookupGoogleWebRiskUrl('https://example.com', 'key', async () => response(200, {}));
  const unavailable = await lookupGoogleWebRiskUrl('https://example.com', 'key', async () => response(503, {}));
  const malformed = await lookupGoogleWebRiskUrl('https://example.com', 'key', async () => response(200, { threat: 'invalid' }));
  assert.equal(clean.verdict, 'no_match');
  assert.equal(unavailable.status, 'error');
  assert.equal(malformed.message, 'INVALID_PROVIDER_RESPONSE');
});


test('VirusTotal reports the provider analysis timestamp as freshness metadata', async () => {
  const result = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: {
      last_analysis_date: 1797937200,
      last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 4, undetected: 2 },
    } },
  }));
  assert.equal(result.status, 'ok');
  assert.equal(result.lastAnalysisAt, new Date(1797937200 * 1000).toISOString());
});

test('VirusTotal rejects malformed or negative provider statistics', async () => {
  const malformed = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: -1, suspicious: 0 } } },
  }));
  assert.equal(malformed.status, 'error');
  assert.equal(malformed.message, 'INVALID_PROVIDER_RESPONSE');
});


test('VirusTotal rejects string, boolean, missing and overflowing statistics instead of coercing them', async () => {
  const stringCount = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: '0', suspicious: 0, harmless: 5 } } },
  }));
  const booleanCount = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: false, suspicious: 0, harmless: 5 } } },
  }));
  const missingCoreCount = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { harmless: 5, undetected: 2 } } },
  }));
  const overflowingTotal = await licensedVirusTotal('https://example.com', 'key', async () => response(200, {
    data: { attributes: { last_analysis_stats: { malicious: Number.MAX_SAFE_INTEGER, suspicious: 0, harmless: 1 } } },
  }));
  assert.equal(stringCount.message, 'INVALID_PROVIDER_RESPONSE');
  assert.equal(booleanCount.message, 'INVALID_PROVIDER_RESPONSE');
  assert.equal(missingCoreCount.message, 'INVALID_PROVIDER_RESPONSE');
  assert.equal(overflowingTotal.message, 'INVALID_PROVIDER_RESPONSE');
});
