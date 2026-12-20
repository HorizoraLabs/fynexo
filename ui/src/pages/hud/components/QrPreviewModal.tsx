import React, { useEffect, useState } from 'react';
import { Smartphone, Terminal, X } from 'lucide-react';
import { Button } from '@/components/Primitives';
import { buildQrSvgPath } from '@/lib/qrcode';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../HudContext';

export const QrPreviewModal: React.FC = () => {
   const { activeTab, zh, lanIp, activeModal, setActiveModal, showToast } =
      useHud();
   const [useLanQr, setUseLanQr] = useState(true);

   useEffect(() => {
      if (activeModal === 'qr_code') {
         setUseLanQr(true);
         hudIpc({ type: 'GET_LAN_IP' });
      }
   }, [activeModal]);

   if (activeModal !== 'qr_code') return null;

   const rawUrl = activeTab?.url || '';
   let isLoopback = false;
   let lanUrl = rawUrl;
   let devPort = '';
   try {
      const u = new URL(rawUrl);
      const h = u.hostname.toLowerCase();
      if (
         (u.protocol === 'http:' || u.protocol === 'https:') &&
         (h === 'localhost' ||
            h === '127.0.0.1' ||
            h === '0.0.0.0' ||
            h === '[::1]' ||
            h === '::1' ||
            h.endsWith('.localhost'))
      ) {
         isLoopback = true;
         devPort = u.port || (u.protocol === 'https:' ? '443' : '80');
         if (lanIp) {
            u.hostname = lanIp;
            lanUrl = u.toString();
         }
      }
   } catch {
      // ignore non-standard URL
   }
   const effectiveUrl = isLoopback && lanIp && useLanQr ? lanUrl : rawUrl;
   const qrSvg = effectiveUrl ? buildQrSvgPath(effectiveUrl) : null;
   const adbCmd = devPort ? `adb reverse tcp:${devPort} tcp:${devPort}` : '';

   return (
      <div
         data-hud-region="overlay"
         data-hud-radius="14"
         onMouseDown={(e) => e.stopPropagation()}
         className="fnx-anim-modal fixed top-[76px] left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 space-y-3 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl"
      >
         <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[14px] font-semibold">
               <Smartphone className="h-4 w-4 text-(--fnx-accent)" />
               <span>
                  {isLoopback
                     ? translate(zh, 'hud.overlays.phone_dev_preview')
                     : translate(zh, 'hud.overlays.share_current_page')}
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

         {isLoopback && lanIp && (
            <div className="flex items-center gap-1 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-1 text-[11.5px]">
               <button
                  type="button"
                  onClick={() => setUseLanQr(true)}
                  className={`flex-1 cursor-pointer rounded-(--r-sm) px-2 py-1 font-medium transition-colors ${
                     useLanQr
                        ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                        : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                  }`}
               >
                  {translate(zh, 'hud.overlays.qr_lan_mode', {
                     v0: lanIp,
                  })}
               </button>
               <button
                  type="button"
                  onClick={() => setUseLanQr(false)}
                  className={`flex-1 cursor-pointer rounded-(--r-sm) px-2 py-1 font-medium transition-colors ${
                     !useLanQr
                        ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                        : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                  }`}
               >
                  localhost
               </button>
            </div>
         )}

         {qrSvg ? (
            <div className="flex flex-col items-center gap-2 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-surface) p-3.5">
               <div className="rounded-lg bg-white p-2.5 shadow-sm">
                  <svg
                     viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
                     className="h-44 w-44"
                     shapeRendering="crispEdges"
                     aria-label="QR Code"
                  >
                     <rect
                        width={qrSvg.size}
                        height={qrSvg.size}
                        fill="#ffffff"
                     />
                     <path d={qrSvg.path} fill="#111111" />
                  </svg>
               </div>
               <div className="w-full break-all text-center font-mono text-[11.5px] text-(--fnx-secondary)">
                  {effectiveUrl}
               </div>
               {isLoopback && (
                  <div className="text-center text-[11px] text-(--fnx-muted)">
                     {lanIp && useLanQr
                        ? translate(zh, 'hud.overlays.qr_lan_hint')
                        : translate(zh, 'hud.overlays.qr_usb_hint')}
                  </div>
               )}
            </div>
         ) : (
            <div className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-3">
               <div className="truncate text-[13px] font-medium text-(--fnx-fg)">
                  {activeTab?.title ||
                     translate(zh, 'hud.overlays.current_page')}
               </div>
               <div className="mt-1 break-all font-mono text-[11.5px] text-(--fnx-muted)">
                  {effectiveUrl}
               </div>
            </div>
         )}

         <div className="flex flex-wrap items-center justify-end gap-2">
            {isLoopback && adbCmd && (
               <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                     navigator.clipboard?.writeText(adbCmd).catch(() => {});
                     showToast(translate(zh, 'hud.overlays.copied_adb_cmd'));
                  }}
                  title={adbCmd}
               >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>adb reverse</span>
               </Button>
            )}
            <Button
               size="sm"
               onClick={() => {
                  if (effectiveUrl) {
                     hudIpc({
                        type: 'SEND_TAB_TO_CLOUD',
                        title: activeTab?.title || effectiveUrl,
                        url: effectiveUrl,
                     });
                     showToast(
                        translate(zh, 'hud.overlays.sent_tab_to_cloud_sync'),
                     );
                  }
                  setActiveModal(null);
               }}
            >
               {translate(zh, 'hud.overlays.send_to_devices')}
            </Button>
            <Button
               size="sm"
               variant="primary"
               onClick={() => {
                  if (effectiveUrl) {
                     navigator.clipboard
                        ?.writeText(effectiveUrl)
                        .catch(() => {});
                     showToast(translate(zh, 'hud.overlays.copied_link'));
                  }
                  setActiveModal(null);
               }}
            >
               {translate(zh, 'hud.overlays.copy_link')}
            </Button>
         </div>
      </div>
   );
};
