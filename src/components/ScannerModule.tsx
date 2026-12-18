import React, { useState, useRef, useEffect } from 'react';
import { MessageTransactionReview } from './MessageTransactionReview';
import { ActiveTab, ScanMode, ThreatScanResult } from '../types';
import { ResultFeedback } from './ResultFeedback';
import { compressImage, formatBytes, CompressionResult } from '../utils/imageCompressor';
import { calculateFrameDifference, selectAdaptiveVideoTimestamps } from '../utils/videoSceneSamplingCore.mjs';
import { inspectOriginalMedia } from '../utils/mediaProvenance';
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
        const probeCount = Math.min(30, Math.max(8, Math.ceil(duration / 2)));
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
          if (duration >= 60) throw new Error('Phiên bản hiện tại hỗ trợ video ngắn dưới 60 giây để Sightengine trả kết quả đồng bộ.');
          const sceneCandidates = await probeSceneChanges(duration);
          const targetTimes = selectAdaptiveVideoTimestamps(sceneCandidates, duration, { maxSamples: 5, minDistanceSeconds: Math.min(1.1, duration / 4) });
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
        compressedVideoFrames = await Promise.all(videoFrameSamples.map(async (sample) => {
          const compressed = await compressImage(sample.file, 1120, 0.84);
          return { timestampSeconds: sample.timestampSeconds, imageDataUri: compressed.base64 };
        }));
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
      setProcessingStep(isVideoScan ? 'Bước 3/5: Sightengine quét video theo từng giây, Claude đọc tối đa 5 khung hình đại diện theo cảnh...' : 'Bước 3/5: Sightengine và Claude đang phân tích song song...');

      // Incremental progress ticker while awaiting AI server response
      progressInterval = setInterval(() => {
        setProgressPercent((prev) => (prev < 86 ? prev + 3 : prev));
      }, 220);

      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });

      if (progressInterval) clearInterval(progressInterval);

      const result = await response.json();

      if (!response.ok || !result.success) {
        setScanError(result.message || 'Có lỗi xảy ra trong quá trình phân tích.');
        setIsScanning(false);
        return;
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
  const detectorScoreTone = (value: number | null): string => value === null
    ? 'text-slate-300'
    : value >= 0.5
      ? 'text-amber-200'
      : 'text-emerald-200';
  const contextAnalysis = threatResult?.contextAnalysis;
  const contextRiskLevel = contextAnalysis?.riskAssessment?.level || 'unverified';
  const hasGroundedRisk = Boolean(threatResult?.scamRisks?.detected || threatResult?.impersonationRisks?.detected);
  const suspiciousLabel = hasGroundedRisk || contextRiskLevel === 'high'
    ? 'Có dấu hiệu đáng nghi'
    : contextRiskLevel === 'medium'
      ? 'Có điểm cần xác minh'
      : contextRiskLevel === 'low' || contextRiskLevel === 'none'
        ? 'Chưa thấy dấu hiệu rõ'
        : 'Chưa đủ căn cứ';
  const suspiciousTone = hasGroundedRisk || contextRiskLevel === 'high'
    ? 'border-rose-400/30 bg-rose-400/10 text-rose-100'
    : contextRiskLevel === 'medium'
      ? 'border-amber-300/30 bg-amber-300/10 text-amber-100'
      : contextRiskLevel === 'low' || contextRiskLevel === 'none'
        ? 'border-emerald-300/25 bg-emerald-300/[0.07] text-emerald-100'
        : 'border-slate-600 bg-slate-800/60 text-slate-200';
  const suitabilityStatus = contextAnalysis?.studentSuitability?.status || 'unverified';
  const suitabilityLabel = suitabilityStatus === 'appropriate'
    ? 'Phù hợp với học sinh THCS'
    : suitabilityStatus === 'caution'
      ? 'Cần người lớn hướng dẫn'
      : suitabilityStatus === 'not_appropriate'
        ? 'Không phù hợp với học sinh THCS'
        : 'Chưa đủ dữ kiện đánh giá';
  const suitabilityTone = suitabilityStatus === 'appropriate'
    ? 'border-emerald-300/25 bg-emerald-300/[0.07] text-emerald-100'
    : suitabilityStatus === 'caution'
      ? 'border-amber-300/30 bg-amber-300/10 text-amber-100'
      : suitabilityStatus === 'not_appropriate'
        ? 'border-rose-400/30 bg-rose-400/10 text-rose-100'
        : 'border-slate-600 bg-slate-800/60 text-slate-200';
  const actionGuidance = threatResult?.actionGuidance;
  const verifyActions = (actionGuidance?.step2Verify || []).filter(Boolean).slice(0, 3);
  const protectActions = (actionGuidance?.step3Protect || []).filter(Boolean).slice(0, 3);
  const helpActions = (actionGuidance?.step4GetHelp || []).filter(Boolean).slice(0, 3);
  const importantFacts = (contextAnalysis?.keyFacts || []).slice(0, 4);
  const riskRationaleRaw = contextAnalysis?.riskAssessment?.rationale || threatResult?.scamRisks?.title || '';
  const riskRationale = riskRationaleRaw.length > 260 ? riskRationaleRaw.slice(0, 257).trimEnd() + '…' : riskRationaleRaw;
  const studentFitRationaleRaw = contextAnalysis?.studentSuitability?.rationale || 'AI chưa có đủ dữ kiện để đánh giá mức phù hợp theo độ tuổi.';
  const studentFitRationale = studentFitRationaleRaw.length > 220 ? studentFitRationaleRaw.slice(0, 217).trimEnd() + '…' : studentFitRationaleRaw;
  const shortExplanationRaw = contextAnalysis?.executiveSummary
    || threatResult?.imageContentAnalysis?.description
    || threatResult?.summary
    || 'Chưa trích xuất được nội dung đủ rõ để giải thích.';
  const shortExplanation = shortExplanationRaw.length > 440
    ? shortExplanationRaw.slice(0, 437).trimEnd() + '…'
    : shortExplanationRaw;
  // The JSX below is rendered only in the non-null threatResult branch.
  const currentResult = threatResult as ThreatScanResult;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Module Title & Dynamic AI Scenarios */}
      <div className="border-b border-[#172941] pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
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

      {/* 2 Main Mode Switcher Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => {
            setScanMode('image');
            setMessagePrivacyConsent(false);
            cancelSelection();
          }}
          className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
            scanMode === 'image'
              ? 'bg-[#172941] border-[#55DDF2] ring-1 ring-[#55DDF2]/40 shadow-lg text-white'
              : 'bg-[#101C32] border-[#1f3554] text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            scanMode === 'image' ? 'bg-[#55DDF2]/20 text-[#55DDF2]' : 'bg-slate-800 text-slate-400'
          }`}>
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">CHẾ ĐỘ A</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-white mt-0.5">Image Scanner</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              Soi dấu vết AI tạo sinh, hoán đổi khuôn mặt (Face Swap), tính nhất quán quang học và đọc chữ (OCR).
            </p>
          </div>
        </button>

        <button
          onClick={() => {
            setScanMode('message_scam');
            setMessagePrivacyConsent(false);
            cancelSelection();
          }}
          className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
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
              <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">CHẾ ĐỘ C</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-white mt-0.5">Message & Transaction Scanner</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              Phân tích tin nhắn và giao dịch: đọc yêu cầu thanh toán, tách khoản tiền, kiểm tra phép tính, luồng tiền và dấu hiệu cần xác minh.
            </p>
          </div>
        </button>
      </div>

      {/* Main Analysis Input Form & Results Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Input Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl bg-[#172941]/80 border border-[#1f3554] space-y-5">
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
                  className="border-2 border-dashed border-[#55DDF2]/30 hover:border-[#55DDF2] rounded-2xl p-6 text-center cursor-pointer bg-[#101C32]/60 hover:bg-[#101C32] transition-all group"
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
                <div className="relative rounded-xl overflow-hidden border border-[#55DDF2]/40 bg-[#101C32] p-2 space-y-2">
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
              className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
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
        <div className="lg:col-span-7">
          {isScanning ? (
            /* 5-Stage Visual Progress Stepper for Super-Fast AI Processing */
            <div className="min-h-[480px] rounded-2xl bg-[#172941]/90 border border-[#55DDF2]/40 p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xl shadow-cyan-950/20">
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
                <div className="w-full bg-[#101C32] rounded-full h-2.5 overflow-hidden border border-slate-700/70">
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
            /* AI risk analysis result */
            <div className="rounded-2xl bg-[#172941]/90 border border-[#55DDF2]/30 p-6 space-y-6 animate-in fade-in duration-300">
              {/* Header Status Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1f3554] pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono font-bold uppercase text-[#55DDF2] tracking-wider">
                      KẾT QUẢ PHÂN TÍCH RỦI RO
                    </span>
                    {threatResult.reportId && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#101C32] text-cyan-300 border border-cyan-800 text-[10px] font-mono font-bold">
                        <ShieldCheck className="w-3 h-3 text-[#55DDF2]" />
                        <span>LƯỢT QUÉT: {threatResult.reportId}</span>
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-mono">· {threatResult.scanMode.toUpperCase()}</span>
                    {threatResult.engineUsed && <span className="text-[10px] text-emerald-300 font-mono">· AI: {{ anthropic: 'Claude', gemini: 'Gemini', openrouter: 'OpenRouter', openai: 'OpenAI', deepseek: 'DeepSeek', heuristic: 'Quy tắc dự phòng' }[threatResult.engineUsed]}{threatResult.modelUsed ? ` · ${threatResult.modelUsed}` : ''}</span>}
                    {threatResult.taskState && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-300 text-[10px] font-mono border border-slate-700/60">
                        <span>Trạng thái: {threatResult.taskState}</span>
                      </span>
                    )}
                    {lastScanDuration !== null && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono">
                        <Zap className="w-3 h-3 text-emerald-400" />
                        <span>{lastScanDuration.toFixed(1)}s</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-white mt-0.5">{threatResult.providerComparison ? (threatResult.contextAnalysis?.title || threatResult.imageContentAnalysis?.contentType || 'Phân tích nội dung media') : threatResult.overallStatusLabel}</h3>
                </div>

                <span className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                  threatResult.overallStatus === 'suspicious'
                    ? 'bg-[#CF5B65]/20 text-[#CF5B65] border-[#CF5B65]/40'
                    : threatResult.overallStatus === 'inconclusive'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : threatResult.overallStatus === 'no_obvious_anomalies'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-700/50 text-slate-300 border-slate-600/60'
                }`}>
                  {threatResult.overallStatus === 'suspicious'
                    ? 'CÓ DẤU HIỆU ĐÁNG NGỜ'
                    : threatResult.overallStatus === 'inconclusive'
                      ? 'CHƯA ĐỦ CĂN CỨ'
                      : threatResult.overallStatus === 'no_obvious_anomalies'
                        ? 'CHƯA PHÁT HIỆN DẤU HIỆU RÕ'
                        : 'KHÔNG THỂ ĐÁNH GIÁ'}
                </span>
              </div>

              <section className="rounded-2xl border border-cyan-300/30 bg-[#101C32] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-200">KẾT QUẢ DÀNH CHO BẠN</p>
                    <h4 className="mt-1 text-base font-black text-white">1. Ý chính quan trọng</h4>
                  </div>
                  <span className="rounded-full border border-slate-600 bg-slate-900/70 px-2.5 py-1 text-[10px] text-slate-300">
                    {currentResult.scanMode === 'video_frame' ? 'VIDEO' : currentResult.scanMode === 'message_scam' ? 'TIN NHẮN' : 'ẢNH'}
                  </span>
                </div>

                {currentResult.isHeuristicNotice && (
                  <div className="rounded-xl border border-amber-300/30 bg-amber-300/[0.08] p-3 text-xs leading-relaxed text-amber-100">
                    <strong>Chưa có kết quả AI đầy đủ.</strong> Kết quả quy tắc dự phòng không đủ để kết luận nội dung thật, giả hoặc an toàn.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <article className={'rounded-xl border p-3 ' + suspiciousTone}>
                    <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">Nội dung có đáng nghi không?</p>
                    <p className="mt-1.5 text-sm font-extrabold">{suspiciousLabel}</p>
                    <p className="mt-1 text-[11px] leading-relaxed opacity-90">
                      {riskRationale || 'Chưa có nhận xét đủ căn cứ về rủi ro nội dung.'}
                    </p>
                  </article>

                  <article className={'rounded-xl border p-3 ' + suitabilityTone}>
                    <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">Có phù hợp học sinh THCS?</p>
                    <p className="mt-1.5 text-sm font-extrabold">{suitabilityLabel}</p>
                    <p className="mt-1 text-[11px] leading-relaxed opacity-90">
                      {studentFitRationale}
                    </p>
                    {(contextAnalysis?.studentSuitability?.concerns?.length || 0) > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[10px] leading-relaxed opacity-90">
                        {contextAnalysis?.studentSuitability?.concerns?.slice(0, 3).map((item, index) => <li key={index}>{item}</li>)}
                      </ul>
                    )}
                  </article>

                  <article className="rounded-xl border border-slate-700 bg-slate-900/65 p-3 text-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-200">Có dấu hiệu AI / Deepfake?</p>
                    {aiGeneratedScore !== null || deepfakeScore !== null ? (
                      <div className="mt-1.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span>AI tạo sinh</span>
                          <strong className={'tabular-nums ' + detectorScoreTone(aiGeneratedScore)}>{aiGeneratedScore === null ? 'Chưa có điểm' : Math.round(aiGeneratedScore * 100) + '/100'}</strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span>Deepfake</span>
                          <strong className={'tabular-nums ' + detectorScoreTone(deepfakeScore)}>{deepfakeScore === null ? 'Chưa có điểm' : Math.round(deepfakeScore * 100) + '/100'}</strong>
                        </div>
                        <p className="text-[10px] leading-relaxed text-slate-400">{currentResult.imageAuthenticity?.statusLabel || 'Điểm detector cần được đối chiếu với tệp gốc.'}</p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                        {currentResult.scanMode === 'message_scam' ? 'Lượt này chưa có ảnh/video được detector kiểm tra.' : 'Chưa nhận được dữ liệu detector AI/Deepfake.'}
                      </p>
                    )}
                  </article>
                </div>

                {(aiGeneratedScore !== null || deepfakeScore !== null) && (
                  <p className="text-[10px] leading-relaxed text-slate-400">
                    Điểm là tín hiệu sàng lọc, không phải xác suất pháp lý. Điểm thấp không chứng minh ảnh/video là thật.
                    {currentResult.scanMode === 'video_frame' ? ' Điểm video là mức cao nhất trong các frame đã lấy mẫu, không đại diện cho toàn bộ video.' : ''}
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-700/80 bg-[#101C32] p-4 sm:p-5 space-y-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-200">GIẢI THÍCH NGẮN GỌN</p>
                  <h4 className="mt-1 text-base font-black text-white">2. Vì sao có kết quả này?</h4>
                </div>
                <p className="text-sm leading-relaxed text-slate-100">{shortExplanation}</p>
                {contextAnalysis?.userQuestionAnswer && (
                  <div className="rounded-lg border border-blue-300/20 bg-blue-300/[0.06] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-blue-200">Trả lời câu hỏi của bạn</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">{contextAnalysis.userQuestionAnswer}</p>
                  </div>
                )}
                {importantFacts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-300">Thông tin quan trọng được nhận diện</p>
                    <div className="space-y-1.5">
                      {importantFacts.map((fact, index) => (
                        <div key={index} className="flex items-start justify-between gap-3 rounded-lg bg-slate-900/60 px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-[10px] text-slate-400">{fact.label}</p>
                            <p className="mt-0.5 text-xs font-semibold text-white">{fact.value}</p>
                            {fact.evidence && <p className="mt-1 text-[10px] text-slate-500">{fact.evidence}</p>}
                          </div>
                          <span className={'shrink-0 text-[9px] font-bold uppercase ' + (fact.sourceType === 'visible' ? 'text-emerald-300' : fact.sourceType === 'inferred' ? 'text-amber-300' : 'text-slate-400')}>
                            {fact.sourceType === 'visible' ? 'Trong nội dung' : fact.sourceType === 'inferred' ? 'Suy ra' : 'Chưa rõ'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {currentResult.scanMode === 'message_scam' && (
                  <div className="rounded-xl border border-cyan-300/20 bg-slate-900/50 p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-100">Đối chiếu số tiền tại thiết bị</p>
                    <p className="text-[10px] leading-relaxed text-slate-400">Kiểm tra này chạy cục bộ trên nội dung đã nhập hoặc chữ OCR, không phát sinh thêm lượt gọi AI.</p>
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
                  <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.05] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Câu chữ làm căn cứ</p>
                    {currentResult.scamRisks.exactQuotes.slice(0, 3).map((quote, index) => (
                      <p key={index} className="mt-1 border-l-2 border-amber-300 pl-2 text-xs italic leading-relaxed text-amber-100">“{quote}”</p>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-emerald-300/25 bg-[#101C32] p-4 sm:p-5 space-y-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-200">HƯỚNG DẪN CỤ THỂ</p>
                  <h4 className="mt-1 text-base font-black text-white">3. Nên làm gì tiếp theo?</h4>
                  <p className="mt-1 text-[11px] text-slate-400">Làm lần lượt từng bước; đừng vội chuyển tiền, gửi mã hoặc chia sẻ lại nội dung khi chưa xác minh.</p>
                </div>
                <div className="space-y-2">
                  <article className="rounded-xl border border-amber-300/20 bg-amber-300/[0.045] p-3">
                    <p className="text-xs font-bold text-amber-100">Bước 1 · Tạm dừng hành động rủi ro</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{actionGuidance?.step1Stop || 'Chưa thực hiện yêu cầu chuyển tiền, cung cấp mã OTP, mật khẩu hoặc bấm liên kết cho đến khi xác minh được người gửi.'}</p>
                  </article>
                  <article className="rounded-xl border border-slate-700 bg-slate-900/45 p-3">
                    <p className="text-xs font-bold text-white">Bước 2 · Xác minh bằng kênh độc lập</p>
                    <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
                      {(verifyActions.length ? verifyActions : ['Gọi trực tiếp cho người được nhắc đến bằng số điện thoại đã lưu từ trước.','Tự mở website hoặc ứng dụng chính thức; không dùng đường dẫn do người gửi cung cấp.']).map((item, index) => <li key={index}>{item}</li>)}
                    </ul>
                  </article>
                  <article className="rounded-xl border border-slate-700 bg-slate-900/45 p-3">
                    <p className="text-xs font-bold text-white">Bước 3 · Bảo vệ tài khoản và dữ liệu</p>
                    <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
                      {(protectActions.length ? protectActions : ['Không gửi OTP, mật khẩu, mã khôi phục, ảnh giấy tờ hoặc thông tin cá nhân.','Không cài tệp APK, ứng dụng điều khiển từ xa hoặc cấp quyền lạ theo hướng dẫn trong tin nhắn.']).map((item, index) => <li key={index}>{item}</li>)}
                    </ul>
                  </article>
                  <article className="rounded-xl border border-cyan-300/20 bg-cyan-300/[0.045] p-3">
                    <p className="text-xs font-bold text-cyan-100">Bước 4 · Nhờ người lớn hỗ trợ</p>
                    <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
                      {(helpActions.length ? helpActions : ['Cho cha mẹ hoặc người giám hộ xem nội dung và kết quả quét.','Trao đổi với giáo viên nếu sự việc liên quan đến trường, bạn học hoặc nhóm lớp.']).map((item, index) => <li key={index}>{item}</li>)}
                      {currentResult.youthRisks?.studentGuidance && <li>{currentResult.youthRisks.studentGuidance}</li>}
                    </ul>
                    {currentResult.youthRisks?.emergencyNotice && <p className="mt-2 rounded-lg bg-rose-400/10 p-2 text-xs text-rose-100">{currentResult.youthRisks.emergencyNotice}</p>}
                  </article>
                </div>
              </section>

              <details className="rounded-2xl border border-slate-700 bg-slate-950/35 p-4">
                <summary className="cursor-pointer list-none text-sm font-bold text-slate-200">Xem căn cứ và phân tích chi tiết</summary>
                <div className="mt-3 space-y-3">
                  {(contextAnalysis?.riskAssessment?.flags?.length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Dấu hiệu cần chú ý</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">{contextAnalysis?.riskAssessment?.flags?.map((item, index) => <li key={index}>{item}</li>)}</ul>
                    </div>
                  )}
                  {(contextAnalysis?.inconsistencies?.length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Điểm không nhất quán</p>
                      {contextAnalysis?.inconsistencies?.slice(0, 5).map((item, index) => (
                        <div key={index} className="mt-1 rounded-lg bg-slate-900/60 p-2.5">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          {item.evidence && <p className="mt-1 text-[11px] text-slate-300">{item.evidence}</p>}
                          {item.whyItMatters && <p className="mt-1 text-[10px] text-slate-400">{item.whyItMatters}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {(currentResult.imageContentAnalysis?.additionalDetections?.filter((item) => item.status !== 'not_observed').length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-200">Phát hiện bổ sung</p>
                      {currentResult.imageContentAnalysis?.additionalDetections?.filter((item) => item.status !== 'not_observed').slice(0, 5).map((item, index) => (
                        <div key={index} className="mt-1 rounded-lg bg-slate-900/60 p-2.5">
                          <p className="text-xs font-semibold text-white">{item.category}</p>
                          <p className="mt-1 text-[11px] text-slate-300">{item.evidence || item.explanation}</p>
                          {item.recommendation && <p className="mt-1 text-[11px] text-cyan-200">{item.recommendation}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {(currentResult.documentIntegrityChecks?.length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-orange-200">Kiểm tra tài liệu</p>
                      {currentResult.documentIntegrityChecks?.slice(0, 4).map((item, index) => (
                        <div key={index} className="mt-1 rounded-lg bg-slate-900/60 p-2.5">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          <p className="mt-1 text-[11px] text-slate-300">{item.evidence || item.limitation}</p>
                          {item.nextStep && <p className="mt-1 text-[11px] text-cyan-200">{item.nextStep}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {(currentResult.matchedScenarioCodes?.length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Mẫu rủi ro có liên quan</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {currentResult.matchedScenarioCodes.map((item, index) => <span key={index} className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-300">{item.replace(/^SCENARIO_[A-Z0-9_]+\s*[:—-]?\s*/i, '')}</span>)}
                      </div>
                    </div>
                  )}
                  {(currentResult.imageContentAnalysis?.privacyExposure?.detected || currentResult.privacyExposure?.detected) && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Dữ liệu cá nhân cần bảo vệ</p>
                      <p className="mt-1 text-xs text-slate-300">{currentResult.imageContentAnalysis?.privacyExposure?.note || currentResult.privacyExposure?.note}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{(currentResult.imageContentAnalysis?.privacyExposure?.categories || currentResult.privacyExposure?.categories || []).join(' · ')}</p>
                    </div>
                  )}
                  {(currentResult.sourcesAndEvidence?.analyzedLinks?.length || 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Liên kết xuất hiện trong nội dung</p>
                      {currentResult.sourcesAndEvidence.analyzedLinks.slice(0, 5).map((link, index) => (
                        <div key={index} className="mt-1 rounded-lg bg-slate-900/60 p-2.5">
                          <p className="break-all font-mono text-[10px] text-amber-100">{link.url}</p>
                          <p className="mt-1 text-[11px] text-slate-300">{link.warning}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {currentResult.evidenceReport && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-300">Nguồn phân tích</p>
                      {currentResult.evidenceReport.sources.map((source, index) => (
                        <p key={index} className="mt-1 text-[11px] text-slate-400">{source.provider} · {source.status}{source.model ? ' · ' + source.model : ''}</p>
                      ))}
                      {currentResult.evidenceReport.limitations.map((item, index) => <p key={index} className="mt-1 text-[10px] text-slate-500">• {item}</p>)}
                    </div>
                  )}
                </div>
              </details>

              {false && !threatResult.providerComparison && (
              <>
              {/* 1. Tính xác thực hình ảnh (Collapsible) */}
              <div className="rounded-xl bg-[#101C32] border border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('image')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-[#172941]/40 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#55DDF2]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      {threatResult.scanMode === 'video_frame' ? '1. Tính xác thực của video' : '1. Tính xác thực của hình ảnh'}
                    </h4>
                    <span className="text-[11px] text-[#A9D8F0] font-mono ml-2">
                      ({threatResult.imageAuthenticity.statusLabel})
                    </span>
                  </div>
                  {collapsedSections['image'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['image'] && (
                  <div className="p-4 pt-0 space-y-3 border-t border-slate-800/60">
                    <div className="space-y-2 pt-3">
                      {threatResult.imageAuthenticity.observations.map((obs, idx) => (
                        <div key={idx} className="flex items-start justify-between gap-3 text-xs p-2.5 rounded-lg bg-[#172941]/50 border border-slate-700/40">
                          <div>
                            <span className="font-semibold text-slate-200">{obs.category}: </span>
                            <span className="text-slate-300 text-[11px]">{obs.observation}</span>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                            obs.severity === 'high' ? 'text-[#CF5B65] bg-[#CF5B65]/10 border border-[#CF5B65]/30' : 'text-blue-300 bg-blue-500/10 border border-blue-500/30'
                          }`}>
                            {obs.severity}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-400 italic">
                      * {threatResult.imageAuthenticity.technicalNote}
                    </p>
                  </div>
                )}
              </div>

              {/* 2. Rủi ro lừa đảo (Scam Risks) & Trích dẫn câu chữ cụ thể (Collapsible) */}
              <div className={`rounded-xl border overflow-hidden ${
                threatResult.scamRisks.detected
                  ? 'bg-amber-950/20 border-amber-500/40'
                  : 'bg-[#101C32] border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => toggleSection('scam')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-black/20 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      2. Rủi ro lừa đảo & Dấu hiệu thúc ép
                    </h4>
                    <span className="text-[10px] font-mono font-bold uppercase text-amber-400 ml-2">
                      (Mức độ: {threatResult.scamRisks.riskLevel})
                    </span>
                  </div>
                  {collapsedSections['scam'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['scam'] && (
                  <div className="p-4 pt-0 space-y-3 border-t border-slate-800/60">
                    <p className="text-xs text-slate-200 font-semibold pt-3">{threatResult.scamRisks.title}</p>

                    {/* Exact Quotes Evidence */}
                    {threatResult.scamRisks.exactQuotes && threatResult.scamRisks.exactQuotes.length > 0 && (
                      <div className="p-3 rounded-lg bg-[#101C32] border border-amber-500/30 space-y-1">
                        <span className="text-[10px] font-mono font-bold uppercase text-amber-400 flex items-center gap-1">
                          <Quote className="w-3 h-3" />
                          <span>Câu chữ cụ thể trích xuất làm căn cứ:</span>
                        </span>
                        {threatResult.scamRisks.exactQuotes.map((q, idx) => (
                          <p key={idx} className="text-xs font-mono text-amber-200 italic pl-2 border-l-2 border-amber-400">
                            "{q}"
                          </p>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-slate-300 leading-relaxed">{threatResult.scamRisks.explanation}</p>
                  </div>
                )}
              </div>

              {/* 3. Rủi ro mạo danh (Impersonation Risks) (Collapsible) */}
              <div className="rounded-xl bg-[#101C32] border border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('impersonation')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-[#172941]/40 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#55DDF2]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      3. Rủi ro mạo danh danh tính
                    </h4>
                    <span className="text-[10px] font-mono text-slate-400 ml-2">
                      (Mức độ: {threatResult.impersonationRisks.riskLevel})
                    </span>
                  </div>
                  {collapsedSections['impersonation'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['impersonation'] && (
                  <div className="p-4 pt-0 space-y-2 border-t border-slate-800/60">
                    <ul className="space-y-1.5 text-xs text-slate-300 pt-3">
                      {threatResult.impersonationRisks.suspiciousIndicators.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-400 font-bold">·</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* 4. Rủi ro đối với học sinh (Youth Safety, Bullying, Blackmail) (Collapsible) */}
              <div className={`rounded-xl border overflow-hidden ${
                threatResult.youthRisks.detected
                  ? 'bg-[#CF5B65]/10 border-[#CF5B65]/40 text-white'
                  : 'bg-[#101C32] border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => toggleSection('youth')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-black/20 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#CF5B65]" />
                    <h4 className="text-xs font-bold text-[#CF5B65] uppercase tracking-wider">
                      4. Cảnh báo bảo vệ an toàn học sinh
                    </h4>
                    <span className="text-[10px] font-mono text-[#CF5B65] font-bold ml-2">
                      ({threatResult.youthRisks.riskLevel === 'high' ? 'NGUY CƠ CAO' : 'THEO DÕI'})
                    </span>
                  </div>
                  {collapsedSections['youth'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['youth'] && (
                  <div className="p-4 pt-0 space-y-3 border-t border-slate-800/60">
                    <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-relaxed pt-3">
                      {threatResult.youthRisks.studentGuidance}
                    </p>
                    {threatResult.youthRisks.emergencyNotice && (
                      <div className="p-2.5 rounded-lg bg-[#CF5B65]/20 text-xs text-white flex items-center justify-between">
                        <span>{threatResult.youthRisks.emergencyNotice}</span>
                        <a href="tel:111" className="font-bold underline text-white ml-2">Gọi 111 ngay</a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 5. Nguồn, bằng chứng & Những điều chưa thể xác minh (Collapsible) */}
              <div className="rounded-xl bg-[#101C32] border border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('evidence')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-[#172941]/40 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#55DDF2]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      5. Nguồn, Bằng chứng & Thông tin chưa thể xác minh
                    </h4>
                  </div>
                  {collapsedSections['evidence'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['evidence'] && (
                  <div className="p-4 pt-0 space-y-3 border-t border-slate-800/60">
                    {threatResult.sourcesAndEvidence.extractedOcrText && (
                      <div className="space-y-1 pt-3">
                        <span className="text-[10px] font-mono uppercase text-slate-400 font-bold">Văn bản trích xuất (OCR):</span>
                        <p className="text-xs text-slate-300 bg-[#172941]/60 p-2.5 rounded-lg border border-slate-700/60 font-mono">
                          {threatResult.sourcesAndEvidence.extractedOcrText}
                        </p>
                      </div>
                    )}

                    {threatResult.sourcesAndEvidence.analyzedLinks && threatResult.sourcesAndEvidence.analyzedLinks.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">Cảnh báo phân tích liên kết (Chỉ phân tích chuỗi, không truy cập URL):</span>
                        {threatResult.sourcesAndEvidence.analyzedLinks.map((link, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-500/30 text-xs text-amber-200">
                            <p className="font-mono font-bold break-all">{link.url}</p>
                            <p className="text-[11px] text-slate-300 mt-0.5">{link.warning}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Unverified Gaps */}
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-mono uppercase text-slate-400 font-bold">Những thông tin chưa thể xác minh chỉ từ tệp này:</span>
                      <ul className="space-y-1 text-xs text-slate-400">
                        {threatResult.sourcesAndEvidence.unverifiedGaps.map((gap, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-slate-500 font-bold">·</span>
                            <span>{gap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* 6. Hướng dẫn hành động 4 bước (Collapsible) */}
              <div className="rounded-xl bg-blue-950/30 border border-blue-900/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('guidance')}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-blue-900/20 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-[#55DDF2]" />
                    <h4 className="text-xs font-bold text-[#A9D8F0] uppercase tracking-wider">
                      6. Hướng dẫn hành động theo quy trình 4 bước
                    </h4>
                  </div>
                  {collapsedSections['guidance'] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </button>

                {!collapsedSections['guidance'] && (
                  <div className="p-4 pt-0 space-y-2 text-xs text-slate-200 border-t border-blue-900/40">
                    <div className="space-y-2 pt-3">
                      <div className="p-2.5 rounded-lg bg-[#101C32]">
                        <strong className="text-[#55DDF2]">BƯỚC 1 - DỪNG LẠI: </strong>
                        <span>{threatResult.actionGuidance.step1Stop}</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#101C32]">
                        <strong className="text-emerald-400">BƯỚC 2 - KIỂM CHỨNG: </strong>
                        <span>{threatResult.actionGuidance.step2Verify.join(' · ')}</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#101C32]">
                        <strong className="text-amber-400">BƯỚC 3 - BẢO VỆ: </strong>
                        <span>{threatResult.actionGuidance.step3Protect.join(' · ')}</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#101C32]">
                        <strong className="text-[#CF5B65]">BƯỚC 4 - NHỜ HỖ TRỢ: </strong>
                        <span>{threatResult.actionGuidance.step4GetHelp.join(' · ')}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              </>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  onClick={() => onTabChange('safebot')}
                  className="px-4 py-2.5 rounded-xl bg-[#172941] border border-[#55DDF2]/40 text-white hover:bg-[#1f3554] text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <Bot className="w-3.5 h-3.5 text-[#55DDF2]" />
                  <span>Hỏi SafeBot giải thích thêm</span>
                </button>

                <button
                  onClick={() => onTabChange('emergency')}
                  className="px-4 py-2.5 rounded-xl bg-[#101C32] border border-[#CF5B65]/40 text-[#CF5B65] hover:bg-[#CF5B65]/10 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Mở hướng dẫn trợ giúp khẩn cấp</span>
                </button>

                <button
                  onClick={cancelSelection}
                  className="px-4 py-2.5 rounded-xl bg-[#101C32] border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-all ml-auto"
                >
                  Kiểm tra nội dung khác
                </button>
              </div>

              {threatResult.reportId && <ResultFeedback key={threatResult.reportId} module="scanner" resultId={threatResult.reportId} />}
            </div>
          ) : (
            /* Standby Guide */
            <div className="h-full rounded-2xl bg-[#172941]/40 border border-[#1f3554] p-8 flex flex-col justify-center space-y-6">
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
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl bg-[#101C32] border border-[#55DDF2]/40 rounded-3xl p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#172941] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-[#55DDF2]">TRÍ TUỆ ĐE DỌA ĐƯỢC CẬP NHẬT</span>
                <h3 className="text-xl font-bold text-white mt-1">Tình huống mới do AI tổng hợp</h3>
                <p className="text-xs text-slate-400 mt-1">Thư viện tình huống tham khảo, chỉ tải khi bạn mở mục này. Dữ liệu không được đưa vào lượt quét ảnh/video.</p>
                {dynamicScenariosUpdatedAt && <p className="text-[10px] text-slate-500 mt-2">Lần cập nhật: {new Date(dynamicScenariosUpdatedAt).toLocaleString('vi-VN')}</p>}
                {dynamicScenariosNextRefreshAt && <p className="text-[10px] text-slate-500 mt-1">Làm mới dự kiến: {new Date(dynamicScenariosNextRefreshAt).toLocaleString('vi-VN')}</p>}
              </div>
              <button onClick={() => setShowScenariosModal(false)} className="p-2 rounded-full bg-[#172941] text-slate-400 hover:text-white transition-colors" aria-label="Đóng tình huống AI"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void loadDynamicScenarios(true)} disabled={dynamicScenarioLoading} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#55DDF2]/10 border border-[#55DDF2]/30 text-[#a9eaf5] text-xs font-semibold disabled:opacity-60"><RefreshCw className={`w-3.5 h-3.5 ${dynamicScenarioLoading ? 'animate-spin' : ''}`} /> {dynamicScenarioLoading ? 'Đang cập nhật…' : 'Cập nhật từ web ngay'}</button>
            </div>
            {dynamicScenarioError && <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">{dynamicScenarioError}</div>}
            {dynamicScenarioLoading && !dynamicScenarios.length ? <div className="py-10 text-center text-sm text-slate-400">AI đang tìm và tổng hợp các tình huống…</div> : null}
            {!dynamicScenarioLoading && !dynamicScenarios.length && !dynamicScenarioError && <p className="py-8 text-center text-xs text-slate-400">Chưa có danh sách tình huống. Hãy cấu hình ít nhất một API key AI trên Render.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dynamicScenarios.map((scenario: any) => (
                <article key={scenario.id} className="p-4 rounded-2xl bg-[#172941]/70 border border-[#1f3554] space-y-2">
                  <div className="flex items-start justify-between gap-2"><h4 className="text-sm font-bold text-white">{scenario.title}</h4><span className="text-[9px] rounded-full px-2 py-1 border border-cyan-500/25 text-cyan-200 whitespace-nowrap">AI cập nhật</span></div>
                  <p className="text-xs text-slate-300 leading-relaxed">{scenario.summary}</p>
                  {Array.isArray(scenario.signs) && <ul className="space-y-1 text-xs text-slate-400">{scenario.signs.slice(0, 4).map((sign: string, i: number) => <li key={`${scenario.id}-${i}`}>• {sign}</li>)}</ul>}
                  {scenario.exampleMessage && <button onClick={() => { setShowScenariosModal(false); setMessageText(scenario.exampleMessage); setScanMode('message_scam'); setMessagePrivacyConsent(false); }} className="text-[10px] text-[#55DDF2] font-semibold hover:underline">Dùng ví dụ này để phân tích →</button>}
                </article>
              ))}
            </div>
            {dynamicSources.length > 0 && <div className="border-t border-white/5 pt-4"><h4 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">Nguồn web</h4><div className="flex flex-wrap gap-x-4 gap-y-2">{dynamicSources.slice(0, 8).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#a9d8f0] hover:underline">{source.title || source.url} ↗</a>)}</div></div>}
            <p className="text-[10px] leading-relaxed text-slate-500">Tình huống AI tổng hợp cần được kiểm chứng. Những tình huống “dự báo” là giả định phòng ngừa, không phải bằng chứng một vụ việc đã xảy ra.</p>
            <div className="pt-2 flex justify-end"><button onClick={() => setShowScenariosModal(false)} className="px-5 py-2.5 rounded-xl bg-[#55DDF2] text-[#101C32] font-bold text-xs hover:brightness-110 transition-all">Đóng</button></div>
          </div>
        </div>
      )}
    </div>
  );
};
