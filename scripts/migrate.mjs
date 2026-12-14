import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');

export function resolveMigrationDatabaseUrl(rawUrl) {
  let url = String(rawUrl || '').trim();
  if (!url) return '';
  const poolerMode = String(process.env.DATABASE_POOLER_MODE || 'session').trim().toLowerCase();
  if (poolerMode === 'transaction' && url.includes('.pooler.supabase.com:5432')) {
    url = url.replace('.pooler.supabase.com:5432', '.pooler.supabase.com:6543');
  }
  return url;
}

export function buildMigrationPoolConfig(connectionString) {
  const sslSetting = String(process.env.DATABASE_SSL || '').trim().toLowerCase();
  const isLocal = /localhost|127\.0\.0\.1/i.test(connectionString);
  const useSsl = sslSetting === 'require' || sslSetting === 'true'
    || (sslSetting !== 'false' && sslSetting !== 'disable' && !isLocal
      && /render\.com|supabase\.co|supabase\.com|sslmode=require/i.test(connectionString));
  return {
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: 3,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 30000,
  };
}

/**
 * Apply numbered SQL migrations in order. Each migration and its version record
 * are committed atomically. Existing rows are preserved; migration files must
 * remain additive and idempotent.
 */
export async function runMigrations(pool) {
  if (!pool) return { applied: [], skipped: [] };

  // A session-level advisory lock prevents two Render instances from running
  // the same DDL simultaneously during a rolling deploy or overlapping restart.
  const client = await pool.connect();
  const lockKey = '71240820261214';
  let lockAcquired = false;
  try {
    await client.query('SELECT pg_advisory_lock($1::bigint)', [lockKey]);
    lockAcquired = true;

    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (' +
      'id BIGSERIAL PRIMARY KEY, ' +
      'version VARCHAR(160) NOT NULL UNIQUE, ' +
      'name TEXT NOT NULL, ' +
      'duration_ms INTEGER NOT NULL DEFAULT 0, ' +
      'applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())'
    );

    const entries = await fs.readdir(MIGRATIONS_DIR);
    const sqlFiles = entries
      .filter((file) => /^\d+_.*\.sql$/i.test(file))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

    const appliedRows = await client.query('SELECT version FROM schema_migrations');
    const alreadyApplied = new Set(appliedRows.rows.map((row) => String(row.version)));
    const applied = [];
    const skipped = [];

    for (const fileName of sqlFiles) {
      const version = fileName.replace(/\.sql$/i, '');
      if (alreadyApplied.has(version)) {
        skipped.push(fileName);
        continue;
      }

      const sqlText = await fs.readFile(path.join(MIGRATIONS_DIR, fileName), 'utf8');
      const startedAt = performance.now();
      try {
        await client.query('BEGIN');
        await client.query(sqlText);
        const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
        await client.query(
          'INSERT INTO schema_migrations(version, name, duration_ms) ' +
          'VALUES($1, $2, $3) ON CONFLICT (version) DO NOTHING',
          [version, fileName, durationMs],
        );
        await client.query('COMMIT');
        applied.push({ fileName, version, durationMs });
        alreadyApplied.add(version);
        console.info('[Postgres] Applied migration ' + fileName + ' (' + durationMs + 'ms)');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        console.error('[Postgres] Migration ' + fileName + ' failed:', String(error?.message || error).slice(0, 240));
        throw error;
      }
    }

    return { applied, skipped };
  } finally {
    if (lockAcquired) {
      await client.query('SELECT pg_advisory_unlock($1::bigint)', [lockKey]).catch((error) => {
        console.error('[Postgres] Could not release migration advisory lock:', String(error?.message || error).slice(0, 160));
      });
    }
    client.release();
  }
}

const isDirectCli = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectCli) {
  const connectionString = resolveMigrationDatabaseUrl(process.env.DATABASE_URL);
  if (!connectionString) {
    console.error('[Migrate] DATABASE_URL is not set; no migration was run.');
    process.exit(1);
  }

  const pool = new pg.Pool(buildMigrationPoolConfig(connectionString));
  runMigrations(pool)
    .then(async (result) => {
      console.info(`[Migrate] Completed. Applied: ${result.applied.length}; skipped: ${result.skipped.length}.`);
      await pool.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('[Migrate] Failed:', String(error?.message || error).slice(0, 240));
      await pool.end().catch(() => undefined);
      process.exit(1);
    });
}
