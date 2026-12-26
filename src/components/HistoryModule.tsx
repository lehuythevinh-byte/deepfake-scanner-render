import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ActiveTab, AuthUser } from '../types';

interface ScanItem {
  id: string;
  scanMode: string;
  engine: string;
  model: string | null;
  durationMs: number;
  createdAt: string;
  reportId: string;
  status: string;
  riskLevel: string;
  summaryLabel: string;
  fileName: string;
  forensicsReport?: any;
}

interface HistoryModuleProps {
  user: AuthUser | null;
  onTabChange: (tab: ActiveTab) => void;
}

export const HistoryModule: React.FC<HistoryModuleProps> = ({ user, onTabChange }) => {
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedScan, setSelectedScan] = useState<ScanItem | null>(null);
  const [shareItems, setShareItems] = useState<Array<{
    id: string; digest: string; createdAt: string; expiresAt: string; revokedAt: string | null;
    lastAccessedAt: string | null; accessCount: number; status: 'active' | 'expired' | 'revoked';
  }>>([]);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareExpiresDays, setShareExpiresDays] = useState<1 | 7 | 30>(7);
  const [newShareUrl, setNewShareUrl] = useState('');
  const [newShareQrSvg, setNewShareQrSvg] = useState('');
  const [newShareDigest, setNewShareDigest] = useState('');
  const historyRequestIdRef = useRef(0);
  const shareRequestIdRef = useRef(0);
  const selectedReportIdRef = useRef<string | null>(null);
  selectedReportIdRef.current = selectedScan?.reportId || null;

  const fetchHistory = useCallback(async () => {
    const requestId = ++historyRequestIdRef.current;
    if (!user) {
      setScans([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const modeParam = selectedMode !== 'all' ? `?mode=${encodeURIComponent(selectedMode)}` : '';
      const res = await fetch(`/api/auth/scans${modeParam}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Không thể tải lịch sử quét');
      }
      if (requestId !== historyRequestIdRef.current) return;
      setScans(Array.isArray(data.scans) ? data.scans : []);
    } catch (err: any) {
      if (requestId === historyRequestIdRef.current) setError(err.message || 'Không thể tải lịch sử quét.');
    } finally {
      if (requestId === historyRequestIdRef.current) setLoading(false);
    }
  }, [user, selectedMode]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const loadReportShares = useCallback(async (reportId: string) => {
    if (!reportId || selectedReportIdRef.current !== reportId) return;
    const requestId = ++shareRequestIdRef.current;
    setShareLoading(true);
    setShareError('');
    try {
      const response = await fetch('/api/reports/' + encodeURIComponent(reportId) + '/shares', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || 'Không tải được liên kết chia sẻ.');
      if (requestId !== shareRequestIdRef.current || selectedReportIdRef.current !== reportId) return;
      setShareItems(Array.isArray(data.shares) ? data.shares : []);
    } catch (error: any) {
      if (requestId === shareRequestIdRef.current && selectedReportIdRef.current === reportId) {
        setShareItems([]);
        setShareError(error?.message || 'Không tải được liên kết chia sẻ.');
      }
    } finally {
      if (requestId === shareRequestIdRef.current) setShareLoading(false);
    }
  }, []);

  useEffect(() => {
    shareRequestIdRef.current += 1;
    setShareItems([]);
    setShareBusy(false);
    setNewShareUrl('');
    setNewShareQrSvg('');
    setNewShareDigest('');
    setShareError('');
    if (selectedScan?.reportId && selectedScan.forensicsReport) {
      void loadReportShares(selectedScan.reportId);
    } else {
      setShareLoading(false);
    }
  }, [selectedScan?.id, selectedScan?.reportId, selectedScan?.forensicsReport, loadReportShares]);

  const handleOpenPrintableReport = () => {
    if (!selectedScan?.reportId) return;
    const url = '/api/reports/' + encodeURIComponent(selectedScan.reportId) + '/print';
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCreateReportShare = async () => {
    const reportId = selectedScan?.reportId;
    if (!reportId) return;
    setShareBusy(true);
    setShareError('');
    setNewShareUrl('');
    setNewShareQrSvg('');
    setNewShareDigest('');
    try {
      const response = await fetch('/api/reports/' + encodeURIComponent(reportId) + '/shares', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresInDays: shareExpiresDays }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || !data.share?.shareUrl || !data.share?.qrSvg) {
        throw new Error(data.message || 'Không tạo được liên kết chia sẻ.');
      }
      if (selectedReportIdRef.current !== reportId) return;
      setNewShareUrl(String(data.share.shareUrl));
      setNewShareQrSvg(String(data.share.qrSvg));
      setNewShareDigest(String(data.share.digest || ''));
      await loadReportShares(reportId);
    } catch (error: any) {
      if (selectedReportIdRef.current === reportId) setShareError(error?.message || 'Không tạo được liên kết chia sẻ.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!newShareUrl) return;
    try {
      await navigator.clipboard.writeText(newShareUrl);
      alert('Đã sao chép liên kết. Hãy chỉ gửi cho người cần xem báo cáo.');
    } catch {
      setShareError('Trình duyệt không cho phép sao chép tự động. Hãy chọn và sao chép liên kết hiển thị.');
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    const reportId = selectedScan?.reportId;
    if (!reportId || !confirm('Thu hồi liên kết này? Người đang giữ liên kết sẽ không mở được báo cáo nữa.')) return;
    setShareBusy(true);
    setShareError('');
    try {
      const response = await fetch('/api/reports/shares/' + encodeURIComponent(shareId), {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || 'Không thể thu hồi liên kết.');
      if (selectedReportIdRef.current !== reportId) return;
      await loadReportShares(reportId);
      if (newShareUrl) {
        setNewShareUrl('');
        setNewShareQrSvg('');
        setNewShareDigest('');
      }
    } catch (error: any) {
      if (selectedReportIdRef.current === reportId) setShareError(error?.message || 'Không thể thu hồi liên kết.');
    } finally {
      setShareBusy(false);
    }
  };


  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bản ghi lịch sử quét này?')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/auth/scans/${id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Lỗi khi xóa');
      }
      setScans((prev) => prev.filter((s) => s.id !== id));
      if (selectedScan?.id === id) setSelectedScan(null);
    } catch (err: any) {
      alert(err.message || 'Không thể xóa bản ghi.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    if (scans.length === 0) return;
    const headers = ['Mã lượt quét', 'Chế độ quét', 'Tệp / Liên kết', 'Động cơ', 'Mô hình', 'Mức độ rủi ro', 'Thời gian xử lý (ms)', 'Thời điểm'];
    const rows = scans.map((s) => [
      s.reportId,
      s.scanMode,
      s.fileName,
      s.engine,
      s.model || 'N/A',
      s.riskLevel,
      s.durationMs,
      new Date(s.createdAt).toLocaleString('vi-VN'),
    ]);
    const csvContent = '\uFEFF' + [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scan_history_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredScans = scans.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.reportId.toLowerCase().includes(q) ||
      s.fileName.toLowerCase().includes(q) ||
      s.summaryLabel.toLowerCase().includes(q)
    );
  });

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case 'image':
        return 'Ảnh thị giác';
      case 'video_frame':
        return 'Khung hình video';
      case 'social_post':
        return 'Bài đăng MXH';
      case 'message_scam':
        return 'Tin nhắn lừa đảo';
      case 'link_scan':
        return 'Quét liên kết';
      case 'audio':
        return 'Âm thanh';
      case 'document':
        return 'Tệp đã phân tích';
      default:
        return mode;
    }
  };

  const getRiskBadge = (level: string) => {
    switch (level) {
      case 'dangerous':
      case 'suspicious':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30">
            Đáng ngờ / Nguy cơ
          </span>
        );
      case 'safe':
      case 'no_obvious_anomalies':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            Chưa thấy bất thường
          </span>
        );
      case 'inconclusive':
      case 'insufficient_data':
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            Cần đối chiếu thêm
          </span>
        );
    }
  };

  if (!user) {
    return (
      <div className="df-module-page df-history-empty max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 mx-auto">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-white">Yêu Cầu Đăng Nhập Để Xem Lịch Sử</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Lịch sử quét được bảo vệ nghiêm ngặt theo tài khoản cá nhân và chỉ người dùng sở hữu mới có quyền truy cập.
        </p>
        <button
          onClick={() => {
            onTabChange('history'); // router sends signed-out users to /login?next=/app/history
          }}
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
        >
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  return (
    <div className="df-module-page df-history-page max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-300 border border-blue-500/20 mb-2">
            NHẬT KÝ KIỂM TRA AN TOÀN SỐ
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Lịch sử quét của bạn</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Chỉ lưu trữ siêu dữ liệu kỹ thuật và mã lượt quét. Không lưu trữ ảnh hoặc video riêng tư của bạn.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchHistory}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
          >
            <svg className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Làm mới
          </button>
          <button
            onClick={handleExportCsv}
            disabled={scans.length === 0}
            className="px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Xuất CSV
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#142036] p-3 rounded-2xl border border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'image', label: 'Ảnh' },
            { id: 'video_frame', label: 'Video' },
            { id: 'social_post', label: 'Bài đăng' },
            { id: 'message_scam', label: 'Tin nhắn' },
            { id: 'link_scan', label: 'Liên kết' },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => setSelectedMode(mode.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition whitespace-nowrap cursor-pointer ${
                selectedMode === mode.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo mã hoặc tên tệp..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#0d1626] border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <svg className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* History List Table / Cards */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 text-sm">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Đang tải lịch sử quét...
        </div>
      ) : filteredScans.length === 0 ? (
        <div className="p-12 bg-[#142036] rounded-2xl border border-slate-800 text-center space-y-3">
          <div className="text-slate-500 text-sm">Chưa có bản ghi quét nào phù hợp tiêu chí.</div>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => onTabChange('scanner')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              Quét ảnh / video ngay
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredScans.map((scan) => (
            <div
              key={scan.id}
              className="p-4 bg-[#142036] hover:bg-[#17253e] rounded-xl border border-slate-800 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-blue-400">{scan.reportId}</span>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 px-2 py-0.5 rounded bg-slate-800">
                    {getModeLabel(scan.scanMode)}
                  </span>
                  {getRiskBadge(scan.riskLevel)}
                </div>
                <div className="text-sm font-semibold text-white truncate max-w-md">
                  {scan.fileName}
                </div>
                {scan.summaryLabel && (
                  <p className="text-xs text-slate-400 line-clamp-1">{scan.summaryLabel}</p>
                )}
                <div className="text-[11px] text-slate-500 flex items-center gap-3">
                  <span>{new Date(scan.createdAt).toLocaleString('vi-VN')}</span>
                  <span>•</span>
                  <span>Thời gian: {scan.durationMs}ms</span>
                  <span>•</span>
                  <span>Động cơ: {scan.engine} {scan.model ? `(${scan.model})` : ''}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedScan(scan)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                >
                  Chi tiết
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(scan.id)}
                  disabled={deletingId === scan.id}
                  className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition disabled:opacity-50 cursor-pointer"
                  title="Xóa bản ghi"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedScan && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#142036] border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Chi tiết lượt quét</h3>
              <button
                onClick={() => setSelectedScan(null)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 bg-[#0d1626] rounded-xl border border-slate-800 space-y-1">
                <div className="text-slate-400 text-[10px] uppercase">Mã lượt quét</div>
                <div className="font-mono text-sm font-bold text-blue-400">{selectedScan.reportId}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-[#0d1626] rounded-xl border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Chế độ</div>
                  <div className="font-semibold text-white mt-0.5">{getModeLabel(selectedScan.scanMode)}</div>
                </div>
                <div className="p-2.5 bg-[#0d1626] rounded-xl border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Trạng thái rủi ro</div>
                  <div className="font-semibold text-white mt-0.5">{selectedScan.riskLevel}</div>
                </div>
              </div>
              <div className="p-2.5 bg-[#0d1626] rounded-xl border border-slate-800">
                <div className="text-slate-400 text-[10px]">Tệp / Địa chỉ đối tượng</div>
                <div className="font-semibold text-white mt-0.5 break-all">{selectedScan.fileName}</div>
              </div>
              {selectedScan.summaryLabel && (
                <div className="p-2.5 bg-[#0d1626] rounded-xl border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Nhận định tóm tắt</div>
                  <div className="text-slate-200 mt-0.5 leading-relaxed">{selectedScan.summaryLabel}</div>
                </div>
              )}
              {selectedScan.forensicsReport?.providerComparison && (
                <div className="p-3 bg-[#0d1626] rounded-xl border border-cyan-500/20 space-y-2">
                  <div className="text-cyan-200 text-[10px] uppercase font-bold">Đối chiếu đa AI đã lưu</div>
                  <div className="text-white font-semibold">{selectedScan.forensicsReport.providerComparison?.label || 'Đã lưu báo cáo giám định đa AI'}</div>
                  <div className="text-slate-300 text-[11px]">Sightengine: {selectedScan.forensicsReport.providerComparison?.sightengine?.status || 'không có dữ liệu'}</div>
                  <div className="text-slate-300 text-[11px]">Claude: {selectedScan.forensicsReport.providerComparison?.claude?.model || selectedScan.forensicsReport.modelUsed || 'không có dữ liệu'}</div>
                  {Array.isArray(selectedScan.forensicsReport.videoEvidence?.sightengineFrames) && (
                    <div className="text-slate-300 text-[11px]">Đã lưu {selectedScan.forensicsReport.videoEvidence.sightengineFrames.length} khung hình có điểm số từ video.</div>
                  )}
                </div>
              )}
              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-800">
                Thời điểm ghi nhận: {new Date(selectedScan.createdAt).toLocaleString('vi-VN')} ({selectedScan.durationMs}ms)
              </div>
              {selectedScan.forensicsReport && (
                <section className="rounded-xl border border-cyan-400/20 bg-[#0a1a2b] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-white">Xuất báo cáo & chia sẻ an toàn</h4>
                      <p className="mt-1 text-[10px] text-slate-400">Bản xuất đã lọc thông tin nhận diện, không đính kèm ảnh/video gốc hoặc OCR thô.</p>
                    </div>
                    <span className="text-[9px] rounded-full border border-emerald-300/20 bg-emerald-300/5 px-2 py-1 text-emerald-200">Riêng tư mặc định</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenPrintableReport}
                    className="w-full rounded-lg border border-cyan-300/25 bg-cyan-300/10 px-3 py-2.5 text-[11px] font-bold text-cyan-100 hover:bg-cyan-300/15"
                  >
                    Mở bản in A4 · dùng “Lưu thành PDF”
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[10px] text-slate-400" htmlFor="report-share-expiry">Thời hạn liên kết</label>
                    <select
                      id="report-share-expiry"
                      value={shareExpiresDays}
                      onChange={(event) => setShareExpiresDays(Number(event.target.value) as 1 | 7 | 30)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#101c2d] px-3 py-2 text-[11px] text-white"
                    >
                      <option value={1}>1 ngày</option>
                      <option value={7}>7 ngày</option>
                      <option value={30}>30 ngày</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleCreateReportShare()}
                      disabled={shareBusy}
                      className="rounded-lg bg-cyan-300 px-3 py-2 text-[11px] font-bold text-[#102033] hover:bg-cyan-200 disabled:opacity-50"
                    >
                      {shareBusy ? 'Đang xử lý…' : 'Tạo link + QR'}
                    </button>
                  </div>
                  {shareError && <p role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/5 p-2 text-[10px] text-rose-200">{shareError}</p>}
                  {newShareUrl && (
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 rounded-xl border border-cyan-300/20 bg-cyan-300/[.04] p-3">
                      <div className="min-w-0 space-y-2">
                        <p className="text-[10px] font-bold text-cyan-100">Liên kết mới · chỉ hiển thị URL một lần</p>
                        <input
                          readOnly
                          value={newShareUrl}
                          aria-label="Liên kết chia sẻ báo cáo"
                          onFocus={(event) => event.currentTarget.select()}
                          className="w-full rounded-lg border border-slate-700 bg-[#081524] px-2 py-2 text-[10px] text-white"
                        />
                        <button type="button" onClick={() => void handleCopyShareUrl()} className="rounded-lg border border-cyan-300/25 px-3 py-1.5 text-[10px] font-semibold text-cyan-100">Sao chép link</button>
                        {newShareDigest && <p className="break-all font-mono text-[8px] leading-relaxed text-slate-500">SHA-256: {newShareDigest}</p>}
                        <p className="text-[9px] leading-relaxed text-slate-500">Mất URL thì không thể khôi phục từ máy chủ vì token chỉ lưu dưới dạng hash. Hãy thu hồi link cũ và tạo link mới.</p>
                      </div>
                      {newShareQrSvg && (
                        <img
                          alt="Mã QR mở báo cáo chia sẻ"
                          src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(newShareQrSvg)}
                          className="mx-auto h-36 w-36 rounded-lg bg-white p-2"
                          width={144}
                          height={144}
                        />
                      )}
                    </div>
                  )}
                  <div className="space-y-2 border-t border-slate-800 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-slate-200">Liên kết đã cấp</p>
                      <button type="button" onClick={() => void loadReportShares(selectedScan.reportId)} disabled={shareLoading || shareBusy} className="text-[9px] text-cyan-200 disabled:opacity-50">{shareLoading ? 'Đang tải…' : 'Làm mới'}</button>
                    </div>
                    {shareLoading && <p className="text-[10px] text-slate-500">Đang tải trạng thái chia sẻ…</p>}
                    {!shareLoading && shareItems.length === 0 && <p className="text-[10px] text-slate-500">Chưa có liên kết chia sẻ nào.</p>}
                    {shareItems.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1726] p-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[9px] text-slate-300">Share #{item.id}</span>
                            <span className={'rounded-full px-2 py-0.5 text-[8px] font-bold ' + (item.status === 'active' ? 'bg-emerald-300/10 text-emerald-200' : item.status === 'expired' ? 'bg-amber-300/10 text-amber-200' : 'bg-rose-300/10 text-rose-200')}>
                              {item.status === 'active' ? 'Đang hiệu lực' : item.status === 'expired' ? 'Đã hết hạn' : 'Đã thu hồi'}
                            </span>
                          </div>
                          <p className="text-[9px] text-slate-500">Hết hạn: {new Date(item.expiresAt).toLocaleString('vi-VN')} · Lượt mở/kiểm tra: {item.accessCount}</p>
                          <p className="break-all font-mono text-[8px] text-slate-600">SHA-256: {item.digest}</p>
                        </div>
                        {item.status === 'active' && (
                          <button type="button" disabled={shareBusy} onClick={() => void handleRevokeShare(item.id)} className="rounded-lg border border-rose-300/20 px-2.5 py-1.5 text-[9px] font-semibold text-rose-200 disabled:opacity-50">Thu hồi</button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`Lượt quét an toàn số: ${selectedScan.reportId} - ${selectedScan.fileName}`);
                  alert('Đã sao chép mã lượt quét!');
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Sao chép mã
              </button>
              <button
                type="button"
                onClick={() => setSelectedScan(null)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
