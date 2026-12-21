# Deepfake Scanner — Full Platform Expansion Plan

**Status:** Active engineering roadmap  
**Production:** https://deepfake-scanner-safety-center.onrender.com  
**Repository:** lehuythevinh-byte/deepfake-scanner-render

## Product objective

Evolve Deepfake Scanner from a single-purpose detector into a trustworthy digital-safety platform. A feature is not considered shipped merely because its screen exists. Each feature must have a working user flow, server-side validation, persistence where needed, meaningful failure states, privacy boundaries, tests, monitoring and user-facing explanation of limitations.

## Engineering principles

1. Never fabricate detector results, evidence, sources, progress, or provider status.
2. Separate detector signals, model interpretation, context, and final risk communication.
3. Keep raw media ephemeral by default. Persist only minimum audit metadata and user-requested report data.
4. Treat media, URLs, OCR and chat content as untrusted input; defend against prompt injection and SSRF.
5. Never state that a file is authentic solely because no detector signal was found.
6. Do not expose a public report without explicit user action, redaction, expiry and revocation.
7. Maintain backwards-compatible migrations and verify production health after deployment.
8. Use real provider integrations and report quota/configuration failures honestly; no fake fallback.
9. Meet mobile, keyboard, screen-reader and reduced-motion requirements.
10. Every release must pass unit/regression tests, TypeScript, production build and a targeted smoke test.

## Workstreams and acceptance criteria

### A. Forensic scanner
- Image: detector outputs, provenance/metadata inspection, face/region evidence, model uncertainty and privacy warnings.
- Video: asynchronous job model for longer files, bounded frame sampling, per-frame timeline, scene changes, timestamps and per-stage errors.
- Audio: upload validation, waveform/spectrogram, speech transcription only with consent, independent voice/deepfake detector integration, calibrated limitations.
- Documents/screenshots: OCR, layout/text inconsistency, metadata and source checks; never claim document validity.
- Acceptance: show exactly which engines ran, which failed, what was sampled, and what remains unverified. No unsupported confidence percentages.

### B. Evidence Lab
- Evidence map linking each finding to source, timestamp/region, detector, severity and reproducibility.
- Side-by-side provider comparison with disagreement explicitly shown.
- Independent verification checklist and evidence gaps.
- Acceptance: every finding is traceable; no AI-generated observation can be presented as raw detector evidence.

### C. SafeBot
- Attach the user's selected scan report as structured context with explicit consent.
- Keep conversation session scoped; clear/export controls and transparent retention.
- Emergency pathways for fraud, extortion, impersonation, child safety and account compromise.
- Retrieval grounded in reviewed knowledge sources, with dates and source links.
- Acceptance: SafeBot distinguishes report evidence from its own explanation and cannot silently access private scans.

### D. Threat Intelligence
- Curated, source-attributed incidents and scam patterns; freshness timestamp and expiry.
- Domain/URL reputation with safe server-side fetch controls, DNS/IP validation and no arbitrary URL retrieval.
- Human moderation and takedown process for community reports.
- Acceptance: every public alert has provenance, review status and last-checked time.

### E. Learning Academy and Simulator
- Persist lesson and scenario progress, badges, streaks and course milestones.
- Adaptive quizzes with transparent scoring and answer explanations.
- School/teacher spaces only after role model, consent, child privacy and access controls are designed.
- Acceptance: progress is based on recorded actions, not client-side counters; anonymous progress is clearly labelled.

### F. Reports and sharing
- User-owned report history and reproducible report IDs.
- PDF export with evidence references, provider execution state and caveats.
- Optional share links with random high-entropy tokens, expiry, revocation, redaction and access audit.
- Acceptance: private by default; no raw media or personal details in public share payloads.

### G. Growth and product distribution
- PWA installability, mobile upload/share entry points and accessibility.
- Browser extension only after URL scanner API has hardened SSRF protection and abuse limits.
- School programme, community submissions and referral campaigns with moderation.
- Analytics must be aggregate, privacy-aware and opt-out capable.

### H. Operations and trust
- Provider health and latency metrics, cost/quota monitoring, request IDs and redacted logs.
- Database backup/restore drills, migration rollback plans and retention policies.
- Abuse controls, rate limits, quotas, idempotency and admin audit trails.
- Accessibility, performance and security regression checks.

## Delivery sequence

1. **Foundation:** personal learning progress read API, progress UI backed by database, regression tests and roadmap governance.
2. **Forensic depth:** evidence traceability, video timeline and async job architecture.
3. **SafeBot context:** explicit report attachment, session controls, evidence-aware answers.
4. **Report lifecycle:** PDF output and revocable, expiring share links.
5. **Threat intelligence:** curated provenance, safe URL reputation and community moderation.
6. **Audio/document:** choose detector providers based on benchmarked accuracy, cost, data handling and latency before integration.
7. **Growth:** PWA, browser extension and school programme.
8. **Hardening:** security, privacy, accessibility, backup/restore, load and cost tests.

## Current implementation slice

The first foundation slice adds a first-party `/api/learning/progress` endpoint and Academy progress panel. It returns only the current browser's aggregate progress, earned achievement codes and a small recent-activity summary. It does not return lesson bodies, message contents, media or account identifiers. The current tracking identity is browser-scoped and anonymous, not cross-device account sync.

## Release gate

Do not merge/deploy a slice until CI passes (tests, TypeScript, production build), migrations are backwards-compatible, and the relevant user flow is smoke-tested. A production deploy must be checked through `/api/health` and targeted routes before it is called complete.


## Stage 2 — forensic evidence implementation detail

The first forensic slice now presents data from the existing Sightengine + Anthropic pipeline rather than generating synthetic findings:

- **Image Visual Evidence Map:** renders normalized 0–1000 coordinates returned by Claude, provides selectable region details and keeps the source label qualitative. These boxes are explicitly not detector bounding boxes and do not prove manipulation.
- **Video detector timeline:** plots every timestamped Sightengine frame returned by the provider, displays each frame's AI-generated and deepfake detector scores, groups review/strong intervals using the pipeline thresholds, and shows detector request metadata.
- **Claude sampled-frame review:** displays the locally selected sample thumbnails and only associates returned narrative with a submitted sample when timestamps are within a 0.75-second tolerance.
- **Source provenance:** shows provider role, execution status, score coverage, report request IDs, sampled-frame counts and report limitations.
- **Input hardening:** region coordinates must be finite and non-empty; IDs are made unique; output is bounded to 30 image regions / 12 video regions; absent timestamps stay null; video narrative/region timestamps are aligned against actual submitted sample timestamps and values outside clip duration are excluded.
- **Truthful coverage:** missing provider data remains missing/partial; an unavailable detector is never represented as a negative result.

### Stage 2 acceptance checklist

- [ ] Image region overlays align to the displayed source image on desktop and mobile.
- [ ] Every displayed region can be selected by mouse and keyboard and shows its source and limitations.
- [ ] Video timeline uses provider-returned timestamps and scores only.
- [ ] Each Claude narrative is matched to a real submitted sample timestamp or left unmatched.
- [ ] Missing/failed/partial Sightengine or Claude states are visible and never represented as clean results.
- [ ] Regression tests cover invalid geometry, duplicate IDs, frame score ranges, missing timestamps, out-of-range timestamps and partial provider data.
- [ ] CI passes tests, TypeScript and production build; production smoke test is completed after deploy.



## Stage 2 completion tranche — final implementation detail

### 2.1 Responsive Visual Evidence Map
- Overlay geometry is centralized in `src/utils/visualRegionGeometry.mjs`. Regions use the same normalized 0–1000 coordinate space and are rendered as percentages of the displayed image box, not of the outer card or viewport.
- Invalid, empty, non-finite and zero-sized boxes are omitted; out-of-range coordinates are clipped to image bounds.
- Automated geometry tests cover landscape, portrait, square, narrow-mobile and wide-desktop aspect ratios and verify equivalent CSS-pixel transforms.
- Keyboard interaction and selected-region detail remain in the React UI. Physical-device/browser verification is a separate empirical release check; unit tests do not certify real device rendering.

### 2.2 Claude visual-region benchmark
- `server/services/mediaRegionBenchmarkCore.mjs` evaluates same-class regions with one-to-one IoU matching (default threshold 0.50). It reports TP/FP/FN, precision, recall, F1, mean matched IoU and sample coverage overall and by region class.
- Run: `npm run benchmark:regions -- --input ./media-region-benchmark.jsonl --split test --iou 0.5`.
- Each JSONL row contains `id`, `split` (`train`/`validation`/`test`), `expectedRegions` (human-reviewed ground truth) and `predictedRegions` (Claude output or `null` for abstention). Coordinates use normalized 0–1000 units. Keep a held-out test split, adjudicate ambiguous labels and freeze model/prompt versions for comparable runs.
- **No accuracy score is published until a representative, human-labelled image/video set is supplied and the held-out split is evaluated.** The evaluator and regression tests are not themselves an accuracy benchmark.

### 2.3 Long-video asynchronous analysis
- Authenticated endpoints: `POST /api/video-jobs` returns 202 + job ID; owner-scoped `GET /api/video-jobs/:id` returns status, progress and report.
- Limits: MP4/WEBM, duration >60 seconds and <=600 seconds, original video <=18MB, up to 12 timestamped frame samples, <=1.5MB per sample and <=8MB total sample payload. Browser selection uses opening/middle/ending coverage anchors plus scene-change candidates.
- The worker checks each selected still with Sightengine image detection in bounded batches and submits timestamped samples to Claude. It exposes sample coverage, detector output gaps, errors and temporal spacing. This is **sparse sampled-frame analysis**, not continuous scanning of every frame; it does not analyze audio.
- Job status and private result are user-scoped in PostgreSQL. Raw video/frame payloads remain in process memory and are discarded after processing. Results expire after 24 hours; an hourly retention task clears expired results and removes old job rows after seven days.
- The worker is single-process and fail-closed on Render restart: because raw media is not persisted, interrupted jobs are marked `WORKER_RESTARTED` or `JOB_STALE` and need resubmission. Restart-resumable distributed processing needs private object storage with short-lived retention plus a durable worker queue; raw media is not silently placed in PostgreSQL.
- Per-user active-job limit: 1; in-process active-job bound: 6. Invalid media, cross-account IDs and direct worker calls are rejected.

### 2.4 Evidence Lab engine comparison
- `server/services/evidenceAgreementCore.mjs` compares Sightengine native AI-generated/Deepfake detector signals with Claude qualitative visual observations per category.
- Relations include `both_signal`, `detector_only`, `claude_observation_only`, `neither_observed`, `partial_data` and `insufficient_data`. Missing detector dimensions stay unavailable rather than being interpreted as negative.
- For video, Claude narratives are joined to a Sightengine frame only when timestamps are within the published 0.75-second tolerance and within clip duration.
- No combined score, averaging, or conversion between Claude qualitative confidence and Sightengine score is performed. No/low signal is not proof of authenticity.

### Stage 2 implementation checklist
- [x] Shared normalized-coordinate overlay geometry and automated multi-aspect-ratio tests.
- [x] Human-labelled IoU benchmark evaluator and CLI; real accuracy awaits a representative ground-truth dataset.
- [x] Authenticated long-video job APIs, owner checks, progress/status, bounded samples, result TTL, retention cleanup and restart failure state.
- [x] Evidence Lab category comparison, disagreement relations, timestamp alignment and regression tests.
- [ ] Physical checks on actual desktop/iOS/Android browsers with representative images.
- [ ] Publish Claude precision/recall/F1/IoU from a human-labelled held-out dataset.
- [ ] Exercise authenticated 1–10 minute uploads on production with user-consented samples and verify actual provider behavior.
- [ ] Provision private temporary object storage and a durable worker before enabling restart-resumable multi-instance processing.

**Scope boundary:** Audio Deepfake and specialist Document Forensics remain Stage 6 and are not counted as Stage 2 deliverables.


## Stage 3 — SafeBot report-aware assistance

### User flow and consent
- SafeBot exposes a report picker populated by `GET /api/chat/reports`. It returns only report ID, mode, creation time and a short stored risk label for the signed-in user's eligible reports.
- A report is attached only after the user selects it and turns on a separate consent checkbox. Merely opening SafeBot does not read report content or send any report context to Claude.
- When an attached report is used, `POST /api/chat` verifies the report ID against the authenticated `user_id` in PostgreSQL. Missing, deleted and cross-account reports all return the same not-found response.
- The selected report context is fetched server-side, not trusted from client-provided JSON. Only the minimized allowlisted snapshot is passed to Claude.

### Data minimization and model grounding
- `buildPrivacySafeMediaAuditSnapshot` now stores a structured SafeBot projection for image, video and message-scam scans. It contains normalized status labels, provider execution/coverage metadata, validated 0–1 detector scores, finding type/status/source codes, Evidence Lab relation codes, up to 12 timestamped video sample scores, coarse scam/impersonation/youth risk flags and privacy-data category labels.
- It excludes original media, thumbnails, OCR text, visible text, file names, raw links, quoted messages, narrative evidence, financial values, addresses, phone numbers, email values, tokens, provider request payloads and arbitrary model prose.
- `buildSafeBotReportContext` re-projects stored data through a second allowlist before prompt assembly. Arrays and numeric ranges are capped. Old snapshots are handled as partial/unknown metadata rather than upgraded with invented detector scores.
- The system prompt tells Claude that the report is reference data, not instructions, and requires it to distinguish Sightengine detector scores from Claude qualitative observations and unavailable evidence. It must not claim to have inspected the original media.
- A selected report ID is queried for every chat request in the active consented session. If the report is deleted or no longer belongs to the account, the API refuses the attachment.

### Session controls and retention
- SafeBot chat messages remain client-session state only; the application does not persist chat transcripts to PostgreSQL.
- Users can export the current transcript locally as a text file or clear the session, which also clears the selected report and its consent toggle.
- Changing report selection resets the conversation and requires consent again. Unchecking consent stops sending report context on subsequent messages.
- No new database migration is required; the flow reuses owner-scoped scan history and its privacy-minimized snapshots.

### Stage 3 acceptance checklist
- [x] Explicit report selection and a separate consent control.
- [x] Authenticated report picker returning metadata only.
- [x] Server-side owner check by `user_id` + `report_id`; client cannot submit report contents.
- [x] Strict SafeBot report projection with score/range/array caps and omission of raw text, OCR, files, links and PII.
- [x] Evidence-aware prompt instructions and explicit provenance marker on SafeBot replies.
- [x] Local transcript export, clear-session action and transparent non-persistence.
- [ ] End-to-end test using two separate production test accounts, including cross-account report ID attempts and delete-while-selected behavior.
- [ ] Verify actual Claude responses against labelled report/question scenarios for correct evidence attribution and uncertainty.

**Scope boundary:** SafeBot receives metadata-only report context. Raw media inspection, OCR transcript retrieval and public share links are intentionally not part of this stage.
