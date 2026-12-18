import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ArrowLeftRight,
   Command,
   ExternalLink,
   PanelBottom,
   PanelRight,
   Search,
   Sparkles,
   Terminal,
   Trash2,
   X,
} from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';
import { translate } from '@/lib/i18n';

export const Overlays: React.FC = () => {
   const {
      boot,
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
      splitRatio,
      setSplitRatioLocal,
      devtoolsOpen,
      devtoolsDockSide,
      devtoolsRatio,
      setDevtoolsRatioLocal,
      showToast,
   } = useHud();

   const [, setViewportTick] = useState(0);
   useEffect(() => {
      if (!devtoolsOpen && splitTabId <= 0) return;
      const bump = () => setViewportTick((t) => t + 1);
      window.addEventListener('resize', bump);
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(bump) : null;
      const observeChrome = () => {
         if (!ro) return;
         ro.disconnect();
         document.querySelectorAll('[data-hud-chrome]').forEach((el) => ro.observe(el));
      };
      observeChrome();
      const rootEl = document.getElementById('root');
      const mo = rootEl
         ? new MutationObserver(() => {
              observeChrome();
              requestAnimationFrame(bump);
           })
         : null;
      if (rootEl && mo) {
         mo.observe(rootEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-hud-chrome', 'style', 'class'] });
      }
      const raf = requestAnimationFrame(bump);
      return () => {
         cancelAnimationFrame(raf);
         window.removeEventListener('resize', bump);
         ro?.disconnect();
         mo?.disconnect();
      };
   }, [devtoolsOpen, splitTabId, sidePanelOpen, styles, tabsState.active_id]);

   const [query, setQuery] = useState('');
   const [selIdx, setSelIdx] = useState(0);
   const [wsName, setWsName] = useState('');
   const [clearRange, setClearRange] = useState('all');
   const [clearHist, setClearHist] = useState(true);
   const [clearSiteData, setClearSiteData] = useState(true);
   const inputRef = useRef<HTMLInputElement | null>(null);

   useEffect(() => {
      setQuery('');
      setSelIdx(0);
      if (activeModal) {
         requestAnimationFrame(() => inputRef.current?.focus());
      }
   }, [activeModal]);

   const paletteItems = useMemo(() => {
      if (activeModal !== 'command_palette' && activeModal !== 'tab_search')
         return [];
      const q = query.trim().toLowerCase();
      const out: Array<{
         key: string;
         label: string;
         sub?: string;
         url?: string;
         run: () => void;
      }> = [];

      for (const tab of tabsState.tabs) {
         if (
            !q ||
            tab.title.toLowerCase().includes(q) ||
            tab.url.toLowerCase().includes(q)
         ) {
            out.push({
               key: `tab_${tab.id}`,
               label: tab.title || formatHost(tab.url),
               sub: tab.url,
               url: tab.url,
               run: () => {
                  hudIpc({ type: 'SWITCH_TAB', id: tab.id });
                  setActiveModal(null);
               },
            });
         }
      }

      if (activeModal === 'command_palette') {
         const cmds = [
            {
               k: 'new_tab',
               zh: '新建标签页',
               en: 'New Tab',
               run: () => hudIpc({ type: 'NEW_TAB' }),
            },
            {
               k: 'settings',
               zh: '打开偏好设置',
               en: 'Open Preferences',
               run: () => hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' }),
            },
            {
               k: 'history',
               zh: '打开浏览历史',
               en: 'Open History',
               run: () => hudIpc({ type: 'NEW_TAB', url: 'fynexo://history' }),
            },
            {
               k: 'bookmarks',
               zh: '打开书签管理',
               en: 'Open Bookmarks',
               run: () =>
                  hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' }),
            },
            {
               k: 'downloads',
               zh: '打开下载管理',
               en: 'Open Downloads',
               run: () =>
                  hudIpc({ type: 'NEW_TAB', url: 'fynexo://downloads' }),
            },
            {
               k: 'split',
               zh: '切换分屏视图',
               en: 'Toggle Split View',
               run: () => hudIpc({ type: 'TOGGLE_SPLIT_VIEW' }),
            },
            {
               k: 'reader',
               zh: '切换阅读模式',
               en: 'Toggle Reader Mode',
               run: () =>
                  hudIpc({ type: 'CONTENT_ACTION', action: 'toggle_reader' }),
            },
            {
               k: 'dark',
               zh: '切换智能强制暗黑',
               en: 'Toggle Smart Force Dark',
               run: () =>
                  hudIpc({
                     type: 'PATCH_HUD_PREFS',
                     force_dark: !config.force_dark,
                  }),
            },
            {
               k: 'screenshot',
               zh: '截取完整长图',
               en: 'Full-Page Screenshot',
               run: () => hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' }),
            },
            {
               k: 'trim',
               zh: '立即释放闲置内存',
               en: 'Flush Idle RAM',
               run: () => hudIpc({ type: 'FORCE_TRIM_MEMORY' }),
            },
         ];
         for (const c of cmds) {
            const label = zh ? c.zh : c.en;
            if (
               !q ||
               label.toLowerCase().includes(q) ||
               c.en.toLowerCase().includes(q) ||
               c.k.includes(q)
            ) {
               out.push({
                  key: `cmd_${c.k}`,
                  label,
                  sub: translate(zh, 'hud.overlays.command'),
                  run: () => {
                     c.run();
                     setActiveModal(null);
                  },
               });
            }
         }

         for (const ch of config.command_chains ?? []) {
            if (!q || ch.name.toLowerCase().includes(q)) {
               out.push({
                  key: `chain_${ch.id}`,
                  label: ch.name,
                  sub: (ch.steps ?? []).join(' → '),
                  run: () => {
                     for (const step of ch.steps ?? []) {
                        hudIpc({ type: 'HUD_ACTION', action: step });
                     }
                     setActiveModal(null);
                  },
               });
            }
         }

         for (const bm of boot.bookmarks ?? []) {
            if (out.length >= 20) break;
            if (
               q &&
               (bm.title.toLowerCase().includes(q) ||
                  bm.url.toLowerCase().includes(q))
            ) {
               out.push({
                  key: `bm_${bm.url}`,
                  label: bm.title || bm.url,
                  sub: bm.url,
                  url: bm.url,
                  run: () => {
                     hudIpc({ type: 'NEW_TAB', url: bm.url });
                     setActiveModal(null);
                  },
               });
            }
         }
      }

      return out.slice(0, 18);
   }, [
      activeModal,
      query,
      tabsState.tabs,
      config.force_dark,
      config.command_chains,
      boot.bookmarks,
      zh,
      setActiveModal,
   ]);

   return (
      <>
         {/* 1. Command Palette / Tab Search */}
         {(activeModal === 'command_palette' ||
            activeModal === 'tab_search') && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-modal fixed top-[72px] left-1/2 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) shadow-2xl"
            >
               <div className="flex items-center gap-2 border-b border-(--fnx-border) px-3.5 py-2.5">
                  {activeModal === 'command_palette' ? (
                     <Command className="h-4 w-4 text-(--fnx-accent)" />
                  ) : (
                     <Search className="h-4 w-4 text-(--fnx-accent)" />
                  )}
                  <input
                     ref={inputRef}
                     type="text"
                     value={query}
                     onChange={(e) => {
                        setQuery(e.target.value);
                        setSelIdx(0);
                     }}
                     onKeyDown={(e) => {
                        if (e.key === 'Escape') setActiveModal(null);
                        else if (e.key === 'ArrowDown') {
                           e.preventDefault();
                           setSelIdx((i) =>
                              Math.min(paletteItems.length - 1, i + 1),
                           );
                        } else if (e.key === 'ArrowUp') {
                           e.preventDefault();
                           setSelIdx((i) => Math.max(0, i - 1));
                        } else if (e.key === 'Enter' && paletteItems[selIdx]) {
                           e.preventDefault();
                           paletteItems[selIdx].run();
                        }
                     }}
                     placeholder={
                        activeModal === 'command_palette'
                           ? translate(zh, 'hud.overlays.search_tabs_bookmarks_or_run_a_command')
                           : translate(zh, 'hud.overlays.search_open_tabs')
                     }
                     className="flex-1 bg-transparent text-[13.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
                  />
                  <button
                     type="button"
                     onClick={() => setActiveModal(null)}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="h-4 w-4" />
                  </button>
               </div>
               <div className="max-h-[360px] overflow-y-auto p-1.5">
                  {paletteItems.length === 0 ? (
                     <div className="py-8 text-center text-[12.5px] text-(--fnx-muted)">
                        {translate(zh, 'hud.overlays.no_matching_items')}
                     </div>
                  ) : (
                     paletteItems.map((it, idx) => (
                        <button
                           key={it.key}
                           type="button"
                           onClick={it.run}
                           onMouseEnter={() => setSelIdx(idx)}
                           className={`flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-md) px-2.5 py-2 text-left transition-colors ${
                              idx === selIdx
                                 ? 'bg-(--fnx-hover) text-(--fnx-fg)'
                                 : 'text-(--fnx-secondary)'
                           }`}
                        >
                           {it.url ? (
                              <SiteEmblem
                                 url={it.url}
                                 title={it.label}
                                 size="sm"
                              />
                           ) : (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-(--fnx-surface) text-(--fnx-accent)">
                                 <Sparkles className="h-3.5 w-3.5" />
                              </span>
                           )}
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                 {it.label}
                              </div>
                              {it.sub && (
                                 <div className="truncate font-mono text-[11px] text-(--fnx-muted)">
                                    {it.sub}
                                 </div>
                              )}
                           </div>
                        </button>
                     ))
                  )}
               </div>
            </div>
         )}

         {/* 2. Clear Browsing Data Modal */}
         {activeModal === 'clear_data' && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-modal fixed top-[96px] left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3.5"
            >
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
            </div>
         )}

         {/* 3. Confirm Close Multi-Tab Window */}
         {activeModal === 'confirm_close' && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-modal fixed top-[120px] left-1/2 z-50 w-[min(380px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
               <div className="text-[14px] font-semibold">
                  {translate(zh, 'hud.overlays.close_window_with_open_tabs', { v0: tabsState.tabs.length })}
               </div>
               <p className="text-[12.5px] text-(--fnx-secondary)">
                  {translate(zh, 'hud.overlays.your_session_can_be_restored_on_next_launc')}
               </p>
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
                     variant="danger"
                     onClick={() => {
                        setActiveModal(null);
                        hudIpc({ type: 'WINDOW_CLOSE' });
                     }}
                  >
                     {translate(zh, 'hud.overlays.close_window')}
                  </Button>
               </div>
            </div>
         )}

         {/* 4. Save Workspace Prompt */}
         {activeModal === 'save_workspace' && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-modal fixed top-[120px] left-1/2 z-50 w-[min(380px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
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
            </div>
         )}

         {/* 5. Share / Link Card Modal (open_qr) */}
         {activeModal === 'qr_code' && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-modal fixed top-[104px] left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold">
                     {translate(zh, 'hud.overlays.share_current_page')}
                  </span>
                  <button
                     type="button"
                     onClick={() => setActiveModal(null)}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="h-4 w-4" />
                  </button>
               </div>
               <div className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-3">
                  <div className="truncate text-[13px] font-medium text-(--fnx-fg)">
                     {activeTab?.title || (translate(zh, 'hud.overlays.current_page'))}
                  </div>
                  <div className="mt-1 break-all font-mono text-[11.5px] text-(--fnx-muted)">
                     {activeTab?.url || ''}
                  </div>
               </div>
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     onClick={() => {
                        if (activeTab?.url) {
                           hudIpc({
                              type: 'SEND_TAB_TO_CLOUD',
                              title: activeTab.title || activeTab.url,
                              url: activeTab.url,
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
                        if (activeTab?.url) {
                           navigator.clipboard
                              ?.writeText(activeTab.url)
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
         )}

         {/* 6. Dual-WebView Split Divider & 7. Docked Native DevTools Bar/Divider */}
         {(splitTabId > 0 || devtoolsOpen) &&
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

               const areaTop =
                  isFullscreen || dockBottom || autoHide
                     ? 0
                     : tbRect
                       ? tbRect.top + tbRect.height
                       : 0;
               const areaLeft = isFullscreen
                  ? 0
                  : (vertSide === 'right' ? 0 : vertInsetW) + spLeftW;
               const areaRight = isFullscreen
                  ? 0
                  : (vertSide === 'right' ? vertInsetW : 0) + spRightW;
               const areaBottom =
                  isFullscreen || !dockBottom || autoHide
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

               if (devtoolsOpen) {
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

               const dividerLeft = Math.round(areaLeft + splitRatio * pageW);
               const activeHost = formatHost(activeTab?.url || '');

               return (
                  <>
                     {splitTabId > 0 && (
                        <div
                           data-hud-region="passive"
                           data-hud-radius="999"
                           style={{
                              left: `${dividerLeft}px`,
                              top: `${Math.round(areaTop + pageH / 2)}px`,
                           }}
                           onPointerDown={(e) => {
                              e.preventDefault();
                              const target = e.currentTarget;
                              try {
                                 target.setPointerCapture(e.pointerId);
                              } catch {
                                 // ignore
                              }
                              const onMove = (ev: PointerEvent) => {
                                 const next = Math.max(
                                    0.25,
                                    Math.min(
                                       0.75,
                                       (ev.clientX - areaLeft) /
                                          Math.max(200, pageW),
                                    ),
                                 );
                                 setSplitRatioLocal(next);
                                 hudIpc({
                                    type: 'SET_SPLIT_RATIO',
                                    ratio: next,
                                 });
                              };
                              const onUp = (ev: PointerEvent) => {
                                 try {
                                    target.releasePointerCapture(ev.pointerId);
                                 } catch {
                                    // ignore
                                 }
                                 target.removeEventListener(
                                    'pointermove',
                                    onMove,
                                 );
                                 target.removeEventListener('pointerup', onUp);
                                 target.removeEventListener(
                                    'pointercancel',
                                    onUp,
                                 );
                              };
                              target.addEventListener('pointermove', onMove);
                              target.addEventListener('pointerup', onUp);
                              target.addEventListener('pointercancel', onUp);
                           }}
                           className="fixed z-40 flex -translate-x-1/2 -translate-y-1/2 cursor-col-resize flex-col items-center gap-1 rounded-full border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-1 shadow-xl"
                        >
                           <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() =>
                                 hudIpc({ type: 'SWAP_SPLIT_PANES' })
                              }
                              title={translate(zh, 'hud.overlays.swap_panes')}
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
                     )}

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
