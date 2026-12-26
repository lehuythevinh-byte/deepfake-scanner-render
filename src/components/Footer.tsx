import React from 'react';
import { ArrowUpRight, BookOpen, Bot, History, Link2, ShieldCheck } from 'lucide-react';
import { ActiveTab } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';

interface FooterProps {
  onTabChange: (tab: ActiveTab) => void;
  signedIn?: boolean;
  siteConfig?: SiteConfig;
}

export const Footer: React.FC<FooterProps> = ({
  onTabChange,
  signedIn = false,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => (
  <footer className="df-site-footer mt-auto border-t text-xs text-slate-400">
    <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-7 gap-y-8 px-4 py-9 sm:px-6 md:grid-cols-4 md:py-11">
      <div className="col-span-2 space-y-3 md:col-span-1">
        <div className="flex items-center gap-2.5">
          <span className="df-footer-mark flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/20 bg-[#10243a] text-cyan-200">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <span className="font-bold tracking-[.055em] text-white">{siteConfig.siteName}</span>
        </div>
        <p className="max-w-xs text-[11px] leading-6 text-slate-400">
          Hỗ trợ kiểm chứng nội dung số bằng phân tích, bằng chứng và hướng dẫn rõ ràng.
        </p>
        <p className="text-[10px] text-slate-500">
          {signedIn ? 'Quản lý các lượt kiểm tra trong tài khoản của bạn.' : 'Kiểm chứng trước khi tin tưởng hoặc chia sẻ.'}
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold text-slate-100">Sản phẩm</h2>
        <button type="button" onClick={() => onTabChange('scanner')} className="df-footer-link flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" />Quét AI</button>
        <a href="/link-scanner.html" className="df-footer-link flex items-center gap-2"><Link2 className="h-3.5 w-3.5" />Kiểm tra liên kết</a>
        <button type="button" onClick={() => onTabChange('history')} className="df-footer-link flex items-center gap-2"><History className="h-3.5 w-3.5" />Lịch sử</button>
        <button type="button" onClick={() => onTabChange('safebot')} className="df-footer-link flex items-center gap-2"><Bot className="h-3.5 w-3.5" />SafeBot</button>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold text-slate-100">Hướng dẫn</h2>
        <button type="button" onClick={() => onTabChange('safety-guide')} className="df-footer-link flex items-center gap-2"><BookOpen className="h-3.5 w-3.5" />Cẩm nang an toàn số</button>
        <button type="button" onClick={() => onTabChange('features')} className="df-footer-link">Các công cụ hiện có</button>
        <button type="button" onClick={() => onTabChange('how-it-works')} className="df-footer-link">Cách hoạt động</button>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold text-slate-100">Quyền riêng tư & hỗ trợ</h2>
        <a href="/extension-privacy.html" className="df-footer-link">Chính sách quyền riêng tư</a>
        <button type="button" onClick={() => onTabChange('emergency')} className="df-footer-link">Kênh hỗ trợ khẩn cấp</button>
        <p className="pt-1 text-[10px] leading-5 text-slate-500">
          Kết quả AI chỉ mang tính hỗ trợ; hãy đối chiếu nguồn độc lập trước quyết định quan trọng.
        </p>
      </div>
    </div>

    <div className="border-t border-white/[.07]">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 py-4 text-[10px] text-slate-500 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
        <span>© 2026 {siteConfig.siteName}. All rights reserved.</span>
        <a href="/extension-privacy.html" className="inline-flex items-center gap-1 hover:text-cyan-200">
          Thông tin dữ liệu & bảo mật <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  </footer>
);
