import React, { useEffect, useRef, useState } from 'react';
import {
   ArrowLeftRight,
   ExternalLink,
   PanelBottom,
   PanelRight,
   Terminal,
   Trash2,
   X,
} from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { formatHost } from '@/lib/ipc';
import { hudIpc, useHud } from '../../HudContext';
import {
   computeSplitGeometry,
   updateSplitTreeRatio,
   type SplitSashRect,
} from '../../splitLayout';
import { translate } from '@/lib/i18n';
import { ModalShell } from '../../ui/HudPrimitives';
import { CommandPaletteModal } from '../modals/CommandPaletteModal';
import { LinkPeekOverlay } from './LinkPeekOverlay';
import { QrPreviewModal } from '../modals/QrPreviewModal';
import { ResponsiveStage } from './ResponsiveStage';
import { WebAppModals } from '../modals/WebAppModals';

export const Overlays: React.FC = () => {
   const {
      config,
      styles,
      tabsState,
      activeTab,
      zh,
      isFullscreen,
      sidePanelOpen,
      activeModal,
      setActiveModal,
      splitTabId,
      splitTabs,
      splitTree,
      setSplitTreeLocal,
      devtoolsOpen,
      devtoolsDockSide,
      devtoolsRatio,
      setDevtoolsRatioLocal,
      responsiveState,
      setResponsiveStateLocal,
      linkPeekUrl,
      requestLayoutSync,
      showToast,
      pickScreenColor,
   } = useHud();

   const [, setViewportTick] = useState(0);
   useEffect(() => {
      if (
         !devtoolsOpen &&
         splitTabId <= 0 &&
         !responsiveState.active &&
         !linkPeekUrl
      )
         return;
      let rafId = 0;
      let lastSig = '';
      const measureAndBump = () => {
         rafId = 0;
         const sigParts = [`${window.innerWidth}x${window.innerHeight}`];
         document.querySelectorAll('[data-hud-chrome]').forEach((el) => {
            const r = el.getBoundingClientRect();
            sigParts.push(
               `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`,
            );
         });
         const sig = sigParts.join('|');
         if (sig !== lastSig) {
            lastSig = sig;
            setViewportTick((t) => t + 1);
         }
      };
      const scheduleBump = () => {
         if (rafId) return;
         rafId = requestAnimationFrame(measureAndBump);
      };
      window.addEventListener('resize', scheduleBump);
      const ro =
         typeof ResizeObserver !== 'undefined'
            ? new ResizeObserver(scheduleBump)
            : null;
      const observeChrome = () => {
         if (!ro) return;
         ro.disconnect();
         document
            .querySelectorAll('[data-hud-chrome]')
            .forEach((el) => ro.observe(el));
      };
      observeChrome();
      const rootEl = document.getElementById('root');
      const mo = rootEl
         ? new MutationObserver(() => {
              observeChrome();
              scheduleBump();
           })
         : null;
      if (rootEl && mo) {
         mo.observe(rootEl, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-hud-chrome'],
         });
      }
      scheduleBump();
      return () => {
         if (rafId) cancelAnimationFrame(rafId);
         window.removeEventListener('resize', scheduleBump);
         ro?.disconnect();
         mo?.disconnect();
      };
   }, [
      devtoolsOpen,
      splitTabId,
      responsiveState.active,
      linkPeekUrl,
      sidePanelOpen,
      styles,
      tabsState.active_id,
   ]);

   const [wsName, setWsName] = useState('');
   const [dontAskClose, setDontAskClose] = useState(false);
   const [clearRange, setClearRange] = useState('all');
   const [clearHist, setClearHist] = useState(true);
   const [clearSiteData, setClearSiteData] = useState(true);
   const inputRef = useRef<HTMLInputElement | null>(null);

   useEffect(() => {
      if (activeModal === 'confirm_close') {
         setDontAskClose(false);
      }
      if (
         activeModal &&
         activeModal !== 'command_palette' &&
         activeModal !== 'tab_search'
      ) {
         requestAnimationFrame(() => inputRef.current?.focus());
      }
   }, [activeModal]);

   return (
      <>
         {/* 1. Command Palette / Tab Search */}
         {(activeModal === 'command_palette' ||
            activeModal === 'tab_search') && (
            <CommandPaletteModal
               mode={activeModal}
               onClose={() => setActiveModal(null)}
            />
         )}

         {/* 2. Clear Browsing Data Modal */}
         {activeModal === 'clear_data' && (
            <ModalShell top={96} width="min(420px,calc(100vw-32px))" className="space-y-3.5">
               <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
                     <Trash2 className="h-4 w-4 text-[#f87171]" />
                     {translate(zh, 'hud.overlays.clear_browsing_data')}
                  </span>
                  <button
                     type="button"
                     onClick={() => setActiveModal(null)}
                     className="cursor-pointer text-(--fnx-muted)"
                  >
                     <X className="h-4 w-4" />
                  </button>
               </div>

               <div className="space-y-2 text-[12.5px]">
                  <label className="block text-(--fnx-secondary)">
                     {translate(zh, 'hud.overlays.time_range')}
                  </label>
                  <select
                     value={clearRange}
                     onChange={(e) => setClearRange(e.target.value)}
                     className="h-8.5 w-full rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 text-(--fnx-fg) outline-none"
                  >
                     <option value="1h">
                        {translate(zh, 'hud.overlays.last_hour')}
                     </option>
                     <option value="24h">
                        {translate(zh, 'hud.overlays.last_24_hours')}
                     </option>
                     <option value="7d">
                        {translate(zh, 'hud.overlays.last_7_days')}
                     </option>
                     <option value="all">{translate(zh, 'hud.overlays.all_time')}</option>
                  </select>

                  <label className="flex cursor-pointer items-center gap-2 pt-1">
                     <input
                        type="checkbox"
                        checked={clearHist}
                        onChange={(e) => setClearHist(e.target.checked)}
                     />
                     <span>
                        {translate(zh, 'hud.overlays.browsing_search_history')}
                     </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                     <input
                        type="checkbox"
                        checked={clearSiteData}
                        onChange={(e) => setClearSiteData(e.target.checked)}
                     />
                     <span>
                        {translate(zh, 'hud.overlays.cookies_and_site_cache')}
                     </span>
                  </label>
               </div>

               <div className="flex justify-end gap-2 pt-1">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {translate(zh, 'hud.overlays.cancel')}
                  </Button>
                  <Button
                     size="sm"
                     variant="danger"
                     onClick={() => {
                        hudIpc({
                           type: 'CLEAR_BROWSING_DATA',
                           range: clearRange,
                           history: clearHist,
                           cookies: clearSiteData,
                           cache: clearSiteData,
                        });
                        setActiveModal(null);
                        showToast(
                           translate(zh, 'hud.overlays.cleared_selected_browsing_data'),
                        );
                     }}
                  >
                     {translate(zh, 'hud.overlays.clear_data')}
                  </Button>
               </div>
            </ModalShell>
         )}

         {/* 3. Confirm Close Multi-Tab Window */}
         {activeModal === 'confirm_close' && (
            <ModalShell top={120} width="min(390px,calc(100vw-32px))" className="space-y-3">
               <div className="text-[14px] font-semibold">
                  {tabsState.tabs.length <= 1
                     ? translate(zh, 'hud.overlays.close_window_with_one_tab')
                     : translate(zh, 'hud.overlays.close_window_with_open_tabs', {
                          v0: tabsState.tabs.length,
                       })}
               </div>
               <p className="text-[12.5px] text-(--fnx-secondary)">
                  {translate(zh, 'hud.overlays.your_session_can_be_restored_on_next_launc')}
               </p>
               <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] text-(--fnx-secondary) select-none">
                  <input
                     type="checkbox"
                     checked={dontAskClose}
                     onChange={(e) => setDontAskClose(e.target.checked)}
                     className="accent-(--fnx-accent)"
                  />
                  <span>
                     {translate(zh, 'hud.overlays.dont_show_close_prompt_again')}
                  </span>
               </label>
               <div className="flex justify-end gap-2 pt-0.5">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {translate(zh, 'hud.overlays.cancel')}
                  </Button>
                  <Button
                     size="sm"
                     variant="danger"
                     onClick={() => {
                        setActiveModal(null);
                        hudIpc({
                           type: 'WINDOW_CLOSE',
                           disable_confirm: dontAskClose,
                        });
                     }}
                  >
                     {translate(zh, 'hud.overlays.close_window')}
                  </Button>
               </div>
            </ModalShell>
         )}

         {/* 4. Save Workspace Prompt */}
         {activeModal === 'save_workspace' && (
            <ModalShell top={120} width="min(380px,calc(100vw-32px))" className="space-y-3">
               <div className="text-[14px] font-semibold">
                  {translate(zh, 'hud.overlays.save_workspace_snapshot')}
               </div>
               <Input
                  ref={inputRef}
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  onKeyDown={(e) => {
                     if (e.key === 'Enter' && wsName.trim()) {
                        hudIpc({ type: 'SAVE_WORKSPACE', name: wsName.trim() });
                        setWsName('');
                        setActiveModal(null);
                        showToast(translate(zh, 'hud.overlays.workspace_saved'));
                     }
                  }}
                  placeholder={
                     translate(zh, 'hud.overlays.workspace_name')
                  }
               />
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {translate(zh, 'hud.overlays.cancel')}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     disabled={!wsName.trim()}
                     onClick={() => {
                        hudIpc({ type: 'SAVE_WORKSPACE', name: wsName.trim() });
                        setWsName('');
                        setActiveModal(null);
                        showToast(translate(zh, 'hud.overlays.workspace_saved'));
                     }}
                  >
                     {translate(zh, 'hud.overlays.save')}
                  </Button>
               </div>
            </ModalShell>
         )}

         {/* 5. Share / Phone QR Preview & Universal Web App Modals */}
         <QrPreviewModal />
         <WebAppModals />

         {/* 6. Dual-WebView Split Divider, Link Peek Card, Responsive Design Stage & 7. Docked Native DevTools Bar/Divider */}
         {(splitTabId > 0 || devtoolsOpen || Boolean(linkPeekUrl) || (responsiveState.active && !isFullscreen)) &&
            (() => {
               const vw = window.innerWidth || 1280;
               const vh = window.innerHeight || 720;
               const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
               const dockBottom =
                  String(topbar.dock_position || 'top').toLowerCase() ===
                  'bottom';
               const autoHide = Boolean(topbar.auto_hide);
               const vertSide = String(
                  topbar.vertical_side || 'left',
               ).toLowerCase();
               const vertAutoExpand = Boolean(topbar.vertical_auto_expand);
               const spSideLeft =
                  String(config.side_panel_side || 'right').toLowerCase() ===
                  'left';
               const tbEl = document.querySelector(
                  '[data-hud-chrome="topbar"]',
               );
               const vertEl = document.querySelector(
                  '[data-hud-chrome="vertical"]',
               );
               const spEl = document.querySelector(
                  '[data-hud-chrome="sidepanel"]',
               );
               const tbRect = tbEl ? tbEl.getBoundingClientRect() : null;
               const vertRect = vertEl ? vertEl.getBoundingClientRect() : null;
               const spRect = spEl ? spEl.getBoundingClientRect() : null;
               const vertInsetW = vertRect
                  ? vertAutoExpand
                     ? Math.min(52, vertRect.width)
                     : vertRect.width
                  : 0;
               const spLeftW = spRect && spSideLeft ? spRect.width : 0;
               const spRightW = spRect && !spSideLeft ? spRect.width : 0;

               const frameEl = !isFullscreen
                  ? document.querySelector<HTMLElement>(
                       '[data-fnx="viewport-frame"]',
                    )
                  : null;
               const frameRect = frameEl
                  ? frameEl.getBoundingClientRect()
                  : null;

               const areaTop = frameRect
                  ? Math.round(frameRect.top)
                  : isFullscreen || dockBottom || autoHide
                    ? 0
                    : tbRect
                      ? tbRect.top + tbRect.height
                      : 0;
               const areaLeft = frameRect
                  ? Math.round(frameRect.left)
                  : isFullscreen
                    ? 0
                    : (vertSide === 'right' ? 0 : vertInsetW) + spLeftW;
               const areaRight = frameRect
                  ? Math.max(0, Math.round(vw - frameRect.right))
                  : isFullscreen
                    ? 0
                    : (vertSide === 'right' ? vertInsetW : 0) + spRightW;
               const areaBottom = frameRect
                  ? Math.max(0, Math.round(vh - frameRect.bottom))
                  : isFullscreen || !dockBottom || autoHide
                    ? 0
                    : tbRect
                      ? tbRect.height
                      : 0;
               const areaW = Math.max(200, vw - areaLeft - areaRight);
               const areaH = Math.max(160, vh - areaTop - areaBottom);

               const dtGap = 4;
               const dtHeaderH = 28;
               const dtRatio = Math.max(0.2, Math.min(0.72, devtoolsRatio));
               let pageW = areaW;
               let pageH = areaH;
               let dtW = 0;
               let dtH = 0;

               if (devtoolsOpen && !isFullscreen) {
                  if (devtoolsDockSide === 'bottom') {
                     dtH =
                        areaH <= 180 + 160 + dtGap
                           ? Math.max(
                                dtHeaderH + 1,
                                Math.min(
                                   areaH - dtHeaderH - dtGap - 60,
                                   Math.max(140, Math.round(areaH * 0.45)),
                                ),
                             )
                           : Math.round(
                                Math.max(
                                   180,
                                   Math.min(
                                      areaH - 160 - dtGap,
                                      areaH * dtRatio,
                                   ),
                                ),
                             );
                     pageH = Math.max(1, areaH - dtH - dtGap);
                  } else {
                     dtW =
                        areaW <= 260 + 220 + dtGap
                           ? Math.max(
                                120,
                                Math.min(
                                   areaW - dtGap - 80,
                                   Math.max(180, Math.round(areaW * 0.45)),
                                ),
                             )
                           : Math.round(
                                Math.max(
                                   260,
                                   Math.min(
                                      areaW - 220 - dtGap,
                                      areaW * dtRatio,
                                   ),
                                ),
                             );
                     pageW = Math.max(1, areaW - dtW - dtGap);
                  }
               }

               const activeHost = formatHost(activeTab?.url || '');

               return (
                  <>
                     <LinkPeekOverlay
                        areaLeft={areaLeft}
                        areaTop={areaTop}
                        areaW={areaW}
                        areaH={areaH}
                        linkPeekUrl={linkPeekUrl}
                        zh={zh}
                     />
                     {responsiveState.active &&
                        !isFullscreen &&
                        splitTabId <= 0 && (
                           <ResponsiveStage
                              areaLeft={areaLeft}
                              areaTop={areaTop}
                              pageW={pageW}
                              pageH={pageH}
                              zh={zh}
                              state={responsiveState}
                              setStateLocal={setResponsiveStateLocal}
                              requestLayoutSync={requestLayoutSync}
                              pickScreenColor={pickScreenColor}
                           />
                        )}
                     {splitTabId > 0 && splitTree && (() => {
                        const sashGap = 6;
                        const resizeHint = translate(
                           zh,
                           'hud.overlays.resize_split_hint',
                        );
                        const { sashes } = computeSplitGeometry(
                           splitTree,
                           { x: areaLeft, y: areaTop, w: pageW, h: pageH },
                           sashGap,
                           110,
                        );
                        if (sashes.length === 0) return null;

                        const startSashDrag = (
                           e: React.PointerEvent<HTMLElement>,
                           sash: SplitSashRect,
                        ) => {
                           e.preventDefault();
                           const target = e.currentTarget;
                           try {
                              target.setPointerCapture(e.pointerId);
                           } catch {
                              // ignore
                           }
                           const onMove = (ev: PointerEvent) => {
                              const nextRatio =
                                 sash.axis === 'horizontal'
                                    ? Math.max(
                                         0.15,
                                         Math.min(
                                            0.85,
                                            (ev.clientX -
                                               sash.parentX -
                                               sashGap / 2) /
                                               Math.max(
                                                  120,
                                                  sash.parentW - sashGap,
                                               ),
                                         ),
                                      )
                                    : Math.max(
                                         0.15,
                                         Math.min(
                                            0.85,
                                            (ev.clientY -
                                               sash.parentY -
                                               sashGap / 2) /
                                               Math.max(
                                                  120,
                                                  sash.parentH - sashGap,
                                               ),
                                         ),
                                      );
                              setSplitTreeLocal((prev) =>
                                 updateSplitTreeRatio(
                                    prev,
                                    sash.nodeId,
                                    nextRatio,
                                 ),
                              );
                              hudIpc({
                                 type: 'SET_SPLIT_RATIO',
                                 node_id: sash.nodeId,
                                 ratio: nextRatio,
                              });
                           };
                           const onUp = (ev: PointerEvent) => {
                              try {
                                 target.releasePointerCapture(ev.pointerId);
                              } catch {
                                 // ignore
                              }
                              target.removeEventListener('pointermove', onMove);
                              target.removeEventListener('pointerup', onUp);
                              target.removeEventListener('pointercancel', onUp);
                           };
                           target.addEventListener('pointermove', onMove);
                           target.addEventListener('pointerup', onUp);
                           target.addEventListener('pointercancel', onUp);
                        };

                        const resetSash = (nodeId: number) => {
                           setSplitTreeLocal((prev) =>
                              updateSplitTreeRatio(prev, nodeId, 0.5),
                           );
                           hudIpc({
                              type: 'SET_SPLIT_RATIO',
                              node_id: nodeId,
                              ratio: 0.5,
                           });
                        };

                        const rootSash =
                           sashes.find((s) => s.isRoot) ?? sashes[0];
                        const isVertRoot = rootSash.axis === 'vertical';
                        const pillLeft = Math.round(
                           rootSash.x + rootSash.w / 2,
                        );
                        const pillTop = Math.round(rootSash.y + rootSash.h / 2);

                        return (
                           <>
                              {sashes.map((sash) => {
                                 const isHoriz = sash.axis === 'horizontal';
                                 return (
                                    <div
                                       key={`sash_${sash.nodeId}`}
                                       data-hud-region="passive"
                                       data-hud-radius="0"
                                       title={resizeHint}
                                       style={{
                                          left: `${sash.x}px`,
                                          top: `${sash.y}px`,
                                          width: `${sash.w}px`,
                                          height: `${sash.h}px`,
                                       }}
                                       onPointerDown={(e) =>
                                          startSashDrag(e, sash)
                                       }
                                       onDoubleClick={() =>
                                          resetSash(sash.nodeId)
                                       }
                                       className={`group fixed z-30 flex items-center justify-center bg-(--fnx-bg) ${
                                          isHoriz
                                             ? 'cursor-col-resize'
                                             : 'cursor-row-resize'
                                       }`}
                                    >
                                       <span
                                          className={
                                             isHoriz
                                                ? 'h-full w-px bg-(--fnx-border) transition-all group-hover:w-[2px] group-hover:bg-(--fnx-accent)'
                                                : 'h-px w-full bg-(--fnx-border) transition-all group-hover:h-[2px] group-hover:bg-(--fnx-accent)'
                                          }
                                       />
                                    </div>
                                 );
                              })}

                              {/* Compact split controls pill anchored on root sash */}
                              <div
                                 data-hud-region="passive"
                                 data-hud-radius="999"
                                 title={resizeHint}
                                 style={{
                                    left: `${pillLeft}px`,
                                    top: `${pillTop}px`,
                                 }}
                                 onPointerDown={(e) =>
                                    startSashDrag(e, rootSash)
                                 }
                                 onDoubleClick={() => resetSash(rootSash.nodeId)}
                                 className={`fixed z-40 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-1 ${
                                    isVertRoot
                                       ? 'cursor-row-resize flex-row'
                                       : 'cursor-col-resize flex-col'
                                 }`}
                              >
                                 <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={() =>
                                       hudIpc({ type: 'SWAP_SPLIT_PANES' })
                                    }
                                    title={translate(
                                       zh,
                                       splitTabs.length > 2
                                          ? 'hud.overlays.rotate_panes'
                                          : 'hud.overlays.swap_panes',
                                    )}
                                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                 >
                                    <ArrowLeftRight className="h-3 w-3" />
                                 </button>
                                 <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={() =>
                                       hudIpc({ type: 'CLOSE_SPLIT_VIEW' })
                                    }
                                    title={translate(
                                       zh,
                                       'hud.overlays.close_split_view',
                                    )}
                                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-(--fnx-secondary) hover:bg-[#ef4444]/20 hover:text-[#f87171]"
                                 >
                                    <X className="h-3 w-3" />
                                 </button>
                              </div>
                           </>
                        );
                     })()}

                     {devtoolsOpen && (
                        <>
                           {/* Docked DevTools Resize Divider */}
                           <div
                              data-hud-region="passive"
                              data-hud-radius="0"
                              title={translate(
                                 zh,
                                 'hud.devtools.resize_tooltip',
                              )}
                              style={
                                 devtoolsDockSide === 'bottom'
                                    ? {
                                         left: `${areaLeft}px`,
                                         top: `${areaTop + pageH}px`,
                                         width: `${areaW}px`,
                                         height: `${dtGap}px`,
                                      }
                                    : {
                                         left: `${areaLeft + pageW}px`,
                                         top: `${areaTop}px`,
                                         width: `${dtGap}px`,
                                         height: `${areaH}px`,
                                      }
                              }
                              onPointerDown={(e) => {
                                 e.preventDefault();
                                 const target = e.currentTarget;
                                 try {
                                    target.setPointerCapture(e.pointerId);
                                 } catch {
                                    // ignore
                                 }
                                 let latestRatio = dtRatio;
                                 const onMove = (ev: PointerEvent) => {
                                    const next =
                                       devtoolsDockSide === 'bottom'
                                          ? Math.max(
                                               0.2,
                                               Math.min(
                                                  0.72,
                                                  (areaTop +
                                                     areaH -
                                                     ev.clientY) /
                                                     Math.max(200, areaH),
                                               ),
                                            )
                                          : Math.max(
                                               0.2,
                                               Math.min(
                                                  0.72,
                                                  (areaLeft +
                                                     areaW -
                                                     ev.clientX) /
                                                     Math.max(240, areaW),
                                               ),
                                            );
                                    latestRatio = next;
                                    setDevtoolsRatioLocal(next);
                                    hudIpc({
                                       type: 'SET_DEVTOOLS_RATIO',
                                       ratio: next,
                                       commit: false,
                                    });
                                 };
                                 const onUp = (ev: PointerEvent) => {
                                    try {
                                       target.releasePointerCapture(
                                          ev.pointerId,
                                       );
                                    } catch {
                                       // ignore
                                    }
                                    target.removeEventListener(
                                       'pointermove',
                                       onMove,
                                    );
                                    target.removeEventListener(
                                       'pointerup',
                                       onUp,
                                    );
                                    target.removeEventListener(
                                       'pointercancel',
                                       onUp,
                                    );
                                    hudIpc({
                                       type: 'SET_DEVTOOLS_RATIO',
                                       ratio: latestRatio,
                                       commit: true,
                                    });
                                 };
                                 target.addEventListener('pointermove', onMove);
                                 target.addEventListener('pointerup', onUp);
                                 target.addEventListener('pointercancel', onUp);
                              }}
                              className={`fixed z-30 bg-[var(--fnx-border)] transition-colors hover:bg-[var(--fnx-accent)] ${
                                 devtoolsDockSide === 'bottom'
                                    ? 'cursor-row-resize'
                                    : 'cursor-col-resize'
                              }`}
                           />

                           {/* Docked DevTools 28px Header Bar */}
                           <div
                              data-hud-region="passive"
                              data-hud-radius="0"
                              style={
                                 devtoolsDockSide === 'bottom'
                                    ? {
                                         left: `${areaLeft}px`,
                                         top: `${areaTop + pageH + dtGap}px`,
                                         width: `${areaW}px`,
                                         height: `${dtHeaderH}px`,
                                      }
                                    : {
                                         left: `${areaLeft + pageW + dtGap}px`,
                                         top: `${areaTop}px`,
                                         width: `${dtW}px`,
                                         height: `${dtHeaderH}px`,
                                      }
                              }
                              className="fixed z-30 flex items-center justify-between border-b border-[var(--fnx-border)] bg-(--fnx-panel) px-2.5 text-[11px] text-(--fnx-secondary) select-none"
                           >
                              <div className="flex min-w-0 items-center gap-1.5">
                                 <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--fnx-accent)]" />
                                 <span className="font-medium text-(--fnx-fg)">
                                    {translate(zh, 'hud.devtools.title')}
                                 </span>
                                 {activeHost && (
                                    <span className="truncate font-mono text-[10px] text-(--fnx-muted)">
                                       {activeHost}
                                    </span>
                                 )}
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                 <button
                                    type="button"
                                    onClick={() =>
                                       hudIpc({
                                          type: 'SET_DEVTOOLS_DOCK',
                                          side:
                                             devtoolsDockSide === 'right'
                                                ? 'bottom'
                                                : 'right',
                                       })
                                    }
                                    title={translate(
                                       zh,
                                       devtoolsDockSide === 'right'
                                          ? 'hud.devtools.dock_bottom'
                                          : 'hud.devtools.dock_right',
                                    )}
                                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                 >
                                    {devtoolsDockSide === 'right' ? (
                                       <PanelBottom className="h-3.5 w-3.5" />
                                    ) : (
                                       <PanelRight className="h-3.5 w-3.5" />
                                    )}
                                 </button>
                                 <button
                                    type="button"
                                    onClick={() =>
                                       hudIpc({ type: 'DETACH_DEVTOOLS' })
                                    }
                                    title={translate(
                                       zh,
                                       'hud.devtools.undock_window',
                                    )}
                                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                 >
                                    <ExternalLink className="h-3 w-3" />
                                 </button>
                                 <button
                                    type="button"
                                    onClick={() =>
                                       hudIpc({ type: 'CLOSE_DEVTOOLS' })
                                    }
                                    title={translate(zh, 'hud.devtools.close')}
                                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-(--fnx-secondary) hover:bg-[#ef4444]/20 hover:text-[#f87171]"
                                 >
                                    <X className="h-3.5 w-3.5" />
                                 </button>
                              </div>
                           </div>
                        </>
                     )}
                  </>
               );
            })()}
      </>
   );
};
