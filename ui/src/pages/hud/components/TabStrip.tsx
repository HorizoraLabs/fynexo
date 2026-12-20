import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ChevronsLeft,
   ChevronsRight,
   Minus,
   Moon,
   PanelTop,
   Pin,
   Plus,
   RefreshCw,
   Settings,
   Square,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import UI_DEFAULTS from '@/lib/defaults.json';
import { formatHost } from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';
import { CONTAINER_COLOR_MAP } from '../containers';
import type { TabGroup, TabItem } from '../types';
import { translate } from '@/lib/i18n';

const GROUP_COLOR_MAP: Record<string, string> = {
   blue: '#60a5fa',
   purple: '#a78bfa',
   emerald: '#34d399',
   amber: '#fbbf24',
   rose: '#fb7185',
   cyan: '#22d3ee',
};

export const WindowControls: React.FC<{ withDivider?: boolean }> = ({
   withDivider = false,
}) => {
   const { styles, tabsState, config, setActivePopover, setActiveModal, zh } =
      useHud();
   const ctrlStyle = String(
      styles.tokens?.window_controls_style ||
         UI_DEFAULTS.tokens.window_controls_style,
   ).toLowerCase();

   const requestClose = () => {
      if (config.confirm_window_close !== false && tabsState.tabs.length > 1) {
         setActivePopover(null);
         setActiveModal('confirm_close');
      } else {
         hudIpc({ type: 'WINDOW_CLOSE' });
      }
   };

   if (ctrlStyle === 'macos') {
      return (
         <div
            className="group/mac flex shrink-0 items-center gap-2 px-2.5"
            onMouseDown={(e) => e.stopPropagation()}
         >
            {withDivider && (
               <span
                  aria-hidden="true"
                  className="mr-1 h-4 w-px shrink-0 bg-(--fnx-hairline-hover)"
               />
            )}
            <button
               type="button"
               onClick={requestClose}
               title={translate(zh, 'hud.tab.close')}
               className="flex h-3 w-3 cursor-pointer items-center justify-center rounded-full bg-[#ff5f57] text-black/75 transition-all hover:brightness-110"
            >
               <X className="size-2 stroke-[2.5] opacity-0 transition-opacity group-hover/mac:opacity-100" />
            </button>
            <button
               type="button"
               onClick={() => hudIpc({ type: 'WINDOW_MINIMIZE' })}
               title={translate(zh, 'hud.tab.minimize')}
               className="flex h-3 w-3 cursor-pointer items-center justify-center rounded-full bg-[#febc2e] text-black/75 transition-all hover:brightness-110"
            >
               <Minus className="size-2 stroke-[2.5] opacity-0 transition-opacity group-hover/mac:opacity-100" />
            </button>
            <button
               type="button"
               onClick={() => hudIpc({ type: 'WINDOW_MAXIMIZE' })}
               title={translate(zh, 'hud.tab.maximize')}
               className="flex h-3 w-3 cursor-pointer items-center justify-center rounded-full bg-[#28c840] text-black/75 transition-all hover:brightness-110"
            >
               <Plus className="size-2 stroke-[2.5] opacity-0 transition-opacity group-hover/mac:opacity-100" />
            </button>
         </div>
      );
   }

   return (
      <div
         className="flex shrink-0 items-center gap-2 px-3 pb-1"
         onMouseDown={(e) => e.stopPropagation()}
      >
         {withDivider && (
            <span
               aria-hidden="true"
               className="mr-1 h-4 w-px shrink-0 bg-(--fnx-hairline-hover)"
            />
         )}
         <button
            type="button"
            onClick={() => hudIpc({ type: 'WINDOW_MINIMIZE' })}
            title={translate(zh, 'hud.tab.minimize')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline)/70 bg-(--fnx-surface) text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
         >
            <Minus className="size-2.5" />
         </button>
         <button
            type="button"
            onClick={() => hudIpc({ type: 'WINDOW_MAXIMIZE' })}
            title={translate(zh, 'hud.tab.maximize_2')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline)/70 bg-(--fnx-surface) text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
         >
            <Square className="size-2" />
         </button>
         <button
            type="button"
            onClick={requestClose}
            title={translate(zh, 'hud.tab.close')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline)/70 bg-(--fnx-surface) text-(--fnx-secondary) transition-colors hover:border-transparent hover:bg-[#e81123] hover:text-white"
         >
            <X className="size-2.5" />
         </button>
      </div>
   );
};

export const TabStrip: React.FC<{
   vertical?: boolean;
   collapsed?: boolean;
}> = ({ vertical = false, collapsed = false }) => {
   const {
      config,
      styles,
      tabsState,
      zh,
      splitTabId,
      autoReloadMap,
      setTabCtxMenu,
      setHoverCard,
   } = useHud();

   const [dragTabId, setDragTabId] = useState<number | null>(null);
   const [dropTarget, setDropTarget] = useState<{
      id: number;
      edge: 'before' | 'after';
   } | null>(null);
   const hoverTimerRef = useRef<number | null>(null);
   const listContainerRef = useRef<HTMLDivElement | null>(null);
   const droppedInsideStripRef = useRef(false);
   const dragCancelledRef = useRef(false);
   const lastDragPosRef = useRef<{ x: number; y: number } | null>(null);

   useEffect(() => {
      if (dragTabId === null) return;
      const onKey = (ev: KeyboardEvent) => {
         if (ev.key === 'Escape') dragCancelledRef.current = true;
      };
      const onDocDragOver = (ev: DragEvent) => {
         if (ev.clientX !== 0 || ev.clientY !== 0) {
            lastDragPosRef.current = { x: ev.clientX, y: ev.clientY };
         }
      };
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('dragover', onDocDragOver, true);
      return () => {
         window.removeEventListener('keydown', onKey, true);
         window.removeEventListener('dragover', onDocDragOver, true);
      };
   }, [dragTabId]);

   useEffect(() => {
      return () => {
         if (hoverTimerRef.current) {
            window.clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
         }
      };
   }, []);

   useEffect(() => {
      const container = listContainerRef.current;
      if (!container) return;
      const activeEl = container.querySelector<HTMLElement>(
         '[data-active="1"]',
      );
      if (activeEl) {
         activeEl.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
            behavior: 'smooth',
         });
      }
   }, [tabsState.active_id, vertical, collapsed]);

   const tabs = tabsState.tabs;
   const groups = tabsState.groups ?? [];
   const groupById = useMemo(() => {
      const m = new Map<string, TabGroup>();
      for (const g of groups) m.set(g.id, g);
      return m;
   }, [groups]);

   const tabStyle = (styles.tabs ?? {}) as Record<string, unknown>;
   const tabHeight = String(tabStyle.height || UI_DEFAULTS.tabs.height);
   const tabWidth = String(tabStyle.width || UI_DEFAULTS.tabs.width);
   const tabMinWidth = String(tabStyle.min_width || UI_DEFAULTS.tabs.min_width);
   const closeHoverOnly = tabStyle.close_on_hover_only !== false;
   const fusedChromeTabs =
      !vertical &&
      String(styles.topbar?.dock_position || 'top').toLowerCase() !== 'bottom';

   const dockBottom =
      String(styles.topbar?.dock_position || 'top').toLowerCase() === 'bottom';
   const vertSide =
      String(
         styles.topbar?.vertical_side || UI_DEFAULTS.topbar.vertical_side,
      ).toLowerCase() === 'right'
         ? 'right'
         : 'left';

   const scheduleHoverCard = (tab: TabItem, el: HTMLElement, delayMs = 360) => {
      if (config.tab_hover_preview === false) return;
      const rect = el.getBoundingClientRect();
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = window.setTimeout(() => {
         if (vertical) {
            if (vertSide === 'right') {
               setHoverCard({
                  tab,
                  x: rect.left - 12,
                  y: rect.top,
                  placement: 'left',
               });
            } else {
               setHoverCard({
                  tab,
                  x: rect.right + 12,
                  y: rect.top,
                  placement: 'right',
               });
            }
         } else if (dockBottom) {
            setHoverCard({
               tab,
               x: rect.left,
               y: rect.top - 8,
               placement: 'top',
            });
         } else {
            setHoverCard({
               tab,
               x: rect.left,
               y: rect.bottom + 6,
               placement: 'bottom',
            });
         }
      }, delayMs);
   };

   const clearHoverCard = () => {
      if (hoverTimerRef.current) {
         window.clearTimeout(hoverTimerRef.current);
         hoverTimerRef.current = null;
      }
      setHoverCard(null);
   };

   const handleTabDoubleClick = (tab: TabItem) => {
      const act = String(config.tab_dblclick_action || 'none');
      if (act === 'close') hudIpc({ type: 'CLOSE_TAB', id: tab.id });
      else if (act === 'reload') hudIpc({ type: 'RELOAD_TAB', id: tab.id });
      else if (act === 'duplicate')
         hudIpc({ type: 'DUPLICATE_TAB', id: tab.id });
      else if (act === 'pin') hudIpc({ type: 'TOGGLE_PIN_TAB', id: tab.id });
      else if (act === 'mute') hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tab.id });
   };

   const handleWheel = (e: React.WheelEvent) => {
      if (!config.wheel_switch_tabs || tabs.length < 2) return;
      e.preventDefault();
      const curIdx = tabs.findIndex(
         (t) => t.id === tabsState.active_id || t.is_active,
      );
      if (curIdx < 0) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = tabs[(curIdx + dir + tabs.length) % tabs.length];
      if (next) hudIpc({ type: 'SWITCH_TAB', id: next.id });
   };

   const clearDragState = () => {
      setDragTabId(null);
      setDropTarget(null);
   };

   const handleTabDragOver = (
      e: React.DragEvent,
      targetTab: TabItem,
   ) => {
      if (dragTabId === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragTabId === targetTab.id) {
         if (dropTarget !== null) setDropTarget(null);
         return;
      }
      const fromIdx = tabs.findIndex((t) => t.id === dragTabId);
      const toIdx = tabs.findIndex((t) => t.id === targetTab.id);
      if (fromIdx < 0 || toIdx < 0) return;
      if (Boolean(tabs[fromIdx].pinned) !== Boolean(targetTab.pinned)) {
         if (dropTarget !== null) setDropTarget(null);
         return;
      }
      const edge: 'before' | 'after' = fromIdx < toIdx ? 'after' : 'before';
      if (dropTarget?.id !== targetTab.id || dropTarget.edge !== edge) {
         setDropTarget({ id: targetTab.id, edge });
      }
   };

   const handleTabDrop = (e: React.DragEvent, targetTab: TabItem) => {
      e.preventDefault();
      droppedInsideStripRef.current = true;
      if (dragTabId !== null && dragTabId !== targetTab.id) {
         const fromTab = tabs.find((t) => t.id === dragTabId);
         if (fromTab && Boolean(fromTab.pinned) === Boolean(targetTab.pinned)) {
            hudIpc({
               type: 'REORDER_TAB',
               from_id: dragTabId,
               to_id: targetTab.id,
            });
         }
      }
      clearDragState();
   };

   const handleTabDragEnd = (e: React.DragEvent, tab: TabItem) => {
      const droppedInside = droppedInsideStripRef.current;
      const wasCancelled = dragCancelledRef.current;
      const lastPos = lastDragPosRef.current;
      droppedInsideStripRef.current = false;
      dragCancelledRef.current = false;
      lastDragPosRef.current = null;
      clearDragState();
      if (
         droppedInside ||
         wasCancelled ||
         tabs.length <= 1 ||
         String(config.window_mode || 'multi').toLowerCase() === 'single'
      ) {
         return;
      }
      const hasEventCoords = e.clientX !== 0 || e.clientY !== 0;
      const cx = hasEventCoords ? e.clientX : lastPos?.x ?? 0;
      const cy = hasEventCoords ? e.clientY : lastPos?.y ?? 0;
      if (!hasEventCoords && !lastPos) return;

      const rect = listContainerRef.current?.getBoundingClientRect();
      const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
      const vertSide = String(topbar.vertical_side || 'left').toLowerCase();
      const dockBottom =
         String(topbar.dock_position || 'top').toLowerCase() === 'bottom';
      const outsideViewport =
         cx < -10 ||
         cy < -10 ||
         cx > (window.innerWidth || 1280) + 10 ||
         cy > (window.innerHeight || 720) + 10;
      const farFromStrip = rect
         ? vertical
            ? vertSide === 'right'
               ? cx < rect.left - 56 || cx > rect.right + 24
               : cx > rect.right + 56 || cx < rect.left - 24
            : dockBottom
              ? cy < rect.top - 48 || cy > rect.bottom + 24
              : cy > rect.bottom + 48 || cy < rect.top - 24
         : false;
      if (outsideViewport || farFromStrip) {
         hudIpc({ type: 'DETACH_TAB', id: tab.id });
      }
   };

   const handleStripExternalDragOver = (e: React.DragEvent) => {
      if (dragTabId !== null) {
         e.preventDefault();
         e.dataTransfer.dropEffect = 'move';
         return;
      }
      const types = e.dataTransfer?.types;
      if (types && (types.includes('text/uri-list') || types.includes('text/plain'))) {
         e.preventDefault();
         const ea = e.dataTransfer.effectAllowed || '';
         e.dataTransfer.dropEffect =
            ea === 'move' ? 'move' : ea === 'link' ? 'link' : 'copy';
      }
   };

   const handleStripExternalDrop = (e: React.DragEvent) => {
      if (dragTabId !== null) {
         e.preventDefault();
         droppedInsideStripRef.current = true;
         clearDragState();
         return;
      }
      const raw =
         e.dataTransfer?.getData('text/uri-list') ||
         e.dataTransfer?.getData('text/plain') ||
         '';
      const firstLine = raw
         .split(/\r?\n/)
         .map((l) => l.trim())
         .find((l) => l && !l.startsWith('#'));
      if (firstLine && /^https?:\/\//i.test(firstLine)) {
         e.preventDefault();
         hudIpc({ type: 'NEW_TAB', url: firstLine });
      }
   };

   const renderGroupChip = (grp: TabGroup, isVert: boolean) => {
      const col = GROUP_COLOR_MAP[grp.color] || '#60a5fa';
      return (
         <button
            key={`${isVert ? 'vgrp' : 'grp'}_${grp.id}`}
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() =>
               hudIpc({
                  type: 'TOGGLE_TAB_GROUP_COLLAPSE',
                  group_id: grp.id,
               })
            }
            className={
               isVert
                  ? 'mt-1 inline-flex h-6 w-fit cursor-pointer items-center gap-1.5 rounded-full px-2 text-[11px] font-medium transition-opacity hover:opacity-90'
                  : `inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium transition-opacity hover:opacity-90 ${
                       fusedChromeTabs ? 'mr-0.5 mb-1.5' : ''
                    }`
            }
            style={
               isVert
                  ? { color: col, background: `${col}18` }
                  : { borderColor: col, color: col, background: `${col}1c` }
            }
            title={
               grp.collapsed
                  ? translate(zh, 'hud.tab.expand_group')
                  : translate(zh, 'hud.tab.collapse_group')
            }
         >
            <span
               className="h-1.5 w-1.5 rounded-full"
               style={{ background: col }}
            />
            <span className={isVert ? 'truncate' : 'max-w-[90px] truncate'}>
               {grp.title}
            </span>
         </button>
      );
   };

   const renderTab = (tab: TabItem, idx = -1) => {
      const isActive = tab.id === tabsState.active_id || tab.is_active;
      const isDragging = dragTabId === tab.id;
      const dropEdge =
         dropTarget && dropTarget.id === tab.id && dragTabId !== tab.id
            ? dropTarget.edge
            : null;
      const nextTab = idx >= 0 ? tabs[idx + 1] : undefined;
      const nextIsActive = Boolean(
         nextTab && (nextTab.id === tabsState.active_id || nextTab.is_active),
      );
      const showRightSep =
         fusedChromeTabs && !isActive && !nextIsActive && Boolean(nextTab);
      const isSplit = splitTabId > 0 && splitTabId === tab.id;
      const grp = tab.group_id ? groupById.get(tab.group_id) : undefined;
      const grpColor = grp
         ? GROUP_COLOR_MAP[grp.color] || '#60a5fa'
         : undefined;
      const containerColor = tab.container
         ? CONTAINER_COLOR_MAP[tab.container]
         : undefined;
      const autoReloadSecs = autoReloadMap[tab.id] || 0;

      return (
         <div
            key={tab.id}
            data-fnx="tab-item"
            data-active={isActive ? '1' : '0'}
            draggable
            onDragStart={(e) => {
               clearHoverCard();
               dragCancelledRef.current = false;
               droppedInsideStripRef.current = false;
               setDragTabId(tab.id);
               e.dataTransfer.effectAllowed = 'move';
               e.dataTransfer.setData('text/plain', String(tab.id));
            }}
            onDragOver={(e) => handleTabDragOver(e, tab)}
            onDragLeave={(e) => {
               if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (dropTarget?.id === tab.id) setDropTarget(null);
               }
            }}
            onDrop={(e) => handleTabDrop(e, tab)}
            onDragEnd={(e) => handleTabDragEnd(e, tab)}
            onMouseDown={(e) => {
               e.stopPropagation();
               clearHoverCard();
               if (e.button === 1) {
                  e.preventDefault();
                  hudIpc({ type: 'CLOSE_TAB', id: tab.id });
               } else if (e.button === 0 && !isActive) {
                  hudIpc({ type: 'SWITCH_TAB', id: tab.id });
               }
            }}
            onDoubleClick={(e) => {
               e.stopPropagation();
               handleTabDoubleClick(tab);
            }}
            onContextMenu={(e) => {
               e.preventDefault();
               e.stopPropagation();
               clearHoverCard();
               setTabCtxMenu({ tab, x: e.clientX, y: e.clientY });
            }}
            onMouseEnter={(e) => scheduleHoverCard(tab, e.currentTarget, 340)}
            onMouseLeave={clearHoverCard}
            style={
               vertical
                  ? { height: '32px' }
                  : tab.pinned
                    ? {
                         height: fusedChromeTabs ? '100%' : tabHeight,
                         width: '36px',
                         minWidth: '36px',
                      }
                    : {
                         height: fusedChromeTabs ? '100%' : tabHeight,
                         flex: `0 1 ${tabWidth}`,
                         minWidth: tabMinWidth,
                         maxWidth: tabWidth,
                      }
            }
            className={`group relative flex shrink-0 cursor-pointer items-center gap-1 pb-1 px-1.5 transition-colors min-h-8 ${
               fusedChromeTabs
                  ? isActive
                     ? 'z-10 rounded-t-lg border-0 bg-gradient-to-b from-[color-mix(in_srgb,var(--fnx-fg)_5%,var(--fnx-panel))] to-(--fnx-panel) font-semibold text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_10%,transparent),inset_1px_0_0_color-mix(in_srgb,var(--fnx-fg)_6%,transparent),inset_-1px_0_0_color-mix(in_srgb,var(--fnx-fg)_6%,transparent),0_-1px_8px_rgba(0,0,0,0.22)]'
                     : 'rounded-t-lg border-0 bg-transparent text-(--fnx-secondary)/75 hover:bg-(--fnx-hover)/55 hover:text-(--fnx-fg)'
                  : isActive
                    ? 'rounded-(--r-md) border border-[color-mix(in_srgb,var(--fnx-fg)_10%,transparent)] bg-[color-mix(in_srgb,var(--fnx-fg)_4%,var(--fnx-panel))] font-semibold text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_12%,transparent),0_1px_3px_rgba(0,0,0,0.2)]'
                    : 'rounded-(--r-md) border border-transparent bg-transparent text-(--fnx-secondary)/75 hover:bg-(--fnx-hover)/75 hover:text-(--fnx-fg)'
            } ${tab.pinned && !vertical ? 'justify-center px-0' : ''} ${
               isDragging ? 'opacity-40' : tab.suspended ? 'opacity-75' : ''
            }`}
         >
            {/* Drag-to-reorder insertion indicator */}
            {dropEdge && (
               <span
                  aria-hidden="true"
                  className={
                     vertical
                        ? `pointer-events-none absolute inset-x-1.5 z-20 h-[2px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${
                             dropEdge === 'before' ? '-top-[1px]' : '-bottom-[1px]'
                          }`
                        : `pointer-events-none absolute top-1.5 bottom-1.5 z-20 w-[2.5px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${
                             dropEdge === 'before' ? '-left-[1px]' : '-right-[1px]'
                          }`
                  }
               />
            )}
            {/* Inverted concave bottom fillets fusing active tab into NavBar */}
            {fusedChromeTabs && isActive && (
               <>
                  <svg
                     aria-hidden="true"
                     viewBox="0 0 8 8"
                     className="pointer-events-none absolute -left-2 bottom-0 h-2 w-2 text-(--fnx-panel)"
                  >
                     <path d="M8 0A8 8 0 0 1 0 8H8Z" fill="currentColor" />
                  </svg>
                  <svg
                     aria-hidden="true"
                     viewBox="0 0 8 8"
                     className="pointer-events-none absolute -right-2 bottom-0 h-2 w-2 text-(--fnx-panel)"
                  >
                     <path d="M0 0A8 8 0 0 0 8 8H0Z" fill="currentColor" />
                  </svg>
               </>
            )}

            {/* Subtle vertical separator between consecutive inactive tabs */}
            {showRightSep && (
               <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-0 h-5 w-px -translate-y-1/2 bg-(--fnx-hairline-hover) transition-opacity group-hover:opacity-0"
               />
            )}

            {/* Group or Multi-Account Container indicator bar */}
            {(grpColor || containerColor) && (
               <span
                  className={`pointer-events-none absolute left-2.5 right-2.5 h-[2px] rounded-full ${
                     fusedChromeTabs ? 'top-0' : 'bottom-0'
                  }`}
                  style={{ background: containerColor || grpColor }}
               />
            )}

            {/* Favicon / emblem */}
            <div className="relative flex size-5 shrink-0 items-center justify-center">
               <SiteEmblem
                  url={tab.url}
                  title={tab.title}
                  incognito={Boolean(tab.private_ephemeral || config.incognito)}
                  size="sm"
                  bare
               />
               {tab.suspended && (
                  <Moon className="absolute -right-1.5 -bottom-1.5 h-3 w-3 rounded-full bg-(--fnx-bg) p-[1px] text-(--fnx-secondary)" />
               )}
            </div>

            {/* Title (hidden for pinned horizontal tabs) */}
            {(!tab.pinned || vertical) && (
               <span className="min-w-0 text-xs flex-1 truncate">
                  {tab.title ||
                     formatHost(tab.url) ||
                     translate(zh, 'hud.tab.new_tab')}
               </span>
            )}

            {/* Split or Auto-Reload badge */}
            {autoReloadSecs > 0 && !tab.pinned && (
               <span
                  title={translate(zh, 'hud.tab.auto_reload_badge', {
                     v0: String(autoReloadSecs),
                  })}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded bg-(--fnx-accent-bg) px-1 font-mono text-[9.5px] text-(--fnx-accent)"
               >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>{autoReloadSecs}s</span>
               </span>
            )}
            {isSplit && !tab.pinned && (
               <span className="rounded bg-(--fnx-accent-bg) px-1 font-mono text-[9.5px] text-(--fnx-accent)">
                  2
               </span>
            )}

            {/* Pinned icon in vertical mode */}
            {tab.pinned && vertical && (
               <Pin className="h-3 w-3 shrink-0 text-(--fnx-muted)" />
            )}

            {/* Audio / mute indicator */}
            {(tab.playing_audio || tab.muted) && !tab.pinned && (
               <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                     e.stopPropagation();
                     hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tab.id });
                  }}
                  title={
                     tab.muted
                        ? translate(zh, 'hud.tab.unmute')
                        : translate(zh, 'hud.tab.mute_tab')
                  }
                  className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-accent) hover:bg-[var(--fnx-elevated)]"
               >
                  {tab.muted ? (
                     <VolumeX className="h-3 w-3" />
                  ) : (
                     <Volume2 className="h-3 w-3" />
                  )}
               </button>
            )}

            {/* Close button */}
            {!tab.pinned && (
               <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                     e.stopPropagation();
                     hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                  }}
                  title={translate(zh, 'hud.tab.close_tab_ctrl_w')}
                  className={`flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-opacity hover:bg-[var(--fnx-elevated)] hover:text-(--fnx-fg) ${
                     closeHoverOnly && !isActive
                        ? 'opacity-0 group-hover:opacity-100'
                        : 'opacity-80 hover:opacity-100'
                  }`}
               >
                  <X className="size-2.5" />
               </button>
            )}
         </div>
      );
   };

   // Render tabs with collapsible group chips
   const renderedItems: React.ReactNode[] = [];
   const emittedGroups = new Set<string>();
   for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      if (tab.group_id && groupById.has(tab.group_id)) {
         const grp = groupById.get(tab.group_id)!;
         if (!emittedGroups.has(grp.id)) {
            emittedGroups.add(grp.id);
            renderedItems.push(renderGroupChip(grp, false));
         }
         if (grp.collapsed && tab.id !== tabsState.active_id) {
            continue;
         }
      }
      renderedItems.push(renderTab(tab, i));
   }

   if (vertical) {
      const vertAutoExpand = Boolean(styles.topbar?.vertical_auto_expand);
      const pinnedTabs = tabs.filter((t) => t.pinned);
      const regularTabs = tabs.filter((t) => !t.pinned);

      if (collapsed) {
         return (
            <div
               className="flex flex-1 flex-col items-center overflow-hidden py-2"
               onWheel={handleWheel}
            >
               <button
                  type="button"
                  onClick={() => hudIpc({ type: 'NEW_TAB' })}
                  title={translate(zh, 'hud.tab.new_tab_ctrl_t')}
                  className="mb-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) bg-(--fnx-surface)/80 text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Plus className="size-4" />
               </button>

               <div
                  ref={listContainerRef}
                  onDragOver={handleStripExternalDragOver}
                  onDrop={handleStripExternalDrop}
                  className="flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-1.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
               >
                  {tabs.map((tab) => {
                     const isActive =
                        tab.id === tabsState.active_id || tab.is_active;
                     const isDragging = dragTabId === tab.id;
                     const dropEdge =
                        dropTarget &&
                        dropTarget.id === tab.id &&
                        dragTabId !== tab.id
                           ? dropTarget.edge
                           : null;
                     return (
                        <button
                           key={tab.id}
                           type="button"
                           data-active={isActive ? '1' : '0'}
                           draggable
                           onDragStart={(e) => {
                              clearHoverCard();
                              droppedInsideStripRef.current = false;
                              dragCancelledRef.current = false;
                              setDragTabId(tab.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(tab.id));
                           }}
                           onDragOver={(e) => handleTabDragOver(e, tab)}
                           onDragLeave={(e) => {
                              if (
                                 !e.currentTarget.contains(
                                    e.relatedTarget as Node,
                                 )
                              ) {
                                 if (dropTarget?.id === tab.id)
                                    setDropTarget(null);
                              }
                           }}
                           onDrop={(e) => handleTabDrop(e, tab)}
                           onDragEnd={(e) => handleTabDragEnd(e, tab)}
                           onClick={() => {
                              clearHoverCard();
                              hudIpc({ type: 'SWITCH_TAB', id: tab.id });
                           }}
                           onMouseDown={(e) => {
                              clearHoverCard();
                              if (e.button === 1) {
                                 e.preventDefault();
                                 hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                              }
                           }}
                           onContextMenu={(e) => {
                              e.preventDefault();
                              clearHoverCard();
                              setTabCtxMenu({
                                 tab,
                                 x: e.clientX,
                                 y: e.clientY,
                              });
                           }}
                           onMouseEnter={(e) =>
                              scheduleHoverCard(tab, e.currentTarget, 240)
                           }
                           onMouseLeave={clearHoverCard}
                           aria-label={tab.title || formatHost(tab.url)}
                           className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) border transition-colors ${
                              isActive
                                 ? 'border-(--fnx-hairline) bg-(--fnx-panel) shadow-xs'
                                 : 'border-transparent bg-transparent hover:bg-(--fnx-hover)'
                           } ${
                              isDragging
                                 ? 'opacity-40'
                                 : tab.suspended
                                   ? 'opacity-55'
                                   : ''
                           }`}
                        >
                           {dropEdge && (
                              <span
                                 aria-hidden="true"
                                 className={`pointer-events-none absolute inset-x-1 z-20 h-[2px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${
                                    dropEdge === 'before'
                                       ? '-top-[2px]'
                                       : '-bottom-[2px]'
                                 }`}
                              />
                           )}
                           {isActive && (
                              <span className="absolute top-2 bottom-2 left-[3px] w-[3px] rounded-full bg-(--fnx-accent)" />
                           )}
                           <SiteEmblem
                              url={tab.url}
                              title={tab.title}
                              incognito={Boolean(
                                 tab.private_ephemeral || config.incognito,
                              )}
                              size="sm"
                              bare
                           />
                           {(tab.playing_audio || tab.muted) && (
                              <span
                                 aria-hidden="true"
                                 className="pointer-events-none absolute right-0.5 bottom-0.5 flex size-3.5 items-center justify-center rounded-full bg-(--fnx-bg) text-(--fnx-accent) shadow-xs"
                              >
                                 {tab.muted ? (
                                    <VolumeX className="size-2.5 text-(--fnx-muted)" />
                                 ) : (
                                    <Volume2 className="size-2.5" />
                                 )}
                              </span>
                           )}
                        </button>
                     );
                  })}
               </div>

               <div className="flex flex-col items-center gap-1.5 border-t border-(--fnx-hairline) pt-2">
                  <button
                     type="button"
                     onClick={() =>
                        hudIpc({
                           type: 'PATCH_HUD_PREFS',
                           vertical_auto_expand: false,
                        })
                     }
                     title={translate(zh, 'hud.tab.keep_sidebar_expanded')}
                     className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <ChevronsRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                     type="button"
                     onClick={() =>
                        hudIpc({
                           type: 'PATCH_HUD_PREFS',
                           topbar_layout: 'deck',
                        })
                     }
                     title={translate(zh, 'hud.tab.switch_to_top_tabs')}
                     className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <PanelTop className="h-3.5 w-3.5" />
                  </button>
               </div>
            </div>
         );
      }

      const regularNodes: React.ReactNode[] = [];
      const emittedVertGroups = new Set<string>();
      for (const tab of regularTabs) {
         if (tab.group_id && groupById.has(tab.group_id)) {
            const grp = groupById.get(tab.group_id)!;
            if (!emittedVertGroups.has(grp.id)) {
               emittedVertGroups.add(grp.id);
               regularNodes.push(renderGroupChip(grp, true));
            }
            if (grp.collapsed && tab.id !== tabsState.active_id) {
               continue;
            }
         }
         regularNodes.push(renderTab(tab));
      }

      return (
         <div
            className="flex flex-1 flex-col overflow-hidden"
            onWheel={handleWheel}
         >
            {/* Top New Tab & Collapse-to-Icons action row */}
            <div className="flex items-center gap-1 px-2 pt-2 pb-1.5">
               <button
                  type="button"
                  onClick={() => hudIpc({ type: 'NEW_TAB' })}
                  className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-(--r-md) bg-[var(--fnx-surface)]/80 px-2.5 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Plus className="size-4 shrink-0" />
                  <span className="truncate">
                     {translate(zh, 'hud.tab.new_tab_2')}
                  </span>
               </button>
               <button
                  type="button"
                  onClick={() =>
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        vertical_auto_expand: !vertAutoExpand,
                     })
                  }
                  title={
                     vertAutoExpand
                        ? translate(zh, 'hud.tab.pin_sidebar_expanded')
                        : translate(
                             zh,
                             'hud.tab.collapse_to_icon_rail_hover_to_expand',
                          )
                  }
                  className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                     vertAutoExpand
                        ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                        : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                  }`}
               >
                  {vertAutoExpand ? (
                     <ChevronsRight className="h-3.5 w-3.5" />
                  ) : (
                     <ChevronsLeft className="h-3.5 w-3.5" />
                  )}
               </button>
            </div>

            {/* Pinned tabs grid (Arc/Zen style) */}
            {pinnedTabs.length > 0 && (
               <div className="mx-2 mb-1.5 grid grid-cols-4 gap-1 border-b border-(--fnx-hairline) pb-2">
                  {pinnedTabs.map((pt) => {
                     const active =
                        pt.id === tabsState.active_id || pt.is_active;
                     const isDragging = dragTabId === pt.id;
                     const dropEdge =
                        dropTarget &&
                        dropTarget.id === pt.id &&
                        dragTabId !== pt.id
                           ? dropTarget.edge
                           : null;
                     return (
                        <button
                           key={pt.id}
                           type="button"
                           draggable
                           onDragStart={(e) => {
                              clearHoverCard();
                              droppedInsideStripRef.current = false;
                              dragCancelledRef.current = false;
                              setDragTabId(pt.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(pt.id));
                           }}
                           onDragOver={(e) => handleTabDragOver(e, pt)}
                           onDragLeave={(e) => {
                              if (
                                 !e.currentTarget.contains(
                                    e.relatedTarget as Node,
                                 )
                              ) {
                                 if (dropTarget?.id === pt.id)
                                    setDropTarget(null);
                              }
                           }}
                           onDrop={(e) => handleTabDrop(e, pt)}
                           onDragEnd={(e) => handleTabDragEnd(e, pt)}
                           onMouseDown={(e) => {
                              clearHoverCard();
                              if (e.button === 1) {
                                 e.preventDefault();
                                 hudIpc({ type: 'CLOSE_TAB', id: pt.id });
                              }
                           }}
                           onClick={() => {
                              clearHoverCard();
                              hudIpc({ type: 'SWITCH_TAB', id: pt.id });
                           }}
                           onContextMenu={(e) => {
                              e.preventDefault();
                              clearHoverCard();
                              setTabCtxMenu({
                                 tab: pt,
                                 x: e.clientX,
                                 y: e.clientY,
                              });
                           }}
                           onMouseEnter={(e) =>
                              scheduleHoverCard(pt, e.currentTarget, 260)
                           }
                           onMouseLeave={clearHoverCard}
                           aria-label={pt.title || formatHost(pt.url)}
                           className={`relative flex h-9 cursor-pointer items-center justify-center rounded-(--r-md) border transition-colors ${
                              active
                                 ? 'border-(--fnx-hairline) bg-(--fnx-panel) shadow-xs'
                                 : 'border-transparent bg-[var(--fnx-surface)]/55 hover:bg-(--fnx-hover)'
                           } ${isDragging ? 'opacity-40' : ''}`}
                        >
                           {dropEdge && (
                              <span
                                 aria-hidden="true"
                                 className={`pointer-events-none absolute top-1.5 bottom-1.5 z-20 w-[2px] rounded-full bg-(--fnx-accent) ${
                                    dropEdge === 'before'
                                       ? '-left-[2px]'
                                       : '-right-[2px]'
                                 }`}
                              />
                           )}
                           <SiteEmblem
                              url={pt.url}
                              title={pt.title}
                              incognito={Boolean(
                                 pt.private_ephemeral || config.incognito,
                              )}
                              size="sm"
                              bare
                           />
                           {(pt.playing_audio || pt.muted) && (
                              <span
                                 aria-hidden="true"
                                 className="pointer-events-none absolute top-0.5 right-0.5 flex size-3.5 items-center justify-center rounded-full bg-(--fnx-bg) text-(--fnx-accent) shadow-xs"
                              >
                                 {pt.muted ? (
                                    <VolumeX className="size-2.5 text-(--fnx-muted)" />
                                 ) : (
                                    <Volume2 className="size-2.5" />
                                 )}
                              </span>
                           )}
                        </button>
                     );
                  })}
               </div>
            )}

            {/* Regular vertical tab list */}
            <div
               ref={listContainerRef}
               onDragOver={handleStripExternalDragOver}
               onDrop={handleStripExternalDrop}
               className="flex flex-1 flex-col overflow-y-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
               {regularNodes}
            </div>

            {/* Quiet bottom rail: 1-click toggle back to Top Tabs + Preferences */}
            <div className="flex items-center justify-between border-t border-(--fnx-hairline) px-2 py-1.5">
               <button
                  type="button"
                  onClick={() =>
                     hudIpc({ type: 'PATCH_HUD_PREFS', topbar_layout: 'deck' })
                  }
                  title={translate(zh, 'hud.tab.switch_to_top_tabs')}
                  className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-(--r-md) px-2 text-[11.5px] text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <PanelTop className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                     {translate(zh, 'hud.tab.top_tabs')}
                  </span>
               </button>
               <button
                  type="button"
                  onClick={() =>
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' })
                  }
                  title={translate(zh, 'hud.tab.preferences')}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Settings className="h-3.5 w-3.5" />
               </button>
            </div>
         </div>
      );
   }

   return (
      <div
         ref={listContainerRef}
         onDragOver={handleStripExternalDragOver}
         onDrop={handleStripExternalDrop}
         className={`flex h-full min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            fusedChromeTabs ? 'items-end px-2' : 'items-center gap-1 px-2'
         }`}
         onWheel={handleWheel}
      >
         {renderedItems}
         <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => hudIpc({ type: 'NEW_TAB' })}
            title={translate(zh, 'hud.tab.new_tab_ctrl_t_2')}
            className={`flex size-7.5 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) ${
               fusedChromeTabs ? 'ml-1 mb-1' : ''
            }`}
         >
            <Plus className="size-4" />
         </button>
      </div>
   );
};
