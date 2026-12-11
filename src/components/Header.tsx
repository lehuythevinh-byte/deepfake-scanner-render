import React, { useState } from 'react';
import { ActiveTab, AuthUser } from '../types';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '../lib/siteConfig';
import {
  BookOpen, LogIn, LogOut, Menu, MessageSquareText, PlayCircle, ScanSearch, Shield,
  ShieldCheck, X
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

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ElementType }> = [
  { id: 'scanner', label: 'Ảnh / video', icon: ScanSearch },
  { id: 'message-checker', label: 'Tin nhắn', icon: MessageSquareText },
  { id: 'academy', label: 'Kiến thức', icon: BookOpen },
  { id: 'simulator', label: 'Thực hành', icon: PlayCircle },
  { id: 'emergency', label: 'Trợ giúp', icon: ShieldCheck },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  currentUser = null,
  authLoading = false,
  onLogout,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const go = (tab: ActiveTab) => {
    onTabChange(tab);
    setMobileOpen(false);
  };
  const isAdmin = currentUser?.role === 'admin';
  const accent = siteConfig.accentColor || '#55DDF2';

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#07111f]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={() => go('home')} className="flex min-w-0 items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-200/30 bg-cyan-200/10 text-cyan-100">
            <Shield className="h-5 w-5" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-extrabold tracking-[0.12em] text-white sm:text-base">{siteConfig.siteName || 'DEEPFAKE SCANNER'}</span>
            <span className="mt-1 block truncate text-[9px] font-semibold tracking-[0.2em]" style={{ color: accent }}>{siteConfig.brandSubtitle || 'AN TOÀN SỐ CHO HỌC SINH THCS'}</span>
          </span>
        </button>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={selected ? 'page' : undefined}
                className={'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ' + (selected ? 'bg-cyan-200/10 text-cyan-100' : 'text-slate-300 hover:bg-white/5 hover:text-white')}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {authLoading ? (
            <span className="text-xs text-slate-500">Đang tải…</span>
          ) : currentUser ? (
            <>
              {isAdmin && (
                <button type="button" onClick={() => go('account')} className="inline-flex items-center gap-2 rounded-lg border border-cyan-200/25 bg-cyan-200/10 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-200/15">
                  <ShieldCheck className="h-4 w-4" /> Quản trị
                </button>
              )}
              <span className="hidden max-w-36 truncate text-xs text-slate-400 lg:block">{currentUser.displayName || currentUser.email}</span>
              <button type="button" onClick={onLogout} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white">
                <LogOut className="h-4 w-4" /> Đăng xuất
              </button>
            </>
          ) : (
            <button type="button" onClick={() => go('login')} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-200/30 hover:text-white">
              <LogIn className="h-4 w-4" /> Dành cho giáo viên
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={mobileOpen}
          className="rounded-lg p-2 text-slate-200 hover:bg-white/10 md:hidden"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#07111f] px-4 py-3 md:hidden">
          <nav className="mx-auto grid max-w-7xl grid-cols-2 gap-2" aria-label="Điều hướng trên điện thoại">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={activeTab === id ? 'page' : undefined}
                className={'flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ' + (activeTab === id ? 'bg-cyan-200/10 text-cyan-100' : 'bg-white/5 text-slate-300')}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </nav>
          <div className="mx-auto mt-3 flex max-w-7xl flex-wrap gap-2 border-t border-white/10 pt-3">
            {authLoading ? (
              <span className="px-2 py-2 text-xs text-slate-500">Đang tải tài khoản…</span>
            ) : currentUser ? (
              <>
                {isAdmin && <button type="button" onClick={() => go('account')} className="rounded-lg border border-cyan-200/25 px-3 py-2 text-xs font-semibold text-cyan-100">Quản trị</button>}
                <button type="button" onClick={() => { setMobileOpen(false); onLogout?.(); }} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5">
                  Đăng xuất
                </button>
              </>
            ) : (
              <button type="button" onClick={() => go('login')} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5">
                Dành cho giáo viên
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
