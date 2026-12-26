import React, { useEffect, useState } from 'react';
import { Activity, Database, Eye, ShieldCheck } from 'lucide-react';

interface HealthSnapshot {
  status?: string;
  aiConfigured?: boolean;
  aiProvider?: string;
  aiModel?: string;
  databaseConfigured?: boolean;
  sightengineConfigured?: boolean;
  resembleConfigured?: boolean;
  dualEngineReady?: boolean;
}

type ConfigState = 'configured' | 'not_configured' | 'unknown';

function toConfigState(value: unknown): ConfigState {
  return typeof value === 'boolean' ? (value ? 'configured' : 'not_configured') : 'unknown';
}

const stateLabel: Record<ConfigState, string> = {
  configured: 'Đã cấu hình',
  not_configured: 'Chưa cấu hình',
  unknown: 'Chưa xác định',
};

export const TrustSecuritySection: React.FC = () => {
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { method: 'GET', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('HEALTH_UNAVAILABLE');
        const payload = await response.json();
        if (!payload || typeof payload !== 'object') throw new Error('INVALID_HEALTH_RESPONSE');
        setHealth(payload as HealthSnapshot);
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const rows = [
    { label: 'Claude / Anthropic', state: toConfigState(health?.aiConfigured), detail: health?.aiModel || health?.aiProvider || 'Chưa có thông tin model' },
    { label: 'Sightengine', state: toConfigState(health?.sightengineConfigured), detail: 'Phân tích tín hiệu ảnh và video' },
    { label: 'Resemble Detect', state: toConfigState(health?.resembleConfigured), detail: 'Bộ phân tích âm thanh chuyên dụng' },
    { label: 'Phân tích song song Claude + Sightengine', state: toConfigState(health?.dualEngineReady), detail: 'Hai lớp phân tích được cấu hình song song' },
    { label: 'Cơ sở dữ liệu', state: toConfigState(health?.databaseConfigured), detail: 'Phục vụ tài khoản và lịch sử khi được bật' },
  ];

  return (
    <section className="df-trust-center mx-auto max-w-6xl px-4" aria-labelledby="df-trust-title">
      <div className="df-trust-heading">
        <div>
          <p className="df-route-eyebrow">TRUNG TÂM TIN CẬY & BẢO MẬT</p>
          <h2 id="df-trust-title">Minh bạch về cấu hình và giới hạn</h2>
          <p>Trạng thái được đọc từ health endpoint của máy chủ. Không hiển thị khóa API hoặc dữ liệu riêng tư.</p>
        </div>
        <span className={`df-trust-health ${health?.status === 'ok' ? 'is-ok' : failed ? 'is-unknown' : ''}`}>
          <Activity className="h-4 w-4" />
          {health?.status === 'ok' ? 'Máy chủ hoạt động bình thường' : failed ? 'Chưa lấy được trạng thái' : 'Đang kiểm tra'}
        </span>
      </div>
      <div className="df-trust-grid">
        {rows.map((row) => (
          <article key={row.label} className="df-trust-item">
            <div className="flex items-center justify-between gap-2">
              <span className="df-trust-item-icon"><ShieldCheck className="h-4 w-4" /></span>
              <span className={`df-trust-state state-${row.state}`}><i />{stateLabel[row.state]}</span>
            </div>
            <h3>{row.label}</h3>
            <p>{row.detail}</p>
          </article>
        ))}
      </div>
      <div className="df-trust-footnote">
        <Eye className="h-4 w-4 shrink-0 text-cyan-200" />
        <p>
          <strong>Quyền riêng tư:</strong> Tệp chỉ được gửi khi người dùng chủ động chọn và xác nhận. Lịch sử có thể lưu thông tin kỹ thuật và tóm tắt; tệp gốc không được đưa vào lịch sử quét. Công cụ kiểm tra danh tiếng liên kết không tự mở website, và dữ liệu URL nhạy cảm bị chặn trước khi gửi nguồn ngoài.
        <br /><strong>Giới hạn hiển thị:</strong> “Đã cấu hình” chỉ xác nhận máy chủ có cấu hình cho dịch vụ. Nó không chứng minh mọi yêu cầu tới nhà cung cấp đều thành công ở thời điểm quét. Lỗi, hết hạn mức hoặc kết quả thiếu dữ liệu phải được hiển thị riêng; không được xem là kết luận an toàn.
        </p>
      </div>
      {health?.databaseConfigured === true && (
        <div className="sr-only"><Database /> Cơ sở dữ liệu đã được cấu hình.</div>
      )}
    </section>
  );
};
