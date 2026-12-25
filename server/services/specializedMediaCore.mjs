const AUDIO_MIME_EXTENSIONS = Object.freeze({
  'audio/mpeg': ['mp3'],
  'audio/mp3': ['mp3'],
  'audio/wav': ['wav'],
  'audio/x-wav': ['wav'],
  'audio/wave': ['wav'],
  'audio/mp4': ['m4a'],
  'audio/x-m4a': ['m4a'],
  'audio/m4a': ['m4a'],
  'audio/ogg': ['ogg'],
  'application/ogg': ['ogg'],
  'audio/flac': ['flac'],
  'audio/x-flac': ['flac'],
  'audio/aac': ['aac'],
  'audio/x-aac': ['aac'],
});

const ALLOWED_PDF_LIMIT = 12 * 1024 * 1024;
const ALLOWED_AUDIO_LIMIT = 15 * 1024 * 1024;

function extensionOf(fileName) {
  const match = String(fileName || '').toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return match?.[1] || '';
}

function audioSignatureMatches(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) return false;
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav' || mimeType === 'audio/wave') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE';
  }
  if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') {
    return buffer.toString('ascii', 0, 3) === 'ID3'
      || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
  }
  if (mimeType === 'audio/mp4' || mimeType === 'audio/x-m4a' || mimeType === 'audio/m4a') {
    return buffer.toString('ascii', 4, 8) === 'ftyp';
  }
  if (mimeType === 'audio/ogg' || mimeType === 'application/ogg') return buffer.toString('ascii', 0, 4) === 'OggS';
  if (mimeType === 'audio/flac' || mimeType === 'audio/x-flac') return buffer.toString('ascii', 0, 4) === 'fLaC';
  if (mimeType === 'audio/aac' || mimeType === 'audio/x-aac') return buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0;
  return false;
}

export function validateAudioUpload({ buffer, mimeType, fileName, maxBytes = ALLOWED_AUDIO_LIMIT } = {}) {
  const normalizedMime = String(mimeType || '').toLowerCase().split(';', 1)[0].trim();
  const allowedExtensions = AUDIO_MIME_EXTENSIONS[normalizedMime];
  const extension = extensionOf(fileName);
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return { valid: false, code: 'AUDIO_EMPTY' };
  if (!allowedExtensions || !allowedExtensions.includes(extension)) return { valid: false, code: 'AUDIO_TYPE_MISMATCH' };
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || buffer.length > maxBytes) return { valid: false, code: 'AUDIO_TOO_LARGE' };
  if (!audioSignatureMatches(buffer, normalizedMime)) return { valid: false, code: 'AUDIO_SIGNATURE_MISMATCH' };
  return {
    valid: true,
    mimeType: ['audio/x-wav', 'audio/wave'].includes(normalizedMime) ? 'audio/wav'
      : ['audio/x-m4a', 'audio/m4a'].includes(normalizedMime) ? 'audio/mp4'
        : normalizedMime === 'audio/mp3' ? 'audio/mpeg'
          : normalizedMime === 'application/ogg' ? 'audio/ogg'
            : normalizedMime === 'audio/x-flac' ? 'audio/flac'
              : normalizedMime === 'audio/x-aac' ? 'audio/aac'
                : normalizedMime,
    extension,
    sizeBytes: buffer.length,
  };
}

function countMatches(text, expression) {
  return [...text.matchAll(expression)].length;
}

/**
 * This parser intentionally inspects bounded PDF structural tokens only.
 * Signals are triage cues, never proof that a document was forged.
 * It does not extract or retain visible text, metadata values or identifiers.
 */
export function inspectPdfStructure(buffer, maxBytes = ALLOWED_PDF_LIMIT) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    return { valid: false, code: 'PDF_EMPTY_OR_TRUNCATED', sizeBytes: Buffer.isBuffer(buffer) ? buffer.length : 0, pageCountEstimate: null, signals: [], signatureMarker: 'not_checked' };
  }
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || buffer.length > maxBytes) {
    return { valid: false, code: 'PDF_TOO_LARGE', sizeBytes: buffer.length, pageCountEstimate: null, signals: [], signatureMarker: 'not_checked' };
  }
  const header = buffer.toString('latin1', 0, Math.min(16, buffer.length));
  if (!/^%PDF-\d\.\d/.test(header)) {
    return { valid: false, code: 'PDF_HEADER_INVALID', sizeBytes: buffer.length, pageCountEstimate: null, signals: [], signatureMarker: 'not_checked' };
  }
  const tailStart = Math.max(0, buffer.length - 8192);
  const tail = buffer.toString('latin1', tailStart);
  if (!/%%EOF\s*$/.test(tail)) {
    return { valid: false, code: 'PDF_EOF_MISSING', sizeBytes: buffer.length, pageCountEstimate: null, signals: [], signatureMarker: 'not_checked' };
  }

  const source = buffer.toString('latin1');
  const eofCount = countMatches(source, /%%EOF/g);
  const previousXrefCount = countMatches(source, /\/Prev\s+\d+/g);
  const javascriptCount = countMatches(source, /\/(?:JavaScript|JS)\b/g);
  const openActionCount = countMatches(source, /\/(?:OpenAction|AA)\b/g);
  const launchCount = countMatches(source, /\/Launch\b/g);
  const embeddedFilesCount = countMatches(source, /\/EmbeddedFiles\b/g);
  const hiddenTextCount = countMatches(source, /(?:^|\s)3\s+Tr\b/g);
  const signatureMarkerCount = countMatches(source, /\/(?:ByteRange|Sig)\b/g);
  const pageCountEstimate = Math.min(5000, countMatches(source, /\/Type\s*\/Page\b/g));
  const signals = [];
  const add = (code, severity, title, explanation, limitation) => signals.push({ code, severity, title, explanation, limitation });

  if (javascriptCount > 0 || openActionCount > 0 || launchCount > 0) {
    add('PDF_ACTIVE_CONTENT', 'high', 'PDF chứa thành phần hành động chủ động',
      'Cấu trúc PDF có tham chiếu JavaScript, hành động mở tự động hoặc lệnh khởi chạy.',
      'Một số PDF hợp lệ cũng có thể chứa hành động chủ động. Không tự mở tệp; cần phân tích trong môi trường an toàn.');
  }
  if (eofCount > 1 || previousXrefCount > 0) {
    add('PDF_INCREMENTAL_REVISIONS', 'medium', 'PDF có dấu hiệu lưu nối tiếp',
      'Tìm thấy nhiều dấu kết thúc tệp hoặc tham chiếu bảng xref trước đó.',
      'Lưu nối tiếp thường gặp trong quy trình ký số và cập nhật hợp lệ; không tự chứng minh nội dung đã bị sửa.');
  }
  if (hiddenTextCount > 0) {
    add('PDF_INVISIBLE_TEXT_RENDERING', 'medium', 'Có chỉ thị văn bản không hiển thị',
      'Tìm thấy toán tử PDF đặt chế độ hiển thị văn bản thành chế độ ẩn.',
      'Chỉ thị này có thể phục vụ tìm kiếm/OCR hoặc accessibility. Cần đối chiếu với hình ảnh trang.');
  }
  if (embeddedFilesCount > 0) {
    add('PDF_EMBEDDED_FILES', 'medium', 'PDF có tệp đính kèm nhúng',
      'Cấu trúc tài liệu chứa danh mục tệp nhúng.',
      'Tệp đính kèm có thể hợp lệ. Không mở tệp nhúng nếu chưa xác minh nguồn.');
  }
  if (signatureMarkerCount > 0) {
    add('PDF_SIGNATURE_MARKER', 'low', 'Có marker chữ ký số',
      'Tìm thấy cấu trúc /ByteRange hoặc /Sig trong tệp.',
      'Đây chỉ là phát hiện marker, chưa xác thực chữ ký, chứng thư, timestamp hoặc chuỗi tin cậy.');
  }

  return {
    valid: true,
    code: null,
    sizeBytes: buffer.length,
    pdfVersion: header.match(/^%PDF-(\d\.\d)/)?.[1] || null,
    pageCountEstimate: pageCountEstimate || null,
    structuralCounts: {
      eofMarkers: Math.min(eofCount, 100),
      previousXrefReferences: Math.min(previousXrefCount, 100),
      activeJavascriptReferences: Math.min(javascriptCount, 100),
      openActionReferences: Math.min(openActionCount, 100),
      launchReferences: Math.min(launchCount, 100),
      embeddedFileCollections: Math.min(embeddedFilesCount, 100),
      invisibleTextRenderOperators: Math.min(hiddenTextCount, 100),
    },
    signatureMarker: signatureMarkerCount > 0 ? 'present_not_verified' : 'not_found',
    signatureVerification: 'not_performed',
    signals,
    limitations: [
      'Kiểm tra cấu trúc tĩnh không xác thực nội dung hiển thị, người phát hành hoặc tính hợp pháp của tài liệu.',
      'Số trang là ước lượng từ cấu trúc văn bản; PDF nén hoặc cấu trúc phức tạp có thể không được đếm đầy đủ.',
      'Phát hiện marker chữ ký không đồng nghĩa chữ ký số hợp lệ; bước xác thực mật mã chưa được thực hiện.',
    ],
  };
}

function providerNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && /^-?\d+(?:\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function score(value) {
  const parsed = providerNumber(value);
  return parsed !== null && parsed >= 0 && parsed <= 1 ? parsed : null;
}

function safeLabel(value) {
  const label = String(value || '').trim().toLowerCase();
  return ['fake', 'real', 'uncertain'].includes(label) ? label : 'unknown';
}
function safeSourceTracingLabel(value) {
  const label = String(value || '').trim().toLowerCase();
  return ['resemble_ai', 'elevenlabs', 'openai', 'google', 'suno', 'udio', 'unknown'].includes(label) ? label : null;
}

export function normalizeResembleAudioResult(item = {}, frameLengthSeconds = 4) {
  const status = ['completed', 'failed', 'processing'].includes(item?.status) ? item.status : 'unknown';
  const metrics = item?.metrics && typeof item.metrics === 'object' && !Array.isArray(item.metrics) ? item.metrics : {};
  const label = safeLabel(metrics.label);
  const scores = Array.isArray(metrics.score) ? metrics.score.slice(0, 60).map(score) : [];
  const rawDuration = providerNumber(item?.duration);
  const duration = rawDuration !== null && rawDuration >= 0 && rawDuration <= 86400 ? rawDuration : null;
  const frameLength = Number.isFinite(frameLengthSeconds) && frameLengthSeconds >= 1 && frameLengthSeconds <= 4 ? frameLengthSeconds : 4;
  const chunks = scores.map((value, index) => {
    const startSeconds = Number((index * frameLength).toFixed(2));
    const endSeconds = duration !== null
      ? Number(Math.min(duration, (index + 1) * frameLength).toFixed(2))
      : Number(((index + 1) * frameLength).toFixed(2));
    return { index, startSeconds, endSeconds, score: value };
  }).filter((chunk) => chunk.score !== null && chunk.endSeconds > chunk.startSeconds);
  const c2paState = ['Valid', 'NotPresent', 'Unavailable'].includes(item?.c2pa_manifest?.validation_state)
    ? item.c2pa_manifest.validation_state : 'unknown';
  const sourceLabel = safeSourceTracingLabel(item?.audio_source_tracing?.label);
  return {
    status,
    verdict: label,
    aggregateScore: score(metrics.aggregated_score),
    consistency: score(metrics.consistency),
    durationSeconds: duration !== null && duration >= 0 && duration <= 86400 ? duration : null,
    chunks,
    c2pa: { validationState: c2paState },
    sourceTracing: sourceLabel,
    watermark: item?.watermark?.metrics && typeof item.watermark.metrics === 'object'
      ? {
          status: ['completed', 'failed', 'processing'].includes(item.watermark.status) ? item.watermark.status : 'unknown',
          hasWatermark: typeof item.watermark.metrics.has_watermark === 'boolean' ? item.watermark.metrics.has_watermark : null,
          synthid: typeof item.watermark.metrics.synthid === 'boolean' ? item.watermark.metrics.synthid : null,
        } : null,
  };
}

function parseSelectedPdfPages(value, pageCount) {
  if (typeof value !== 'string' || !/^[0-9,\s-]{1,120}$/.test(value) || !value.trim()) {
    return { pagesSelected: null, pagesSelectedCount: null, allPagesSelected: null };
  }
  const selected = new Set();
  for (const token of value.split(',')) {
    const part = token.trim();
    const range = part.match(/^(\\d{1,4})(?:-(\\d{1,4}))?$/);
    if (!range) return { pagesSelected: null, pagesSelectedCount: null, allPagesSelected: null };
    const first = Number(range[1]);
    const last = Number(range[2] || range[1]);
    if (first < 1 || last < first || last > 5000 || (pageCount !== null && last > pageCount)) {
      return { pagesSelected: null, pagesSelectedCount: null, allPagesSelected: null };
    }
    for (let page = first; page <= last; page += 1) selected.add(page);
    if (selected.size > 5000) return { pagesSelected: null, pagesSelectedCount: null, allPagesSelected: null };
  }
  return {
    pagesSelected: value.trim().slice(0, 120),
    pagesSelectedCount: selected.size,
    allPagesSelected: pageCount === null ? null : selected.size === pageCount,
  };
}

export function normalizeResemblePdfResult(item = {}) {
  const status = ['completed', 'failed', 'processing'].includes(item?.status) ? item.status : 'unknown';
  const document = item?.document && typeof item.document === 'object' && !Array.isArray(item.document) ? item.document : {};
  const safeCount = (value) => Number.isSafeInteger(value) && value >= 0 ? Math.min(5000, value) : null;
  const pageCount = safeCount(document.page_count);
  const selection = parseSelectedPdfPages(document.pages_selected, pageCount);
  const images = Array.isArray(document.images) ? document.images.slice(0, 25).map((image, index) => ({
    page: Number.isInteger(image?.page) && image.page >= 1 && image.page <= 5000 ? image.page : null,
    index: Number.isInteger(image?.index) && image.index >= 1 && image.index <= 5000 ? image.index : index + 1,
    label: safeLabel(image?.label || image?.result),
    score: score(image?.score),
    status: ['completed', 'failed', 'processing'].includes(image?.status) ? image.status : 'unknown',
  })) : [];
  const declaredFakeCount = safeCount(document.fake_count);
  const imageFakeCount = images.filter((image) => image.status === 'completed' && image.label === 'fake').length;
  const fakeCount = declaredFakeCount === null
    ? (images.length ? imageFakeCount : null)
    : Math.max(declaredFakeCount, imageFakeCount);
  const skipped = Array.isArray(document.skipped) ? document.skipped.slice(0, 100).map((entry) => ({
    page: Number.isInteger(entry?.page) && entry.page >= 1 && entry.page <= 5000 ? entry.page : null,
    index: Number.isInteger(entry?.index) && entry.index >= 1 && entry.index <= 5000 ? entry.index : null,
    reason: typeof entry?.reason === 'string' && /^[a-z0-9_-]{1,40}$/i.test(entry.reason) ? entry.reason : 'unknown',
  })) : [];
  return {
    status,
    documentState: ['pending', 'processing', 'completed', 'failed', 'partial'].includes(document.state) ? document.state : 'unknown',
    pageCount,
    ...selection,
    pagesScanned: safeCount(document.pages_scanned),
    pagesNotScanned: safeCount(document.pages_not_scanned),
    pagesMissing: safeCount(document.pages_missing),
    imagesFound: safeCount(document.images_found),
    imagesAnalyzed: safeCount(document.images_analyzed),
    imagesFailed: safeCount(document.images_failed),
    skippedCount: safeCount(document.skipped_count) ?? (Array.isArray(document.skipped) ? document.skipped.length : null),
    skipped,
    fakeCount,
    uncertainCount: safeCount(document.uncertain_count),
    realCount: safeCount(document.real_count),
    images,
  };
}

function redactSensitiveText(value, max = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email đã che]')
    .replace(/(?:\+?84|0)(?:[\s().-]*\d){8,10}/g, '[số điện thoại đã che]')
    .replace(/\b\d{12}\b/g, '[số định danh đã che]')
    .replace(/\b\d{16,19}\b/g, '[dãy số đã che]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function normalizeClaudeDocumentAssessment(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const risk = ['high', 'medium', 'low', 'unknown'].includes(source.riskLevel) ? source.riskLevel : 'unknown';
  const observations = (Array.isArray(source.observations) ? source.observations : []).slice(0, 12).map((entry) => ({
    category: redactSensitiveText(entry?.category, 80),
    severity: ['high', 'medium', 'low'].includes(entry?.severity) ? entry.severity : 'low',
    description: redactSensitiveText(entry?.description, 360),
    page: Number.isInteger(entry?.page) && entry.page >= 1 && entry.page <= 5000 ? entry.page : null,
    needsExternalVerification: entry?.needsExternalVerification !== false,
  })).filter((entry) => entry.category || entry.description);
  const checks = (Array.isArray(source.verificationChecks) ? source.verificationChecks : []).slice(0, 10)
    .map((item) => redactSensitiveText(item, 180)).filter(Boolean);
  return {
    documentType: redactSensitiveText(source.documentType, 100) || 'Chưa xác định',
    summary: redactSensitiveText(source.summary, 900) || 'Chưa đủ dữ liệu để tóm tắt tài liệu.',
    riskLevel: risk,
    observations,
    verificationChecks: checks,
    extractedTextStored: false,
  };
}

export function buildAudioForensicResult(provider = {}, metadata = {}) {
  const verdict = ['fake', 'real', 'uncertain'].includes(provider.verdict) ? provider.verdict : 'unknown';
  const suspicious = provider.status === 'completed' && verdict === 'fake';
  const noSignal = provider.status === 'completed' && verdict === 'real';
  return {
    reportId: String(metadata.reportId || ''),
    scanMode: 'audio',
    overallStatus: suspicious ? 'suspicious' : noSignal ? 'no_obvious_anomalies' : 'inconclusive',
    overallStatusLabel: suspicious ? 'Có tín hiệu âm thanh tổng hợp cần xác minh'
      : noSignal ? 'Chưa ghi nhận tín hiệu giả giọng rõ từ detector'
        : 'Chưa đủ dữ liệu để kết luận',
    summary: suspicious
      ? 'Resemble Detect gắn nhãn âm thanh là fake. Hãy đối chiếu từng đoạn và xác minh người nói qua một kênh độc lập.'
      : noSignal
        ? 'Resemble Detect gắn nhãn real trong lần kiểm tra này. Điều đó không xác nhận người nói, nguồn ghi âm hoặc nội dung là thật.'
        : 'Detector chưa trả về kết quả cuối cùng hoặc không có điểm hợp lệ.',
    evidenceCoverage: provider.status === 'completed' ? 'partial_review' : 'insufficient',
    audioEvidence: {
      provider: 'Resemble Detect',
      status: provider.status || 'unavailable',
      verdict,
      aggregateScore: score(provider.aggregateScore),
      consistency: score(provider.consistency),
      durationSeconds: provider.durationSeconds,
      chunks: Array.isArray(provider.chunks) ? provider.chunks.slice(0, 60) : [],
      c2pa: provider.c2pa || { validationState: 'unknown' },
      sourceTracing: provider.sourceTracing || null,
      watermark: provider.watermark || null,
      transcriptStored: false,
    },
    limitations: [
      'Một detector chuyên dụng không đủ để xác nhận danh tính hoặc chứng minh người thật đã nói câu được ghi âm.',
      'Điểm theo đoạn và điểm tổng hợp của provider không phải xác suất pháp lý; không cộng trung bình với nhận định của mô hình khác.',
      'Không có phân tích transcript hoặc voice identity trong lượt quét này.',
    ],
    verificationGuidance: [
      'Gọi lại người thân qua số SIM đã lưu sẵn nếu nội dung yêu cầu chuyển tiền hoặc cung cấp OTP.',
      'Đối chiếu bản ghi gốc, nguồn nhận tệp và bối cảnh thu âm trước khi chia sẻ kết quả.',
    ],
  };
}

export function buildDocumentForensicResult(input = {}) {
  const structural = input.structural && typeof input.structural === 'object' ? input.structural : {};
  const resemble = input.resemble && typeof input.resemble === 'object' ? input.resemble : {};
  const claude = input.claude && typeof input.claude === 'object' ? input.claude : {};
  const localSignals = Array.isArray(structural.signals) ? structural.signals.slice(0, 12) : [];
  const normalizedImages = Array.isArray(resemble.images) ? resemble.images.slice(0, 25) : [];
  const imageFakeCountFromRows = normalizedImages.filter((image) => image?.status === 'completed' && safeLabel(image?.label) === 'fake').length;
  const reportedFakeCount = Number.isSafeInteger(resemble.fakeCount) && resemble.fakeCount >= 0 ? resemble.fakeCount : null;
  // Reconcile the summary count with completed per-image labels. A mismatch must
  // never erase a concrete per-image fake finding from the final conclusion.
  const imageFakeCount = Math.max(reportedFakeCount || 0, imageFakeCountFromRows);
  const claudeRisk = ['high', 'medium', 'low', 'unknown'].includes(claude.assessment?.riskLevel)
    ? claude.assessment.riskLevel : 'unknown';
  const suspicious = resemble.status === 'completed' && imageFakeCount > 0;
  const needsReview = suspicious || localSignals.length > 0 || ['high', 'medium'].includes(claudeRisk);
  const coverage = [
    resemble.status === 'completed' ? 'resemble_pdf_images' : null,
    claude.status === 'completed' ? 'claude_pdf_content_review' : null,
    structural.valid === true ? 'local_pdf_structure' : null,
  ].filter(Boolean);

  const pageCount = Number.isSafeInteger(resemble.pageCount) ? resemble.pageCount : null;
  const pagesScanned = Number.isSafeInteger(resemble.pagesScanned) ? resemble.pagesScanned : null;
  const pagesNotScanned = Number.isSafeInteger(resemble.pagesNotScanned) ? resemble.pagesNotScanned : null;
  const pagesMissing = Number.isSafeInteger(resemble.pagesMissing) ? resemble.pagesMissing : null;
  const imagesFound = Number.isSafeInteger(resemble.imagesFound) ? resemble.imagesFound : null;
  const imagesAnalyzed = Number.isSafeInteger(resemble.imagesAnalyzed) ? resemble.imagesAnalyzed : null;
  const imagesFailed = Number.isSafeInteger(resemble.imagesFailed) ? resemble.imagesFailed : null;
  const skippedCount = Number.isSafeInteger(resemble.skippedCount) ? resemble.skippedCount : null;
  const selectionIsPartial = resemble.allPagesSelected === false;
  const pageCoverageIsPartial = (pageCount !== null && pagesScanned !== null && pagesScanned < pageCount
    && resemble.pagesSelected == null && pagesNotScanned === 0 && pagesMissing === 0)
    || (Number.isSafeInteger(resemble.pagesSelectedCount) && pagesScanned !== null && pagesScanned < resemble.pagesSelectedCount);
  const imageCoverageIsPartial = imagesFound !== null && imagesAnalyzed !== null && imagesAnalyzed < imagesFound;
  const hasIncompleteCoverage = selectionIsPartial || pageCoverageIsPartial
    || (pagesNotScanned !== null && pagesNotScanned > 0)
    || (pagesMissing !== null && pagesMissing > 0)
    || (imagesFailed !== null && imagesFailed > 0)
    || imageCoverageIsPartial
    || (skippedCount !== null && skippedCount > 0);
  const pageCoverageKnown = pageCount !== null && pagesScanned !== null
    && pagesNotScanned !== null && pagesMissing !== null;
  const imageCoverageKnown = imagesFound !== null && imagesAnalyzed !== null;
  const skipCoverageKnown = imagesFailed !== null && skippedCount !== null;
  const coverageCountersKnown = pageCoverageKnown && imageCoverageKnown && skipCoverageKnown;
  const coverageStatus = resemble.status !== 'completed' ? 'unavailable'
    : hasIncompleteCoverage ? 'partial'
      : coverageCountersKnown ? 'complete' : 'unknown';
  const coverageLabel = coverageStatus === 'complete' ? 'Độ phủ theo dữ liệu provider: đầy đủ trong phạm vi đã chọn'
    : coverageStatus === 'partial' ? 'Độ phủ chưa đầy đủ; có trang/ảnh bị bỏ qua hoặc chưa được phân tích'
      : coverageStatus === 'unknown' ? 'Provider chưa cung cấp đủ số liệu để xác định độ phủ'
        : 'Detector ảnh nhúng chưa hoàn thành';

  const summary = suspicious
    ? 'Detector phát hiện hình ảnh nhúng có nhãn fake. Hãy đối chiếu ảnh trên trang gốc và nguồn phát hành; đây chưa phải bằng chứng toàn bộ PDF bị làm giả.'
    : needsReview
      ? 'Có tín hiệu cấu trúc hoặc nội dung cần kiểm chứng. Những tín hiệu này có thể xuất hiện trong PDF hợp lệ và không tự chứng minh tài liệu bị làm giả.'
      : 'Chưa ghi nhận tín hiệu nổi bật trong các lớp đã chạy; vẫn chưa đủ căn cứ xác nhận tài liệu là thật hoặc do đúng tổ chức phát hành.';
  const status = suspicious ? 'suspicious' : 'inconclusive';
  const twoEnginesCompleted = resemble.status === 'completed' && claude.status === 'completed';
  return {
    reportId: String(input.reportId || ''),
    scanMode: 'document',
    overallStatus: status,
    overallStatusLabel: suspicious ? 'Có tín hiệu hình ảnh nhúng cần xác minh'
      : needsReview ? 'Có tín hiệu cần kiểm tra thêm'
        : 'Chưa đủ căn cứ xác thực tài liệu',
    summary,
    evidenceCoverage: twoEnginesCompleted
      ? coverageStatus === 'complete' ? 'two_engine_review'
        : coverageStatus === 'partial' ? 'two_engine_partial_scope' : 'partial_review'
      : coverage.length ? 'partial_review' : 'insufficient',
    documentEvidence: {
      coverage: {
        status: coverageStatus,
        label: coverageLabel,
        pageCount,
        pagesSelected: typeof resemble.pagesSelected === 'string' ? resemble.pagesSelected : null,
        pagesSelectedCount: Number.isSafeInteger(resemble.pagesSelectedCount) ? resemble.pagesSelectedCount : null,
        pagesScanned,
        pagesNotScanned,
        pagesMissing,
        imagesFound,
        imagesAnalyzed,
        imagesFailed,
        skippedCount,
        skipped: Array.isArray(resemble.skipped) ? resemble.skipped.slice(0, 100).map((entry) => ({
          page: Number.isInteger(entry?.page) ? entry.page : null,
          index: Number.isInteger(entry?.index) ? entry.index : null,
          reason: typeof entry?.reason === 'string' ? entry.reason.slice(0, 40) : 'unknown',
        })) : [],
      },
      structure: {
        valid: structural.valid === true,
        code: typeof structural.code === 'string' ? structural.code : null,
        sizeBytes: Number.isSafeInteger(structural.sizeBytes) ? structural.sizeBytes : null,
        pageCountEstimate: Number.isSafeInteger(structural.pageCountEstimate) ? structural.pageCountEstimate : null,
        signatureMarker: ['present_not_verified', 'not_found', 'not_checked'].includes(structural.signatureMarker) ? structural.signatureMarker : 'not_checked',
        signatureVerification: 'not_performed',
        signals: localSignals.map((signal) => ({
          code: String(signal?.code || 'UNKNOWN').slice(0, 80),
          severity: ['high', 'medium', 'low'].includes(signal?.severity) ? signal.severity : 'low',
          title: redactSensitiveText(signal?.title, 120),
          explanation: redactSensitiveText(signal?.explanation, 300),
          limitation: redactSensitiveText(signal?.limitation, 300),
        })),
      },
      resemble: {
        status: ['completed', 'failed', 'processing', 'not_configured', 'unavailable'].includes(resemble.status) ? resemble.status : 'unavailable',
        documentState: typeof resemble.documentState === 'string' ? resemble.documentState.slice(0, 24) : 'unknown',
        pageCount,
        pagesSelected: typeof resemble.pagesSelected === 'string' ? resemble.pagesSelected : null,
        pagesScanned,
        pagesNotScanned,
        pagesMissing,
        imagesFound,
        imagesAnalyzed,
        imagesFailed,
        skippedCount,
        skipped: Array.isArray(resemble.skipped) ? resemble.skipped.slice(0, 100) : [],
        fakeCount: reportedFakeCount === null ? (imageFakeCountFromRows || null) : Math.max(reportedFakeCount, imageFakeCountFromRows),
        uncertainCount: Number.isSafeInteger(resemble.uncertainCount) ? resemble.uncertainCount : null,
        realCount: Number.isSafeInteger(resemble.realCount) ? resemble.realCount : null,
        images: normalizedImages.map((image) => ({
          page: Number.isInteger(image?.page) ? image.page : null,
          index: Number.isInteger(image?.index) ? image.index : null,
          label: safeLabel(image?.label),
          score: score(image?.score),
          status: ['completed', 'failed', 'processing', 'unknown'].includes(image?.status) ? image.status : 'unknown',
        })),
      },
      claude: {
        status: ['completed', 'failed', 'not_configured'].includes(claude.status) ? claude.status : 'unavailable',
        model: typeof claude.model === 'string' ? claude.model.slice(0, 120) : null,
        documentType: redactSensitiveText(claude.assessment?.documentType, 100),
        summary: redactSensitiveText(claude.assessment?.summary, 900),
        riskLevel: claudeRisk,
        observations: Array.isArray(claude.assessment?.observations) ? claude.assessment.observations.slice(0, 12).map((observation) => ({
          category: redactSensitiveText(observation?.category, 80),
          severity: ['high', 'medium', 'low'].includes(observation?.severity) ? observation.severity : 'low',
          description: redactSensitiveText(observation?.description, 360),
          page: Number.isInteger(observation?.page) ? observation.page : null,
          needsExternalVerification: observation?.needsExternalVerification !== false,
        })) : [],
        verificationChecks: Array.isArray(claude.assessment?.verificationChecks)
          ? claude.assessment.verificationChecks.slice(0, 10).map((value) => redactSensitiveText(value, 180)).filter(Boolean) : [],
        extractedTextStored: false,
      },
    },
    limitations: [
      'Resemble Detect trên PDF phân tích các hình ảnh đủ điều kiện được nhúng trong tài liệu; không thay thế kiểm tra mọi lớp chữ/vector.',
      'PDF có thể có trang không được chọn, ảnh trùng, ảnh quá nhỏ hoặc ảnh lỗi; cần đọc các số liệu độ phủ trước khi hiểu nhãn detector.',
      'Claude đọc nội dung và tìm mâu thuẫn có thể quan sát, không xác thực chữ ký số hoặc cơ sở dữ liệu của đơn vị phát hành.',
      'Marker chữ ký PDF chỉ được phát hiện theo cấu trúc; chưa xác minh mật mã, chứng thư hoặc chuỗi tin cậy.',
      'Không có kết quả âm tính nào chứng minh tài liệu chính thức, người phát hành hoặc thông tin trong tài liệu là thật.',
      ...(resemble.status !== 'completed' ? ['Detector ảnh nhúng chưa hoàn tất hoặc chưa được cấu hình; báo cáo hiện có độ phủ một phần.'] : []),
    ],
    verificationGuidance: [
      'Đối chiếu mã hồ sơ, hóa đơn hoặc chứng từ với cổng phát hành chính thức của tổ chức liên quan.',
      'Xác minh chữ ký số bằng phần mềm/cơ quan chứng thực phù hợp; không dựa vào marker chữ ký đơn thuần.',
      'Đối chiếu số tiền, ngày tháng và các phép tính với nguồn dữ liệu gốc độc lập.',
    ],
  };
}

