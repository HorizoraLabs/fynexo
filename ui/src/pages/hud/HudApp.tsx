import React, { useEffect, useRef, useState } from 'react';
import {
   AppWindow,
   ArrowDownToLine,
   ChevronLeft,
   ChevronRight,
   ExternalLink,
   Pin,
   RotateCw,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import UI_DEFAULTS from '@/lib/defaults.json';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { BookmarksBar } from './components/BookmarksBar';
import { NavBar } from './components/NavBar';
import { Overlays } from './components/Overlays';
import { Popovers } from './components/Popovers';
import { SidePanel } from './components/SidePanel';
import { TabStrip, WindowControls } from './components/TabStrip';
import { HudProvider, hudIpc, useHud } from './HudContext';

const HudShellInner: React.FC = () => {
   const {
      styles,
      config,
      activeTab,
      zh,
      canBack,
      canForward,
      appMode,
      alwaysOnTop,
      windowOpacity,
      isFullscreen,
      fullscreenPeek,
      setFullscreenPeek,
      progress,
      toast,
      activePopover,
      activeModal,
      tabCtxMenu,
      pageCtxMenu,
      bmCtxMenu,
      bmFolderCtxMenu,
      bmBarCtxMenu,
      bmModal,
      omniboxFocused,
      dismissAllOverlays,
      focusOmnibox,
      setActiveModal,
      requestLayoutSync,
   } = useHud();

   const [autoHideHover, setAutoHideHover] = useState(false);
   const [vertHover, setVertHover] = useState(false);
   const [vertHidden, setVertHidden] = useState(false);
   const hideTimerRef = useRef<number | null>(null);
   const headerHoveredRef = useRef(false);
   const prevOverlayActiveRef = useRef(false);
   const topbarRef = useRef<HTMLDivElement | null>(null);
   const vertRef = useRef<HTMLElement | null>(null);
   const [topbarHeight, setTopbarHeight] = useState(104);
   const [navAnchorTop, setNavAnchorTop] = useState(80);
   const [vertInsetWidth, setVertInsetWidth] = useState(0);

   const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
   const visibleDesktop = topbar.visible_on_desktop !== false;
   const layout = String(
      topbar.layout || UI_DEFAULTS.topbar.layout,
   ).toLowerCase();
   const isVertical = layout === 'vertical';
   const dockBottom =
      String(
         topbar.dock_position || UI_DEFAULTS.topbar.dock_position,
      ).toLowerCase() === 'bottom';
   const autoHide = Boolean(topbar.auto_hide);
   const vertSide = String(
      topbar.vertical_side || UI_DEFAULTS.topbar.vertical_side,
   ).toLowerCase();
   const vertAutoExpand = Boolean(topbar.vertical_auto_expand);
   const vertWidth = String(
      topbar.vertical_width || UI_DEFAULTS.topbar.vertical_width,
   );
   const titlebarHeight = String(
      topbar.titlebar_height || UI_DEFAULTS.topbar.titlebar_height,
   );
   const winControlsLeft =
      String(
         styles.tokens?.window_controls_position ||
            UI_DEFAULTS.tokens.window_controls_position,
      ).toLowerCase() === 'left';
   const spSide = String(config.side_panel_side || 'right').toLowerCase();

   const overlayActive =
      omniboxFocused ||
      activePopover !== null ||
      activeModal !== null ||
      tabCtxMenu !== null ||
      pageCtxMenu !== null ||
      bmCtxMenu !== null ||
      bmFolderCtxMenu !== null ||
      bmBarCtxMenu !== null ||
      bmModal !== null;
   const chromeHidden =
      !visibleDesktop ||
      (isFullscreen && !fullscreenPeek && !overlayActive) ||
      (autoHide && !autoHideHover && !overlayActive);

   useEffect(() => {
      const el = topbarRef.current;
      if (!el) return;
      const measure = () => {
         const fullH = Math.round(el.getBoundingClientRect().height) || 104;
         setTopbarHeight(fullH);
         const navEl = el.querySelector('[data-fnx="navbar"]');
         const navRect = navEl?.getBoundingClientRect();
         setNavAnchorTop(
            navRect && navRect.height > 0 && !dockBottom
               ? Math.round(navRect.bottom)
               : fullH,
         );
         requestLayoutSync();
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
   }, [chromeHidden, layout, dockBottom, topbar.bookmarks_bar, appMode, requestLayoutSync]);

   useEffect(() => {
      if (!isVertical) setVertHidden(false);
   }, [isVertical]);

   useEffect(() => {
      const el = vertRef.current;
      if (!el || chromeHidden || !isVertical || vertHidden) {
         setVertInsetWidth(0);
         requestLayoutSync();
         return;
      }
      const syncVert = () => {
         const w = Math.round(el.getBoundingClientRect().width) || 0;
         setVertInsetWidth(vertAutoExpand ? Math.min(52, w) : w);
         requestLayoutSync();
      };
      syncVert();
      const ro = new ResizeObserver(syncVert);
      ro.observe(el);
      return () => ro.disconnect();
   }, [
      chromeHidden,
      isVertical,
      vertHidden,
      vertAutoExpand,
      vertHover,
      vertWidth,
      requestLayoutSync,
   ]);

   // Global keyboard shortcuts when HUD webview has focus
   useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
         if (e.key === 'Escape') {
            dismissAllOverlays();
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const k = e.key.toLowerCase();
            if (k === 'l') {
               e.preventDefault();
               focusOmnibox();
            } else if (k === 'k') {
               e.preventDefault();
               setActiveModal('command_palette');
            } else if (k === 't' && !e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'NEW_TAB' });
            } else if (k === 't' && e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'REOPEN_CLOSED_TAB' });
            } else if (k === 'm' && e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' });
            } else if (k === 'r' && e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'HARD_RELOAD', clear_site_data: false });
            } else if (k === ',') {
               e.preventDefault();
               hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
            }
         }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
   }, [dismissAllOverlays, focusOmnibox, setActiveModal]);

   const hasBackdropDismiss = Boolean(
      activePopover ||
         activeModal ||
         tabCtxMenu ||
         pageCtxMenu ||
         bmCtxMenu ||
         bmFolderCtxMenu ||
         bmBarCtxMenu ||
         bmModal ||
         omniboxFocused,
   );

   const handleTitlebarMouseDown = (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
         target?.closest(
            'button, input, textarea, select, a, [role="button"], [data-fnx="omnibox"], [data-fnx="tab-item"], [data-hud-region="overlay"]',
         )
      ) {
         return;
      }
      if (e.detail === 2) {
         hudIpc({ type: 'WINDOW_MAXIMIZE' });
      } else {
         hudIpc({ type: 'WINDOW_DRAG' });
      }
   };

   const cancelHideChrome = () => {
      if (hideTimerRef.current !== null) {
         window.clearTimeout(hideTimerRef.current);
         hideTimerRef.current = null;
      }
   };

   const scheduleHideChrome = () => {
      cancelHideChrome();
      hideTimerRef.current = window.setTimeout(() => {
         hideTimerRef.current = null;
         setFullscreenPeek(false);
         setAutoHideHover(false);
      }, 180);
   };

   useEffect(() => () => cancelHideChrome(), []);

   // When an overlay closes while pointer is already outside header, re-hide Zen/Fullscreen chrome
   useEffect(() => {
      if (
         prevOverlayActiveRef.current &&
         !overlayActive &&
         (autoHide || isFullscreen) &&
         !headerHoveredRef.current
      ) {
         scheduleHideChrome();
      }
      prevOverlayActiveRef.current = overlayActive;
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [overlayActive, autoHide, isFullscreen]);

   return (
      <div
         className="pointer-events-none fixed inset-0 overflow-hidden"
         onMouseLeave={() => {
            if (fullscreenPeek || autoHideHover) scheduleHideChrome();
         }}
      >
         {/* Full-window transparent click-away catcher when any overlay/menu is open */}
         {hasBackdropDismiss && (
            <div
               onMouseDown={() => dismissAllOverlays()}
               className="pointer-events-auto fixed inset-0 z-20"
            />
         )}

         {/* Auto-hide / Fullscreen hover trigger strip */}
         {chromeHidden && (
            <div
               onMouseEnter={() => {
                  cancelHideChrome();
                  if (isFullscreen) setFullscreenPeek(true);
                  if (autoHide) setAutoHideHover(true);
               }}
               className={`pointer-events-auto fixed inset-x-0 z-40 flex h-[6px] items-center justify-center ${
                  dockBottom ? 'bottom-0' : 'top-0'
               }`}
            >
               {autoHide && !isFullscreen && (
                  <span className="h-[3px] w-14 rounded-full bg-(--fnx-muted)/35 transition-colors hover:bg-(--fnx-accent)/75" />
               )}
            </div>
         )}

         {/* Main Chrome Topbar */}
         {!chromeHidden && (
            <header
               ref={topbarRef}
               id="__fynexo_topbar__"
               data-hud-chrome="topbar"
               data-fnx="topbar"
               onMouseEnter={() => {
                  headerHoveredRef.current = true;
                  cancelHideChrome();
               }}
               onMouseLeave={() => {
                  headerHoveredRef.current = false;
                  if ((autoHide || isFullscreen) && !overlayActive) {
                     scheduleHideChrome();
                  }
               }}
               className={`pointer-events-auto fixed inset-x-0 z-30 flex flex-col border-(--fnx-hairline) bg-(--fnx-bg) text-(--fnx-fg) ${
                  dockBottom ? 'bottom-0 border-t' : 'top-0 border-b'
               } ${autoHide || isFullscreen ? 'shadow-2xl' : ''}`}
            >
               {appMode ? (
                  /* Standalone Web App Titlebar (36px) */
                  <div
                     onMouseDown={handleTitlebarMouseDown}
                     style={{ height: '36px' }}
                     className="flex w-full items-center justify-between gap-2 bg-(--fnx-panel) px-2 select-none"
                  >
                     <div className="flex min-w-0 items-center gap-1.5">
                        {winControlsLeft && <WindowControls />}
                        <div className="flex items-center gap-0.5">
                           <button
                              type="button"
                              disabled={!canBack}
                              onClick={() => hudIpc({ type: 'GO_BACK' })}
                              title={translate(zh, 'hud.nav.back_alt_left')}
                              className="flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:opacity-30"
                           >
                              <ChevronLeft className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              disabled={!canForward}
                              onClick={() => hudIpc({ type: 'GO_FORWARD' })}
                              title={translate(zh, 'hud.nav.forward_alt_right')}
                              className="flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:opacity-30"
                           >
                              <ChevronRight className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={(e) => {
                                 if (e.shiftKey) {
                                    hudIpc({
                                       type: 'HARD_RELOAD',
                                       clear_site_data: false,
                                    });
                                 } else {
                                    hudIpc({ type: 'RELOAD' });
                                 }
                              }}
                              title={translate(zh, 'hud.nav.reload_ctrl_r_hint')}
                              className="flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              <RotateCw className="size-3" />
                           </button>
                        </div>
                        <span className="h-3.5 w-px bg-(--fnx-hairline)" />
                        <SiteEmblem
                           url={activeTab?.url || appMode.url}
                           title={appMode.name}
                           size="sm"
                           bare
                        />
                        <span className="truncate text-xs font-semibold text-(--fnx-fg)">
                           {appMode.name}
                        </span>
                        <span className="hidden truncate font-mono text-[10.5px] text-(--fnx-muted) sm:inline">
                           {formatHost(activeTab?.url || appMode.url)}
                        </span>
                     </div>

                     <div className="flex shrink-0 items-center gap-1">
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'SET_WINDOW_ALWAYS_ON_TOP',
                                 enabled: !alwaysOnTop,
                              })
                           }
                           title={translate(zh, 'hud.window.always_on_top')}
                           className={`flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) transition-colors ${
                              alwaysOnTop
                                 ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                 : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                           }`}
                        >
                           <Pin className="size-3.5" />
                        </button>
                        {alwaysOnTop && (
                           <button
                              type="button"
                              onClick={() => {
                                 const steps = [1.0, 0.85, 0.7];
                                 const curIdx = steps.findIndex(
                                    (s) => Math.abs(s - windowOpacity) < 0.06,
                                 );
                                 const nextOp =
                                    steps[(curIdx + 1) % steps.length];
                                 hudIpc({
                                    type: 'SET_WINDOW_OPACITY',
                                    opacity: nextOp,
                                 });
                              }}
                              title={translate(zh, 'hud.window.opacity_cycle')}
                              className="inline-flex h-6 cursor-pointer items-center rounded-(--r-sm) border border-(--fnx-hairline) px-1.5 font-mono text-[10px] tabular-nums text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              {Math.round(windowOpacity * 100)}%
                           </button>
                        )}
                        <button
                           type="button"
                           onClick={() => hudIpc({ type: 'MINIMIZE_TO_TRAY' })}
                           title={translate(zh, 'hud.window.minimize_to_tray')}
                           className="flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <ArrowDownToLine className="size-3.5" />
                        </button>
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'OPEN_APP_IN_BROWSER',
                                 url: activeTab?.url || appMode.url,
                              })
                           }
                           title={translate(zh, 'hud.webapp.open_in_browser')}
                           className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-(--r-sm) px-2 text-[11px] text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <ExternalLink className="size-3" />
                           <span className="hidden sm:inline">
                              {translate(zh, 'hud.webapp.open_in_browser_short')}
                           </span>
                        </button>
                        <button
                           type="button"
                           onClick={() => setActiveModal('web_apps')}
                           title={translate(zh, 'hud.webapp.manage_apps')}
                           className="flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <AppWindow className="size-3.5" />
                        </button>
                        {!winControlsLeft && <WindowControls withDivider />}
                     </div>
                  </div>
               ) : (
                  <>
                     {/* Row 1: Titlebar with TabStrip (Deck mode) */}
                     {!isVertical && (
                        <div
                           onMouseDown={handleTitlebarMouseDown}
                           style={{ height: titlebarHeight }}
                           className={`flex w-full pt-1 ${dockBottom ? 'items-center' : 'items-stretch'}`}
                        >
                           {winControlsLeft && <WindowControls />}
                           {config.incognito && (
                              <span className="ml-2 self-center rounded-full bg-[var(--fnx-incog-accent,#8b5cf6)]/18 px-2 py-0.5 text-[10.5px] font-medium text-[var(--fnx-incog-accent,#8b5cf6)]">
                                 InPrivate
                              </span>
                           )}
                           <TabStrip />
                           {!winControlsLeft && <WindowControls />}
                        </div>
                     )}

                     {/* Deck or Vertical mode NavBar */}
                     <div
                        onMouseDown={
                           isVertical ? handleTitlebarMouseDown : undefined
                        }
                        className={`flex w-full items-center ${
                           !isVertical && !dockBottom ? 'bg-(--fnx-panel)' : ''
                        }`}
                     >
                        {isVertical && winControlsLeft && <WindowControls />}
                        <div className="min-w-0 flex-1">
                           <NavBar
                              showVertToggle={isVertical}
                              vertHidden={vertHidden}
                              onToggleVertHidden={() => setVertHidden((v) => !v)}
                           />
                        </div>
                        {isVertical && !winControlsLeft && (
                           <WindowControls withDivider />
                        )}
                     </div>

                     {/* Bookmarks Bar */}
                     <BookmarksBar
                        verticalLeftRail={
                           isVertical && !vertHidden && vertSide === 'left'
                        }
                     />
                  </>
               )}

               {/* Progress bar shimmer */}
               {progress.active && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent">
                     <div
                        className="h-full bg-(--fnx-accent) transition-all duration-200"
                        style={{ width: `${progress.pct}%` }}
                     />
                  </div>
               )}
            </header>
         )}

         {/* Vertical Sidebar (when layout === 'vertical' and not hidden) */}
         {!chromeHidden && !appMode && isVertical && !vertHidden && (
            <aside
               ref={vertRef}
               data-hud-chrome="vertical"
               data-fnx="vertical-tabs"
               onMouseEnter={() => {
                  setVertHover(true);
                  requestLayoutSync();
               }}
               onMouseLeave={() => {
                  setVertHover(false);
                  requestLayoutSync();
               }}
               onTransitionEnd={() => requestLayoutSync()}
               style={{
                  top: dockBottom ? 0 : topbarHeight,
                  height: `calc(100vh - ${topbarHeight}px)`,
                  width: vertAutoExpand && !vertHover ? '52px' : vertWidth,
                  [vertSide === 'right' ? 'right' : 'left']: 0,
               }}
               className={`pointer-events-auto fixed z-30 flex flex-col bg-(--fnx-bg) text-(--fnx-fg) transition-[width] duration-150 ${
                  vertSide === 'right'
                     ? 'border-l border-(--fnx-hairline-hover)'
                     : 'border-r border-(--fnx-hairline-hover)'
               }`}
            >
               <TabStrip vertical collapsed={vertAutoExpand && !vertHover} />
            </aside>
         )}

         {/* Side Panel */}
         <div className="pointer-events-auto">
            <SidePanel
               topOffset={chromeHidden || dockBottom ? 0 : topbarHeight}
               bottomOffset={chromeHidden || !dockBottom ? 0 : topbarHeight}
               sideOffset={
                  !chromeHidden && isVertical && vertSide === spSide
                     ? vertInsetWidth
                     : 0
               }
            />
         </div>

         {/* Popovers, Context Menus, Hover Cards & Floating Prompts */}
         <div className="pointer-events-auto">
            <Popovers
               anchorTop={chromeHidden ? 40 : topbarHeight}
               navAnchorTop={chromeHidden ? 40 : navAnchorTop}
               dockBottom={dockBottom}
            />
         </div>

         {/* Modals & Split View Divider */}
         <div className="pointer-events-auto">
            <Overlays />
         </div>

         {/* Floating Toast Notification */}
         {toast.visible && (
            <div
               data-hud-region="passive"
               data-hud-radius="10"
               className="pointer-events-none fixed right-5 bottom-5 z-50 max-w-sm rounded-(--r-md) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) px-3.5 py-2 text-[12.5px] font-medium text-(--fnx-fg) shadow-xl"
            >
               {toast.msg}
            </div>
         )}
      </div>
   );
};

export const HudApp: React.FC = () => (
   <HudProvider>
      <HudShellInner />
   </HudProvider>
);
