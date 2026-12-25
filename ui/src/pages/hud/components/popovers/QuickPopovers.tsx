import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   Columns2,
   Layers,
   Moon,
   Pin,
   Plus,
   RotateCcw,
   Search,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import UI_DEFAULTS from '@/lib/defaults.json';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { CONTAINER_COLOR_MAP } from '../../containers';
import { hudIpc, useHud } from '../../HudContext';
import {
   hitTestViewportSplit4Way,
   resolveSmartReorderEdge,
   syncViewportSplitPreview,
   type ViewportSplitHit,
} from '../../splitLayout';
import type { TabItem } from '../../types';
import {
   clampPopoverLeft,
   PopoverHeader,
   PopoverKbd,
   PopoverShell,
} from './PopoverShared';

export const QuickPopovers: React.FC<{
   vAnchor: React.CSSProperties;
}> = ({ vAnchor }) => {
   const {
      boot,
      config,
      styles,
      tabsState,
      splitTabs,
      splitGroupTabs,
      splitTree,
      devtoolsOpen,
      devtoolsDockSide,
      devtoolsRatio,
      zh,
      activePopover,
      setActivePopover,
      folderAnchorX,
      selectedTabIds,
      setSelectedTabIds,
      clearTabSelection,
      setTabCtxMenu,
   } = useHud();

   const [tabFilter, setTabFilter] = useState('');
   const [tabSelIdx, setTabSelIdx] = useState(0);
   const [dragTabId, setDragTabId] = useState<number | null>(null);
   const [dropTarget, setDropTarget] = useState<{
      id: number;
      edge: 'before' | 'after';
   } | null>(null);
   const [draggingOutsideList, setDraggingOutsideList] = useState(false);
   const filterInputRef = useRef<HTMLInputElement | null>(null);
   const listRef = useRef<HTMLDivElement | null>(null);
   const dropTargetRef = useRef<{
      id: number;
      edge: 'before' | 'after';
   } | null>(null);
   const viewportDropRef = useRef<ViewportSplitHit | null>(null);
   const activeDragCleanupRef = useRef<(() => void) | null>(null);

   const resolvedAccent =
      (styles.colors?.use_custom_colors && styles.colors?.accent) ||
      boot.active_theme?.accent ||
      '#5e6ad2';
   const dockBottom =
      String(
         styles.topbar?.dock_position || UI_DEFAULTS.topbar.dock_position,
      ).toLowerCase() === 'bottom';
   const vertSide = String(
      styles.topbar?.vertical_side || UI_DEFAULTS.topbar.vertical_side,
   ).toLowerCase();

   useEffect(() => {
      return () => {
         activeDragCleanupRef.current?.();
         activeDragCleanupRef.current = null;
      };
   }, []);

   useEffect(() => {
      if (activePopover === 'tabs_overflow') {
         setTabFilter('');
         setTabSelIdx(0);
         if (tabsState.tabs.length >= 5) {
            requestAnimationFrame(() => filterInputRef.current?.focus());
         }
      } else {
         activeDragCleanupRef.current?.();
      }
   }, [activePopover, tabsState.tabs.length]);

   const filteredTabs = useMemo(() => {
      const q = tabFilter.trim().toLowerCase();
      if (!q) return tabsState.tabs;
      return tabsState.tabs.filter(
         (t) =>
            (t.title || '').toLowerCase().includes(q) ||
            (t.url || '').toLowerCase().includes(q),
      );
   }, [tabsState.tabs, tabFilter]);

   if (activePopover === 'tabs_overflow') {
      const clampedLeft = clampPopoverLeft(folderAnchorX, 320);
      const closedTabs = tabsState.closed_tabs ?? [];
      const close = () => setActivePopover(null);
      const canReorder = !tabFilter.trim();

      const clearDragState = () => {
         dropTargetRef.current = null;
         syncViewportSplitPreview(viewportDropRef, null, resolvedAccent, zh);
         setDragTabId(null);
         setDropTarget(null);
         setDraggingOutsideList(false);
         document.body.style.cursor = '';
      };

      const startOverflowTabDrag = (
         e: React.PointerEvent<HTMLDivElement>,
         tab: TabItem,
      ) => {
         if (e.button !== 0) return;
         const targetEl = e.target as HTMLElement | null;
         if (targetEl?.closest('button')) return;
         e.preventDefault();
         e.stopPropagation();
         activeDragCleanupRef.current?.();

         const el = e.currentTarget;
         const pointerId = e.pointerId;
         const startX = e.clientX;
         const startY = e.clientY;
         let dragging = false;
         let cancelled = false;
         try {
            el.setPointerCapture(pointerId);
         } catch {
            // ignore
         }

         const hitTestRows = (cx: number, cy: number) => {
            if (!canReorder) return null;
            const listEl = listRef.current;
            if (!listEl) return null;
            const lr = listEl.getBoundingClientRect();
            if (
               cx < lr.left - 18 ||
               cx > lr.right + 18 ||
               cy < lr.top - 12 ||
               cy > lr.bottom + 12
            ) {
               return null;
            }
            const nodes = listEl.querySelectorAll<HTMLElement>('[data-tab-id]');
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
               if (cy < rect.top - 4 || cy > rect.bottom + 4) continue;
               const targetTab = tabsState.tabs.find((t) => t.id === tid);
               if (!targetTab) continue;
               const edge = resolveSmartReorderEdge(
                  cx,
                  cy,
                  rect,
                  true,
                  tabsState.tabs,
                  tab,
                  targetTab,
               );
               if (!edge) continue;
               const dist = Math.abs(cy - (rect.top + rect.bottom) / 2);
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
                  setSelectedTabIds((prev) =>
                     prev.includes(tab.id)
                        ? prev.filter((id) => id !== tab.id)
                        : [...prev, tab.id],
                  );
                  return;
               }
               if (ev && ev.shiftKey) {
                  const anchorId =
                     selectedTabIds[selectedTabIds.length - 1] ??
                     tabsState.active_id;
                  const aIdx = filteredTabs.findIndex((t) => t.id === anchorId);
                  const bIdx = filteredTabs.findIndex((t) => t.id === tab.id);
                  if (aIdx >= 0 && bIdx >= 0) {
                     const [lo, hi] = aIdx < bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
                     setSelectedTabIds(
                        filteredTabs.slice(lo, hi + 1).map((t) => t.id),
                     );
                     return;
                  }
               }
               clearTabSelection();
               hudIpc({ type: 'SWITCH_TAB', id: tab.id });
               close();
               return;
            }

            if (finalViewportDrop) {
               hudIpc({
                  type: 'SPLIT_DROP_TAB',
                  source_tab_id: tab.id,
                  target_tab_id: finalViewportDrop.targetTabId,
                  side: finalViewportDrop.side,
               });
               close();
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
               ev &&
               String(config.window_mode || 'multi').toLowerCase() !== 'single'
            ) {
               const outsideViewport =
                  ev.clientX < -8 ||
                  ev.clientY < -8 ||
                  ev.clientX > (window.innerWidth || 1280) + 8 ||
                  ev.clientY > (window.innerHeight || 720) + 8;
               const lr = listRef.current?.getBoundingClientRect();
               const pulledAwayFromPopover =
                  tabsState.tabs.length > 1 &&
                  Boolean(
                     lr &&
                     (ev.clientX < lr.left - 56 ||
                        ev.clientX > lr.right + 56 ||
                        ev.clientY < lr.top - 56 ||
                        ev.clientY > lr.bottom + 56),
                  );
               if (outsideViewport || pulledAwayFromPopover) {
                  hudIpc({ type: 'DETACH_TAB', id: tab.id, from_drag: true });
                  close();
               }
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

            const listEl = listRef.current;
            const lr = listEl?.getBoundingClientRect();
            const insidePopover = Boolean(
               lr &&
               ev.clientX >= lr.left - 18 &&
               ev.clientX <= lr.right + 18 &&
               ev.clientY >= lr.top - 48 &&
               ev.clientY <= lr.bottom + 18,
            );
            setDraggingOutsideList(!insidePopover);

            const nextDrop = insidePopover
               ? hitTestRows(ev.clientX, ev.clientY)
               : null;
            const vpDrop = insidePopover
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
            syncViewportSplitPreview(
               viewportDropRef,
               vpDrop,
               resolvedAccent,
               zh,
            );
            const prevDrop = dropTargetRef.current;
            if (
               prevDrop?.id !== nextDrop?.id ||
               prevDrop?.edge !== nextDrop?.edge
            ) {
               dropTargetRef.current = nextDrop;
               setDropTarget(nextDrop);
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

      return (
         <PopoverShell
            style={{ ...vAnchor, left: clampedLeft }}
            className={`w-[324px] max-h-[calc(100vh-52px)] space-y-2.5 overflow-hidden p-3 transition-opacity duration-100 ${
               draggingOutsideList ? 'opacity-20' : ''
            }`}
         >
            {/* Header + New Tab */}
            <PopoverHeader
               icon={<Layers className="size-3.5 text-(--fnx-fg)" />}
               title={translate(zh, 'hud.tabs_popover.open_tabs', {
                  v0: String(tabsState.tabs.length),
               })}
               right={
                  <div className="flex items-center gap-1.5">
                     {selectedTabIds.length > 1 && (
                        <button
                           type="button"
                           onClick={clearTabSelection}
                           title={zh ? '取消多选（右键标签可批量操作）' : 'Clear selection (right-click tab for batch actions)'}
                           className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-(--fnx-accent)/45 bg-(--fnx-accent-bg) px-1.5 font-mono text-[10.5px] font-medium text-(--fnx-accent-text)"
                        >
                           <span>
                              {zh
                                 ? `已选 ${selectedTabIds.length}`
                                 : `${selectedTabIds.length} sel`}
                           </span>
                           <X className="size-2.5" />
                        </button>
                     )}
                     <button
                        type="button"
                        onClick={() => {
                           hudIpc({ type: 'NEW_TAB' });
                           close();
                        }}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2 text-[11.5px] font-medium text-(--fnx-fg) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover)"
                     >
                        <Plus className="size-3" />
                        <span>{translate(zh, 'hud.tab.new_tab')}</span>
                     </button>
                  </div>
               }
            />

            {/* Recessed Search Filter when 5+ tabs */}
            {tabsState.tabs.length >= 5 && (
               <div className="flex h-8.5 items-center gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) px-2.5 transition-colors focus-within:border-(--fnx-accent)/80">
                  <Search className="size-3.5 shrink-0 text-(--fnx-muted)" />
                  <input
                     ref={filterInputRef}
                     type="text"
                     value={tabFilter}
                     onChange={(e) => {
                        setTabFilter(e.target.value);
                        setTabSelIdx(0);
                     }}
                     onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                           e.preventDefault();
                           setTabSelIdx((i) =>
                              Math.min(filteredTabs.length - 1, i + 1),
                           );
                        } else if (e.key === 'ArrowUp') {
                           e.preventDefault();
                           setTabSelIdx((i) => Math.max(0, i - 1));
                        } else if (
                           e.key === 'Enter' &&
                           filteredTabs[tabSelIdx]
                        ) {
                           e.preventDefault();
                           hudIpc({
                              type: 'SWITCH_TAB',
                              id: filteredTabs[tabSelIdx].id,
                           });
                           close();
                        } else if (e.key === 'Escape') {
                           close();
                        }
                     }}
                     placeholder={translate(zh, 'hud.tabs_popover.search_tabs')}
                     className="min-w-0 flex-1 bg-transparent text-[12px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
                  />
                  {tabFilter && (
                     <button
                        type="button"
                        onClick={() => setTabFilter('')}
                        className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                     >
                        <X className="size-3" />
                     </button>
                  )}
               </div>
            )}

            {/* Open Tabs List */}
            <div
               ref={listRef}
               className="max-h-[340px] space-y-0.5 overflow-y-auto"
            >
               {filteredTabs.length === 0 ? (
                  <div className="py-5 text-center text-[11.5px] text-(--fnx-muted)">
                     {translate(zh, 'hud.tabs_popover.no_matching_tabs')}
                  </div>
               ) : (
                  filteredTabs.map((tab, idx) => {
                     const isActive =
                        tab.id === tabsState.active_id || tab.is_active;
                     const isMultiSelected = selectedTabIds.includes(tab.id);
                     const isDragging = dragTabId === tab.id;
                     const dropEdge =
                        dropTarget &&
                        dropTarget.id === tab.id &&
                        dragTabId !== tab.id
                           ? dropTarget.edge
                           : null;
                     const containerColor = tab.container
                        ? CONTAINER_COLOR_MAP[tab.container]
                        : undefined;
                     return (
                        <div
                           key={tab.id}
                           data-tab-id={tab.id}
                           onPointerDown={(e) => startOverflowTabDrag(e, tab)}
                           onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setTabCtxMenu({
                                 tab,
                                 x: e.clientX,
                                 y: e.clientY,
                              });
                           }}
                           onMouseDown={(e) => {
                              if (e.button === 1) {
                                 e.preventDefault();
                                 hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                              }
                           }}
                           onMouseEnter={() => setTabSelIdx(idx)}
                           className={`group relative flex cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 select-none touch-none transition-colors ${
                              isMultiSelected
                                 ? 'bg-(--fnx-accent-bg)/70 text-(--fnx-fg) ring-1 ring-inset ring-(--fnx-accent)/55'
                                 : isActive
                                   ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                                   : idx === tabSelIdx && tabFilter
                                     ? 'bg-(--fnx-hover) text-(--fnx-fg)'
                                     : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                           } ${isDragging ? 'opacity-40' : ''}`}
                        >
                           {dropEdge && (
                              <span
                                 aria-hidden="true"
                                 className={`pointer-events-none absolute inset-x-1.5 z-20 h-[2px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${
                                    dropEdge === 'before'
                                       ? '-top-[1px]'
                                       : '-bottom-[1px]'
                                 }`}
                              />
                           )}
                           {isActive && (
                              <span
                                 aria-hidden="true"
                                 className="absolute top-1.5 bottom-1.5 left-0.5 w-[2.5px] rounded-full bg-(--fnx-accent)"
                              />
                           )}
                           <div className="relative flex size-4.5 shrink-0 items-center justify-center">
                              <SiteEmblem
                                 url={tab.url}
                                 title={tab.title}
                                 incognito={Boolean(
                                    tab.private_ephemeral || config.incognito,
                                 )}
                                 size="sm"
                                 bare
                              />
                              {tab.suspended && (
                                 <Moon className="absolute -right-1 -bottom-1 size-2.5 rounded-full bg-(--fnx-panel) text-(--fnx-muted)" />
                              )}
                           </div>
                           <div className="min-w-0 flex-1">
                              <div
                                 className={`truncate text-xs ${isActive ? 'font-semibold text-(--fnx-fg)' : 'font-medium'}`}
                              >
                                 {tab.title ||
                                    formatHost(tab.url) ||
                                    translate(zh, 'hud.tab.new_tab')}
                              </div>
                              {tab.url && !tab.url.startsWith('fynexo://') && (
                                 <div className="truncate font-mono text-[10px] text-(--fnx-muted)">
                                    {formatHost(tab.url)}
                                 </div>
                              )}
                           </div>
                           {containerColor && (
                              <span
                                 className="size-1.5 shrink-0 rounded-full"
                                 style={{ background: containerColor }}
                              />
                           )}
                           {tab.pinned && (
                              <Pin className="size-3 shrink-0 text-(--fnx-muted)" />
                           )}
                           {(tab.playing_audio || tab.muted) && (
                              <button
                                 type="button"
                                 onClick={(e) => {
                                    e.stopPropagation();
                                    hudIpc({
                                       type: 'TOGGLE_MUTE_TAB',
                                       id: tab.id,
                                    });
                                 }}
                                 className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-accent) hover:bg-(--fnx-surface)"
                              >
                                 {tab.muted ? (
                                    <VolumeX className="size-3" />
                                 ) : (
                                    <Volume2 className="size-3" />
                                 )}
                              </button>
                           )}
                           {tabsState.tabs.length >= 2 && (
                              <button
                                 type="button"
                                 onClick={(e) => {
                                    e.stopPropagation();
                                    if (splitGroupTabs.includes(tab.id)) {
                                       hudIpc({
                                          type: 'REMOVE_SPLIT_TAB',
                                          tab_id: tab.id,
                                       });
                                    } else if (tab.id !== tabsState.active_id) {
                                       hudIpc({
                                          type: 'TOGGLE_SPLIT_VIEW',
                                          tab_id: tab.id,
                                       });
                                    } else {
                                       hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                                    }
                                    close();
                                 }}
                                 title={
                                    splitGroupTabs.includes(tab.id)
                                       ? translate(
                                            zh,
                                            'hud.ctx.remove_from_split',
                                         )
                                       : splitGroupTabs.length >= 2
                                         ? translate(zh, 'hud.ctx.add_to_split')
                                         : translate(
                                              zh,
                                              'hud.ctx.open_in_split_view',
                                           )
                                 }
                                 className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded transition-opacity hover:bg-(--fnx-surface) ${
                                    splitGroupTabs.includes(tab.id)
                                       ? 'text-(--fnx-accent) opacity-100'
                                       : 'text-(--fnx-muted) opacity-0 group-hover:opacity-75 hover:text-(--fnx-fg) hover:opacity-100'
                                 }`}
                              >
                                 <Columns2 className="size-3" />
                              </button>
                           )}
                           {!tab.pinned && (
                              <button
                                 type="button"
                                 onClick={(e) => {
                                    e.stopPropagation();
                                    hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                                 }}
                                 title={translate(
                                    zh,
                                    'hud.tab.close_tab_ctrl_w',
                                 )}
                                 className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-muted) opacity-55 transition-opacity hover:bg-(--fnx-surface) hover:text-(--fnx-fg) hover:opacity-100"
                              >
                                 <X className="size-3" />
                              </button>
                           )}
                        </div>
                     );
                  })
               )}
            </div>

            {closedTabs.length > 0 && (
               <div className="border-t border-(--fnx-hairline) pt-2">
                  <button
                     type="button"
                     onClick={() => {
                        hudIpc({ type: 'REOPEN_CLOSED_TAB', index: 0 });
                        close();
                     }}
                     className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <span className="inline-flex items-center gap-2">
                        <RotateCcw className="size-3.5 text-(--fnx-muted)" />
                        <span>
                           {translate(zh, 'hud.popovers.recently_closed')}
                        </span>
                     </span>
                     <PopoverKbd>Ctrl+Shift+T</PopoverKbd>
                  </button>
               </div>
            )}
         </PopoverShell>
      );
   }

   return null;
};
