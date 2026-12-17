import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeScenarioProvenance } from '../server/services/threatEvidenceCore.mjs';

const trusted = [
  { title: 'Official advisory', url: 'https://example.gov.vn/advisory/123' },
];

test('without web sources, reported patterns are downgraded to proactive scenarios', () => {
  assert.deepEqual(
    normalizeScenarioProvenance('reported_pattern', [], []),
    { evidenceType: 'proactive_scenario', sourceUrls: [] },
  );
});

test('a reported pattern needs an exact source URL linked to that scenario', () => {
  assert.deepEqual(
    normalizeScenarioProvenance('reported_pattern', ['https://example.gov.vn/advisory/123'], trusted),
    { evidenceType: 'reported_pattern', sourceUrls: ['https://example.gov.vn/advisory/123'] },
  );
});

test('a feed-level source not cited by a scenario does not verify that scenario', () => {
  assert.deepEqual(
    normalizeScenarioProvenance('emerging_pattern', [], trusted),
    { evidenceType: 'proactive_scenario', sourceUrls: [] },
  );
});

test('similar but non-identical URLs are not accepted as citations', () => {
  assert.deepEqual(
    normalizeScenarioProvenance('reported_pattern', ['https://example.gov.vn/advisory/999'], trusted),
    { evidenceType: 'proactive_scenario', sourceUrls: [] },
  );
});

test('non-HTTPS links cannot establish a verified pattern', () => {
  assert.deepEqual(
    normalizeScenarioProvenance('reported_pattern', ['http://example.gov.vn/advisory/123'], trusted),
    { evidenceType: 'proactive_scenario', sourceUrls: [] },
  );
});
