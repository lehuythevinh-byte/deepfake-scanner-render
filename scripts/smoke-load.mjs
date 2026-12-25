#!/usr/bin/env node
import { performance } from 'node:perf_hooks';

function parseArgs(argv) {
  const options = { baseUrl: 'http://127.0.0.1:10000', requests: 24, concurrency: 3, allowExternal: false };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    if (value === '--allow-external') options.allowExternal = true;
    else if (value.startsWith('--base-url=')) options.baseUrl = value.slice(11);
    else if (value === '--base-url') options.baseUrl = argv[++i] || '';
    else if (value.startsWith('--requests=')) options.requests = Number(value.slice(11));
    else if (value === '--requests') options.requests = Number(argv[++i]);
    else if (value.startsWith('--concurrency=')) options.concurrency = Number(value.slice(14));
    else if (value === '--concurrency') options.concurrency = Number(argv[++i]);
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error(`Unknown argument: ${value}`);
  }
  return options;
}

const options = parseArgs(process.argv.slice(2));
if (options.help) {
  process.stdout.write('Usage: node scripts/smoke-load-test.mjs [--base-url URL] [--requests 24] [--concurrency 3] [--allow-external]\nOnly GET /api/health and public static pages are requested.\n');
  process.exit(0);
}
const base = new URL(options.baseUrl);
const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
if (!localHosts.has(base.hostname) && !options.allowExternal) {
  throw new Error('Refusing to load-test a remote host. Add --allow-external for an explicitly approved low-volume check.');
}
if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Only HTTP(S) base URLs are supported.');
if (!Number.isInteger(options.requests) || options.requests < 1 || options.requests > 500) throw new Error('--requests must be between 1 and 500.');
if (!Number.isInteger(options.concurrency) || options.concurrency < 1 || options.concurrency > 10) throw new Error('--concurrency must be between 1 and 10.');
if (!localHosts.has(base.hostname) && (options.requests > 50 || options.concurrency > 2)) {
  throw new Error('Remote smoke checks are capped at 50 GET requests and concurrency 2.');
}

const paths = ['/api/health', '/', '/link-scanner.html', '/schools.html', '/site.webmanifest'];
const samples = [];
let nextIndex = 0;
let failures = 0;
let totalBytes = 0;
const statusCounts = {};

async function worker() {
  while (true) {
    const index = nextIndex++;
    if (index >= options.requests) return;
    const pathname = paths[index % paths.length];
    const started = performance.now();
    try {
      const response = await fetch(new URL(pathname, base), {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'DeepfakeScanner-SmokeLoad/1.0' },
      });
      const body = await response.arrayBuffer();
      const durationMs = performance.now() - started;
      totalBytes += body.byteLength;
      statusCounts[response.status] = (statusCounts[response.status] || 0) + 1;
      samples.push({ path: pathname, status: response.status, durationMs: Math.round(durationMs * 100) / 100, bytes: body.byteLength });
      if (!response.ok) failures += 1;
    } catch (error) {
      failures += 1;
      samples.push({ path: pathname, error: String(error?.message || error), durationMs: Math.round((performance.now() - started) * 100) / 100 });
    }
  }
}
const started = performance.now();
await Promise.all(Array.from({ length: Math.min(options.concurrency, options.requests) }, () => worker()));
const totalMs = performance.now() - started;
const latencies = samples.map(x => x.durationMs).filter(Number.isFinite).sort((a,b)=>a-b);
const percentile = (p) => latencies.length ? latencies[Math.min(latencies.length - 1, Math.ceil(p * latencies.length) - 1)] : null;
const report = {
  baseUrl: base.origin,
  mode: 'read-only smoke load (health + static public pages)',
  requests: options.requests,
  concurrency: options.concurrency,
  completed: samples.length,
  failures,
  statusCounts,
  latencyMs: {
    min: latencies.length ? latencies[0] : null,
    mean: latencies.length ? Math.round(latencies.reduce((a,b)=>a+b,0)/latencies.length*100)/100 : null,
    p50: percentile(0.50),
    p95: percentile(0.95),
    max: latencies.length ? latencies[latencies.length-1] : null,
  },
  totalMs: Math.round(totalMs * 100) / 100,
  requestsPerSecond: Math.round(samples.length / (totalMs / 1000) * 100) / 100,
  responseBytes: totalBytes,
  samples,
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
if (failures > 0) process.exitCode = 1;
