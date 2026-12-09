import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   CheckSquare,
   Clock,
   ExternalLink,
   RotateCcw,
   Search,
   Square,
   Star,
   Trash2,
   X,
} from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   fillQueryTemplate,
   formatHost,
   getBootPayload,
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

type TimeRange = 'all' | 'today' | 'yesterday' | 'week' | 'month';

function startOfDaySec(daysAgo = 0): number {
   const d = new Date();
   d.setHours(0, 0, 0, 0);
   d.setDate(d.getDate() - daysAgo);
   return Math.floor(d.getTime() / 1000);
}

function dayGroupKey(ts: number, zh: boolean): string {
   const today = startOfDaySec(0);
   const yesterday = startOfDaySec(1);
   if (ts >= today) return zh ? '今天' : 'Today';
   if (ts >= yesterday) return zh ? '昨天' : 'Yesterday';
   const d = new Date(ts * 1000);
   return d.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      year:
         d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
   });
}

function formatClock(ts: number): string {
   const d = new Date(ts * 1000);
   return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const HistoryApp: React.FC = () => {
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
      const brand = String(styles.tokens?.brand_name || '').trim() || 'Fynexo';
      syncDocLangAndTitle(zh, `浏览历史 · ${brand}`, `History — ${brand}`);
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

   const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      const today = startOfDaySec(0);
      const yesterday = startOfDaySec(1);
      const week = startOfDaySec(7);
      const month = startOfDaySec(30);
      return historyItems.filter((item) => {
         const ts = Number(item.visited_at) || 0;
         if (range === 'today' && ts < today) return false;
         if (range === 'yesterday' && (ts < yesterday || ts >= today))
            return false;
         if (range === 'week' && ts < week) return false;
         if (range === 'month' && ts < month) return false;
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

   const visibleItems = useMemo(
      () => filtered.slice(0, limit),
      [filtered, limit],
   );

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
      showToast(
         zh ? `已删除 ${urls.length} 条记录` : `Removed ${urls.length} items`,
      );
   };

   const runSearch = (sq: string) => {
      const eng = currentEngineObj(config);
      sendIpc({
         type: 'NAVIGATE',
         url: fillQueryTemplate(eng.url, encodeURIComponent(sq)),
      });
   };

   return (
      <div
         data-fnx="history-page"
         className="mx-auto flex min-h-dvh w-full max-w-[960px] flex-col gap-5 px-4 py-7 sm:px-6"
      >
         {/* Header */}
         <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
               <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] text-(--fnx-accent)">
                  <Clock className="h-[18px] w-[18px]" />
               </div>
               <div>
                  <div className="flex items-center gap-2">
                     <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-[var(--fnx-fg)]">
                        {zh ? '浏览历史' : 'History'}
                     </h1>
                     <span className="rounded-full border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] px-2 py-0.5 font-mono text-[var(--t-2xs)] text-[var(--fnx-muted)]">
                        {historyItems.length}
                     </span>
                  </div>
                  <p className="text-[var(--t-xs)] text-[var(--fnx-muted)]">
                     {zh
                        ? '按时间检索访问记录、搜索历史，或恢复刚关闭的标签页'
                        : 'Search visited pages by date, re-run searches, or reopen closed tabs'}
                  </p>
               </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
               <Button onClick={() => sendIpc({ type: 'REOPEN_CLOSED_TAB' })}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{zh ? '恢复关闭标签' : 'Reopen closed'}</span>
               </Button>
               <Button
                  active={selectMode}
                  disabled={filtered.length === 0}
                  onClick={() => {
                     setSelectMode((v) => !v);
                     setSelected(new Set());
                  }}
               >
                  <CheckSquare className="h-3.5 w-3.5" />
                  <span>{zh ? '批量管理' : 'Select'}</span>
               </Button>
               <Button
                  variant={clearArmed ? 'danger' : 'default'}
                  disabled={historyItems.length === 0}
                  onClick={() => {
                     if (!clearArmed) {
                        setClearArmed(true);
                        return;
                     }
                     setClearArmed(false);
                     sendIpc({ type: 'CLEAR_HISTORY' });
                     showToast(
                        zh ? '已清空浏览历史' : 'Browsing history cleared',
                     );
                  }}
               >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                     {clearArmed
                        ? zh
                           ? '确认清空？'
                           : 'Confirm clear?'
                        : zh
                          ? '清空全部'
                          : 'Clear all'}
                  </span>
               </Button>
            </div>
         </header>

         {/* Filters & Search */}
         <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
               {(
                  [
                     ['all', zh ? '全部' : 'All'],
                     ['today', zh ? '今天' : 'Today'],
                     ['yesterday', zh ? '昨天' : 'Yesterday'],
                     ['week', zh ? '近 7 天' : '7 days'],
                     ['month', zh ? '近 30 天' : '30 days'],
                  ] as const
               ).map(([key, label]) => (
                  <Button
                     key={key}
                     size="sm"
                     active={range === key}
                     onClick={() => {
                        setRange(key);
                        setLimit(120);
                     }}
                  >
                     {label}
                  </Button>
               ))}
            </div>
            <div className="relative w-full sm:w-72">
               <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fnx-muted)]" />
               <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={zh ? '搜索标题或域名...' : 'Search history...'}
                  className="pl-8.5 pr-7"
               />
               {query && (
                  <button
                     type="button"
                     onClick={() => setQuery('')}
                     aria-label={zh ? '清除搜索' : 'Clear search'}
                     className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--fnx-muted)] hover:text-[var(--fnx-fg)] cursor-pointer"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               )}
            </div>
         </div>

         {/* Batch Action Bar */}
         {selectMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-accent)/40 bg-[var(--fnx-accent-soft)] px-3.5 py-2">
               <span className="text-[var(--t-xs)] font-medium text-[var(--fnx-fg)]">
                  {zh
                     ? `已选择 ${selected.size} 项`
                     : `${selected.size} selected`}
               </span>
               <div className="flex items-center gap-2">
                  <Button
                     size="sm"
                     onClick={() => {
                        if (selected.size === visibleItems.length)
                           setSelected(new Set());
                        else
                           setSelected(new Set(visibleItems.map((i) => i.url)));
                     }}
                  >
                     {selected.size === visibleItems.length
                        ? zh
                           ? '取消全选'
                           : 'Deselect all'
                        : zh
                          ? '全选当前'
                          : 'Select visible'}
                  </Button>
                  <Button
                     size="sm"
                     variant="danger"
                     disabled={selected.size === 0}
                     onClick={handleBatchDelete}
                  >
                     <Trash2 className="h-3.5 w-3.5" />
                     <span>{zh ? '删除所选' : 'Delete selected'}</span>
                  </Button>
               </div>
            </div>
         )}

         {/* Recent Searches */}
         {recentSearches.length > 0 && !query && (
            <section
               data-fnx="history-searches"
               className="rounded-(--r-lg) border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] p-3.5"
            >
               <div className="mb-2 flex items-center justify-between">
                  <span className="text-[var(--t-xs)] font-semibold text-[var(--fnx-secondary)]">
                     {zh ? '最近搜索' : 'Recent searches'}
                  </span>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => sendIpc({ type: 'CLEAR_SEARCHES' })}
                  >
                     {zh ? '清空搜索' : 'Clear'}
                  </Button>
               </div>
               <div className="flex flex-wrap gap-1.5">
                  {recentSearches.map((sq) => (
                     <div
                        key={sq}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] pl-2.5 pr-1 py-1 text-[var(--t-xs)] text-[var(--fnx-secondary)] hover:border-[var(--fnx-hairline-hover)]"
                     >
                        <button
                           type="button"
                           onClick={() => runSearch(sq)}
                           className="hover:text-[var(--fnx-fg)] cursor-pointer"
                        >
                           {sq}
                        </button>
                        <button
                           type="button"
                           aria-label={zh ? '移除搜索词' : 'Remove search'}
                           onClick={() =>
                              sendIpc({ type: 'REMOVE_SEARCH', query: sq })
                           }
                           className="rounded-full p-0.5 text-[var(--fnx-muted)] hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)] cursor-pointer"
                        >
                           <X className="h-3 w-3" />
                        </button>
                     </div>
                  ))}
               </div>
            </section>
         )}

         {/* Date-grouped History List */}
         <div data-fnx="history-list" className="flex flex-col gap-5">
            {grouped.length === 0 ? (
               <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-[var(--fnx-hairline)] bg-[var(--fnx-surface)]/50 px-6 py-14 text-center">
                  <Clock className="mb-3 h-7 w-7 text-[var(--fnx-muted)] opacity-60" />
                  <div className="text-[var(--t-md)] font-medium text-[var(--fnx-fg)]">
                     {query
                        ? zh
                           ? '没有找到匹配的历史记录'
                           : 'No matching history entries'
                        : zh
                          ? '暂无浏览历史'
                          : 'No browsing history yet'}
                  </div>
               </div>
            ) : (
               grouped.map(([dayLabel, items]) => (
                  <section key={dayLabel} className="flex flex-col gap-1.5">
                     <div className="flex items-center justify-between px-1">
                        <h2 className="text-[var(--t-xs)] font-semibold text-[var(--fnx-secondary)]">
                           {dayLabel}
                           <span className="ml-2 font-mono font-normal text-[var(--fnx-muted)]">
                              {items.length}
                           </span>
                        </h2>
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => {
                              sendIpc({
                                 type: 'DELETE_HISTORY_BATCH',
                                 urls: items.map((i) => i.url),
                              });
                              showToast(
                                 zh
                                    ? `已删除「${dayLabel}」的记录`
                                    : `Cleared ${dayLabel}`,
                              );
                           }}
                        >
                           <Trash2 className="h-3 w-3" />
                           <span>{zh ? '清空当天' : 'Clear day'}</span>
                        </Button>
                     </div>

                     <div className="overflow-hidden rounded-(--r-lg) border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] divide-y divide-[var(--fnx-divider)]">
                        {items.map((h, idx) => {
                           const isSel = selected.has(h.url);
                           const isBm = bookmarkedUrls.has(h.url);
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
                                 className={`group flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--fnx-hover)] cursor-pointer ${
                                    isSel ? 'bg-[var(--fnx-accent-soft)]' : ''
                                 }`}
                              >
                                 <div className="flex min-w-0 flex-1 items-center gap-3">
                                    {selectMode && (
                                       <span className="text-(--fnx-accent)">
                                          {isSel ? (
                                             <CheckSquare className="h-4 w-4" />
                                          ) : (
                                             <Square className="h-4 w-4 text-[var(--fnx-muted)]" />
                                          )}
                                       </span>
                                    )}
                                    <span className="w-11 shrink-0 font-mono text-[var(--t-2xs)] text-[var(--fnx-muted)]">
                                       {formatClock(Number(h.visited_at) || 0)}
                                    </span>
                                    <SiteEmblem
                                       url={h.url}
                                       title={h.title}
                                       incognito={!!config.incognito}
                                       size="sm"
                                    />
                                    <div className="min-w-0 flex-1">
                                       <div className="truncate text-[var(--t-sm)] font-medium text-[var(--fnx-fg)]">
                                          {h.title || formatHost(h.url)}
                                       </div>
                                       <div className="truncate text-[var(--t-xs)] text-[var(--fnx-muted)]">
                                          {formatHost(h.url)}
                                       </div>
                                    </div>
                                 </div>
                                 {!selectMode && (
                                    <div
                                       className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                                       onClick={(e) => e.stopPropagation()}
                                    >
                                       <Button
                                          size="sm"
                                          variant="ghost"
                                          title={
                                             isBm
                                                ? zh
                                                   ? '取消收藏'
                                                   : 'Remove bookmark'
                                                : zh
                                                  ? '收藏到书签'
                                                  : 'Bookmark'
                                          }
                                          onClick={() =>
                                             sendIpc({
                                                type: 'TOGGLE_BOOKMARK',
                                                url: h.url,
                                                title:
                                                   h.title || formatHost(h.url),
                                             })
                                          }
                                       >
                                          <Star
                                             className={`h-3.5 w-3.5 ${isBm ? 'fill-[var(--fnx-warning)] text-[var(--fnx-warning)]' : ''}`}
                                          />
                                       </Button>
                                       <Button
                                          size="sm"
                                          variant="ghost"
                                          title={
                                             zh
                                                ? '后台新标签打开'
                                                : 'Open in new tab'
                                          }
                                          onClick={() =>
                                             sendIpc({
                                                type: 'NEW_TAB',
                                                url: h.url,
                                                title: h.title || '',
                                                background: true,
                                             })
                                          }
                                       >
                                          <ExternalLink className="h-3.5 w-3.5" />
                                       </Button>
                                       <Button
                                          size="sm"
                                          variant="ghost"
                                          title={
                                             zh ? '删除该条记录' : 'Delete item'
                                          }
                                          onClick={() =>
                                             sendIpc({
                                                type: 'DELETE_HISTORY_ITEM',
                                                url: h.url,
                                             })
                                          }
                                       >
                                          <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-danger)]" />
                                       </Button>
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
                     {zh
                        ? `加载更多（剩余 ${filtered.length - visibleItems.length} 条）`
                        : `Load more (${filtered.length - visibleItems.length} remaining)`}
                  </Button>
               </div>
            )}
         </div>

         <ToastBanner message={message} visible={visible} />
      </div>
   );
};
