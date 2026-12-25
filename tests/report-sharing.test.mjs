import test from "node:test";
import assert from "node:assert/strict";
import { createQrCodeSvg, QR_CODE_INFO } from "../server/services/qrCodeCore.mjs";
import {
  buildPublicReportSnapshot,
  canonicalJson,
  calculateReportDigest,
  validateReportExpiryDays,
  isShareTokenFormatValid,
  renderPrintableReportHtml,
} from "../server/services/reportSharingCore.mjs";

test("public projection is allowlisted and excludes names, OCR, raw content and model prose", () => {
  const report = buildPublicReportSnapshot({
    overallStatus: "suspicious",
    evidenceCoverage: "two_engine_review",
    detectorScores: { aiGenerated: 0.82, deepfake: 1.2 },
    providers: [{ provider: "Sightengine", status: "completed", scoreCoverage: "complete", sampledFrameCount: 14, model: "private-model" }],
    findingTypes: [{ type: "face_swap_or_deepfake", status: "suspected", evidenceSource: "claude_visual_review", observation: "PRIVATE NARRATIVE", rawText: "secret@example.test" }],
    evidenceAgreement: [{ key: "deepfake", relation: "both_signal", detector: { maxScore: 0.78, band: "review" }, claude: { observationCount: 2 } }],
    videoEvidence: { durationSeconds: 60, sightengineFrames: [{ frameIndex: 0, timestampSeconds: 1.5, aiGeneratedScore: 0.2, deepfakeScore: 0.7 }] },
  }, { reportId: "DFSCAN-123456", scanMode: "image", createdAt: "2026-12-21T10:00:00.000Z", fileName: "secret.jpg" });
  const serialized = JSON.stringify(report);
  assert.equal(report.detectorScores.aiGenerated, 0.82);
  assert.equal(report.detectorScores.deepfake, null);
  assert.equal(report.findings[0].source, "claude_visual_review");
  assert.equal(serialized.includes("PRIVATE NARRATIVE"), false);
  assert.equal(serialized.includes("secret@example.test"), false);
  assert.equal(serialized.includes("secret.jpg"), false);
  assert.equal(serialized.includes("private-model"), false);
});

test("canonical digest is deterministic and detects changes", () => {
  assert.equal(canonicalJson({ b: 2, a: { y: 1, x: 0 } }), '{"a":{"x":0,"y":1},"b":2}');
  assert.equal(calculateReportDigest({ b: 2, a: 1 }), calculateReportDigest({ a: 1, b: 2 }));
  assert.notEqual(calculateReportDigest({ a: 1 }), calculateReportDigest({ a: 2 }));
});

test("share expiry and bearer token validation are strict", () => {
  assert.equal(validateReportExpiryDays(1), 1);
  assert.equal(validateReportExpiryDays(7), 7);
  assert.equal(validateReportExpiryDays(30), 30);
  assert.equal(validateReportExpiryDays(365), null);
  assert.equal(isShareTokenFormatValid("a".repeat(43)), true);
  assert.equal(isShareTokenFormatValid("short"), false);
});

test("QR SVG is self-contained and rejects payloads beyond version 6-L capacity", () => {
  const svg = createQrCodeSvg("https://deepfake-scanner-safety-center.onrender.com/r/" + "a".repeat(43));
  assert.match(svg, /viewBox="0 0 49 49"/);
  assert.match(svg, /Mã QR xác minh báo cáo/);
  // Version 6 has one non-overlapping alignment pattern in the lower-right.
  assert.ok(svg.includes('<rect x="38" y="38" width="1" height="1"/>'));
  assert.equal(QR_CODE_INFO.byteCapacity, 134);
  assert.throws(() => createQrCodeSvg("x".repeat(QR_CODE_INFO.byteCapacity + 1)), /QR_PAYLOAD_TOO_LONG/);
});

test("printable report HTML escapes untrusted text and includes only server-generated QR markup", () => {
  const snapshot = buildPublicReportSnapshot({ overallStatus: "inconclusive" }, { reportId: "<script>alert(1)</script>" });
  const html = renderPrintableReportHtml(snapshot, { digest: "a".repeat(64), qrSvg: createQrCodeSvg("https://example.com/r/" + "a".repeat(43)), verifyUrl: "https://example.com/verify" });
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /Mã QR xác minh báo cáo/);
  assert.match(html, /window.print\(\)/);
  assert.match(html, /SHA-256/);
  assert.match(html, /noindex,nofollow,noarchive/);
});


test("public report snapshot rejects invalid video times instead of clamping them", () => {
  const snapshot = buildPublicReportSnapshot({
    overallStatus: "inconclusive",
    videoEvidence: {
      durationSeconds: 900,
      sampledFrameCount: 12,
      frames: [
        { frameIndex: -1, timestampSeconds: -5, aiGeneratedScore: 0.7 },
        { frameIndex: 1, timestampSeconds: 601, deepfakeScore: 0.8 },
        { frameIndex: 2, timestampSeconds: 10.5 },
      ],
    },
  }, { reportId: "DFSCAN-654321", scanMode: "video_frame" });
  assert.equal(snapshot.videoEvidence.durationSeconds, null);
  assert.equal(snapshot.videoEvidence.sampledFrameCount, 3);
  assert.deepEqual(snapshot.videoEvidence.frames.map((frame) => frame.frameIndex), [0, 1, 2]);
  assert.deepEqual(snapshot.videoEvidence.frames.map((frame) => frame.timestampSeconds), [null, null, 10.5]);
});


test("public report snapshot exposes bounded audio and PDF evidence, never transcripts or OCR", () => {
  const snapshot = buildPublicReportSnapshot({
    overallStatus: "inconclusive",
    evidenceCoverage: "two_engine_partial_scope",
    audioEvidence: {
      status: "completed", verdict: "fake", aggregateScore: 0.9, consistency: 0.8,
      durationSeconds: 8,
      chunks: [{ index: 0, startSeconds: 0, endSeconds: 4, score: 0.9 }],
      transcript: "private transcript@example.com",
      c2pa: { validationState: "NotPresent" },
      sourceTracing: "elevenlabs",
    },
    documentEvidence: {
      coverage: {
        status: "partial", label: "PRIVATE COVERAGE TEXT SHOULD NOT APPEAR",
        pageCount: 4, pagesSelected: "1-2", pagesSelectedCount: 2,
        pagesScanned: 2, pagesNotScanned: 2, pagesMissing: 0,
        imagesFound: 5, imagesAnalyzed: 2, imagesFailed: 1, skippedCount: 2,
        skipped: [{ page: 1, index: 2, reason: "too_small" }, { page: 2, index: 1, reason: "duplicate" }],
      },
      structure: { valid: true, pageCountEstimate: 4, signatureMarker: "present_not_verified",
        signals: [{ code: "PDF_ACTIVE_CONTENT", severity: "high", title: "private label" }] },
      resemble: { status: "completed", pageCount: 4, pagesSelected: "1-2", pagesScanned: 2,
        pagesNotScanned: 2, pagesMissing: 0, imagesFound: 5, imagesAnalyzed: 2, imagesFailed: 1,
        skippedCount: 2, skipped: [{ page: 1, index: 2, reason: "too_small" }],
        fakeCount: 1, images: [{ page: 1, index: 1, label: "fake", score: 0.95, status: "completed", rawOcr: "private text" }] },
      claude: { status: "completed", documentType: "Invoice", riskLevel: "high",
        observations: [{ category: "amount_mismatch", description: "secret@example.com" }], extractedTextStored: false },
    },
  }, { reportId: "DFSCAN-876543", scanMode: "document", createdAt: "2026-12-24T10:00:00.000Z" });
  const serialized = JSON.stringify(snapshot);
  for (const forbidden of ["private transcript@example.com", "private label", "private text", "secret@example.com"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.equal(snapshot.documentEvidence.resemble.fakeCount, 1);
  assert.equal(snapshot.documentEvidence.coverage.status, "partial");
  assert.equal(snapshot.documentEvidence.coverage.imagesFound, 5);
  assert.equal(snapshot.documentEvidence.coverage.imagesAnalyzed, 2);
  assert.equal(snapshot.documentEvidence.coverage.skipped[0].reason, "too_small");
  assert.equal(snapshot.evidenceCoverage, "two_engine_partial_scope");
  assert.equal(snapshot.audioEvidence.verdict, "fake");
  assert.equal(snapshot.audioEvidence.sourceTracing, "elevenlabs");
  assert.equal(serialized.includes("PRIVATE COVERAGE TEXT SHOULD NOT APPEAR"), false);
  const html = renderPrintableReportHtml(snapshot, { digest: "b".repeat(64) });
  assert.match(html, /Giám định âm thanh/);
  assert.match(html, /Giám định tài liệu PDF/);
  assert.match(html, /Độ phủ kiểm tra PDF/);
  assert.match(html, /Ảnh đã phân tích/);
});
