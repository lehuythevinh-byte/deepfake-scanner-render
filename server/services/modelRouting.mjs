const COMPLEX_RISK_SIGNAL_GROUPS = [
  /mạo danh|giả danh|nhận là|impersonat|spoof/i,
  /tống tiền|đe dọa|đe doạ|uy hiếp|bắt nạt|phát tán|bôi nhọ|blackmail|extort/i,
  /(?:\bOTP\b)|mã xác thực|mật khẩu|đăng nhập|chiếm quyền|tài khoản bị/i,
  /chuyển tiền|gửi tiền|thanh toán|ngân hàng|ví điện tử|mã giao dịch/i,
  /deepfake|face[\s-]?swap|giả giọng|giọng nói giả|voice clone|video giả|ảnh ghép/i,
  /chuyển (?:sang|qua) (?:zalo|telegram|whatsapp)|video call|gọi video|cuộc gọi|liên hệ qua/i,
];

/**
 * Escalate text-only scans only when at least two independent risk dimensions
 * are present. A single keyword or urgency phrase is not enough.
 */
export function hasMultipleIndependentRiskSignals(value = '') {
  const text = String(value ?? '').normalize('NFC');
  return COMPLEX_RISK_SIGNAL_GROUPS.reduce((count, pattern) => count + Number(pattern.test(text)), 0) >= 2;
}

/**
 * Select the Claude task tier. Images and extracted video frames always use Opus;
 * ordinary text scans use Sonnet unless multiple independent risk dimensions exist.
 */
export function resolveScanClaudeTask({
  hasImage = false,
  mediaType = '',
  scanMode = '',
  evidenceText = '',
} = {}) {
  const normalizedMediaType = String(mediaType ?? '').trim().toLowerCase();
  const normalizedScanMode = String(scanMode ?? '').trim().toLowerCase();

  if (Boolean(hasImage) || normalizedMediaType === 'video' || normalizedScanMode === 'video_frame') {
    return 'image_forensics';
  }
  return hasMultipleIndependentRiskSignals(evidenceText) ? 'complex_case' : 'text_analysis';
}
