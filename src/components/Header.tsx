import React, { useEffect, useRef, useState } from 'react';
import { ActiveTab, AuthUser } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import {
  BookOpen, Bot, ChevronDown, Gamepad2, History, Home, Link2,
  LogIn, LogOut, Menu, Search, ShieldCheck, UserRound, UserPlus, X,
  CheckSquare, AlertTriangle,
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

const Brand: React.FC<{ onClick: () => void; siteConfig?: SiteConfig }> = ({
  onClick,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="df-brand-lockup group flex min-w-0 items-center gap-2.5 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
    aria-label="Deepfake Scanner — về trang chủ"
  >
    <span className="df-brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-[#10243a] text-cyan-200">
      <ShieldCheck className="h-[19px] w-[19px]" />
    </span>
    <span className="min-w-0 leading-tight">
      <span className="block truncate text-[13px] font-extrabold tracking-[.075em] text-white sm:text-sm">{siteConfig.siteName}</span>
      <span className="block truncate text-[9px] font-medium tracking-[.12em] text-slate-400">{siteConfig.brandSubtitle}</span>
    </span>
  </button>
);

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  aiConfigured,
  currentUser = null,
  authLoading = false,
  onLogout,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const isAdmin = currentUser?.role === 'admin';
  const isLinkPage = typeof window !== 'undefined' && window.location.pathname === '/link-scanner.html';

  const mainNav: Array<{ id: ActiveTab; label: string; icon: React.ElementType }> = [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'scanner', label: 'Quét AI', icon: Search },
    { id: 'history', label: 'Lịch sử', icon: History },
    { id: 'safebot', label: 'SafeBot', icon: Bot },
  ];

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const go = (tab: ActiveTab) => {
    onTabChange(tab);
    setMobileOpen(false);
    setMoreOpen(false);
  };
  const navClass = (active: boolean) =>
    active ? 'df-nav-link is-active' : 'df-nav-link';
  const mobileClass = (active: boolean) =>
    active ? 'df-mobile-link is-active' : 'df-mobile-link';
  const apiLabel = aiConfigured === true
    ? 'Dịch vụ AI đã được cấu hình; từng lượt phân tích vẫn có thể gặp lỗi riêng.'
    : aiConfigured === false
      ? 'Chưa xác nhận được cấu hình dịch vụ AI.'
      : 'Đang kiểm tra cấu hình dịch vụ AI.';

  return (
    <header className="df-site-header sticky top-0 z-50 border-b border-white/10">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6">
        <Brand onClick={() => go('home')} siteConfig={siteConfig} />

        <nav className="df-primary-navigation hidden items-center gap-1 xl:flex" aria-label="Điều hướng ứng dụng">
          {mainNav.slice(0, 2).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={navClass(activeTab === id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
          <a
            href="/link-scanner.html"
            aria-current={isLinkPage ? 'page' : undefined}
            className={navClass(isLinkPage)}
          >
            <Link2 className="h-3.5 w-3.5" />
            Kiểm tra liên kết
          </a>
          {mainNav.slice(2).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={navClass(activeTab === id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
          <a
            href="/safety-guide"
            aria-current={activeTab === 'safety-guide' ? 'page' : undefined}
            className={navClass(activeTab === 'safety-guide')}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Hướng dẫn
          </a>

          {currentUser && (
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((open) => !open)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className={navClass(MORE.some((item) => item.id === activeTab))}
              >
                Khác <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {moreOpen && (
                <div className="df-header-menu absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-white/10 p-1.5 shadow-2xl" role="menu">
                  {MORE.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      onClick={() => go(id)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[.06] hover:text-white"
                    >
                      <Icon className="h-4 w-4 text-slate-400" />
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          {currentUser ? (
            <>
              <span className="df-header-status" title={apiLabel}>
                <span className={aiConfigured === true ? 'is-ready' : aiConfigured === false ? 'is-warning' : ''} />
                AI
              </span>
              <button
                type="button"
                onClick={() => go('account')}
                className={activeTab === 'account' || activeTab === 'admin' ? 'df-account-link is-active' : 'df-account-link'}
              >
                {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                {isAdmin ? 'Quản trị' : 'Tài khoản'}
              </button>
              <button type="button" onClick={onLogout} className="df-logout-link">
                <LogOut className="h-4 w-4" />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => go('login')} className="df-login-link">
                <LogIn className="h-4 w-4" />
                Đăng nhập
              </button>
              <button type="button" onClick={() => go('register')} className="df-register-link">
                <UserPlus className="h-4 w-4" />
                Tạo tài khoản
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          className="df-menu-toggle xl:hidden"
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={mobileOpen}
          aria-controls="df-mobile-navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div id="df-mobile-navigation" className="df-mobile-navigation xl:hidden">
          <nav className="mx-auto max-w-[1320px] space-y-1 px-4 py-3 sm:px-6" aria-label="Điều hướng trên điện thoại">
            {mainNav.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={activeTab === id ? 'page' : undefined}
                className={mobileClass(activeTab === id)}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
            <a
              href="/link-scanner.html"
              onClick={() => setMobileOpen(false)}
              aria-current={isLinkPage ? 'page' : undefined}
              className={mobileClass(isLinkPage)}
            >
              <Link2 className="h-4 w-4" />
              Kiểm tra liên kết
            </a>
            <a
              href="/safety-guide"
              onClick={() => setMobileOpen(false)}
              aria-current={activeTab === 'safety-guide' ? 'page' : undefined}
              className={mobileClass(activeTab === 'safety-guide')}
            >
              <BookOpen className="h-4 w-4" />
              Hướng dẫn
            </a>

            {currentUser && (
              <div className="mt-2 border-t border-white/10 pt-2">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500">Công cụ bổ sung</p>
                {MORE.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" onClick={() => go(id)} className={mobileClass(activeTab === id)}>
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 flex gap-2 border-t border-white/10 pt-3">
              {authLoading ? (
                <span className="px-3 py-2 text-xs text-slate-500" role="status">Đang kiểm tra tài khoản…</span>
              ) : currentUser ? (
                <>
                  <button type="button" onClick={() => go('account')} className="df-mobile-action flex-1">
                    {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                    {isAdmin ? 'Quản trị' : 'Tài khoản'}
                  </button>
                  <button type="button" onClick={() => { setMobileOpen(false); onLogout?.(); }} className="df-mobile-action is-muted flex-1">
                    <LogOut className="h-4 w-4" />Đăng xuất
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => go('login')} className="df-mobile-action flex-1">
                    <LogIn className="h-4 w-4" />Đăng nhập
                  </button>
                  <button type="button" onClick={() => go('register')} className="df-mobile-action is-primary flex-1">
                    <UserPlus className="h-4 w-4" />Tạo tài khoản
                  </button>
                </>
              )}
            </div>
            {currentUser && <p className="px-3 pt-2 text-[10px] text-slate-500">{apiLabel}</p>}
          </nav>
        </div>
      )}
    </header>
  );
};
