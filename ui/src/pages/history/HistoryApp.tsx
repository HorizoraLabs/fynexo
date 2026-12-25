import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   Bookmark,
   Calendar,
   CalendarDays,
   CheckSquare,
   Clock,
   History,
   RotateCcw,
   Sparkles,
   Square,
   Trash2,
   X,
} from 'lucide-react';
import { Button, ToastBanner, useToast } from '@/components/Primitives';
import {
   InternalPageShell,
   type InternalNavItem,
} from '@/components/InternalPageShell';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   fillQueryTemplate,
   formatDisplayAddress,
   formatHost,
   getBootPayload,
   getPlatform,
   isZhLocale,
   sendIpc,
   syncDocLangAndTitle,
} from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import type {
   AppConfig,
   BookmarkItem,
   BootPayload,
   ComponentStyles,
   HistoryItem,
   ThemeColors,
} from '@/lib/types';
import { translate } from '@/lib/i18n';

type TimeRange = 'all' | 'today' | 'yesterday' | 'week' | 'closed';

interface ClosedTabEntry {
   url: string;
   title?: string;
}

function startOfDaySec(daysAgo = 0): number {
   const d = new Date();
   d.setHours(0, 0, 0, 0);
   d.setDate(d.getDate() - daysAgo);
   return Math.floor(d.getTime() / 1000);
}

function dayGroupKey(ts: number, zh: boolean): string {
   const today = startOfDaySec(0);
   const yesterday = startOfDaySec(1);
   const d = new Date(ts * 1000);
   const fullDate = d.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
   });
   if (ts >= today) {
      return zh ? `今天 — ${fullDate}` : `TODAY — ${fullDate.toUpperCase()}`;
   }
   if (ts >= yesterday) {
      return zh ? `昨天 — ${fullDate}` : `YESTERDAY — ${fullDate.toUpperCase()}`;
   }
   const sameYear = d.getFullYear() === new Date().getFullYear();
   return d
      .toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
         year: sameYear ? undefined : 'numeric',
         weekday: 'short',
         month: 'short',
         day: 'numeric',
      })
      .toUpperCase();
}

function formatClock(ts: number): string {
   const d = new Date(ts * 1000);
   return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const HistoryApp: React.FC = () => {
   const isMobile = getPlatform() === 'mobile';
   const initial = useMemo(() => getBootPayload(), []);
   const [config, setConfig] = useState<AppConfig>(initial.config || {});
   const [styles, setStyles] = useState<ComponentStyles>(initial.styles || {});
   const [activeTheme, setActiveTheme] = useState<ThemeColors>(
      initial.active_theme || {},
   );
   const [historyItems, setHistoryItems] = useState<HistoryItem[]>(
      Array.isArray(initial.history) ? initial.history : [],
   );
   const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(
      Array.isArray(initial.bookmarks) ? initial.bookmarks : [],
   );
   const [recentSearches, setRecentSearches] = useState<string[]>(
      Array.isArray(initial.recent_searches) ? initial.recent_searches : [],
   );
   const [closedTabs, setClosedTabs] = useState<ClosedTabEntry[]>(() => {
      const raw = (
         initial as BootPayload & { tabs?: { closed_tabs?: ClosedTabEntry[] } }
      ).tabs?.closed_tabs;
      return Array.isArray(raw) ? raw : [];
   });

   const [query, setQuery] = useState('');
   const [range, setRange] = useState<TimeRange>('all');
   const [selectMode, setSelectMode] = useState(false);
   const [selected, setSelected] = useState<Set<string>>(() => new Set());
   const [clearArmed, setClearArmed] = useState(false);
   const [limit, setLimit] = useState(120);

   const searchRef = useRef<HTMLInputElement>(null);
   const { message, visible, showToast } = useToast();
   const zh = isZhLocale(config.language);

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      syncDocLangAndTitle(zh, '浏览历史', 'History');
   }, [styles, activeTheme, config, zh]);

   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (payload: BootPayload) => {
         if (!payload) return;
         if (payload.config)
            setConfig((prev) => ({ ...prev, ...payload.config }));
         if (payload.styles) setStyles(payload.styles);
         if (payload.active_theme) setActiveTheme(payload.active_theme);
         if (Array.isArray(payload.history)) setHistoryItems(payload.history);
         if (Array.isArray(payload.bookmarks)) setBookmarks(payload.bookmarks);
         if (Array.isArray(payload.recent_searches))
            setRecentSearches(payload.recent_searches);
         const nextClosed = (
            payload as BootPayload & {
               tabs?: { closed_tabs?: ClosedTabEntry[] };
            }
         ).tabs?.closed_tabs;
         if (Array.isArray(nextClosed)) setClosedTabs(nextClosed);
      };
      const onKeyDown = (e: KeyboardEvent) => {
         const tag = (e.target as HTMLElement | null)?.tagName || '';
         if (
            e.key === '/' &&
            tag !== 'INPUT' &&
            tag !== 'TEXTAREA' &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
         ) {
            e.preventDefault();
            searchRef.current?.focus();
         }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
   }, []);

   useEffect(() => {
      if (!clearArmed) return;
      const t = window.setTimeout(() => setClearArmed(false), 3500);
      return () => window.clearTimeout(t);
   }, [clearArmed]);

   const bookmarkedUrls = useMemo(
      () => new Set(bookmarks.map((b) => b.url)),
      [bookmarks],
   );

   const counts = useMemo(() => {
      const today = startOfDaySec(0);
      const yesterday = startOfDaySec(1);
      const week = startOfDaySec(7);
      let todayN = 0;
      let yesterdayN = 0;
      let weekN = 0;
      for (const item of historyItems) {
         const ts = Number(item.visited_at) || 0;
         if (ts >= today) todayN++;
         else if (ts >= yesterday) yesterdayN++;
         if (ts >= week) weekN++;
      }
      return {
         all: historyItems.length,
         today: todayN,
         yesterday: yesterdayN,
         week: weekN,
         closed: closedTabs.length,
      };
   }, [historyItems, closedTabs.length]);

   const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      const today = startOfDaySec(0);
      const yesterday = startOfDaySec(1);
      const week = startOfDaySec(7);
      return historyItems.filter((item) => {
         const ts = Number(item.visited_at) || 0;
         if (range === 'today' && ts < today) return false;
         if (range === 'yesterday' && (ts < yesterday || ts >= today))
            return false;
         if (range === 'week' && ts < week) return false;
         if (!q) return true;
         return (
            String(item.title || '')
               .toLowerCase()
               .includes(q) ||
            String(item.url || '')
               .toLowerCase()
               .includes(q)
         );
      });
   }, [historyItems, query, range]);

   const filteredClosed = useMemo(() => {
      const q = query.trim().toLowerCase();
      if (!q) return closedTabs;
      return closedTabs.filter(
         (ct) =>
            String(ct.title || '')
               .toLowerCase()
               .includes(q) ||
            String(ct.url || '')
               .toLowerCase()
               .includes(q),
      );
   }, [closedTabs, query]);

   const visibleItems = useMemo(
      () => filtered.slice(0, limit),
      [filtered, limit],
   );
   const visibleUniqueUrls = useMemo(
      () => Array.from(new Set(visibleItems.map((i) => i.url))),
      [visibleItems],
   );
   const allVisibleSelected =
      visibleUniqueUrls.length > 0 &&
      visibleUniqueUrls.every((u) => selected.has(u));

   useEffect(() => {
      setSelected(new Set());
   }, [range, query]);

   const grouped = useMemo(() => {
      const map = new Map<string, HistoryItem[]>();
      for (const item of visibleItems) {
         const key = dayGroupKey(Number(item.visited_at) || 0, zh);
         const arr = map.get(key) || [];
         arr.push(item);
         map.set(key, arr);
      }
      return Array.from(map.entries());
   }, [visibleItems, zh]);

   const toggleSelected = (url: string) => {
      setSelected((prev) => {
         const next = new Set(prev);
         if (next.has(url)) next.delete(url);
         else next.add(url);
         return next;
      });
   };

   const handleBatchDelete = () => {
      const urls = Array.from(selected);
      if (!urls.length) return;
      sendIpc({ type: 'DELETE_HISTORY_BATCH', urls });
      setSelected(new Set());
      setSelectMode(false);
      showToast(translate(zh, 'history.removed_items', { v0: urls.length }));
   };

   const runSearch = (sq: string) => {
      const eng = currentEngineObj(config);
      sendIpc({
         type: 'NAVIGATE',
         url: fillQueryTemplate(eng.url, encodeURIComponent(sq)),
      });
   };

   const navItems: InternalNavItem[] = [
      {
         id: 'all',
         label: zh ? '全部历史' : 'All History',
         icon: <History className="size-3.5" />,
         count: counts.all,
      },
      {
         id: 'today',
         label: translate(zh, 'history.today'),
         icon: <Clock className="size-3.5" />,
         count: counts.today,
      },
      {
         id: 'yesterday',
         label: translate(zh, 'history.yesterday'),
         icon: <Calendar className="size-3.5" />,
         count: counts.yesterday,
      },
      {
         id: 'week',
         label: translate(zh, 'history.7_days'),
         icon: <CalendarDays className="size-3.5" />,
         count: counts.week,
      },
      {
         id: 'closed',
         label: translate(zh, 'history.reopen_closed'),
         icon: <RotateCcw className="size-3.5" />,
         count: counts.closed,
         dividerBefore: true,
      },
   ];

   return (
      <>
         <InternalPageShell
            pageId="history-page"
            mobileTitle={translate(zh, 'history.history')}
            searchPlaceholder={translate(zh, 'history.search_history')}
            searchValue={query}
            onSearchChange={setQuery}
            searchRef={searchRef}
            navItems={navItems}
            activeNavId={range}
            onSelectNav={(id) => {
               setRange(id as TimeRange);
               setLimit(120);
               setSelectMode(false);
            }}
         >
            {/* Header */}
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-(--fnx-hairline) pb-5">
               <div className="min-w-0 flex-1">
                  <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
                     {range === 'closed'
                        ? translate(zh, 'history.reopen_closed')
                        : translate(zh, 'history.history')}
                  </h1>
                  <p className="mt-1 text-[13px] text-(--fnx-muted)">
                     {range === 'closed'
                        ? isMobile
                           ? zh
                              ? '点击任意条目即可重新打开最近关闭的标签页。'
                              : 'Tap any entry to reopen a recently closed tab.'
                           : zh
                             ? '点击任意条目即可重新打开最近关闭的标签页（Ctrl+Shift+T）。'
                             : 'Click any entry to reopen a recently closed tab (Ctrl+Shift+T).'
                        : isMobile
                          ? zh
                             ? '按时间线浏览访问记录，可随时按关键词筛选。'
                             : 'Chronological browsing timeline with instant search.'
                          : zh
                            ? '按时间线浏览访问记录，也可随时按 Ctrl+K 全局检索。'
                            : 'Chronological browsing timeline. Search any visited page directly via Ctrl+K.'}
                  </p>
               </div>
               <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
                  {range !== 'closed' && (
                     <>
                        <Button
                           size="sm"
                           variant="ghost"
                           disabled={historyItems.length < 2}
                           title={translate(zh, 'history.deduplicate')}
                           onClick={() =>
                              sendIpc({ type: 'DEDUPLICATE_HISTORY' })
                           }
                        >
                           <Sparkles className="size-3.5" />
                           <span>{translate(zh, 'history.deduplicate')}</span>
                        </Button>
                        <Button
                           size="sm"
                           variant="ghost"
                           active={selectMode}
                           disabled={filtered.length === 0}
                           onClick={() => {
                              setSelectMode((v) => !v);
                              setSelected(new Set());
                           }}
                        >
                           <CheckSquare className="size-3.5" />
                           <span>{translate(zh, 'history.select')}</span>
                        </Button>
                        <Button
                           size="sm"
                           variant="danger"
                           disabled={historyItems.length === 0}
                           onClick={() => {
                              if (!clearArmed) {
                                 setClearArmed(true);
                                 return;
                              }
                              setClearArmed(false);
                              sendIpc({ type: 'CLEAR_HISTORY' });
                              showToast(
                                 translate(
                                    zh,
                                    'history.browsing_history_cleared',
                                 ),
                              );
                           }}
                        >
                           <Trash2 className="size-3.5" />
                           <span>
                              {clearArmed
                                 ? translate(zh, 'history.confirm_clear')
                                 : zh
                                   ? '清空浏览记录'
                                   : 'Clear Browsing Data'}
                           </span>
                        </Button>
                     </>
                  )}
               </div>
            </header>

            {/* Batch Action Bar */}
            {selectMode && range !== 'closed' && (
               <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-(--fnx-accent)/45 bg-(--fnx-accent-bg)/70 px-3.5 py-2.5">
                  <span className="text-[12.5px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'history.selected', { v0: selected.size })}
                  </span>
                  <div className="flex items-center gap-2">
                     <Button
                        size="sm"
                        onClick={() => {
                           if (allVisibleSelected) setSelected(new Set());
                           else setSelected(new Set(visibleUniqueUrls));
                        }}
                     >
                        {allVisibleSelected
                           ? translate(zh, 'history.deselect_all')
                           : translate(zh, 'history.select_visible')}
                     </Button>
                     <Button
                        size="sm"
                        variant="danger"
                        disabled={selected.size === 0}
                        onClick={handleBatchDelete}
                     >
                        <Trash2 className="size-3.5" />
                        <span>{translate(zh, 'history.delete_selected')}</span>
                     </Button>
                  </div>
               </div>
            )}

            {/* Recent Searches */}
            {range !== 'closed' && recentSearches.length > 0 && !query && (
               <section
                  data-fnx="history-searches"
                  className="mt-5 rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4 py-3"
               >
                  <div className="mb-2 flex items-center justify-between">
                     <span className="text-[11px] font-semibold tracking-[0.06em] text-(--fnx-muted) uppercase">
                        {translate(zh, 'history.recent_searches')}
                     </span>
                     <button
                        type="button"
                        onClick={() => sendIpc({ type: 'CLEAR_SEARCHES' })}
                        className="cursor-pointer text-[11.5px] text-(--fnx-muted) hover:text-(--fnx-fg)"
                     >
                        {translate(zh, 'history.clear')}
                     </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                     {recentSearches.map((sq) => (
                        <div
                           key={sq}
                           className="inline-flex items-center gap-1 rounded-full border border-(--fnx-hairline) bg-(--fnx-surface) py-1 pr-1 pl-2.5 text-[12px] text-(--fnx-secondary) hover:border-(--fnx-hairline-hover)"
                        >
                           <button
                              type="button"
                              onClick={() => runSearch(sq)}
                              className="cursor-pointer hover:text-(--fnx-fg)"
                           >
                              {sq}
                           </button>
                           <button
                              type="button"
                              aria-label={translate(zh, 'history.remove_search')}
                              onClick={() =>
                                 sendIpc({ type: 'REMOVE_SEARCH', query: sq })
                              }
                              className="cursor-pointer rounded-full p-0.5 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              <X className="size-3" />
                           </button>
                        </div>
                     ))}
                  </div>
               </section>
            )}

            {/* Recently Closed View */}
            {range === 'closed' ? (
               <div className="mt-5">
                  {filteredClosed.length === 0 ? (
                     <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/45 px-6 py-16 text-center">
                        <RotateCcw className="mb-3 size-7 text-(--fnx-muted) opacity-55" />
                        <div className="text-[14px] font-medium text-(--fnx-fg)">
                           {zh ? '暂无最近关闭的标签页' : 'No recently closed tabs'}
                        </div>
                     </div>
                  ) : (
                     <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 divide-y divide-(--fnx-hairline)">
                        {filteredClosed.map((ct, idx) => (
                           <button
                              key={`${ct.url}-${idx}`}
                              type="button"
                              onClick={() =>
                                 sendIpc({
                                    type: 'REOPEN_CLOSED_TAB',
                                    index: idx,
                                 })
                              }
                              className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-(--fnx-elevated)/45"
                           >
                              <SiteEmblem
                                 url={ct.url}
                                 title={ct.title}
                                 size="sm"
                                 bare
                              />
                              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2.5">
                                 <span className="truncate text-[13px] font-medium text-(--fnx-fg) sm:max-w-[55%] sm:shrink-0">
                                    {ct.title || formatHost(ct.url)}
                                 </span>
                                 <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                                    {formatDisplayAddress(ct.url) || formatHost(ct.url)}
                                 </span>
                              </div>
                              <RotateCcw className="size-3.5 shrink-0 text-(--fnx-muted)" />
                           </button>
                        ))}
                     </div>
                  )}
               </div>
            ) : (
               /* Date-grouped Chronological Timeline */
               <div data-fnx="history-list" className="mt-6 space-y-6">
                  {grouped.length === 0 ? (
                     <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/45 px-6 py-16 text-center">
                        <Clock className="mb-3 size-7 text-(--fnx-muted) opacity-55" />
                        <div className="text-[14px] font-medium text-(--fnx-fg)">
                           {query
                              ? translate(
                                   zh,
                                   'history.no_matching_history_entries',
                                )
                              : translate(zh, 'history.no_browsing_history_yet')}
                        </div>
                     </div>
                  ) : (
                     grouped.map(([dayLabel, items]) => (
                        <section key={dayLabel} className="space-y-2">
                           <div className="flex items-center justify-between px-0.5">
                              <h2 className="text-[11px] font-semibold tracking-[0.06em] text-(--fnx-muted) uppercase">
                                 {dayLabel}
                              </h2>
                              <button
                                 type="button"
                                 onClick={() => {
                                    sendIpc({
                                       type: 'DELETE_HISTORY_BATCH',
                                       urls: items.map((i) => i.url),
                                    });
                                    showToast(
                                       translate(zh, 'history.cleared', {
                                          v0: dayLabel,
                                       }),
                                    );
                                 }}
                                 className="cursor-pointer text-[11px] text-(--fnx-muted)/80 transition-colors hover:text-(--fnx-danger)"
                              >
                                 {translate(zh, 'history.clear_day')}
                              </button>
                           </div>

                           <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 divide-y divide-(--fnx-hairline)">
                              {items.map((h, idx) => {
                                 const isSel = selected.has(h.url);
                                 const isBm = bookmarkedUrls.has(h.url);
                                 const hostPath =
                                    formatDisplayAddress(h.url) ||
                                    formatHost(h.url);
                                 return (
                                    <div
                                       key={`${h.url}-${h.visited_at}-${idx}`}
                                       onClick={() => {
                                          if (selectMode) toggleSelected(h.url);
                                          else
                                             sendIpc({
                                                type: 'NAVIGATE',
                                                url: h.url,
                                             });
                                       }}
                                       className={`group flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-(--fnx-elevated)/45 ${
                                          isSel ? 'bg-(--fnx-accent-bg)/45' : ''
                                       }`}
                                    >
                                       <div className="flex min-w-0 flex-1 items-center gap-3">
                                          {selectMode && (
                                             <span className="shrink-0 text-(--fnx-accent)">
                                                {isSel ? (
                                                   <CheckSquare className="size-4" />
                                                ) : (
                                                   <Square className="size-4 text-(--fnx-muted)" />
                                                )}
                                             </span>
                                          )}
                                          <span className="hidden w-11 shrink-0 font-mono text-[11.5px] tabular-nums text-(--fnx-muted) sm:inline">
                                             {formatClock(
                                                Number(h.visited_at) || 0,
                                             )}
                                          </span>
                                          <SiteEmblem
                                             url={h.url}
                                             title={h.title}
                                             incognito={!!config.incognito}
                                             size="sm"
                                             bare
                                          />
                                          <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2.5">
                                             <span className="truncate text-[13px] font-medium text-(--fnx-fg) sm:max-w-[60%] sm:shrink-0">
                                                {h.title || formatHost(h.url)}
                                             </span>
                                             <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                                <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-(--fnx-muted)/85 sm:hidden">
                                                   {formatClock(
                                                      Number(h.visited_at) || 0,
                                                   )}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                                                   {hostPath}
                                                </span>
                                             </div>
                                          </div>
                                       </div>
                                       {!selectMode && (
                                          <div
                                             className="flex shrink-0 items-center gap-1"
                                             onClick={(e) => e.stopPropagation()}
                                          >
                                             <button
                                                type="button"
                                                title={
                                                   isBm
                                                      ? translate(
                                                           zh,
                                                           'history.remove_bookmark',
                                                        )
                                                      : translate(
                                                           zh,
                                                           'history.bookmark',
                                                        )
                                                }
                                                onClick={() =>
                                                   sendIpc({
                                                      type: 'TOGGLE_BOOKMARK',
                                                      url: h.url,
                                                      title:
                                                         h.title ||
                                                         formatHost(h.url),
                                                   })
                                                }
                                                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                                             >
                                                <Bookmark
                                                   className={`size-3.5 ${
                                                      isBm
                                                         ? 'fill-(--fnx-accent) text-(--fnx-accent)'
                                                         : ''
                                                   }`}
                                                />
                                             </button>
                                             <button
                                                type="button"
                                                title={translate(
                                                   zh,
                                                   'history.delete_item',
                                                )}
                                                onClick={() =>
                                                   sendIpc({
                                                      type: 'DELETE_HISTORY_ITEM',
                                                      url: h.url,
                                                   })
                                                }
                                                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-70 transition-colors hover:bg-(--fnx-danger)/12 hover:text-(--fnx-danger) hover:opacity-100 sm:size-7"
                                             >
                                                <X className="size-3.5" />
                                             </button>
                                          </div>
                                       )}
                                    </div>
                                 );
                              })}
                           </div>
                        </section>
                     ))
                  )}

                  {filtered.length > visibleItems.length && (
                     <div className="flex justify-center pt-1">
                        <Button onClick={() => setLimit((n) => n + 150)}>
                           {translate(zh, 'history.load_more_remaining', {
                              v0: filtered.length - visibleItems.length,
                           })}
                        </Button>
                     </div>
                  )}
               </div>
            )}
         </InternalPageShell>
         <ToastBanner message={message} visible={visible} />
      </>
   );
};
