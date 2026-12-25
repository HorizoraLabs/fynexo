import { translate } from '@/lib/i18n';
import { hudIpc } from './HudContext';
import type { SplitNode, SplitSide, TabItem } from './types';

export interface RectBox {
   x: number;
   y: number;
   w: number;
   h: number;
}

export interface SplitPaneRect extends RectBox {
   tabId: number;
}

export interface SplitSashRect extends RectBox {
   nodeId: number;
   axis: 'horizontal' | 'vertical';
   ratio: number;
   parentX: number;
   parentY: number;
   parentW: number;
   parentH: number;
   isRoot: boolean;
}

export function computeSplitGeometry(
   tree: SplitNode,
   bounds: RectBox,
   gap = 6,
   minPanePx = 110,
): { panes: SplitPaneRect[]; sashes: SplitSashRect[] } {
   const panes: SplitPaneRect[] = [];
   const sashes: SplitSashRect[] = [];

   const walk = (node: SplitNode, box: RectBox, isRoot: boolean) => {
      if (node.kind === 'leaf') {
         panes.push({
            tabId: node.tab_id,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
         });
         return;
      }

      const ratio = Math.max(0.15, Math.min(0.85, Number(node.ratio) || 0.5));
      if (node.axis === 'horizontal') {
         if (box.w <= gap + 2) {
            walk(node.first, box, false);
            walk(node.second, box, false);
            return;
         }
         const avail = Math.max(2, box.w - gap);
         const minS = Math.max(1, Math.min(minPanePx, Math.floor(avail / 2)));
         const maxS = Math.max(minS, avail - minS);
         const firstW = Math.max(
            minS,
            Math.min(maxS, Math.round(avail * ratio)),
         );
         const secondW = Math.max(1, avail - firstW);

         sashes.push({
            nodeId: node.id,
            axis: 'horizontal',
            ratio,
            x: box.x + firstW,
            y: box.y,
            w: gap,
            h: box.h,
            parentX: box.x,
            parentY: box.y,
            parentW: box.w,
            parentH: box.h,
            isRoot,
         });

         walk(
            node.first,
            { x: box.x, y: box.y, w: firstW, h: box.h },
            false,
         );
         walk(
            node.second,
            { x: box.x + firstW + gap, y: box.y, w: secondW, h: box.h },
            false,
         );
      } else {
         if (box.h <= gap + 2) {
            walk(node.first, box, false);
            walk(node.second, box, false);
            return;
         }
         const avail = Math.max(2, box.h - gap);
         const minS = Math.max(1, Math.min(minPanePx, Math.floor(avail / 2)));
         const maxS = Math.max(minS, avail - minS);
         const firstH = Math.max(
            minS,
            Math.min(maxS, Math.round(avail * ratio)),
         );
         const secondH = Math.max(1, avail - firstH);

         sashes.push({
            nodeId: node.id,
            axis: 'vertical',
            ratio,
            x: box.x,
            y: box.y + firstH,
            w: box.w,
            h: gap,
            parentX: box.x,
            parentY: box.y,
            parentW: box.w,
            parentH: box.h,
            isRoot,
         });

         walk(
            node.first,
            { x: box.x, y: box.y, w: box.w, h: firstH },
            false,
         );
         walk(
            node.second,
            { x: box.x, y: box.y + firstH + gap, w: box.w, h: secondH },
            false,
         );
      }
   };

   walk(tree, bounds, true);
   return { panes, sashes };
}

export function updateSplitTreeRatio(
   tree: SplitNode | null,
   nodeId: number,
   ratio: number,
): SplitNode | null {
   if (!tree) return null;
   const clamped = Math.max(0.15, Math.min(0.85, ratio));
   const patch = (node: SplitNode): SplitNode => {
      if (node.kind === 'leaf') return node;
      if (node.id === nodeId) {
         return { ...node, ratio: clamped };
      }
      const nextFirst = patch(node.first);
      const nextSecond = patch(node.second);
      if (nextFirst === node.first && nextSecond === node.second) return node;
      return { ...node, first: nextFirst, second: nextSecond };
   };
   return patch(tree);
}

export function measureContentViewport(opts: {
   dockBottom: boolean;
   vertSide: string;
   devtoolsOpen: boolean;
   devtoolsDockSide: 'right' | 'bottom';
   devtoolsRatio: number;
}): RectBox {
   const frameEl = document.querySelector<HTMLElement>(
      '[data-fnx="viewport-frame"]',
   );
   const topbarEl = document.querySelector<HTMLElement>('[data-fnx="topbar"]');
   const sidebarEl = document.querySelector<HTMLElement>(
      '[data-fnx="vertical-tabs"]',
   );
   const winW = window.innerWidth || 1280;
   const winH = window.innerHeight || 720;
   let vpLeft = 0;
   let vpTop = 0;
   let vpRight = winW;
   let vpBottom = winH;
   if (frameEl) {
      const fr = frameEl.getBoundingClientRect();
      vpLeft = fr.left;
      vpTop = fr.top;
      vpRight = fr.right;
      vpBottom = fr.bottom;
   } else {
      if (topbarEl) {
         const tr = topbarEl.getBoundingClientRect();
         if (opts.dockBottom) vpBottom = tr.top;
         else vpTop = tr.bottom;
      }
      if (sidebarEl) {
         const sr = sidebarEl.getBoundingClientRect();
         if (opts.vertSide === 'right') vpRight = sr.left;
         else vpLeft = sr.right;
      }
   }
   let pageW = Math.max(1, vpRight - vpLeft);
   let pageH = Math.max(1, vpBottom - vpTop);
   if (opts.devtoolsOpen) {
      if (opts.devtoolsDockSide === 'bottom') {
         pageH = Math.max(
            1,
            pageH - Math.round(pageH * opts.devtoolsRatio) - 4,
         );
      } else {
         pageW = Math.max(
            1,
            pageW - Math.round(pageW * opts.devtoolsRatio) - 4,
         );
      }
   }
   return { x: vpLeft, y: vpTop, w: pageW, h: pageH };
}

export interface ViewportSplitHit {
   targetTabId: number;
   side: SplitSide;
}

export function hitTestViewportSplit4Way(
   cx: number,
   cy: number,
   draggedTabId: number,
   opts: {
      activeTabId: number;
      splitTree: SplitNode | null;
      splitTabs: number[];
      dockBottom: boolean;
      vertSide: string;
      devtoolsOpen: boolean;
      devtoolsDockSide: 'right' | 'bottom';
      devtoolsRatio: number;
   },
): ViewportSplitHit | null {
   const vp = measureContentViewport(opts);
   if (cx < vp.x || cx > vp.x + vp.w || cy < vp.y || cy > vp.y + vp.h) {
      return null;
   }

   let panes: SplitPaneRect[] = [];
   if (opts.splitTree) {
      panes = computeSplitGeometry(opts.splitTree, vp, 6, 110).panes;
   } else if (opts.activeTabId > 0) {
      panes = [{ tabId: opts.activeTabId, ...vp }];
   }

   const hitPane = panes.find(
      (p) => cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h,
   );
   if (!hitPane || hitPane.tabId === draggedTabId) return null;
   if (opts.splitTabs.length >= 4 && !opts.splitTabs.includes(draggedTabId)) {
      return null;
   }

   const nx = Math.max(0, Math.min(1, (cx - hitPane.x) / Math.max(1, hitPane.w)));
   const ny = Math.max(0, Math.min(1, (cy - hitPane.y) / Math.max(1, hitPane.h)));
   // Leave a clean center dead-zone so dropping a tab in the middle detaches it into a new window
   // instead of forcing an unintended Split View.
   if (nx > 0.3 && nx < 0.7 && ny > 0.28 && ny < 0.72) {
      return null;
   }
   const dLeft = nx * 0.85;
   const dRight = (1 - nx) * 0.85;
   const dTop = ny;
   const dBottom = 1 - ny;

   let side: SplitSide = 'right';
   let best = dRight;
   if (dLeft < best) {
      best = dLeft;
      side = 'left';
   }
   if (dTop < best) {
      best = dTop;
      side = 'top';
   }
   if (dBottom < best) {
      side = 'bottom';
   }
   return { targetTabId: hitPane.tabId, side };
}

export function syncViewportSplitPreview(
   prevRef: { current: ViewportSplitHit | null },
   next: ViewportSplitHit | null,
   accent: string,
   zh: boolean,
): void {
   const prev = prevRef.current;
   if (prev?.targetTabId === next?.targetTabId && prev?.side === next?.side) {
      return;
   }
   prevRef.current = next;
   if (!next) {
      hudIpc({
         type: 'CONTENT_ACTION',
         action: 'set_split_drop_zone',
         payload: { target_tab_id: 0 },
      });
      return;
   }
   const labelKey =
      next.side === 'left'
         ? 'hud.tab.drop_split_left'
         : next.side === 'top'
           ? 'hud.tab.drop_split_top'
           : next.side === 'bottom'
             ? 'hud.tab.drop_split_bottom'
             : 'hud.tab.drop_split_right';
   hudIpc({
      type: 'CONTENT_ACTION',
      action: 'set_split_drop_zone',
      payload: {
         target_tab_id: next.targetTabId,
         side: next.side,
         label: translate(zh, labelKey),
         accent,
      },
   });
}

/**
 * Resolves the exact insertion edge (`before` / `after`) for tab reordering.
 * Adjacent tabs snap directly to the swap side so dragging Tab A onto neighbor
 * Tab B always moves cleanly without a dead half-tab zone.
 */
export function resolveSmartReorderEdge(
   clientX: number,
   clientY: number,
   rect: DOMRect,
   vertical: boolean,
   tabs: TabItem[],
   fromTab: TabItem,
   targetTab: TabItem,
): 'before' | 'after' | null {
   if (Boolean(fromTab.pinned) !== Boolean(targetTab.pinned)) return null;
   const fromIdx = tabs.findIndex((t) => t.id === fromTab.id);
   const targetIdx = tabs.findIndex((t) => t.id === targetTab.id);
   if (fromIdx >= 0 && targetIdx >= 0) {
      if (fromIdx + 1 === targetIdx) return 'after';
      if (fromIdx - 1 === targetIdx) return 'before';
   }
   if (vertical) {
      const relY = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
      return relY < 0.5 ? 'before' : 'after';
   }
   const relX = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
   return relX < 0.5 ? 'before' : 'after';
}
