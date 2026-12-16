# Production Readiness and Scanner Hardening — 14/12/2026

This work is in PR #15. It has not been merged or deployed; Render production remains on `main`.

## 1. PostgreSQL survey migrations

### Cause found
The old `scripts/migrate.mjs` only created `site_settings`; it did not execute the numbered SQL files in `migrations/`. Therefore, the existence of `002_survey_feedback.sql` in the repository did not prove that its relations existed in PostgreSQL.

### Changes
- Replaced the placeholder with an ordered migration runner.
- Each migration and its version ledger entry are committed atomically.
- Applied versions are skipped; failed versions are rolled back and not recorded.
- Added transaction-scoped PostgreSQL advisory locks so overlapping application starts do not run the same migration concurrently. Transaction-scoped locks also work with transaction-mode poolers.
- Bootstrap `app_users` before migrations.
- Added `005_repair_survey_schema.sql` as an additive repair for `survey_feedback`, `survey_invitation_state`, and `usage_events`.
- No survey, user, scan, or usage rows are deleted by this repair.

### Still needs production verification
The migration runner has not been executed against the production PostgreSQL database. After deployment, inspect startup logs and verify all three relations and their indexes.

## 2. Threat Intelligence provenance

- Every generated scenario must supply its own source URLs.
- Only HTTPS URLs that exactly match provider-returned source metadata can support a verified label.
- `reported_pattern` and `emerging_pattern` require a matching source on that specific scenario.
- Scenarios without a matching source, including seed scenarios, are downgraded to `proactive_scenario`.
- The UI links sources at scenario level and distinguishes sourced reports from AI-generated prevention scenarios.
- Logs include source status and counts by evidence type.

A feed-level source list alone does not verify every scenario.

## 3. AI response feedback and structured output

- Removed the fabricated percentage ticker while the model is still processing.
- The scanner uses indeterminate progress, elapsed time, and reduced-motion-aware animation.
- Provider timeouts return HTTP 504 / `AI_PROVIDER_TIMEOUT`.
- Added a response normalizer that validates the AI JSON structure, allowed enum values, required arrays/objects, scan mode, and video frame references before the result reaches React.
- Incomplete or malformed AI output is rejected with `AI_RESPONSE_INVALID`; the UI is not given a partial object that can crash report rendering.
- The model schema and system prompt now constrain status, risk, severity, and youth-risk labels to the values accepted by the application.

This does not make the upstream provider faster. Actual latency still depends on model/provider capacity, payload, quota, and network conditions.

## 4. Image structural preflight

The server now checks the actual file signature and basic container structure instead of trusting the declared MIME type alone.

- PNG: signature, chunk boundaries, IHDR dimensions, chunk CRCs, non-empty IDAT payload, and IEND.
- JPEG: SOI/EOI, bounded segment lengths, frame header, scan header, and non-empty scan data.
- WebP: RIFF length, WEBP signature, chunk boundaries, actual VP8/VP8L payload, and both payload/canvas dimensions.
- Dimensions are limited to 8,192 pixels per axis and 40 million pixels total.
- MIME mismatch, truncated structures, missing payloads, and unsafe dimensions are rejected before the image is sent to an AI provider.

**Scope:** this is a structural preflight, not a full JPEG/PNG/WebP decoder. It does not decompress image pixels or prove the file is decodable. Browser decoding and real-image testing remain necessary.

## 5. Adaptive video sampling

- The browser examines up to 18 evenly spaced candidate timestamps.
- A small frame descriptor uses a 16-bin luminance histogram, luminance deviation, and edge energy.
- A deterministic diversity selector keeps up to six visually distinct frames.
- Selected frames are placed in one labelled contact sheet and sent in one AI request, not six separate provider requests.
- Metadata loading and seeks have 4.5-second limits; the sampling pass has a 30-second overall deadline and can be cancelled when the user changes the file.
- The server validates frame timestamps and indexes, passes them into analysis evidence, and includes them in the report.
- The result UI shows the sampled times and maps any frame-specific observation back to its frame number.

The scanner analyzes the selected frames only. It does not analyze the entire video stream or the video's audio track.

## 6. Link Scanner false-positive and privacy fixes

- Brand keywords are matched at domain-label boundaries rather than by arbitrary substring, reducing accidental matches such as unrelated domains containing `fb`, `acb`, or `vcb`.
- Duplicate alerts for brand aliases are avoided.
- URL intent keywords are matched as tokens; ordinary `login`/`verify` paths are treated as contextual signals, while higher-risk lure phrases retain stronger warnings.
- Sensitive query detection uses decoded parameter names rather than scanning arbitrary query values.
- URLs containing embedded username/password fields are flagged.
- Returned/displayed URLs remove embedded credentials and redact sensitive query values.
- The UI and disclaimer now explain that Link Scanner performs static analysis without visiting the destination and cannot guarantee that a low-risk link is safe.

## 7. Exact Core Algorithms V4 archive status

The separate Core Algorithms V4 archive has not been ported byte-for-byte in this PR. The media-validation and adaptive-video pieces above are independent implementations based on the documented requirements; they are not presented as the original V4 source. No independent deepfake classifier or external accuracy benchmark has been added, so no accuracy percentage is claimed. Audio-only scanning remains unsupported in the current upload workflow.

## 8. Deployment and validation limits

- PR #15 remains open and unmerged. Render production still tracks `main`; none of these changes are live yet.
- Production PostgreSQL migrations and table presence are not verified.
- Browser video decoding, real user file uploads, and full end-to-end UI interaction are not covered by CI.
- Real provider latency and provider-side model behaviour are not verified.
- Structural media checks do not constitute an independent authenticity classifier or forensic conclusion.

## Validation

- GitHub Actions run #65: 37/37 Node tests passed.
- TypeScript check passed.
- Vite production build passed.
- Regression coverage includes ordered/skip/rollback/concurrent migrations, per-scenario threat provenance, image structure validation, adaptive video descriptor/selection/timestamps, AI result normalization, and URL false-positive/redaction helpers.
