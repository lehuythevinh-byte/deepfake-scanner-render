import React, { useState, useRef, useEffect } from 'react';
import { MessageTransactionReview } from './MessageTransactionReview';
import { SpecializedMediaPanel } from './SpecializedMediaPanel';
import { ActiveTab, ScanMode, ThreatScanResult } from '../types';
import { ResultFeedback } from './ResultFeedback';
import { compressImage, formatBytes, CompressionResult } from '../utils/imageCompressor';
import { calculateFrameDifference, selectAdaptiveVideoTimestamps } from '../utils/videoSceneSamplingCore.mjs';
import { inspectOriginalMedia } from '../utils/mediaProvenance';
import { buildVideoEvidencePresentation, type VideoEvidencePresentation } from '../utils/videoEvidencePresentation.mjs';
import { visualRegionPercentBox } from '../utils/visualRegionGeometry.mjs';
import { 
  Upload, 
  FileText, 
  X, 
  AlertTriangle, 
  CheckCircle, 
  Search, 
  ArrowRight, 
  ShieldCheck, 
  AlertOctagon, 
  Eye, 
  Info, 
  RefreshCw, 
  Lock,
  Layers,
  Sparkles,
  MessageSquare,
  Image as ImageIcon,
  Mic,
  Quote,
  ShieldAlert,
  UserCheck,
  HelpCircle,
  PhoneCall,
  ExternalLink,
  ChevronRight,
  BookOpen,
  Bot,
  Zap,
  Clock,
  Gauge,
  ScanEye,
  Activity,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export const SCAN_STAGES = [
  {
    id: 1,
    title: 'Bước 1: Nén & tối ưu dung lượng ảnh (Client-side)',
    description: 'Tự động co giãn kích thước khung hình và nén WebP/JPEG, giảm 80-95% độ trễ truyền dữ liệu mạng.',
  },
  {
    id: 2,
    title: 'Bước 2: Hiểu nội dung & trích xuất dữ kiện',
    description: 'Phân loại tự động hội thoại, tài liệu, giao dịch, hình ảnh; trích xuất chữ, số liệu, vai trò và mốc thời gian.',
  },
  {
    id: 3,
    title: 'Bước 3: Phân tích ngữ cảnh bằng Claude',
    description: 'Tóm tắt trọng tâm, kiểm tra phép tính, tìm mâu thuẫn và điểm cần xác minh; không mặc định giao dịch là lừa đảo.',
  },
  {
    id: 4,
    title: 'Bước 4: Đối chiếu bằng chứng & detector',
    description: 'Sightengine kiểm tra AI/Deepfake; Claude phân tích nội dung; máy chủ tự kiểm tra các phép tính có cấu trúc.',
  },
  {
    id: 5,
    title: 'Bước 5: Hoàn tất kết quả phân tích an toàn số',
    description: 'Tổng hợp dữ liệu, phân loại nhãn khoa học chuẩn mực và khuyến nghị quy trình 4 bước phòng vệ.',
  },
];

interface ScannerModuleProps {
  onTabChange: (tab: ActiveTab) => void;
}

export const ScannerModule: React.FC<ScannerModuleProps> = ({ onTabChange }) => {
  // Mode selection
  const [scanMode, setScanMode] = useState<ScanMode>('image');

  // Shared file state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [contextualNotes, setContextualNotes] = useState<string>('');
  const [isVideoSampling, setIsVideoSampling] = useState<boolean>(false);
  const [originalVideoName, setOriginalVideoName] = useState<string | null>(null);
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<number | null>(null);
  const [videoFrameSamples, setVideoFrameSamples] = useState<Array<{ file: File; timestampSeconds: number; previewUrl: string }>>([]);

  // Mode C: Message & Scam inputs
  const [senderName, setSenderName] = useState<string>('');
  const [senderPlatform, setSenderPlatform] = useState<string>('Zalo');
  const [messageText, setMessageText] = useState<string>('');
  const [messagePrivacyConsent, setMessagePrivacyConsent] = useState<boolean>(false);
  const [extractedLinks, setExtractedLinks] = useState<string>('');

  // Execution states
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [threatResult, setThreatResult] = useState<ThreatScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [showScenariosModal, setShowScenariosModal] = useState<boolean>(false);
  const [dynamicScenarios, setDynamicScenarios] = useState<any[]>([]);
  const [dynamicSources, setDynamicSources] = useState<{ title: string; url: string }[]>([]);
  const [dynamicSourceStatus, setDynamicSourceStatus] = useState<'web_grounded' | 'ai_only'>('ai_only');
  const [dynamicScenariosUpdatedAt, setDynamicScenariosUpdatedAt] = useState<string | null>(null);
  const [dynamicScenariosNextRefreshAt, setDynamicScenariosNextRefreshAt] = useState<string | null>(null);
  const [dynamicScenarioLoading, setDynamicScenarioLoading] = useState(false);
  const [dynamicScenarioError, setDynamicScenarioError] = useState('');

  const loadDynamicScenarios = async (force = false) => {
    setDynamicScenarioLoading(true);
    setDynamicScenarioError('');
    try {
      const response = force
        ? await fetch('/api/threat-intelligence/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}), cache: 'no-store' })
        : await fetch('/api/threat-intelligence/scenarios', { credentials: 'same-origin', cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Không tải được tình huống AI.');
      setDynamicScenarios(Array.isArray(data.scenarios) ? data.scenarios : []);
      setDynamicSources(Array.isArray(data.sources) ? data.sources : []);
      setDynamicSourceStatus(data.sourceStatus === 'web_grounded' ? 'web_grounded' : 'ai_only');
      setDynamicScenariosUpdatedAt(data.updatedAt || null);
      setDynamicScenariosNextRefreshAt(data.nextRefreshAt || null);
    } catch (error: any) {
      setDynamicScenarioError(error?.message || 'Không tải được tình huống AI.');
    } finally {
      setDynamicScenarioLoading(false);
    }
  };

  // AI Speed optimization & 5-step progression states
  const [currentProgressStep, setCurrentProgressStep] = useState<number>(1);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [scanDurationSeconds, setScanDurationSeconds] = useState<number>(0);
  const [lastScanDuration, setLastScanDuration] = useState<number | null>(null);
  const [compressionStats, setCompressionStats] = useState<CompressionResult | null>(null);
  const [autoCompress, setAutoCompress] = useState<boolean>(true);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [selectedVisualRegionId, setSelectedVisualRegionId] = useState<string | null>(null);

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean preview URL when file changes
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => () => {
    videoFrameSamples.forEach((sample) => {
      if (sample.previewUrl && sample.previewUrl.startsWith('blob:')) URL.revokeObjectURL(sample.previewUrl);
    });
  }, [videoFrameSamples]);

  const handleFileSelection = (file: File) => {
    setSelectedVisualRegionId(null);
    if (scanMode === 'message_scam') setMessagePrivacyConsent(false);
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name);
    if (isVideo && file.size > 25 * 1024 * 1024) {
      setScanError('Video quá lớn. Vui lòng chọn video nhỏ hơn 25MB.');
      return;
    }
    if (!isVideo && file.size > 20 * 1024 * 1024) {
      setScanError('Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 20MB.');
      return;
    }
    const validImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!isVideo && !validImageTypes.includes(file.type)) {
      setScanError('Định dạng không được hỗ trợ. Vui lòng chọn PNG, JPEG, WEBP hoặc video MP4/WEBM.');
      return;
    }
    setScanError(null);
    setThreatResult(null);
    setSelectedVideoFile(null);
    setVideoDurationSeconds(null);
    setVideoFrameSamples([]);
    setIsVideoSampling(false);
    setOriginalVideoName(null);

    if (isVideo) {
      setScanError('Đang đọc video và chọn tối đa 5 khung hình theo thay đổi cảnh...');
      setSelectedFile(null);
      setPreviewUrl(null);
      setCompressionStats(null);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      const videoBlobUrl = URL.createObjectURL(file);

      const waitForMetadata = new Promise<void>((resolve, reject) => {
        const onLoaded = () => { cleanup(); resolve(); };
        const onError = () => { cleanup(); reject(new Error('Không thể giải mã video.')); };
        const cleanup = () => {
          video.removeEventListener('loadedmetadata', onLoaded);
          video.removeEventListener('error', onError);
        };
        video.addEventListener('loadedmetadata', onLoaded, { once: true });
        video.addEventListener('error', onError, { once: true });
      });

      video.src = videoBlobUrl;
      video.load();

      const seekVideoTo = async (timestampSeconds: number): Promise<void> => {
        if (Math.abs(video.currentTime - timestampSeconds) < 0.04 && video.readyState >= 2) return;
        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            window.clearTimeout(timeout);
            video.removeEventListener('seeked', onSeeked);
            video.removeEventListener('error', onError);
          };
          const timeout = window.setTimeout(() => { cleanup(); reject(new Error('Quá thời gian đọc khung hình video.')); }, 10000);
          const onSeeked = () => { cleanup(); resolve(); };
          const onError = () => { cleanup(); reject(new Error('Không giải mã được khung hình video.')); };
          video.addEventListener('seeked', onSeeked, { once: true });
          video.addEventListener('error', onError, { once: true });
          try { video.currentTime = timestampSeconds; } catch (error) { cleanup(); reject(error); }
        });
      };

      const probeSceneChanges = async (duration: number): Promise<Array<{ timestampSeconds: number; changeScore: number }>> => {
        const width = 48, height = 27;
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return [];
        const probeCount = Math.min(30, Math.max(8, Math.ceil(duration / 20)));
        const candidates: Array<{ timestampSeconds: number; changeScore: number }> = [];
        let previousLuma: Uint8Array | null = null;
        for (let index = 0; index < probeCount; index++) {
          const timestampSeconds = Math.max(0, Math.min(duration - Math.min(0.03, duration * 0.01), duration * ((index + 0.5) / probeCount)));
          await seekVideoTo(timestampSeconds);
          context.drawImage(video, 0, 0, width, height);
          const pixels = context.getImageData(0, 0, width, height).data;
          const luma = new Uint8Array(width * height);
          for (let pixel = 0, offset = 0; pixel < luma.length; pixel++, offset += 4) {
            luma[pixel] = Math.round(0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2]);
          }
          if (previousLuma) candidates.push({ timestampSeconds, changeScore: calculateFrameDifference(previousLuma, luma) });
          previousLuma = luma;
        }
        return candidates;
      };

      const extractFrame = async (timestampSeconds: number, index: number): Promise<{ file: File; timestampSeconds: number }> => {
        await seekVideoTo(timestampSeconds);
        const sourceWidth = video.videoWidth || 640;
        const sourceHeight = video.videoHeight || 360;
        const scale = Math.min(1, 1280 / Math.max(sourceWidth, sourceHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Trình duyệt không hỗ trợ xử lý khung hình video.');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
        if (!blob) throw new Error('Không thể xuất khung hình video.');
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        return { file: new File([blob], 'frame_' + index + '_' + baseName + '.jpg', { type: 'image/jpeg' }), timestampSeconds };
      };

      void (async () => {
        try {
          await waitForMetadata;
          const duration = Number(video.duration);
          if (!Number.isFinite(duration) || duration <= 0) throw new Error('Không đọc được thời lượng video.');
          if (duration > 600) throw new Error('Video dài tối đa 10 phút ở luồng xử lý bất đồng bộ.');
          const sceneCandidates = await probeSceneChanges(duration);
          const isLongVideo = duration > 60;
          const targetTimes = selectAdaptiveVideoTimestamps(sceneCandidates, duration, {
            maxSamples: isLongVideo ? 12 : 5,
            minDistanceSeconds: Math.min(isLongVideo ? Math.max(1.5, duration / 24) : 1.1, duration / 4),
          });
          const samples: Array<{ file: File; timestampSeconds: number }> = [];
          for (let index = 0; index < targetTimes.length; index++) {
            samples.push(await extractFrame(targetTimes[index], index + 1));
          }
          if (!samples.length) throw new Error('Không trích xuất được khung hình nào.');
          setSelectedVideoFile(file);
          setVideoDurationSeconds(duration);
          const previewSamples = samples.map((sample) => ({ ...sample, previewUrl: URL.createObjectURL(sample.file) }));
          setVideoFrameSamples(previewSamples);
          setSelectedFile(samples[0].file);
          setIsVideoSampling(true);
          setOriginalVideoName(file.name);
          setPreviewUrl(previewSamples[0].previewUrl);
          const firstCompressed = await compressImage(samples[0].file, 1280, 0.9);
          setCompressionStats(firstCompressed);
          setScanError(null);
        } catch (error: any) {
          setScanError(error?.message || 'Không thể trích xuất khung hình từ video.');
          setSelectedVideoFile(null);
          setVideoFrameSamples([]);
        } finally {
          URL.revokeObjectURL(videoBlobUrl);
          video.removeAttribute('src');
          video.load();
        }
      })();
      return;
    }

    setSelectedFile(file);
    setCompressionStats(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    compressImage(file, 2576, 0.9)
      .then((result) => setCompressionStats(result))
      .catch((error) => console.warn('Lỗi xem trước nén ảnh:', error));
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const cancelSelection = () => {
    setSelectedFile(null);
    setSelectedVideoFile(null);
    setVideoDurationSeconds(null);
    setVideoFrameSamples([]);
    setIsVideoSampling(false);
    setOriginalVideoName(null);
    setPreviewUrl(null);
    setThreatResult(null);
    setScanError(null);
    setCompressionStats(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Quick preset loaders for all 3 modes
  const loadModeSample = (sampleType: string) => {
    setMessagePrivacyConsent(false);
    cancelSelection();

    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (sampleType === 'face_swap') {
      setScanMode('image');
      ctx.fillStyle = '#172941';
      ctx.fillRect(0, 0, 600, 400);
      const grad = ctx.createRadialGradient(300, 200, 50, 300, 200, 250);
      grad.addColorStop(0, '#23395d');
      grad.addColorStop(1, '#0e1828');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 600, 400);
      ctx.fillStyle = '#f0c49f';
      ctx.beginPath();
      ctx.ellipse(300, 190, 95, 125, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('[CHÂN DUNG NGHI HOÁN ĐỔI KHUÔN MẶT - FACE SWAP]', 40, 370);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'demo_face_swap_sample.png', { type: 'image/png' });
          handleFileSelection(file);
          setContextualNotes('Ảnh đại diện nhận từ một tài khoản lạ nhắn tin nhờ bình chọn cuộc thi.');
        }
      });
    } else if (sampleType === 'voice_money_msg') {
      setScanMode('message_scam');
      setSenderName('Mẹ (Tài khoản Zalo mới tạo)');
      setSenderPlatform('Zalo');
      setMessageText('Con ơi, mẹ đang ngoài đường xe bị va quẹt phải bồi thường gấp 500 nghìn cho người ta, mẹ quên mang ví. Con bắn ngay vào số tài khoản 0987654321 ngân hàng MB Bank tên NGUYEN VAN A cho chú nhé! Khẩn cấp con nhé!');
      setExtractedLinks('STK: 0987654321 - MB Bank');
      setContextualNotes('Tin nhắn kèm 1 file ghi âm giọng nói giống mẹ nhưng hơi rè và gấp gáp.');

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 600, 400);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('TIN NHẮN ZALO TỪ "MẸ"', 50, 80);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px sans-serif';
      ctx.fillText('▶ [Tin nhắn thoại 0:14]: "Con ơi mẹ bị va quẹt xe bồi thường gấp..."', 50, 130);
      ctx.fillText('STK: 0987654321 - MB Bank - NGUYEN VAN A', 50, 170);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'screenshot_urgent_voice_msg.png', { type: 'image/png' });
          handleFileSelection(file);
        }
      });
    } else if (sampleType === 'otp_theft_msg') {
      setScanMode('message_scam');
      setSenderName('Minh Hoàng (Bạn cùng lớp)');
      setSenderPlatform('Messenger');
      setMessageText('Ê Hoàng ơi, tao đang tham gia bình chọn ảnh thi STEM trường mình, tao gửi mã bình chọn về số điện thoại mày rồi đó, đọc cho tao 6 số đó liền nha để tao kịp nộp trước giờ chót!');
      setExtractedLinks('');
      setContextualNotes('Ngay sau đó máy nhận được tin nhắn SMS chứa mã kích hoạt Zalo.');

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 600, 400);
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('MESSENGER: "MINH HOÀNG" HỎI MÃ OTP', 50, 90);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px sans-serif';
      ctx.fillText('"Đọc cho tao 6 số vừa gửi về máy mày liền nha!"', 50, 140);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'screenshot_otp_request.png', { type: 'image/png' });
          handleFileSelection(file);
        }
      });
    } else if (sampleType === 'authentic_study') {
      setScanMode('image');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 600, 400);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('ẢNH TÀI LIỆU HỌC TẬP CHÂN THỰC', 60, 190);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px sans-serif';
      ctx.fillText('Ảnh chụp bài làm nhóm môn Khoa học tự nhiên lớp 8', 60, 230);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'authentic_study_doc.png', { type: 'image/png' });
          handleFileSelection(file);
          setContextualNotes('Ảnh chụp bài tập nhóm từ bàn học gửi cho bạn cùng lớp.');
        }
      });
    }
  };

  // Run the multi-layered scan with 5 visual stages and client-side compression
  const handleStartScan = async () => {
    if (scanMode === 'message_scam' && !messagePrivacyConsent) {
      setScanError('Hãy xác nhận đồng ý gửi nội dung đến máy chủ và Claude trước khi phân tích. Phần kiểm tra cục bộ không gửi dữ liệu đi.');
      return;
    }
    setIsScanning(true);
    setSelectedVisualRegionId(null);
    setScanError(null);
    setThreatResult(null);
    setCurrentProgressStep(1);
    setProgressPercent(12);
    setProcessingStep('Bước 1/5: Đang nén & tối ưu dung lượng ảnh (Client-side Fast-Path)...');

    const startTime = performance.now();
    setScanDurationSeconds(0);

    // Live timer
    const timerInterval = setInterval(() => {
      setScanDurationSeconds((performance.now() - startTime) / 1000);
    }, 500);

    let progressInterval: any = null;

    try {
      const isVideoScan = Boolean(selectedVideoFile && videoFrameSamples.length > 0);
      let base64Data = '';
      let fileMime = '';
      let rawVideoBase64 = '';
      let compressedVideoFrames: Array<{ timestampSeconds: number; imageDataUri: string }> = [];

      if (isVideoScan && selectedVideoFile) {
        const videoDataUri = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Không đọc được tệp video.'));
          reader.readAsDataURL(selectedVideoFile);
        });
        rawVideoBase64 = videoDataUri.replace(/^data:video\/[^;]+;base64,/i, '');
        const longClip = Number(videoDurationSeconds) > 60;
        const compressionProfiles = longClip
          ? [{ dimension: 1120, quality: 0.84 }, { dimension: 960, quality: 0.76 }, { dimension: 800, quality: 0.66 }]
          : [{ dimension: 1120, quality: 0.84 }, { dimension: 960, quality: 0.76 }];
        let selectedFramePayloads: Array<{ timestampSeconds: number; imageDataUri: string }> | null = null;
        for (const profile of compressionProfiles) {
          const compressed = await Promise.all(videoFrameSamples.map(async (sample) => {
            const output = await compressImage(sample.file, profile.dimension, profile.quality);
            return { timestampSeconds: sample.timestampSeconds, imageDataUri: output.base64, sizeBytes: output.compressedSize };
          }));
          const combinedBytes = compressed.reduce((sum, frame) => sum + frame.sizeBytes, 0);
          const largestFrameBytes = Math.max(...compressed.map((frame) => frame.sizeBytes), 0);
          if (combinedBytes <= 8 * 1024 * 1024 && (!longClip || largestFrameBytes <= Math.floor(1.5 * 1024 * 1024))) {
            selectedFramePayloads = compressed.map(({ timestampSeconds, imageDataUri }) => ({ timestampSeconds, imageDataUri }));
            break;
          }
        }
        if (!selectedFramePayloads) {
          throw new Error('Tổng dung lượng 12 khung hình mẫu vẫn vượt 8MB sau khi nén. Hãy chọn video có độ phức tạp hình ảnh thấp hơn hoặc video ngắn hơn.');
        }
        compressedVideoFrames = selectedFramePayloads;
      } else if (selectedFile) {
        let comp = compressionStats;
        if (!comp) {
          comp = await compressImage(selectedFile, 2048, 0.86);
          setCompressionStats(comp);
        }
        base64Data = comp.base64;
        fileMime = comp.mimeType;
      }

      setProgressPercent(28);
      setCurrentProgressStep(2);
      setProcessingStep('Bước 2/5: Đang trích xuất đặc trưng thị giác, OCR và siêu dữ liệu...');

      // Brief delay for visual smoothness of step transition
      await new Promise((resolve) => setTimeout(resolve, 80));

      setCurrentProgressStep(3);
      setProgressPercent(48);
      setProcessingStep(isVideoScan ? (Number(videoDurationSeconds) > 60 ? 'Bước 3/5: Đang chuẩn bị job video dài, tối đa 12 khung hình đại diện theo cảnh...' : 'Bước 3/5: Sightengine quét video theo khoảng 1 giây, Claude đọc tối đa 5 khung hình đại diện theo cảnh...') : 'Bước 3/5: Sightengine và Claude đang phân tích song song...');

      // Incremental progress ticker while awaiting AI server response
      progressInterval = setInterval(() => {
        setProgressPercent((prev) => (prev < 86 ? prev + 3 : prev));
      }, 220);

      const scanRequestBody = {
        scanMode: isVideoScan ? 'video_frame' : scanMode,
        mediaType: isVideoScan ? 'video' : 'image',
        imageBase64: isVideoScan ? undefined : base64Data,
        mimeType: isVideoScan ? undefined : fileMime,
        videoBase64: isVideoScan ? rawVideoBase64 : undefined,
        videoMimeType: isVideoScan ? (selectedVideoFile?.type || (/\.webm$/i.test(selectedVideoFile?.name || '') ? 'video/webm' : 'video/mp4')) : undefined,
        videoDurationSeconds: isVideoScan ? videoDurationSeconds : undefined,
        videoFrames: isVideoScan ? compressedVideoFrames : undefined,
        fileName: isVideoScan ? (selectedVideoFile?.name || 'uploaded-video') : (selectedFile?.name || 'input_content'),
        contextualNotes: contextualNotes.trim(),
        messageData: scanMode === 'message_scam' ? {
          senderName: senderName.trim(),
          senderPlatform: senderPlatform,
          messageText: messageText.trim(),
          extractedLinks: extractedLinks.trim(),
        } : undefined,
      };
      let result: any;
      if (isVideoScan && Number(videoDurationSeconds) > 60) {
        const queuedResponse = await fetch('/api/video-jobs', {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(scanRequestBody),
        });
        const queued = await queuedResponse.json().catch(() => ({}));
        if (!queuedResponse.ok || !queued.success || !queued.job?.id) {
          throw new Error(queued.message || 'Không thể đưa video vào hàng đợi xử lý.');
        }
        setProcessingStep('Bước 3/5: Video đã vào hàng đợi; đang theo dõi tiến trình xử lý bất đồng bộ...');
        const pollStartedAt = Date.now();
        let finished = false;
        while (!finished && Date.now() - pollStartedAt < 16 * 60 * 1000) {
          await new Promise((resolve) => window.setTimeout(resolve, 1400));
          const statusResponse = await fetch('/api/video-jobs/' + encodeURIComponent(queued.job.id), {
            credentials: 'same-origin', cache: 'no-store',
          });
          const statusPayload = await statusResponse.json().catch(() => ({}));
          if (!statusResponse.ok || !statusPayload.success || !statusPayload.job) {
            throw new Error(statusPayload.message || 'Không tải được trạng thái job video.');
          }
          const job = statusPayload.job;
          const serverProgress = Math.min(90, 50 + Number(job.progress || 0) * 0.4);
          setProgressPercent((previous) => Math.max(previous, serverProgress));
          setProcessingStep('Bước 3/5: ' + String(job.stage || 'Đang xử lý video') + ' · ' + Math.round(Number(job.progress || 0)) + '%');
          if (job.status === 'completed' && job.result?.success) {
            result = job.result;
            finished = true;
          } else if (job.status === 'failed') {
            throw new Error(job.error?.message || 'Worker không hoàn thành được video.');
          }
        }
        if (!finished) throw new Error('Job video vượt quá thời gian chờ 16 phút. Hãy thử lại với video ngắn hơn.');
      } else {
        const response = await fetch('/api/scan', {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(scanRequestBody),
        });
        result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || 'Có lỗi xảy ra trong quá trình phân tích.');
      }

      if (progressInterval) clearInterval(progressInterval);
      if (!result?.success || !result?.data) {
        throw new Error(result?.message || 'Máy chủ không trả về báo cáo giám định hợp lệ.');
      }

      setCurrentProgressStep(4);
      setProgressPercent(92);
      setProcessingStep('Bước 4/5: Đang đánh giá 6 tầng nguy cơ & tổng hợp chỉ dẫn an toàn THCS...');
      await new Promise((resolve) => setTimeout(resolve, 100));

      setCurrentProgressStep(5);
      setProgressPercent(100);
      setProcessingStep('Bước 5/5: Hoàn tất kết quả phân tích an toàn số!');

      const totalSec = (performance.now() - startTime) / 1000;
      setLastScanDuration(totalSec);

      let mediaProvenance: Awaited<ReturnType<typeof inspectOriginalMedia>> | undefined;
      const originalMediaFile = isVideoScan ? selectedVideoFile : selectedFile;
      if (originalMediaFile) {
        try { mediaProvenance = await inspectOriginalMedia(originalMediaFile); }
        catch { /* Supplementary inspection must never block a completed scan. */ }
      }
      setThreatResult({ ...result.data, mediaProvenance, isHeuristicNotice: Boolean(result.isHeuristicNotice) } as ThreatScanResult);
    } catch (err: any) {
      console.error('Scan request error:', err);
      setScanError(err?.message || 'Chưa kết nối được máy chủ Claude API. Bạn kiểm tra mạng rồi thử lại nhé.');
    } finally {
      clearInterval(timerInterval);
      if (progressInterval) clearInterval(progressInterval);
      setIsScanning(false);
    }
  };

  const detectorData = threatResult?.providerComparison?.sightengine;
  const videoEvidencePresentation: VideoEvidencePresentation = buildVideoEvidencePresentation({
    durationSeconds: threatResult?.videoEvidence?.durationSeconds ?? videoDurationSeconds,
    sampledFrames: videoFrameSamples.map((sample) => ({
      timestampSeconds: sample.timestampSeconds,
      previewUrl: sample.previewUrl,
    })),
    claudeAnalyses: threatResult?.videoFrameAnalyses || threatResult?.videoEvidence?.claudeFrameAnalyses || [],
    detectorFrames: threatResult?.videoEvidence?.sightengineFrames || detectorData?.frames || [],
  });
  const formatDetectorPercent = (value: number | null | undefined): string =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
      ? `${(value * 100).toFixed(1)}%`
      : 'Không có điểm';
  const regionTone = (regionType: string): { border: string; fill: string; text: string } => {
    switch (regionType) {
      case 'face': return { border: 'border-cyan-300', fill: 'bg-cyan-300/15', text: 'text-cyan-100' };
      case 'text': return { border: 'border-amber-300', fill: 'bg-amber-300/15', text: 'text-amber-100' };
      case 'object': return { border: 'border-emerald-300', fill: 'bg-emerald-300/15', text: 'text-emerald-100' };
      case 'background': return { border: 'border-sky-300', fill: 'bg-sky-300/15', text: 'text-sky-100' };
      case 'edit_boundary': return { border: 'border-rose-300', fill: 'bg-rose-300/15', text: 'text-rose-100' };
      case 'document_area': return { border: 'border-violet-300', fill: 'bg-violet-300/15', text: 'text-violet-100' };
      default: return { border: 'border-fuchsia-300', fill: 'bg-fuchsia-300/15', text: 'text-fuchsia-100' };
    }
  };
  const toDetectorScore = (value: unknown): number | null => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) return null;
    return value;
  };
  const aiGeneratedScore = toDetectorScore(threatResult?.scanMode === 'video_frame'
    ? detectorData?.summary?.aiGenerated?.max
    : detectorData?.aiGeneratedScore);
  const deepfakeScore = toDetectorScore(threatResult?.scanMode === 'video_frame'
    ? detectorData?.summary?.deepfake?.max
    : detectorData?.deepfakeScore);
  const detectorScoreSignal = (value: number | null): 'strong' | 'review' | 'quiet' | 'missing' =>
    value === null ? 'missing' : value >= 0.8 ? 'strong' : value >= 0.5 ? 'review' : 'quiet';
  const detectorScoreLabel = (value: number | null): string => {
    const signal = detectorScoreSignal(value);
    return signal === 'strong' ? 'Tín hiệu mạnh'
      : signal === 'review' ? 'Cần kiểm tra thêm'
        : signal === 'quiet' ? 'Chưa thấy tín hiệu rõ'
          : 'Chưa có dữ liệu';
  };
  const detectorScoreTone = (value: number | null): string => {
    const signal = detectorScoreSignal(value);
    return signal === 'strong' ? 'text-rose-300'
      : signal === 'review' ? 'text-amber-300'
        : signal === 'quiet' ? 'text-emerald-300'
          : 'text-slate-400';
  };
  const detectorBarTone = (value: number | null): string => {
    const signal = detectorScoreSignal(value);
    return signal === 'strong' ? 'bg-rose-400'
      : signal === 'review' ? 'bg-amber-300'
        : signal === 'quiet' ? 'bg-emerald-400'
          : 'bg-slate-600';
  };
  const contextAnalysis = threatResult?.contextAnalysis;
  const contextRiskLevel = contextAnalysis?.riskAssessment?.level || 'unverified';
  const hasExplicitRisk = Boolean(
    threatResult?.scamRisks?.detected
    || threatResult?.impersonationRisks?.detected
    || threatResult?.youthRisks?.detected
  );
  const effectiveRiskLevel = hasExplicitRisk && (contextRiskLevel === 'none' || contextRiskLevel === 'low')
    ? 'medium'
    : contextRiskLevel;
  const contentRiskLabel = effectiveRiskLevel === 'high'
    ? 'Rủi ro cao · cần xử lý'
    : effectiveRiskLevel === 'medium'
      ? 'Có dấu hiệu cần xác minh'
      : effectiveRiskLevel === 'low' || effectiveRiskLevel === 'none'
        ? 'Chưa thấy rủi ro rõ'
        : 'Chưa đủ căn cứ';
  const contentRiskTone = effectiveRiskLevel === 'high'
    ? 'border-rose-400/30 bg-rose-400/[0.08] text-rose-100'
    : effectiveRiskLevel === 'medium'
      ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-100'
      : effectiveRiskLevel === 'low' || effectiveRiskLevel === 'none'
        ? 'border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-100'
        : 'border-slate-600 bg-slate-800/60 text-slate-200';
  const riskRationaleRaw = contextAnalysis?.riskAssessment?.rationale
    || (hasExplicitRisk ? threatResult?.scamRisks?.explanation || threatResult?.impersonationRisks?.explanation : '')
    || (effectiveRiskLevel === 'none' || effectiveRiskLevel === 'low'
      ? 'Chưa nhận diện được dấu hiệu lừa đảo, mạo danh hoặc gây hại rõ ràng trong nội dung đã quét.'
      : 'Chưa có đủ dữ kiện để đưa ra nhận định chắc chắn về rủi ro.');
  const riskRationale = riskRationaleRaw.length > 260 ? riskRationaleRaw.slice(0, 257).trimEnd() + '…' : riskRationaleRaw;
  const suitabilityStatus = contextAnalysis?.studentSuitability?.status || 'unverified';
  const suitabilityLabel = suitabilityStatus === 'appropriate'
    ? 'Phù hợp với học sinh THCS'
    : suitabilityStatus === 'caution'
      ? 'Cần thận trọng'
      : suitabilityStatus === 'not_appropriate'
        ? 'Không phù hợp với học sinh THCS'
        : 'Chưa đủ dữ kiện đánh giá';
  const suitabilityTone = suitabilityStatus === 'appropriate'
    ? 'border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-100'
    : suitabilityStatus === 'caution'
      ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-100'
      : suitabilityStatus === 'not_appropriate'
        ? 'border-rose-400/30 bg-rose-400/[0.08] text-rose-100'
        : 'border-slate-600 bg-slate-800/60 text-slate-200';
  const studentFitRationaleRaw = contextAnalysis?.studentSuitability?.rationale
    || 'Chưa có đủ dữ kiện để đánh giá mức độ phù hợp với học sinh THCS.';
  const studentFitRationale = studentFitRationaleRaw.length > 220 ? studentFitRationaleRaw.slice(0, 217).trimEnd() + '…' : studentFitRationaleRaw;
  const actionGuidance = threatResult?.actionGuidance;
  const verifyActions = (actionGuidance?.step2Verify || []).filter(Boolean).slice(0, 2);
  const protectActions = (actionGuidance?.step3Protect || []).filter(Boolean).slice(0, 2);
  const helpActions = (actionGuidance?.step4GetHelp || []).filter(Boolean).slice(0, 2);
  const importantFacts = (contextAnalysis?.keyFacts || []).slice(0, 4);
  const shortExplanationRaw = contextAnalysis?.executiveSummary
    || threatResult?.imageContentAnalysis?.description
    || threatResult?.summary
    || 'Chưa trích xuất được nội dung đủ rõ để giải thích.';
  const shortExplanation = shortExplanationRaw.length > 460
    ? shortExplanationRaw.slice(0, 457).trimEnd() + '…'
    : shortExplanationRaw;
  const detectorHasSignal = (aiGeneratedScore !== null && aiGeneratedScore >= 0.5)
    || (deepfakeScore !== null && deepfakeScore >= 0.5);
  const detectorHasStrongSignal = (aiGeneratedScore !== null && aiGeneratedScore >= 0.8)
    || (deepfakeScore !== null && deepfakeScore >= 0.8);
  const headlineVerdict = Boolean(threatResult?.isHeuristicNotice)
    ? 'Kết quả tạm thời · cần quét lại'
    : detectorHasStrongSignal
      ? 'Có tín hiệu AI / Deepfake mạnh'
      : detectorHasSignal
        ? 'Có tín hiệu cần xác minh thêm'
        : effectiveRiskLevel === 'high'
          ? 'Nội dung có rủi ro cao'
          : effectiveRiskLevel === 'medium'
            ? 'Có dấu hiệu cần kiểm tra'
            : effectiveRiskLevel === 'low' || effectiveRiskLevel === 'none'
              ? 'Chưa thấy dấu hiệu đáng ngờ rõ'
              : 'Chưa đủ căn cứ kết luận';
  const headlineTone = Boolean(threatResult?.isHeuristicNotice)
    ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-100'
    : detectorHasStrongSignal || effectiveRiskLevel === 'high'
      ? 'border-rose-300/30 bg-rose-300/[0.08] text-rose-100'
      : detectorHasSignal || effectiveRiskLevel === 'medium'
        ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-100'
        : effectiveRiskLevel === 'low' || effectiveRiskLevel === 'none'
          ? 'border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-100'
          : 'border-slate-600 bg-slate-800/60 text-slate-200';
  const hasActionableRisk = hasExplicitRisk || effectiveRiskLevel === 'high' || effectiveRiskLevel === 'medium';
  const isPortraitContent = /chân dung|portrait/i.test(
    (contextAnalysis?.contentCategory || '') + ' ' + (contextAnalysis?.title || '') + ' ' + (contextAnalysis?.primaryTopic || '')
  );
  const calmActionPlan = threatResult?.scanMode === 'message_scam'
    ? {
        stop: 'Chưa cần thao tác khẩn cấp chỉ dựa trên nội dung hiện có. Nếu cuộc trò chuyện chuyển sang yêu cầu tiền, mã xác thực hoặc dữ liệu riêng tư, hãy dừng lại để kiểm tra trước.',
        verify: ['Nếu nội dung nhắc đến người thân, nhà trường hoặc tổ chức, hãy xác minh qua số điện thoại hay kênh liên hệ đã lưu từ trước.', 'Đọc lại toàn bộ cuộc trò chuyện; không dựa vào một câu hoặc ảnh chụp tách rời để kết luận.'],
        protect: ['Không gửi mật khẩu, mã OTP, mã khôi phục hoặc giấy tờ cá nhân khi chưa xác minh người nhận.', 'Không công khai số điện thoại, địa chỉ hoặc thông tin riêng tư của người khác.'],
        help: ['Trao đổi với cha mẹ hoặc giáo viên nếu người gửi gây áp lực, đe dọa hoặc yêu cầu giữ bí mật.', 'Lưu lại nội dung liên quan nếu phát sinh sự việc cần báo cáo.'],
      }
    : isPortraitContent
      ? {
          stop: 'Chưa cần xử lý khẩn cấp chỉ dựa trên một ảnh chân dung. Không gán danh tính hoặc câu chuyện cho người trong ảnh khi chưa có nguồn xác minh.',
          verify: ['Hỏi người gửi về nguồn ảnh và mục đích sử dụng.', 'Nếu định đăng lại hoặc dùng làm hồ sơ, hãy kiểm tra nguồn ban đầu và xin phép người có quyền sử dụng ảnh.'],
          protect: ['Không gắn ảnh với tên, trường học, nơi ở hoặc thông tin cá nhân chưa được xác minh.', 'Không dùng ảnh để tạo tài khoản, hồ sơ hoặc giả danh người trong ảnh.'],
          help: ['Nhờ cha mẹ hoặc giáo viên hỗ trợ nếu ảnh bị dùng để mạo danh, quấy rối, dụ chuyển tiền hoặc lấy thông tin riêng tư.'],
        }
      : {
          stop: 'Chưa cần hành động khẩn cấp nếu chưa có yêu cầu hoặc dấu hiệu gây hại cụ thể. Không suy diễn mục đích chỉ từ hình ảnh.',
          verify: ['Đối chiếu thông tin quan trọng với nguồn chính thức nếu nội dung được dùng để ra quyết định.', 'Kiểm tra nguồn đăng ban đầu trước khi chia sẻ lại nội dung chưa rõ xuất xứ.'],
          protect: ['Che dữ liệu cá nhân xuất hiện trong ảnh trước khi chia sẻ công khai.', 'Không phát tán nội dung riêng tư hoặc chưa được người liên quan đồng ý.'],
          help: ['Nhờ cha mẹ hoặc giáo viên hỗ trợ nếu nội dung liên quan đến mạo danh, đe dọa, quấy rối hoặc quyền riêng tư.'],
        };
  const actionPlan = {
    stop: hasActionableRisk && actionGuidance?.step1Stop ? actionGuidance.step1Stop : calmActionPlan.stop,
    verify: hasActionableRisk && verifyActions.length ? verifyActions : calmActionPlan.verify,
    protect: hasActionableRisk && protectActions.length ? protectActions : calmActionPlan.protect,
    help: hasActionableRisk && helpActions.length ? helpActions : calmActionPlan.help,
  };
  const sourceTypeLabel = (sourceType: string): string => sourceType === 'visible'
    ? 'Quan sát trực tiếp'
    : sourceType === 'inferred'
      ? 'Suy luận từ dữ kiện'
      : 'Chưa xác minh';
  const titleText = contextAnalysis?.title
    || threatResult?.imageContentAnalysis?.contentType
    || (threatResult?.scanMode === 'video_frame' ? 'Video được kiểm tra' : threatResult?.scanMode === 'message_scam' ? 'Nội dung tin nhắn' : 'Nội dung hình ảnh');
  // The JSX below is rendered only in the non-null threatResult branch.
  const currentResult = threatResult as ThreatScanResult;
  const cisaKevScenarios = dynamicScenarios.filter((scenario: any) => scenario.intelCategory === 'exploited_vulnerability');
  const digitalSafetyScenarios = dynamicScenarios.filter((scenario: any) => scenario.intelCategory !== 'exploited_vulnerability');
  const renderDynamicScenarioCard = (scenario: any) => (
    <article key={scenario.id} className={`p-4 rounded-2xl border space-y-2 ${scenario.intelCategory === 'exploited_vulnerability' ? 'bg-[#261b24]/80 border-rose-500/25' : 'bg-[#172941]/70 border-[#1f3554]'}`}>
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-bold text-white">{scenario.title}</h4>
        <span className={`text-[9px] rounded-full px-2 py-1 border whitespace-nowrap ${scenario.intelCategory === 'exploited_vulnerability' ? 'border-rose-400/40 text-rose-200' : scenario.sourceName ? 'border-emerald-500/30 text-emerald-200' : scenario.evidenceType === 'reported_pattern' && Array.isArray(scenario.sourceUrls) && scenario.sourceUrls.length ? 'border-emerald-500/30 text-emerald-200' : scenario.evidenceType === 'emerging_pattern' && Array.isArray(scenario.sourceUrls) && scenario.sourceUrls.length ? 'border-sky-500/30 text-sky-200' : 'border-amber-500/30 text-amber-200'}`}>
          {scenario.intelCategory === 'exploited_vulnerability' ? 'CISA KEV · CVE' : scenario.sourceName ? 'Nguồn chính thức' : scenario.evidenceType === 'reported_pattern' && scenario.sourceUrls?.length ? 'Có nguồn ghi nhận' : scenario.evidenceType === 'emerging_pattern' && scenario.sourceUrls?.length ? 'Xu hướng mới nổi' : 'Giả định phòng ngừa'}
        </span>
      </div>
      {scenario.intelCategory === 'exploited_vulnerability' && (
        <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
          {scenario.cveId && <span className="rounded-md bg-rose-500/15 px-2 py-1 font-mono text-rose-200">{scenario.cveId}</span>}
          {scenario.vendorProject && <span className="rounded-md bg-white/5 px-2 py-1">Nhà cung cấp: {scenario.vendorProject}</span>}
          {scenario.product && <span className="rounded-md bg-white/5 px-2 py-1">Sản phẩm: {scenario.product}</span>}
          {scenario.publishedAt && <span className="rounded-md bg-white/5 px-2 py-1">CISA thêm vào: {new Date(scenario.publishedAt).toLocaleDateString('vi-VN')}</span>}
          {scenario.dueDate && <span className="rounded-md bg-white/5 px-2 py-1">Hạn CISA: {new Date(scenario.dueDate + 'T00:00:00.000Z').toLocaleDateString('vi-VN')}</span>}
          {scenario.knownRansomwareCampaignUse === 'Known' && <span className="rounded-md bg-rose-500/15 px-2 py-1 text-rose-200">Có ghi nhận liên quan ransomware</span>}
          {scenario.forensicTriage === 'Yes' && <span className="rounded-md bg-amber-500/15 px-2 py-1 text-amber-200">CISA yêu cầu forensic triage</span>}
        </div>
      )}
      <p className="text-xs text-slate-300 leading-relaxed">{scenario.summary}</p>
      {scenario.intelCategory === 'exploited_vulnerability' && scenario.requiredAction && (
        <div className="rounded-xl border border-rose-500/20 bg-black/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-200 mb-1">Khuyến nghị khắc phục từ CISA</p>
          <p className="text-xs leading-relaxed text-slate-200">{scenario.requiredAction}</p>
        </div>
      )}
      {scenario.sourceName && <p className="text-[10px] text-emerald-200">{scenario.sourceName}{scenario.publishedAt && scenario.intelCategory !== 'exploited_vulnerability' ? ' · Đăng ngày ' + new Date(scenario.publishedAt).toLocaleDateString('vi-VN') : ''}{scenario.catalogVersion ? ' · Catalog ' + scenario.catalogVersion : ''}</p>}
      {Array.isArray(scenario.sourceUrls) && scenario.sourceUrls.length > 0 && <div className="flex flex-wrap gap-2">{scenario.sourceUrls.slice(0, 4).map((sourceUrl: string, index: number) => <a key={sourceUrl} href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#a9d8f0] hover:underline">{scenario.intelCategory === 'exploited_vulnerability' ? (index === 0 ? 'Trang danh mục CISA' : 'JSON feed gốc') : 'Mở nguồn chính thức'} ↗</a>)}</div>}
      {scenario.advisoryUrl && scenario.cveId && <a href={scenario.advisoryUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[10px] text-cyan-200 hover:underline">Tra cứu hồ sơ CVE tại NVD ↗</a>}
      {Array.isArray(scenario.signs) && scenario.signs.length > 0 && <ul className="space-y-1 text-xs text-slate-400">{scenario.signs.slice(0, 4).map((sign: string, i: number) => <li key={`${scenario.id}-${i}`}>• {sign}</li>)}</ul>}
      {scenario.exampleMessage && <button onClick={() => { setShowScenariosModal(false); setMessageText(scenario.exampleMessage); setScanMode('message_scam'); setMessagePrivacyConsent(false); }} className="text-[10px] text-[#55DDF2] font-semibold hover:underline">Dùng ví dụ này để phân tích →</button>}
    </article>
  );

  return (
    <div className="df-scanner-page df-scanner-workspace max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Module Title & Dynamic AI Scenarios */}
      <div className="df-module-heading df-scanner-heading border-b border-[#172941] pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#55DDF2] font-bold tracking-wider uppercase mb-1">
            <ShieldAlert className="w-4 h-4" />
            <span>HỆ THỐNG GIÁM ĐỊNH ĐA TẦNG NÂNG CAO</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Social Threat Scanner: Giám Định Deepfake & Chiêu Trò Mạng Xã Hội
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-3xl leading-relaxed">
            Hệ thống phân tích nhiều lớp dành cho học sinh THCS: không chỉ tìm dấu vết ảnh do AI tạo ra, mà còn nhận biết nguy cơ mạo danh, bẫy chuyển tiền, trộm OTP, bắt nạt trực tuyến và tin giả chưa kiểm chứng.
          </p>
        </div>

        <button
          onClick={() => { setShowScenariosModal(true); if (!dynamicScenarios.length) void loadDynamicScenarios(); }}
          className="px-4 py-2.5 rounded-xl bg-[#172941] border border-[#55DDF2]/40 hover:bg-[#1f3554] text-xs font-semibold text-[#55DDF2] flex items-center gap-2 shrink-0 transition-all shadow-sm"
        >
          <BookOpen className="w-4 h-4" />
          <span>Xem tình huống AI cập nhật</span>
        </button>
      </div>

      <section className="df-scan-visual-band" aria-label="Minh họa hệ thống phân tích đa tầng">
        <div className="df-scan-visual-copy">
          <span className="df-scan-visual-kicker"><span className="df-live-dot" /> DIGITAL FORENSICS WORKSPACE</span>
          <h2>Kiểm chứng nội dung<br /><span>theo nhiều lớp bằng chứng</span></h2>
          <p>Chọn ảnh, video hoặc nội dung tin nhắn. Hệ thống sẽ hiển thị tiến trình và kết quả thực tế sau khi bạn bắt đầu.</p>
          <div className="df-scan-trust-points">
            <span><ShieldCheck className="w-3.5 h-3.5" /> Phân tích có căn cứ</span>
            <span><Lock className="w-3.5 h-3.5" /> Chủ động gửi dữ liệu</span>
          </div>
        </div>
        <div className="df-scan-visual-art" aria-hidden="true">
          <div className="df-scan-visual-orbit orbit-a" />
          <div className="df-scan-visual-orbit orbit-b" />
          <div className="df-scan-visual-orbit orbit-c" />
          <div className="df-scan-visual-radar">
            <div className="df-radar-crosshair crosshair-x" />
            <div className="df-radar-crosshair crosshair-y" />
            <div className="df-radar-sweep" />
            <div className="df-radar-core"><ScanEye className="w-8 h-8" /></div>
            <i className="radar-point point-a" /><i className="radar-point point-b" /><i className="radar-point point-c" />
          </div>
          <div className="df-scan-visual-chip chip-top"><Layers className="w-3.5 h-3.5" /> 05 LỚP KIỂM CHỨNG</div>
          <div className="df-scan-visual-chip chip-bottom"><Activity className="w-3.5 h-3.5" /> REAL-TIME WORKFLOW</div>
        </div>
        <div className="df-scan-visual-index">DF / 01</div>
      </section>

      {/* 2 Main Mode Switcher Tabs */}
      <div className="df-scan-mode-grid grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => {
            setScanMode('image');
            setMessagePrivacyConsent(false);
            cancelSelection();
          }}
          className={`df-scan-mode-card df-scan-mode-image p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
            (scanMode === 'image' || scanMode === 'audio')
              ? 'bg-[#172941] border-[#55DDF2] ring-1 ring-[#55DDF2]/40 shadow-lg text-white'
              : 'bg-[#101C32] border-[#1f3554] text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            (scanMode === 'image' || scanMode === 'audio') ? 'bg-[#55DDF2]/20 text-[#55DDF2]' : 'bg-slate-800 text-slate-400'
          }`}>
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">PHÂN TÍCH ĐA PHƯƠNG TIỆN</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-white mt-0.5">Ảnh, video & âm thanh</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              Một khu vực phân tích đa phương tiện: nhận diện ảnh/video AI, Face Swap và tín hiệu âm thanh tổng hợp theo từng đoạn.
            </p>
          </div>
        </button>

        <button
          onClick={() => {
            setScanMode('message_scam');
            setMessagePrivacyConsent(false);
            cancelSelection();
          }}
          className={`df-scan-mode-card df-scan-mode-message p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
            scanMode === 'message_scam'
              ? 'bg-[#172941] border-[#55DDF2] ring-1 ring-[#55DDF2]/40 shadow-lg text-white'
              : 'bg-[#101C32] border-[#1f3554] text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            scanMode === 'message_scam' ? 'bg-[#55DDF2]/20 text-[#55DDF2]' : 'bg-slate-800 text-slate-400'
          }`}>
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">CHẾ ĐỘ B</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-white mt-0.5">Message & Transaction Scanner</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              Phân tích tin nhắn và giao dịch: đọc yêu cầu thanh toán, tách khoản tiền, kiểm tra phép tính, luồng tiền và dấu hiệu cần xác minh.
            </p>
          </div>
        </button>
      </div>

      {(scanMode === 'image' || scanMode === 'audio') && (
        <div className="df-media-subnav flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d1b2e]/80 p-3 sm:p-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-cyan-200">Cùng một bộ phân tích đa phương tiện</p>
            <p className="mt-1 text-xs text-slate-400">Chọn loại tệp cần kiểm tra; kết quả và bằng chứng được tách theo detector.</p>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Loại nội dung đa phương tiện">
            <button type="button" role="tab" aria-selected={scanMode === 'image'} onClick={() => { setScanMode('image'); setMessagePrivacyConsent(false); cancelSelection(); }}
              className={`df-media-subnav-button ${scanMode === 'image' ? 'is-active' : ''}`}>
              <ImageIcon className="h-4 w-4" /> Ảnh & video
            </button>
            <button type="button" role="tab" aria-selected={scanMode === 'audio'} onClick={() => { setScanMode('audio'); setMessagePrivacyConsent(false); cancelSelection(); }}
              className={`df-media-subnav-button ${scanMode === 'audio' ? 'is-active' : ''}`}>
              <Mic className="h-4 w-4" /> Âm thanh
            </button>
          </div>
        </div>
      )}

      <div className={scanMode === 'audio' ? 'block' : 'hidden'}>
        <SpecializedMediaPanel showDocument={false} />
      </div>

      {/* Main Analysis Input Form & Results Layout */}
      <div className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-start ${scanMode === 'audio' ? 'hidden' : ''}`} aria-hidden={scanMode === 'audio'}>
        {/* Left Column: Input Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="df-scan-panel df-scan-input-panel p-6 rounded-2xl bg-[#172941]/80 border border-[#1f3554] space-y-5">
            <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <span>1. Dữ liệu đầu vào: {scanMode === 'image' ? 'Ảnh cần kiểm tra' : 'Tin nhắn chat'}</span>
              </h2>
              <span className="text-[10px] text-slate-400">Tối đa 20MB</span>
            </div>

            {/* Drag & Drop File Upload Box */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">
                {scanMode === 'image' ? 'Tải ảnh hoặc khung hình video:' : 'Tải ảnh chụp màn hình (Khuyến nghị):'}
              </label>
              {!selectedFile ? (
                <div
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  onClick={() => fileInputRef.current?.click()}
                  className="df-scan-dropzone border-2 border-dashed border-[#55DDF2]/30 hover:border-[#55DDF2] rounded-2xl p-6 text-center cursor-pointer bg-[#101C32]/60 hover:bg-[#101C32] transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleFileSelection(e.target.files[0])}
                  />
                  <div className="w-10 h-10 rounded-xl bg-[#55DDF2]/10 text-[#55DDF2] flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-white">Kéo thả ảnh chụp hoặc video ngắn vào đây để phân tích</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Hỗ trợ ảnh PNG/JPG/WEBP tối đa 20MB; video MP4/WEBM dưới 60 giây, tối đa 25MB.</p>
                </div>
              ) : (
                <div className="df-scan-selected-file relative rounded-xl overflow-hidden border border-[#55DDF2]/40 bg-[#101C32] p-2 space-y-2">
                  {isVideoSampling && (
                    <div className="bg-indigo-950/60 border border-indigo-500/30 rounded-lg p-2 text-[11px] text-indigo-200 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                      <span>
                        <strong>Đã chuẩn bị video:</strong> {originalVideoName}. Sightengine quét theo nhịp 1 giây; Claude phân tích độc lập {videoFrameSamples.length} khung hình có timestamp.
                      </span>
                    </div>
                  )}
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Xem trước"
                      className="w-full h-40 object-contain rounded-lg bg-black/40"
                    />
                  )}
                  <div className="flex items-center justify-between text-xs text-slate-300 px-2">
                    <div className="truncate max-w-[220px]">
                      <span className="text-white font-medium block truncate">{selectedFile.name}</span>
                      <span className="text-[10px] text-slate-400">
                        Gốc: {formatBytes(selectedVideoFile?.size || selectedFile.size)}
                        {compressionStats && compressionStats.wasCompressed && (
                          <span className="text-emerald-400 font-mono ml-1.5 font-semibold">
                            ➔ Nén: {formatBytes(compressionStats.compressedSize)} (-{compressionStats.compressionRatio}%)
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      onClick={cancelSelection}
                      className="text-[11px] text-[#CF5B65] hover:underline shrink-0"
                    >
                      Xóa tệp
                    </button>
                  </div>

                  {/* Client Compression & Flash-Lite badge */}
                  <div className="flex items-center justify-between bg-[#172941]/70 px-2.5 py-1.5 rounded-lg border border-[#55DDF2]/20 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Zap className="w-3.5 h-3.5 text-[#55DDF2]" />
                      <span>{isVideoSampling ? 'Tối ưu khung hình mẫu cho Claude:' : 'Tối ưu nén ảnh trước khi gửi:'}</span>
                    </div>
                    <span className="text-emerald-400 font-medium font-mono text-[10px]">
                      {compressionStats?.wasCompressed ? `Đã nén (-${compressionStats.compressionRatio}%)` : 'Tối ưu siêu tốc'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Mode-Specific Input Fields */}
            {scanMode === 'message_scam' && (
              <div className="space-y-3 pt-2 border-t border-slate-700/60">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-300 block mb-1">Ứng dụng nhắn tin</label>
                    <select
                      value={senderPlatform}
                      onChange={(e) => { setSenderPlatform(e.target.value); setMessagePrivacyConsent(false); }}
                      className="w-full text-xs rounded-xl bg-[#101C32] border border-slate-700 p-2.5 text-white focus:outline-none focus:border-[#55DDF2]"
                    >
                      <option value="Zalo">Zalo Chat</option>
                      <option value="Messenger">Messenger</option>
                      <option value="Telegram">Telegram</option>
                      <option value="SMS">Tin nhắn SMS</option>
                      <option value="Instagram">Instagram Direct</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-300 block mb-1">Người gửi xưng danh</label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => { setSenderName(e.target.value); setMessagePrivacyConsent(false); }}
                      placeholder="Ví dụ: Mẹ, Bạn cùng lớp, Cô giáo..."
                      className="w-full text-xs rounded-xl bg-[#101C32] border border-slate-700 p-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#55DDF2]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Nội dung tin nhắn nhận được</label>
                  <textarea
                    rows={3}
                    value={messageText}
                    onChange={(e) => { setMessageText(e.target.value); setMessagePrivacyConsent(false); }}
                    placeholder="Dán câu chữ trong tin nhắn (ví dụ: đòi chuyển tiền, đòi gửi mã OTP, dọa nạt...)"
                    className="w-full text-xs rounded-xl bg-[#101C32] border border-slate-700 p-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#55DDF2] resize-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">STK ngân hàng hoặc link gửi kèm (Nếu có)</label>
                  <input
                    type="text"
                    value={extractedLinks}
                    onChange={(e) => { setExtractedLinks(e.target.value); setMessagePrivacyConsent(false); }}
                    placeholder="Ví dụ: STK 0987654321 MB Bank hoặc link đăng nhập..."
                    className="w-full text-xs rounded-xl bg-[#101C32] border border-slate-700 p-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#55DDF2]"
                  />
                </div>
              </div>
            )}

            {scanMode === 'message_scam' && (
              <>
                <MessageTransactionReview text={messageText} />
                <label className="flex items-start gap-2.5 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-[10px] leading-relaxed text-amber-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={messagePrivacyConsent}
                    onChange={(event) => setMessagePrivacyConsent(event.target.checked)}
                    className="mt-0.5 accent-cyan-300"
                  />
                  <span>
                    Em đồng ý gửi nội dung tin nhắn, ảnh chụp và thông tin kèm theo đến máy chủ/Claude để phân tích. Em sẽ che mật khẩu, mã OTP, số giấy tờ và dữ liệu riêng tư không cần thiết trước khi gửi. Bỏ chọn hoặc chỉnh sửa nội dung sẽ yêu cầu xác nhận lại.
                  </span>
                </label>
              </>
            )}

            {/* Contextual Notes (Available in all modes) */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 block">
                Bạn muốn AI tập trung vào điều gì? (Tùy chọn)
              </label>
              <textarea
                rows={2}
                value={contextualNotes}
                onChange={(e) => { setContextualNotes(e.target.value); if (scanMode === 'message_scam') setMessagePrivacyConsent(false); }}
                placeholder="Ví dụ: Tóm tắt hội thoại; tôi phải trả bao nhiêu tiền? Có khoản nào tính sai? Họ đang yêu cầu tôi làm gì?..."
                className="w-full text-xs rounded-xl bg-[#101C32] border border-slate-700 p-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#55DDF2] resize-none"
              />
            </div>

            {/* Quick Preset Buttons for Testing */}
            <div className="pt-2 border-t border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#55DDF2]" />
                  <span>Nạp mẫu minh họa tình huống:</span>
                </p>
                <span className="text-[9px] text-amber-300 font-mono">* Mẫu minh họa, không dùng đánh giá mô hình</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                {scanMode === 'image' && (
                  <>
                    <button
                      type="button"
                      onClick={() => loadModeSample('face_swap')}
                      className="text-left px-3 py-2 rounded-lg bg-[#101C32] border border-slate-700 hover:border-[#55DDF2] text-slate-300 hover:text-white flex items-center justify-between"
                    >
                      <span>Mẫu A1: Chân dung nghi hoán đổi mặt (Face Swap)</span>
                      <span className="text-[10px] text-amber-400 font-mono">Ảnh giả</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadModeSample('authentic_study')}
                      className="text-left px-3 py-2 rounded-lg bg-[#101C32] border border-slate-700 hover:border-[#55DDF2] text-slate-300 hover:text-white flex items-center justify-between"
                    >
                      <span>Mẫu A2: Ảnh tài liệu học tập bình thường</span>
                      <span className="text-[10px] text-emerald-400 font-mono">Chân thực</span>
                    </button>
                  </>
                )}
                {scanMode === 'message_scam' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        cancelSelection();
                        setScanMode('message_scam');
                        setSenderPlatform('Zalo');
                        setSenderName('Thiết kế VN');
                        setMessageText('Kế toán báo đã nhận cọc của khách anh nhé. Bán vé 42.000.000 đồng, thanh toán trước 70% bên em gửi file cho anh là 29.400.000 đồng. Trừ đi cọc của khách anh chỉ cần thanh toán 19.400.000 đồng để bên em gửi file cho anh nhé, sau đó anh thu số tiền 32.000.000 đồng phía khách luôn anh nhé.');
                        setContextualNotes('Kiểm tra số tiền, phép tính, khoản cọc được suy ra và ai phải trả tiền cho ai. Không kết luận lừa đảo nếu chưa có bằng chứng.');
                        setMessagePrivacyConsent(false);
                      }}
                      className="text-left px-3 py-2 rounded-lg bg-[#101C32] border border-violet-300/30 hover:border-violet-200 text-slate-300 hover:text-white flex items-center justify-between"
                    >
                      <span>Mẫu D1: Giao dịch bán vé, thanh toán trước và thu tiền khách</span>
                      <span className="text-[10px] text-violet-200 font-mono">Kiểm tra số học</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadModeSample('voice_money_msg')}
                      className="text-left px-3 py-2 rounded-lg bg-[#101C32] border border-slate-700 hover:border-[#55DDF2] text-slate-300 hover:text-white flex items-center justify-between"
                    >
                      <span>Mẫu C1: Giả giọng mẹ va quẹt xe đòi 500k gấp</span>
                      <span className="text-[10px] text-[#CF5B65] font-mono">Lừa tiền</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadModeSample('otp_theft_msg')}
                      className="text-left px-3 py-2 rounded-lg bg-[#101C32] border border-slate-700 hover:border-[#55DDF2] text-slate-300 hover:text-white flex items-center justify-between"
                    >
                      <span>Mẫu C2: Bạn thân nhờ bình chọn thi STEM xin mã OTP</span>
                      <span className="text-[10px] text-amber-400 font-mono">Trộm nick</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Error Message */}
            {scanError && (
              <div className="p-3 rounded-xl bg-[#CF5B65]/10 border border-[#CF5B65]/40 text-[#CF5B65] text-xs flex items-start gap-2">
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{scanError}</span>
              </div>
            )}

            {/* Run Analysis Button */}
            <button
              onClick={handleStartScan}
              disabled={isScanning || (!selectedFile && !messageText && !contextualNotes)}
              className={`df-run-scan-btn w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                isScanning || (!selectedFile && !messageText && !contextualNotes)
                  ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#55DDF2] to-[#38b2d6] text-[#101C32] hover:brightness-110 active:scale-98 shadow-lg shadow-[#55DDF2]/20'
              }`}
            >
              {isScanning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Đang thực hiện giám định đa tầng...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Bắt đầu phân tích an toàn số</span>
                </>
              )}
            </button>

            {/* Privacy pledge */}
            <p className="text-[10px] text-slate-400 flex items-center justify-center gap-1.5 text-center">
              <Lock className="w-3 h-3 text-[#41866C]" />
              <span>{scanMode === 'message_scam' ? 'Tin nhắn chỉ được gửi đến Claude sau khi em đánh dấu đồng ý và chủ động bấm phân tích. Các phép tính và 300 cụm từ cục bộ không gửi dữ liệu đi.' : 'Nội dung ảnh/video được gửi đến Claude API (Anthropic) đã cấu hình để phân tích khi em chủ động bấm nút. Không gửi mật khẩu, OTP hoặc dữ liệu riêng tư.'}</span>
            </p>
          </div>
        </div>

        {/* Right Column: AI Analysis Result */}
        <div className="df-scanner-results-column lg:col-span-7">
          {isScanning ? (
            /* 5-Stage Visual Progress Stepper for Super-Fast AI Processing */
            <div className="df-scan-progress-shell min-h-[480px] rounded-2xl bg-[#172941]/90 border border-[#55DDF2]/40 p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xl shadow-cyan-950/20">
              {/* Header Bar: Status & Realtime Stopwatch */}
              <div className="border-b border-slate-700/60 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#55DDF2] uppercase tracking-wider">
                    <Zap className="w-4 h-4 text-[#55DDF2] animate-bounce" />
                    <span>TIẾN TRÌNH GIÁM ĐỊNH — CLAUDE OPUS / SONNET 5.5</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mt-1">
                    Hệ thống đang xử lý đa tầng (5 bước tuần tự)
                  </h3>
                </div>

                <div className="flex items-center gap-2 bg-[#101C32] px-3.5 py-1.5 rounded-xl border border-[#55DDF2]/30 font-mono text-xs text-[#55DDF2] shrink-0 self-start sm:self-auto">
                  <Clock className="w-4 h-4 animate-spin text-[#55DDF2]" />
                  <span>Thời gian: <strong className="text-white font-bold">{scanDurationSeconds.toFixed(1)}s</strong></span>
                </div>
              </div>

              {/* Glowing Visual Progress Bar */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-[#55DDF2]" />
                    <span>Tiến độ thực tế:</span>
                  </span>
                  <span className="text-[#55DDF2] font-bold">{Math.round(progressPercent)}%</span>
                </div>
                <div className="df-scan-progress-track w-full bg-[#101C32] rounded-full h-2.5 overflow-hidden border border-slate-700/70">
                  <div 
                    className="bg-gradient-to-r from-[#55DDF2] via-[#38bdf8] to-[#41866C] h-2.5 rounded-full transition-all duration-300 shadow-[0_0_12px_rgba(85,221,242,0.6)]"
                    style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#A9D8F0] font-mono italic truncate">
                  {processingStep || 'Đang chuẩn bị luồng dữ liệu...'}
                </p>
              </div>

              {/* 5-Stage Stepper List */}
              <div className="space-y-2.5">
                {SCAN_STAGES.map((stage, idx) => {
                  const stepNum = idx + 1;
                  const isCompleted = currentProgressStep > stepNum;
                  const isCurrent = currentProgressStep === stepNum;

                  return (
                    <div
                      key={stage.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                        isCurrent
                          ? 'bg-[#101C32] border-[#55DDF2] ring-1 ring-[#55DDF2]/40 shadow-md'
                          : isCompleted
                          ? 'bg-[#101C32]/50 border-emerald-500/30 text-slate-300'
                          : 'bg-[#101C32]/20 border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isCompleted ? (
                          <CheckCircle className="w-4 h-4 text-emerald-400" />
                        ) : isCurrent ? (
                          <RefreshCw className="w-4 h-4 text-[#55DDF2] animate-spin" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center text-[9px] font-mono text-slate-500">
                            {stepNum}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${isCurrent ? 'text-white' : isCompleted ? 'text-slate-200' : 'text-slate-400'}`}>
                            {stage.title}
                          </span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                            isCompleted 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : isCurrent 
                              ? 'bg-[#55DDF2]/10 text-[#55DDF2] border border-[#55DDF2]/30 animate-pulse'
                              : 'text-slate-500'
                          }`}>
                            {isCompleted ? 'Hoàn tất' : isCurrent ? 'Đang chạy' : 'Chờ'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                          {stage.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Speed Metric Note */}
              <div className="p-3 rounded-xl bg-[#101C32]/80 border border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#55DDF2]" />
                  <span>Động cơ AI: <strong className="text-white">Sightengine + Claude song song</strong></span>
                </div>
                <span className="text-[10px] text-emerald-400 font-mono">Chỉ hiển thị kết quả AI hợp lệ</span>
              </div>
            </div>
          ) : threatResult ? (
            <div className="df-scan-result-workspace mx-auto w-full max-w-5xl space-y-5 pb-6 animate-in fade-in duration-300">
              <section className="relative overflow-hidden rounded-[26px] border border-cyan-300/20 bg-gradient-to-br from-[#173650] via-[#11253B] to-[#101C32] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.24)] sm:p-7">
                <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-cyan-300/[0.08] blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 left-1/3 h-44 w-44 rounded-full bg-blue-500/[0.08] blur-3xl" />
                <div className="relative space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.19em] text-cyan-200">
                      <Sparkles className="h-4 w-4" />
                      <span>Kết quả phân tích Deepfake Scanner</span>
                    </div>
                    <span className="rounded-full border border-white/15 bg-slate-950/25 px-3 py-1 text-[10px] font-semibold tracking-wide text-slate-200">
                      {currentResult.scanMode === 'video_frame' ? 'VIDEO' : currentResult.scanMode === 'message_scam' ? 'TIN NHẮN' : 'ẢNH'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="max-w-2xl">
                      <h2 className="text-xl font-extrabold leading-tight text-white sm:text-2xl">{titleText}</h2>
                      <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                        Báo cáo ưu tiên kết luận, căn cứ dễ hiểu và việc bạn nên làm tiếp theo.
                      </p>
                    </div>
                    <div className={'inline-flex w-fit shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold shadow-sm ' + headlineTone}>
                      {detectorHasSignal || effectiveRiskLevel === 'high' || effectiveRiskLevel === 'medium'
                        ? <AlertTriangle className="h-4 w-4 shrink-0" />
                        : currentResult.isHeuristicNotice ? <Info className="h-4 w-4 shrink-0" /> : <ShieldCheck className="h-4 w-4 shrink-0" />}
                      <span>{headlineVerdict}</span>
                    </div>
                  </div>
                  {currentResult.isHeuristicNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200/25 bg-amber-200/[0.07] p-3 text-[11px] leading-relaxed text-amber-100">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>Đây là kết quả dự phòng, chưa phải phân tích AI đầy đủ. Hãy quét lại khi dịch vụ AI sẵn sàng; không dùng kết quả này để khẳng định nội dung thật, giả hoặc an toàn.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-[10px] text-slate-400">
                    <div><span className="block text-[9px] uppercase tracking-wider text-slate-500">Thời gian xử lý</span><strong className="mt-1 block text-xs font-semibold text-slate-200">{lastScanDuration !== null ? lastScanDuration.toFixed(1) + ' giây' : 'Đã hoàn tất'}</strong></div>
                    <div><span className="block text-[9px] uppercase tracking-wider text-slate-500">Động cơ nội dung</span><strong className="mt-1 block text-xs font-semibold text-slate-200">{currentResult.engineUsed === 'anthropic' ? 'Claude' : currentResult.engineUsed === 'heuristic' ? 'Quy tắc dự phòng' : currentResult.engineUsed || 'AI'}</strong></div>
                    <div><span className="block text-[9px] uppercase tracking-wider text-slate-500">Mã báo cáo</span><strong className="mt-1 block truncate font-mono text-[10px] font-semibold text-slate-300">{currentResult.reportId || 'Không có mã'}</strong></div>
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2 px-1">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">01 · Kết luận trước</p>
                    <h3 className="mt-1 text-lg font-extrabold text-white sm:text-xl">Ý chính quan trọng</h3>
                  </div>
                  <p className="text-[10px] text-slate-500">Đọc phần này trước khi xem chi tiết</p>
                </div>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  <article className={'min-w-0 rounded-2xl border p-4 shadow-sm ' + contentRiskTone}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide opacity-80">
                        <AlertTriangle className="h-4 w-4" />
                        <span>Rủi ro nội dung</span>
                      </div>
                      <span className="rounded-full border border-current/20 px-2 py-0.5 text-[9px] font-semibold">01</span>
                    </div>
                    <p className="mt-3 text-base font-extrabold leading-snug">{contentRiskLabel}</p>
                    <p className="mt-2 text-xs leading-relaxed opacity-90">{riskRationale}</p>
                    {hasExplicitRisk && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {currentResult.scamRisks?.detected && <span className="rounded-md bg-black/10 px-2 py-1 text-[9px] font-bold">Lừa đảo</span>}
                        {currentResult.impersonationRisks?.detected && <span className="rounded-md bg-black/10 px-2 py-1 text-[9px] font-bold">Mạo danh</span>}
                        {currentResult.youthRisks?.detected && <span className="rounded-md bg-black/10 px-2 py-1 text-[9px] font-bold">Rủi ro học sinh</span>}
                      </div>
                    )}
                  </article>

                  <article className={'min-w-0 rounded-2xl border p-4 shadow-sm ' + suitabilityTone}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide opacity-80">
                        <ShieldCheck className="h-4 w-4" />
                        <span>Phù hợp với THCS</span>
                      </div>
                      <span className="rounded-full border border-current/20 px-2 py-0.5 text-[9px] font-semibold">02</span>
                    </div>
                    <p className="mt-3 text-base font-extrabold leading-snug">{suitabilityLabel}</p>
                    <p className="mt-2 text-xs leading-relaxed opacity-90">{studentFitRationale}</p>
                    {(contextAnalysis?.studentSuitability?.concerns?.length || 0) > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-current/15 pt-2.5 text-[11px] leading-relaxed opacity-90">
                        {contextAnalysis?.studentSuitability?.concerns?.slice(0, 2).map((item, index) => <li key={index} className="flex items-start gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />{item}</li>)}
                      </ul>
                    )}
                  </article>

                  <article className="min-w-0 rounded-2xl border border-slate-700/80 bg-gradient-to-br from-[#172941] to-[#111e31] p-4 text-slate-100 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-cyan-200">
                        <Eye className="h-4 w-4" />
                        <span>Tín hiệu AI / Deepfake</span>
                      </div>
                      <span className="rounded-full border border-slate-600 px-2 py-0.5 text-[9px] font-semibold text-slate-400">03</span>
                    </div>
                    {aiGeneratedScore !== null || deepfakeScore !== null ? (
                      <div className="mt-3 space-y-3">
                        {[
                          { label: 'AI tạo sinh', score: aiGeneratedScore },
                          { label: 'Deepfake', score: deepfakeScore },
                        ].map((item) => (
                          <div key={item.label}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-200">{item.label}</span>
                              <strong className={'text-sm font-extrabold tabular-nums ' + detectorScoreTone(item.score)}>{item.score === null ? '—' : Math.round(item.score * 100) + '/100'}</strong>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-700/80">
                              <div className={'h-full rounded-full transition-all ' + detectorBarTone(item.score)} style={{ width: item.score === null ? '0%' : Math.round(item.score * 100) + '%' }} />
                            </div>
                            <p className={'mt-1 text-[10px] font-medium ' + detectorScoreTone(item.score)}>{detectorScoreLabel(item.score)}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl border border-slate-700 bg-slate-900/55 p-3">
                        <p className="text-sm font-bold text-slate-200">{currentResult.scanMode === 'message_scam' ? 'Không áp dụng cho lượt quét này' : 'Chưa có điểm detector'}</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{currentResult.scanMode === 'message_scam' ? 'Lượt này tập trung phân tích nội dung tin nhắn; không có ảnh/video để đo tín hiệu AI.' : 'Detector chưa trả về dữ liệu hợp lệ. Không suy ra rằng ảnh/video là thật.'}</p>
                      </div>
                    )}
                    <p className="mt-3 border-t border-slate-700/80 pt-2.5 text-[10px] leading-relaxed text-slate-400">
                      Điểm là chỉ số tín hiệu của detector, không phải xác suất nội dung giả. Điểm thấp không chứng minh tệp là thật.
                      {currentResult.scanMode === 'video_frame' ? ' Với video, điểm cao nhất ở frame mẫu không đại diện cho toàn bộ clip.' : ''}
                    </p>
                  </article>
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-700/80 bg-[#111f33] shadow-sm">
                <div className="flex items-center gap-3 border-b border-slate-700/70 px-4 py-4 sm:px-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-300/10 text-cyan-200"><Eye className="h-4 w-4" /></div>
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">02 · Căn cứ dễ hiểu</p>
                    <h3 className="mt-0.5 text-base font-extrabold text-white sm:text-lg">Giải thích kết quả</h3>
                  </div>
                </div>
                <div className="space-y-4 p-4 sm:p-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nội dung được nhận diện</p>
                    <p className="mt-2 text-sm leading-7 text-slate-100">{shortExplanation}</p>
                  </div>
                  {contextAnalysis?.userQuestionAnswer && contextAnalysis.userQuestionAnswer.trim() && contextAnalysis.userQuestionAnswer.trim() !== shortExplanationRaw.trim() && (
                    <div className="rounded-xl border border-blue-300/15 bg-blue-300/[0.05] p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Trả lời trọng tâm câu hỏi của bạn</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{contextAnalysis.userQuestionAnswer}</p>
                    </div>
                  )}
                  {importantFacts.length > 0 && (
                    <div>
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Thông tin được nhận diện</p>
                        <span className="text-[9px] text-slate-500">{importantFacts.length} dữ kiện chính</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {importantFacts.map((fact, index) => (
                          <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/45 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{fact.label}</p>
                              <span className={'shrink-0 rounded-md px-1.5 py-1 text-[8px] font-bold ' + (fact.sourceType === 'visible' ? 'bg-emerald-300/10 text-emerald-200' : fact.sourceType === 'inferred' ? 'bg-amber-300/10 text-amber-200' : 'bg-slate-700/70 text-slate-300')}>
                                {sourceTypeLabel(fact.sourceType)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-bold leading-snug text-white">{fact.value}</p>
                            {fact.evidence && <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">{fact.evidence}</p>}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                  {importantFacts.length === 0 && (
                    <div className="rounded-xl border border-slate-700/70 bg-slate-900/35 p-3 text-xs leading-relaxed text-slate-400">
                      Chưa có dữ kiện riêng lẻ nào đủ rõ để liệt kê. Phần mô tả phía trên chỉ phản ánh nội dung hệ thống đọc được.
                    </div>
                  )}
                  {currentResult.scanMode === 'message_scam' && (
                    <div className="rounded-xl border border-cyan-300/20 bg-slate-950/35 p-3.5">
                      <div className="mb-2 flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-cyan-200" />
                        <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-100">Đối chiếu số tiền trên thiết bị</p>
                      </div>
                      <p className="mb-2 text-[10px] leading-relaxed text-slate-500">Phần tính toán này chạy cục bộ trên nội dung đã nhập hoặc chữ OCR, không tạo thêm lượt gọi AI.</p>
                      <MessageTransactionReview text={
                        messageText.trim()
                          || currentResult.sourcesAndEvidence?.extractedOcrText
                          || currentResult.imageContentAnalysis?.visibleText?.join('\n')
                          || contextAnalysis?.keyFacts?.map((fact) => [fact.label, fact.value, fact.evidence].filter(Boolean).join(': ')).join('\n')
                          || ''
                      } />
                    </div>
                  )}
                  {(currentResult.scamRisks?.exactQuotes?.length || 0) > 0 && (
                    <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.045] p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Câu chữ làm căn cứ</p>
                      {currentResult.scamRisks.exactQuotes.slice(0, 3).map((quote, index) => (
                        <p key={index} className="mt-2 border-l-2 border-amber-300/70 pl-3 text-xs italic leading-relaxed text-amber-100">“{quote}”</p>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-emerald-300/20 bg-[#111f33] shadow-sm">
                <div className="flex items-center gap-3 border-b border-slate-700/70 px-4 py-4 sm:px-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-300/10 text-emerald-200"><ShieldCheck className="h-4 w-4" /></div>
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-emerald-300">03 · Hành động phù hợp</p>
                    <h3 className="mt-0.5 text-base font-extrabold text-white sm:text-lg">Bạn nên làm gì tiếp theo?</h3>
                  </div>
                </div>
                <div className="space-y-3 p-4 sm:p-5">
                  <p className="text-xs leading-relaxed text-slate-400">
                    {hasActionableRisk
                      ? 'Ưu tiên các bước dưới đây theo thứ tự. Không làm theo yêu cầu đáng ngờ trước khi kiểm tra độc lập.'
                      : 'Chưa thấy dấu hiệu cần xử lý khẩn cấp. Các bước dưới đây giúp bạn kiểm tra nguồn và bảo vệ quyền riêng tư khi cần.'}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <article className="rounded-xl border border-amber-300/20 bg-amber-300/[0.045] p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-300/15 text-[10px] font-extrabold text-amber-200">1</span>
                        <h4 className="text-xs font-bold text-amber-100">Việc cần làm ngay</h4>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-200">{actionPlan.stop}</p>
                    </article>
                    <article className="rounded-xl border border-slate-700 bg-slate-900/35 p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-300/10 text-[10px] font-extrabold text-cyan-200">2</span>
                        <h4 className="text-xs font-bold text-white">Xác minh nguồn</h4>
                      </div>
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
                        {actionPlan.verify.map((item, index) => <li key={index} className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />{item}</li>)}
                      </ul>
                    </article>
                    <article className="rounded-xl border border-slate-700 bg-slate-900/35 p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-300/10 text-[10px] font-extrabold text-emerald-200">3</span>
                        <h4 className="text-xs font-bold text-white">Bảo vệ thông tin</h4>
                      </div>
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
                        {actionPlan.protect.map((item, index) => <li key={index} className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />{item}</li>)}
                      </ul>
                    </article>
                    <article className="rounded-xl border border-blue-300/20 bg-blue-300/[0.045] p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-300/10 text-[10px] font-extrabold text-blue-200">4</span>
                        <h4 className="text-xs font-bold text-blue-100">Khi nào cần nhờ hỗ trợ?</h4>
                      </div>
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
                        {actionPlan.help.map((item, index) => <li key={index} className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-300" />{item}</li>)}
                        {currentResult.youthRisks?.studentGuidance && <li className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-300" />{currentResult.youthRisks.studentGuidance}</li>}
                      </ul>
                      {currentResult.youthRisks?.emergencyNotice && <p className="mt-3 rounded-lg border border-rose-300/20 bg-rose-300/[0.07] p-2.5 text-[11px] leading-relaxed text-rose-100">{currentResult.youthRisks.emergencyNotice}</p>}
                    </article>
                  </div>
                </div>
              </section>

              <details className="group overflow-hidden rounded-2xl border border-slate-700/80 bg-[#111f33]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 transition hover:bg-slate-800/35 sm:px-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-700/70 text-slate-200"><Info className="h-4 w-4" /></div>
                    <div>
                      <p className="text-xs font-bold text-white">Căn cứ và phân tích chi tiết</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">Mở khi bạn muốn xem thêm bằng chứng kỹ thuật</p>
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-slate-700/70 p-4 sm:p-5">
                  {(currentResult.imageAuthenticity?.observations?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">Quan sát từ ảnh / video</h4>
                      <div className="mt-2 space-y-2">
                        {currentResult.imageAuthenticity.observations.slice(0, 6).map((item, index) => (
                          <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                            <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-slate-100">{item.category}</p><span className={'rounded-md px-2 py-0.5 text-[9px] font-bold ' + (item.severity === 'high' ? 'bg-rose-300/10 text-rose-200' : item.severity === 'medium' ? 'bg-amber-300/10 text-amber-200' : 'bg-slate-700 text-slate-300')}>{item.severity === 'high' ? 'Cao' : item.severity === 'medium' ? 'Vừa' : 'Thấp'}</span></div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.observation}</p>
                          </article>
                        ))}
                      </div>
                      {currentResult.imageAuthenticity.technicalNote && <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{currentResult.imageAuthenticity.technicalNote}</p>}
                    </div>
                  )}
                  {(currentResult.mediaAuthenticityFindings?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">Phát hiện kỹ thuật về tính xác thực</h4>
                      <div className="mt-2 space-y-2">{currentResult.mediaAuthenticityFindings?.slice(0, 5).map((item, index) => (
                        <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-white">{item.label}</p><span className="text-[9px] font-bold text-slate-400">{item.confidenceLevel === 'high' ? 'Tin cậy cao' : item.confidenceLevel === 'medium' ? 'Tin cậy vừa' : 'Tin cậy thấp'}</span></div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.evidence}</p>
                          {item.caveat && <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">{item.caveat}</p>}
                        </article>
                      ))}</div>
                    </div>
                  )}
                  {(contextAnalysis?.riskAssessment?.flags?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Dấu hiệu rủi ro được ghi nhận</h4>
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">{contextAnalysis?.riskAssessment?.flags?.slice(0, 5).map((item, index) => <li key={index} className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />{item}</li>)}</ul>
                    </div>
                  )}
                  {(contextAnalysis?.inconsistencies?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Điểm chưa nhất quán</h4>
                      <div className="mt-2 space-y-2">{contextAnalysis?.inconsistencies?.slice(0, 5).map((item, index) => (
                        <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          {item.evidence && <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{item.evidence}</p>}
                          {item.whyItMatters && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{item.whyItMatters}</p>}
                        </article>
                      ))}</div>
                    </div>
                  )}
                  {(currentResult.imageContentAnalysis?.additionalDetections?.filter((item) => item.status !== 'not_observed').length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">Phát hiện bổ sung</h4>
                      <div className="mt-2 space-y-2">{currentResult.imageContentAnalysis?.additionalDetections?.filter((item) => item.status !== 'not_observed').slice(0, 5).map((item, index) => (
                        <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                          <p className="text-xs font-semibold text-white">{item.category}</p>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.evidence || item.explanation}</p>
                          {item.recommendation && <p className="mt-1.5 text-[10px] leading-relaxed text-cyan-200">{item.recommendation}</p>}
                        </article>
                      ))}</div>
                    </div>
                  )}
                  {(currentResult.documentIntegrityChecks?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-orange-200">Kiểm tra tài liệu</h4>
                      <div className="mt-2 space-y-2">{currentResult.documentIntegrityChecks?.slice(0, 4).map((item, index) => (
                        <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.evidence || item.limitation}</p>
                          {item.nextStep && <p className="mt-1.5 text-[10px] leading-relaxed text-cyan-200">{item.nextStep}</p>}
                        </article>
                      ))}</div>
                    </div>
                  )}
                  {(currentResult.imageContentAnalysis?.privacyExposure?.detected || currentResult.privacyExposure?.detected) && (
                    <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.04] p-3">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Dữ liệu cá nhân cần bảo vệ</h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{currentResult.imageContentAnalysis?.privacyExposure?.note || currentResult.privacyExposure?.note}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{(currentResult.imageContentAnalysis?.privacyExposure?.categories || currentResult.privacyExposure?.categories || []).join(' · ')}</p>
                    </div>
                  )}
                  {(currentResult.sourcesAndEvidence?.analyzedLinks?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Liên kết xuất hiện trong nội dung</h4>
                      <div className="mt-2 space-y-2">{currentResult.sourcesAndEvidence.analyzedLinks.slice(0, 5).map((link, index) => (
                        <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-3">
                          <p className="break-all font-mono text-[10px] text-amber-100">{link.url}</p>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{link.warning}</p>
                        </article>
                      ))}</div>
                    </div>
                  )}
                  {(currentResult.matchedScenarioCodes?.length || 0) > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Những dấu hiệu đáng chú ý</h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">{currentResult.matchedScenarioCodes.map((item, index) => <span key={`${item}-${index}`} className="rounded-md border border-amber-300/20 bg-amber-300/[0.06] px-2 py-1 text-[10px] font-medium text-amber-100">{item}</span>)}</div>
                      <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Các nhãn này chỉ mô tả dấu hiệu cần kiểm tra, không phải kết luận nội dung là giả hoặc lừa đảo.</p>
                    </div>
                  )}
                  {currentResult.scanMode === 'video_frame' && (
                    <section className="df-video-forensics-panel rounded-2xl border border-cyan-300/20 bg-[#0b1b2e] p-4 sm:p-5">
                      {(() => {
                        const detectorStatus = String(detectorData?.status || 'unknown');
                        const detectorSummary = detectorData?.summary || {};
                        const evidenceCoverage = currentResult.evidenceReport?.evidenceCoverage || currentResult.videoEvidence?.evidenceCoverage || 'insufficient';
                        const duration = videoEvidencePresentation.durationSeconds;
                        const ranges = currentResult.videoEvidence?.reviewRanges || [];
                        const strongRanges = currentResult.videoEvidence?.strongRanges || [];
                        const detectorLabel = detectorStatus === 'completed'
                          ? 'Sightengine đã phản hồi'
                          : detectorStatus === 'not_configured'
                            ? 'Sightengine chưa cấu hình'
                            : detectorStatus === 'failed'
                              ? 'Sightengine gặp lỗi'
                              : 'Chưa có kết quả detector';
                        return (
                          <>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-[9px] font-extrabold uppercase tracking-[.18em] text-cyan-300">Video forensics · evidence timeline</p>
                                <h4 className="mt-1 text-base font-extrabold text-white">Bản đồ kiểm tra theo thời gian</h4>
                                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                                  Khung Claude đọc và frame Sightengine chấm điểm được theo dõi riêng, chỉ ghép khi timestamp đủ gần.
                                </p>
                              </div>
                              <span className={
                                'rounded-full border px-2.5 py-1 text-[9px] font-bold ' +
                                (detectorStatus === 'completed'
                                  ? 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100'
                                  : 'border-amber-300/25 bg-amber-300/10 text-amber-100')
                              }>{detectorLabel}</span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {[
                                { label: 'Thời lượng clip', value: duration !== null ? `${duration.toFixed(1)}s` : 'Không rõ' },
                                { label: 'Ảnh mẫu gửi Claude', value: String(videoEvidencePresentation.metrics.claudeSampleCount) },
                                { label: 'Frame Sightengine trả về', value: String(videoEvidencePresentation.metrics.detectorFrameCount) },
                                { label: 'Frame có tín hiệu rà soát', value: String(videoEvidencePresentation.metrics.reviewFrameCount) },
                              ].map((item) => (
                                <div key={item.label} className="rounded-xl border border-white/10 bg-slate-950/55 p-3">
                                  <div className="text-lg font-black tabular-nums text-white">{item.value}</div>
                                  <div className="mt-1 text-[9px] leading-snug text-slate-400">{item.label}</div>
                                </div>
                              ))}
                            </div>

                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {[
                                { label: 'AI-generated · điểm cao nhất', stats: detectorSummary.aiGenerated },
                                { label: 'Deepfake · điểm cao nhất', stats: detectorSummary.deepfake },
                              ].map((item) => (
                                <div key={item.label} className="rounded-xl border border-cyan-300/15 bg-cyan-300/[.035] p-3">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-cyan-100">{item.label}</p>
                                  <div className="mt-1 flex items-end justify-between gap-2">
                                    <strong className="text-xl tabular-nums text-white">{formatDetectorPercent(item.stats?.max)}</strong>
                                    <span className="text-[9px] text-slate-500">Trung bình {formatDetectorPercent(item.stats?.average)}</span>
                                  </div>
                                  <p className="mt-1 text-[8px] text-slate-500">
                                    {item.stats?.sampledFrames ?? 0} frame có điểm hợp lệ · {item.stats?.reviewFramesCount ?? 0} frame ≥50%
                                  </p>
                                </div>
                              ))}
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <div className="rounded-xl border border-violet-300/15 bg-violet-300/[.045] p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-200">Claude · đọc nội dung</p>
                                  <span className="text-[9px] text-slate-400">{videoEvidencePresentation.metrics.claudeNarrativeCount}/{videoEvidencePresentation.metrics.claudeSampleCount} mẫu có mô tả</span>
                                </div>
                                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                                  Các ảnh này đã được gửi tới Claude. Chỉ những mốc có mô tả khớp timestamp mới được tính là có phân tích nội dung; Claude không tự chấm điểm Deepfake.
                                </p>
                              </div>
                              <div className="rounded-xl border border-cyan-300/15 bg-cyan-300/[.045] p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-cyan-200">Sightengine · detector</p>
                                  <span className="text-[9px] text-slate-400">{videoEvidencePresentation.metrics.fullyScoredFrameCount}/{videoEvidencePresentation.metrics.detectorFrameCount} frame đủ hai điểm</span>
                                </div>
                                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                                  {videoEvidencePresentation.metrics.timestampedDetectorFrameCount} frame có timestamp · {videoEvidencePresentation.metrics.strongFrameCount} frame đạt ngưỡng tín hiệu mạnh (≥80%). {videoEvidencePresentation.metrics.outOfRangeTimestampFrameCount > 0 ? `Đã loại ${videoEvidencePresentation.metrics.outOfRangeTimestampFrameCount} mốc vượt thời lượng clip.` : ''}
                                </p>
                              </div>
                            </div>

                            {videoEvidencePresentation.timelineFrames.length > 0 && duration !== null ? (
                              <div className="mt-4 rounded-xl border border-slate-700/70 bg-slate-950/65 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-300">Detector timeline</p>
                                  <div className="flex flex-wrap gap-3 text-[8px] text-slate-400">
                                    <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400" /> Dưới ngưỡng rà soát</span>
                                    <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-300" /> Cần kiểm tra (≥50%)</span>
                                    <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-400" /> Tín hiệu mạnh (≥80%)</span>
                                  </div>
                                </div>
                                <div
                                  className="relative mt-4 h-9 rounded-lg border border-slate-700/70 bg-[#071321]"
                                  role="img"
                                  aria-label={`Dòng thời gian detector gồm ${videoEvidencePresentation.timelineFrames.length} frame có timestamp trong video dài ${duration.toFixed(1)} giây`}
                                >
                                  <div className="absolute inset-x-0 top-1/2 h-px bg-slate-600" />
                                  {videoEvidencePresentation.timelineFrames.map((frame) => {
                                    const score = Math.max(frame.aiGeneratedScore ?? 0, frame.deepfakeScore ?? 0);
                                    const tone = frame.aiGeneratedScore === null && frame.deepfakeScore === null
                                      ? 'bg-slate-500'
                                      : score >= 0.8 ? 'bg-rose-400' : score >= 0.5 ? 'bg-amber-300' : 'bg-emerald-400';
                                    const left = Math.max(0, Math.min(100, frame.timestampSeconds / duration * 100));
                                    return (
                                      <span
                                        key={`${frame.frameIndex}-${frame.timestampSeconds}`}
                                        title={`Frame ${frame.frameIndex + 1} · ${frame.timestampSeconds.toFixed(2)}s · AI ${formatDetectorPercent(frame.aiGeneratedScore)} · Deepfake ${formatDetectorPercent(frame.deepfakeScore)}`}
                                        className={`absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${tone}`}
                                        style={{ left: `${left}%` }}
                                      />
                                    );
                                  })}
                                </div>
                                <div className="mt-1 flex justify-between text-[8px] tabular-nums text-slate-500">
                                  <span>00:00</span><span>{duration.toFixed(1)} giây</span>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-3 text-[10px] leading-relaxed text-slate-400">
                                {detectorStatus === 'completed'
                                  ? 'Detector không trả frame có timestamp hợp lệ để dựng timeline.'
                                  : 'Không có dữ liệu frame detector hợp lệ. Đây là trạng thái thiếu dữ liệu, không phải kết quả âm tính.'}
                              </div>
                            )}

                            {(ranges.length > 0 || strongRanges.length > 0) && (
                              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {ranges.length > 0 && (
                                  <div className="rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-3">
                                    <p className="text-[9px] font-bold uppercase tracking-wider text-amber-200">Khoảng cần kiểm tra · ≥50%</p>
                                    <div className="mt-2 space-y-1.5">
                                      {ranges.slice(0, 8).map((range, index) => (
                                        <p key={index} className="text-[10px] text-slate-300">
                                          {range.startSeconds === null ? 'Không rõ mốc' : `${range.startSeconds.toFixed(2)}s`}
                                          {range.endSeconds !== null && range.endSeconds !== range.startSeconds ? ` – ${range.endSeconds.toFixed(2)}s` : ''}
                                          <span className="text-slate-500"> · {range.frameCount} frame</span>
                                        </p>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {strongRanges.length > 0 && (
                                  <div className="rounded-xl border border-rose-300/15 bg-rose-300/[.04] p-3">
                                    <p className="text-[9px] font-bold uppercase tracking-wider text-rose-200">Khoảng tín hiệu mạnh · ≥80%</p>
                                    <div className="mt-2 space-y-1.5">
                                      {strongRanges.slice(0, 8).map((range, index) => (
                                        <p key={index} className="text-[10px] text-slate-300">
                                          {range.startSeconds === null ? 'Không rõ mốc' : `${range.startSeconds.toFixed(2)}s`}
                                          {range.endSeconds !== null && range.endSeconds !== range.startSeconds ? ` – ${range.endSeconds.toFixed(2)}s` : ''}
                                          <span className="text-slate-500"> · {range.frameCount} frame · đỉnh {formatDetectorPercent(range.peakScore)}</span>
                                        </p>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="mt-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[9px] font-bold uppercase tracking-wider text-cyan-200">Ảnh mẫu đã gửi cho Claude</p>
                                <span className="text-[9px] text-slate-500">Tối đa 5 mẫu được chọn theo thay đổi cảnh</span>
                              </div>
                              {videoEvidencePresentation.samples.length > 0 ? (
                                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {videoEvidencePresentation.samples.map((sample) => (
                                    <article key={sample.sampleIndex} className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950/60">
                                      <div className="flex gap-3 p-2.5">
                                        {sample.previewUrl ? (
                                          <img src={sample.previewUrl} alt={sample.timestampSeconds === null ? 'Khung hình video không có timestamp' : `Khung hình tại ${sample.timestampSeconds.toFixed(2)} giây`} className="h-20 w-28 shrink-0 rounded-lg border border-white/10 object-cover" />
                                        ) : <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-[9px] text-slate-500">Không có ảnh mẫu</div>}
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-bold text-cyan-200">Mẫu {sample.sampleIndex + 1} · {sample.timestampSeconds === null ? 'Không rõ mốc' : `${sample.timestampSeconds.toFixed(2)}s`}</p>
                                          <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
                                            {sample.claudeAnalysis?.summary || 'Claude không trả mô tả có timestamp khớp mẫu này.'}
                                          </p>
                                          {sample.claudeAnalysis && <p className="mt-1 text-[9px] text-violet-300">Claude · nhận định nội dung · mức mô tả {sample.claudeAnalysis.confidenceLevel}</p>}
                                          {sample.nearestDetectorFrame && (
                                            <p className="mt-1 text-[9px] leading-relaxed text-slate-400">
                                              Frame detector gần nhất: AI {formatDetectorPercent(sample.nearestDetectorFrame.aiGeneratedScore)} · Deepfake {formatDetectorPercent(sample.nearestDetectorFrame.deepfakeScore)}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                      {sample.claudeAnalysis?.visualChanges?.length ? (
                                        <div className="border-t border-slate-800 px-3 py-2">
                                          <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Thay đổi Claude mô tả</p>
                                          <ul className="mt-1 space-y-1">{sample.claudeAnalysis.visualChanges.slice(0, 4).map((change, changeIndex) => <li key={changeIndex} className="text-[10px] leading-relaxed text-slate-400">• {change}</li>)}</ul>
                                        </div>
                                      ) : null}
                                    </article>
                                  ))}
                                </div>
                              ) : <p className="mt-2 text-[10px] text-slate-500">Không có ảnh mẫu cục bộ để hiển thị; vẫn có thể xem frame detector và giới hạn của kết quả.</p>}
                            </div>

                            <details className="mt-4 rounded-xl border border-slate-700/70 bg-slate-950/45 p-3">
                              <summary className="cursor-pointer text-[10px] font-bold text-slate-200">Xem dữ liệu detector theo từng frame ({videoEvidencePresentation.detectorFrames.length})</summary>
                              {videoEvidencePresentation.detectorFrames.length ? (
                                <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto">
                                  {videoEvidencePresentation.detectorFrames.slice(0, 120).map((frame) => (
                                    <div key={`${frame.frameIndex}-${frame.timestampSeconds}`} className="grid grid-cols-[52px_1fr_1fr] items-center gap-2 rounded-lg border border-white/5 bg-white/[.02] px-2.5 py-2">
                                      <span className="text-[9px] tabular-nums text-slate-400">{frame.timestampSeconds === null ? '—' : `${frame.timestampSeconds.toFixed(2)}s`}</span>
                                      <span className="text-[9px] text-slate-300">AI: <b className="text-white">{formatDetectorPercent(frame.aiGeneratedScore)}</b></span>
                                      <span className="text-[9px] text-slate-300">Deepfake: <b className="text-white">{formatDetectorPercent(frame.deepfakeScore)}</b></span>
                                      {frame.generatorScores.length > 0 && (
                                        <p className="col-span-3 text-[8px] leading-relaxed text-slate-500">
                                          Attribution do detector trả về: {frame.generatorScores.map((item) => item.generator).filter(Boolean).join(', ') || 'Không có'}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                  {videoEvidencePresentation.detectorFrames.length > 120 && <p className="text-[9px] text-slate-500">Đang hiển thị 120 frame đầu trong tổng số {videoEvidencePresentation.detectorFrames.length} frame; số liệu tổng hợp vẫn tính trên toàn bộ dữ liệu đã nhận.</p>}
                                </div>
                              ) : <p className="mt-2 text-[10px] text-slate-500">Không có frame detector nào được trả về.</p>}
                            </details>

                            <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
                              Bao phủ bằng chứng: {evidenceCoverage === 'two_engine_review' ? 'hai engine có dữ liệu phù hợp' : evidenceCoverage === 'partial_review' ? 'đánh giá một phần' : 'chưa đủ dữ liệu'}.
                              Đây là các frame do Sightengine trả về và các ảnh mẫu gửi cho Claude; không phải toàn bộ khung hình của video. Điểm detector là tín hiệu sàng lọc, không phải xác suất pháp lý.
                            </p>
                          </>
                        );
                      })()}
                    </section>
                  )}
                  {(currentResult.imageContentAnalysis?.visualRegions?.length || 0) > 0 && currentResult.scanMode !== 'video_frame' && previewUrl && (
                    <section className="df-visual-evidence-map rounded-2xl border border-violet-300/20 bg-[#0b1b2e] p-4 sm:p-5">
                      {(() => {
                        const regions = currentResult.imageContentAnalysis?.visualRegions || [];
                        const selectedRegion = regions.find((region) => region.id === selectedVisualRegionId) || null;
                        return (
                          <>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-[9px] font-extrabold uppercase tracking-[.18em] text-violet-300">Visual evidence map</p>
                                <h4 className="mt-1 text-sm font-extrabold text-white">Bản đồ vùng cần con người kiểm tra</h4>
                                <p className="mt-1 max-w-2xl text-[10px] leading-relaxed text-slate-400">
                                  Claude đề xuất các vùng để rà soát bằng mắt. Khung đánh dấu không phải bounding box của Sightengine và không tự chứng minh ảnh đã bị chỉnh sửa.
                                </p>
                              </div>
                              <span className="rounded-full border border-violet-300/20 bg-violet-300/[.06] px-2.5 py-1 text-[9px] text-violet-100">{regions.length} vùng được trả về</span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {[
                                ['face', 'Khuôn mặt'], ['text', 'Chữ'], ['object', 'Vật thể'],
                                ['background', 'Nền'], ['edit_boundary', 'Ranh giới chỉnh sửa'], ['document_area', 'Vùng tài liệu'],
                              ].map(([type, label]) => (
                                <div key={type} className="flex items-center gap-1.5 text-[9px] text-slate-400">
                                  <span className={`h-2.5 w-2.5 rounded-sm border-2 ${regionTone(type).border}`} />
                                  {label}
                                </div>
                              ))}
                            </div>
                            <div className="df-evidence-image-frame relative mt-3 inline-block max-w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                              <img src={previewUrl} alt="Ảnh gốc đang được đối chiếu với các vùng cần kiểm tra" className="block max-h-[560px] max-w-full object-contain" />
                              {regions.map((region) => {
                                const tone = regionTone(region.regionType);
                                const selected = selectedVisualRegionId === region.id;
                                const overlay = visualRegionPercentBox(region);
                                if (!overlay) return null;
                                return (
                                  <button
                                    key={region.id}
                                    type="button"
                                    title={`${region.label}: ${region.observation}`}
                                    aria-label={`Chọn vùng ${region.label}`}
                                    aria-pressed={selected}
                                    onClick={() => setSelectedVisualRegionId(selected ? null : region.id)}
                                    className={`absolute rounded-sm border-2 ${tone.border} ${tone.fill} ${selected ? 'z-20 ring-2 ring-white shadow-lg' : 'z-10'}`}
                                    style={{ left: `${overlay.left}%`, top: `${overlay.top}%`, width: `${overlay.width}%`, height: `${overlay.height}%` }}
                                  >
                                    <span className={`absolute -top-5 left-0 max-w-36 truncate rounded px-1.5 py-0.5 text-[8px] font-bold ${tone.text} bg-slate-950/90`}>{region.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {regions.map((region, index) => {
                                const tone = regionTone(region.regionType);
                                const selected = selectedVisualRegionId === region.id;
                                return (
                                  <button
                                    key={region.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => setSelectedVisualRegionId(selected ? null : region.id)}
                                    className={`df-evidence-region-card rounded-xl border p-3 text-left transition ${selected ? 'border-violet-300/60 bg-violet-300/[.09]' : 'border-slate-700/70 bg-slate-950/50 hover:border-violet-300/35'}`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className={`text-[10px] font-bold ${tone.text}`}>{index + 1}. {region.label}</span>
                                      <span className="text-[8px] uppercase tracking-wider text-slate-500">{region.regionType.replace(/_/g, ' ')}</span>
                                    </div>
                                    <p className="mt-1.5 text-[10px] leading-relaxed text-slate-300">{region.observation}</p>
                                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[9px] text-slate-500">
                                      <span>Mức mô tả: {region.confidenceLevel === 'high' ? 'cao' : region.confidenceLevel === 'medium' ? 'trung bình' : 'thấp'}</span>
                                      <span>Nguồn: Claude · phân tích thị giác</span>
                                      <span>Tọa độ chuẩn hóa: {region.x.toFixed(0)}, {region.y.toFixed(0)} · {region.width.toFixed(0)}×{region.height.toFixed(0)}</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            {selectedRegion && (
                              <div className="mt-3 rounded-xl border border-violet-300/25 bg-violet-300/[.06] p-3" aria-live="polite">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[10px] font-bold text-violet-100">Chi tiết vùng: {selectedRegion.label}</p>
                                  <button type="button" onClick={() => setSelectedVisualRegionId(null)} className="rounded-lg border border-violet-200/20 px-2 py-1 text-[9px] text-violet-100">Bỏ chọn</button>
                                </div>
                                <p className="mt-2 text-xs leading-relaxed text-slate-200">{selectedRegion.observation}</p>
                                <p className="mt-2 text-[9px] leading-relaxed text-slate-500">
                                  Vị trí là tọa độ chuẩn hóa trên ảnh đã tải lên. Đây là nhận định định tính của Claude, không phải điểm detector hay kết luận giám định pháp y.
                                </p>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </section>
                  )}
                  {currentResult.evidenceReport && (
                    <section className="rounded-2xl border border-slate-700/70 bg-[#0b1b2e] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-400">Evidence provenance</p>
                          <h4 className="mt-1 text-sm font-extrabold text-white">Nguồn và phạm vi bằng chứng</h4>
                        </div>
                        <span className={
                          'rounded-full border px-2.5 py-1 text-[9px] font-bold ' +
                          (currentResult.evidenceReport.evidenceCoverage === 'two_engine_review'
                            ? 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100'
                            : currentResult.evidenceReport.evidenceCoverage === 'partial_review'
                              ? 'border-amber-300/25 bg-amber-300/10 text-amber-100'
                              : 'border-slate-600 bg-slate-800 text-slate-300')
                        }>
                          {currentResult.evidenceReport.evidenceCoverage === 'two_engine_review'
                            ? 'Hai engine có dữ liệu đầy đủ'
                            : currentResult.evidenceReport.evidenceCoverage === 'partial_review'
                              ? 'Đánh giá một phần'
                              : 'Chưa đủ dữ liệu'}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {currentResult.evidenceReport.sources.map((source, index) => (
                          <article key={index} className="rounded-xl border border-slate-700/70 bg-slate-950/55 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[10px] font-extrabold text-white">{source.provider || 'Nguồn phân tích'}</p>
                              <span className="rounded-full bg-slate-800 px-2 py-1 text-[8px] font-bold text-slate-300">{source.status || 'unknown'}</span>
                            </div>
                            <p className="mt-1 text-[9px] leading-relaxed text-slate-400">{source.role || 'Không có mô tả vai trò nguồn.'}</p>
                            {source.model && <p className="mt-1 text-[9px] text-slate-500">Model: {source.model}</p>}
                            {source.scoreCoverage && <p className="mt-1 text-[9px] text-slate-400">Độ phủ điểm detector: {source.scoreCoverage}</p>}
                            {source.nativeScores && (
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                <div className="rounded-lg bg-slate-900/80 p-2">
                                  <p className="text-[8px] text-slate-500">AI-generated</p>
                                  <p className="mt-0.5 text-xs font-bold text-white">{formatDetectorPercent(source.nativeScores.aiGenerated)}</p>
                                </div>
                                <div className="rounded-lg bg-slate-900/80 p-2">
                                  <p className="text-[8px] text-slate-500">Deepfake</p>
                                  <p className="mt-0.5 text-xs font-bold text-white">{formatDetectorPercent(source.nativeScores.deepfake)}</p>
                                </div>
                              </div>
                            )}
                            {source.sampledFrameCount !== null && source.sampledFrameCount !== undefined && (
                              <p className="mt-2 text-[9px] text-slate-400">Số frame detector: {source.sampledFrameCount}</p>
                            )}
                            {source.analyzedFrameTimestamps?.length > 0 && (
                              <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
                                Mốc có mô tả cấu trúc: {source.analyzedFrameTimestamps.map((value: number) => String(Number(value).toFixed(2)) + 's').join(' · ')}
                              </p>
                            )}
                            {source.requestId && <p className="mt-1 break-all font-mono text-[8px] text-slate-600">Request ID: {source.requestId}</p>}
                            {source.operations !== null && source.operations !== undefined && <p className="mt-1 text-[8px] text-slate-600">Operations reported: {source.operations}</p>}
                          </article>
                        ))}
                      </div>
                      {currentResult.providerComparison?.note && (
                        <p className="mt-3 rounded-lg border border-cyan-300/10 bg-cyan-300/[.035] p-2.5 text-[10px] leading-relaxed text-slate-400">{currentResult.providerComparison.note}</p>
                      )}
                      <div className="mt-3 space-y-1.5">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Giới hạn cần giữ khi đọc báo cáo</p>
                        {currentResult.evidenceReport.limitations.map((item, index) => <p key={index} className="text-[9px] leading-relaxed text-slate-500">• {item}</p>)}
                      </div>
                    </section>
                  )}
                  {currentResult.limitations?.length ? (
                    <div><h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Giới hạn của kết quả</h4><ul className="mt-2 space-y-1 text-[10px] leading-relaxed text-slate-500">{currentResult.limitations.slice(0, 5).map((item, index) => <li key={index}>• {item}</li>)}</ul></div>
                  ) : null}
                </div>
              </details>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button onClick={() => onTabChange('safebot')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-cyan-300/[0.07] px-4 py-3 text-xs font-bold text-cyan-100 transition hover:bg-cyan-300/[0.13]">
                  <Bot className="h-4 w-4" /> Hỏi SafeBot giải thích thêm <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onTabChange('emergency')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/55 px-4 py-3 text-xs font-bold text-slate-200 transition hover:bg-slate-800">
                  <PhoneCall className="h-4 w-4" /> Cần trợ giúp an toàn số
                </button>
                <button onClick={cancelSelection} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/55 px-4 py-3 text-xs font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white">
                  <RefreshCw className="h-3.5 w-3.5" /> Quét nội dung khác
                </button>
              </div>
              {currentResult.reportId && <ResultFeedback key={currentResult.reportId} module="scanner" resultId={currentResult.reportId} />}
            </div>
          ) : (
            /* Standby Guide */
            <div className="df-scanner-standby h-full rounded-2xl bg-[#172941]/40 border border-[#1f3554] p-8 flex flex-col justify-center space-y-6">
              <div>
                <span className="text-xs uppercase font-bold text-[#55DDF2] tracking-wider">HỆ THỐNG AN TOÀN SỐ PHÂN TẦNG</span>
                <h3 className="text-xl font-bold text-white mt-1">Social Threat Scanner hoạt động như thế nào?</h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Thay vì chỉ dựa vào một chỉ số thị giác đơn lẻ, hệ thống kết hợp giữa phân tích đa phương tiện (ảnh/video), nhận dạng ký tự (OCR), rà soát bẫy lừa đảo và đối chiếu kịch bản nhằm bảo vệ học sinh một cách toàn diện nhất.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#101C32] border border-slate-700/60 space-y-1.5">
                  <span className="text-[10px] font-mono font-bold text-[#55DDF2]">TẦNG 1: THỊ GIÁC & OCR</span>
                  <h4 className="text-xs font-bold text-white">Giám định quang học & Đọc chữ</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Đọc chữ trong ảnh, ghi nhận những vùng cần chú ý và đối chiếu tín hiệu từ công cụ phát hiện hình ảnh.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#101C32] border border-slate-700/60 space-y-1.5">
                  <span className="text-[10px] font-mono font-bold text-amber-400">TẦNG 2: BẪY LỪA ĐẢO</span>
                  <h4 className="text-xs font-bold text-white">Rà soát yêu cầu chuyển tiền / OTP</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Chỉ ra chính xác câu chữ có dấu hiệu lừa đảo, giả mạo trúng thưởng, hối thúc thời gian hoặc dụ bấm link đăng nhập.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#101C32] border border-slate-700/60 space-y-1.5">
                  <span className="text-[10px] font-mono font-bold text-blue-400">TẦNG 3: MẠO DANH & ĐỜI TƯ</span>
                  <h4 className="text-xs font-bold text-white">Xác minh tài khoản & Danh tính</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Nhận diện những dấu hiệu giả danh trong nội dung; danh tính thật vẫn cần được xác minh qua kênh độc lập.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#101C32] border border-slate-700/60 space-y-1.5">
                  <span className="text-[10px] font-mono font-bold text-[#CF5B65]">TẦNG 4: BẢO VỆ HỌC SINH</span>
                  <h4 className="text-xs font-bold text-white">Chống bắt nạt & Tống tiền</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Cảnh báo khẩn cấp các hành vi ghép ảnh bôi nhọ, đe dọa phát tán ảnh nhạy cảm; kích hoạt đường dây nóng 111 bảo vệ tức thì.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#101C32] border border-[#1f3554] flex items-center justify-between text-xs text-slate-300">
                <span>Chọn loại nội dung cần kiểm tra hoặc dùng mẫu minh họa để xem cách hệ thống phân tích.</span>
                <span className="text-[#55DDF2] font-semibold shrink-0 ml-2">← Thử ngay</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic AI threat intelligence modal */}
      {showScenariosModal && (
        <div className="df-threat-modal-backdrop fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="df-threat-modal relative w-full max-w-4xl bg-[#101C32] border border-[#55DDF2]/40 rounded-3xl p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#172941] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">THƯ VIỆN TÌNH HUỐNG AN TOÀN SỐ</span>
                <h3 className="text-xl font-bold text-white mt-1">Tình huống phòng ngừa và cảnh báo</h3>
                <p className="text-xs text-slate-400 mt-1">Thư viện chỉ tải khi bạn mở mục này; dữ liệu không được đưa vào lượt quét ảnh/video. Nhãn nguồn được hiển thị riêng để phân biệt sự việc có trích dẫn với giả định phòng ngừa.</p>
                {dynamicScenariosUpdatedAt && <p className="text-[10px] text-slate-500 mt-2">Lần cập nhật: {new Date(dynamicScenariosUpdatedAt).toLocaleString('vi-VN')}</p>}
                {dynamicScenariosNextRefreshAt && <p className="text-[10px] text-slate-500 mt-1">Làm mới dự kiến: {new Date(dynamicScenariosNextRefreshAt).toLocaleString('vi-VN')}</p>}
                <p className={`text-[10px] mt-2 font-semibold ${dynamicSourceStatus === 'web_grounded' ? 'text-emerald-300' : 'text-amber-300'}`}>{dynamicSourceStatus === 'web_grounded' ? 'Có nguồn web được đính kèm; vẫn cần đọc và kiểm chứng từng nguồn.' : 'AI-only: chưa có nguồn web mới được xác minh; các mục là gợi ý phòng ngừa.'}</p>
              </div>
              <button onClick={() => setShowScenariosModal(false)} className="p-2 rounded-full bg-[#172941] text-slate-400 hover:text-white transition-colors" aria-label="Đóng tình huống AI"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void loadDynamicScenarios(true)} disabled={dynamicScenarioLoading} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#55DDF2]/10 border border-[#55DDF2]/30 text-[#a9eaf5] text-xs font-semibold disabled:opacity-60"><RefreshCw className={`w-3.5 h-3.5 ${dynamicScenarioLoading ? 'animate-spin' : ''}`} /> {dynamicScenarioLoading ? 'Đang cập nhật…' : 'Cập nhật thư viện'}</button>
            </div>
            {dynamicScenarioError && <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">{dynamicScenarioError}</div>}
            {dynamicScenarioLoading && !dynamicScenarios.length ? <div className="py-10 text-center text-sm text-slate-400">Đang tổng hợp và chuẩn hóa tình huống…</div> : null}
            {!dynamicScenarioLoading && !dynamicScenarios.length && !dynamicScenarioError && <p className="py-8 text-center text-xs text-slate-400">Chưa có danh sách tình huống. Hãy cấu hình ít nhất một API key AI trên Render.</p>}
            {digitalSafetyScenarios.length > 0 && (
              <section className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-200">Cảnh báo lừa đảo và nguy cơ an toàn số</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{digitalSafetyScenarios.map(renderDynamicScenarioCard)}</div>
              </section>
            )}
            {cisaKevScenarios.length > 0 && (
              <section className="space-y-3 border-t border-rose-500/20 pt-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-200">Lỗ hổng phần mềm đang bị khai thác · CISA KEV</h4>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-400">Các CVE dưới đây được CISA ghi nhận có bằng chứng bị khai thác ngoài thực tế. Điều đó không tự động có nghĩa thiết bị của bạn bị ảnh hưởng; cần đối chiếu phiên bản sản phẩm và khuyến nghị của nhà cung cấp.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{cisaKevScenarios.map(renderDynamicScenarioCard)}</div>
              </section>
            )}
            {dynamicSources.length > 0 && <div className="border-t border-white/5 pt-4"><h4 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">Nguồn web</h4><div className="flex flex-wrap gap-x-4 gap-y-2">{dynamicSources.slice(0, 8).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#a9d8f0] hover:underline">{source.title || source.url} ↗</a>)}</div></div>}
            <p className="text-[10px] leading-relaxed text-slate-500">Nội dung từ nguồn chính thức giữ nguyên tiêu đề, tóm tắt và ngày đăng của cơ quan phát hành. Kịch bản do AI đề xuất là nội dung phòng ngừa, cần kiểm chứng và không phải bằng chứng một vụ việc đã xảy ra.</p>
            <div className="pt-2 flex justify-end"><button onClick={() => setShowScenariosModal(false)} className="px-5 py-2.5 rounded-xl bg-[#55DDF2] text-[#101C32] font-bold text-xs hover:brightness-110 transition-all">Đóng</button></div>
          </div>
        </div>
      )}
    </div>
  );
};
