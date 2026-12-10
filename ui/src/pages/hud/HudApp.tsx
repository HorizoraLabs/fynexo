import React, { useEffect, useRef, useState } from 'react';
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
      isFullscreen,
      fullscreenPeek,
      setFullscreenPeek,
      progress,
      toast,
      activePopover,
      activeModal,
      tabCtxMenu,
      omniboxFocused,
      dismissAllOverlays,
      focusOmnibox,
      setActiveModal,
      requestLayoutSync,
   } = useHud();

   const [autoHideHover, setAutoHideHover] = useState(false);
   const [vertHover, setVertHover] = useState(false);
   const topbarRef = useRef<HTMLDivElement | null>(null);
   const vertRef = useRef<HTMLElement | null>(null);
   const [topbarHeight, setTopbarHeight] = useState(108);
   const [vertInsetWidth, setVertInsetWidth] = useState(0);

   const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
   const visibleDesktop = topbar.visible_on_desktop !== false;
   const layout = String(topbar.layout || 'deck').toLowerCase();
   const isVertical = layout === 'vertical';
   const isCompact = layout === 'compact' || layout === 'single';
   const dockBottom =
      String(topbar.dock_position || 'top').toLowerCase() === 'bottom';
   const autoHide = Boolean(topbar.auto_hide);
   const vertSide = String(topbar.vertical_side || 'left').toLowerCase();
   const vertAutoExpand = Boolean(topbar.vertical_auto_expand);
   const vertWidth = String(topbar.vertical_width || '216px');
   const titlebarHeight = String(topbar.titlebar_height || '38px');
   const winControlsLeft =
      String(
         styles.tokens?.window_controls_position || 'right',
      ).toLowerCase() === 'left';
   const spSide = String(config.side_panel_side || 'right').toLowerCase();

   const overlayActive =
      omniboxFocused || activePopover !== null || activeModal !== null;
   const chromeHidden =
      !visibleDesktop ||
      (isFullscreen && !fullscreenPeek && !overlayActive) ||
      (autoHide && !autoHideHover && !overlayActive);

   useEffect(() => {
      const el = topbarRef.current;
      if (!el) return;
      const measure = () => {
         setTopbarHeight(Math.round(el.getBoundingClientRect().height) || 104);
         requestLayoutSync();
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
   }, [chromeHidden, layout, topbar.bookmarks_bar, requestLayoutSync]);

   useEffect(() => {
      const el = vertRef.current;
      if (!el || chromeHidden || !isVertical) {
         setVertInsetWidth(0);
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
      activePopover || activeModal || tabCtxMenu || omniboxFocused,
   );

   const handleTitlebarMouseDown = (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      if (e.detail === 2) {
         hudIpc({ type: 'WINDOW_MAXIMIZE' });
      } else {
         hudIpc({ type: 'WINDOW_DRAG' });
      }
   };

   return (
      <div
         className="pointer-events-none fixed inset-0 overflow-hidden"
         onMouseLeave={() => {
            if (fullscreenPeek) setFullscreenPeek(false);
            if (autoHideHover) setAutoHideHover(false);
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
                  if (isFullscreen) setFullscreenPeek(true);
                  if (autoHide) setAutoHideHover(true);
               }}
               className={`pointer-events-auto fixed inset-x-0 z-40 h-[5px] ${
                  dockBottom ? 'bottom-0' : 'top-0'
               }`}
            />
         )}

         {/* Main Chrome Topbar */}
         {!chromeHidden && (
            <header
               ref={topbarRef}
               id="__fynexo_topbar__"
               data-hud-chrome="topbar"
               data-fnx="topbar"
               className={`pointer-events-auto fixed inset-x-0 z-30 flex flex-col border-[var(--fnx-hairline)] bg-(--fnx-bg) text-(--fnx-fg) ${
                  dockBottom ? 'bottom-0 border-t' : 'top-0 border-b'
               }`}
            >
               {/* Row 1: Titlebar with TabStrip (Deck mode) */}
               {!isVertical && !isCompact && (
                  <div
                     onMouseDown={handleTitlebarMouseDown}
                     style={{ height: titlebarHeight }}
                     className="flex w-full items-center pt-1"
                  >
                     {winControlsLeft && <WindowControls />}
                     {config.incognito && (
                        <span className="ml-2 rounded-full bg-[var(--fnx-incog-accent,#8b5cf6)]/18 px-2 py-0.5 text-[10.5px] font-medium text-[var(--fnx-incog-accent,#8b5cf6)]">
                           InPrivate
                        </span>
                     )}
                     <TabStrip />
                     {!winControlsLeft && <WindowControls />}
                  </div>
               )}

               {/* Compact single-row layout */}
               {isCompact && (
                  <div
                     onMouseDown={handleTitlebarMouseDown}
                     className="flex w-full items-center"
                  >
                     {winControlsLeft && <WindowControls />}
                     <div className="flex min-w-0 flex-1 items-center">
                        <TabStrip compact />
                        <div className="min-w-[320px] flex-1">
                           <NavBar compact />
                        </div>
                     </div>
                     {!winControlsLeft && <WindowControls />}
                  </div>
               )}

               {/* Deck or Vertical mode NavBar */}
               {!isCompact && (
                  <div
                     onMouseDown={
                        isVertical ? handleTitlebarMouseDown : undefined
                     }
                     className="flex w-full items-center pb-0.5"
                  >
                     {isVertical && winControlsLeft && <WindowControls />}
                     <div className="min-w-0 flex-1">
                        <NavBar />
                     </div>
                     {isVertical && !winControlsLeft && <WindowControls />}
                  </div>
               )}

               {/* Bookmarks Bar */}
               <BookmarksBar />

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

         {/* Vertical Sidebar (when layout === 'vertical') */}
         {!chromeHidden && isVertical && (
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
                     ? 'border-l border-[var(--fnx-hairline)]'
                     : 'border-r border-[var(--fnx-hairline)]'
               }`}
            >
               <TabStrip vertical />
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
