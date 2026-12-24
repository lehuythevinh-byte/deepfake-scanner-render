import test from 'node:test';
import assert from 'node:assert/strict';
import { buildThreatIntelSourceHealth, normalizeThreatIntelSourceHealth } from '../server/services/threatIntelSourceHealth.mjs';

test('distinguishes configured Claude without source metadata from web-grounded research', () => {
  const health = buildThreatIntelSourceHealth({
    aiConfigured: true, aiSucceeded: true, aiProvider: 'anthropic',
    aiModel: 'claude-sonnet', aiSourceCount: 0,
  });
  assert.equal(health.ai.status, 'ungrounded');
  assert.equal(health.ai.provider, 'anthropic');
  assert.equal(health.ai.sourceCount, 0);
});

test('reports official feeds independently when one is unavailable', () => {
  const health = buildThreatIntelSourceHealth({
    aiConfigured: false,
    bcaFeed: { status: 'ok', items: [{}, {}], fetchedAt: '2026-12-24T00:00:00Z' },
    cisaKevFeed: { status: 'unavailable', items: [], errorCode: 'SOURCE_TIMEOUT' },
  });
  assert.equal(health.ai.status, 'not_configured');
  assert.equal(health.bca.status, 'ok');
  assert.equal(health.bca.itemCount, 2);
  assert.equal(health.cisaKev.status, 'unavailable');
  assert.equal(health.cisaKev.errorCode, 'SOURCE_TIMEOUT');
});

test('normalizes invalid persisted source health safely', () => {
  const health = normalizeThreatIntelSourceHealth({
    ai: { status: 'invented', sourceCount: -3, provider: 'x'.repeat(200) },
    bca: { status: 'success', itemCount: 'bad', fetchedAt: 'not-a-date' },
  });
  assert.equal(health.ai.status, 'not_checked');
  assert.equal(health.ai.sourceCount, 0);
  assert.equal(health.ai.provider.length, 40);
  assert.equal(health.bca.status, 'not_checked');
  assert.equal(health.bca.itemCount, 0);
  assert.equal(health.bca.fetchedAt, null);
  assert.equal(health.cisaKev.status, 'not_checked');
});
