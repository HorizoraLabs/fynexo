import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   Bookmark,
   BookOpen,
   Check,
   Download,
   ExternalLink,
   FolderOpen,
   History,
   NotebookPen,
   PanelLeft,
   Pause,
   Pin,
   Play,
   Plus,
   RotateCcw,
   Search,
   Trash2,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { TagChip } from '@/components/UiChips';
import { formatBytes, formatHost, formatSpeed, formatTimeAgo } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { deriveNoteTitle, noteExcerpt } from '@/lib/noteMarkdown';
import { hudIpc, useHud } from '../../HudContext';
import { IconButton } from '../../ui/Button';
import {
   clampPopoverRight,
   PopoverHeader,
   PopoverKbd,
   PopoverShell,
} from './PopoverShared';

const POPOVER_W = 324;

const HubSearchInput: React.FC<{
   value: string;
   onChange: (v: string) => void;
   placeholder: string;
   inputRef: React.RefObject<HTMLInputElement | null>;
}> = ({ value, onChange, placeholder, inputRef }) => (
   <div className="flex h-8.5 items-center gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) px-2.5 transition-colors focus-within:border-(--fnx-accent)/80">
      <Search className="size-3.5 shrink-0 text-(--fnx-muted)" />
      <input
         ref={inputRef}
         type="text"
         value={value}
         onChange={(e) => onChange(e.target.value)}
         placeholder={placeholder}
         spellCheck={false}
         autoComplete="off"
         className="min-w-0 flex-1 bg-transparent text-[12px] font-medium text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
      />
      {value && (
         <button
            type="button"
            onClick={() => {
               onChange('');
               inputRef.current?.focus();
            }}
            className="flex size-4 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:text-(--fnx-fg)"
         >
            <X className="size-3" />
         </button>
      )}
   </div>
);

const HubFooter: React.FC<{
   left?: React.ReactNode;
   fullLabel: string;
   onOpenFull: () => void;
}> = ({ left, fullLabel, onOpenFull }) => (
   <div className="flex items-center justify-between gap-2 border-t border-(--fnx-hairline) pt-3">
      <div className="flex min-w-0 items-center">{left}</div>
      <button
         type="button"
         onClick={onOpenFull}
         className="inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 text-[11.5px] font-medium text-(--fnx-fg) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover)"
      >
         <span>{fullLabel}</span>
         <ExternalLink className="size-3 text-(--fnx-muted)" />
      </button>
   </div>
);

export const HubPopovers: React.FC<{
   vAnchor: React.CSSProperties;
}> = ({ vAnchor }) => {
   const {
      boot,
      config,
      tabsState,
      activeTab,
      downloads,
      zh,
      activePopover,
      setActivePopover,
      popoverAnchorRight,
      setActiveModal,
      setSideRailOpen,
      setSidePanelOpen,
      setSidePanelTab,
   } = useHud();

   const [searchOpen, setSearchOpen] = useState(false);
   const [query, setQuery] = useState('');
   const [historySubTab, setHistorySubTab] = useState<'all' | 'closed'>('all');
   const [bmSubTab, setBmSubTab] = useState<'bookmarks' | 'reading'>(
      'bookmarks',
   );
   const searchInputRef = useRef<HTMLInputElement | null>(null);

   const isHubOpen =
      activePopover === 'downloads' ||
      activePopover === 'history_hub' ||
      activePopover === 'bookmarks_hub' ||
      activePopover === 'notes_hub';

   useEffect(() => {
      setSearchOpen(false);
      setQuery('');
      setHistorySubTab('all');
   }, [activePopover]);

   useEffect(() => {
      if (searchOpen) {
         requestAnimationFrame(() => searchInputRef.current?.focus());
      }
   }, [searchOpen]);

   const q = query.trim().toLowerCase();

   const filteredDownloads = useMemo(() => {
      if (!q) return downloads.slice(0, 15);
      return downloads
         .filter(
            (d) =>
               (d.name || '').toLowerCase().includes(q) ||
               (d.url || '').toLowerCase().includes(q),
         )
         .slice(0, 15);
   }, [downloads, q]);

   const historyItems = boot.history ?? [];
   const closedTabs = tabsState.closed_tabs ?? [];
   const filteredHistory = useMemo(() => {
      const list = !q
         ? historyItems
         : historyItems.filter(
              (h) =>
                 (h.title || '').toLowerCase().includes(q) ||
                 (h.url || '').toLowerCase().includes(q),
           );
      return list.slice(0, 20);
   }, [historyItems, q]);

   const filteredClosedTabs = useMemo(() => {
      if (!q) return closedTabs.slice(0, 15);
      return closedTabs
         .filter(
            (c) =>
               (c.title || '').toLowerCase().includes(q) ||
               (c.url || '').toLowerCase().includes(q),
         )
         .slice(0, 15);
   }, [closedTabs, q]);

   const bookmarks = boot.bookmarks ?? [];
   const readingList = boot.reading_list ?? [];
   const unreadReadingCount = useMemo(
      () => readingList.filter((r) => !r.read).length,
      [readingList],
   );

   const filteredBookmarks = useMemo(() => {
      const list = !q
         ? bookmarks
         : bookmarks.filter(
              (b) =>
                 (b.title || '').toLowerCase().includes(q) ||
                 (b.url || '').toLowerCase().includes(q) ||
                 (b.folder || '').toLowerCase().includes(q),
           );
      return list.slice(0, 24);
   }, [bookmarks, q]);

   const filteredReading = useMemo(() => {
      const sorted = [...readingList].sort((a, b) => {
         if (Boolean(a.read) !== Boolean(b.read)) return a.read ? 1 : -1;
         return (b.added_at || 0) - (a.added_at || 0);
      });
      const list = !q
         ? sorted
         : sorted.filter(
              (r) =>
                 (r.title || '').toLowerCase().includes(q) ||
                 (r.url || '').toLowerCase().includes(q),
           );
      return list.slice(0, 24);
   }, [readingList, q]);

   const notes = boot.notes ?? [];
   const filteredNotes = useMemo(() => {
      const sorted = [...notes].sort((a, b) => {
         if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
         return (
            (b.updated_at || b.created_at || 0) -
            (a.updated_at || a.created_at || 0)
         );
      });
      const list = !q
         ? sorted
         : sorted.filter(
              (n) =>
                 (n.title || '').toLowerCase().includes(q) ||
                 (n.content || '').toLowerCase().includes(q) ||
                 (n.site_host || '').toLowerCase().includes(q),
           );
      return list.slice(0, 20);
   }, [notes, q]);

   if (!isHubOpen) return null;

   const close = () => setActivePopover(null);
   const openFullPage = (url: string) => {
      hudIpc({ type: 'NEW_TAB', url });
      close();
   };
   const openUrl = (
      url: string,
      e?: React.MouseEvent<HTMLElement>,
      forceNewTab = false,
   ) => {
      const newTab =
         forceNewTab ||
         Boolean(e && (e.ctrlKey || e.metaKey || e.button === 1));
      hudIpc({ type: newTab ? 'NEW_TAB' : 'NAVIGATE', url });
      close();
   };

   const anchorLeft = clampPopoverRight(popoverAnchorRight, POPOVER_W, 12);
   const curUrl = activeTab?.url || '';
   const canSaveCurrentPage = /^https?:\/\//i.test(curUrl);
   const spEnabled =
      String(config.side_panel_mode || 'on').toLowerCase() !== 'off';

   /* ───────────────────── 1. Downloads Hub ───────────────────── */
   if (activePopover === 'downloads') {
      const totalSpeedBps = downloads.reduce(
         (acc, d) =>
            d.status === 'downloading' && d.speed_bps ? acc + d.speed_bps : acc,
         0,
      );
      const totalSpdStr = totalSpeedBps > 0 ? formatSpeed(totalSpeedBps) : '';

      return (
         <PopoverShell
            style={{ ...vAnchor, left: anchorLeft }}
            className="w-[324px] space-y-3 p-3.5"
         >
            <PopoverHeader
               icon={<Download className="size-4 text-(--fnx-fg)" />}
               title={translate(zh, 'hud.popovers.downloads')}
               right={
                  <>
                     {totalSpdStr && (
                        <span className="font-mono text-[11px] font-medium tabular-nums text-(--fnx-accent)">
                           {totalSpdStr}
                        </span>
                     )}
                     <IconButton
                        size="sm"
                        active={searchOpen}
                        muted={!searchOpen}
                        onClick={() => setSearchOpen((v) => !v)}
                        title={zh ? '搜索下载' : 'Search downloads'}
                     >
                        <Search className="size-3" />
                     </IconButton>
                     <PopoverKbd>Ctrl+J</PopoverKbd>
                  </>
               }
            />

            {searchOpen && (
               <HubSearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder={zh ? '筛选下载记录...' : 'Filter downloads...'}
                  inputRef={searchInputRef}
               />
            )}

            {filteredDownloads.length === 0 ? (
               <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                  {q
                     ? zh
                        ? '没有匹配的下载项'
                        : 'No matching downloads'
                     : translate(zh, 'hud.popovers.no_recent_downloads')}
               </div>
            ) : (
               <div className="max-h-[290px] space-y-1.5 overflow-y-auto">
                  {filteredDownloads.map((dl, idx) => {
                     const isDead =
                        dl.status === 'cancelled' ||
                        dl.status === 'failed' ||
                        dl.status === 'interrupted' ||
                        dl.status === 'removed';
                     const pct =
                        dl.total_bytes && dl.total_bytes > 0
                           ? Math.min(
                                100,
                                Math.round(
                                   ((dl.bytes_received || 0) / dl.total_bytes) *
                                      100,
                                ),
                             )
                           : 0;
                     const etaSecs =
                        dl.status === 'downloading' &&
                        dl.speed_bps &&
                        dl.speed_bps > 0 &&
                        dl.total_bytes &&
                        dl.total_bytes > (dl.bytes_received || 0)
                           ? Math.max(
                                1,
                                Math.round(
                                   (dl.total_bytes - (dl.bytes_received || 0)) /
                                      dl.speed_bps,
                                ),
                             )
                           : null;
                     const statusText =
                        dl.status === 'downloading'
                           ? `${formatBytes(dl.bytes_received)} / ${formatBytes(dl.total_bytes)}`
                           : dl.status === 'completed'
                             ? `${formatBytes(dl.total_bytes || dl.bytes_received)} · ${zh ? '已完成' : 'Done'}`
                             : dl.status === 'paused'
                               ? `${formatBytes(dl.bytes_received)} · ${zh ? '已暂停' : 'Paused'}`
                               : dl.status === 'cancelled'
                                 ? zh
                                    ? '已取消'
                                    : 'Cancelled'
                                 : dl.status === 'failed' ||
                                     dl.status === 'interrupted'
                                   ? zh
                                      ? '下载失败'
                                      : 'Failed'
                                   : dl.status;

                     return (
                        <div
                           key={`${dl.id ?? idx}_${dl.name}`}
                           className="group rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 p-2.5 transition-colors hover:border-(--fnx-hairline-hover)"
                        >
                           <div className="flex items-center justify-between gap-2">
                              <button
                                 type="button"
                                 disabled={dl.status !== 'completed'}
                                 onClick={() => {
                                    if (dl.status === 'completed') {
                                       hudIpc({
                                          type: 'OPEN_DOWNLOAD_FILE',
                                          filename: dl.name,
                                          id: dl.id,
                                       });
                                       close();
                                    }
                                 }}
                                 className={`min-w-0 flex-1 truncate text-left text-[12px] font-medium ${
                                    isDead
                                       ? 'cursor-default text-(--fnx-muted) line-through'
                                       : dl.status === 'completed'
                                         ? 'cursor-pointer text-(--fnx-fg) hover:text-(--fnx-accent)'
                                         : 'cursor-default text-(--fnx-fg)'
                                 }`}
                              >
                                 {dl.name}
                              </button>
                              <div className="flex shrink-0 items-center gap-0.5">
                                 {dl.status === 'downloading' &&
                                    dl.id != null && (
                                       <>
                                          <button
                                             type="button"
                                             title={zh ? '暂停' : 'Pause'}
                                             onClick={() =>
                                                hudIpc({
                                                   type: 'PAUSE_DOWNLOAD',
                                                   id: dl.id,
                                                })
                                             }
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                          >
                                             <Pause className="size-3" />
                                          </button>
                                          <button
                                             type="button"
                                             title={zh ? '取消' : 'Cancel'}
                                             onClick={() =>
                                                hudIpc({
                                                   type: 'CANCEL_DOWNLOAD',
                                                   id: dl.id,
                                                })
                                             }
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                          >
                                             <X className="size-3" />
                                          </button>
                                       </>
                                    )}
                                 {dl.status === 'paused' && dl.id != null && (
                                    <button
                                       type="button"
                                       title={zh ? '继续' : 'Resume'}
                                       onClick={() =>
                                          hudIpc({
                                             type: 'RESUME_DOWNLOAD',
                                             id: dl.id,
                                          })
                                       }
                                       className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <Play className="size-3" />
                                    </button>
                                 )}
                                 {dl.status === 'completed' && (
                                    <button
                                       type="button"
                                       title={translate(
                                          zh,
                                          'downloads.show_in_folder',
                                       )}
                                       onClick={() => {
                                          hudIpc({
                                             type: 'REVEAL_DOWNLOAD_FILE',
                                             filename: dl.name,
                                             id: dl.id,
                                          });
                                          close();
                                       }}
                                       className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <FolderOpen className="size-3" />
                                    </button>
                                 )}
                              </div>
                           </div>
                           {dl.status === 'downloading' && (
                              <div className="mt-2 h-1 overflow-hidden rounded-full bg-(--fnx-panel)">
                                 <div
                                    className="h-full bg-(--fnx-accent) transition-all duration-200"
                                    style={{ width: `${pct}%` }}
                                 />
                              </div>
                           )}
                           <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] tabular-nums text-(--fnx-muted)">
                              <span>{statusText}</span>
                              {dl.status === 'downloading' && (
                                 <span>
                                    {etaSecs !== null
                                       ? etaSecs < 60
                                          ? zh
                                             ? `剩 ${etaSecs}s`
                                             : `${etaSecs}s left`
                                          : zh
                                            ? `剩 ${Math.ceil(etaSecs / 60)}m`
                                            : `${Math.ceil(etaSecs / 60)}m left`
                                       : `${pct}%`}
                                 </span>
                              )}
                           </div>
                        </div>
                     );
                  })}
               </div>
            )}

            <HubFooter
               left={
                  <button
                     type="button"
                     onClick={() => {
                        hudIpc({ type: 'OPEN_DOWNLOADS_DIR' });
                        close();
                     }}
                     className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <FolderOpen className="size-3.5 text-(--fnx-muted)" />
                     <span>{translate(zh, 'downloads.open_folder')}</span>
                  </button>
               }
               fullLabel={translate(zh, 'hud.popovers.all')}
               onOpenFull={() => openFullPage('fynexo://downloads')}
            />
         </PopoverShell>
      );
   }

   /* ───────────────────── 2. History Hub ───────────────────── */
   if (activePopover === 'history_hub') {
      return (
         <PopoverShell
            style={{ ...vAnchor, left: anchorLeft }}
            className="w-[324px] space-y-3 p-3.5"
         >
            <PopoverHeader
               icon={<History className="size-4 text-(--fnx-fg)" />}
               title={translate(zh, 'hud.popovers.history')}
               right={
                  <>
                     <IconButton
                        size="sm"
                        active={searchOpen}
                        muted={!searchOpen}
                        onClick={() => setSearchOpen((v) => !v)}
                        title={zh ? '搜索历史记录' : 'Search history'}
                     >
                        <Search className="size-3" />
                     </IconButton>
                     <PopoverKbd>Ctrl+H</PopoverKbd>
                  </>
               }
            />

            {closedTabs.length > 0 && (
               <div className="flex items-center gap-1 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/80 p-0.5">
                  <button
                     type="button"
                     onClick={() => setHistorySubTab('all')}
                     className={`h-6.5 flex-1 cursor-pointer rounded-md text-[11.5px] font-medium transition-colors ${
                        historySubTab === 'all'
                           ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                           : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                     }`}
                  >
                     {zh ? '全部' : 'All'}
                  </button>
                  <button
                     type="button"
                     onClick={() => setHistorySubTab('closed')}
                     className={`inline-flex h-6.5 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[11.5px] font-medium transition-colors ${
                        historySubTab === 'closed'
                           ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                           : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                     }`}
                  >
                     <span>
                        {translate(zh, 'hud.popovers.recently_closed')}
                     </span>
                     <span className="rounded bg-(--fnx-surface) px-1 py-px font-mono text-[9.5px] text-(--fnx-muted)">
                        {closedTabs.length}
                     </span>
                  </button>
               </div>
            )}

            {searchOpen && (
               <HubSearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder={translate(zh, 'hud.side.filter_history')}
                  inputRef={searchInputRef}
               />
            )}

            {historySubTab === 'closed' && closedTabs.length > 0 ? (
               filteredClosedTabs.length === 0 ? (
                  <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                     {zh ? '没有匹配的标签页' : 'No matching tabs'}
                  </div>
               ) : (
                  <div className="max-h-[290px] space-y-0.5 overflow-y-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/60 p-1">
                     {filteredClosedTabs.map((ct, idx) => (
                        <button
                           key={`${ct.url}_${idx}`}
                           type="button"
                           onClick={() => {
                              hudIpc({ type: 'NEW_TAB', url: ct.url });
                              close();
                           }}
                           className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-(--fnx-hover)"
                        >
                           <SiteEmblem
                              url={ct.url}
                              title={ct.title}
                              size="sm"
                              bare
                           />
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                 {ct.title || formatHost(ct.url)}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                 {formatHost(ct.url) || ct.url}
                              </div>
                           </div>
                           <RotateCcw className="size-3 shrink-0 text-(--fnx-muted)" />
                        </button>
                     ))}
                  </div>
               )
            ) : filteredHistory.length === 0 ? (
               <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                  {q
                     ? zh
                        ? '没有匹配的历史记录'
                        : 'No matching history'
                     : zh
                       ? '暂无历史记录'
                       : 'No history yet'}
               </div>
            ) : (
               <div className="max-h-[290px] space-y-0.5 overflow-y-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/60 p-1">
                  {filteredHistory.map((h, idx) => (
                     <div
                        key={`${h.url}_${h.visited_at}_${idx}`}
                        className="group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-(--fnx-hover)"
                     >
                        <button
                           type="button"
                           onClick={(e) => openUrl(h.url, e)}
                           onAuxClick={(e) => {
                              if (e.button === 1) openUrl(h.url, e, true);
                           }}
                           className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                        >
                           <SiteEmblem
                              url={h.url}
                              title={h.title}
                              size="sm"
                              bare
                           />
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                 {h.title || formatHost(h.url)}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                 {formatHost(h.url) || h.url}
                                 {h.visited_at
                                    ? ` · ${formatTimeAgo(h.visited_at, zh)}`
                                    : ''}
                              </div>
                           </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                           <button
                              type="button"
                              title={zh ? '在新标签页打开' : 'Open in new tab'}
                              onClick={() => openUrl(h.url, undefined, true)}
                              className="flex size-5.5 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                           >
                              <ExternalLink className="size-2.5" />
                           </button>
                           <button
                              type="button"
                              title={zh ? '删除记录' : 'Remove'}
                              onClick={() =>
                                 hudIpc({
                                    type: 'DELETE_HISTORY_ITEM',
                                    url: h.url,
                                 })
                              }
                              className="flex size-5.5 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                           >
                              <X className="size-2.5" />
                           </button>
                        </div>
                     </div>
                  ))}
               </div>
            )}

            <HubFooter
               left={
                  <button
                     type="button"
                     onClick={() => {
                        setActivePopover(null);
                        setActiveModal('clear_data');
                     }}
                     className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <Trash2 className="size-3.5 text-(--fnx-muted)" />
                     <span>{zh ? '清除数据' : 'Clear data'}</span>
                  </button>
               }
               fullLabel={translate(zh, 'hud.popovers.all')}
               onOpenFull={() => openFullPage('fynexo://history')}
            />
         </PopoverShell>
      );
   }

   /* ───────────────────── 3. Bookmarks & Reading Hub ───────────────────── */
   if (activePopover === 'bookmarks_hub') {
      const fullUrl =
         bmSubTab === 'reading'
            ? 'fynexo://bookmarks#reading'
            : 'fynexo://bookmarks';

      return (
         <PopoverShell
            style={{ ...vAnchor, left: anchorLeft }}
            className="w-[324px] space-y-3 p-3.5"
         >
            <PopoverHeader
               icon={<Bookmark className="size-4 text-(--fnx-fg)" />}
               title={translate(zh, 'hud.popovers.bookmarks_reading')}
               right={
                  <>
                     <IconButton
                        size="sm"
                        active={searchOpen}
                        muted={!searchOpen}
                        onClick={() => setSearchOpen((v) => !v)}
                        title={zh ? '搜索书签' : 'Search bookmarks'}
                     >
                        <Search className="size-3" />
                     </IconButton>
                     <PopoverKbd>Ctrl+Shift+O</PopoverKbd>
                  </>
               }
            />

            <div className="flex items-center gap-1 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/80 p-0.5">
               <button
                  type="button"
                  onClick={() => setBmSubTab('bookmarks')}
                  className={`inline-flex h-6.5 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[11.5px] font-medium transition-colors ${
                     bmSubTab === 'bookmarks'
                        ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                        : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                  }`}
               >
                  <Bookmark className="size-3" />
                  <span>{zh ? '书签' : 'Bookmarks'}</span>
               </button>
               <button
                  type="button"
                  onClick={() => setBmSubTab('reading')}
                  className={`inline-flex h-6.5 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[11.5px] font-medium transition-colors ${
                     bmSubTab === 'reading'
                        ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                        : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                  }`}
               >
                  <BookOpen className="size-3" />
                  <span>{zh ? '阅读列表' : 'Reading'}</span>
                  {unreadReadingCount > 0 && (
                     <span className="rounded bg-(--fnx-accent-bg) px-1 py-px font-mono text-[9.5px] text-(--fnx-accent-text)">
                        {unreadReadingCount}
                     </span>
                  )}
               </button>
            </div>

            {searchOpen && (
               <HubSearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder={
                     bmSubTab === 'reading'
                        ? zh
                           ? '筛选阅读列表...'
                           : 'Filter reading list...'
                        : translate(zh, 'hud.side.filter_bookmarks')
                  }
                  inputRef={searchInputRef}
               />
            )}

            {bmSubTab === 'bookmarks' ? (
               filteredBookmarks.length === 0 ? (
                  <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                     {q
                        ? zh
                           ? '没有匹配的书签'
                           : 'No matching bookmarks'
                        : zh
                          ? '暂无书签'
                          : 'No bookmarks yet'}
                  </div>
               ) : (
                  <div className="max-h-[290px] space-y-0.5 overflow-y-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/60 p-1">
                     {filteredBookmarks.map((bm, idx) => (
                        <div
                           key={`${bm.url}_${bm.title}_${idx}`}
                           className="group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-(--fnx-hover)"
                        >
                           <button
                              type="button"
                              onClick={(e) => openUrl(bm.url, e)}
                              onAuxClick={(e) => {
                                 if (e.button === 1) openUrl(bm.url, e, true);
                              }}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                           >
                              <SiteEmblem
                                 url={bm.url}
                                 title={bm.title}
                                 size="sm"
                                 bare
                              />
                              <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-1.5">
                                    <span className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                       {bm.title || formatHost(bm.url)}
                                    </span>
                                    {Array.isArray(bm.tags) &&
                                       bm.tags
                                          .slice(0, 1)
                                          .map((tag) => (
                                             <TagChip
                                                key={tag}
                                                tag={tag}
                                                size="xs"
                                             />
                                          ))}
                                 </div>
                                 <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                    {bm.folder
                                       ? `${bm.folder} · ${formatHost(bm.url)}`
                                       : formatHost(bm.url) || bm.url}
                                 </div>
                              </div>
                           </button>
                           <button
                              type="button"
                              title={zh ? '在新标签页打开' : 'Open in new tab'}
                              onClick={() => openUrl(bm.url, undefined, true)}
                              className="flex size-5.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-0 transition-opacity group-hover:opacity-100 hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                           >
                              <ExternalLink className="size-2.5" />
                           </button>
                        </div>
                     ))}
                  </div>
               )
            ) : filteredReading.length === 0 ? (
               <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                  {q
                     ? zh
                        ? '没有匹配的阅读项'
                        : 'No matching items'
                     : zh
                       ? '阅读列表为空'
                       : 'Reading list is empty'}
               </div>
            ) : (
               <div className="max-h-[290px] space-y-0.5 overflow-y-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/60 p-1">
                  {filteredReading.map((item) => (
                     <div
                        key={item.id || item.url}
                        className="group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-(--fnx-hover)"
                     >
                        <button
                           type="button"
                           onClick={(e) => {
                              if (!item.read) {
                                 hudIpc({
                                    type: 'TOGGLE_READING_LIST_READ',
                                    id: item.id,
                                    url: item.url,
                                    read: true,
                                 });
                              }
                              openUrl(item.url, e);
                           }}
                           onAuxClick={(e) => {
                              if (e.button === 1) openUrl(item.url, e, true);
                           }}
                           className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left ${
                              item.read ? 'opacity-60' : ''
                           }`}
                        >
                           <SiteEmblem
                              url={item.url}
                              title={item.title}
                              size="sm"
                              bare
                           />
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                 {item.title || formatHost(item.url)}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                 {formatHost(item.url) || item.url}
                                 {item.read ? (zh ? ' · 已读' : ' · Read') : ''}
                              </div>
                           </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                           <button
                              type="button"
                              title={
                                 item.read
                                    ? zh
                                       ? '标为未读'
                                       : 'Mark unread'
                                    : zh
                                      ? '标为已读'
                                      : 'Mark read'
                              }
                              onClick={() =>
                                 hudIpc({
                                    type: 'TOGGLE_READING_LIST_READ',
                                    id: item.id,
                                    url: item.url,
                                    read: !item.read,
                                 })
                              }
                              className="flex size-5.5 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                           >
                              <Check className="size-2.5" />
                           </button>
                           <button
                              type="button"
                              title={zh ? '移除' : 'Remove'}
                              onClick={() =>
                                 hudIpc({
                                    type: 'REMOVE_READING_LIST',
                                    id: item.id,
                                    url: item.url,
                                 })
                              }
                              className="flex size-5.5 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                           >
                              <X className="size-2.5" />
                           </button>
                        </div>
                     </div>
                  ))}
               </div>
            )}

            <HubFooter
               left={
                  canSaveCurrentPage ? (
                     <button
                        type="button"
                        onClick={() => {
                           if (bmSubTab === 'reading') {
                              hudIpc({
                                 type: 'ADD_READING_LIST',
                                 url: curUrl,
                                 title: activeTab?.title || curUrl,
                              });
                           } else {
                              hudIpc({
                                 type: 'ADD_BOOKMARK',
                                 title: activeTab?.title || curUrl,
                                 url: curUrl,
                                 folder: '',
                              });
                           }
                        }}
                        className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <Plus className="size-3.5 text-(--fnx-muted)" />
                        <span>
                           {bmSubTab === 'reading'
                              ? zh
                                 ? '加入阅读'
                                 : 'Add page'
                              : zh
                                ? '收藏此页'
                                : 'Bookmark page'}
                        </span>
                     </button>
                  ) : null
               }
               fullLabel={translate(zh, 'hud.popovers.all')}
               onOpenFull={() => openFullPage(fullUrl)}
            />
         </PopoverShell>
      );
   }

   /* ───────────────────── 4. Notes Hub ───────────────────── */
   return (
      <PopoverShell
         style={{ ...vAnchor, left: anchorLeft }}
         className="w-[324px] space-y-3 p-3.5"
      >
         <PopoverHeader
            icon={<NotebookPen className="size-4 text-(--fnx-fg)" />}
            title={translate(zh, 'hud.side.notes')}
            right={
               <IconButton
                  size="sm"
                  active={searchOpen}
                  muted={!searchOpen}
                  onClick={() => setSearchOpen((v) => !v)}
                  title={zh ? '搜索笔记' : 'Search notes'}
               >
                  <Search className="size-3" />
               </IconButton>
            }
         />

         {searchOpen && (
            <HubSearchInput
               value={query}
               onChange={setQuery}
               placeholder={zh ? '筛选笔记...' : 'Filter notes...'}
               inputRef={searchInputRef}
            />
         )}

         {filteredNotes.length === 0 ? (
            <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
               {q
                  ? zh
                     ? '没有匹配的笔记'
                     : 'No matching notes'
                  : zh
                    ? '暂无笔记'
                    : 'No notes yet'}
            </div>
         ) : (
            <div className="max-h-[290px] space-y-1.5 overflow-y-auto">
               {filteredNotes.map((note) => {
                  const title = deriveNoteTitle(
                     note.title,
                     note.content,
                     zh ? '未命名笔记' : 'Untitled note',
                  );
                  const excerpt = noteExcerpt(note.content);
                  const ts = note.updated_at || note.created_at;
                  return (
                     <button
                        key={note.id}
                        type="button"
                        onClick={() =>
                           openFullPage(`fynexo://notes#${note.id}`)
                        }
                        className="flex w-full cursor-pointer flex-col gap-0.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 py-2 text-left transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover)"
                     >
                        <div className="flex items-center gap-1.5">
                           {note.pinned && (
                              <Pin className="size-2.5 shrink-0 text-(--fnx-accent)" />
                           )}
                           <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-(--fnx-fg)">
                              {title}
                           </span>
                           {ts ? (
                              <span className="shrink-0 font-mono text-[10px] text-(--fnx-muted)">
                                 {formatTimeAgo(ts, zh)}
                              </span>
                           ) : null}
                        </div>
                        {excerpt && (
                           <div className="truncate text-[11px] text-(--fnx-secondary)">
                              {excerpt}
                           </div>
                        )}
                        {note.site_host && (
                           <div className="truncate font-mono text-[10px] text-(--fnx-muted)">
                              {note.site_host}
                           </div>
                        )}
                     </button>
                  );
               })}
            </div>
         )}

         <HubFooter
            left={
               spEnabled ? (
                  <button
                     type="button"
                     onClick={() => {
                        setSideRailOpen(true);
                        setSidePanelTab('notes');
                        setSidePanelOpen(true);
                        close();
                     }}
                     className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     <PanelLeft className="size-3.5 text-(--fnx-muted)" />
                     <span>{zh ? '侧边栏打开' : 'Side Panel'}</span>
                  </button>
               ) : null
            }
            fullLabel={translate(zh, 'hud.popovers.all')}
            onOpenFull={() => openFullPage('fynexo://notes')}
         />
      </PopoverShell>
   );
};
