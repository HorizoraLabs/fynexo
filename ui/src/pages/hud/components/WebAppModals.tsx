import React, { useEffect, useState } from 'react';
import { AppWindow, ExternalLink, MonitorDown, Trash2, X } from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../HudContext';

const APP_ICON_PALETTE: Array<[string, string]> = [
   ['#6366f1', '#4338ca'],
   ['#38bdf8', '#0284c7'],
   ['#34d399', '#059669'],
   ['#f472b6', '#db2777'],
   ['#fb923c', '#ea580c'],
   ['#a78bfa', '#7c3aed'],
];

function renderWebAppIconPng(name: string, url: string): string {
   try {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      let h = 0;
      const seed = url || name || 'app';
      for (let i = 0; i < seed.length; i++) {
         h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
      }
      const [c1, c2] = APP_ICON_PALETTE[Math.abs(h) % APP_ICON_PALETTE.length];
      const grad = ctx.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      const r = 16;
      const pad = 3;
      const w = 64 - pad * 2;
      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + w - r, pad);
      ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
      ctx.lineTo(pad + w, pad + w - r);
      ctx.quadraticCurveTo(pad + w, pad + w, pad + w - r, pad + w);
      ctx.lineTo(pad + r, pad + w);
      ctx.quadraticCurveTo(pad, pad + w, pad, pad + w - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const label = (name.trim() || formatHost(url) || 'A')
         .charAt(0)
         .toUpperCase();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 30px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 32, 34);
      return canvas.toDataURL('image/png');
   } catch {
      return '';
   }
}

export const WebAppModals: React.FC = () => {
   const { boot, activeTab, zh, activeModal, setActiveModal } = useHud();
   const [appNameDraft, setAppNameDraft] = useState('');
   const [appDesktopShortcut, setAppDesktopShortcut] = useState(true);
   const [appStartMenu, setAppStartMenu] = useState(true);
   const [appLaunchNow, setAppLaunchNow] = useState(true);

   const activeTabRef = React.useRef(activeTab);
   activeTabRef.current = activeTab;

   useEffect(() => {
      if (activeModal === 'install_app') {
         const cur = activeTabRef.current;
         const rawTitle = (cur?.title || '').trim();
         const hostFallback = formatHost(cur?.url || '');
         setAppNameDraft(
            rawTitle && rawTitle !== cur?.url
               ? rawTitle.slice(0, 48)
               : hostFallback || 'Web App',
         );
         setAppDesktopShortcut(true);
         setAppStartMenu(true);
         setAppLaunchNow(true);
      }
   }, [activeModal]);

   if (activeModal === 'install_app') {
      const targetUrl = activeTab?.url || '';
      const canInstall = /^https?:\/\//i.test(targetUrl);
      const submitInstall = () => {
         if (!canInstall) return;
         const finalName =
            appNameDraft.trim() || formatHost(targetUrl) || 'Web App';
         const iconPng = renderWebAppIconPng(finalName, targetUrl);
         hudIpc({
            type: 'INSTALL_WEB_APP',
            name: finalName,
            url: targetUrl,
            create_desktop: appDesktopShortcut,
            create_start_menu: appStartMenu,
            icon_png_b64: iconPng,
            launch_now: appLaunchNow,
         });
         setActiveModal(null);
      };
      return (
         <div
            data-hud-region="overlay"
            data-hud-radius="14"
            onMouseDown={(e) => e.stopPropagation()}
            className="fnx-anim-modal fixed top-[92px] left-1/2 z-50 w-[min(430px,calc(100vw-32px))] -translate-x-1/2 space-y-3.5 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl"
         >
            <div className="flex items-center justify-between text-[14px] font-semibold text-(--fnx-fg)">
               <span className="flex items-center gap-2">
                  <AppWindow className="h-4 w-4 text-(--fnx-accent)" />
                  <span>{translate(zh, 'hud.webapp.install_modal_title')}</span>
               </span>
               <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
               >
                  <X className="h-4 w-4" />
               </button>
            </div>

            {!canInstall ? (
               <div className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-3 text-[12px] text-(--fnx-muted)">
                  {translate(zh, 'hud.webapp.only_http_supported')}
               </div>
            ) : (
               <>
                  <div className="flex items-center gap-3 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-surface) p-3">
                     <SiteEmblem
                        url={targetUrl}
                        title={appNameDraft}
                        size="lg"
                     />
                     <div className="min-w-0 flex-1 space-y-1.5">
                        <Input
                           value={appNameDraft}
                           onChange={(e) => setAppNameDraft(e.target.value)}
                           onKeyDown={(e) => {
                              if (e.key === 'Enter') submitInstall();
                              else if (e.key === 'Escape') setActiveModal(null);
                           }}
                           placeholder={translate(
                              zh,
                              'hud.webapp.app_name_placeholder',
                           )}
                           autoFocus
                        />
                        <div className="truncate font-mono text-[11px] text-(--fnx-muted)">
                           {targetUrl}
                        </div>
                     </div>
                  </div>

                  <div className="space-y-1.5 text-[12px] text-(--fnx-secondary)">
                     <label className="flex cursor-pointer items-center gap-2">
                        <input
                           type="checkbox"
                           checked={appDesktopShortcut}
                           onChange={(e) =>
                              setAppDesktopShortcut(e.target.checked)
                           }
                           className="accent-(--fnx-accent)"
                        />
                        <span>
                           {translate(
                              zh,
                              'hud.webapp.create_desktop_shortcut',
                           )}
                        </span>
                     </label>
                     <label className="flex cursor-pointer items-center gap-2">
                        <input
                           type="checkbox"
                           checked={appStartMenu}
                           onChange={(e) => setAppStartMenu(e.target.checked)}
                           className="accent-(--fnx-accent)"
                        />
                        <span>
                           {translate(zh, 'hud.webapp.create_start_menu')}
                        </span>
                     </label>
                     <label className="flex cursor-pointer items-center gap-2">
                        <input
                           type="checkbox"
                           checked={appLaunchNow}
                           onChange={(e) => setAppLaunchNow(e.target.checked)}
                           className="accent-(--fnx-accent)"
                        />
                        <span>{translate(zh, 'hud.webapp.open_app_now')}</span>
                     </label>
                  </div>

                  <div className="text-[11px] text-(--fnx-muted)">
                     {translate(zh, 'hud.webapp.universal_pwa_hint')}
                  </div>
               </>
            )}

            <div className="flex justify-end gap-2">
               <Button size="sm" onClick={() => setActiveModal(null)}>
                  {translate(zh, 'hud.overlays.cancel')}
               </Button>
               {canInstall && (
                  <Button size="sm" variant="primary" onClick={submitInstall}>
                     {translate(zh, 'hud.webapp.install_btn')}
                  </Button>
               )}
            </div>
         </div>
      );
   }

   if (activeModal === 'web_apps') {
      const apps = boot.web_apps ?? [];
      const canInstallCur = /^https?:\/\//i.test(activeTab?.url || '');
      return (
         <div
            data-hud-region="overlay"
            data-hud-radius="14"
            onMouseDown={(e) => e.stopPropagation()}
            className="fnx-anim-modal fixed top-[84px] left-1/2 z-50 w-[min(480px,calc(100vw-32px))] -translate-x-1/2 space-y-3 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl"
         >
            <div className="flex items-center justify-between text-[14px] font-semibold text-(--fnx-fg)">
               <span className="flex items-center gap-2">
                  <AppWindow className="h-4 w-4 text-(--fnx-accent)" />
                  <span>{translate(zh, 'hud.webapp.installed_apps')}</span>
                  <span className="rounded-full bg-(--fnx-surface) px-2 py-0.5 font-mono text-[10.5px] text-(--fnx-muted)">
                     {apps.length}
                  </span>
               </span>
               <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
               >
                  <X className="h-4 w-4" />
               </button>
            </div>

            {apps.length === 0 ? (
               <div className="rounded-(--r-lg) border border-dashed border-(--fnx-border) bg-(--fnx-surface)/50 px-4 py-7 text-center text-[12px] text-(--fnx-muted)">
                  {translate(zh, 'hud.webapp.empty_list_hint')}
               </div>
            ) : (
               <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
                  {apps.map((app) => (
                     <div
                        key={app.id}
                        className="flex items-center justify-between gap-2.5 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-surface) px-3 py-2"
                     >
                        <button
                           type="button"
                           onClick={() => {
                              hudIpc({
                                 type: 'LAUNCH_WEB_APP',
                                 id: app.id,
                              });
                              setActiveModal(null);
                           }}
                           className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                        >
                           <SiteEmblem
                              url={app.url}
                              title={app.name}
                              size="sm"
                           />
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[12.5px] font-medium text-(--fnx-fg)">
                                 {app.name}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                 {app.origin}
                              </div>
                           </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                           <button
                              type="button"
                              onClick={() => {
                                 hudIpc({
                                    type: 'LAUNCH_WEB_APP',
                                    id: app.id,
                                 });
                                 setActiveModal(null);
                              }}
                              title={translate(zh, 'hud.webapp.launch_app')}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-accent) hover:bg-(--fnx-accent-bg)"
                           >
                              <ExternalLink className="h-3.5 w-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({
                                    type: 'RECREATE_WEB_APP_SHORTCUT',
                                    id: app.id,
                                 })
                              }
                              title={translate(
                                 zh,
                                 'hud.webapp.recreate_shortcuts',
                              )}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              <MonitorDown className="h-3.5 w-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({
                                    type: 'UNINSTALL_WEB_APP',
                                    id: app.id,
                                 })
                              }
                              title={translate(zh, 'hud.webapp.uninstall_app')}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-[#ef4444]/15 hover:text-[#f87171]"
                           >
                              <Trash2 className="h-3.5 w-3.5" />
                           </button>
                        </div>
                     </div>
                  ))}
               </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
               {canInstallCur ? (
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => setActiveModal('install_app')}
                  >
                     <AppWindow className="h-3.5 w-3.5" />
                     <span>
                        {translate(zh, 'hud.webapp.install_current_page')}
                     </span>
                  </Button>
               ) : (
                  <span />
               )}
               <Button size="sm" onClick={() => setActiveModal(null)}>
                  {translate(zh, 'hud.overlays.cancel')}
               </Button>
            </div>
         </div>
      );
   }

   return null;
};
