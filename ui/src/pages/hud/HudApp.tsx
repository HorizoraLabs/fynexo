import React, { useEffect, useRef, useState } from 'react';
import {
   AppWindow,
   ArrowDownToLine,
   CheckCircle2,
   ChevronLeft,
   ChevronRight,
   ExternalLink,
   FolderOpen,
   Pin,
   RotateCw,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import UI_DEFAULTS from '@/lib/defaults.json';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { BookmarksBar } from './components/bars/BookmarksBar';
import { FindBar } from './components/bars/FindBar';
import { BrandLogoButton, NavBar } from './components/bars/NavBar';
import { SidePanel } from './components/bars/SidePanel';
import { TabStrip, WindowControls } from './components/bars/TabStrip';
import { Overlays } from './components/overlays/Overlays';
import { Popovers } from './components/popovers';
import { HudProvider, hudIpc, useHud } from './HudContext';
import { HUD_Z, SHELL_METRICS } from './ui/shellMetrics';

const HudShellInner: React.FC = () => {
   const {
      boot,
      styles,
      config,
      activeTab,
      splitTabId,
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
      hoverLinkUrl,
      openFindBar,
      completedDownloadToast,
      dismissCompletedDownload,
      activePopover,
      setActivePopover,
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
      setSideRailOpen,
      setSidePanelOpen,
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
   const [spWidth, setSpWidth] = useState(0);
   const [viewportWidth, setViewportWidth] = useState(
      () => window.innerWidth || 1280,
   );

   useEffect(() => {
      const onResize = () => setViewportWidth(window.innerWidth || 1280);
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
   }, []);

   const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
   const visibleDesktop = topbar.visible_on_desktop !== false;
   const layout = String(
      topbar.layout || UI_DEFAULTS.topbar.layout,
   ).toLowerCase();
   const isVertical = layout === 'vertical';
   const wantsSingleRow = layout === 'single' || layout === 'compact';
   // Stay single-row at all widths (narrow/overflow tabs collapse gracefully into "[Active Tab] + [N v]")
   const isSingleRow = wantsSingleRow;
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
      topbar.titlebar_height ||
         (!isVertical && !isSingleRow
            ? '34px'
            : UI_DEFAULTS.topbar.titlebar_height),
   );
   const winControlsLeft =
      String(
         styles.tokens?.window_controls_position ||
            UI_DEFAULTS.tokens.window_controls_position,
      ).toLowerCase() === 'left';
   const spSide = String(config.side_panel_side || 'left').toLowerCase();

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
   const frameActive = visibleDesktop && !isFullscreen && !autoHide && !appMode;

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
   }, [
      chromeHidden,
      layout,
      isSingleRow,
      dockBottom,
      topbar.bookmarks_bar,
      appMode,
      requestLayoutSync,
   ]);

   useEffect(() => {
      if (!isVertical) setVertHidden(false);
   }, [isVertical]);

   useEffect(() => {
      const el = vertRef.current;
      if (!el || chromeHidden || !isVertical || vertHidden) {
         requestLayoutSync();
         return;
      }
      const syncVert = () => {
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
      spWidth,
      requestLayoutSync,
   ]);

   // Global keyboard shortcuts when HUD webview has focus
   useEffect(() => {
      const matchesCombo = (e: KeyboardEvent, comboRaw?: string) => {
         const combo = String(comboRaw || '').trim();
         if (!combo) return false;
         const parts = combo
            .split('+')
            .map((p) => p.trim().toLowerCase())
            .filter(Boolean);
         if (parts.length === 0) return false;
         let needCtrl = false;
         let needAlt = false;
         let needShift = false;
         let keyToken = '';
         for (const p of parts) {
            if (p === 'ctrl' || p === 'control' || p === 'cmd' || p === 'meta')
               needCtrl = true;
            else if (p === 'alt' || p === 'option') needAlt = true;
            else if (p === 'shift') needShift = true;
            else keyToken = p;
         }
         if (!keyToken) return false;
         const hasCtrl = e.ctrlKey || e.metaKey;
         if (
            hasCtrl !== needCtrl ||
            e.altKey !== needAlt ||
            e.shiftKey !== needShift
         )
            return false;
         const evKey = e.key.toLowerCase();
         const evCode = (e.code || '').toLowerCase();
         if (evKey === keyToken) return true;
         if (keyToken.length === 1 && evCode === `key${keyToken}`) return true;
         return false;
      };
      const onKeyDown = (e: KeyboardEvent) => {
         if (e.key === 'Escape') {
            dismissAllOverlays();
            return;
         }
         const sidePanelCombo = boot.keybinds?.toggle_side_panel || 'Alt+S';
         const spMode = String(config.side_panel_mode || 'on')
            .trim()
            .toLowerCase();
         if (spMode !== 'off' && matchesCombo(e, sidePanelCombo)) {
            e.preventDefault();
            setSideRailOpen((prevRail) => {
               if (prevRail) {
                  setSidePanelOpen(false);
                  return false;
               }
               return true;
            });
            return;
         }
         const kb = boot.keybinds ?? {};
         if (matchesCombo(e, kb.omnibox || 'Ctrl+L')) {
            e.preventDefault();
            focusOmnibox();
            return;
         }
         if (matchesCombo(e, kb.new_tab || 'Ctrl+T')) {
            e.preventDefault();
            hudIpc({ type: 'NEW_TAB' });
            return;
         }
         if (matchesCombo(e, kb.reopen_closed_tab || 'Ctrl+Shift+T')) {
            e.preventDefault();
            hudIpc({ type: 'REOPEN_CLOSED_TAB' });
            return;
         }
         if (matchesCombo(e, kb.find_in_page || 'Ctrl+F')) {
            e.preventDefault();
            openFindBar();
            return;
         }
         if (matchesCombo(e, kb.preferences || 'Ctrl+,')) {
            e.preventDefault();
            hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const k = e.key.toLowerCase();
            if (k === 'k') {
               e.preventDefault();
               setActiveModal('command_palette');
            } else if (k === 'm' && e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' });
            } else if (k === 'r' && e.shiftKey) {
               e.preventDefault();
               hudIpc({ type: 'HARD_RELOAD', clear_site_data: false });
            } else if (k === 'h' && !e.shiftKey) {
               e.preventDefault();
               setActivePopover(
                  activePopover === 'history_hub' ? null : 'history_hub',
               );
            } else if (k === 'j' && !e.shiftKey) {
               e.preventDefault();
               setActivePopover(
                  activePopover === 'downloads' ? null : 'downloads',
               );
            } else if (k === 'o' && e.shiftKey) {
               e.preventDefault();
               setActivePopover(
                  activePopover === 'bookmarks_hub' ? null : 'bookmarks_hub',
               );
            }
         }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
   }, [
      activePopover,
      boot.keybinds,
      config.side_panel_mode,
      dismissAllOverlays,
      focusOmnibox,
      openFindBar,
      setActiveModal,
      setActivePopover,
      setSideRailOpen,
      setSidePanelOpen,
   ]);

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
            'button, input, textarea, select, a, [role="button"], [data-fnx="omnibox"], [data-fnx="tab-item"], [data-fnx="compact-active-tab"], [data-hud-region="overlay"]',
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

   // Render translucent modal backdrop inside the Content WebView2 itself (so Windows child HWND
   // never covers the webpage with an opaque parent background).
   const modalOpen = activeModal !== null || bmModal !== null;
   useEffect(() => {
      const scrim =
         getComputedStyle(document.documentElement)
            .getPropertyValue('--fnx-scrim')
            .trim() || 'rgba(5, 6, 10, 0.54)';
      hudIpc({
         type: 'CONTENT_ACTION',
         action: 'set_modal_scrim',
         payload: { active: modalOpen, scrim },
      });
   }, [modalOpen, activeTab?.id, splitTabId, styles.colors, boot.active_theme]);

   return (
      <div
         className="pointer-events-none fixed inset-0 overflow-hidden"
         onMouseLeave={() => {
            if (fullscreenPeek || autoHideHover) scheduleHideChrome();
         }}
      >
         {/* Edge-style continuous window frame wrapping left/right/bottom + rounded viewport cutout */}
         {frameActive && (
            <div
               style={{ zIndex: HUD_Z.viewportFrame }}
               className="pointer-events-none fixed inset-0 overflow-hidden"
            >
               <div
                  data-fnx="viewport-frame"
                  style={{
                     top: 'var(--fnx-frame-top, 40px)',
                     left: `var(--fnx-frame-left, ${SHELL_METRICS.frameInset}px)`,
                     right: `var(--fnx-frame-right, ${SHELL_METRICS.frameInset}px)`,
                     bottom: `var(--fnx-frame-bottom, ${SHELL_METRICS.frameInset}px)`,
                     borderRadius: `${SHELL_METRICS.frameRadius}px`,
                     border: '1px solid var(--fnx-border)',
                     boxShadow:
                        '0 0 0 9999px var(--fnx-bg), inset 0 0 0 0.5px var(--fnx-border)',
                  }}
                  className="pointer-events-none fixed"
               />
            </div>
         )}

         {/* Full-window transparent click-away catcher when any popover/menu is open */}
         {hasBackdropDismiss && !modalOpen && (
            <div
               onMouseDown={() => dismissAllOverlays()}
               style={{ zIndex: HUD_Z.backdropDismiss }}
               className="pointer-events-auto fixed inset-0"
            />
         )}

         {/* Dim HUD chrome (topbar/sidebar/sidepanel) while Content WebView2 renders its own translucent scrim */}
         {modalOpen && (
            <div
               data-fnx="modal-backdrop"
               onMouseDown={() => dismissAllOverlays()}
               style={{
                  backgroundColor: 'var(--fnx-scrim, rgba(5, 6, 10, 0.54))',
                  zIndex: HUD_Z.modalBackdrop,
               }}
               className="fnx-anim-fade pointer-events-auto fixed inset-0 backdrop-blur-[2px]"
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
               style={{ zIndex: HUD_Z.hoverTrigger }}
               className={`pointer-events-auto fixed inset-x-0 flex h-[6px] items-center justify-center ${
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
               className={`pointer-events-auto fixed inset-x-0 z-30 py-[1.5px] flex flex-col border-(--fnx-hairline) bg-(--fnx-bg) text-(--fnx-fg) ${
                  frameActive
                     ? dockBottom
                        ? 'bottom-0'
                        : 'top-0'
                     : dockBottom
                       ? 'bottom-0 border-t'
                       : 'top-0 border-b'
               } ${autoHide || isFullscreen ? 'shadow-2xl' : ''}`}
            >
               {appMode ? (
                  /* Standalone Web App Titlebar (36px) */
                  <div
                     onMouseDown={handleTitlebarMouseDown}
                     style={{ height: '36px' }}
                     className="flex w-full items-center justify-between gap-2 bg-(--fnx-bg) px-2 select-none"
                  >
                     <div className="flex min-w-0 items-center gap-1.5">
                        {winControlsLeft && <WindowControls />}
                        <div className="flex items-center gap-0.5">
                           <button
                              type="button"
                              disabled={!canBack}
                              onClick={() => hudIpc({ type: 'GO_BACK' })}
                              title={translate(zh, 'hud.nav.back_alt_left')}
                              className="flex size-6 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:opacity-30"
                           >
                              <ChevronLeft className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              disabled={!canForward}
                              onClick={() => hudIpc({ type: 'GO_FORWARD' })}
                              title={translate(zh, 'hud.nav.forward_alt_right')}
                              className="flex size-6 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:opacity-30"
                           >
                              <ChevronRight className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={(e) => {
                                 if (progress.active && progress.pct < 100) {
                                    hudIpc({ type: 'STOP_LOADING' });
                                 } else if (e.shiftKey) {
                                    hudIpc({
                                       type: 'HARD_RELOAD',
                                       clear_site_data: false,
                                    });
                                 } else {
                                    hudIpc({ type: 'RELOAD' });
                                 }
                              }}
                              title={
                                 progress.active && progress.pct < 100
                                    ? translate(zh, 'hud.nav.stop_loading')
                                    : translate(
                                         zh,
                                         'hud.nav.reload_ctrl_r_hint',
                                      )
                              }
                              className="flex size-6 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              {progress.active && progress.pct < 100 ? (
                                 <X className="size-3.5" />
                              ) : (
                                 <RotateCw className="size-3" />
                              )}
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
                           className={`flex size-6 cursor-pointer items-center justify-center rounded-(--r-sm) transition-colors ${
                              alwaysOnTop
                                 ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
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
                              {translate(
                                 zh,
                                 'hud.webapp.open_in_browser_short',
                              )}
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
                     {/* Row 1: Compact Tab Bar (Deck / Zen mode — Brand Logo top-left + sleek editor tabs) */}
                     {!isVertical && !isSingleRow && (
                        <div
                           onMouseDown={handleTitlebarMouseDown}
                           style={{ height: titlebarHeight }}
                           className="flex w-full items-center pl-2"
                        >
                           {winControlsLeft && <WindowControls />}
                           <BrandLogoButton />
                           {config.incognito && (
                              <span className="ml-1.5 self-center rounded-full bg-[var(--fnx-incog-accent,#8b5cf6)]/18 px-2 py-0.5 text-[10.5px] font-medium text-[var(--fnx-incog-accent,#8b5cf6)]">
                                 InPrivate
                              </span>
                           )}
                           <TabStrip />
                           {!winControlsLeft && <WindowControls />}
                        </div>
                     )}

                     {/* NavBar (Deck, Vertical, or Minimal Single-Row mode) */}
                     <div
                        onMouseDown={handleTitlebarMouseDown}
                        className="flex w-full items-center"
                     >
                        {(isVertical || isSingleRow) && winControlsLeft && (
                           <WindowControls />
                        )}
                        <div className="min-w-0 flex-1">
                           <NavBar
                              showVertToggle={isVertical}
                              vertHidden={vertHidden}
                              onToggleVertHidden={() =>
                                 setVertHidden((v) => !v)
                              }
                              inlineTabs={isSingleRow}
                              dualRow={!isVertical && !isSingleRow}
                              viewportWidth={viewportWidth}
                           />
                        </div>
                        {(isVertical || isSingleRow) && !winControlsLeft && (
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
            </header>
         )}

         {/* Slim loading progress line flush with the rounded viewport frame edges */}
         {progress.active && (
            <div
               style={
                  frameActive
                     ? {
                          top: 'calc(var(--fnx-frame-top, 40px) + 1px)',
                          left: `var(--fnx-frame-left, ${SHELL_METRICS.frameInset}px)`,
                          right: `var(--fnx-frame-right, ${SHELL_METRICS.frameInset}px)`,
                          height: `${SHELL_METRICS.frameRadius}px`,
                          borderTopLeftRadius: `${SHELL_METRICS.frameRadius}px`,
                          borderTopRightRadius: `${SHELL_METRICS.frameRadius}px`,
                          zIndex: HUD_Z.progressFramed,
                       }
                     : {
                          top: 'var(--fnx-frame-top, 40px)',
                          left: 0,
                          right: 0,
                          height: '2px',
                          zIndex: HUD_Z.progressFlat,
                       }
               }
               className="pointer-events-none fixed overflow-hidden"
            >
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  className={`h-[2px] bg-(--fnx-accent) transition-[width] duration-200 ease-out ${
                     progress.pct < 99 ? 'rounded-r-full' : ''
                  }`}
                  style={{ width: `${progress.pct}%` }}
               />
            </div>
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
                  top: dockBottom
                     ? frameActive
                        ? SHELL_METRICS.frameInset
                        : 0
                     : topbarHeight,
                  height: `calc(100vh - ${topbarHeight + (frameActive ? SHELL_METRICS.frameInset : 0)}px)`,
                  width:
                     vertAutoExpand && !vertHover
                        ? `${SHELL_METRICS.sidePanelRailWidth}px`
                        : vertWidth,
                  [vertSide === 'right' ? 'right' : 'left']:
                     vertSide === spSide ? spWidth : 0,
                  zIndex: HUD_Z.shellRail,
               }}
               className={`pointer-events-auto fixed flex flex-col bg-(--fnx-bg) text-(--fnx-fg) transition-[width,left,right] duration-150 ${
                  vertSide === spSide && spWidth > 0
                     ? vertSide === 'right'
                        ? 'border-r border-(--fnx-hairline)'
                        : 'border-l border-(--fnx-hairline)'
                     : ''
               } ${
                  frameActive
                     ? ''
                     : vertSide === 'right'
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
               topOffset={
                  chromeHidden
                     ? 0
                     : dockBottom
                       ? frameActive
                          ? SHELL_METRICS.frameInset
                          : 0
                       : topbarHeight
               }
               bottomOffset={
                  chromeHidden
                     ? 0
                     : dockBottom
                       ? topbarHeight
                       : frameActive
                         ? SHELL_METRICS.frameInset
                         : 0
               }
               sideOffset={0}
               onWidthChange={setSpWidth}
               frameActive={frameActive}
               chromeHidden={chromeHidden || Boolean(appMode)}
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

         {/* Unified HUD Find-in-Page Bar (Ctrl+F) */}
         <div className="pointer-events-auto">
            <FindBar />
         </div>

         {/* Bottom-Left Link Hover URL Status Pill */}
         {hoverLinkUrl && !overlayActive && (
            <div
               data-hud-region="passive"
               style={{
                  left: `calc(var(--fnx-frame-left, ${SHELL_METRICS.frameInset}px) + 6px)`,
                  bottom: `calc(var(--fnx-frame-bottom, ${SHELL_METRICS.frameInset}px) + 6px)`,
                  zIndex: HUD_Z.toast,
               }}
               className="pointer-events-none fixed max-w-[min(460px,62vw)] truncate rounded-md border border-(--fnx-hairline-hover) bg-(--fnx-panel) px-2 py-0.5 font-mono text-[11px] text-(--fnx-secondary)"
            >
               {hoverLinkUrl}
            </div>
         )}

         {/* Download Completion Quick-Open Toast Card */}
         {completedDownloadToast && (
            <div
               data-hud-region="overlay"
               onMouseDown={(e) => e.stopPropagation()}
               style={{
                  top: 'calc(var(--fnx-frame-top, 40px) + 10px)',
                  right: `calc(var(--fnx-frame-right, ${SHELL_METRICS.frameInset}px) + 14px)`,
                  zIndex: HUD_Z.toast,
               }}
               className="fnx-anim-pop pointer-events-auto fixed flex w-[300px] flex-col gap-2 rounded-[10px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-3 text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_5%,transparent)]"
            >
               <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-(--fnx-success)" />
                  <div className="min-w-0 flex-1">
                     <div className="text-[11px] font-medium text-(--fnx-muted)">
                        {zh ? '下载已完成' : 'Download complete'}
                     </div>
                     <div
                        className="truncate text-[12.5px] font-semibold text-(--fnx-fg)"
                        title={completedDownloadToast.name}
                     >
                        {completedDownloadToast.name}
                     </div>
                  </div>
                  <button
                     type="button"
                     onClick={dismissCompletedDownload}
                     className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     title={zh ? '关闭' : 'Dismiss'}
                  >
                     <X className="size-3" />
                  </button>
               </div>
               <div className="flex items-center gap-1.5">
                  <button
                     type="button"
                     onClick={() => {
                        hudIpc({
                           type: 'OPEN_DOWNLOAD_FILE',
                           id: completedDownloadToast.id,
                           filename: completedDownloadToast.name,
                        });
                        dismissCompletedDownload();
                     }}
                     className="flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-(--fnx-accent) px-2.5 text-[11.5px] font-semibold text-(--fnx-on-accent) transition-opacity hover:opacity-90"
                  >
                     <ExternalLink className="size-3" />
                     <span>{zh ? '打开文件' : 'Open file'}</span>
                  </button>
                  <button
                     type="button"
                     onClick={() => {
                        hudIpc({
                           type: 'REVEAL_DOWNLOAD_FILE',
                           id: completedDownloadToast.id,
                           filename: completedDownloadToast.name,
                        });
                        dismissCompletedDownload();
                     }}
                     className="flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 text-[11.5px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                  >
                     <FolderOpen className="size-3" />
                     <span>{zh ? '文件夹' : 'Folder'}</span>
                  </button>
               </div>
            </div>
         )}

         {/* Floating Toast Notification */}
         {toast.visible && (
            <div
               data-hud-region="passive"
               style={{ zIndex: HUD_Z.toast }}
               className="pointer-events-none fixed right-5 bottom-5 max-w-sm rounded-(--r-md) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) px-3.5 py-2 text-[12.5px] font-medium text-(--fnx-fg)"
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
