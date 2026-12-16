# Media provenance inspection — 2026-12-16

## Scope

This change adds a lightweight, local inspection of the original uploaded image before the app compresses a copy for AI analysis.

The inspection reports:
- Original filename, MIME type, and byte size.
- A SHA-256 fingerprint of the original file when the browser Web Crypto API is available.
- Presence or absence of format-specific C2PA/JUMBF marker locations in PNG, JPEG, and WebP containers.

## Important limitation

This is marker discovery, not C2PA manifest or signature verification. It does not validate certificate chains, trusted signers, asset bindings, or the truth of any assertions. A marker can be malformed or untrusted. The UI therefore never labels a file authentic based on this check.

- A marker found means only that a format-specific location or reference was detected.
- No marker found does not mean the image is fake; credentials can be absent or removed during export or sharing.
- Malformed or unsupported input produces an explicit unavailable status.
- The SHA-256 value identifies the exact original byte sequence; it is not an authenticity score.

The AI report remains a separate visual/contextual analysis. The provenance result is attached locally to the displayed report and is not used to increase or decrease the AI Deepfake verdict.

## Test coverage

The media provenance tests cover PNG caBX, JPEG APP11/JUMBF, WebP C2PA chunks, missing markers, malformed containers, and unsupported formats.

## Not included

- A trained Deepfake classifier or accuracy claim.
- Cryptographic C2PA signature/trust verification.
- Audio-only scanning or full-stream video analysis.
