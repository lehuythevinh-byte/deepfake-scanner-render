import { createHash } from "node:crypto";

const ALLOWED_MODES = new Set(["image", "video_frame", "message_scam", "link_scan", "audio", "document"]);
const ALLOWED_STATUSES = new Set(["suspicious", "inconclusive", "no_obvious_anomalies", "insufficient_data"]);
const ALLOWED_COVERAGE = new Set(["two_engine_review", "two_engine_partial_scope", "partial_review", "insufficient"]);
const ALLOWED_RELATIONS = new Set(["both_signal", "detector_only", "claude_observation_only", "neither_observed", "partial_data", "insufficient_data"]);
const ALLOWED_SCORE_BANDS = new Set(["low", "review", "strong", "unavailable"]);
const ALLOWED_PROVIDERS = new Set(["Sightengine", "Anthropic", "Claude", "unknown"]);
const ALLOWED_PROVIDER_STATES = new Set(["completed", "failed", "unavailable", "not_configured", "partial", "unknown"]);
const ALLOWED_SCORE_COVERAGE = new Set(["complete", "partial", "unavailable"]);
const ALLOWED_FINDING_TYPES = new Set(["ai_generated_or_ai_edited", "ai_generated_portrait", "face_swap_or_deepfake", "document_manipulation", "synthetic_voice", "other"]);
const ALLOWED_FINDING_STATES = new Set(["suspected", "visual_cue", "needs_external_verification", "not_observed"]);
const ALLOWED_FINDING_SOURCES = new Set(["sightengine", "claude_visual_review", "native_detector_score", "unknown"]);

export function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

export function calculateReportDigest(value) {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

function validScore(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
}

function safeCount(value, maximum) {
  return Number.isInteger(value) && value >= 0 ? Math.min(maximum, value) : 0;
}

function safeOptionalCount(value, maximum) {
  return Number.isInteger(value) && value >= 0 ? Math.min(maximum, value) : null;
}

function enumValue(value, set, fallback) {
  return set.has(value) ? value : fallback;
}

export function buildPublicReportSnapshot(source = {}, metadata = {}) {
  const reportId = typeof metadata.reportId === "string" && /^[A-Z0-9_-]{6,80}$/i.test(metadata.reportId)
    ? metadata.reportId : "UNKNOWN";
  const mode = enumValue(metadata.scanMode, ALLOWED_MODES, "image");
  const overallStatus = enumValue(source.overallStatus, ALLOWED_STATUSES, "inconclusive");
  const coverage = enumValue(source.evidenceCoverage, ALLOWED_COVERAGE, "insufficient");
  const providers = (Array.isArray(source.providers) ? source.providers : []).slice(0, 6).map((provider) => ({
    provider: enumValue(provider?.provider, ALLOWED_PROVIDERS, "unknown"),
    status: enumValue(provider?.status, ALLOWED_PROVIDER_STATES, "unknown"),
    scoreCoverage: enumValue(provider?.scoreCoverage, ALLOWED_SCORE_COVERAGE, "unavailable"),
    sampledFrameCount: Number.isInteger(provider?.sampledFrameCount) && provider.sampledFrameCount >= 0
      ? Math.min(600, provider.sampledFrameCount) : null,
  }));
  const findings = (Array.isArray(source.findingTypes) ? source.findingTypes : []).slice(0, 30).map((finding) => ({
    type: enumValue(finding?.type, ALLOWED_FINDING_TYPES, "other"),
    status: enumValue(finding?.status, ALLOWED_FINDING_STATES, "needs_external_verification"),
    source: enumValue(finding?.evidenceSource, ALLOWED_FINDING_SOURCES, "unknown"),
  }));
  const agreement = (Array.isArray(source.evidenceAgreement) ? source.evidenceAgreement : []).slice(0, 6).map((item) => ({
    category: item?.key === "ai_generated" ? "ai_generated" : item?.key === "deepfake" ? "deepfake" : "other",
    relation: enumValue(item?.relation, ALLOWED_RELATIONS, "insufficient_data"),
    detectorScore: validScore(item?.detectorScore),
    detectorBand: enumValue(item?.detectorBand, ALLOWED_SCORE_BANDS, "unavailable"),
    claudeObservationCount: safeCount(item?.claudeObservationCount, 30),
  }));
  const framesRaw = Array.isArray(source.videoEvidence?.frames) ? source.videoEvidence.frames : [];
  const frames = framesRaw.slice(0, 12).map((frame, index) => ({
    frameIndex: Number.isInteger(frame?.frameIndex) && frame.frameIndex >= 0 && frame.frameIndex <= 599
      ? frame.frameIndex : index,
    timestampSeconds: typeof frame?.timestampSeconds === "number" && Number.isFinite(frame.timestampSeconds)
      && frame.timestampSeconds >= 0 && frame.timestampSeconds <= 600
      ? frame.timestampSeconds : null,
    aiGeneratedScore: validScore(frame?.aiGeneratedScore),
    deepfakeScore: validScore(frame?.deepfakeScore),
  }));
  return {
    schema: "deepfake-scanner.public-report.v1",
    reportId,
    issuedAt: metadata.createdAt && Number.isFinite(new Date(metadata.createdAt).getTime())
      ? new Date(metadata.createdAt).toISOString() : new Date().toISOString(),
    scanMode: mode,
    overallStatus,
    imageAuthenticityStatus: enumValue(source.imageAuthenticity?.status, ALLOWED_STATUSES, "inconclusive"),
    evidenceCoverage: coverage,
    providers,
    detectorScores: {
      aiGenerated: validScore(source.detectorScores?.aiGenerated),
      deepfake: validScore(source.detectorScores?.deepfake),
    },
    findings,
    agreement,
    videoEvidence: {
      durationSeconds: typeof source.videoEvidence?.durationSeconds === "number" && Number.isFinite(source.videoEvidence.durationSeconds)
        && source.videoEvidence.durationSeconds >= 0 && source.videoEvidence.durationSeconds <= 600
        ? source.videoEvidence.durationSeconds : null,
      sampledFrameCount: frames.length,
      frames,
    },
    audioEvidence: source.audioEvidence && typeof source.audioEvidence === "object" ? {
      provider: "Resemble Detect",
      status: enumValue(source.audioEvidence.status, new Set(["completed", "failed", "processing", "not_configured", "unavailable", "unknown"]), "unknown"),
      verdict: enumValue(source.audioEvidence.verdict, new Set(["fake", "real", "uncertain", "unknown"]), "unknown"),
      aggregateScore: validScore(source.audioEvidence.aggregateScore),
      consistency: validScore(source.audioEvidence.consistency),
      durationSeconds: typeof source.audioEvidence.durationSeconds === "number" && Number.isFinite(source.audioEvidence.durationSeconds)
        && source.audioEvidence.durationSeconds >= 0 && source.audioEvidence.durationSeconds <= 86400 ? source.audioEvidence.durationSeconds : null,
      chunks: (Array.isArray(source.audioEvidence.chunks) ? source.audioEvidence.chunks : []).slice(0, 60).map((chunk, index) => ({
        index: Number.isInteger(chunk?.index) && chunk.index >= 0 && chunk.index <= 59 ? chunk.index : index,
        startSeconds: typeof chunk?.startSeconds === "number" && Number.isFinite(chunk.startSeconds) && chunk.startSeconds >= 0 && chunk.startSeconds <= 86400 ? chunk.startSeconds : null,
        endSeconds: typeof chunk?.endSeconds === "number" && Number.isFinite(chunk.endSeconds) && chunk.endSeconds >= 0 && chunk.endSeconds <= 86400 ? chunk.endSeconds : null,
        score: validScore(chunk?.score),
      })),
      c2paValidationState: enumValue(source.audioEvidence.c2pa?.validationState, new Set(["Valid", "NotPresent", "Unavailable", "unknown"]), "unknown"),
      sourceTracing: enumValue(source.audioEvidence.sourceTracing, new Set(["resemble_ai", "elevenlabs", "openai", "google", "suno", "udio", "real"]), null),
      watermark: source.audioEvidence.watermark && typeof source.audioEvidence.watermark === "object" ? {
        status: enumValue(source.audioEvidence.watermark.status, new Set(["completed", "failed", "processing", "unknown"]), "unknown"),
        hasWatermark: typeof source.audioEvidence.watermark.hasWatermark === "boolean" ? source.audioEvidence.watermark.hasWatermark : null,
        synthid: typeof source.audioEvidence.watermark.synthid === "boolean" ? source.audioEvidence.watermark.synthid : null,
      } : null,
      transcriptStored: false,
    } : null,
    documentEvidence: source.documentEvidence && typeof source.documentEvidence === "object" ? {
      coverage: {
        status: enumValue(source.documentEvidence.coverage?.status, new Set(["complete", "partial", "unknown", "unavailable"]), "unknown"),
        label: ({
          complete: "Độ phủ provider đầy đủ trong phạm vi đã chọn",
          partial: "Độ phủ chưa đầy đủ",
          unavailable: "Detector chưa hoàn thành",
          unknown: "Chưa xác định được độ phủ",
        })[enumValue(source.documentEvidence.coverage?.status, new Set(["complete", "partial", "unknown", "unavailable"]), "unknown")],
        pageCount: safeOptionalCount(source.documentEvidence.coverage?.pageCount, 5000),
        pagesSelected: typeof source.documentEvidence.coverage?.pagesSelected === "string" && /^[0-9,\\s-]{1,120}$/.test(source.documentEvidence.coverage.pagesSelected) ? source.documentEvidence.coverage.pagesSelected : null,
        pagesSelectedCount: safeOptionalCount(source.documentEvidence.coverage?.pagesSelectedCount, 5000),
        pagesScanned: safeOptionalCount(source.documentEvidence.coverage?.pagesScanned, 5000),
        pagesNotScanned: safeOptionalCount(source.documentEvidence.coverage?.pagesNotScanned, 5000),
        pagesMissing: safeOptionalCount(source.documentEvidence.coverage?.pagesMissing, 5000),
        imagesFound: safeOptionalCount(source.documentEvidence.coverage?.imagesFound, 5000),
        imagesAnalyzed: safeOptionalCount(source.documentEvidence.coverage?.imagesAnalyzed, 5000),
        imagesFailed: safeOptionalCount(source.documentEvidence.coverage?.imagesFailed, 5000),
        skippedCount: safeOptionalCount(source.documentEvidence.coverage?.skippedCount, 5000),
        skipped: (Array.isArray(source.documentEvidence.coverage?.skipped) ? source.documentEvidence.coverage.skipped : []).slice(0, 100).map((entry) => ({
          page: safeOptionalCount(entry?.page, 5000),
          index: safeOptionalCount(entry?.index, 5000),
          reason: typeof entry?.reason === "string" && /^[a-z0-9_-]{1,40}$/i.test(entry.reason) ? entry.reason : "unknown",
        })),
      },
      structure: {
        valid: typeof source.documentEvidence.structure?.valid === "boolean" ? source.documentEvidence.structure.valid : null,
        code: enumValue(source.documentEvidence.structure?.code, new Set(["PDF_EMPTY_OR_TRUNCATED", "PDF_TOO_LARGE", "PDF_HEADER_INVALID", "PDF_EOF_MISSING"]), null),
        sizeBytes: Number.isInteger(source.documentEvidence.structure?.sizeBytes) && source.documentEvidence.structure.sizeBytes > 0 && source.documentEvidence.structure.sizeBytes <= 12 * 1024 * 1024 ? source.documentEvidence.structure.sizeBytes : null,
        pageCountEstimate: Number.isInteger(source.documentEvidence.structure?.pageCountEstimate) && source.documentEvidence.structure.pageCountEstimate >= 1 && source.documentEvidence.structure.pageCountEstimate <= 5000 ? source.documentEvidence.structure.pageCountEstimate : null,
        signatureMarker: enumValue(source.documentEvidence.structure?.signatureMarker, new Set(["present_not_verified", "not_found", "not_checked"]), "not_checked"),
        signatureVerification: "not_performed",
        signals: (Array.isArray(source.documentEvidence.structure?.signals) ? source.documentEvidence.structure.signals : []).slice(0, 12).map((signal) => ({
          code: enumValue(signal?.code, new Set(["PDF_ACTIVE_CONTENT", "PDF_INCREMENTAL_REVISIONS", "PDF_INVISIBLE_TEXT_RENDERING", "PDF_EMBEDDED_FILES", "PDF_SIGNATURE_MARKER"]), "OTHER"),
          severity: enumValue(signal?.severity, new Set(["high", "medium", "low"]), "low"),
        })),
      },
      resemble: {
        status: enumValue(source.documentEvidence.resemble?.status, new Set(["completed", "failed", "processing", "not_configured", "unavailable", "unknown"]), "unknown"),
        pageCount: safeOptionalCount(source.documentEvidence.resemble?.pageCount, 5000),
        pagesSelected: typeof source.documentEvidence.resemble?.pagesSelected === "string" && /^[0-9,\\s-]{1,120}$/.test(source.documentEvidence.resemble.pagesSelected) ? source.documentEvidence.resemble.pagesSelected : null,
        pagesScanned: safeOptionalCount(source.documentEvidence.resemble?.pagesScanned, 5000),
        pagesNotScanned: safeOptionalCount(source.documentEvidence.resemble?.pagesNotScanned, 5000),
        pagesMissing: safeOptionalCount(source.documentEvidence.resemble?.pagesMissing, 5000),
        imagesFound: safeOptionalCount(source.documentEvidence.resemble?.imagesFound, 5000),
        imagesAnalyzed: safeOptionalCount(source.documentEvidence.resemble?.imagesAnalyzed, 5000),
        imagesFailed: safeOptionalCount(source.documentEvidence.resemble?.imagesFailed, 5000),
        skippedCount: safeOptionalCount(source.documentEvidence.resemble?.skippedCount, 5000),
        skipped: (Array.isArray(source.documentEvidence.resemble?.skipped) ? source.documentEvidence.resemble.skipped : []).slice(0, 100).map((entry) => ({
          page: safeOptionalCount(entry?.page, 5000),
          index: safeOptionalCount(entry?.index, 5000),
          reason: typeof entry?.reason === "string" && /^[a-z0-9_-]{1,40}$/i.test(entry.reason) ? entry.reason : "unknown",
        })),
        fakeCount: safeOptionalCount(source.documentEvidence.resemble?.fakeCount, 5000),
        uncertainCount: safeOptionalCount(source.documentEvidence.resemble?.uncertainCount, 5000),
        realCount: safeOptionalCount(source.documentEvidence.resemble?.realCount, 5000),
        images: (Array.isArray(source.documentEvidence.resemble?.images) ? source.documentEvidence.resemble.images : []).slice(0, 25).map((image, index) => ({
          page: Number.isInteger(image?.page) && image.page >= 1 && image.page <= 5000 ? image.page : null,
          index: Number.isInteger(image?.index) && image.index >= 1 && image.index <= 5000 ? image.index : index + 1,
          label: enumValue(image?.label, new Set(["fake", "real", "uncertain", "unknown"]), "unknown"),
          score: validScore(image?.score),
          status: enumValue(image?.status, new Set(["completed", "failed", "processing", "unknown"]), "unknown"),
        })),
      },
      claude: {
        status: enumValue(source.documentEvidence.claude?.status, new Set(["completed", "failed", "not_configured", "unavailable", "unknown"]), "unknown"),
        documentType: typeof source.documentEvidence.claude?.documentType === "string" ? source.documentEvidence.claude.documentType.slice(0, 100) : null,
        riskLevel: enumValue(source.documentEvidence.claude?.riskLevel, new Set(["high", "medium", "low", "unknown"]), "unknown"),
        observationCategories: (Array.isArray(source.documentEvidence.claude?.observationCategories)
          ? source.documentEvidence.claude.observationCategories
          : Array.isArray(source.documentEvidence.claude?.observations) ? source.documentEvidence.claude.observations.map((item) => item?.category) : [])
          .slice(0, 12).map((item) => enumValue(item, new Set(["amount_mismatch", "date_mismatch", "issuer_identity", "font_inconsistency", "signature_missing", "visible_edit_boundary"]), "other")),
        extractedTextStored: false,
      },
    } : null,
    limitations: [
      "Báo cáo chỉ phản ánh dữ liệu mà các engine đã nhận và xử lý; không phải mọi khung hình hay mọi pixel đều được kiểm tra.",
      "Điểm detector và nhận định định tính của Claude là hai loại tín hiệu khác nhau, không thể cộng hoặc lấy trung bình.",
      "Không phát hiện tín hiệu đáng kể không chứng minh nội dung là thật hoặc an toàn.",
      "Báo cáo không thay thế xác minh nguồn gốc, người xuất hiện, bối cảnh hoặc tài liệu gốc.",
    ],
    integrityStatement: "SHA-256 đối chiếu tính toàn vẹn của bản báo cáo đã phát hành trên nền tảng; không chứng thực tính xác thực của ảnh, video, âm thanh hay tài liệu gốc.",
  };
}

export function validateReportExpiryDays(value) {
  const days = Number(value);
  return [1, 7, 30].includes(days) ? days : null;
}

export function isShareTokenFormatValid(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function renderPrintableReportHtml(snapshot, options = {}) {
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character]);
  const modeLabels = { image: "Ảnh", video_frame: "Video", message_scam: "Tin nhắn", link_scan: "Liên kết", audio: "Âm thanh", document: "Tài liệu PDF" };
  const statusLabels = {
    suspicious: "Có dấu hiệu cần xác minh",
    inconclusive: "Chưa đủ dữ liệu để kết luận",
    no_obvious_anomalies: "Chưa thấy tín hiệu bất thường rõ",
    insufficient_data: "Thiếu dữ liệu",
  };
  const coverageLabels = {
    two_engine_review: "Hai engine có dữ liệu trong phạm vi đã chọn",
    two_engine_partial_scope: "Hai engine đã chạy nhưng độ phủ một phần",
    partial_review: "Đánh giá một phần",
    insufficient: "Chưa đủ dữ liệu",
  };
  const relationLabels = {
    both_signal: "Cả hai engine cùng ghi nhận tín hiệu",
    detector_only: "Chỉ detector ghi nhận tín hiệu",
    claude_observation_only: "Chỉ Claude có quan sát định tính",
    neither_observed: "Không ghi nhận tín hiệu trong dữ liệu có sẵn",
    partial_data: "Dữ liệu một phần",
    insufficient_data: "Không đủ dữ liệu so sánh",
  };
  const findingLabels = {
    ai_generated_or_ai_edited: "Ảnh AI / chỉnh sửa bằng AI",
    ai_generated_portrait: "Chân dung có dấu hiệu tạo sinh",
    face_swap_or_deepfake: "Hoán đổi khuôn mặt / Deepfake",
    document_manipulation: "Dấu hiệu chỉnh sửa tài liệu",
    synthetic_voice: "Giọng nói tổng hợp",
    other: "Tín hiệu khác",
  };
  const pct = (value) => value === null || value === undefined ? "Không có dữ liệu" : (value * 100).toFixed(1) + "%";
  const date = escape(new Date(snapshot.issuedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }));
  const rows = snapshot.providers.length
    ? snapshot.providers.map((item) => "<tr><td>" + escape(item.provider) + "</td><td>" + escape(item.status) + "</td><td>" + escape(item.scoreCoverage) + "</td><td>" + (item.sampledFrameCount === null ? "—" : String(item.sampledFrameCount)) + "</td></tr>").join("")
    : "<tr><td colspan=\"4\">Chưa có dữ liệu thực thi engine.</td></tr>";
  const findingRows = snapshot.findings.length ? snapshot.findings.map((item) => "<tr><td>" + escape(findingLabels[item.type] || findingLabels.other) + "</td><td>" + escape(item.status) + "</td><td>" + escape(item.source) + "</td></tr>").join("") : "<tr><td colspan=\"3\">Không có mục tín hiệu đủ điều kiện chia sẻ.</td></tr>";
  const agreementRows = snapshot.agreement.length ? snapshot.agreement.map((item) => "<tr><td>" + escape(item.category) + "</td><td>" + escape(relationLabels[item.relation] || relationLabels.insufficient_data) + "</td><td>" + escape(pct(item.detectorScore)) + "</td><td>" + escape(item.detectorBand) + "</td><td>" + String(item.claudeObservationCount) + "</td></tr>").join("") : "<tr><td colspan=\"5\">Không có dữ liệu đối chiếu.</td></tr>";
  const framesRows = snapshot.videoEvidence.frames.length ? snapshot.videoEvidence.frames.map((item) => "<tr><td>" + String(item.frameIndex + 1) + "</td><td>" + (item.timestampSeconds === null ? "—" : item.timestampSeconds.toFixed(2) + "s") + "</td><td>" + escape(pct(item.aiGeneratedScore)) + "</td><td>" + escape(pct(item.deepfakeScore)) + "</td></tr>").join("") : "";
  const audioSection = snapshot.audioEvidence ? "<h2>Giám định âm thanh · Resemble Detect</h2><p><strong>Trạng thái:</strong> " + escape(snapshot.audioEvidence.status) + " · <strong>Nhãn detector:</strong> " + escape(snapshot.audioEvidence.verdict) + " · <strong>Điểm tổng hợp:</strong> " + escape(pct(snapshot.audioEvidence.aggregateScore)) + " · <strong>Consistency:</strong> " + escape(pct(snapshot.audioEvidence.consistency)) + "</p><p class=\"muted\">Nhãn detector không xác minh danh tính người nói hoặc nguồn ghi âm. Không có transcript được lưu.</p><div class=\"table-wrap\"><table><thead><tr><th>Đoạn</th><th>Bắt đầu</th><th>Kết thúc</th><th>Điểm</th></tr></thead><tbody>" + (snapshot.audioEvidence.chunks.length ? snapshot.audioEvidence.chunks.map((item) => "<tr><td>" + (item.index + 1) + "</td><td>" + (item.startSeconds === null ? "—" : item.startSeconds.toFixed(2) + "s") + "</td><td>" + (item.endSeconds === null ? "—" : item.endSeconds.toFixed(2) + "s") + "</td><td>" + escape(pct(item.score)) + "</td></tr>").join("") : "<tr><td colspan=\"4\">Không có điểm theo đoạn.</td></tr>") + "</tbody></table></div>" : "";
  const documentSection = snapshot.documentEvidence ? "<h2>Giám định tài liệu PDF</h2><p><strong>Ước lượng số trang:</strong> " + (snapshot.documentEvidence.structure.pageCountEstimate ?? "—") + " · <strong>Marker chữ ký:</strong> " + escape(snapshot.documentEvidence.structure.signatureMarker) + " · <strong>Xác thực chữ ký:</strong> Chưa thực hiện.</p><p><strong>Claude:</strong> " + escape(snapshot.documentEvidence.claude.status) + " · <strong>Loại tài liệu:</strong> " + escape(snapshot.documentEvidence.claude.documentType || "Chưa xác định") + " · <strong>Mức cần rà soát:</strong> " + escape(snapshot.documentEvidence.claude.riskLevel) + "</p><p><strong>Resemble ảnh nhúng:</strong> " + escape(snapshot.documentEvidence.resemble.status) + " · Fake: " + (snapshot.documentEvidence.resemble.fakeCount ?? "—") + " · Uncertain: " + (snapshot.documentEvidence.resemble.uncertainCount ?? "—") + " · Real: " + (snapshot.documentEvidence.resemble.realCount ?? "—") + "</p><p class=\"muted\">Resemble chỉ phân tích hình ảnh đủ điều kiện được nhúng trong PDF; không đại diện cho toàn bộ lớp chữ/vector. Không có OCR thô hoặc nội dung tệp được lưu trong báo cáo này.</p>" + (snapshot.documentEvidence.structure.signals.length ? "<ul>" + snapshot.documentEvidence.structure.signals.map((signal) => "<li>" + escape(signal.code) + " · " + escape(signal.severity) + "</li>").join("") + "</ul>" : "") : "";
  const documentCoverageSection = snapshot.documentEvidence
    ? "<h2>Độ phủ kiểm tra PDF</h2><p>" + escape(snapshot.documentEvidence.coverage.label) +
      " · Trang đã quét: " + (snapshot.documentEvidence.coverage.pagesScanned ?? "—") + "/" + (snapshot.documentEvidence.coverage.pageCount ?? "—") +
      " · Ảnh đã phân tích: " + (snapshot.documentEvidence.coverage.imagesAnalyzed ?? snapshot.documentEvidence.resemble.imagesAnalyzed ?? "—") +
      "/" + (snapshot.documentEvidence.coverage.imagesFound ?? snapshot.documentEvidence.resemble.imagesFound ?? "—") +
      " · Trang chưa quét: " + (snapshot.documentEvidence.coverage.pagesNotScanned ?? "—") +
      " · Trang thiếu: " + (snapshot.documentEvidence.coverage.pagesMissing ?? "—") +
      " · Ảnh lỗi: " + (snapshot.documentEvidence.coverage.imagesFailed ?? "—") +
      " · Mục bỏ qua: " + (snapshot.documentEvidence.coverage.skippedCount ?? "—") + "</p>" : "";
  const limitations = snapshot.limitations.map((item) => "<li>" + escape(item) + "</li>").join("");
  const qrBlock = options.qrSvg
    ? "<section class=\"qr\"><div><h2>Kiểm tra báo cáo trực tuyến</h2><p>Quét mã QR để mở bản báo cáo chia sẻ và kiểm tra trạng thái thu hồi/hết hạn cùng mã SHA-256.</p><p><a href=\"" + escape(options.verifyUrl || "") + "\">Mở trang xác minh</a></p></div><div class=\"qr-image\">" + options.qrSvg + "</div></section>"
    : "";
  const privateNote = options.isPublic ? "Bản chia sẻ công khai theo liên kết có thời hạn." : "Bản sao riêng tư được mở từ tài khoản sở hữu.";
  const digest = escape(options.digest || "");
  const toolbar = "<div class=\"toolbar\"><span>Deepfake Scanner · Báo cáo giám định số</span><button onclick=\"window.print()\">In / Lưu thành PDF</button></div>";
  const scoreCards = "<section class=\"scores\"><article><small>AI-generated</small><strong>" + escape(pct(snapshot.detectorScores.aiGenerated)) + "</strong></article><article><small>Deepfake</small><strong>" + escape(pct(snapshot.detectorScores.deepfake)) + "</strong></article></section>";
  const agreementTable = snapshot.scanMode === "video_frame" || snapshot.agreement.length
    ? "<h2>Đối chiếu bằng chứng</h2><div class=\"table-wrap\"><table><thead><tr><th>Nhóm</th><th>Quan hệ engine</th><th>Điểm detector</th><th>Mức</th><th>Số quan sát Claude</th></tr></thead><tbody>" + agreementRows + "</tbody></table></div>"
    : "";
  const framesTable = framesRows
    ? "<h2>Video Timeline · Khung hình được lấy mẫu</h2><p class=\"muted\">Đây là các khung hình mẫu đã được lưu trong báo cáo, không phải toàn bộ khung hình của video.</p><div class=\"table-wrap\"><table><thead><tr><th>Frame</th><th>Timestamp</th><th>AI-generated</th><th>Deepfake</th></tr></thead><tbody>" + framesRows + "</tbody></table></div>"
    : "";
  return "<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow,noarchive\"><title>Báo cáo " + escape(snapshot.reportId) + " · Deepfake Scanner</title><style>"
    + "@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;background:#f2f5f9;color:#152238;font:14px/1.55 Arial,'DejaVu Sans',sans-serif}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 5vw;background:#10243d;color:white}.toolbar button{border:0;border-radius:8px;padding:10px 16px;background:#38c6df;color:#082036;font-weight:700;cursor:pointer}.page{max-width:920px;margin:24px auto;background:white;padding:34px;box-shadow:0 8px 30px #182b4418}.brand{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#087e9b;font-weight:800}.hero{border-bottom:2px solid #e6edf4;padding-bottom:18px;margin-bottom:22px}.hero h1{font-size:28px;line-height:1.2;margin:8px 0}.meta{display:flex;flex-wrap:wrap;gap:8px;color:#5f6f83;font-size:12px}.pill{display:inline-block;border-radius:999px;background:#eef4f8;padding:5px 10px;font-size:11px;font-weight:700}.scores{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}.scores article{border:1px solid #dce6ef;border-radius:12px;padding:14px}.scores small{display:block;color:#66778b}.scores strong{font-size:24px}.section{margin-top:24px}h2{font-size:16px;margin:24px 0 10px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{text-align:left;padding:9px;border-bottom:1px solid #e6edf4;vertical-align:top}th{background:#f5f8fb;color:#53657b}.table-wrap{overflow-wrap:anywhere}.muted{font-size:11px;color:#64748b}.limitations{background:#f6f8fb;border-radius:10px;padding:14px 18px}.limitations li{margin:5px 0}.qr{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-top:26px;padding:16px;border:1px solid #dce6ef;border-radius:12px}.qr h2{margin:0 0 5px}.qr p{font-size:11px;color:#52637a}.qr-image svg{width:126px;height:126px}.hash{margin-top:20px;padding:12px;background:#f5f8fb;border-radius:8px;word-break:break-all;font:10px/1.5 monospace}.disclaimer{margin-top:20px;border-top:1px solid #e6edf4;padding-top:14px;color:#52637a;font-size:11px}.footer{margin-top:24px;color:#8794a5;font-size:10px}@media(max-width:640px){.page{margin:0;padding:20px}.scores{grid-template-columns:1fr 1fr}.qr{align-items:flex-start;flex-direction:column}.qr-image svg{width:150px;height:150px}}@media print{body{background:white}.toolbar{display:none}.page{max-width:none;margin:0;padding:0;box-shadow:none}.qr{break-inside:avoid}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}"
    + "</style></head><body>" + toolbar + "<main class=\"page\"><header class=\"hero\"><div class=\"brand\">Deepfake Scanner · Digital Safety Center</div><h1>Báo cáo giám định nội dung số</h1><div class=\"meta\"><span>Mã báo cáo: " + escape(snapshot.reportId) + "</span><span>Ngày ghi nhận: " + date + "</span><span>Loại: " + escape(modeLabels[snapshot.scanMode] || "Nội dung số") + "</span></div><p><span class=\"pill\">" + escape(statusLabels[snapshot.overallStatus] || statusLabels.inconclusive) + "</span> <span class=\"pill\">" + escape(coverageLabels[snapshot.evidenceCoverage] || coverageLabels.insufficient) + "</span></p><p class=\"muted\">" + privateNote + "</p></header>"
    + scoreCards
    + "<h2>Trạng thái các engine</h2><div class=\"table-wrap\"><table><thead><tr><th>Engine</th><th>Thực thi</th><th>Độ phủ điểm</th><th>Số frame</th></tr></thead><tbody>" + rows + "</tbody></table></div>"
    + "<h2>Các nhóm tín hiệu đã lọc</h2><div class=\"table-wrap\"><table><thead><tr><th>Nhóm tín hiệu</th><th>Trạng thái</th><th>Nguồn</th></tr></thead><tbody>" + findingRows + "</tbody></table></div>"
    + agreementTable + audioSection + documentSection + documentCoverageSection + framesTable
    + "<h2>Giới hạn khi diễn giải</h2><ul class=\"limitations\">" + limitations + "</ul>"
    + qrBlock
    + "<div class=\"hash\"><strong>SHA-256 · Bản dữ liệu báo cáo</strong><br>" + digest + "</div>"
    + "<p class=\"disclaimer\">" + escape(snapshot.integrityStatement) + " Báo cáo hỗ trợ rà soát, không phải chứng nhận của cơ quan điều tra, không thay thế giám định chuyên môn và không chứng minh quyền sở hữu hay nguồn gốc tệp.</p>"
    + "<div class=\"footer\">Được tạo bởi Deepfake Scanner · Đây là bản báo cáo dữ liệu, không đính kèm ảnh/video/tệp gốc hoặc thông tin nhận diện cá nhân.</div></main></body></html>";
}
