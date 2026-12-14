import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAnalysisHostname,
  hostnameHasBrandToken,
  findUrlIntentKeywords,
  hasSensitiveQueryParameter,
  urlContainsCredentials,
  sanitizeUrlForDisplay,
  classifyUrlIntentKeywordRisk,
} from '../server/services/urlAnalysisCore.mjs';

test('hostname normalization removes case and a trailing root dot', () => {
  assert.equal(normalizeAnalysisHostname('WWW.Vietcombank.com.vn.'), 'www.vietcombank.com.vn');
});

test('brand token matching recognizes hyphen-delimited spoofing labels', () => {
  assert.equal(hostnameHasBrandToken('vcb-digibank-login.xyz', 'vcb'), true);
  assert.equal(hostnameHasBrandToken('secure-vietcombank-login.example', 'vietcombank'), true);
});

test('brand token matching avoids accidental substring matches', () => {
  assert.equal(hostnameHasBrandToken('acbsolutions.example', 'acb'), false);
  assert.equal(hostnameHasBrandToken('notfacebook.example', 'facebook'), false);
  assert.equal(hostnameHasBrandToken('safe-example.com', 'fb'), false);
});

test('intent keyword matching respects token boundaries across host, path and query', () => {
  const keys = ['login', 'pass', 'otp', 'free-gift'];
  assert.deepEqual(findUrlIntentKeywords('login.example', '/', '', keys), ['login']);
  assert.deepEqual(findUrlIntentKeywords('example.com', '/account/login.html', '', keys), ['login']);
  assert.deepEqual(findUrlIntentKeywords('example.com', '/compass-guide', '', keys), []);
  assert.deepEqual(findUrlIntentKeywords('example.com', '/', '?next=otp', keys), []);
  assert.deepEqual(findUrlIntentKeywords('example.com', '/', '?otp=123456', keys), ['otp']);
});

test('sensitive query detection decodes and compares parameter names, not parameter values', () => {
  const keys = ['password', 'token', 'otp', 'access_token'];
  assert.equal(hasSensitiveQueryParameter('?%4F%54%50=123456', keys), true);
  assert.equal(hasSensitiveQueryParameter('?message=your-otp-is-123456', keys), false);
  assert.equal(hasSensitiveQueryParameter('?page=1', keys), false);
});

test('credential-bearing URLs are detected for an explicit warning', () => {
  assert.equal(urlContainsCredentials(new URL('https://student:secret@example.com/login')), true);
  assert.equal(urlContainsCredentials(new URL('https://example.com/login')), false);
});

test('display URLs remove embedded credentials and redact sensitive query values', () => {
  const url = new URL('https://student:secret@example.com/login?otp=123456&page=2');
  const display = sanitizeUrlForDisplay(url, ['otp', 'token']);
  assert.equal(display.includes('student'), false);
  assert.equal(display.includes('secret'), false);
  assert.equal(display.includes('123456'), false);
  assert.ok(display.includes('page=2'));
});

test('URL intent distinguishes high-risk lures from ordinary login and verification paths', () => {
  assert.equal(classifyUrlIntentKeywordRisk(['login']), 'contextual');
  assert.equal(classifyUrlIntentKeywordRisk(['verify', 'security']), 'contextual');
  assert.equal(classifyUrlIntentKeywordRisk(['otp']), 'high');
  assert.equal(classifyUrlIntentKeywordRisk(['free-gift']), 'high');
  assert.equal(classifyUrlIntentKeywordRisk([]), 'none');
});
