import React, { useCallback, useEffect, useState } from 'react';
import { Activity, BarChart3, Eye, Globe2, RefreshCw, Repeat2, ScanSearch, Users } from 'lucide-react';

type DailyMetric = {
  date: string;
  activeUsers: number;
  pageViews: number;
  scanStarted: number;
  scanCompleted: number;
  scanFailed: number;
};
type AnalyticsData = {
  days: number;
  generatedAt: string;
  summary: {
    activeVisitors: number;
    returningVisitors: number;
    newVisitors: number;
    returningRate: number;
    pageViews: number;
    scanStarted: number;
    scanCompleted: number;
    scanFailed: number;
    scanSuccessRate: number;
  };
  daily: DailyMetric[];
  sources: { source: string; visitors: number }[];
  scanModes: { scanMode: string; started: number; completed: number; failed: number }[];
};

const numberFormat = new Intl.NumberFormat('vi-VN');
const sourceNames: Record<string, string> = {
  direct: 'Truy cập trực tiếp', google: 'Google Search', bing: 'Bing', yahoo: 'Yahoo',
  duckduckgo: 'DuckDuckGo', facebook: 'Facebook', instagram: 'Instagram',
  tiktok: 'TikTok', youtube: 'YouTube', zalo: 'Zalo', linkedin: 'LinkedIn',
};
const modeNames: Record<string, string> = {
  image: 'Ảnh', video_frame: 'Video', message_scam: 'Tin nhắn / lừa đảo',
};
const dateLabel = (value: string) => new Date(value + 'T00:00:00').toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

export const AnalyticsAdminPanel: React.FC = () => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/analytics?days=' + days, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || 'Không tải được dữ liệu Analytics.');
      setData(payload as AnalyticsData);
    } catch (err: any) {
      setError(err?.message || 'Không thể kết nối Analytics.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const maxDaily = Math.max(1, ...(data?.daily || []).map((item) => item.activeUsers));
  const maxSource = Math.max(1, ...(data?.sources || []).map((item) => item.visitors));
  const maxScan = Math.max(1, ...(data?.scanModes || []).map((item) => item.started));
  const labelEvery = days <= 7 ? 1 : days <= 30 ? 5 : 15;
  const todayDau = data?.daily[data.daily.length - 1]?.activeUsers || 0;

  return (
    <section className="rounded-2xl border border-[#55DDF2]/25 bg-[#0f1e32] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-[#243956] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-white text-lg flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#55DDF2]" /> Analytics & Traffic
          </h2>
          <p className="text-xs text-slate-400 mt-1">DAU, nguồn truy cập, lượt quét và tỷ lệ quay lại · Chỉ dành cho admin.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[#35506d] p-1 bg-[#0b1728]">
            {[7, 30, 90].map((value) => (
              <button key={value} type="button" onClick={() => setDays(value)}
                className={'px-3 py-1.5 text-xs rounded-md ' + (days === value ? 'bg-[#55DDF2] text-[#08121f] font-bold' : 'text-slate-300 hover:bg-white/5')}>
                {value} ngày
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void load()} disabled={loading}
            aria-label="Làm mới Analytics"
            className="inline-flex items-center justify-center rounded-lg border border-[#35506d] p-2 text-slate-200 hover:bg-[#172941] disabled:opacity-50">
            <RefreshCw className={'w-4 h-4 ' + (loading ? 'animate-spin' : '')} />
          </button>
        </div>
      </div>

      {error && <div className="m-4 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}
      {!data && loading && <div className="p-8 text-center text-sm text-slate-400">Đang tải Analytics…</div>}
      {data && (
        <div className="p-4 sm:p-5 space-y-5">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[
              { label: 'DAU hôm nay', value: numberFormat.format(todayDau), detail: 'Khách duy nhất trong ngày', icon: Users },
              { label: 'Khách duy nhất', value: numberFormat.format(data.summary.activeVisitors), detail: 'Trong ' + days + ' ngày', icon: Eye },
              { label: 'Lượt xem trang', value: numberFormat.format(data.summary.pageViews), detail: 'Tổng lượt xem được ghi nhận', icon: Globe2 },
              { label: 'Tỷ lệ quay lại', value: data.summary.returningRate.toFixed(1) + '%', detail: numberFormat.format(data.summary.returningVisitors) + ' khách quay lại', icon: Repeat2 },
            ].map((item) => {
              const Icon = item.icon;
              return <div key={item.label} className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400"><span>{item.label}</span><Icon className="w-4 h-4 text-[#55DDF2]" /></div>
                <div className="mt-2 text-2xl font-extrabold text-white tabular-nums">{item.value}</div>
                <div className="mt-1 text-[11px] text-slate-500">{item.detail}</div>
              </div>;
            })}
          </div>

          <div className="grid xl:grid-cols-[1.35fr_1fr] gap-4">
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div><h3 className="font-semibold text-white flex items-center gap-2"><Activity className="w-4 h-4 text-[#55DDF2]" /> Người dùng hoạt động mỗi ngày</h3><p className="text-xs text-slate-500 mt-1">DAU · múi giờ Việt Nam</p></div>
                <span className="text-xs text-slate-400">{days} ngày</span>
              </div>
              <div className="h-36 flex items-end gap-1 overflow-x-auto pb-1">
                {data.daily.map((item, index) => (
                  <div key={item.date} className="h-full min-w-[5px] flex-1 flex flex-col items-center justify-end gap-1"
                    title={dateLabel(item.date) + ': ' + item.activeUsers + ' khách'}>
                    <div className="w-full rounded-t-sm bg-[#37c8e6]/80 hover:bg-[#72e2f6]"
                      style={{ height: Math.max(3, item.activeUsers / maxDaily * 108) + 'px' }} />
                    {index % labelEvery === 0 || index === data.daily.length - 1
                      ? <span className="text-[9px] text-slate-500 whitespace-nowrap">{dateLabel(item.date)}</span>
                      : <span className="text-[9px] text-transparent">.</span>}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <h3 className="font-semibold text-white flex items-center gap-2"><Globe2 className="w-4 h-4 text-[#55DDF2]" /> Nguồn truy cập</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">Nguồn đầu tiên của mỗi khách trong kỳ.</p>
              {data.sources.length === 0 ? <p className="text-sm text-slate-500">Chưa có dữ liệu nguồn truy cập.</p> : <div className="space-y-3">
                {data.sources.map((item) => <div key={item.source} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs"><span className="text-slate-300 truncate">{sourceNames[item.source] || item.source}</span><strong className="text-white tabular-nums">{numberFormat.format(item.visitors)}</strong></div>
                  <div className="h-1.5 rounded-full bg-[#0b1728] overflow-hidden"><div className="h-full rounded-full bg-[#55DDF2]" style={{ width: (item.visitors / maxSource * 100) + '%' }} /></div>
                </div>)}
              </div>}
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <div className="text-xs text-slate-400 flex items-center gap-2"><ScanSearch className="w-4 h-4 text-[#55DDF2]" /> Bắt đầu quét</div>
              <div className="mt-2 text-2xl font-bold text-white tabular-nums">{numberFormat.format(data.summary.scanStarted)}</div>
            </div>
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <div className="text-xs text-slate-400 flex items-center gap-2"><Activity className="w-4 h-4 text-emerald-300" /> Quét hoàn tất</div>
              <div className="mt-2 text-2xl font-bold text-white tabular-nums">{numberFormat.format(data.summary.scanCompleted)}</div>
              <p className="text-xs text-slate-500 mt-1">Tỷ lệ thành công {data.summary.scanSuccessRate.toFixed(1)}%</p>
            </div>
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <div className="text-xs text-slate-400 flex items-center gap-2"><Activity className="w-4 h-4 text-rose-300" /> Quét thất bại</div>
              <div className="mt-2 text-2xl font-bold text-white tabular-nums">{numberFormat.format(data.summary.scanFailed)}</div>
            </div>
          </div>

          <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
            <h3 className="font-semibold text-white mb-3">Hiệu quả theo loại quét</h3>
            {data.scanModes.length === 0 ? <p className="text-sm text-slate-500">Chưa có lượt quét trong kỳ.</p> : <div className="space-y-3">
              {data.scanModes.map((item) => <div key={item.scanMode} className="grid grid-cols-[minmax(100px,1fr)_2fr_auto] gap-3 items-center">
                <span className="text-sm text-slate-300">{modeNames[item.scanMode] || item.scanMode}</span>
                <div className="h-2 rounded-full bg-[#0b1728] overflow-hidden"><div className="h-full rounded-full bg-[#55DDF2]" style={{ width: (item.started / maxScan * 100) + '%' }} /></div>
                <span className="text-xs text-slate-300 tabular-nums">{numberFormat.format(item.completed)} / {numberFormat.format(item.started)}</span>
              </div>)}
            </div>}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Dữ liệu bắt đầu từ khi bật Analytics. Hệ thống dùng cookie bên thứ nhất chứa mã ngẫu nhiên và chỉ lưu mã đã băm; không lưu địa chỉ IP, email, nội dung ảnh/video/tin nhắn, URL đầy đủ hoặc API key. Một người dùng nhiều trình duyệt/thiết bị có thể được tính thành nhiều khách.
          </p>
        </div>
      )}
    </section>
  );
};
