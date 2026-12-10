import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ArrowLeftRight,
   Command,
   Search,
   Sparkles,
   Trash2,
   X,
} from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';

export const Overlays: React.FC = () => {
   const {
      boot,
      config,
      tabsState,
      activeTab,
      zh,
      activeModal,
      setActiveModal,
      splitTabId,
      splitRatio,
      setSplitRatioLocal,
      showToast,
   } = useHud();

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
                  sub: zh ? '浏览器命令' : 'Command',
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
               className="fixed top-[72px] left-1/2 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) shadow-2xl"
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
                           ? zh
                              ? '搜索标签页、书签或执行命令…'
                              : 'Search tabs, bookmarks, or run a command...'
                           : zh
                             ? '搜索已打开的标签页…'
                             : 'Search open tabs...'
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
                        {zh ? '无匹配结果' : 'No matching items'}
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
                                 ? 'bg-[var(--fnx-hover)] text-(--fnx-fg)'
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
               className="fixed top-[96px] left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3.5"
            >
               <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
                     <Trash2 className="h-4 w-4 text-[#f87171]" />
                     {zh ? '清理浏览数据' : 'Clear Browsing Data'}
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
                     {zh ? '时间范围' : 'Time range'}
                  </label>
                  <select
                     value={clearRange}
                     onChange={(e) => setClearRange(e.target.value)}
                     className="h-8.5 w-full rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 text-(--fnx-fg) outline-none"
                  >
                     <option value="1h">
                        {zh ? '过去 1 小时' : 'Last hour'}
                     </option>
                     <option value="24h">
                        {zh ? '过去 24 小时' : 'Last 24 hours'}
                     </option>
                     <option value="7d">
                        {zh ? '过去 7 天' : 'Last 7 days'}
                     </option>
                     <option value="all">{zh ? '全部时间' : 'All time'}</option>
                  </select>

                  <label className="flex cursor-pointer items-center gap-2 pt-1">
                     <input
                        type="checkbox"
                        checked={clearHist}
                        onChange={(e) => setClearHist(e.target.checked)}
                     />
                     <span>
                        {zh
                           ? '浏览历史与搜索记录'
                           : 'Browsing & search history'}
                     </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                     <input
                        type="checkbox"
                        checked={clearSiteData}
                        onChange={(e) => setClearSiteData(e.target.checked)}
                     />
                     <span>
                        {zh ? 'Cookie 与网站缓存' : 'Cookies and site cache'}
                     </span>
                  </label>
               </div>

               <div className="flex justify-end gap-2 pt-1">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {zh ? '取消' : 'Cancel'}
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
                           zh
                              ? '已清理选定浏览数据'
                              : 'Cleared selected browsing data',
                        );
                     }}
                  >
                     {zh ? '立即清理' : 'Clear Data'}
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
               className="fixed top-[120px] left-1/2 z-50 w-[min(380px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
               <div className="text-[14px] font-semibold">
                  {zh
                     ? `确定关闭包含 ${tabsState.tabs.length} 个标签页的窗口？`
                     : `Close window with ${tabsState.tabs.length} open tabs?`}
               </div>
               <p className="text-[12.5px] text-(--fnx-secondary)">
                  {zh
                     ? '下次启动时可自动恢复当前会话（可在设置中关闭此确认提示）。'
                     : 'Your session can be restored on next launch.'}
               </p>
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {zh ? '取消' : 'Cancel'}
                  </Button>
                  <Button
                     size="sm"
                     variant="danger"
                     onClick={() => {
                        setActiveModal(null);
                        hudIpc({ type: 'WINDOW_CLOSE' });
                     }}
                  >
                     {zh ? '关闭窗口' : 'Close Window'}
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
               className="fixed top-[120px] left-1/2 z-50 w-[min(380px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
               <div className="text-[14px] font-semibold">
                  {zh ? '保存当前工作区快照' : 'Save Workspace Snapshot'}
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
                        showToast(zh ? '工作区已保存' : 'Workspace saved');
                     }
                  }}
                  placeholder={
                     zh ? '工作区名称（如 前端开发）' : 'Workspace name...'
                  }
               />
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setActiveModal(null)}
                  >
                     {zh ? '取消' : 'Cancel'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     disabled={!wsName.trim()}
                     onClick={() => {
                        hudIpc({ type: 'SAVE_WORKSPACE', name: wsName.trim() });
                        setWsName('');
                        setActiveModal(null);
                        showToast(zh ? '工作区已保存' : 'Workspace saved');
                     }}
                  >
                     {zh ? '保存' : 'Save'}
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
               className="fixed top-[104px] left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 rounded-(--r-xl) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-4 shadow-2xl space-y-3"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold">
                     {zh ? '分享当前页面' : 'Share Current Page'}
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
                     {activeTab?.title || (zh ? '当前页面' : 'Current Page')}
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
                              zh
                                 ? '已发送到跨设备云标签'
                                 : 'Sent tab to Cloud Sync',
                           );
                        }
                        setActiveModal(null);
                     }}
                  >
                     {zh ? '发送到其他设备' : 'Send to Devices'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => {
                        if (activeTab?.url) {
                           navigator.clipboard
                              ?.writeText(activeTab.url)
                              .catch(() => {});
                           showToast(zh ? '已复制链接' : 'Copied link');
                        }
                        setActiveModal(null);
                     }}
                  >
                     {zh ? '复制链接' : 'Copy Link'}
                  </Button>
               </div>
            </div>
         )}

         {/* 6. Dual-WebView Split Divider */}
         {splitTabId > 0 &&
            (() => {
               const vw = window.innerWidth || 1280;
               const vertEl = document.querySelector(
                  '[data-hud-chrome="vertical"]',
               );
               const spEl = document.querySelector(
                  '[data-hud-chrome="sidepanel"]',
               );
               const vertRect = vertEl ? vertEl.getBoundingClientRect() : null;
               const spRect = spEl ? spEl.getBoundingClientRect() : null;
               const leftChrome = Math.max(
                  vertRect && vertRect.left < vw / 2 ? vertRect.right : 0,
                  spRect && spRect.left < vw / 2 ? spRect.right : 0,
               );
               const rightChrome = Math.max(
                  vertRect && vertRect.left >= vw / 2 ? vw - vertRect.left : 0,
                  spRect && spRect.left >= vw / 2 ? vw - spRect.left : 0,
               );
               const contentW = Math.max(200, vw - leftChrome - rightChrome);
               const dividerLeft = Math.round(
                  leftChrome + splitRatio * contentW,
               );
               return (
                  <div
                     data-hud-region="passive"
                     data-hud-radius="999"
                     style={{ left: `${dividerLeft}px` }}
                     onPointerDown={(e) => {
                        e.preventDefault();
                        const target = e.currentTarget;
                        try {
                           target.setPointerCapture(e.pointerId);
                        } catch {
                           // ignore
                        }
                        const onMove = (ev: PointerEvent) => {
                           const curVw = window.innerWidth || 1280;
                           const curContentW = Math.max(
                              200,
                              curVw - leftChrome - rightChrome,
                           );
                           const next = Math.max(
                              0.25,
                              Math.min(
                                 0.75,
                                 (ev.clientX - leftChrome) / curContentW,
                              ),
                           );
                           setSplitRatioLocal(next);
                           hudIpc({ type: 'SET_SPLIT_RATIO', ratio: next });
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
                     }}
                     className="fixed top-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 cursor-col-resize flex-col items-center gap-1 rounded-full border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-1 shadow-xl"
                  >
                     <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => hudIpc({ type: 'SWAP_SPLIT_PANES' })}
                        title={zh ? '交换左右分屏' : 'Swap panes'}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
                     >
                        <ArrowLeftRight className="h-3 w-3" />
                     </button>
                     <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => hudIpc({ type: 'CLOSE_SPLIT_VIEW' })}
                        title={zh ? '退出分屏' : 'Close split view'}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-(--fnx-secondary) hover:bg-[#ef4444]/20 hover:text-[#f87171]"
                     >
                        <X className="h-3 w-3" />
                     </button>
                  </div>
               );
            })()}
      </>
   );
};
