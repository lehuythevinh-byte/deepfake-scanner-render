import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runMigrations } from '../scripts/migrate.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationDir = path.resolve(here, '..', 'migrations');

class FakeClient {
  constructor(pool) {
    this.pool = pool;
    this.calls = [];
    this.released = false;
  }

  async query(sql, params = []) {
    this.calls.push(String(sql));
    if (this.pool.failOn && String(sql).includes(this.pool.failOn)) {
      throw new Error('synthetic migration failure');
    }
    if (/INSERT INTO schema_migrations/i.test(String(sql))) {
      this.pool.applied.add(String(params[0]));
    }
    return { rows: [], rowCount: 0 };
  }

  release() {
    this.released = true;
    this.pool.clients.push(this);
  }
}

class FakePool {
  constructor(options = {}) {
    this.applied = new Set(options.applied || []);
    this.failOn = options.failOn || '';
    this.clients = [];
  }

  async query(sql) {
    if (/SELECT version FROM schema_migrations/i.test(String(sql))) {
      return { rows: [...this.applied].map((version) => ({ version })) };
    }
    return { rows: [], rowCount: 0 };
  }

  async connect() {
    return new FakeClient(this);
  }
}

test('migration runner applies numbered migrations in order', async () => {
  const pool = new FakePool();
  const result = await runMigrations(pool);
  const files = (await readdir(migrationDir))
    .filter((file) => /^\d+_.*\.sql$/i.test(file))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  assert.equal(result.applied.length, files.length);
  assert.equal(result.skipped.length, 0);
  assert.deepEqual(result.applied.map((item) => item.fileName), files);
  assert.equal(pool.applied.size, files.length);
  assert.ok(pool.clients.every((client) => client.released));
});

test('migration runner skips versions already recorded', async () => {
  const files = (await readdir(migrationDir))
    .filter((file) => /^\d+_.*\.sql$/i.test(file));
  const applied = files.map((file) => file.replace(/\.sql$/i, ''));
  const pool = new FakePool({ applied });

  const result = await runMigrations(pool);
  assert.equal(result.applied.length, 0);
  assert.equal(result.skipped.length, files.length);
  assert.equal(pool.clients.length, 0);
});

test('failed migration is rolled back and is not recorded as applied', async () => {
  const pool = new FakePool({ failOn: 'CREATE TABLE IF NOT EXISTS survey_feedback' });
  await assert.rejects(() => runMigrations(pool), /synthetic migration failure/);

  const failedClient = pool.clients.at(-1);
  assert.ok(failedClient);
  assert.ok(failedClient.calls.includes('ROLLBACK'));
  assert.equal(pool.applied.has('002_survey_feedback'), false);
});
