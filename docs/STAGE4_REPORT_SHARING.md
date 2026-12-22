# Stage 4 — PDF, QR, verification and controlled sharing

## Product behavior

- A report can be opened as a private, owner-only A4 print view from Scan History. The page is designed for the browser's **Print → Save as PDF** workflow. No third-party PDF conversion service, Chromium binary or external font/QR CDN is used.
- A public QR is generated only when the owner creates a share link. The QR encodes the random public URL, not the report ID or private report data.
- The public page is a frozen, versioned allowlisted snapshot. It does not query the owner's live history when a visitor opens it.
- Public report views are read-only. There are no public download APIs for the original media, raw OCR, filenames, messages, URLs, account details or private SafeBot conversations.

## Data and privacy boundary

The public schema is deepfake-scanner.public-report.v1. It allows only:
- report ID, issue time, scan mode, normalized risk/coverage states;
- provider execution state and score coverage;
- Sightengine detector scores only when finite and in the 0–1 range;
- finding type/status/source codes, not narrative evidence;
- Evidence Lab agreement/disagreement categories;
- at most 12 sampled video timestamps and detector scores;
- explicit limitations and an integrity-boundary statement.

The projection excludes original media/audio/document bytes, thumbnails, OCR text, extracted message or link values, filenames, email/phone/address values, raw model prose, private observations and user identity fields. The public projection is generated from the server-side stored report; client JSON is never accepted as the report source.

## Token and access lifecycle

- Each link uses 32 random bytes (256-bit entropy) encoded as 43 base64url characters.
- Only SHA-256(token) is stored in PostgreSQL. The raw bearer URL is returned once at creation and kept in the owner's current browser UI state.
- Supported expiries: 1, 7 or 30 days; maximum five active links per report.
- Owner-only API routes list link metadata and revoke a link. Revoke is idempotent and takes effect on the next public request.
- Report deletion cascades to shares and access rows.
- Public view/verify routes are rate-limited and return no-store/noindex/no-referrer/nosniff headers plus a restrictive CSP.
- Audit rows record only action and timestamp (created, view, verify, revoked); they do not record IP, full user agent or referrer URL.
- If the raw URL is lost, it cannot be recovered from the database. Revoke and issue a new link.

## Integrity model

A canonical JSON serialization is hashed with SHA-256 when the share is created. The digest is re-calculated before verification and before rendering the public page. A mismatch hides the report and fails closed.

The digest verifies that the public snapshot currently matches the digest stored at issuance. It is not a digital signature, a certificate, proof of who created the original media, proof of authorship, or a conclusion that the original image/video/audio/document is genuine. Snapshot and digest are held by the same platform database; an independent trust anchor or signing key would be needed for stronger third-party attestation.

## Database rollout and compatibility

Migration 010 creates the share and minimal access-audit tables and references the already-bootstrapped account table. The legacy application creates scan_audit after running numbered migrations on a new database, so the scan_report_shares.scan_audit_id foreign key is attached idempotently after that legacy bootstrap. The FK cascades on report deletion. No existing scan, account, session or report rows are rewritten.

## Validation gates

Automated tests cover the public data allowlist, field/range capping, canonical digest stability, expiry/token format validation, QR SVG generation/capacity and HTML escaping. CI must also pass the existing test suite, TypeScript check and production build.

Manual production gates remain:
1. Two distinct accounts: verify owner A cannot list/revoke or create shares for account B's report.
2. Create a share, open it in a separate private browser and scan the QR with a physical phone camera.
3. Verify a valid link, revoke it, then verify that public view returns HTTP 410 and the verification API says revoked.
4. Wait for/force expiry in a controlled test row and verify the expired state.
5. Save to PDF in current Chrome/Edge/Firefox and inspect Vietnamese diacritics, table pagination and QR readability.
6. Confirm public output contains no source filename, OCR, text/URL values, image/video bytes, email/phone/address values or user account data.

Do not describe Stage 4 as fully end-to-end validated until those manual gates have been exercised with dedicated test accounts and independent QR scanning.
