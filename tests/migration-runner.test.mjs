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
    this.locked = false;
  }

  async query(sql, params = []) {
    const query = String(sql);
    this.calls.push(query);
    if (this.pool.failOn && query.includes(this.pool.failOn)) throw new Error('synthetic migration failure');
    if (/BEGIN/i.test(query)) this.inTransaction = true;
    if (/pg_advisory_xact_lock/i.test(query)) {
      if (!this.inTransaction) throw new Error('transaction-scoped advisory lock used outside a transaction');
      this.locked = true;
      this.releaseLock = await this.pool.acquireTransactionLock();
    }
    if (/COMMIT|ROLLBACK/i.test(query)) {
      this.inTransaction = false;
      this.locked = false;
      this.releaseLock?.();
      this.releaseLock = null;
    }
    if (/SELECT version FROM schema_migrations WHERE version/i.test(query)) {
      const exists = this.pool.applied.has(String(params[0]));
      return { rows: exists ? [{ version: String(params[0]) }] : [], rowCount: exists ? 1 : 0 };
    }
    if (/INSERT INTO schema_migrations/i.test(query)) {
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
    this.lockTail = Promise.resolve();
  }

  async acquireTransactionLock() {
    const previous = this.lockTail;
    let release;
    this.lockTail = new Promise((resolve) => { release = resolve; });
    await previous;
    return release;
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
  assert.equal(pool.clients.length, 1);
  assert.ok(pool.clients.every((client) => client.released && !client.locked));
  assert.ok(pool.clients[0].calls.some((sql) => /pg_advisory_xact_lock/i.test(sql)));
  assert.equal(pool.clients[0].calls.filter((sql) => /pg_advisory_xact_lock/i.test(sql)).length, files.length + 1);
});

test('migration runner skips versions already recorded', async () => {
  const files = (await readdir(migrationDir))
    .filter((file) => /^\d+_.*\.sql$/i.test(file));
  const applied = files.map((file) => file.replace(/\.sql$/i, ''));
  const pool = new FakePool({ applied });

  const result = await runMigrations(pool);
  assert.equal(result.applied.length, 0);
  assert.equal(result.skipped.length, files.length);
  assert.equal(pool.clients.length, 1);
  assert.ok(pool.clients[0].released && !pool.clients[0].locked);
});

test('failed migration is rolled back and is not recorded as applied', async () => {
  const pool = new FakePool({ failOn: 'CREATE TABLE IF NOT EXISTS survey_feedback' });
  await assert.rejects(() => runMigrations(pool), /synthetic migration failure/);

  const failedClient = pool.clients.at(-1);
  assert.ok(failedClient);
  assert.ok(failedClient.calls.includes('ROLLBACK'));
  assert.ok(failedClient.calls.some((sql) => /pg_advisory_xact_lock/i.test(sql)));
  assert.ok(failedClient.released && !failedClient.locked && !failedClient.inTransaction);
  assert.equal(pool.applied.has('002_survey_feedback'), false);
});

test('concurrent application starts serialize migrations and do not apply a version twice', async () => {
  const pool = new FakePool();
  const [first, second] = await Promise.all([runMigrations(pool), runMigrations(pool)]);
  const files = (await readdir(migrationDir))
    .filter((file) => /^\d+_.*\.sql$/i.test(file));
  assert.equal(first.applied.length + second.applied.length, files.length);
  assert.equal(first.skipped.length + second.skipped.length, files.length);
  assert.equal(pool.applied.size, files.length);
  assert.ok(pool.clients.every((client) => client.released && !client.locked && !client.inTransaction));
});
