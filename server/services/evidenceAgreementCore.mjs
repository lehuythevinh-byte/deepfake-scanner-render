const finiteScore = (value) => value === null || value === undefined || value === '' ? null
  : Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 1 ? Number(value) : null;
const finiteTime = (value) => value === null || value === undefined || value === '' ? null
  : Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
const scoreBand = (value) => value === null ? 'unavailable' : value >= 0.8 ? 'strong' : value >= 0.5 ? 'review' : 'low';
const nearest = (frames, time, tolerance) => {
  if (time === null) return null;
  let selected = null, delta = Infinity;
  for (const frame of frames) {
    if (frame.timestampSeconds === null) continue;
    const distance = Math.abs(frame.timestampSeconds - time);
    if (distance <= tolerance && distance < delta) { selected = frame; delta = distance; }
  }
  return selected;
};
function relation(detectorReady, claudeReady, detectorSignal, claudeSignal) {
  if (!detectorReady && !claudeReady) return 'insufficient_data';
  if (!detectorReady || !claudeReady) {
    if (detectorSignal) return 'detector_only';
    if (claudeSignal) return 'claude_observation_only';
    return 'partial_data';
  }
  if (detectorSignal && claudeSignal) return 'both_signal';
  if (detectorSignal) return 'detector_only';
  if (claudeSignal) return 'claude_observation_only';
  return 'neither_observed';
}

/** Compares heterogeneous outputs without averaging scores or treating model confidence as detector probability. */
export function buildEvidenceAgreement(options = {}) {
  const detector = options.detector || {};
  const detectorFrames = (Array.isArray(detector.frames) ? detector.frames : []).slice(0, 600)
    .map((frame, index) => ({
      frameIndex: Number.isInteger(Number(frame?.frameIndex)) ? Number(frame.frameIndex) : index,
      timestampSeconds: finiteTime(frame?.timestampSeconds),
      aiGeneratedScore: finiteScore(frame?.aiGeneratedScore),
      deepfakeScore: finiteScore(frame?.deepfakeScore),
    }));
  const claudeFindings = Array.isArray(options.claudeFindings) ? options.claudeFindings : [];
  const claudeReady = Boolean(options.claudeAvailable);
  const detectorReady = detector.status === 'completed' && (
    detectorFrames.length > 0 || finiteScore(detector.aiGeneratedScore) !== null || finiteScore(detector.deepfakeScore) !== null
  );
  const categorySpecs = [
    { key: 'ai_generated', label: 'AI-generated / AI-edited', detectorKeys: ['aiGeneratedScore'], claudeTypes: ['ai_generated_or_ai_edited','ai_generated_portrait'] },
    { key: 'deepfake', label: 'Deepfake / face manipulation', detectorKeys: ['deepfakeScore'], claudeTypes: ['face_swap_or_deepfake'] },
  ];
  const categories = categorySpecs.map((spec) => {
    const rawScores = detectorFrames.length
      ? detectorFrames.map((frame) => Math.max(...spec.detectorKeys.map((key) => frame[key] ?? -1))).filter((score) => score >= 0)
      : spec.detectorKeys.map((key) => finiteScore(detector[key])).filter((score) => score !== null);
    const score = rawScores.length ? Math.max(...rawScores) : null;
    const categoryDetectorReady = detector.status === 'completed' && rawScores.length > 0;
    const band = scoreBand(score);
    const observations = claudeFindings.filter((item) => spec.claudeTypes.includes(item?.type)
      && ['visual_cue','needs_external_verification','suspected'].includes(String(item?.status)));
    const claudeSignal = claudeReady && observations.length > 0;
    const detectorSignal = categoryDetectorReady && score !== null && score >= 0.5;
    return {
      key: spec.key, label: spec.label,
      detector: { status: categoryDetectorReady ? 'completed' : detector.status === 'completed' ? 'score_unavailable' : (detector.status || 'unknown'), maxScore: score, band, frameCount: detectorFrames.length },
      claude: { status: claudeReady ? 'completed' : 'unavailable', observationCount: observations.length,
        observations: observations.slice(0, 6).map((item) => ({
          label: String(item.label || spec.label).slice(0, 100),
          status: String(item.status || 'visual_cue'),
          evidence: String(item.evidence || '').slice(0, 700),
          confidenceLevel: ['low','medium','high'].includes(item.confidenceLevel) ? item.confidenceLevel : 'low',
          evidenceSource: 'claude_visual_review',
        })) },
      relation: relation(categoryDetectorReady, claudeReady, detectorSignal, claudeSignal),
      interpretation: detectorSignal && claudeSignal
        ? 'Hai engine cùng ghi nhận tín hiệu liên quan; đây là đối chiếu chéo, không phải xác nhận độc lập tuyệt đối.'
        : detectorSignal ? 'Sightengine ghi nhận tín hiệu detector nhưng Claude không có quan sát cùng nhóm; cần xem lại mẫu và phạm vi phân tích.'
        : claudeSignal ? 'Claude ghi nhận dấu hiệu thị giác định tính nhưng detector chưa vượt ngưỡng; không chuyển mô tả thành kết luận detector.'
        : categoryDetectorReady && claudeReady ? 'Hai engine không ghi nhận tín hiệu vượt tiêu chí trong dữ liệu hiện có; điều này không chứng minh nội dung là thật.'
        : 'Thiếu đầu ra của ít nhất một engine nên chưa thể so sánh đầy đủ.',
    };
  });
  const duration = finiteTime(options.durationSeconds);
  const tolerance = Number.isFinite(Number(options.matchToleranceSeconds))
    ? Math.max(0, Math.min(3, Number(options.matchToleranceSeconds))) : 0.75;
  const analyses = (Array.isArray(options.claudeFrameAnalyses) ? options.claudeFrameAnalyses : [])
    .slice(0, 30).map((item) => ({ timestampSeconds: finiteTime(item?.timestampSeconds),
      summary: String(item?.summary || '').slice(0, 700), visualChanges: Array.isArray(item?.visualChanges) ? item.visualChanges.slice(0, 6).map((x) => String(x).slice(0, 240)) : [] }))
    .filter((item) => item.timestampSeconds !== null && (item.summary || item.visualChanges.length));
  const timeline = analyses.map((analysis) => {
    const frame = nearest(detectorFrames.filter((item) => item.timestampSeconds !== null
      && (duration === null || item.timestampSeconds <= duration + 0.25)), analysis.timestampSeconds, tolerance);
    const aiBand = scoreBand(frame?.aiGeneratedScore ?? null);
    const deepfakeBand = scoreBand(frame?.deepfakeScore ?? null);
    const anyDetectorSignal = aiBand === 'review' || aiBand === 'strong' || deepfakeBand === 'review' || deepfakeBand === 'strong';
    return {
      timestampSeconds: analysis.timestampSeconds, claude: analysis,
      detector: frame ? { frameIndex: frame.frameIndex, timestampSeconds: frame.timestampSeconds,
        aiGeneratedScore: frame.aiGeneratedScore, deepfakeScore: frame.deepfakeScore,
        aiGeneratedBand: aiBand, deepfakeBand } : null,
      relation: frame ? anyDetectorSignal ? 'detector_and_claude_sample' : 'claude_sample_without_detector_signal'
        : 'no_nearby_detector_frame',
    };
  });
  return {
    version: '1.0', detectorProvider: 'sightengine', contentAnalysisProvider: claudeReady ? 'anthropic' : null,
    thresholds: { sightengineReview: 0.5, sightengineStrong: 0.8, timestampMatchToleranceSeconds: tolerance },
    categories, timeline,
    limitations: [
      'Không cộng, lấy trung bình hoặc quy đổi điểm Claude và Sightengine vì hai đầu ra khác bản chất và thang đo.',
      'Claude cung cấp quan sát thị giác định tính; Sightengine cung cấp điểm detector AI-generated/Deepfake.',
      'Mốc video chỉ được ghép khi timestamp nằm trong ngưỡng sai lệch đã công bố.',
      'Không có tín hiệu không đồng nghĩa nội dung đã được xác thực là thật.',
    ],
  };
}


