import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ChevronsLeft,
   ChevronsRight,
   Minus,
   Moon,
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
import { hudIpc, useHud } from '../../HudContext';
import { CONTAINER_COLOR_MAP } from '../../containers';
import {
   hitTestViewportSplit4Way,
   resolveSmartReorderEdge,
   syncViewportSplitPreview,
   type ViewportSplitHit,
} from '../../splitLayout';
import type { TabGroup, TabItem } from '../../types';
import { translate } from '@/lib/i18n';
import { BTN_ACTIVE, ICON_CLASS, IconButton } from '../../ui/Button';
import { DropIndicator } from '../../ui/HudPrimitives';
import { TabTitleMarquee } from './TabTitleMarquee';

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
   const { styles, config, setActivePopover, setActiveModal, zh } = useHud();
   const ctrlStyle = String(
      styles.tokens?.window_controls_style ||
         UI_DEFAULTS.tokens.window_controls_style,
   ).toLowerCase();

   const requestClose = () => {
      if (config.confirm_window_close !== false) {
         setActivePopover(null);
         setActiveModal('confirm_close');
      } else {
         hudIpc({ type: 'WINDOW_CLOSE' });
      }
   };

   if (ctrlStyle === 'macos') {
      return (
         <div
            className="group/mac flex shrink-0 items-center gap-2.5 px-2.5"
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
         className="flex shrink-0 items-center gap-2.5 pl-1.5 pr-2.5"
         onMouseDown={(e) => e.stopPropagation()}
      >
         {withDivider && (
            <span
               aria-hidden="true"
               className="mr-2 h-5 w-px shrink-0 bg-(--fnx-hairline)"
            />
         )}
         <button
            type="button"
            onClick={() => hudIpc({ type: 'WINDOW_MINIMIZE' })}
            title={translate(zh, 'hud.tab.minimize')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline) bg-[color-mix(in_srgb,var(--fnx-surface)_88%,var(--fnx-bg))] text-(--fnx-muted) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
         >
            <Minus className="size-2.5" />
         </button>
         <button
            type="button"
            onClick={() => hudIpc({ type: 'WINDOW_MAXIMIZE' })}
            title={translate(zh, 'hud.tab.maximize_2')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline) bg-[color-mix(in_srgb,var(--fnx-surface)_88%,var(--fnx-bg))] text-(--fnx-muted) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
         >
            <Square className="size-2" />
         </button>
         <button
            type="button"
            onClick={requestClose}
            title={translate(zh, 'hud.tab.close')}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline) bg-[color-mix(in_srgb,var(--fnx-surface)_88%,var(--fnx-bg))] text-(--fnx-muted) transition-colors hover:border-[#e81123]/80 hover:bg-[#e81123]/80 hover:text-white"
         >
            <X className="size-2.5" />
         </button>
      </div>
   );
};

export const TabStrip: React.FC<{
   vertical?: boolean;
   collapsed?: boolean;
   inline?: boolean;
}> = ({ vertical = false, collapsed = false, inline = false }) => {
   const {
      boot,
      config,
      styles,
      tabsState,
      zh,
      progress,
      splitTabs,
      splitTree,
      devtoolsOpen,
      devtoolsDockSide,
      devtoolsRatio,
      autoReloadMap,
      selectedTabIds,
      setSelectedTabIds,
      clearTabSelection,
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
   const dropTargetRef = useRef<{
      id: number;
      edge: 'before' | 'after';
   } | null>(null);
   const viewportDropRef = useRef<ViewportSplitHit | null>(null);
   const activeDragCleanupRef = useRef<(() => void) | null>(null);

   useEffect(() => {
      return () => {
         activeDragCleanupRef.current?.();
         activeDragCleanupRef.current = null;
         if (hoverTimerRef.current) {
            window.clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
         }
      };
   }, []);

   useEffect(() => {
      const container = listContainerRef.current;
      if (!container) return;
      const activeEl =
         container.querySelector<HTMLElement>('[data-active="1"]');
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
   const dualRowTabHeight = tabStyle.height ? String(tabStyle.height) : '28px';
   const tabWidth = String(tabStyle.width || UI_DEFAULTS.tabs.width);
   const singleInlineTabWidth = `${Math.min(Number.parseFloat(tabWidth) || 256, 196)}px`;
   const isLoadingActive = progress.active && progress.pct < 100;
   const tabMinWidth = String(tabStyle.min_width || UI_DEFAULTS.tabs.min_width);
   const closeHoverOnly = tabStyle.close_on_hover_only !== false;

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
      if (config.wheel_switch_tabs && tabs.length >= 2) {
         e.preventDefault();
         const curIdx = tabs.findIndex(
            (t) => t.id === tabsState.active_id || t.is_active,
         );
         if (curIdx < 0) return;
         const dir = e.deltaY > 0 ? 1 : -1;
         const next = tabs[(curIdx + dir + tabs.length) % tabs.length];
         if (next) hudIpc({ type: 'SWITCH_TAB', id: next.id });
         return;
      }
      if (inline && listContainerRef.current && Math.abs(e.deltaY) > 0) {
         const el = listContainerRef.current;
         if (el.scrollWidth > el.clientWidth) {
            e.preventDefault();
            el.scrollLeft += e.deltaY;
         }
      }
   };

   const resolvedAccent =
      (styles.colors?.use_custom_colors && styles.colors?.accent) ||
      boot.active_theme?.accent ||
      '#5e6ad2';

   const clearDragState = () => {
      dropTargetRef.current = null;
      syncViewportSplitPreview(viewportDropRef, null, resolvedAccent, zh);
      setDragTabId(null);
      setDropTarget(null);
      document.body.style.cursor = '';
   };

   const startTabPointerDrag = (
      e: React.PointerEvent<HTMLElement>,
      tab: TabItem,
   ) => {
      if (e.button !== 0) return;
      const el = e.currentTarget;
      const targetNode = e.target as HTMLElement | null;
      if (targetNode && targetNode !== el) {
         const nestedBtn = targetNode.closest('button');
         if (nestedBtn && nestedBtn !== el) return;
      }
      e.preventDefault();
      e.stopPropagation();
      clearHoverCard();
      activeDragCleanupRef.current?.();

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const stripRoot =
         el.closest<HTMLElement>('[data-fnx="tab-strip-root"]') ??
         listContainerRef.current;
      let dragging = false;
      let cancelled = false;
      try {
         el.setPointerCapture(pointerId);
      } catch {
         // ignore
      }

      const isInStripReorderBand = (cx: number, cy: number): boolean => {
         if (!stripRoot) return false;
         const sr = stripRoot.getBoundingClientRect();
         if (vertical) {
            return (
               cx >= sr.left - 18 &&
               cx <= sr.right + 18 &&
               cy >= sr.top - 12 &&
               cy <= sr.bottom + 12
            );
         }
         return (
            cy >= sr.top - 18 &&
            cy <= sr.bottom + 18 &&
            cx >= sr.left - 12 &&
            cx <= sr.right + 12
         );
      };

      const hitTestTabs = (cx: number, cy: number) => {
         if (!stripRoot) return null;
         const nodes = stripRoot.querySelectorAll<HTMLElement>('[data-tab-id]');
         let best: {
            id: number;
            edge: 'before' | 'after';
            dist: number;
         } | null = null;
         for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            const tid = Number(node.dataset.tabId || '0');
            if (!tid || tid === tab.id) continue;
            const rect = node.getBoundingClientRect();
            const hit = vertical
               ? cy >= rect.top - 6 &&
                 cy <= rect.bottom + 6 &&
                 cx >= rect.left - 18 &&
                 cx <= rect.right + 18
               : cx >= rect.left - 6 &&
                 cx <= rect.right + 6 &&
                 cy >= rect.top - 18 &&
                 cy <= rect.bottom + 18;
            if (!hit) continue;
            const targetTab = tabs.find((t) => t.id === tid);
            if (!targetTab) continue;
            const edge = resolveSmartReorderEdge(
               cx,
               cy,
               rect,
               vertical,
               tabs,
               tab,
               targetTab,
            );
            if (!edge) continue;
            const center = vertical
               ? (rect.top + rect.bottom) / 2
               : (rect.left + rect.right) / 2;
            const dist = Math.abs((vertical ? cy : cx) - center);
            if (!best || dist < best.dist) {
               best = { id: tid, edge, dist };
            }
         }
         return best ? { id: best.id, edge: best.edge } : null;
      };

      const finish = (ev?: PointerEvent, isCancel = false) => {
         window.removeEventListener('pointermove', onMove, true);
         window.removeEventListener('pointerup', onUp, true);
         window.removeEventListener('pointercancel', onCancel, true);
         window.removeEventListener('keydown', onKeyDown, true);
         activeDragCleanupRef.current = null;
         try {
            if (el.hasPointerCapture(pointerId)) {
               el.releasePointerCapture(pointerId);
            }
         } catch {
            // ignore
         }

         const wasDragging = dragging;
         const finalDrop = dropTargetRef.current;
         const finalViewportDrop = viewportDropRef.current;
         clearDragState();

         if (isCancel || cancelled) return;

         if (!wasDragging) {
            if (ev && (ev.ctrlKey || ev.metaKey)) {
               setSelectedTabIds((prev) => {
                  const base =
                     prev.length === 0 && tabsState.active_id
                        ? [tabsState.active_id]
                        : prev;
                  if (base.includes(tab.id)) {
                     const next = base.filter((id) => id !== tab.id);
                     return next.length <= 1 ? [] : next;
                  }
                  return [...base, tab.id];
               });
               return;
            }
            if (ev && ev.shiftKey && tabsState.active_id) {
               const aIdx = tabs.findIndex((t) => t.id === tabsState.active_id);
               const bIdx = tabs.findIndex((t) => t.id === tab.id);
               if (aIdx >= 0 && bIdx >= 0) {
                  const lo = Math.min(aIdx, bIdx);
                  const hi = Math.max(aIdx, bIdx);
                  setSelectedTabIds(tabs.slice(lo, hi + 1).map((t) => t.id));
                  return;
               }
            }
            if (selectedTabIds.length > 0) clearTabSelection();
            if (tab.id !== tabsState.active_id) {
               hudIpc({ type: 'SWITCH_TAB', id: tab.id });
            }
            return;
         }

         if (finalViewportDrop) {
            hudIpc({
               type: 'SPLIT_DROP_TAB',
               source_tab_id: tab.id,
               target_tab_id: finalViewportDrop.targetTabId,
               side: finalViewportDrop.side,
            });
            return;
         }

         if (finalDrop) {
            hudIpc({
               type: 'REORDER_TAB',
               from_id: tab.id,
               to_id: finalDrop.id,
               edge: finalDrop.edge,
            });
            return;
         }

         if (
            !ev ||
            String(config.window_mode || 'multi').toLowerCase() === 'single'
         ) {
            return;
         }

         const cx = ev.clientX;
         const cy = ev.clientY;
         const outsideViewport =
            cx < -8 ||
            cy < -8 ||
            cx > (window.innerWidth || 1280) + 8 ||
            cy > (window.innerHeight || 720) + 8;
         const sr = stripRoot?.getBoundingClientRect();
         const pulledOutOfStrip =
            tabs.length > 1 &&
            Boolean(
               sr &&
               (vertical
                  ? cx < sr.left - 56 || cx > sr.right + 56
                  : cy < sr.top - 56 || cy > sr.bottom + 56),
            );
         if (outsideViewport || pulledOutOfStrip) {
            hudIpc({ type: 'DETACH_TAB', id: tab.id, from_drag: true });
         }
      };

      const onMove = (ev: PointerEvent) => {
         if (ev.pointerId !== pointerId) return;
         if (!dragging) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
               return;
            }
            dragging = true;
            setDragTabId(tab.id);
            document.body.style.cursor = 'grabbing';
            try {
               el.setPointerCapture(pointerId);
            } catch {
               // ignore
            }
         }
         ev.preventDefault();
         const inStrip = isInStripReorderBand(ev.clientX, ev.clientY);
         const nextTabDrop = inStrip
            ? hitTestTabs(ev.clientX, ev.clientY)
            : null;
         const vpDrop =
            inStrip || nextTabDrop
               ? null
               : hitTestViewportSplit4Way(ev.clientX, ev.clientY, tab.id, {
                    activeTabId: tabsState.active_id,
                    splitTree,
                    splitTabs,
                    dockBottom,
                    vertSide,
                    devtoolsOpen,
                    devtoolsDockSide,
                    devtoolsRatio,
                 });
         syncViewportSplitPreview(viewportDropRef, vpDrop, resolvedAccent, zh);
         const prevDrop = dropTargetRef.current;
         if (
            prevDrop?.id !== nextTabDrop?.id ||
            prevDrop?.edge !== nextTabDrop?.edge
         ) {
            dropTargetRef.current = nextTabDrop;
            setDropTarget(nextTabDrop);
         }
      };

      const onUp = (ev: PointerEvent) => {
         if (ev.pointerId !== pointerId) return;
         finish(ev, false);
      };

      const onCancel = (ev: PointerEvent) => {
         if (ev.pointerId !== pointerId) return;
         finish(ev, true);
      };

      const onKeyDown = (ev: KeyboardEvent) => {
         if (ev.key === 'Escape') {
            cancelled = true;
            finish(undefined, true);
         }
      };

      activeDragCleanupRef.current = () => {
         window.removeEventListener('pointermove', onMove, true);
         window.removeEventListener('pointerup', onUp, true);
         window.removeEventListener('pointercancel', onCancel, true);
         window.removeEventListener('keydown', onKeyDown, true);
         clearDragState();
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onCancel, true);
      window.addEventListener('keydown', onKeyDown, true);
   };

   const handleStripExternalDragOver = (e: React.DragEvent) => {
      const types = e.dataTransfer?.types;
      if (
         types &&
         (types.includes('text/uri-list') || types.includes('text/plain'))
      ) {
         e.preventDefault();
         const ea = e.dataTransfer.effectAllowed || '';
         e.dataTransfer.dropEffect =
            ea === 'move' ? 'move' : ea === 'link' ? 'link' : 'copy';
      }
   };

   const handleStripExternalDrop = (e: React.DragEvent) => {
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
                  ? 'mt-1 inline-flex h-6 w-fit cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs font-medium transition-opacity hover:opacity-90'
                  : 'inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-xs font-medium transition-opacity hover:opacity-90'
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
            <span className={`${isVert ? 'truncate' : 'max-w-24 truncate'}`}>
               {grp.title}
            </span>
         </button>
      );
   };

   const renderTab = (tab: TabItem, idx = -1) => {
      const isActive = tab.id === tabsState.active_id || tab.is_active;
      const isMultiSelected =
         selectedTabIds.length > 1 && selectedTabIds.includes(tab.id);
      const isDragging = dragTabId === tab.id;
      const dropEdge =
         dropTarget && dropTarget.id === tab.id && dragTabId !== tab.id
            ? dropTarget.edge
            : null;
      const nextTab = idx >= 0 ? tabs[idx + 1] : undefined;
      const nextIsActive = Boolean(
         nextTab && (nextTab.id === tabsState.active_id || nextTab.is_active),
      );
      const showDualRowDivider =
         !vertical && !inline && !isActive && !nextIsActive && Boolean(nextTab);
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
            data-tab-id={tab.id}
            data-active={isActive ? '1' : '0'}
            onPointerDown={(e) => startTabPointerDrag(e, tab)}
            onMouseDown={(e) => {
               e.stopPropagation();
               clearHoverCard();
               if (e.button === 1) {
                  e.preventDefault();
                  hudIpc({ type: 'CLOSE_TAB', id: tab.id });
               }
            }}
            onAuxClick={(e) => {
               if (e.button === 1) {
                  e.preventDefault();
                  e.stopPropagation();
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
                  ? { height: tabHeight }
                  : inline
                    ? tab.pinned
                       ? { height: tabHeight, width: '32px', minWidth: '32px' }
                       : {
                            height: tabHeight,
                            width:
                               tabs.length === 1
                                  ? singleInlineTabWidth
                                  : tabWidth,
                            flexShrink: 1,
                            maxWidth:
                               tabs.length === 1
                                  ? singleInlineTabWidth
                                  : tabWidth,
                            minWidth: tabMinWidth,
                         }
                    : tab.pinned
                      ? {
                           height: dualRowTabHeight,
                           width: '32px',
                           minWidth: '32px',
                        }
                      : {
                           height: dualRowTabHeight,
                           width: tabWidth,
                           flexShrink: 1,
                           minWidth: tabMinWidth,
                           maxWidth: tabWidth,
                        }
            }
            className={`group relative flex shrink-0 cursor-pointer items-center select-none touch-none transition-colors ${
               isActive
                  ? 'gap-1.5 rounded-lg border border-(--fnx-hairline-hover) bg-(--fnx-panel)/95 px-2 font-medium text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_10%,transparent)]'
                  : isMultiSelected
                    ? 'gap-1.5 rounded-lg border border-(--fnx-accent)/55 bg-(--fnx-accent-bg)/55 px-2 font-medium text-(--fnx-fg)'
                    : 'gap-1.5 rounded-lg border border-transparent bg-transparent px-2 text-(--fnx-muted) hover:bg-(--fnx-hover)/55 hover:text-(--fnx-fg)'
            } ${isActive && isMultiSelected ? 'ring-1 ring-(--fnx-accent)/65' : ''} ${tab.pinned && !vertical ? 'justify-center px-0' : ''} ${
               isDragging ? 'opacity-40' : tab.suspended ? 'opacity-75' : ''
            }`}
         >
            {/* Drag-to-reorder insertion indicator */}
            {dropEdge && (
               <DropIndicator
                  axis={vertical ? 'y' : 'x'}
                  edge={dropEdge}
                  inset="tight"
               />
            )}

            {/* Subtle vertical divider between consecutive inactive tabs in Dual-Row mode */}
            {showDualRowDivider && (
               <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -right-[1.5px] h-3.5 w-px -translate-y-1/2 bg-(--fnx-hairline-hover) transition-opacity group-hover:opacity-0"
               />
            )}

            {/* Group or Multi-Account Container indicator bar */}
            {(grpColor || containerColor) && (
               <span
                  className="pointer-events-none absolute right-2.5 bottom-0 left-2.5 h-[2px] rounded-full"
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
                  <Moon className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-(--fnx-bg) p-px text-(--fnx-secondary)" />
               )}
            </div>

            {/* Title (hidden for pinned horizontal tabs) */}
            {(!tab.pinned || vertical) && (
               <TabTitleMarquee
                  text={
                     tab.title ||
                     formatHost(tab.url) ||
                     translate(zh, 'hud.tab.new_tab')
                  }
                  active={isActive}
                  loading={isActive && isLoadingActive}
                  tabKey={`${tab.id}:${tab.url}`}
                  className="text-xs"
               />
            )}

            {/* Auto-Reload badge */}
            {autoReloadSecs > 0 && !tab.pinned && (
               <span
                  title={translate(zh, 'hud.tab.auto_reload_badge', {
                     v0: String(autoReloadSecs),
                  })}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded bg-(--fnx-accent-bg) px-1 font-mono text-[9.5px] text-(--fnx-accent-text)"
               >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>{autoReloadSecs}s</span>
               </span>
            )}

            {/* Pinned icon in vertical mode */}
            {tab.pinned && vertical && (
               <Pin className="h-3 w-3 shrink-0 text-(--fnx-muted)" />
            )}

            {/* Audio / mute indicator + Close button grouped cleanly on right */}
            {!tab.pinned && (
               <div className="flex shrink-0 items-center gap-0.5">
                  {(tab.playing_audio || tab.muted) && (
                     <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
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
                        className="flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-accent) hover:bg-(--fnx-elevated)"
                     >
                        {tab.muted ? (
                           <VolumeX className="size-3" />
                        ) : (
                           <Volume2 className="size-3" />
                        )}
                     </button>
                  )}
                  <button
                     type="button"
                     onPointerDown={(e) => e.stopPropagation()}
                     onMouseDown={(e) => e.stopPropagation()}
                     onClick={(e) => {
                        e.stopPropagation();
                        hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                     }}
                     title={translate(zh, 'hud.tab.close_tab_ctrl_w')}
                     className={`flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-opacity hover:bg-(--fnx-elevated) hover:text-(--fnx-fg) ${
                        closeHoverOnly && !isActive
                           ? 'opacity-0 group-hover:opacity-100'
                           : 'opacity-70 hover:opacity-100'
                     }`}
                  >
                     <X className="size-2.5" />
                  </button>
               </div>
            )}
         </div>
      );
   };

   const renderedItems: React.ReactNode[] = [];
   const emittedGroups = new Set<string>();
   let lastVisibleTab: TabItem | undefined;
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
      lastVisibleTab = tab;
      renderedItems.push(renderTab(tab, i));
   }
   const showNewTabDivider =
      !vertical &&
      !inline &&
      Boolean(lastVisibleTab) &&
      !(
         lastVisibleTab!.id === tabsState.active_id || lastVisibleTab!.is_active
      );

   if (vertical) {
      const vertAutoExpand = Boolean(styles.topbar?.vertical_auto_expand);
      const pinnedTabs = tabs.filter((t) => t.pinned);
      const regularTabs = tabs.filter((t) => !t.pinned);

      if (collapsed) {
         return (
            <div
               data-fnx="tab-strip-root"
               className="flex flex-1 flex-col items-center overflow-hidden"
               onWheel={handleWheel}
            >
               <IconButton
                  onClick={() => hudIpc({ type: 'NEW_TAB' })}
                  title={translate(zh, 'hud.tab.new_tab_ctrl_t')}
               >
                  <Plus className={ICON_CLASS} />
               </IconButton>

               <div className="my-2 h-px w-4 shrink-0 bg-(--fnx-hairline-hover)" />

               <div
                  ref={listContainerRef}
                  onDragOver={handleStripExternalDragOver}
                  onDrop={handleStripExternalDrop}
                  className="flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                           data-tab-id={tab.id}
                           data-active={isActive ? '1' : '0'}
                           onPointerDown={(e) => startTabPointerDrag(e, tab)}
                           onMouseDown={(e) => {
                              e.stopPropagation();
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
                           className={`relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg select-none touch-none transition-colors ${
                              isActive
                                 ? BTN_ACTIVE
                                 : 'bg-transparent text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                           } ${
                              isDragging
                                 ? 'opacity-40'
                                 : tab.suspended
                                   ? 'opacity-55'
                                   : ''
                           }`}
                        >
                           {dropEdge && (
                              <DropIndicator
                                 axis="y"
                                 edge={dropEdge}
                                 inset="tight"
                              />
                           )}
                           {isActive && (
                              <span className="absolute top-1.5 bottom-1.5 left-[2px] w-[2px] rounded-full bg-(--fnx-accent)" />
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
                                 className="pointer-events-none absolute right-0 bottom-0 flex size-3 items-center justify-center rounded-full bg-(--fnx-bg) text-(--fnx-accent) shadow-xs"
                              >
                                 {tab.muted ? (
                                    <VolumeX className="size-2 text-(--fnx-muted)" />
                                 ) : (
                                    <Volume2 className="size-2" />
                                 )}
                              </span>
                           )}
                        </button>
                     );
                  })}
               </div>

               <div className="mt-auto flex shrink-0 flex-col items-center gap-1 pt-2">
                  <IconButton
                     onClick={() =>
                        hudIpc({
                           type: 'PATCH_HUD_PREFS',
                           vertical_auto_expand: false,
                        })
                     }
                     title={translate(zh, 'hud.tab.keep_sidebar_expanded')}
                  >
                     <ChevronsRight className={ICON_CLASS} />
                  </IconButton>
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
            data-fnx="tab-strip-root"
            className="flex flex-1 flex-col overflow-hidden"
            onWheel={handleWheel}
         >
            {/* Top New Tab & Collapse-to-Icons action row */}
            <div className="flex items-center gap-1 px-2 pt-2 pb-1.5">
               <button
                  type="button"
                  onClick={() => hudIpc({ type: 'NEW_TAB' })}
                  className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-(--fnx-hairline) bg-transparent px-2.5 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Plus className="size-3.5 shrink-0" />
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
                        ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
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
                           data-tab-id={pt.id}
                           onPointerDown={(e) => startTabPointerDrag(e, pt)}
                           onMouseDown={(e) => {
                              e.stopPropagation();
                              clearHoverCard();
                              if (e.button === 1) {
                                 e.preventDefault();
                                 hudIpc({ type: 'CLOSE_TAB', id: pt.id });
                              }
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
                           className={`relative flex h-9 cursor-pointer items-center justify-center rounded-(--r-md) border select-none touch-none transition-colors ${
                              active
                                 ? 'border-(--fnx-hairline) bg-(--fnx-panel) shadow-xs'
                                 : 'border-transparent bg-[var(--fnx-surface)]/55 hover:bg-(--fnx-hover)'
                           } ${isDragging ? 'opacity-40' : ''}`}
                        >
                           {dropEdge && (
                              <DropIndicator
                                 axis="x"
                                 edge={dropEdge}
                                 inset="tight"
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
               className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
               {regularNodes}
            </div>

            {/* Quiet bottom rail: Preferences */}
            <div className="flex items-center justify-between border-t border-(--fnx-hairline) px-2 py-1.5">
               <button
                  type="button"
                  onClick={() =>
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' })
                  }
                  title={translate(zh, 'hud.tab.preferences')}
                  className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-(--r-md) px-2 text-[11.5px] text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Settings className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                     {translate(zh, 'hud.tab.preferences')}
                  </span>
               </button>
            </div>
         </div>
      );
   }

   return (
      <div
         data-fnx="tab-strip-root"
         className={`flex h-full min-w-0 ${
            inline
               ? 'max-w-full items-center gap-0.5'
               : 'flex-1 items-center gap-0.5 pr-2 pl-1.5'
         }`}
         onWheel={handleWheel}
      >
         <div
            ref={listContainerRef}
            onDragOver={handleStripExternalDragOver}
            onDrop={handleStripExternalDrop}
            className={`flex h-full min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
               inline ? 'items-center gap-1 px-0.5' : 'items-center gap-0.5'
            }`}
         >
            {renderedItems}
         </div>
         {showNewTabDivider && (
            <span
               aria-hidden="true"
               className="mx-1 h-3.5 w-px shrink-0 bg-(--fnx-hairline-hover)"
            />
         )}
         <IconButton
            data-fnx="new-tab-btn"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => hudIpc({ type: 'NEW_TAB' })}
            title={translate(zh, 'hud.tab.new_tab_ctrl_t_2')}
         >
            <Plus className={ICON_CLASS} />
         </IconButton>
      </div>
   );
};
