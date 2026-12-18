import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  LockKeyhole,
  ScanEye,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ScanMode, ThreatScanResult, VisualRegionEvidence } from '../types';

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

type Tone = 'danger' | 'warning' | 'success' | 'info' | 'neutral';

const modeNames: Record<ScanMode, string> = {
  image: 'Ảnh',
  video_frame: 'Video',
  social_post: 'Bài đăng mạng xã hội',
  message_scam: 'Tin nhắn',
  link: 'Liên kết',
};

const statusCopy: Record<ThreatScanResult['overallStatus'], {
  title: string;
  description: string;
  tone: Tone;
  icon: React.ReactNode;
}> = {
  suspicious: {
    title: 'ĐÁNG NGỜ',
    description: 'Phát hiện dấu hiệu cụ thể cần cảnh giác. Xem bằng chứng bên dưới và xác minh qua nguồn độc lập trước khi tin tưởng hoặc chia sẻ.',
    tone: 'danger',
    icon: <ShieldAlert className="h-6 w-6" />,
  },
  inconclusive: {
    title: 'CHƯA ĐỦ CĂN CỨ',
    description: 'Có chi tiết cần kiểm tra thêm hoặc dữ liệu chưa đủ để kết luận. Không nên tự xem nội dung là thật hay giả ở thời điểm này.',
    tone: 'warning',
    icon: <AlertTriangle className="h-6 w-6" />,
  },
  no_obvious_anomalies: {
    title: 'CHƯA PHÁT HIỆN DẤU HIỆU ĐÁNG NGỜ',
    description: 'Trong phạm vi dữ liệu đã kiểm tra, hệ thống chưa ghi nhận dấu hiệu đáng ngờ rõ ràng. Điều này không bảo đảm nội dung chắc chắn là thật.',
    tone: 'success',
    icon: <ShieldCheck className="h-6 w-6" />,
  },
  insufficient_data: {
    title: 'KHÔNG THỂ ĐÁNH GIÁ',
    description: 'Lượt kiểm tra chưa có đủ dữ liệu hoặc công cụ phân tích cần thiết. Hãy thử lại bằng tệp rõ hơn hoặc nguồn nội dung đầy đủ hơn.',
    tone: 'neutral',
    icon: <Info className="h-6 w-6" />,
  },
};

const toneClasses: Record<Tone, { panel: string; badge: string; icon: string; dot: string }> = {
  danger: {
    panel: 'border-rose-400/30 bg-[linear-gradient(120deg,rgba(127,29,29,.34),rgba(15,23,42,.86))]',
    badge: 'border-rose-300/30 bg-rose-400/10 text-rose-100',
    icon: 'text-rose-200',
    dot: 'bg-rose-300',
  },
  warning: {
    panel: 'border-amber-300/30 bg-[linear-gradient(120deg,rgba(120,53,15,.30),rgba(15,23,42,.86))]',
    badge: 'border-amber-200/30 bg-amber-300/10 text-amber-100',
    icon: 'text-amber-200',
    dot: 'bg-amber-300',
  },
  success: {
    panel: 'border-emerald-300/30 bg-[linear-gradient(120deg,rgba(6,78,59,.30),rgba(15,23,42,.86))]',
    badge: 'border-emerald-200/30 bg-emerald-300/10 text-emerald-100',
    icon: 'text-emerald-200',
    dot: 'bg-emerald-300',
  },
  info: {
    panel: 'border-cyan-300/25 bg-[linear-gradient(120deg,rgba(8,78,105,.24),rgba(15,23,42,.86))]',
    badge: 'border-cyan-200/30 bg-cyan-300/10 text-cyan-100',
    icon: 'text-cyan-200',
    dot: 'bg-cyan-300',
  },
  neutral: {
    panel: 'border-slate-600/60 bg-slate-900/75',
    badge: 'border-slate-500/50 bg-slate-700/40 text-slate-200',
    icon: 'text-slate-300',
    dot: 'bg-slate-400',
  },
};

const textValue = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const textList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim())
    : [];

function uniqueBy<T,>(items: T[], getKey: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = getKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function formatTimestamp(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '';
  const minutes = Math.floor(value / 60);
  const seconds = value - minutes * 60;
  return String(minutes).padStart(2, '0') + ':' + seconds.toFixed(1).padStart(4, '0');
}

function regionLabel(value: string): string {
  const labels: Record<string, string> = {
    face: 'Khuôn mặt',
    object: 'Đối tượng',
    text: 'Vùng chữ',
    background: 'Phông nền',
    edit_boundary: 'Ranh giới chỉnh sửa',
    document_area: 'Vùng tài liệu',
    other: 'Khu vực quan sát',
  };
  return labels[value] || 'Khu vực quan sát';
}

function findingStatus(value: string): { label: string; tone: Tone } {
  const labels: Record<string, { label: string; tone: Tone }> = {
    suspected: { label: 'Dấu hiệu đáng ngờ', tone: 'danger' },
    detected: { label: 'Đã phát hiện', tone: 'danger' },
    visual_cue: { label: 'Có chi tiết cần xem xét', tone: 'warning' },
    needs_external_verification: { label: 'Cần xác minh bên ngoài', tone: 'warning' },
    needs_verification: { label: 'Cần kiểm tra thêm', tone: 'warning' },
    not_checkable: { label: 'Chưa thể đối chiếu', tone: 'neutral' },
    mismatch: { label: 'Thông tin chưa khớp', tone: 'danger' },
    verified: { label: 'Đã đối chiếu phép tính', tone: 'success' },
    computed: { label: 'Đã tính lại', tone: 'info' },
  };
  return labels[value] || { label: 'Thông tin tham khảo', tone: 'info' };
}

function sourceName(value?: string): string {
  const source = String(value || '').toLowerCase();
  if (source.includes('sightengine')) return 'Detector hình ảnh';
  if (source.includes('claude') || source.includes('visual')) return 'Phân tích hình ảnh';
  if (source.includes('context')) return 'Đối chiếu ngữ cảnh';
  return textValue(value);
}

const ReportSection: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  subtitle?: string;
}> = ({ title, icon, children, subtitle }) => (
  <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#101c30]/85 shadow-[0_14px_38px_rgba(0,0,0,.16)]">
    <div className="flex items-start gap-3 border-b border-white/[0.06] px-4 py-4 sm:px-5">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-100">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-white sm:text-[15px]">{title}</h3>
        {subtitle && <p className="mt-1 text-xs leading-relaxed text-slate-400">{subtitle}</p>}
      </div>
    </div>
    <div className="space-y-4 p-4 sm:p-5">{children}</div>
  </section>
);

const Tag: React.FC<{ children: React.ReactNode; tone?: Tone }> = ({ children, tone = 'info' }) => (
  <span className={'inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-4 ' + toneClasses[tone].badge}>
    {children}
  </span>
);

const EmptySafe: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl border border-slate-700/70 bg-slate-950/35 p-3 text-xs leading-relaxed text-slate-400">{children}</p>
);

const ScanResultReport: React.FC<ScanResultReportProps> = ({
  result,
  previewUrl,
  fileName,
  videoSamples = [],
}) => {
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const context = result.contextAnalysis;
  const content = result.imageContentAnalysis;
  const modeName = modeNames[result.scanMode] || 'Nội dung số';

  const status = result.isHeuristicNotice
    ? {
        title: 'CHƯA THỂ ĐÁNH GIÁ BẰNG AI',
        description: 'Lượt kiểm tra này chỉ có kết quả từ quy tắc dự phòng. Không dùng kết quả đó để kết luận nội dung thật hay giả.',
        tone: 'warning' as Tone,
        icon: <AlertTriangle className="h-6 w-6" />,
      }
    : statusCopy[result.overallStatus] || statusCopy.inconclusive;

  const summary = textValue(context?.executiveSummary) || textValue(content?.description) || textValue(result.summary);
  const topic = textValue(context?.title) || textValue(context?.primaryTopic) || textValue(content?.contentType);
  const objects = textList(content?.objectsAndEntities);
  const visibleText = textList(content?.visibleText);
  const extractedOcr = textValue(result.sourcesAndEvidence?.extractedOcrText);
  const normalizedVisible = visibleText.join('\n').replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizedOcr = extractedOcr.replace(/\s+/g, ' ').trim().toLowerCase();
  const showOcrText = Boolean(extractedOcr) && (!normalizedVisible || !normalizedOcr.includes(normalizedVisible));

  const regions = (content?.visualRegions || []).filter((region) =>
    Number.isFinite(region.x) && Number.isFinite(region.y) &&
    Number.isFinite(region.width) && Number.isFinite(region.height) &&
    region.width > 0 && region.height > 0 && Boolean(textValue(region.observation))
  );

  const findings = useMemo(() => {
    const items: Array<{
      key: string;
      title: string;
      evidence: string;
      detail?: string;
      area?: string;
      source?: string;
      tone: Tone;
    }> = [];

    (result.mediaAuthenticityFindings || []).forEach((item) => {
      if (item.status === 'not_observed') return;
      const state = findingStatus(item.status);
      items.push({
        key: 'media:' + item.type + ':' + item.label + ':' + item.evidence,
        title: textValue(item.label) || 'Dấu hiệu liên quan đến hình ảnh',
        evidence: textValue(item.evidence),
        detail: textValue(item.caveat),
        area: textValue(item.affectedArea),
        source: sourceName(item.evidenceSource),
        tone: state.tone,
      });
    });

    (result.imageAuthenticity?.observations || []).forEach((item, index) => {
      if (!textValue(item.observation)) return;
      items.push({
        key: 'auth:' + item.category + ':' + item.observation + ':' + index,
        title: textValue(item.category) || 'Dấu hiệu hình ảnh',
        evidence: textValue(item.observation),
        source: 'Detector hình ảnh',
        tone: item.severity === 'high' ? 'danger' : item.severity === 'medium' ? 'warning' : 'info',
      });
    });

    (content?.additionalDetections || []).forEach((item, index) => {
      if (item.status === 'not_observed') return;
      const state = findingStatus(item.status);
      items.push({
        key: 'content:' + item.category + ':' + item.evidence + ':' + index,
        title: textValue(item.category) || 'Phát hiện bổ sung',
        evidence: textValue(item.evidence) || textValue(item.explanation),
        detail: textValue(item.recommendation),
        source: 'Phân tích nội dung',
        tone: state.tone,
      });
    });

    (result.documentIntegrityChecks || []).forEach((item, index) => {
      if (item.status === 'not_observed') return;
      const state = findingStatus(item.status);
      items.push({
        key: 'document:' + item.checkType + ':' + item.title + ':' + index,
        title: textValue(item.title) || 'Điểm cần kiểm tra tài liệu',
        evidence: textValue(item.evidence),
        detail: [textValue(item.limitation), textValue(item.nextStep)].filter(Boolean).join(' '),
        source: sourceName(item.evidenceSource) || 'Kiểm tra tài liệu',
        tone: state.tone,
      });
    });

    (context?.inconsistencies || []).forEach((item, index) => {
      items.push({
        key: 'context:' + item.title + ':' + item.evidence + ':' + index,
        title: textValue(item.title) || 'Thông tin chưa nhất quán',
        evidence: textValue(item.evidence),
        detail: textValue(item.whyItMatters),
        source: 'Đối chiếu ngữ cảnh',
        tone: item.severity === 'high' ? 'danger' : 'warning',
      });
    });

    if (result.scamRisks?.detected) {
      items.push({
        key: 'scam:' + result.scamRisks.title,
        title: textValue(result.scamRisks.title) || 'Dấu hiệu lừa đảo',
        evidence: textValue(result.scamRisks.explanation) || textList(result.scamRisks.deceptiveTactics).join(' · '),
        detail: textList(result.scamRisks.deceptiveTactics).join(' · '),
        source: 'Phân tích nội dung và ngữ cảnh',
        tone: result.scamRisks.riskLevel === 'high' ? 'danger' : 'warning',
      });
    }

    if (result.impersonationRisks?.detected) {
      items.push({
        key: 'impersonation',
        title: 'Dấu hiệu giả danh',
        evidence: textValue(result.impersonationRisks.explanation) || textList(result.impersonationRisks.suspiciousIndicators).join(' · '),
        detail: textList(result.impersonationRisks.accountVerificationNeeds).join(' · '),
        source: 'Đối chiếu ngữ cảnh',
        tone: result.impersonationRisks.riskLevel === 'high' ? 'danger' : 'warning',
      });
    }

    if (result.youthRisks?.detected) {
      items.push({
        key: 'youth',
        title: 'Rủi ro an toàn cá nhân',
        evidence: textValue(result.youthRisks.studentGuidance) || textList(result.youthRisks.riskTypes).join(' · '),
        detail: textValue(result.youthRisks.emergencyNotice),
        source: 'Đánh giá an toàn nội dung',
        tone: result.youthRisks.riskLevel === 'high' ? 'danger' : 'warning',
      });
    }

    return uniqueBy(items.filter((item) => item.evidence || item.detail), (item) =>
      [item.title.toLowerCase(), item.evidence.toLowerCase(), item.detail || ''].join('|')
    );
  }, [result, content, context]);

  const keyFacts = context?.keyFacts || [];
  const participants = context?.participants || [];
  const timeline = context?.timeline || [];
  const financial = context?.financialAnalysis;
  const links = result.sourcesAndEvidence?.analyzedLinks || [];
  const privacy = content?.privacyExposure || result.privacyExposure;
  const privacyDetected = Boolean(privacy?.detected && (textList(privacy?.categories).length || textValue(privacy?.note)));
  const provenance = result.mediaProvenance;
  const engineComparison = result.providerComparison;
  const evidenceCoverage = result.evidenceReport?.evidenceCoverage || 'insufficient';
  const evidenceLimitations = result.evidenceReport?.limitations || [];
  const videoReviewRanges = result.videoEvidence?.reviewRanges || [];
  const videoStrongRanges = result.videoEvidence?.strongRanges || [];
  const contextFlags = textList(context?.riskAssessment?.flags);
  const unverifiedItems = uniqueBy([
    ...textList(result.sourcesAndEvidence?.unverifiedGaps),
    ...textList(content?.unverifiedClaims),
    ...textList(context?.openQuestions),
  ], (item) => item.toLowerCase());
  const recommendations = uniqueBy([
    ...textList(content?.recommendedChecks),
    ...textList(context?.recommendedActions),
    ...textList(result.actionGuidance?.step2Verify),
    ...textList(result.actionGuidance?.step3Protect),
    ...textList(result.actionGuidance?.step4GetHelp),
    textValue(result.actionGuidance?.step1Stop),
  ].filter((item) => {
    const lower = item.toLowerCase();
    return item && !lower.startsWith('chưa cần hành động khẩn cấp') &&
      !lower.startsWith('tạm dừng chia sẻ, nhấn liên kết') &&
      !lower.startsWith('đối chiếu thông tin với nguồn chính thức') &&
      !lower.startsWith('không cung cấp mật khẩu, mã otp') &&
      !lower.startsWith('trao đổi với cha mẹ, giáo viên') &&
      !lower.startsWith('không phát tán nội dung khi chưa rõ nguồn');
  }), (item) => item.toLowerCase());

  const hasContentDetails = Boolean(
    topic || summary || textValue(content?.sceneContext) || objects.length ||
    visibleText.length || showOcrText || keyFacts.length || participants.length ||
    timeline.length || (financial?.applicable && ((financial.amounts?.length || 0) || (financial.calculations?.length || 0)))
  );
  const hasVideoDetails = result.scanMode === 'video_frame' && (videoSamples.length > 0 || (result.videoFrameAnalyses?.length || 0) > 0);
  const showLimit = result.scanMode === 'video_frame'
    ? 'Video chỉ được kiểm tra tại những khung hình đã lấy mẫu; kết quả không đại diện cho mọi khoảnh khắc trong video.'
    : 'Kết quả là công cụ sàng lọc tự động, không thay thế việc xác minh nguồn gốc hoặc tệp gốc.';

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <header className="relative isolate overflow-hidden rounded-3xl border border-cyan-300/20 bg-[linear-gradient(125deg,#142942_0%,#0c1728_55%,#101d32_100%)] p-5 shadow-[0_24px_65px_rgba(0,0,0,.25)] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-300/[0.09] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-64 w-64 rounded-full bg-blue-500/[0.10] blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-[0.18em] text-cyan-100 sm:text-xs">
              <Sparkles className="h-4 w-4" />
              DEEPFAKE SCANNER · BÁO CÁO PHÂN TÍCH
            </div>
            <Tag tone="info">{modeName}</Tag>
          </div>

          <div className={'mt-5 rounded-2xl border p-4 sm:p-5 ' + toneClasses[status.tone].panel}>
            <div className="flex items-start gap-3">
              <span className={'mt-0.5 shrink-0 ' + toneClasses[status.tone].icon}>{status.icon}</span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">Kết luận kiểm tra</p>
                <h2 className="mt-1 text-xl font-black leading-tight tracking-tight text-white sm:text-2xl">{status.title}</h2>
                <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-200">{status.description}</p>
              </div>
            </div>
          </div>

          {fileName && (
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
              <FileText className="h-4 w-4 shrink-0 text-cyan-200" />
              <span className="truncate">{fileName}</span>
            </div>
          )}
        </div>
      </header>

      {result.isHeuristicNotice && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-300/30 bg-amber-400/[0.08] p-4 text-amber-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-bold">AI chưa hoàn tất phân tích</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/80">Hệ thống chưa có kết quả phân tích AI đầy đủ. Không dùng kết quả dự phòng để khẳng định nội dung thật hoặc giả.</p>
          </div>
        </div>
      )}

      {summary && (
        <section className="rounded-2xl border border-cyan-300/20 bg-[#10243a]/90 p-4 shadow-[0_14px_36px_rgba(0,0,0,.14)] sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-100">
            <ScanEye className="h-4 w-4" />
            {topic ? topic : 'Nội dung được phân tích'}
          </div>
          <p className="mt-3 text-sm leading-7 text-slate-100">{summary}</p>
          {textValue(context?.userQuestionAnswer) && (
            <div className="mt-4 rounded-xl border border-blue-300/20 bg-blue-400/[0.06] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Trả lời câu hỏi của bạn</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{context?.userQuestionAnswer}</p>
            </div>
          )}
        </section>
      )}

      {hasContentDetails && (
        <ReportSection title="Nội dung được nhận diện" icon={<Eye className="h-4 w-4" />} subtitle="Chỉ hiển thị thông tin thực sự có trong kết quả phân tích.">
          {textValue(content?.sceneContext) && (
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bối cảnh nhìn thấy</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{content?.sceneContext}</p>
            </div>
          )}

          {objects.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Đối tượng và chi tiết được nhận diện</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {objects.map((item, index) => (
                  <div key={index} className="flex items-start gap-2 rounded-xl border border-slate-700/60 bg-slate-900/45 p-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                    <p className="text-xs leading-relaxed text-slate-200">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(visibleText.length > 0 || showOcrText) && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Chữ đọc được trong nội dung</h4>
              {visibleText.length > 0 && (
                <div className="space-y-2">
                  {visibleText.map((item, index) => (
                    <p key={index} className="break-words rounded-lg border border-slate-700/60 bg-slate-950/45 px-3 py-2 text-xs leading-relaxed text-slate-200">{item}</p>
                  ))}
                </div>
              )}
              {showOcrText && (
                <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-700/70 bg-slate-950/55 p-3 font-sans text-xs leading-relaxed text-slate-200">{extractedOcr}</pre>
              )}
            </div>
          )}

          {keyFacts.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Dữ kiện được trích xuất</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {keyFacts.map((fact, index) => (
                  <article key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
                    {textValue(fact.label) && <p className="text-[10px] font-semibold text-slate-400">{fact.label}</p>}
                    <p className="mt-1 break-words text-sm font-semibold leading-relaxed text-white">{fact.value}</p>
                    {textValue(fact.evidence) && <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{fact.evidence}</p>}
                    {fact.sourceType === 'inferred' && <Tag tone="warning">Thông tin suy ra từ ngữ cảnh</Tag>}
                  </article>
                ))}
              </div>
            </div>
          )}

          {participants.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Các bên và vai trò trong nội dung</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {participants.map((person, index) => (
                  <article key={index} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
                    <p className="text-xs font-bold text-white">{person.role}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{person.action}</p>
                    {textValue(person.evidence) && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{person.evidence}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}

          {financial?.applicable && ((financial.amounts?.length || 0) > 0 || (financial.calculations?.length || 0) > 0 || (financial.inconsistencies?.length || 0) > 0) && (
            <div className="space-y-3 rounded-xl border border-emerald-300/20 bg-emerald-400/[0.045] p-3.5">
              <h4 className="text-xs font-bold text-emerald-100">Thông tin tiền và phép tính xuất hiện trong nội dung</h4>
              {(financial.amounts?.length || 0) > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {financial.amounts.map((amount, index) => (
                    <div key={index} className="rounded-lg border border-emerald-200/10 bg-slate-950/35 p-3">
                      <p className="text-[10px] text-slate-400">{amount.label}</p>
                      <p className="mt-1 text-base font-bold tabular-nums text-white">
                        {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(amount.amount)} {amount.currency || financial.currency}
                      </p>
                      {textValue(amount.evidence) && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{amount.evidence}</p>}
                      {amount.sourceType === 'inferred' && <Tag tone="warning">Khoản tiền suy ra</Tag>}
                    </div>
                  ))}
                </div>
              )}
              {(financial.calculations?.length || 0) > 0 && (
                <div className="space-y-2">
                  {financial.calculations.map((calculation, index) => {
                    const state = findingStatus(calculation.validation);
                    return (
                      <div key={index} className="rounded-lg border border-slate-700/60 bg-slate-950/35 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white">{calculation.label}</p>
                          <Tag tone={state.tone}>{state.label}</Tag>
                        </div>
                        {textValue(calculation.explanation) && <p className="mt-1 text-xs leading-relaxed text-slate-300">{calculation.explanation}</p>}
                        {calculation.calculatedResult !== null && (
                          <p className="mt-1 text-xs font-semibold text-emerald-100">
                            Kết quả tính lại: {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(calculation.calculatedResult)} {financial.currency}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {(financial.inconsistencies?.length || 0) > 0 && (
                <ul className="space-y-1 text-xs leading-relaxed text-amber-100">
                  {financial.inconsistencies.map((item, index) => <li key={index}>• {item}</li>)}
                </ul>
              )}
            </div>
          )}

          {timeline.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200">Diễn biến được nhận diện</h4>
              <div className="space-y-2 border-l border-cyan-300/30 pl-4">
                {timeline.map((event, index) => (
                  <article key={index} className="relative rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
                    <span className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border-2 border-cyan-200 bg-[#101c30]" />
                    {(textValue(event.time) || textValue(event.actorRole)) && (
                      <div className="flex flex-wrap gap-2 text-[10px]">
                        {textValue(event.time) && <span className="font-mono text-cyan-200">{event.time}</span>}
                        {textValue(event.actorRole) && <span className="text-slate-500">{event.actorRole}</span>}
                      </div>
                    )}
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">{event.event}</p>
                    {textValue(event.evidence) && <p className="mt-1 text-[10px] text-slate-500">{event.evidence}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}
        </ReportSection>
      )}

      {(previewUrl || regions.length > 0) && (
        <ReportSection title="Ảnh và vùng được đánh dấu" icon={<ImageIcon className="h-4 w-4" />} subtitle="Chọn một vùng để làm nổi bật vị trí và đọc phần giải thích tương ứng.">
          {previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#080f1b]">
              <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Eye className="h-3.5 w-3.5" />
                Nội dung gốc đã gửi
              </div>
              <div className="flex justify-center p-3 sm:p-4">
                <div className="relative inline-block max-w-full">
                  <img src={previewUrl} alt="Ảnh được gửi để phân tích" className="block max-h-[640px] max-w-full rounded-lg object-contain" />
                  {regions.map((region) => (
                    <button
                      key={region.id}
                      type="button"
                      title={region.label + ': ' + region.observation}
                      aria-label={'Xem vùng: ' + region.label}
                      aria-pressed={activeRegionId === region.id}
                      onClick={() => setActiveRegionId(activeRegionId === region.id ? null : region.id)}
                      className={'absolute rounded-sm border-2 transition-colors ' + (activeRegionId === region.id
                        ? 'z-10 border-amber-300 bg-amber-300/20 shadow-[0_0_0_2px_rgba(251,191,36,.2)]'
                        : 'border-cyan-300/90 bg-cyan-300/[0.07] hover:bg-cyan-300/20')}
                      style={{
                        left: (region.x / 10) + '%',
                        top: (region.y / 10) + '%',
                        width: (region.width / 10) + '%',
                        height: (region.height / 10) + '%',
                      }}
                    >
                      <span className="absolute -top-5 left-0 max-w-[150px] truncate rounded bg-[#06111f]/95 px-1.5 py-0.5 text-[9px] font-bold text-cyan-50">{region.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              {regions.length > 0 && <p className="border-t border-white/[0.06] px-3 py-2 text-[10px] leading-relaxed text-slate-500">Khung đánh dấu là vị trí ước lượng do mô hình nhận diện, không phải kết quả giám định pháp chứng.</p>}
            </div>
          )}

          {regions.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {regions.map((region) => (
                <button
                  type="button"
                  key={region.id}
                  onClick={() => setActiveRegionId(activeRegionId === region.id ? null : region.id)}
                  aria-pressed={activeRegionId === region.id}
                  className={'rounded-xl border p-3 text-left transition-all ' + (activeRegionId === region.id
                    ? 'border-amber-300/60 bg-amber-300/[0.08]'
                    : 'border-slate-700/70 bg-slate-900/50 hover:border-cyan-300/40')}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">{region.label}</p>
                    <Tag tone={activeRegionId === region.id ? 'warning' : 'info'}>{regionLabel(region.regionType)}</Tag>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{region.observation}</p>
                  {region.timestampSeconds !== null && result.scanMode === 'video_frame' && (
                    <p className="mt-2 text-[10px] font-mono text-cyan-200">Thời điểm: {formatTimestamp(region.timestampSeconds)}</p>
                  )}
                </button>
              ))}
            </div>
          )}

          {activeRegionId && (
            <div className="rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-3 text-xs leading-relaxed text-amber-50">
              {regions.find((region) => region.id === activeRegionId)?.observation || 'Vùng đã chọn.'}
            </div>
          )}
        </ReportSection>
      )}

      {hasVideoDetails && (
        <ReportSection title="Diễn biến trong video" icon={<Clock3 className="h-4 w-4" />} subtitle="Các khung hình và nhận xét theo đúng mốc thời gian có trong kết quả.">
          {videoSamples.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {videoSamples.map((sample, index) => (
                <figure key={index} className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950/50">
                  <img src={sample.previewUrl} alt={'Khung hình tại ' + formatTimestamp(sample.timestampSeconds)} className="aspect-video w-full object-cover" loading="lazy" />
                  <figcaption className="px-2.5 py-2 text-[10px] font-mono text-cyan-100">{formatTimestamp(sample.timestampSeconds)}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {result.videoEvidence && (
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/45 p-3 text-[11px] text-slate-300">
              <p>Claude đọc nội dung tại <strong className="text-white">{result.videoEvidence.claudeAnalyzedFrames.length}</strong> khung hình đại diện; Sightengine trả tín hiệu cho <strong className="text-white">{result.videoEvidence.sightengineFrames.length}</strong> khung hình trong luồng video.</p>
              <p className="mt-1 text-[10px] text-slate-500">Các mốc Claude chọn theo thay đổi cảnh kết hợp mốc phủ đầu–giữa–cuối. Đây không phải phân tích từng frame bằng Claude.</p>
            </div>
          )}
          {videoReviewRanges.length > 0 && (
            <div className="rounded-xl border border-amber-300/20 bg-amber-400/[0.045] p-3">
              <p className="text-xs font-bold text-amber-100">Khoảng thời gian có tín hiệu cần kiểm tra</p>
              <div className="mt-2 space-y-2">{videoReviewRanges.map((range, index) => (
                <div key={index} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
                  <span>{typeof range.startSeconds === 'number' ? formatTimestamp(range.startSeconds) : 'Không rõ mốc'} – {typeof range.endSeconds === 'number' ? formatTimestamp(range.endSeconds) : 'Không rõ mốc'}</span>
                  <span className="text-slate-400">{range.frameCount} khung hình có tín hiệu</span>
                </div>
              ))}</div>
              {videoStrongRanges.length > 0 && <p className="mt-2 text-[10px] leading-relaxed text-slate-400">{videoStrongRanges.filter((range) => range.frameCount >= 2).length} khoảng có tín hiệu mạnh lặp lại ở các khung hình gần nhau; tín hiệu đơn lẻ được giữ ở mức cần kiểm chứng.</p>}
            </div>
          )}
          {(result.videoFrameAnalyses?.length || 0) > 0 && (
            <div className="space-y-2">
              {result.videoFrameAnalyses?.map((frame, index) => (
                <article key={index} className="flex gap-3 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
                  <span className="h-fit shrink-0 rounded-lg border border-cyan-300/20 bg-cyan-300/[0.08] px-2.5 py-1.5 text-[10px] font-mono text-cyan-100">{formatTimestamp(frame.timestampSeconds)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-slate-200">{frame.summary}</p>
                    {(frame.visualChanges?.length || 0) > 0 && (
                      <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-slate-400">
                        {frame.visualChanges.map((change, changeIndex) => <li key={changeIndex}>• {change}</li>)}
                      </ul>
                    )}
                    {(frame.regionIds?.length || 0) > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {frame.regionIds.map((regionId) => {
                          const linked = regions.find((region) => region.id === regionId);
                          return linked ? (
                            <button key={regionId} type="button" onClick={() => setActiveRegionId(regionId)} className="rounded-full border border-cyan-300/25 bg-cyan-300/[0.06] px-2 py-1 text-[10px] text-cyan-100 hover:bg-cyan-300/[0.12]">
                              Xem vùng: {linked.label}
                            </button>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </ReportSection>
      )}

      {engineComparison && (
        <ReportSection title="Vai trò và độ phủ bộ phân tích" icon={<ScanEye className="h-4 w-4" />} subtitle="Hai engine có nhiệm vụ riêng; không cộng điểm theo cách thay thế lẫn nhau.">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3.5">
            <p className="text-xs font-semibold leading-relaxed text-slate-100">{engineComparison.label}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-700/70 bg-slate-950/45 p-3">
                <p className="text-[11px] font-extrabold text-cyan-100">Sightengine · Detector media</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">Kiểm tra tín hiệu AI-generated và thao túng khuôn mặt/Deepfake.</p>
                <p className="mt-2 text-[10px] text-slate-400">{engineComparison.sightengine?.status === 'completed' ? 'Có phản hồi detector' : 'Chưa có phản hồi detector đầy đủ'}</p>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-950/45 p-3">
                <p className="text-[11px] font-extrabold text-violet-100">Claude · Phân tích nội dung</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">Đọc chữ/OCR, mô tả nội dung nhìn thấy, đối tượng và ngữ cảnh.</p>
                <p className="mt-2 text-[10px] text-slate-400">{engineComparison.claude?.status === 'completed' ? 'Đã trả phần đọc nội dung' : 'Chưa có phần đọc nội dung hoàn chỉnh'}</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-slate-700/60 bg-slate-950/35 p-3">
              <p className="text-[11px] font-bold text-white">Độ phủ dữ liệu: {evidenceCoverage === 'two_engine_review' ? 'Đủ dữ liệu từ hai vai trò' : evidenceCoverage === 'partial_review' ? 'Đang ở mức kiểm tra một phần' : 'Chưa đủ dữ liệu'}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{engineComparison.note}</p>
              {evidenceLimitations.length > 0 && (
                <ul className="mt-2 space-y-1 text-[10px] leading-relaxed text-slate-400">
                  {evidenceLimitations.slice(0, 3).map((item, index) => <li key={index}>• {item}</li>)}
                </ul>
              )}
            </div>
          </div>
        </ReportSection>
      )}

      {provenance && (
        <ReportSection title="Nguồn gốc và Content Credentials" icon={<ShieldCheck className="h-4 w-4" />} subtitle="Kiểm tra cục bộ trên tệp gốc; mã băm và metadata không được gửi lên máy chủ.">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3.5">
            <p className="text-xs font-bold text-white">
              {provenance.c2pa.markerStatus === 'found' ? 'Đã tìm thấy vị trí metadata có dấu C2PA/JUMBF' : provenance.c2pa.markerStatus === 'not_found' ? 'Chưa tìm thấy dấu Content Credentials trong định dạng được hỗ trợ' : provenance.c2pa.markerStatus === 'unsupported' ? 'Định dạng tệp này chưa được hỗ trợ kiểm tra metadata' : 'Không thể đọc cấu trúc metadata của tệp'}
            </p>
            {provenance.c2pa.markers.length > 0 && <ul className="mt-2 space-y-1 text-[11px] text-slate-300">{provenance.c2pa.markers.map((marker, index) => <li key={index}>• {marker}</li>)}</ul>}
            {provenance.sha256 && <p className="mt-3 break-all font-mono text-[10px] text-cyan-100">SHA-256: {provenance.sha256}</p>}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">Đây chỉ là dò vị trí dấu metadata, chưa đọc manifest và chưa xác minh chữ ký, chứng thư hay người phát hành. Có dấu không đồng nghĩa nội dung đúng; không có dấu cũng không chứng minh nội dung giả.</p>
          </div>
        </ReportSection>
      )}

      {findings.length > 0 && (
        <ReportSection title="Tất cả dấu hiệu và bằng chứng" icon={<AlertTriangle className="h-4 w-4" />} subtitle="Không cắt bớt danh sách. Mỗi thẻ chỉ xuất hiện khi có bằng chứng hoặc giải thích thực tế.">
          <div className="space-y-3">
            {findings.map((item, index) => (
              <article key={item.key} className="rounded-xl border border-slate-700/70 bg-slate-900/55 p-3.5 sm:p-4">
                <div className="flex items-start gap-3">
                  <span className={'mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ' + toneClasses[item.tone].dot} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs font-bold leading-relaxed text-white">{item.title}</h4>
                      <Tag tone={item.tone}>{item.tone === 'danger' ? 'Đáng ngờ' : item.tone === 'warning' ? 'Cần xác minh' : 'Thông tin ghi nhận'}</Tag>
                    </div>
                    {item.evidence && <p className="mt-2 text-xs leading-relaxed text-slate-200">{item.evidence}</p>}
                    {item.detail && <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{item.detail}</p>}
                    {item.area && <p className="mt-2 text-[10px] text-cyan-100">Vị trí liên quan: {item.area}</p>}
                    {item.source && <p className="mt-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Căn cứ: {item.source}</p>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </ReportSection>
      )}

      {privacyDetected && (
        <ReportSection title="Thông tin cá nhân cần bảo vệ" icon={<LockKeyhole className="h-4 w-4" />}>
          <div className="rounded-xl border border-amber-300/25 bg-amber-400/[0.06] p-3.5">
            {textList(privacy?.categories).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {textList(privacy?.categories).map((item, index) => <Tag key={index} tone="warning">{item}</Tag>)}
              </div>
            )}
            {textValue(privacy?.note) && <p className="mt-2 text-xs leading-relaxed text-slate-200">{privacy?.note}</p>}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">Báo cáo chỉ nêu loại thông tin và vị trí cần chú ý, không hiển thị lại giá trị riêng tư.</p>
          </div>
        </ReportSection>
      )}

      {links.length > 0 && (
        <ReportSection title="Liên kết xuất hiện trong nội dung" icon={<Link2 className="h-4 w-4" />}>
          <div className="space-y-2">
            {links.map((link, index) => (
              <article key={index} className="rounded-xl border border-amber-300/20 bg-amber-400/[0.045] p-3">
                <p className="break-all font-mono text-xs text-amber-50">{link.url}</p>
                {textValue(link.warning) && <p className="mt-2 text-xs leading-relaxed text-slate-300">{link.warning}</p>}
              </article>
            ))}
            <p className="text-[10px] leading-relaxed text-slate-500">Việc nhận diện đường dẫn không đồng nghĩa hệ thống đã truy cập hoặc xác minh trang đích.</p>
          </div>
        </ReportSection>
      )}

      {unverifiedItems.length > 0 && (
        <ReportSection title="Thông tin còn cần xác minh" icon={<Info className="h-4 w-4" />}>
          <ul className="space-y-2">
            {unverifiedItems.map((item, index) => (
              <li key={index} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </ReportSection>
      )}

      {recommendations.length > 0 && (
        <ReportSection title="Hướng xử lý phù hợp" icon={<ShieldCheck className="h-4 w-4" />} subtitle="Gợi ý được lấy từ chính nội dung phân tích, không tự thêm các bước không liên quan.">
          <div className="space-y-2">
            {recommendations.map((item, index) => (
              <div key={index} className="flex items-start gap-3 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <p className="text-xs leading-relaxed text-slate-200">{item}</p>
              </div>
            ))}
          </div>
          {result.youthRisks?.detected && textValue(result.youthRisks.emergencyNotice) && (
            <p className="rounded-xl border border-rose-300/25 bg-rose-400/[0.06] p-3 text-xs leading-relaxed text-rose-100">{result.youthRisks.emergencyNotice}</p>
          )}
        </ReportSection>
      )}

      {findings.length === 0 && result.overallStatus === 'no_obvious_anomalies' && !result.isHeuristicNotice && (
        <EmptySafe>Chưa ghi nhận bằng chứng đáng ngờ trong dữ liệu đã kiểm tra. Đây không phải xác nhận tuyệt đối rằng nội dung là thật hoặc an toàn.</EmptySafe>
      )}

      <footer className="flex items-start gap-2 rounded-xl border border-slate-700/60 bg-slate-950/35 p-3 text-[10px] leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-200" />
        <span>{showLimit} Không chia sẻ mật khẩu, mã OTP hoặc thông tin riêng tư dựa trên một nội dung chưa được xác minh.</span>
      </footer>

      {contextFlags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {contextFlags.map((flag, index) => <Tag key={index} tone="warning">{flag}</Tag>)}
        </div>
      )}
    </div>
  );
};

export default ScanResultReport;
