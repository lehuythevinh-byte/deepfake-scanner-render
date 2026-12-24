import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CISA_KEV_FEED_URL, CISA_KEV_CATALOG_URL, OFFICIAL_CISA_KEV_SOURCE_VERSION,
  parseCisaKevCatalog, fetchOfficialCisaKevFeed, hasOfficialCisaKevSource,
  hasCurrentOfficialCisaKevCache, isValidCisaAdvisoryUrl,
} from '../server/services/officialCisaKevFeed.mjs';

const now = Date.parse('2026-12-22T12:00:00.000Z');
const row = (overrides = {}) => ({
  cveID: 'CVE-2026-152070',
  vendorProject: 'Acronis',
  product: 'Acronis Backup',
  vulnerabilityName: 'Acronis Backup Improper Authorization Vulnerability',
  dateAdded: '2026-12-18',
  shortDescription: 'Acronis Backup plugin contains an improper authorization vulnerability.',
  requiredAction: 'Apply mitigations in accordance with vendor instructions.',
  dueDate: '2027-01-01',
  knownRansomwareCampaignUse: 'Unknown',
  forensicTriage: 'No',
  notes: 'https://security-advisory.example/advisory',
  cwes: ['CWE-863'],
  ...overrides,
});
const catalog = (vulnerabilities = [row()], overrides = {}) => ({
  title: 'CISA Catalog of Known Exploited Vulnerabilities',
  catalogVersion: '2026.12.18',
  dateReleased: '2026-12-18T19:46:51.5617Z',
  count: vulnerabilities.length,
  vulnerabilities,
  ...overrides,
});
const response = (status, url, body, contentType = 'application/json') => ({
  ok: status >= 200 && status < 300,
  status,
  url,
  headers: { get: (name) => name === 'content-type' ? contentType : name === 'content-length' ? String(body.length) : null },
  text: async () => body,
});

test('parses recent CISA KEV additions with the original source date and remediation guidance', () => {
  const items = parseCisaKevCatalog(catalog([
    row(),
    row({ cveID: 'CVE-2026-146888', vendorProject: 'Mitel', product: 'MiCollab', dateAdded: '2026-12-18', knownRansomwareCampaignUse: 'Known', forensicTriage: 'Yes', cwes: ['CWE-78','invalid'] }),
    row({ cveID: 'CVE-2026-100000', dateAdded: '2025-01-01' }),
    row({ cveID: 'CVE-2026-200000', dateAdded: '2026-12-23' }),
  ]), { now, maxAgeDays: 45 });
  assert.equal(items.length, 2);
  assert.equal(items[0].cveId, 'CVE-2026-146888');
  assert.equal(items[0].knownRansomwareCampaignUse, 'Known');
  assert.equal(items[0].forensicTriage, 'Yes');
  assert.deepEqual(items[0].cwes, ['CWE-78']);
  assert.equal(items[0].publishedAt, '2026-12-18T00:00:00.000Z');
  assert.equal(items[0].sourceName, 'CISA Known Exploited Vulnerabilities (KEV)');
  assert.equal(items[0].intelCategory, 'exploited_vulnerability');
  assert.equal(items[0].advisoryUrl, 'https://nvd.nist.gov/vuln/detail/CVE-2026-146888');
  assert.match(items[0].summary, /improper authorization/);
  assert.match(items[0].requiredAction, /Apply mitigations/);
});

test('rejects malformed catalog, mismatched count, duplicate and invalid CVE rows', () => {
  assert.deepEqual(parseCisaKevCatalog(catalog([row()], { title: 'Other JSON' }), { now }), []);
  assert.deepEqual(parseCisaKevCatalog(catalog([row()], { count: 99 }), { now }), []);
  assert.deepEqual(parseCisaKevCatalog(catalog([row()], { count: '1' }), { now }), []);
  assert.deepEqual(parseCisaKevCatalog(catalog([row()], { count: true }), { now }), []);
  const items = parseCisaKevCatalog(catalog([
    row({ cveID: 'not-a-cve' }),
    row({ cveID: 'CVE-2026-152070' }),
    row({ cveID: 'CVE-2026-152070' }),
  ]), { now });
  assert.equal(items.length, 1);
});

test('caps text, item count and excludes entries older than the freshness window', () => {
  const values = Array.from({ length: 12 }, (_, i) => row({
    cveID: 'CVE-2026-15' + String(2000 + i),
    dateAdded: '2026-12-18',
    shortDescription: '  ' + 'Observed vulnerability '.repeat(100) + '  ',
  }));
  const items = parseCisaKevCatalog(catalog(values), { now, maxItems: 5 });
  assert.equal(items.length, 5);
  assert.ok(items.every(item => item.summary.length <= 900));
});

test('fetch adapter checks official host, endpoint, JSON type and valid catalog structure', async () => {
  const payload = JSON.stringify(catalog([row()]));
  let requested;
  const good = await fetchOfficialCisaKevFeed({
    now,
    fetchImpl: async (url, init) => {
      requested = String(url);
      assert.equal(init.method, 'GET');
      assert.equal(init.redirect, 'follow');
      return response(200, CISA_KEV_FEED_URL, payload);
    },
  });
  assert.equal(requested, CISA_KEV_FEED_URL);
  assert.equal(good.status, 'ok');
  assert.equal(good.items.length, 1);
  assert.equal(good.catalogVersion, '2026.12.18');
  assert.equal(good.totalEntries, 1);

  const redirected = await fetchOfficialCisaKevFeed({
    now,
    fetchImpl: async () => response(200, 'https://evil.example/sites/default/files/feeds/known_exploited_vulnerabilities.json', payload),
  });
  assert.equal(redirected.status, 'unavailable');
  assert.equal(redirected.errorCode, 'SOURCE_UNAVAILABLE');

  const wrongType = await fetchOfficialCisaKevFeed({
    now,
    fetchImpl: async () => response(200, CISA_KEV_FEED_URL, payload, 'text/html'),
  });
  assert.equal(wrongType.errorCode, 'INVALID_CONTENT_TYPE');
});

test('official cache is versioned and NVD advisory links are derived only from a validated CVE', () => {
  assert.equal(OFFICIAL_CISA_KEV_SOURCE_VERSION, 1);
  const sources = [{ title: 'CISA catalog', url: CISA_KEV_CATALOG_URL }];
  assert.equal(hasOfficialCisaKevSource(sources), true);
  assert.equal(hasCurrentOfficialCisaKevCache(sources, 1), true);
  assert.equal(hasCurrentOfficialCisaKevCache(sources, 0), false);
  assert.equal(hasCurrentOfficialCisaKevCache([], 1), false);
  assert.equal(isValidCisaAdvisoryUrl('https://nvd.nist.gov/vuln/detail/CVE-2026-152070', 'CVE-2026-152070'), true);
  assert.equal(isValidCisaAdvisoryUrl('https://evil.example/CVE-2026-152070', 'CVE-2026-152070'), false);
  assert.equal(isValidCisaAdvisoryUrl('https://nvd.nist.gov/vuln/detail/CVE-2026-152070?redirect=x', 'CVE-2026-152070'), false);
});
