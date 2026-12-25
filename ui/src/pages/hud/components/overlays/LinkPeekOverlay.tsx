import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { translate } from '@/lib/i18n';
import { hudIpc } from '../../HudContext';

export interface LinkPeekOverlayProps {
   areaLeft: number;
   areaTop: number;
   areaW: number;
   areaH: number;
   linkPeekUrl: string | null;
   zh: boolean;
}

export const LinkPeekOverlay: React.FC<LinkPeekOverlayProps> = ({
   areaLeft,
   areaTop,
   areaW,
   areaH,
   linkPeekUrl,
   zh,
}) => {
   if (!linkPeekUrl) return null;

   const cardW = Math.min(
      Math.max(200, areaW - 32),
      Math.max(320, Math.min(960, Math.round(areaW * 0.78))),
   );
   const cardH = Math.min(
      Math.max(200, areaH - 32),
      Math.max(280, Math.min(680, Math.round(areaH * 0.78))),
   );
   const headerH = 40;
   const offX = Math.max(0, Math.floor((areaW - cardW) / 2));
   const offY = Math.max(0, Math.floor((areaH - cardH) / 2));
   const bodyH = Math.max(120, cardH - headerH);
   const bodyTop = areaTop + offY + headerH;
   const bodyLeft = areaLeft + offX;
   const topStripH = Math.max(headerH, offY + headerH);
   const botTop = bodyTop + bodyH;
   const botH = Math.max(0, areaTop + areaH - botTop);
   const leftW = Math.max(0, offX);
   const rightLeft = bodyLeft + cardW;
   const rightW = Math.max(0, areaLeft + areaW - rightLeft);
   const closePeek = () => hudIpc({ type: 'CLOSE_LINK_PEEK' });

   return (
      <>
         {/* Top dimmed backdrop + 40px Peek Card Header */}
         <div
            data-hud-region="passive"
            data-hud-radius="0"
            onMouseDown={closePeek}
            style={{
               left: `${areaLeft}px`,
               top: `${areaTop}px`,
               width: `${areaW}px`,
               height: `${topStripH}px`,
            }}
            className="fixed z-45 bg-black/48"
         >
            <div
               onMouseDown={(e) => e.stopPropagation()}
               style={{
                  left: `${offX}px`,
                  top: `${offY}px`,
                  width: `${cardW}px`,
                  height: `${headerH}px`,
               }}
               className="absolute flex items-center justify-between gap-2 rounded-t-(--r-lg) border border-b border-[var(--fnx-border-hover)] bg-(--fnx-panel) px-3 shadow-2xl"
            >
               <div className="flex min-w-0 flex-1 items-center gap-2">
                  <SiteEmblem url={linkPeekUrl} size="sm" bare />
                  <span className="truncate font-mono text-[11.5px] text-(--fnx-secondary)">
                     {linkPeekUrl}
                  </span>
               </div>
               <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => hudIpc({ type: 'PROMOTE_LINK_PEEK' })}
                  >
                     <ExternalLink className="h-3 w-3" />
                     <span>{translate(zh, 'hud.peek.open_in_tab')}</span>
                  </Button>
                  <button
                     type="button"
                     onClick={closePeek}
                     title={translate(zh, 'hud.peek.close')}
                     className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               </div>
            </div>
         </div>
         {leftW > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               onMouseDown={closePeek}
               style={{
                  left: `${areaLeft}px`,
                  top: `${bodyTop}px`,
                  width: `${leftW}px`,
                  height: `${bodyH}px`,
               }}
               className="fixed z-45 bg-black/48"
            >
               <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[var(--fnx-border-hover)]" />
            </div>
         )}
         {rightW > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               onMouseDown={closePeek}
               style={{
                  left: `${rightLeft}px`,
                  top: `${bodyTop}px`,
                  width: `${rightW}px`,
                  height: `${bodyH}px`,
               }}
               className="fixed z-45 bg-black/48"
            >
               <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[var(--fnx-border-hover)]" />
            </div>
         )}
         {botH > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               onMouseDown={closePeek}
               style={{
                  left: `${areaLeft}px`,
                  top: `${botTop}px`,
                  width: `${areaW}px`,
                  height: `${botH}px`,
               }}
               className="fixed z-45 bg-black/48"
            >
               <div
                  style={{
                     left: `${offX}px`,
                     width: `${cardW}px`,
                  }}
                  className="pointer-events-none absolute top-0 h-px bg-[var(--fnx-border-hover)]"
               />
            </div>
         )}
      </>
   );
};
