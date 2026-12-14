# Production Readiness Fixes — 14/12/2026

This change set addresses observed migration, Threat Intelligence, scanner feedback, and media-handling issues. It remains an open pull request and does not change the Render production branch.

## 1. Survey tables missing in PostgreSQL

### Confirmed cause in the repository
The production version of `scripts/migrate.mjs` only created `site_settings`; it did not enumerate or execute the numbered SQL files in `migrations/`. As a result, the presence of `002_survey_feedback.sql` in the repository did not mean that the survey tables had been created.

### Changes
- Replaced the placeholder script with an ordered migration runner.
- Each numbered migration runs inside its own transaction.
- A migration version is recorded only after its SQL succeeds.
- Existing versions are skipped.
- The server bootstraps `app_users` before running migrations, so later survey migrations can safely reference it.
- Added `005_repair_survey_schema.sql` as an additive repair for `survey_feedback`, `survey_invitation_state`, and `usage_events`.
- No existing feedback, user, scan, or usage rows are deleted.

### Operational verification still required
After this PR is merged and deployed, inspect the startup logs for `[Postgres] Applied migration` and verify the three survey relations in the configured PostgreSQL database. This PR has not run against the production database.

## 2. Threat Intelligence source provenance

### Confirmed issue
The previous normalizer could retain a seed scenario labelled `reported_pattern` even when the provider returned no grounded sources. It also treated a feed-level source list as sufficient provenance for all scenarios.

### Changes
- Each generated scenario must include exact source URLs.
- The server accepts only HTTPS URLs that exactly match provider-returned source metadata.
- `reported_pattern` and `emerging_pattern` labels require at least one matching source URL for that specific scenario.
- Scenarios without a matching source, including seed scenarios, are labelled `proactive_scenario`.
- The UI displays source links on the scenario they support and clarifies when the feed contains AI-generated prevention scenarios without independent verification.
- Logs now include source status and counts by evidence type.

A non-empty feed-level source list does not automatically verify every scenario.

## 3. AI response time and progress feedback

### Changes
- The scanner no longer increases a fabricated percentage while waiting for the model.
- During the AI request, the UI shows an indeterminate progress animation and elapsed time.
- The label clarifies that elapsed time is not a completion percentage.
- Reduced-motion preferences are respected.
- Provider timeouts return a distinct `504 AI_PROVIDER_TIMEOUT` response with an explanatory Vietnamese message.

This improves transparency and timeout handling. It does not guarantee a faster upstream model response; observed model latency depends on payload size, provider capacity, quota, and network conditions. Provider-side latency must be measured again after deployment.

## 4. Media validation and adaptive video sampling

### Image structure validation
- Added server-side structural checks for JPEG, PNG, and WebP instead of trusting the declared MIME type alone.
- PNG validation checks chunk bounds, IHDR dimensions, CRC values, IDAT, and IEND.
- JPEG validation checks SOI, segment lengths, a supported SOF frame, SOS, and EOI.
- WebP validation checks RIFF size, WEBP header, chunk bounds, actual VP8/VP8L image payload, and dimensions.
- Images are limited to 8,192 pixels on either axis and 40 million total pixels.
- Invalid, truncated, mismatched, or oversized media is rejected before sending it to an AI provider.

### Adaptive video sampling
- The browser examines up to 18 timestamps and computes a lightweight frame descriptor using a 16-bin luminance histogram, luminance deviation, and edge energy.
- A deterministic diversity selector chooses up to six non-duplicate frames.
- The selected frames are composed into one labelled contact sheet and sent through one AI request, rather than making a separate provider request for each frame.
- Metadata loading and seeking have 4.5-second limits; the extraction pass has a 30-second overall deadline and supports cancellation when the user changes the file.
- The server validates the sample timestamps and includes them in the analysis evidence and report.
- The report explicitly states that sampled frames do not represent full-video or audio analysis.

These media safeguards are an independent implementation based on the documented feature requirements. They are not represented as a byte-for-byte port of the separate V4 archive. No independent deepfake classifier or external accuracy benchmark was added, so no accuracy percentage is claimed.

## 5. Production status and remaining verification

- PR #15 is still open and not merged. Render production remains on `main`; this work is not live yet.
- The database migrations have not been executed against the production PostgreSQL instance. After merge/deploy, verify startup migration logs and the survey tables.
- Browser-level playback, real uploaded-media cases, and end-to-end interaction must be checked in the deployed environment.
- AI provider latency has not been reduced by these changes; only progress feedback and timeout handling were improved.
- Audio-only files are not part of the current Scanner upload workflow.

## Validation

- GitHub Actions run #43: all 22 Node tests passed.
- TypeScript check passed.
- Vite production build passed.
- CI verifies code and test fixtures; it does not prove production database migrations, provider availability, browser video decoding, or real-world deepfake classification accuracy.
