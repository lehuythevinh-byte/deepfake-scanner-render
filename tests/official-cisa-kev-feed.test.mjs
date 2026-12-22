import test from 'node:test';
import assert from 'node:assert/strict';
import { CISA_KEV_FEED_URL, CISA_KEV_CATALOG_URL, parseCisaKevCatalog, fetchCisaKevFeed } from '../server/services/officialCisaKevFeed.mjs';

const now = Date.parse('2026-12-22T12:00:00.000Z');
const entry = (overrides = {}) => ({
  cveID: 'CVE-2026-152070',
  vendorProject: 'Acronis',
  product: 'Acronis Backup',
  vulnerabilityName: 'Acronis Backup Improper Authorization Vulnerability',
  dateAdded: '2026-12-18',
  shortDescription: 'A plugin contains an improper authorization vulnerability.',
  requiredAction: 'Apply mitigations in accordance with vendor instructions.',
  dueDate: '2027-01-01',
  knownRansomwareCampaignUse: 'Unknown',
  ...overrides,
});

test('parses recent known-exploited CVEs and preserves remediation and provenance', () => {
  const payload = {
    catalogVersion: '2026.12.18',
    dateReleased: '2026-12-18T19:46:51.5617Z',
    count: 1861,
    vulnerabilities: [
      entry(),
      entry({ cveID: 'CVE-2026-146888', dateAdded: '2026-12-17', vendorProject: 'Mitel', product: 'MiCollab' }),
    ],
  };
  const items = parseCisaKevCatalog(payload, { now });
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'CVE-2026-152070');
  assert.equal(items[0].sourceName, 'CISA Known Exploited Vulnerabilities (KEV)');
  assert.equal(items[0].sourceUrl, CISA_KEV_CATALOG_URL);
  assert.equal(items[0].publishedAt, '2026-12-18T00:00:00.000Z');
  assert.ok(items[0].safetySteps[0].includes('vendor instructions'));
});

test('rejects invalid, old, future-dated and incomplete CVE entries', () => {
  const payload = { vulnerabilities: [
    entry({ cveID: 'NOT-A-CVE' }),
    entry({ cveID: 'CVE-2020-1234', dateAdded: '2020-01-01' }),
    entry({ cveID: 'CVE-2027-9999', dateAdded: '2027-01-01' }),
    entry({ cveID: 'CVE-2026-12345', shortDescription: '' }),
    entry({ cveID: 'CVE-2026-99991', dateAdded: '2026-02-31' }),
  ] };
  assert.deepEqual(parseCisaKevCatalog(payload, { now }), []);
});

test('deduplicates CVEs, sorts newest first and caps output', () => {
  const payload = { vulnerabilities: [
    entry({ cveID: 'CVE-2026-10001', dateAdded: '2026-12-12' }),
    entry({ cveID: 'CVE-2026-10002', dateAdded: '2026-12-20' }),
    entry({ cveID: 'CVE-2026-10003', dateAdded: '2026-12-19' }),
    entry({ cveID: 'CVE-2026-10004', dateAdded: '2026-12-18' }),
    entry({ cveID: 'CVE-2026-10005', dateAdded: '2026-12-17' }),
    entry({ cveID: 'CVE-2026-10006', dateAdded: '2026-12-16' }),
    entry({ cveID: 'CVE-2026-10006', dateAdded: '2026-12-16' }),
  ] };
  const items = parseCisaKevCatalog(payload, { now, maxItems: 5 });
  assert.equal(items.length, 5);
  assert.equal(items[0].id, 'CVE-2026-10002');
  assert.equal(items.filter((x) => x.id === 'CVE-2026-10006').length, 0);
});

test('fetches only the fixed official CISA JSON feed and validates host, content type and size', async () => {
  let requested;
  const payload = { catalogVersion: '2026.12.18', dateReleased: '2026-12-18T19:46:51Z', count: 1, vulnerabilities: [entry()] };
  const good = await fetchCisaKevFeed({
    now,
    fetchImpl: async (url, init) => {
      requested = String(url);
      assert.equal(init.method, 'GET');
      assert.equal(init.redirect, 'follow');
      return { ok: true, url: CISA_KEV_FEED_URL, headers: { get: (name) => name === 'content-type' ? 'application/json' : null }, text: async () => JSON.stringify(payload) };
    },
  });
  assert.equal(requested, CISA_KEV_FEED_URL);
  assert.equal(good.status, 'ok');
  assert.equal(good.items.length, 1);
  const redirected = await fetchCisaKevFeed({ fetchImpl: async () => ({
    ok: true, url: 'https://evil.example/sites/default/files/feeds/known_exploited_vulnerabilities.json',
    headers: { get: () => 'application/json' }, text: async () => JSON.stringify(payload),
  }) });
  assert.equal(redirected.status, 'unavailable');
  const badType = await fetchCisaKevFeed({ fetchImpl: async () => ({
    ok: true, url: CISA_KEV_FEED_URL, headers: { get: () => 'text/html' }, text: async () => '{}',
  }) });
  assert.equal(badType.errorCode, 'INVALID_CONTENT_TYPE');
  const tooLarge = await fetchCisaKevFeed({ fetchImpl: async () => ({
    ok: true, url: CISA_KEV_FEED_URL, headers: { get: (name) => name === 'content-length' ? '5000001' : 'application/json' }, text: async () => '{}',
  }) });
  assert.equal(tooLarge.errorCode, 'SOURCE_TOO_LARGE');
});
