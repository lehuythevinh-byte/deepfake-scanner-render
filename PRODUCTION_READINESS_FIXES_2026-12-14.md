# Production Readiness Fixes — 14/12/2026

This change set addresses three observed production issues. It does not deploy the separate Core Algorithms V4 ZIP or change the Render production branch.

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

## 4. Core Algorithms V4 deployment status

The separate `Deepfake-Scanner-Core-Algorithms-V4.zip` is not included in this PR. This PR does not claim that those algorithm changes are on production. Keep the Render service on its existing `main` branch until the V4 source has been ported, built, tested, reviewed, and merged separately.

## Validation
- Node unit/regression tests cover migration order, skipping, rollback, and per-scenario source provenance.
- GitHub Actions additionally runs TypeScript check and Vite production build.
- Production PostgreSQL migration execution, live AI latency, and browser interaction can only be verified after deployment.
