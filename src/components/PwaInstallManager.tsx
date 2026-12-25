import React, { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};
const standalone = () => window.matchMedia('(display-mode: standalone)').matches
  || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
const iosSafari = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);

const PwaInstallManager: React.FC = () => {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [update, setUpdate] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setInstalled(standalone());
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPromptEvent); };
    const installedEvent = () => { setInstalled(true); setPrompt(null); setIos(false); };
    const updateEvent = () => setUpdate(true);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installedEvent);
    window.addEventListener('dfs-pwa-update', updateEvent);
    if (!standalone() && iosSafari()) setIos(true);
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', installedEvent);
      window.removeEventListener('dfs-pwa-update', updateEvent);
    };
  }, []);
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => ({ outcome: 'dismissed' as const, platform: '' }));
    setPrompt(null);
    if (choice.outcome === 'accepted') setInstalled(true);
  };
  const applyUpdate = () => window.dispatchEvent(new Event('dfs-pwa-apply-update'));
  if (hidden || installed || (!prompt && !update && !ios)) return null;
  return <aside className="fixed bottom-4 right-4 z-[100] w-[min(25rem,calc(100vw-2rem))] rounded-2xl border border-cyan-300/25 bg-[#071426]/95 p-4 text-white shadow-2xl backdrop-blur-xl" aria-live="polite">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-300/10 text-cyan-200" aria-hidden="true">⬡</div>
      <div className="min-w-0 flex-1">
        {update ? <>
          <p className="text-sm font-bold">Có phiên bản mới</p>
          <p className="mt-1 text-xs text-slate-300">Cập nhật để dùng bản sửa lỗi mới. Trang sẽ tải lại sau khi áp dụng.</p>
          <button type="button" onClick={applyUpdate} className="mt-3 rounded-lg bg-cyan-300 px-3 py-2 text-xs font-bold text-slate-950">Cập nhật ứng dụng</button>
        </> : prompt ? <>
          <p className="text-sm font-bold">Cài Deepfake Scanner</p>
          <p className="mt-1 text-xs text-slate-300">Thêm ứng dụng vào màn hình chính để mở nhanh như một ứng dụng độc lập.</p>
          <button type="button" onClick={() => void install()} className="mt-3 rounded-lg bg-cyan-300 px-3 py-2 text-xs font-bold text-slate-950">Cài đặt ứng dụng</button>
        </> : <>
          <p className="text-sm font-bold">Thêm vào màn hình chính</p>
          <p className="mt-1 text-xs text-slate-300">Trên iPhone/iPad: chạm Chia sẻ trong Safari, sau đó chọn “Thêm vào Màn hình chính”.</p>
        </>}
      </div>
      <button type="button" aria-label="Đóng thông báo PWA" onClick={() => setHidden(true)} className="rounded-md px-2 py-1 text-slate-400 hover:bg-white/10">×</button>
    </div>
  </aside>;
};
export default PwaInstallManager;
