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
