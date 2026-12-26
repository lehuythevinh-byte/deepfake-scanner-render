import React, { useEffect, useRef, useState } from 'react';
import { ActiveTab, AuthUser } from '../types';
import { isMarketingTab } from '../lib/routes';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import {
  ShieldCheck, Menu, X, UserRound, LogOut, ChevronDown,
  Search, Bot, Clock, CheckSquare, Gamepad2, AlertTriangle, Link2, BookOpen,
} from 'lucide-react';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  aiConfigured: boolean | null;
  currentUser?: AuthUser | null;
  authLoading?: boolean;
  onLogout?: () => void;
  siteConfig?: SiteConfig;
}

const MORE = [
  { id: 'evidence-lab' as ActiveTab, label: 'Evidence Lab', icon: CheckSquare },
  { id: 'simulator' as ActiveTab, label: 'Tình huống an toàn', icon: Gamepad2 },
  { id: 'emergency' as ActiveTab, label: 'Ứng phó khẩn cấp', icon: AlertTriangle },
];

const Brand: React.FC<{ onClick: () => void; siteConfig?: SiteConfig }> = ({ onClick, siteConfig = DEFAULT_SITE_CONFIG }) => (
  <button onClick={onClick} className="df-brand-lockup flex min-w-0 items-center gap-3 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-lg">
    <span className="df-brand-mark relative w-10 h-10 rounded-2xl border border-cyan-300/30 bg-gradient-to-br from-blue-500/20 to-[#0b1426] flex items-center justify-center text-cyan-200 shrink-0">
      <ShieldCheck className="w-5 h-5" />
    </span>
    <span className="min-w-0 leading-tight">
      <span className="block truncate font-extrabold text-sm sm:text-base tracking-[0.09em] text-white">{siteConfig.siteName}</span>
      <span className="block truncate text-[9px] sm:text-[10px] font-semibold tracking-[0.18em]" style={{ color: siteConfig.accentColor }}>{siteConfig.brandSubtitle}</span>
    </span>
  </button>
);

export const Header: React.FC<HeaderProps> = ({
  activeTab, onTabChange, aiConfigured, currentUser = null, authLoading = false,
  onLogout, siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const inApp = currentUser !== null && !isMarketingTab(activeTab) && activeTab !== 'login' && activeTab !== 'register';

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (tab: ActiveTab) => {
    onTabChange(tab);
    setMobileOpen(false);
    setMoreOpen(false);
  };
  const shell = 'df-site-header sticky top-0 z-50 border-b border-white/[0.08] bg-[#07111F]/90 backdrop-blur-xl';
  const linkCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${active ? 'border-cyan-300/25 bg-cyan-300/[.09] text-cyan-100' : 'border-transparent text-slate-300 hover:border-white/10 hover:bg-white/[.045] hover:text-white'}`;
  const mobileLinkCls = (active: boolean) =>
    `flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${active ? 'bg-cyan-300/[.09] text-cyan-100' : 'text-slate-300 hover:bg-white/[.05] hover:text-white'}`;

  if (!inApp) {
    const publicNav = [
      { label: 'Quét AI', action: () => go('scanner'), active: activeTab === 'scanner', icon: Search },
      { label: 'Báo cáo & lịch sử', action: () => go('history'), active: activeTab === 'history', icon: Clock },
      { label: 'SafeBot', action: () => go('safebot'), active: activeTab === 'safebot', icon: Bot },
      { label: 'Tài khoản', action: () => go('account'), active: activeTab === 'account', icon: UserRound },
    ];
    return (
      <header className={shell}>
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Brand onClick={() => go('home')} siteConfig={siteConfig} />
          <nav className="hidden xl:flex items-center gap-1" aria-label="Điều hướng chính">
            {publicNav.slice(0, 1).map(({ label, action, active, icon: Icon }) => (
              <button key={label} onClick={action} aria-current={active ? 'page' : undefined} className={linkCls(active)}>
                <Icon className="h-3.5 w-3.5" />{label}
              </button>
            ))}
            <a href="/link-scanner.html" className={linkCls(false)}><Link2 className="h-3.5 w-3.5" />Kiểm tra liên kết</a>
            {publicNav.slice(1).map(({ label, action, active, icon: Icon }) => (
              <button key={label} onClick={action} aria-current={active ? 'page' : undefined} className={linkCls(active)}>
                <Icon className="h-3.5 w-3.5" />{label}
              </button>
            ))}
            <a href="/safety-guide" className={linkCls(activeTab === 'safety-guide')}><BookOpen className="h-3.5 w-3.5" />Hướng dẫn</a>
          </nav>
          <div className="hidden xl:flex items-center gap-2">
            {authLoading ? null : currentUser ? (
              <button onClick={() => go('app')} className="rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-extrabold text-[#07111F] transition hover:bg-cyan-200">Mở ứng dụng</button>
            ) : (
              <>
                <button onClick={() => go('login')} className="rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05] hover:text-white">Đăng nhập</button>
                <button onClick={() => go('register')} className="rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-extrabold text-[#07111F] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-200">Tạo tài khoản</button>
              </>
            )}
          </div>
          <button onClick={() => setMobileOpen((open) => !open)} className="xl:hidden rounded-xl border border-white/10 p-2.5 text-slate-200 hover:bg-white/[.05]" aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={mobileOpen}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="xl:hidden border-t border-white/[.08] bg-[#07111F] px-4 py-3">
            <div className="mx-auto max-w-7xl space-y-1">
              <button onClick={() => go('scanner')} className={mobileLinkCls(activeTab === 'scanner')}><Search className="h-4 w-4" />Quét AI</button>
              <a href="/link-scanner.html" onClick={() => setMobileOpen(false)} className={mobileLinkCls(false)}><Link2 className="h-4 w-4" />Kiểm tra liên kết</a>
              <button onClick={() => go('history')} className={mobileLinkCls(activeTab === 'history')}><Clock className="h-4 w-4" />Báo cáo & lịch sử</button>
              <button onClick={() => go('safebot')} className={mobileLinkCls(activeTab === 'safebot')}><Bot className="h-4 w-4" />SafeBot</button>
              <a href="/safety-guide" onClick={() => setMobileOpen(false)} className={mobileLinkCls(activeTab === 'safety-guide')}><BookOpen className="h-4 w-4" />Hướng dẫn</a>
              <button onClick={() => go('account')} className={mobileLinkCls(activeTab === 'account')}><UserRound className="h-4 w-4" />Tài khoản</button>
              <div className="mt-3 flex gap-2 border-t border-white/[.08] pt-3">
                {authLoading ? null : currentUser ? (
                  <button onClick={() => go('app')} className="flex-1 rounded-xl bg-cyan-300 px-4 py-3 text-xs font-extrabold text-[#07111F]">Mở ứng dụng</button>
                ) : (
                  <>
                    <button onClick={() => go('login')} className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-slate-200">Đăng nhập</button>
                    <button onClick={() => go('register')} className="flex-1 rounded-xl bg-cyan-300 px-4 py-3 text-xs font-extrabold text-[#07111F]">Tạo tài khoản</button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    );
  }

  const isAdmin = currentUser?.role === 'admin';
  return (
    <header className={shell}>
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Brand onClick={() => go('app')} siteConfig={siteConfig} />
        <nav className="hidden xl:flex items-center gap-1" aria-label="Điều hướng ứng dụng">
          <button onClick={() => go('scanner')} aria-current={activeTab === 'scanner' ? 'page' : undefined} className={linkCls(activeTab === 'scanner')}><Search className="h-3.5 w-3.5" />Quét AI</button>
          <a href="/link-scanner.html" className={linkCls(false)}><Link2 className="h-3.5 w-3.5" />Kiểm tra liên kết</a>
          <button onClick={() => go('history')} aria-current={activeTab === 'history' ? 'page' : undefined} className={linkCls(activeTab === 'history')}><Clock className="h-3.5 w-3.5" />Báo cáo & lịch sử</button>
          <button onClick={() => go('safebot')} aria-current={activeTab === 'safebot' ? 'page' : undefined} className={linkCls(activeTab === 'safebot')}><Bot className="h-3.5 w-3.5" />SafeBot</button>
          <a href="/safety-guide" className={linkCls(activeTab === 'safety-guide')}><BookOpen className="h-3.5 w-3.5" />Hướng dẫn</a>
          <div className="relative" ref={moreRef}>
            <button onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} aria-haspopup="menu" className={linkCls(MORE.some((item) => item.id === activeTab))}>Thêm <ChevronDown className="h-3.5 w-3.5" /></button>
            {moreOpen && (
              <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-[#0b1728] p-1.5 shadow-2xl">
                {MORE.map(({ id, label, icon: Icon }) => (
                  <button key={id} role="menuitem" onClick={() => go(id)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-200 hover:bg-white/[.05]">
                    <Icon className="h-4 w-4 text-slate-400" />{label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>
        <div className="hidden xl:flex items-center gap-2">
          <span title={aiConfigured === true ? 'API AI đã được cấu hình; từng yêu cầu vẫn có thể thất bại riêng' : aiConfigured === false ? 'API AI chưa cấu hình hoặc health check không thành công' : 'Đang kiểm tra cấu hình API'} className="df-header-api-state">
            <span className={`h-1.5 w-1.5 rounded-full ${aiConfigured === true ? 'bg-emerald-400' : aiConfigured === false ? 'bg-amber-400' : 'bg-slate-400'}`} />
            {aiConfigured === true ? 'API CONFIGURED' : aiConfigured === false ? 'CHECK SETUP' : 'CHECKING'}
          </span>
          <button onClick={() => go('account')} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${activeTab === 'account' || activeTab === 'admin' ? 'border-cyan-300/30 bg-cyan-300/[.08] text-cyan-100' : 'border-white/10 text-slate-200 hover:bg-white/[.05]'}`}>
            {isAdmin ? <ShieldCheck className="h-4 w-4 text-emerald-400" /> : <UserRound className="h-4 w-4" />}{isAdmin ? 'Quản trị' : 'Tài khoản'}
          </button>
          <button onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05] hover:text-white"><LogOut className="h-4 w-4" />Đăng xuất</button>
        </div>
        <button onClick={() => setMobileOpen((open) => !open)} className="xl:hidden rounded-xl border border-white/10 p-2.5 text-slate-200 hover:bg-white/[.05]" aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={mobileOpen}>
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {mobileOpen && (
        <div className="xl:hidden max-h-[80dvh] overflow-y-auto border-t border-white/[.08] bg-[#07111F] px-4 py-3">
          <div className="mx-auto max-w-7xl space-y-1">
            <button onClick={() => go('scanner')} className={mobileLinkCls(activeTab === 'scanner')}><Search className="h-4 w-4" />Quét AI</button>
            <a href="/link-scanner.html" onClick={() => setMobileOpen(false)} className={mobileLinkCls(false)}><Link2 className="h-4 w-4" />Kiểm tra liên kết</a>
            <button onClick={() => go('history')} className={mobileLinkCls(activeTab === 'history')}><Clock className="h-4 w-4" />Báo cáo & lịch sử</button>
            <button onClick={() => go('safebot')} className={mobileLinkCls(activeTab === 'safebot')}><Bot className="h-4 w-4" />SafeBot</button>
            <a href="/safety-guide" onClick={() => setMobileOpen(false)} className={mobileLinkCls(activeTab === 'safety-guide')}><BookOpen className="h-4 w-4" />Hướng dẫn</a>
            <div className="border-t border-white/[.08] pt-2 mt-2">
              <p className="px-3 pb-1 text-[9px] font-bold tracking-[.18em] text-slate-500 uppercase">Công cụ bổ sung</p>
              {MORE.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => go(id)} className={mobileLinkCls(activeTab === id)}><Icon className="h-4 w-4" />{label}</button>
              ))}
            </div>
            <div className="mt-3 flex gap-2 border-t border-white/[.08] pt-3">
              <button onClick={() => go('account')} className="flex-1 rounded-xl border border-white/10 px-3 py-3 text-xs font-semibold text-slate-200">
                {isAdmin ? 'Quản trị & tài khoản' : 'Tài khoản'}
              </button>
              <button onClick={() => { setMobileOpen(false); onLogout?.(); }} className="flex-1 rounded-xl bg-white/[.05] px-3 py-3 text-xs font-semibold text-slate-200 hover:bg-white/10">Đăng xuất</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
