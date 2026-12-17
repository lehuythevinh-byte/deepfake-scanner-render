import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Activity,
  Clock3,
  FileSearch,
  Fingerprint,
  Image as ImageIcon,
  Info,
  Link2,
  LockKeyhole,
  MessageSquareWarning,
  ScanEye,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ScanMode, ThreatScanResult, VisualRegionEvidence } from '../types';

type Tone = 'danger' | 'warning' | 'success' | 'info' | 'neutral';

interface VideoSamplePreview {
  timestampSeconds: number;
  previewUrl: string;
}

interface ScanResultReportProps {
  result: ThreatScanResult;
  previewUrl?: string | null;
  fileName?: string | null;
  videoSamples?: VideoSamplePreview[];
  scanDurationSeconds?: number | null;
}

const modeNames: Record<ScanMode, string> = {
  image: 'Ảnh',
  video_frame: 'Video',
  social_post: 'Bài đăng mạng xã hội',
  message_scam: 'Tin nhắn',
  link: 'Liên kết',
};

const toneStyles: Record<Tone, { badge: string; border: string; icon: string; panel: string }> = {
  danger: {
    badge: 'border-rose-400/30 bg-rose-400/10 text-rose-200',
    border: 'border-rose-400/25',
    icon: 'text-rose-300',
    panel: 'from-rose-500/10',
  },
  warning: {
    badge: 'border-amber-300/30 bg-amber-300/10 text-amber-100',
    border: 'border-amber-300/25',
    icon: 'text-amber-200',
    panel: 'from-amber-400/10',
  },
  success: {
    badge: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100',
    border: 'border-emerald-300/25',
    icon: 'text-emerald-200',
    panel: 'from-emerald-400/10',
  },
  info: {
    badge: 'border-cyan-300/30 bg-cyan-300/10 text-cyan-100',
    border: 'border-cyan-300/25',
    icon: 'text-cyan-200',
    panel: 'from-cyan-400/10',
  },
  neutral: {
    badge: 'border-slate-500/40 bg-slate-500/10 text-slate-200',
    border: 'border-slate-600/50',
    icon: 'text-slate-300',
    panel: 'from-slate-500/10',
  },
};

const statusCopy: Record<ThreatScanResult['overallStatus'], { title: string; description: string; tone: Tone; short: string }> = {
  suspicious: {
    title: 'Có dấu hiệu đáng chú ý',
    description: 'Hệ thống ghi nhận một hoặc nhiều tín hiệu cần được kiểm tra. Hãy xem bằng chứng bên dưới và xác minh bằng nguồn độc lập trước khi tin tưởng hoặc chia sẻ.',
    tone: 'danger',
    short: 'Cần cảnh giác',
  },
  inconclusive: {
    title: 'Cần kiểm tra thêm',
    description: 'Kết quả hiện tại chưa đủ căn cứ để đưa ra kết luận chắc chắn. Một số dấu hiệu hoặc dữ liệu còn thiếu cần được đối chiếu thêm.',
    tone: 'warning',
    short: 'Chưa đủ căn cứ',
  },
  no_obvious_anomalies: {
    title: 'Chưa thấy dấu hiệu bất thường rõ ràng',
    description: 'Trong phạm vi kiểm tra hiện tại, hệ thống chưa ghi nhận tín hiệu rõ ràng. Điều này không đảm bảo nội dung chắc chắn là thật hoặc an toàn.',
    tone: 'success',
    short: 'Chưa ghi nhận bất thường',
  },
  insufficient_data: {
    title: 'Chưa đủ dữ liệu để đánh giá',
    description: 'Dữ liệu gửi lên chưa đủ để thực hiện một lượt kiểm tra đáng tin cậy. Hãy bổ sung tệp rõ hơn hoặc cung cấp thêm ngữ cảnh.',
    tone: 'neutral',
    short: 'Thiếu dữ liệu',
  },
};

const textOr = (value: unknown, fallback = ''): string =>
  typeof value === 'string' && value.trim() ? value.trim() : fallback;

const listOrEmpty = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim()) : [];

const dateTime = (value?: string): string => {
  if (!value) return 'Không có thông tin thời gian';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Không có thông tin thời gian' : date.toLocaleString('vi-VN');
};

const confidenceLabel = (value?: string): string => {
  if (value === 'high') return 'Mức tin cậy đánh giá: cao';
  if (value === 'medium') return 'Mức tin cậy đánh giá: trung bình';
  if (value === 'low') return 'Mức tin cậy đánh giá: thấp';
  return 'Chưa có mức đánh giá';
};

const sourceLabel = (value?: string): string => {
  if (value === 'sightengine') return 'Detector Sightengine';
  if (value === 'claude_visual_review') return 'Claude quan sát';
  if (value === 'sightengine+claude_context') return 'Detector kết hợp ngữ cảnh';
  return textOr(value, 'Nguồn phân tích');
};

const providerStatusLabel = (value?: string): string => {
  const status = String(value || '').toLowerCase();
  if (['completed', 'success', 'ok', 'ready'].includes(status)) return 'Đã hoàn tất';
  if (['not_configured', 'unavailable', 'disabled'].includes(status)) return 'Chưa khả dụng';
  if (['error', 'failed', 'failure', 'timeout'].includes(status)) return 'Không hoàn tất';
  if (['pending', 'processing', 'running'].includes(status)) return 'Đang xử lý';
  return textOr(value, 'Không có thông tin');
};

const Section: React.FC<{
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  tone?: Tone;
  id?: string;
}> = ({ title, subtitle, icon, children, tone = 'info', id }) => (
  <section id={id} className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#101c30]/85 shadow-[0_16px_44px_rgba(0,0,0,0.16)]">
    <div className="flex items-start gap-3 border-b border-white/5 px-4 py-4 sm:px-5">
      <span className={'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ' + toneStyles[tone].badge}>
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-bold tracking-wide text-white sm:text-[15px]">{title}</h3>
        {subtitle && <p className="mt-1 text-[11px] leading-relaxed text-slate-400 sm:text-xs">{subtitle}</p>}
      </div>
    </div>
    <div className="space-y-4 p-4 sm:p-5">{children}</div>
  </section>
);

const Pill: React.FC<{ children: React.ReactNode; tone?: Tone }> = ({ children, tone = 'info' }) => (
  <span className={'inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-4 ' + toneStyles[tone].badge}>
    {children}
  </span>
);

const EmptyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl border border-dashed border-slate-700 bg-slate-900/35 px-3 py-3 text-xs leading-relaxed text-slate-400">{children}</p>
);

function regionTone(region: VisualRegionEvidence): Tone {
  if (region.confidenceLevel === 'high') return 'warning';
  if (region.confidenceLevel === 'medium') return 'info';
  return 'neutral';
}

function regionTypeLabel(value: string): string {
  const labels: Record<string, string> = {
    face: 'Khuôn mặt',
    object: 'Đối tượng',
    text: 'Vùng chữ',
    background: 'Phông nền',
    edit_boundary: 'Ranh giới chỉnh sửa',
    document_area: 'Khu vực tài liệu',
    other: 'Khu vực khác',
  };
  return labels[value] || 'Khu vực quan sát';
}

function riskTypeLabel(value: string): string {
  const labels: Record<string, string> = {
    bullying: 'Bắt nạt trên mạng',
    blackmail: 'Đe dọa hoặc tống tiền',
    privacy_breach: 'Xâm phạm quyền riêng tư',
    financial_loss: 'Nguy cơ mất tiền',
    psychological_pressure: 'Gây áp lực tâm lý',
    misinformation: 'Thông tin chưa được kiểm chứng',
  };
  return labels[value] || value;
}

function scenarioLabel(code: string): string | null {
  const value = code.toUpperCase();
  if (value.includes('OTP')) return 'Yêu cầu cung cấp mã OTP';
  if (value.includes('FACE_SWAP') || value.includes('DEEPFAKE')) return 'Nghi vấn giả mạo hình ảnh';
  if (value.includes('CELEB') || value.includes('IMPERSONATION')) return 'Dấu hiệu giả danh';
  if (value.includes('PHISH') || value.includes('LINK')) return 'Liên kết đáng ngờ';
  if (value.includes('MONEY') || value.includes('TRANSFER') || value.includes('SCAM')) return 'Dấu hiệu lừa đảo';
  if (value.includes('BULLY')) return 'Nguy cơ bắt nạt trên mạng';
  return null;
}

function findingTone(status: string): Tone {
  if (status === 'suspected' || status === 'mismatch' || status === 'detected') return 'warning';
  if (status === 'not_observed' || status === 'verified') return 'success';
  if (status === 'visual_cue') return 'info';
  return 'neutral';
}

function findingStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    suspected: 'Có tín hiệu cần chú ý',
    visual_cue: 'Có chi tiết cần xem xét',
    needs_external_verification: 'Cần xác minh thêm',
    not_observed: 'Chưa ghi nhận',
    detected: 'Đã ghi nhận',
    needs_verification: 'Cần kiểm tra thêm',
    verified: 'Đã đối chiếu',
    mismatch: 'Có điểm chưa khớp',
    computed: 'Đã tính toán',
    not_checkable: 'Chưa thể đối chiếu',
  };
  return labels[status] || 'Thông tin tham khảo';
}

const ScanResultReport: React.FC<ScanResultReportProps> = ({
  result,
  previewUrl,
  fileName,
  videoSamples = [],
  scanDurationSeconds,
}) => {
  const context = result.contextAnalysis;
  const content = result.imageContentAnalysis;
  const status = statusCopy[result.overallStatus] || statusCopy.inconclusive;
  const visualRegions = (content?.visualRegions || []).filter((region) =>
    Number.isFinite(region.x) && Number.isFinite(region.y) &&
    Number.isFinite(region.width) && Number.isFinite(region.height) &&
    region.width > 0 && region.height > 0
  );
  const videoFrames = result.videoEvidence?.sightengineFrames || [];
  const signalCards: Array<{ title: string; evidence: string; detail?: string; tone: Tone; source?: string }> = [];

  (result.mediaAuthenticityFindings || []).forEach((finding) => {
    if (finding.status === 'not_observed') return;
    signalCards.push({
      title: textOr(finding.label, 'Dấu hiệu liên quan đến tính xác thực'),
      evidence: textOr(finding.evidence, 'Không có mô tả bằng chứng cụ thể.'),
      detail: textOr(finding.caveat, finding.affectedArea ? 'Khu vực: ' + finding.affectedArea : ''),
      tone: findingTone(finding.status),
      source: sourceLabel(finding.evidenceSource),
    });
  });

  (result.imageAuthenticity?.observations || []).forEach((observation) => {
    signalCards.push({
      title: textOr(observation.category, 'Dấu hiệu hình ảnh'),
      evidence: textOr(observation.observation, 'Không có mô tả chi tiết.'),
      tone: observation.severity === 'high' ? 'warning' : 'info',
      source: 'Phân tích hình ảnh',
    });
  });

  (context?.inconsistencies || []).forEach((item) => {
    signalCards.push({
      title: textOr(item.title, 'Điểm thông tin chưa nhất quán'),
      evidence: textOr(item.evidence, 'Chưa có mô tả bằng chứng.'),
      detail: textOr(item.whyItMatters),
      tone: item.severity === 'high' ? 'warning' : 'info',
      source: 'Đối chiếu ngữ cảnh',
    });
  });

  (content?.additionalDetections || []).forEach((item) => {
    if (item.status === 'not_observed') return;
    signalCards.push({
      title: textOr(item.category, 'Phát hiện bổ sung'),
      evidence: textOr(item.evidence, textOr(item.explanation, 'Có chi tiết cần kiểm tra thêm.')),
      detail: textOr(item.recommendation),
      tone: findingTone(item.status),
      source: 'Phân tích nội dung',
    });
  });

  (result.documentIntegrityChecks || []).forEach((item) => {
    if (item.status === 'not_observed') return;
    signalCards.push({
      title: textOr(item.title, 'Kiểm tra tài liệu'),
      evidence: textOr(item.evidence, 'Chưa có bằng chứng mô tả cụ thể.'),
      detail: textOr(item.limitation, item.nextStep),
      tone: findingTone(item.status),
      source: 'Kiểm tra tính toàn vẹn',
    });
  });

  if (result.scamRisks.detected) {
    signalCards.push({
      title: textOr(result.scamRisks.title, 'Dấu hiệu có thể liên quan đến lừa đảo'),
      evidence: textOr(result.scamRisks.explanation, result.scamRisks.deceptiveTactics.slice(0, 2).join(' · ')),
      detail: result.scamRisks.exactQuotes.slice(0, 2).join(' · '),
      tone: result.scamRisks.riskLevel === 'high' ? 'danger' : 'warning',
      source: 'Phân tích nội dung và ngữ cảnh',
    });
  }

  if (result.impersonationRisks.detected) {
    signalCards.push({
      title: 'Dấu hiệu giả danh người khác',
      evidence: textOr(result.impersonationRisks.explanation, result.impersonationRisks.suspiciousIndicators.slice(0, 2).join(' · ')),
      detail: result.impersonationRisks.accountVerificationNeeds.slice(0, 2).join(' · '),
      tone: result.impersonationRisks.riskLevel === 'high' ? 'danger' : 'warning',
      source: 'Phân tích ngữ cảnh',
    });
  }

  if (result.youthRisks.detected) {
    signalCards.push({
      title: 'Rủi ro đối với an toàn cá nhân',
      evidence: textOr(result.youthRisks.studentGuidance, result.youthRisks.riskTypes.map(riskTypeLabel).join(' · ')),
      detail: textOr(result.youthRisks.emergencyNotice),
      tone: result.youthRisks.riskLevel === 'high' ? 'danger' : 'warning',
      source: 'Đánh giá an toàn học sinh',
    });
  }

  const uniqueSignals = signalCards.filter((item, index, all) =>
    all.findIndex((candidate) => candidate.title === item.title && candidate.evidence === item.evidence) === index
  );

  const contextRisk = context?.riskAssessment;
  const hasMediaAnalysis = result.scanMode === 'image' || result.scanMode === 'video_frame' || Boolean(result.providerComparison || result.mediaAuthenticityFindings?.length || result.documentIntegrityChecks?.length || previewUrl);
  const contextRiskLabels: Record<string, { label: string; tone: Tone; description: string }> = {
    none: { label: 'Chưa ghi nhận rủi ro rõ ràng', tone: 'success', description: 'Phân tích ngữ cảnh chưa ghi nhận dấu hiệu rủi ro nổi bật.' },
    low: { label: 'Rủi ro ở mức thấp', tone: 'info', description: 'Có một vài điểm nên lưu ý, nhưng hiện chưa thấy dấu hiệu nghiêm trọng.' },
    medium: { label: 'Cần thận trọng', tone: 'warning', description: 'Một số nội dung cần được xác minh trước khi bạn làm theo hoặc chia sẻ.' },
    high: { label: 'Rủi ro cao', tone: 'danger', description: 'Có dấu hiệu đáng lo ngại. Không thực hiện yêu cầu liên quan cho đến khi xác minh độc lập.' },
    unverified: { label: 'Chưa thể xác minh', tone: 'neutral', description: 'Chưa có đủ thông tin độc lập để đánh giá mức rủi ro.' },
  };
  const contextRiskCopy = contextRisk ? (contextRiskLabels[contextRisk.level] || contextRiskLabels.unverified) : null;

  const steps = [
    { title: 'Dừng lại', text: textOr(result.actionGuidance?.step1Stop, 'Tạm dừng chia sẻ, nhấn liên kết hoặc thực hiện yêu cầu đáng ngờ.'), tone: 'warning' as Tone },
    { title: 'Kiểm chứng', text: listOrEmpty(result.actionGuidance?.step2Verify).join(' · ') || 'Đối chiếu thông tin với nguồn chính thức hoặc liên hệ người liên quan qua kênh đã biết.', tone: 'info' as Tone },
    { title: 'Bảo vệ', text: listOrEmpty(result.actionGuidance?.step3Protect).join(' · ') || 'Không cung cấp mật khẩu, mã OTP, thông tin cá nhân hoặc chuyển tiền khi chưa xác minh.', tone: 'success' as Tone },
    { title: 'Nhờ hỗ trợ', text: listOrEmpty(result.actionGuidance?.step4GetHelp).join(' · ') || 'Trao đổi với cha mẹ, giáo viên hoặc người lớn đáng tin cậy khi gặp tình huống đáng lo ngại.', tone: 'danger' as Tone },
  ];

  const modeName = modeNames[result.scanMode] || 'Nội dung số';
  const summary = textOr(context?.executiveSummary, textOr(content?.description, textOr(result.summary, 'Chưa có phần tóm tắt cho lượt kiểm tra này.')));
  const engineName = result.engineUsed === 'anthropic' ? 'Claude' : result.engineUsed === 'heuristic' ? 'Quy tắc dự phòng' : textOr(result.engineUsed, 'Không có thông tin');
  const duration = typeof scanDurationSeconds === 'number' && Number.isFinite(scanDurationSeconds)
    ? scanDurationSeconds
    : typeof result.processingDurationMs === 'number' ? result.processingDurationMs / 1000 : null;

  // Chỉ hiển thị phần trăm thật do detector trả về; không tạo điểm rủi ro tổng thể giả.
  const detector = result.providerComparison?.sightengine;
  const readScore = (value: unknown): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : null;
  };
  const aiGeneratedScore = readScore(detector?.aiGeneratedScore ?? detector?.summary?.aiGenerated?.max);
  const deepfakeScore = readScore(detector?.deepfakeScore ?? detector?.summary?.deepfake?.max);
  const reviewThreshold = Number.isFinite(Number(detector?.reviewThreshold)) ? Number(detector.reviewThreshold) : 0.5;
  const strongThreshold = Number.isFinite(Number(detector?.strongThreshold)) ? Number(detector.strongThreshold) : 0.8;
  const scoreExplanation = (score: number): { label: string; explanation: string; tone: Tone } => {
    if (score >= strongThreshold) return {
      label: 'Tín hiệu mạnh',
      explanation: 'Điểm detector nằm trong vùng tín hiệu mạnh. Cần đối chiếu tệp gốc và nguồn đăng; đây vẫn không phải kết luận chắc chắn nội dung giả.',
      tone: 'danger',
    };
    if (score >= reviewThreshold) return {
      label: 'Cần kiểm chứng',
      explanation: 'Điểm detector đã đạt ngưỡng rà soát. Hãy kiểm tra thêm bằng nguồn độc lập trước khi tin tưởng hoặc chia sẻ.',
      tone: 'warning',
    };
    return {
      label: 'Dưới ngưỡng rà soát',
      explanation: 'Detector chưa ghi nhận tín hiệu vượt ngưỡng rà soát ở mục này. Điểm thấp không chứng minh nội dung là thật.',
      tone: 'success',
    };
  };
  const detectorMetricItems = [
    ...(aiGeneratedScore === null ? [] : [{ key: 'ai', metricLabel: 'Tín hiệu ảnh/video tạo sinh bằng AI', score: aiGeneratedScore, ...scoreExplanation(aiGeneratedScore) }]),
    ...(deepfakeScore === null ? [] : [{ key: 'deepfake', metricLabel: 'Tín hiệu Deepfake / thay đổi khuôn mặt', score: deepfakeScore, ...scoreExplanation(deepfakeScore) }]),
  ];
  const sampledFrameCount = Number(detector?.summary?.sampledFrames ?? detector?.frames?.length ?? result.videoEvidence?.sightengineFrames?.length ?? 0);
  const reviewFrameCount = Number(detector?.summary?.reviewFramesCount ?? 0);
  const reviewCoveragePercent = Number.isFinite(Number(detector?.summary?.reviewCoveragePercent))
    ? Number(detector.summary.reviewCoveragePercent)
    : sampledFrameCount > 0 ? (reviewFrameCount / sampledFrameCount) * 100 : null;

  const executiveRisks: Array<{ title: string; text: string; tone: Tone; level: string }> = [];
  if (contextRiskCopy && contextRisk && contextRisk.level !== 'none') {
    executiveRisks.push({
      title: 'Rủi ro trong ngữ cảnh',
      text: textOr(contextRisk.rationale, contextRiskCopy.description),
      tone: contextRiskCopy.tone,
      level: contextRiskCopy.label,
    });
  }
  if (result.scamRisks.detected) {
    executiveRisks.push({
      title: 'Dấu hiệu lừa đảo',
      text: textOr(result.scamRisks.explanation, result.scamRisks.deceptiveTactics.slice(0, 2).join(' · ') || 'Nội dung có chi tiết cần kiểm tra trước khi làm theo.'),
      tone: result.scamRisks.riskLevel === 'high' ? 'danger' : 'warning',
      level: result.scamRisks.riskLevel === 'high' ? 'Cao' : result.scamRisks.riskLevel === 'medium' ? 'Trung bình' : 'Thấp',
    });
  }
  if (result.impersonationRisks.detected) {
    executiveRisks.push({
      title: 'Dấu hiệu giả danh',
      text: textOr(result.impersonationRisks.explanation, [...result.impersonationRisks.suspiciousIndicators, ...result.impersonationRisks.accountVerificationNeeds].slice(0, 2).join(' · ') || 'Cần xác minh danh tính qua kênh liên lạc đã biết.'),
      tone: result.impersonationRisks.riskLevel === 'high' ? 'danger' : 'warning',
      level: result.impersonationRisks.riskLevel === 'high' ? 'Cao' : result.impersonationRisks.riskLevel === 'medium' ? 'Trung bình' : 'Thấp',
    });
  }
  if (result.youthRisks.detected) {
    executiveRisks.push({
      title: 'An toàn cá nhân và quyền riêng tư',
      text: textOr(result.youthRisks.studentGuidance, result.youthRisks.riskTypes.map(riskTypeLabel).join(' · ') || 'Có nội dung cần được người lớn đáng tin cậy hỗ trợ kiểm tra.'),
      tone: result.youthRisks.riskLevel === 'high' ? 'danger' : 'warning',
      level: result.youthRisks.riskLevel === 'high' ? 'Cao' : result.youthRisks.riskLevel === 'medium' ? 'Trung bình' : 'Thấp',
    });
  }
  if (content?.privacyExposure?.detected) {
    executiveRisks.push({
      title: 'Thông tin cá nhân xuất hiện trong nội dung',
      text: textOr(content.privacyExposure.note, content.privacyExposure.categories.join(' · ') || 'Hãy che thông tin riêng tư trước khi chia sẻ hình ảnh hoặc tài liệu.'),
      tone: 'warning',
      level: 'Cần lưu ý',
    });
  }
  const executiveEvidence = uniqueSignals.slice(0, 4);
  const executiveFacts = (context?.keyFacts || []).slice(0, 4);
  const executiveActions = steps;
  const keyQuote = result.scamRisks.exactQuotes?.find((quote) => typeof quote === 'string' && quote.trim());
  const executiveLimit = result.scanMode === 'video_frame'
    ? 'Video chỉ được đánh giá qua những khung hình đã lấy mẫu; kết quả không đại diện cho mọi khoảnh khắc trong video.'
    : 'Kết quả AI là công cụ sàng lọc. Điểm thấp hoặc chưa phát hiện bất thường không chứng minh nội dung là thật.';

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <header className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-[linear-gradient(125deg,#12243a_0%,#0b1728_52%,#101d32_100%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-cyan-200 sm:text-xs">
              <ShieldCheck className="h-4 w-4" />
              DIGITAL SAFETY INSIGHT
            </div>
            <Pill tone="info">KẾT QUẢ KIỂM TRA</Pill>
          </div>
          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={status.tone}>{status.short}</Pill>
                <span className="text-[10px] text-slate-400">{modeName}</span>
              </div>
              <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">{status.title}</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">{status.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:min-w-[300px]">
              <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400"><FileSearch className="h-3.5 w-3.5"/> Dấu hiệu</span>
                <p className="mt-2 text-2xl font-bold tabular-nums text-white">{uniqueSignals.length}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">Mục cần xem xét</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400"><Clock3 className="h-3.5 w-3.5"/> Thời gian</span>
                <p className="mt-2 text-2xl font-bold tabular-nums text-white">{duration !== null ? duration.toFixed(1) + 's' : '—'}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">Thời gian xử lý</p>
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[10px] text-slate-400">
            {result.reportId && <span>Mã lượt kiểm tra: <strong className="font-mono text-slate-200">{result.reportId}</strong></span>}
            {fileName && <span className="max-w-full truncate">Tệp: <strong className="text-slate-200">{fileName}</strong></span>}
            <span>Thời điểm: <strong className="text-slate-200">{dateTime(result.analyzedAt)}</strong></span>
            <span>Công cụ: <strong className="text-slate-200">{engineName}</strong></span>
          </div>
        </div>
      </header>

      {result.isHeuristicNotice && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0"/>
          <div>
            <p className="text-sm font-bold">AI chưa hoàn tất lượt phân tích này</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/80">Kết quả hiện có chỉ dựa trên quy tắc dự phòng. Đây chưa phải kết quả phân tích AI hoặc giám định hình ảnh; không dùng trạng thái này để kết luận nội dung thật hay giả.</p>
          </div>
        </div>
      )}

      {/* Bản kết luận tổng hợp: hiển thị toàn bộ ý chính ngay đầu báo cáo. */}
      <section className="overflow-hidden rounded-3xl border border-cyan-300/25 bg-[linear-gradient(145deg,#10243a_0%,#0d1a2b_54%,#111f35_100%)] shadow-[0_22px_60px_rgba(0,0,0,0.22)]">
        <div className="border-b border-white/10 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-cyan-100">
              <Activity className="h-4 w-4"/>
              KẾT LUẬN TỔNG HỢP — ĐỌC NHANH
            </div>
            <Pill tone={status.tone}>Kết quả: {status.short}</Pill>
          </div>
          <p className="mt-2 max-w-4xl text-xs leading-relaxed text-slate-300">
            Phần này gom kết luận, rủi ro, số liệu, bằng chứng và việc nên làm từ toàn bộ lượt quét. Bạn không cần mở từng mục bên dưới để nắm kết quả quan trọng.
          </p>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          <div className="grid gap-3 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">1. Kết luận chính</p>
              <h3 className="mt-2 text-lg font-extrabold text-white">{status.title}</h3>
              <p className="mt-2 text-xs leading-6 text-slate-300">{status.description}</p>
              <div className="mt-3 rounded-xl border border-white/5 bg-white/[0.035] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nội dung được phân tích</p>
                <p className="mt-1 text-xs leading-6 text-slate-200">{summary}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">2. Các rủi ro được ghi nhận</p>
              {contextRiskCopy && contextRisk && contextRisk.level !== 'none' && (
                <div className="mb-2 rounded-xl border border-white/5 bg-white/[0.035] p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">Đánh giá rủi ro theo ngữ cảnh</p>
                    <Pill tone={contextRiskCopy.tone}>{contextRiskCopy.label}</Pill>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{textOr(contextRisk.rationale, contextRiskCopy.description)}</p>
                </div>
              )}
              {executiveRisks.length > 0 ? (
                <div className="space-y-2">
                  {executiveRisks.slice(0, 5).map((risk, index) => (
                    <div key={risk.title + index} className="rounded-xl border border-white/5 bg-white/[0.035] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-white">{risk.title}</p>
                        <Pill tone={risk.tone}>{risk.level}</Pill>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{risk.text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-6 text-slate-300">Trong dữ liệu hiện tại chưa ghi nhận nhóm rủi ro cụ thể. Điều này không đồng nghĩa nội dung đã được xác minh an toàn.</p>
              )}
            </div>
          </div>

          {(result.scanMode === 'image' || result.scanMode === 'video_frame' || detectorMetricItems.length > 0) && (
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">3. Số liệu kiểm tra ảnh / video</p>
                <span className="text-[9px] text-slate-500">Nguồn: Sightengine</span>
              </div>
              {detectorMetricItems.length > 0 ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {detectorMetricItems.map((metric) => (
                    <div key={metric.key} className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="max-w-[75%] text-xs font-bold leading-relaxed text-white">{metric.metricLabel}</p>
                        <Pill tone={metric.tone}>{metric.key === 'ai' ? 'AI-generated' : 'Deepfake'}</Pill>
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-2">
                        <p className="text-3xl font-extrabold tabular-nums text-white">{Math.round(metric.score * 100)}<span className="text-base text-slate-400">%</span></p>
                        <Pill tone={metric.tone}>{metric.label}</Pill>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700/80">
                        <div className={'h-full rounded-full ' + (metric.tone === 'danger' ? 'bg-rose-300' : metric.tone === 'warning' ? 'bg-amber-300' : 'bg-emerald-300')} style={{ width: (metric.score * 100) + '%' }}/>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{metric.explanation}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-slate-300">Lượt quét này không có điểm detector hợp lệ. Hệ thống không tự điền 0% vì thiếu dữ liệu không đồng nghĩa không có rủi ro.</p>
              )}
              {result.scanMode === 'video_frame' && sampledFrameCount > 0 && (
                <div className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/55 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">Phạm vi video đã lấy mẫu</p>
                    <Pill tone="info">{sampledFrameCount} khung hình</Pill>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {reviewFrameCount > 0
                      ? reviewFrameCount + '/' + sampledFrameCount + ' khung hình có ít nhất một điểm detector đạt ngưỡng rà soát' + (reviewCoveragePercent !== null ? ' (' + reviewCoveragePercent.toFixed(1) + '%).' : '.')
                      : 'Không có khung hình đã lấy mẫu vượt ngưỡng rà soát trong dữ liệu detector.'}
                    {' '}Đây là kết quả trên các khung hình đã lấy mẫu, không đại diện cho toàn bộ video.
                  </p>
                </div>
              )}
              <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
                Cách đọc số liệu: từ {Math.round(reviewThreshold * 100)}% là ngưỡng cần kiểm chứng; từ {Math.round(strongThreshold * 100)}% là tín hiệu mạnh theo detector. Đây là điểm confidence của công cụ, không phải xác suất nội dung giả và không phải điểm rủi ro tổng thể.
              </p>
            </div>
          )}

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">4. Bằng chứng và dấu hiệu quan trọng</p>
              {executiveEvidence.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {executiveEvidence.map((item, index) => (
                    <div key={index} className="border-l-2 border-cyan-300/60 pl-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-white">{item.title}</p>
                        <Pill tone={item.tone}>{item.tone === 'danger' ? 'Cảnh báo' : item.tone === 'warning' ? 'Cần chú ý' : item.tone === 'success' ? 'Chưa ghi nhận' : 'Tham khảo'}</Pill>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{item.evidence}</p>
                      {item.detail && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{item.detail}</p>}
                      {item.source && <p className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Căn cứ: {item.source}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-slate-300">Chưa có dấu hiệu cụ thể có thể trích dẫn từ kết quả này. Điều đó không chứng minh nội dung chắc chắn an toàn.</p>
              )}
              {keyQuote && (
                <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/5 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Câu chữ cần chú ý</p>
                  <p className="mt-1 text-xs italic leading-relaxed text-slate-200">“{keyQuote}”</p>
                </div>
              )}
              {result.sourcesAndEvidence?.analyzedLinks?.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/5 p-3">
                  <p className="text-[10px] font-bold text-amber-100">Liên kết cần kiểm tra</p>
                  {result.sourcesAndEvidence.analyzedLinks.slice(0, 2).map((link, index) => <p key={index} className="mt-1 break-all text-[10px] text-slate-300">{link.url} — {link.warning}</p>)}
                  <p className="mt-1 text-[9px] text-slate-500">Hệ thống chỉ phân tích chuỗi liên kết, không xác minh trang đích.</p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">5. Việc bạn nên làm ngay</p>
              <div className="mt-3 space-y-3">
                {executiveActions.map((step, index) => (
                  <div key={step.title} className="flex gap-3">
                    <span className={'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[11px] font-extrabold ' + toneStyles[step.tone].badge}>{index + 1}</span>
                    <div>
                      <p className="text-xs font-bold text-white">{step.title}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {executiveFacts.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">Thông tin cụ thể được trích xuất</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {executiveFacts.map((fact, index) => (
                  <div key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/55 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] text-slate-400">{fact.label}</p>
                      <Pill tone={fact.sourceType === 'visible' ? 'success' : fact.sourceType === 'inferred' ? 'warning' : 'neutral'}>{fact.sourceType === 'visible' ? 'Có trong dữ liệu' : fact.sourceType === 'inferred' ? 'AI suy luận' : 'Chưa rõ'}</Pill>
                    </div>
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-white">{fact.value}</p>
                    {fact.evidence && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{fact.evidence}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-amber-300/15 bg-amber-400/5 p-3 text-[10px] leading-relaxed text-amber-100/80">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0"/>
            <span><strong className="text-amber-100">Giới hạn cần nhớ:</strong> {executiveLimit} Không chia sẻ OTP, mật khẩu hoặc chuyển tiền chỉ dựa trên nội dung chưa được xác minh.</span>
          </div>
        </div>
      </section>

      <Section title="Tóm tắt nội dung" subtitle="Hệ thống đã nhận diện và diễn giải nội dung nào?" icon={<ScanEye className="h-4 w-4"/>}>
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            {(context?.title || content?.contentType || context?.primaryTopic) && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-200">Chủ đề nhận diện</p>
                <p className="mt-1 text-base font-bold text-white">{textOr(context?.title, textOr(context?.primaryTopic, textOr(content?.contentType, modeName)))}</p>
                {context?.contentCategory && <p className="mt-1 text-xs text-slate-400">{context.contentCategory}</p>}
              </div>
            )}
            <p className="text-sm leading-7 text-slate-200">{summary}</p>
            {context?.userQuestionAnswer && (
              <div className="rounded-xl border border-blue-400/20 bg-blue-400/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Trả lời ngữ cảnh bạn cung cấp</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">{context.userQuestionAnswer}</p>
              </div>
            )}
            {content?.sceneContext && <p className="text-xs leading-relaxed text-slate-400"><strong className="text-slate-300">Bối cảnh quan sát:</strong> {content.sceneContext}</p>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <span className="text-[10px] text-slate-500">Loại nội dung</span>
              <p className="mt-1 text-sm font-semibold text-slate-100">{textOr(content?.contentType, modeName)}</p>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <span className="text-[10px] text-slate-500">Mức bao phủ bằng chứng</span>
              <p className="mt-1 text-sm font-semibold text-slate-100">
                {result.evidenceReport?.evidenceCoverage === 'two_engine_review' ? 'Hai nguồn phân tích' : result.evidenceReport?.evidenceCoverage === 'partial_review' ? 'Một phần phân tích' : result.evidenceReport?.evidenceCoverage === 'insufficient' ? 'Chưa đủ bằng chứng' : 'Theo dữ liệu hiện có'}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <p className="text-[10px] text-slate-500">Thông tin nhận diện</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">{(content?.objectsAndEntities || []).slice(0, 5).join(' · ') || 'Không có danh sách đối tượng riêng trong kết quả.'}</p>
            </div>
          </div>
        </div>
        {(context?.keyFacts?.length || 0) > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-200">Thông tin được trích xuất</h4>
              <span className="text-[10px] text-slate-500">{context?.keyFacts?.length} mục</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {context?.keyFacts?.slice(0, 8).map((fact, index) => (
                <div key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] text-slate-400">{fact.label}</p>
                    <Pill tone={fact.sourceType === 'visible' ? 'success' : fact.sourceType === 'inferred' ? 'warning' : 'neutral'}>{fact.sourceType === 'visible' ? 'Có trong dữ liệu' : fact.sourceType === 'inferred' ? 'AI suy luận' : 'Chưa rõ'}</Pill>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-white">{fact.value}</p>
                  {fact.evidence && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{fact.evidence}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Những dấu hiệu cần chú ý" subtitle="Mỗi mục đều có căn cứ, nguồn phân tích và giới hạn riêng." icon={<AlertTriangle className="h-4 w-4"/>} tone={uniqueSignals.some((item) => item.tone === 'danger' || item.tone === 'warning') ? 'warning' : 'info'}>
        {uniqueSignals.length > 0 ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {uniqueSignals.slice(0, 10).map((item, index) => (
              <article key={index} className={'rounded-xl border bg-gradient-to-br to-transparent p-3.5 ' + toneStyles[item.tone].border + ' ' + toneStyles[item.tone].panel}>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold leading-relaxed text-white">{item.title}</h4>
                  <Pill tone={item.tone}>{item.tone === 'danger' ? 'Cảnh báo' : item.tone === 'warning' ? 'Cần chú ý' : item.tone === 'success' ? 'Chưa ghi nhận' : 'Tham khảo'}</Pill>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">{item.evidence}</p>
                {item.detail && <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{item.detail}</p>}
                {item.source && <p className="mt-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Nguồn: {item.source}</p>}
              </article>
            ))}
          </div>
        ) : (
          <EmptyNote>Chưa có dấu hiệu cụ thể được ghi nhận trong dữ liệu trả về. Điều này không đồng nghĩa nội dung đã được xác minh là thật.</EmptyNote>
        )}
        {uniqueSignals.length > 10 && <p className="text-[10px] text-slate-500">Đang hiển thị 10 trên {uniqueSignals.length} dấu hiệu nổi bật. Các dữ liệu chi tiết khác nằm trong những mục bên dưới.</p>}
        {result.matchedScenarioCodes?.length > 0 && (
          <div className="border-t border-white/5 pt-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Nhóm tình huống liên quan</p>
            <div className="flex flex-wrap gap-2">
              {[...new Set(result.matchedScenarioCodes.map(scenarioLabel).filter((item): item is string => Boolean(item)))].map((label) => <Pill key={label} tone="warning">{label}</Pill>)}
            </div>
          </div>
        )}
      </Section>

      {hasMediaAnalysis && (
        <Section title="Kiểm tra hình ảnh và dấu hiệu chỉnh sửa" subtitle="Kết quả detector và nhận định AI được trình bày riêng, không thay thế việc xác minh tệp gốc." icon={<ImageIcon className="h-4 w-4"/>}>
          {previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#080f1b]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-3 py-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">Tệp được kiểm tra</span>
                {fileName && <span className="max-w-[70%] truncate text-[10px] text-slate-500">{fileName}</span>}
              </div>
              <div className="p-3 text-center">
                <div className="relative inline-block max-w-full overflow-hidden rounded-xl">
                  <img src={previewUrl} alt="Nội dung đã gửi để kiểm tra" className="block max-h-[520px] max-w-full object-contain" />
                  {visualRegions.slice(0, 12).map((region) => (
                    <div key={region.id} title={region.label + ': ' + region.observation} className="pointer-events-none absolute rounded-sm border-2 border-cyan-300/90 bg-cyan-300/10 shadow-[0_0_14px_rgba(85,221,242,0.25)]" style={{ left: (region.x / 10) + '%', top: (region.y / 10) + '%', width: (region.width / 10) + '%', height: (region.height / 10) + '%' }}>
                      <span className="absolute -top-5 left-0 max-w-[130px] truncate rounded bg-[#07111f]/90 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-100">{region.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              {visualRegions.length > 0 && <div className="border-t border-white/5 px-3 py-2 text-[10px] text-slate-500">Khung đánh dấu là vùng quan sát ước lượng do AI cung cấp, không phải phép đo pháp chứng. Hãy xem mô tả từng vùng bên dưới.</div>}
            </div>
          )}

          {result.imageAuthenticity && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/45 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tình trạng kiểm tra hình ảnh</p>
                <p className="mt-1 text-sm font-bold text-white">{textOr(result.imageAuthenticity.statusLabel, findingStatusLabel(result.imageAuthenticity.status))}</p>
                <p className="mt-1 text-[10px] text-slate-400">{confidenceLabel(result.imageAuthenticity.confidenceLevel)}</p>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/45 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Detector và AI</p>
                <p className="mt-1 text-sm font-bold text-white">{result.providerComparison ? 'Có đối chiếu công cụ phân tích' : 'Theo kết quả hiện có'}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{textOr(result.providerComparison?.label, 'Không có thông tin so sánh bổ sung.')}</p>
              </div>
            </div>
          )}

          {result.providerComparison && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">Sightengine</p>
                <p className="mt-1 text-xs font-semibold text-white">{providerStatusLabel(result.providerComparison.sightengine?.status)}</p>
                {typeof result.providerComparison.sightengine?.aiGeneratedScore === 'number' && <p className="mt-1 text-xs text-slate-300">Tín hiệu AI tạo sinh: <strong className="text-white">{Math.round(result.providerComparison.sightengine.aiGeneratedScore * 100)}%</strong></p>}
                {typeof result.providerComparison.sightengine?.deepfakeScore === 'number' && <p className="mt-1 text-xs text-slate-300">Tín hiệu Deepfake: <strong className="text-white">{Math.round(result.providerComparison.sightengine.deepfakeScore * 100)}%</strong></p>}
                <p className="mt-2 text-[10px] leading-relaxed text-slate-400">Đây là điểm confidence do detector trả về, không phải xác suất chắc chắn rằng nội dung là giả.</p>
              </div>
              <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-200">Claude</p>
                <p className="mt-1 text-xs font-semibold text-white">{providerStatusLabel(result.providerComparison.claude?.status)}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{textOr(result.providerComparison.claude?.summary, textOr(result.providerComparison.claude?.assessment, 'Claude hỗ trợ diễn giải nội dung và ngữ cảnh, không tự xác minh nguồn gốc tệp.'))}</p>
              </div>
            </div>
          )}
          {result.providerComparison?.note && <p className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-3 text-[11px] leading-relaxed text-slate-400">{result.providerComparison.note}</p>}

          {(result.mediaAuthenticityFindings?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Kết quả kiểm tra từng dấu hiệu</h4>
              {result.mediaAuthenticityFindings?.map((finding, index) => (
                <div key={finding.type + '-' + index} className="rounded-xl border border-slate-700/70 bg-slate-900/45 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">{finding.label}</p>
                    <Pill tone={findingTone(finding.status)}>{findingStatusLabel(finding.status)}</Pill>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{finding.evidence}</p>
                  {finding.affectedArea && <p className="mt-1 text-[10px] text-slate-400">Khu vực liên quan: {finding.affectedArea}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
                    <span>{sourceLabel(finding.evidenceSource)}</span>
                    <span>{confidenceLabel(finding.confidenceLevel)}</span>
                    {finding.detectorScore !== null && <span>Điểm detector gốc: {(finding.detectorScore * 100).toFixed(0)}%</span>}
                  </div>
                  {finding.caveat && <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Giới hạn: {finding.caveat}</p>}
                </div>
              ))}
            </div>
          )}

          {visualRegions.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Các vùng ảnh được AI quan sát</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {visualRegions.slice(0, 12).map((region) => (
                  <div key={region.id} className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">{region.label}</p>
                      <Pill tone={regionTone(region)}>{regionTypeLabel(region.regionType)}</Pill>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{region.observation}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{confidenceLabel(region.confidenceLevel)} · Vị trí ước lượng: {Math.round(region.x)},{Math.round(region.y)} · {Math.round(region.width)}×{Math.round(region.height)}/1000</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(result.documentIntegrityChecks?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Kiểm tra tài liệu, quảng cáo và sản phẩm</h4>
              {result.documentIntegrityChecks?.map((check, index) => (
                <div key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">{check.title}</p>
                    <Pill tone={findingTone(check.status)}>{findingStatusLabel(check.status)}</Pill>
                  </div>
                  {check.evidence && <p className="mt-2 text-xs leading-relaxed text-slate-300">{check.evidence}</p>}
                  {check.limitation && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">Giới hạn: {check.limitation}</p>}
                  {check.nextStep && <p className="mt-2 text-[11px] leading-relaxed text-cyan-100"><strong>Bước tiếp theo:</strong> {check.nextStep}</p>}
                </div>
              ))}
            </div>
          )}

          {result.imageAuthenticity?.technicalNote && <p className="border-t border-white/5 pt-3 text-[10px] leading-relaxed text-slate-500">{result.imageAuthenticity.technicalNote}</p>}
        </Section>
      )}

      {result.scanMode === 'video_frame' && (
        <Section title="Diễn biến theo thời gian" subtitle="Chỉ hiển thị các khung hình và điểm detector thực sự có trong kết quả." icon={<Clock3 className="h-4 w-4"/>}>
          {videoSamples.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {videoSamples.map((sample, index) => (
                <div key={index} className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900/50">
                  <img src={sample.previewUrl} alt={'Khung hình tại ' + sample.timestampSeconds.toFixed(1) + ' giây'} className="aspect-video w-full object-cover"/>
                  <p className="px-2 py-1.5 text-[10px] font-semibold text-slate-300">{sample.timestampSeconds.toFixed(1)} giây</p>
                </div>
              ))}
            </div>
          )}
          {videoFrames.length > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap gap-4 text-[10px] text-slate-400">
                <span><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-cyan-300"/> Tín hiệu AI tạo sinh</span>
                <span><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-rose-300"/> Tín hiệu Deepfake</span>
              </div>
              <div className="flex h-28 items-end gap-1 overflow-hidden rounded-xl border border-slate-700/60 bg-slate-950/50 p-2">
                {videoFrames.slice(0, 72).map((frame, index) => (
                  <div key={frame.frameIndex + '-' + index} className="flex h-full min-w-0 flex-1 items-end gap-px" title={'Khung ' + frame.frameIndex + ' · ' + (frame.timestampSeconds == null ? 'Chưa rõ thời gian' : frame.timestampSeconds.toFixed(1) + ' giây')}>
                    <div className="min-w-0 flex-1 rounded-t-sm bg-cyan-300/80" style={{ height: Math.max(2, (frame.aiGeneratedScore ?? 0) * 100) + '%' }}/>
                    <div className="min-w-0 flex-1 rounded-t-sm bg-rose-300/80" style={{ height: Math.max(2, (frame.deepfakeScore ?? 0) * 100) + '%' }}/>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{videoFrames.length} khung hình có dữ liệu detector. Các cột thể hiện điểm confidence theo từng khung, không phải kết luận cho toàn bộ video.</p>
            </div>
          ) : <EmptyNote>Không có dữ liệu điểm detector theo khung hình trong lượt kiểm tra này.</EmptyNote>}
          {(result.videoFrameAnalyses?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Nhận xét tại các khung hình Claude đã xem</h4>
              {result.videoFrameAnalyses?.slice(0, 10).map((frame, index) => (
                <div key={index} className="flex gap-3 rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                  <span className="shrink-0 rounded-lg bg-cyan-400/10 px-2 py-1 text-[10px] font-mono text-cyan-100">{frame.timestampSeconds.toFixed(1)}s</span>
                  <div className="min-w-0">
                    <p className="text-xs leading-relaxed text-slate-200">{frame.summary}</p>
                    {frame.visualChanges.length > 0 && <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{frame.visualChanges.join(' · ')}</p>}
                    <p className="mt-1 text-[9px] text-slate-500">{confidenceLabel(frame.confidenceLevel)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {Boolean(result.scamRisks.detected || result.impersonationRisks.detected || result.youthRisks.detected || contextRisk || context?.riskAssessment?.flags?.length) && (
        <Section title="Rủi ro liên quan đến an toàn cá nhân" subtitle="Phần này đánh giá ngữ cảnh, yêu cầu trong nội dung và khả năng gây ảnh hưởng đến người dùng." icon={<ShieldAlert className="h-4 w-4"/>} tone={contextRiskCopy?.tone || 'warning'}>
          {contextRiskCopy && (
            <div className={'rounded-xl border bg-gradient-to-br to-transparent p-3 ' + toneStyles[contextRiskCopy.tone].border + ' ' + toneStyles[contextRiskCopy.tone].panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-white">{contextRiskCopy.label}</p>
                <Pill tone={contextRiskCopy.tone}>Đánh giá ngữ cảnh</Pill>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{textOr(contextRisk?.rationale, contextRiskCopy.description)}</p>
              {(contextRisk?.flags?.length || 0) > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{contextRisk?.flags?.slice(0, 8).map((flag, index) => <Pill key={index} tone={contextRiskCopy.tone}>{flag}</Pill>)}</div>}
            </div>
          )}

          {result.scamRisks.detected && (
            <div className="rounded-xl border border-amber-300/25 bg-amber-400/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white">{textOr(result.scamRisks.title, 'Dấu hiệu có thể liên quan đến lừa đảo')}</h4>
                <Pill tone={result.scamRisks.riskLevel === 'high' ? 'danger' : 'warning'}>{result.scamRisks.riskLevel === 'high' ? 'Cần cảnh giác cao' : result.scamRisks.riskLevel === 'medium' ? 'Cần thận trọng' : 'Cần lưu ý'}</Pill>
              </div>
              {result.scamRisks.explanation && <p className="mt-2 text-xs leading-relaxed text-slate-300">{result.scamRisks.explanation}</p>}
              {result.scamRisks.deceptiveTactics.length > 0 && <ul className="mt-2 space-y-1 text-xs text-slate-300">{result.scamRisks.deceptiveTactics.map((item, index) => <li key={index} className="flex gap-2"><span className="text-amber-300">•</span><span>{item}</span></li>)}</ul>}
              {result.scamRisks.exactQuotes.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Câu chữ cụ thể cần chú ý</p>
                  {result.scamRisks.exactQuotes.slice(0, 5).map((quote, index) => <blockquote key={index} className="rounded-lg border-l-2 border-amber-300/60 bg-slate-950/40 px-3 py-2 text-xs italic leading-relaxed text-slate-200">“{quote}”</blockquote>)}
                </div>
              )}
            </div>
          )}

          {result.impersonationRisks.detected && (
            <div className="rounded-xl border border-blue-300/25 bg-blue-400/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white">Dấu hiệu giả danh người khác</h4>
                <Pill tone={result.impersonationRisks.riskLevel === 'high' ? 'danger' : 'warning'}>{result.impersonationRisks.riskLevel === 'high' ? 'Cần xác minh ngay' : 'Cần xác minh'}</Pill>
              </div>
              {result.impersonationRisks.explanation && <p className="mt-2 text-xs leading-relaxed text-slate-300">{result.impersonationRisks.explanation}</p>}
              {[...result.impersonationRisks.suspiciousIndicators, ...result.impersonationRisks.accountVerificationNeeds].length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-slate-300">
                  {[...result.impersonationRisks.suspiciousIndicators, ...result.impersonationRisks.accountVerificationNeeds].slice(0, 8).map((item, index) => <li key={index} className="flex gap-2"><span className="text-cyan-200">•</span><span>{item}</span></li>)}
                </ul>
              )}
            </div>
          )}

          {result.youthRisks.detected && (
            <div className="rounded-xl border border-rose-300/25 bg-rose-400/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white">An toàn cá nhân và quyền riêng tư</h4>
                <Pill tone={result.youthRisks.riskLevel === 'high' ? 'danger' : 'warning'}>{result.youthRisks.riskLevel === 'high' ? 'Ưu tiên bảo vệ' : 'Cần lưu ý'}</Pill>
              </div>
              {result.youthRisks.riskTypes.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{result.youthRisks.riskTypes.map((type) => <Pill key={type} tone="warning">{riskTypeLabel(type)}</Pill>)}</div>}
              {result.youthRisks.studentGuidance && <p className="mt-2 text-xs leading-relaxed text-slate-200">{result.youthRisks.studentGuidance}</p>}
              {result.youthRisks.emergencyNotice && <p className="mt-2 rounded-lg border border-rose-300/20 bg-rose-950/35 p-2.5 text-xs font-semibold leading-relaxed text-rose-100">{result.youthRisks.emergencyNotice}</p>}
            </div>
          )}
        </Section>
      )}

      {Boolean(context?.participants?.length || context?.timeline?.length || context?.financialAnalysis?.applicable || context?.recommendedActions?.length || context?.openQuestions?.length) && (
        <Section title="Đối chiếu thông tin và diễn biến" subtitle="Các dữ kiện được trích xuất, phép tính và điểm chưa thống nhất." icon={<Fingerprint className="h-4 w-4"/>}>
          {(context?.participants?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Các bên liên quan</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {context?.participants?.slice(0, 8).map((person, index) => (
                  <div key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                    <p className="text-xs font-semibold text-white">{person.role}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{person.action}</p>
                    {person.evidence && <p className="mt-1 text-[10px] text-slate-500">{person.evidence}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {(context?.timeline?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Diễn biến được nhận diện</h4>
              <div className="space-y-2 border-l border-cyan-400/25 pl-4">
                {context?.timeline?.slice(0, 8).map((event, index) => (
                  <div key={index} className="relative rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                    <span className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border-2 border-cyan-200 bg-[#101c30]"/>
                    <div className="flex flex-wrap items-center gap-2">
                      {event.time && <span className="font-mono text-[10px] text-cyan-200">{event.time}</span>}
                      {event.actorRole && <span className="text-[10px] text-slate-500">{event.actorRole}</span>}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">{event.event}</p>
                    {event.evidence && <p className="mt-1 text-[10px] text-slate-500">{event.evidence}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {context?.financialAnalysis?.applicable && (
            <div className="space-y-3 rounded-xl border border-emerald-300/20 bg-emerald-400/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-emerald-100">Thông tin số tiền và phép tính</h4>
                <Pill tone="success">{textOr(context.financialAnalysis.currency, 'Đơn vị tiền theo nội dung')}</Pill>
              </div>
              {(context.financialAnalysis.amounts?.length || 0) > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {context.financialAnalysis.amounts.slice(0, 8).map((amount, index) => (
                    <div key={index} className="rounded-lg bg-slate-950/35 p-3">
                      <p className="text-[10px] text-slate-400">{amount.label}</p>
                      <p className="mt-1 text-base font-bold tabular-nums text-white">{new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(amount.amount)} {amount.currency || context.financialAnalysis.currency}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{amount.sourceType === 'visible' ? 'Đọc được từ nội dung' : amount.sourceType === 'inferred' ? 'AI suy luận' : 'Cần xác minh'}</p>
                      {amount.evidence && <p className="mt-1 text-[10px] text-slate-500">{amount.evidence}</p>}
                    </div>
                  ))}
                </div>
              )}
              {(context.financialAnalysis.calculations?.length || 0) > 0 && (
                <div className="space-y-2">
                  {context.financialAnalysis.calculations.slice(0, 6).map((calculation, index) => (
                    <div key={index} className="rounded-lg border border-slate-700/60 bg-slate-950/35 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white">{calculation.label}</p>
                        <Pill tone={findingTone(calculation.validation)}>{findingStatusLabel(calculation.validation)}</Pill>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{calculation.explanation}</p>
                      {calculation.calculatedResult !== null && <p className="mt-1 text-xs font-semibold text-cyan-100">Kết quả máy chủ tính lại: {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(calculation.calculatedResult)} {context.financialAnalysis.currency}</p>}
                      {calculation.validation === 'mismatch' && <p className="mt-1 text-[10px] text-rose-200">Số liệu cần được kiểm tra lại trước khi thực hiện giao dịch.</p>}
                    </div>
                  ))}
                </div>
              )}
              {(context.financialAnalysis.inconsistencies?.length || 0) > 0 && <ul className="space-y-1 text-xs text-amber-100">{context.financialAnalysis.inconsistencies.slice(0, 5).map((item, index) => <li key={index}>• {item}</li>)}</ul>}
              {context.financialAnalysis.note && <p className="text-[10px] leading-relaxed text-slate-500">{context.financialAnalysis.note}</p>}
            </div>
          )}
          {(context?.recommendedActions?.length || 0) > 0 && (
            <div className="rounded-xl border border-cyan-300/20 bg-cyan-400/5 p-3">
              <h4 className="text-xs font-bold text-cyan-100">Gợi ý kiểm tra tiếp theo</h4>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-300">{context?.recommendedActions?.slice(0, 6).map((item, index) => <li key={index}>• {item}</li>)}</ul>
            </div>
          )}
          {(context?.openQuestions?.length || 0) > 0 && (
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
              <h4 className="text-xs font-bold text-slate-200">Thông tin còn cần làm rõ</h4>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-400">{context?.openQuestions?.slice(0, 6).map((item, index) => <li key={index}>• {item}</li>)}</ul>
            </div>
          )}
        </Section>
      )}

      {(content?.visibleText?.length || result.sourcesAndEvidence?.extractedOcrText || result.sourcesAndEvidence?.analyzedLinks?.length) ? (
        <Section title="Văn bản và liên kết trích xuất" subtitle="Nội dung được đọc từ tệp hoặc nhận diện trong dữ liệu gửi lên; không mặc định xem đó là thông tin đúng." icon={<MessageSquareWarning className="h-4 w-4"/>}>
          {(content?.visibleText?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Chữ xuất hiện trong nội dung</h4>
              <div className="flex flex-wrap gap-2">{content?.visibleText?.slice(0, 20).map((item, index) => <span key={index} className="rounded-lg border border-slate-700 bg-slate-900/50 px-2.5 py-1.5 text-xs text-slate-200">{item}</span>)}</div>
            </div>
          )}
          {result.sourcesAndEvidence?.extractedOcrText && (
            <div className="rounded-xl border border-slate-700/70 bg-slate-950/45 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Văn bản OCR</p>
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200">{result.sourcesAndEvidence.extractedOcrText}</p>
            </div>
          )}
          {(result.sourcesAndEvidence?.analyzedLinks?.length || 0) > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Đường dẫn được phát hiện</h4>
              {result.sourcesAndEvidence.analyzedLinks.slice(0, 10).map((link, index) => (
                <div key={index} className="rounded-xl border border-amber-300/20 bg-amber-400/5 p-3">
                  <div className="flex items-start gap-2"><Link2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-200"/><p className="break-all font-mono text-xs text-slate-100">{link.url}</p></div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{link.warning}</p>
                </div>
              ))}
              <p className="text-[10px] text-slate-500">Việc trích xuất đường dẫn không đồng nghĩa hệ thống đã truy cập hoặc xác minh trang đích.</p>
            </div>
          )}
        </Section>
      ) : null}

      <Section title="Bạn nên làm gì tiếp theo?" subtitle="Các bước ưu tiên để hạn chế rủi ro và kiểm chứng thông tin." icon={<ShieldCheck className="h-4 w-4"/>} tone="success">
        <div className="grid gap-3 sm:grid-cols-2">
          {steps.map((step, index) => (
            <div key={step.title} className="flex gap-3 rounded-xl border border-slate-700/70 bg-slate-900/45 p-3.5">
              <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ' + toneStyles[step.tone].badge}>{index + 1}</span>
              <div>
                <p className="text-xs font-bold text-white">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{step.text}</p>
              </div>
            </div>
          ))}
        </div>
        {result.youthRisks.detected && <p className="rounded-xl border border-rose-300/25 bg-rose-400/5 p-3 text-xs leading-relaxed text-rose-100">Nếu có người đe dọa, bắt nạt hoặc yêu cầu giữ bí mật gây lo sợ, hãy nhờ cha mẹ, giáo viên hoặc người lớn đáng tin cậy hỗ trợ. Không tự xử lý một mình.</p>}
      </Section>

      <Section title="Giới hạn và nguồn phân tích" subtitle="Đọc phần này để hiểu kết quả có thể và không thể khẳng định điều gì." icon={<Info className="h-4 w-4"/>} tone="neutral">
        {result.evidenceReport && (
          <div className="grid gap-2 sm:grid-cols-2">
            {result.evidenceReport.sources.map((source, index) => (
              <div key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                <p className="text-xs font-bold text-white">{textOr(source.provider, 'Nguồn phân tích')}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{textOr(source.role, 'Vai trò không được mô tả')}</p>
                <p className="mt-1 text-[10px] text-slate-500">Trạng thái: {textOr(source.status, 'Không rõ')}</p>
              </div>
            ))}
          </div>
        )}
        {(result.sourcesAndEvidence?.unverifiedGaps?.length || 0) > 0 || (content?.unverifiedClaims?.length || 0) > 0 ? (
          <div>
            <h4 className="text-xs font-bold text-slate-200">Những điều chưa thể xác minh chỉ từ dữ liệu này</h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
              {[...listOrEmpty(result.sourcesAndEvidence?.unverifiedGaps), ...listOrEmpty(content?.unverifiedClaims)].filter((item, index, all) => all.indexOf(item) === index).slice(0, 12).map((item, index) => <li key={index} className="flex gap-2"><span className="text-slate-500">•</span><span>{item}</span></li>)}
            </ul>
          </div>
        ) : <EmptyNote>Không có danh sách giới hạn riêng trong kết quả này. Dù vậy, một lượt quét tự động không thể tự xác nhận danh tính, ý định của người đăng hoặc toàn bộ nguồn gốc nội dung.</EmptyNote>}
        {(result.evidenceReport?.limitations?.length || result.limitations?.length || result.verificationGuidance?.length) ? (
          <div>
            <h4 className="text-xs font-bold text-slate-200">Lưu ý về phương pháp kiểm tra</h4>
            <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-slate-400">
              {[...listOrEmpty(result.evidenceReport?.limitations), ...listOrEmpty(result.limitations), ...listOrEmpty(result.verificationGuidance)].filter((item, index, all) => all.indexOf(item) === index).slice(0, 12).map((item, index) => <li key={index}>• {item}</li>)}
            </ul>
          </div>
        ) : null}
        {result.scientificDisclaimer && <p className="border-t border-white/5 pt-3 text-[10px] leading-relaxed text-slate-500">{result.scientificDisclaimer}</p>}
        <div className="flex items-start gap-2 rounded-xl border border-cyan-300/15 bg-cyan-400/5 p-3 text-[10px] leading-relaxed text-cyan-100/80">
          <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0"/>
          <span>Không cung cấp mật khẩu, mã OTP hoặc thông tin riêng tư cho bất kỳ ai chỉ dựa trên nội dung trong ảnh, video hay tin nhắn. Khi cần kết luận quan trọng, hãy kiểm tra bằng nguồn độc lập.</span>
        </div>
      </Section>
    </div>
  );
};

export default ScanResultReport;
