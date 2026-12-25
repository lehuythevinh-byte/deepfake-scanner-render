# CSP Report-Only rollout

## Current rollout
- The application emits `Content-Security-Policy-Report-Only`; it does not enforce or block.
- Initial policy preserves current inline React/JSON-LD behavior and Google Fonts, while reporting unexpected script, style, frame, worker and connection sources.
- `/api/csp-report` accepts legacy CSP reports and Reporting API report batches.
- Report ingestion caps payloads and report count, then logs only directive names, source/document origins, disposition and bounded status codes.
- Full paths, query strings, inline samples, page contents, cookies and user content are never persisted or logged.

## Review before enforcement
1. Collect a representative production period and inspect only sanitized report entries.
2. Classify each source as required, optional, or unexpected. Confirm business ownership for every remote origin.
3. Replace broad image/media/frame/connect allowances with explicit origins where possible.
4. Remove `unsafe-inline` using hashes/nonces for static scripts/styles as applicable; do not add `unsafe-eval` without a measured requirement.
5. Add a separate staging enforcement test and verify login, uploads, video playback, audio/PDF, scanner, QR/report share, PWA update and external provider workflows.
6. Enforce only after zero unexplained violations across the representative workflow set, with a rollback plan.

## Security boundaries
- Report-Only is telemetry, not a security barrier.
- The current X-Frame-Options and frame-ancestors are still enforced independently.
- Reports are untrusted input; only allowlisted, sanitized metadata is logged.
- No raw report body is stored in the database.
