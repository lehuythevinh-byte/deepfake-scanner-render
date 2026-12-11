import React from 'react';
import { ActiveTab } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import { BookOpen, MessageSquareText, PhoneCall, ScanSearch, Shield, ShieldAlert } from 'lucide-react';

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
  <footer className="mt-12 border-t border-white/10 bg-[#07111f] text-slate-400">
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-200/10 text-cyan-100"><Shield className="h-4 w-4" /></span>
            <strong className="text-sm tracking-wide">{siteConfig.siteName || 'DEEPFAKE SCANNER'}</strong>
          </div>
          <p className="mt-3 max-w-sm text-xs leading-relaxed">
            Công cụ giáo dục giúp học sinh THCS nhận biết dấu hiệu deepfake, kiểm chứng thông tin và sử dụng Internet an toàn hơn.
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            {signedIn ? 'Phiên quản lý đã đăng nhập.' : 'Học sinh có thể dùng chức năng kiểm tra cơ bản mà không cần tạo tài khoản.'}
          </p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-200">Truy cập nhanh</h2>
          <div className="mt-3 flex flex-col items-start gap-2 text-xs">
            <button type="button" onClick={() => onTabChange('scanner')} className="inline-flex items-center gap-2 hover:text-white"><ScanSearch className="h-4 w-4" /> Kiểm tra ảnh và video</button>
            <button type="button" onClick={() => onTabChange('message-checker')} className="inline-flex items-center gap-2 hover:text-white"><MessageSquareText className="h-4 w-4" /> Kiểm tra tin nhắn</button>
            <button type="button" onClick={() => onTabChange('academy')} className="inline-flex items-center gap-2 hover:text-white"><BookOpen className="h-4 w-4" /> Kiến thức deepfake</button>
            <button type="button" onClick={() => onTabChange('emergency')} className="inline-flex items-center gap-2 hover:text-white"><PhoneCall className="h-4 w-4" /> Hướng dẫn tìm trợ giúp</button>
          </div>
        </div>

        <div>
          <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-cyan-200"><ShieldAlert className="h-4 w-4" /> An toàn và quyền riêng tư</h2>
          <p className="mt-3 text-xs leading-relaxed">
            Kết quả AI chỉ mang tính tham khảo, có thể nhận diện sai hoặc bỏ sót. Tệp được chuyển tới nhà cung cấp AI đã cấu hình để phân tích khi người dùng gửi yêu cầu.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-amber-100/80">
            Không tải lên hình ảnh riêng tư, giấy tờ cá nhân, nội dung nhạy cảm hoặc ảnh của người khác khi chưa được đồng ý.
          </p>
          <p className="mt-3 text-[11px] text-slate-500">Khi gặp tình huống khiến em lo lắng, hãy nói với cha mẹ, thầy cô hoặc người lớn đáng tin cậy. Tại Việt Nam có thể gọi Tổng đài bảo vệ trẻ em 111.</p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} {siteConfig.siteName || 'Deepfake Scanner'} · Giáo dục an toàn số cho học sinh THCS</span>
        <span>AI hỗ trợ kiểm tra · Con người quyết định sau khi kiểm chứng</span>
      </div>
    </div>
  </footer>
);
