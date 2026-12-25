# Đợt 8 — Bảo mật, hiệu suất và kiểm thử tải

## Security baseline
- Disable Express X-Powered-By.
- Add nosniff, DENY framing, strict-origin-when-cross-origin referrer, limited camera/microphone/geolocation Permissions-Policy and DNS prefetch off.
- Send HSTS only on HTTPS/proxied HTTPS; six months, no includeSubDomains to avoid affecting unrelated domains.
- Do not force a CSP in this pass: the app uses inline scripts and externally hosted assets; a report-only CSP must be designed and observed separately before enforcement.
- Do not expose environment variable values through health or admin telemetry.

## Rate-limiter memory safety
- Replace unbounded per-IP Maps with a common fixed-window helper.
- Expired buckets are swept periodically; key capacity is capped at 20,000; oldest keys are evicted under pressure.
- Existing rates remain: scan 30/min, chat 60/min, analytics 180/min, learning record 90/min, URL reputation 12/15min, auth 12/15min per route.
- Store remains in-process, per instance. It resets on restart and does not coordinate across horizontally scaled instances; use Redis/shared store before scaling.

## Load test utility
- `npm run test:load` sends GET only to health and static public pages.
- Default 24 requests / concurrency 3 to localhost.
- Refuses external targets unless `--allow-external` is supplied; remote checks capped at 50 requests / concurrency 2.
- Reports p50/p95/max latency, status counts, throughput and response bytes.
- Never invokes AI, authenticated endpoints, uploads, media providers, or state-changing routes.

## Suggested runbook
1. Run `npm test`, `npm run lint`, `npm run build`.
2. Start the app locally and run `npm run test:load`.
3. For a production smoke check only after approval, use `npm run test:load -- --base-url https://deepfake-scanner-safety-center.onrender.com --allow-external --requests 20 --concurrency 2`.
4. Compare results with a baseline from the same region/time; do not compare one-off latencies as an accuracy or capacity guarantee.
5. Use a dedicated staging service for larger concurrency or sustained load. Do not run stress tests on the Render Free production instance.

## Current limitations
- No Redis/distributed rate limit store.
- No synthetic user load or concurrent AI provider calls.
- No stress/load test has been executed by this change; the script is a safe repeatable tool. A benchmark report must include date, region, requests, concurrency, response status and p95 latency.
