import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   CheckCircle2,
   Copy,
   Download,
   ExternalLink,
   FolderOpen,
   Pause,
   Play,
   RotateCw,
   Search,
   Trash2,
   X,
   XCircle,
   Zap,
} from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import {
   formatBytes,
   formatSpeed,
   formatTimeAgo,
   getBootPayload,
   getPlatform,
   isZhLocale,
   sendIpc,
   syncDocLangAndTitle,
} from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import type {
   AppConfig,
   BootPayload,
   ComponentStyles,
   DownloadItem,
   ThemeColors,
} from '@/lib/types';

type FilterTab = 'all' | 'active' | 'completed' | 'failed';

export const DownloadsApp: React.FC = () => {
   const initial = useMemo(() => getBootPayload(), []);
   const isMobile = getPlatform() === 'mobile';
   const [config, setConfig] = useState<AppConfig>(initial.config || {});
   const [styles, setStyles] = useState<ComponentStyles>(initial.styles || {});
   const [activeTheme, setActiveTheme] = useState<ThemeColors>(
      initial.active_theme || {},
   );
   const [downloads, setDownloads] = useState<DownloadItem[]>(
      Array.isArray(initial.downloads) ? initial.downloads : [],
   );
   const [query, setQuery] = useState('');
   const [filter, setFilter] = useState<FilterTab>('all');
   const [turboUrl, setTurboUrl] = useState('');
   const [clearArmed, setClearArmed] = useState(false);
   const searchRef = useRef<HTMLInputElement>(null);
   const { message, visible, showToast } = useToast();

   const zh = isZhLocale(config.language);

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      const brand = String(styles.tokens?.brand_name || '').trim() || 'Fynexo';
      syncDocLangAndTitle(zh, `下载管理 · ${brand}`, `Downloads — ${brand}`);
   }, [styles, activeTheme, config, zh]);

   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (payload: BootPayload) => {
         if (!payload) return;
         if (payload.config)
            setConfig((prev) => ({ ...prev, ...payload.config }));
         if (payload.styles) setStyles(payload.styles);
         if (payload.active_theme) setActiveTheme(payload.active_theme);
         if (Array.isArray(payload.downloads)) setDownloads(payload.downloads);
      };
      window.__fynexo_on_downloads_update__ = (list: DownloadItem[]) => {
         if (Array.isArray(list)) setDownloads(list);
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

   const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      return downloads.filter((dl) => {
         const st = String(dl.status || '').toLowerCase();
         if (filter === 'active' && st !== 'downloading' && st !== 'paused')
            return false;
         if (filter === 'completed' && st !== 'completed') return false;
         if (
            filter === 'failed' &&
            st !== 'failed' &&
            st !== 'cancelled' &&
            st !== 'interrupted'
         )
            return false;
         if (!q) return true;
         return (
            String(dl.name || '')
               .toLowerCase()
               .includes(q) ||
            String(dl.url || '')
               .toLowerCase()
               .includes(q) ||
            String(dl.saved_path || '')
               .toLowerCase()
               .includes(q)
         );
      });
   }, [downloads, filter, query]);

   const counts = useMemo(() => {
      let active = 0;
      let completed = 0;
      let failed = 0;
      for (const d of downloads) {
         const st = String(d.status || '').toLowerCase();
         if (st === 'downloading' || st === 'paused') active++;
         else if (st === 'completed') completed++;
         else failed++;
      }
      return { all: downloads.length, active, completed, failed };
   }, [downloads]);

   const handleTurboSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const u = turboUrl.trim();
      if (!/^https?:\/\/\S+/i.test(u)) {
         showToast(
            zh
               ? '请输入有效的 http:// 或 https:// 直链地址'
               : 'Enter a valid http:// or https:// direct download URL',
         );
         return;
      }
      sendIpc({ type: 'START_TURBO_DOWNLOAD', url: u });
      setTurboUrl('');
      showToast(zh ? '已提交下载任务' : 'Download queued');
   };

   const handleCopyUrl = (url?: string) => {
      if (!url) return;
      navigator.clipboard?.writeText(url).then(
         () => showToast(zh ? '已复制下载链接' : 'Download URL copied'),
         () => showToast(zh ? '复制失败' : 'Copy failed'),
      );
   };

   return (
      <div
         data-fnx="downloads-page"
         className="mx-auto flex min-h-dvh w-full max-w-[920px] flex-col gap-5 px-4 py-7 sm:px-6"
      >
         {/* Header */}
         <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
               <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] text-(--fnx-accent)">
                  <Download className="h-[18px] w-[18px]" />
               </div>
               <div>
                  <div className="flex items-center gap-2">
                     <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-[var(--fnx-fg)]">
                        {zh ? '下载管理' : 'Downloads'}
                     </h1>
                     <span className="rounded-full border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] px-2 py-0.5 font-mono text-[var(--t-2xs)] text-[var(--fnx-muted)]">
                        {downloads.length}
                     </span>
                  </div>
                  <p className="text-[var(--t-xs)] text-[var(--fnx-muted)]">
                     {zh
                        ? '管理进行中的分片加速任务与历史下载记录'
                        : 'Manage active downloads, pause or resume, and locate saved files'}
                  </p>
               </div>
            </div>
            <div className="flex items-center gap-2">
               {!isMobile && (
                  <Button
                     onClick={() => sendIpc({ type: 'OPEN_DOWNLOADS_DIR' })}
                  >
                     <FolderOpen className="h-3.5 w-3.5" />
                     <span>{zh ? '打开下载文件夹' : 'Open folder'}</span>
                  </Button>
               )}
               <Button
                  variant={clearArmed ? 'danger' : 'default'}
                  disabled={downloads.length === 0}
                  onClick={() => {
                     if (!clearArmed) {
                        setClearArmed(true);
                        return;
                     }
                     setClearArmed(false);
                     sendIpc({ type: 'CLEAR_DOWNLOADS_HISTORY' });
                     showToast(
                        zh ? '已清空下载记录' : 'Download history cleared',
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
                          ? '清空记录'
                          : 'Clear all'}
                  </span>
               </Button>
            </div>
         </header>

         {/* Turbo Direct Download Bar */}
         <form
            onSubmit={handleTurboSubmit}
            data-fnx="downloads-turbo-bar"
            className="flex flex-col gap-2 rounded-(--r-lg) border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] p-3 sm:flex-row sm:items-center"
         >
            <div className="relative flex-1">
               <Zap className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-accent)" />
               <Input
                  value={turboUrl}
                  onChange={(e) => setTurboUrl(e.target.value)}
                  placeholder={
                     zh
                        ? '粘贴 http(s):// 文件直链，启动多线程分片加速下载...'
                        : 'Paste a direct http(s):// link for multi-threaded download...'
                  }
                  className="pl-8.5"
               />
            </div>
            <Button type="submit" variant="primary" className="shrink-0">
               <Download className="h-3.5 w-3.5" />
               <span>{zh ? '新建下载' : 'Download'}</span>
            </Button>
         </form>

         {/* Search + Filter Tabs */}
         <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
               {(
                  [
                     ['all', zh ? '全部' : 'All', counts.all],
                     ['active', zh ? '进行中' : 'Active', counts.active],
                     [
                        'completed',
                        zh ? '已完成' : 'Completed',
                        counts.completed,
                     ],
                     ['failed', zh ? '已中断' : 'Interrupted', counts.failed],
                  ] as const
               ).map(([key, label, count]) => (
                  <Button
                     key={key}
                     size="sm"
                     role="tab"
                     aria-selected={filter === key}
                     active={filter === key}
                     onClick={() => setFilter(key)}
                  >
                     <span>{label}</span>
                     <span className="font-mono text-[var(--t-2xs)] opacity-70">
                        {count}
                     </span>
                  </Button>
               ))}
            </div>
            <div className="relative w-full sm:w-64">
               <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fnx-muted)]" />
               <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                     zh ? '搜索文件名或链接...' : 'Search downloads...'
                  }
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

         {/* Downloads List */}
         <div data-fnx="downloads-list" className="flex flex-col gap-2.5">
            {filtered.length === 0 ? (
               <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-[var(--fnx-hairline)] bg-[var(--fnx-surface)]/50 px-6 py-14 text-center">
                  <Download className="mb-3 h-7 w-7 text-[var(--fnx-muted)] opacity-60" />
                  <div className="text-[var(--t-md)] font-medium text-[var(--fnx-fg)]">
                     {query
                        ? zh
                           ? '没有找到匹配的下载记录'
                           : 'No matching downloads'
                        : zh
                          ? '暂无下载记录'
                          : 'No downloads yet'}
                  </div>
                  <p className="mt-1 text-[var(--t-xs)] text-[var(--fnx-muted)]">
                     {zh
                        ? '在网页下载文件或上方粘贴直链后，任务会实时出现在这里。'
                        : 'Files you download from the web or queue above appear here.'}
                  </p>
               </div>
            ) : (
               filtered.map((dl, idx) => {
                  const st = String(dl.status || '').toLowerCase();
                  const isDownloading = st === 'downloading';
                  const isPaused = st === 'paused';
                  const isCompleted = st === 'completed';
                  const isFailed = !isDownloading && !isPaused && !isCompleted;
                  const recv = Number(dl.bytes_received) || 0;
                  const total = Number(dl.total_bytes) || 0;
                  const pct =
                     total > 0
                        ? Math.min(100, Math.round((recv * 100) / total))
                        : 0;
                  const spd = formatSpeed(dl.speed_bps);

                  const statusBadge = isDownloading ? (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-accent)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-(--fnx-accent)">
                        {zh ? '下载中' : 'Downloading'}
                        {total > 0 ? ` ${pct}%` : ''}
                     </span>
                  ) : isPaused ? (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-warning)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-warning)]">
                        {zh ? '已暂停' : 'Paused'}
                     </span>
                  ) : isCompleted ? (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-success)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-success)]">
                        <CheckCircle2 className="h-3 w-3" />
                        {zh ? '已完成' : 'Completed'}
                     </span>
                  ) : (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-danger)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-danger)]">
                        <XCircle className="h-3 w-3" />
                        {st === 'cancelled'
                           ? zh
                              ? '已取消'
                              : 'Cancelled'
                           : zh
                             ? '失败'
                             : 'Failed'}
                     </span>
                  );

                  return (
                     <div
                        key={`${dl.id ?? 0}-${dl.name}-${dl.updated_at ?? idx}`}
                        className="flex flex-col gap-2.5 rounded-(--r-lg) border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] p-3.5 transition-colors hover:border-[var(--fnx-hairline-hover)]"
                     >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                           <div className="flex min-w-0 items-start gap-3">
                              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] text-[var(--fnx-secondary)]">
                                 <Download className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                 <div className="flex flex-wrap items-center gap-2">
                                    <span
                                       className="truncate text-[var(--t-sm)] font-medium text-[var(--fnx-fg)]"
                                       title={dl.name}
                                    >
                                       {dl.name}
                                    </span>
                                    {statusBadge}
                                 </div>
                                 <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--t-xs)] text-[var(--fnx-muted)]">
                                    {isDownloading || isPaused ? (
                                       <span className="font-mono">
                                          {total > 0
                                             ? `${formatBytes(recv)} / ${formatBytes(total)}`
                                             : formatBytes(recv)}
                                          {spd ? ` · ${spd}` : ''}
                                       </span>
                                    ) : (
                                       <>
                                          {(total > 0 || recv > 0) && (
                                             <span className="font-mono">
                                                {formatBytes(
                                                   Math.max(total, recv),
                                                )}
                                             </span>
                                          )}
                                          {dl.updated_at ? (
                                             <span>
                                                {formatTimeAgo(
                                                   dl.updated_at,
                                                   zh,
                                                )}
                                             </span>
                                          ) : null}
                                       </>
                                    )}
                                    {dl.url && (
                                       <span
                                          className="truncate max-w-[340px] opacity-75"
                                          title={dl.url}
                                       >
                                          {dl.url}
                                       </span>
                                    )}
                                 </div>
                              </div>
                           </div>

                           <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              {isDownloading && (
                                 <>
                                    <Button
                                       size="sm"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'PAUSE_DOWNLOAD',
                                             id: Number(dl.id) || 0,
                                          })
                                       }
                                    >
                                       <Pause className="h-3.5 w-3.5" />
                                       <span>{zh ? '暂停' : 'Pause'}</span>
                                    </Button>
                                    <Button
                                       size="sm"
                                       variant="danger"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'CANCEL_DOWNLOAD',
                                             id: Number(dl.id) || 0,
                                          })
                                       }
                                    >
                                       <X className="h-3.5 w-3.5" />
                                       <span>{zh ? '取消' : 'Cancel'}</span>
                                    </Button>
                                 </>
                              )}
                              {isPaused && (
                                 <>
                                    <Button
                                       size="sm"
                                       variant="primary"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'RESUME_DOWNLOAD',
                                             id: Number(dl.id) || 0,
                                          })
                                       }
                                    >
                                       <Play className="h-3.5 w-3.5" />
                                       <span>{zh ? '继续' : 'Resume'}</span>
                                    </Button>
                                    <Button
                                       size="sm"
                                       variant="danger"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'CANCEL_DOWNLOAD',
                                             id: Number(dl.id) || 0,
                                          })
                                       }
                                    >
                                       <X className="h-3.5 w-3.5" />
                                       <span>{zh ? '取消' : 'Cancel'}</span>
                                    </Button>
                                 </>
                              )}
                              {isCompleted && (
                                 <>
                                    <Button
                                       size="sm"
                                       variant="primary"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'OPEN_DOWNLOAD_FILE',
                                             id: Number(dl.id) || 0,
                                             filename: dl.name,
                                          })
                                       }
                                    >
                                       <ExternalLink className="h-3.5 w-3.5" />
                                       <span>{zh ? '打开' : 'Open'}</span>
                                    </Button>
                                    {!isMobile && (
                                       <Button
                                          size="sm"
                                          onClick={() =>
                                             sendIpc({
                                                type: 'REVEAL_DOWNLOAD_FILE',
                                                id: Number(dl.id) || 0,
                                                filename: dl.name,
                                             })
                                          }
                                          title={
                                             zh
                                                ? '在文件夹中显示'
                                                : 'Show in folder'
                                          }
                                       >
                                          <FolderOpen className="h-3.5 w-3.5" />
                                       </Button>
                                    )}
                                 </>
                              )}
                              {isFailed && dl.url && (
                                 <Button
                                    size="sm"
                                    variant="primary"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'RETRY_DOWNLOAD',
                                          url: dl.url,
                                       })
                                    }
                                 >
                                    <RotateCw className="h-3.5 w-3.5" />
                                    <span>{zh ? '重试' : 'Retry'}</span>
                                 </Button>
                              )}
                              {dl.url && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleCopyUrl(dl.url)}
                                    title={zh ? '复制下载链接' : 'Copy link'}
                                 >
                                    <Copy className="h-3.5 w-3.5" />
                                 </Button>
                              )}
                              {!isDownloading && !isPaused && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'DELETE_DOWNLOAD_ENTRY',
                                          id: Number(dl.id) || 0,
                                          name: dl.name,
                                          updated_at:
                                             Number(dl.updated_at) || 0,
                                       })
                                    }
                                    title={zh ? '移除记录' : 'Remove entry'}
                                 >
                                    <Trash2 className="h-3.5 w-3.5" />
                                 </Button>
                              )}
                           </div>
                        </div>

                        {(isDownloading || isPaused) && (
                           <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--fnx-surface)]">
                              <div
                                 className={`h-full rounded-full transition-all duration-200 ${
                                    isPaused
                                       ? 'bg-[var(--fnx-warning)]'
                                       : 'bg-(--fnx-accent)'
                                 }`}
                                 style={{ width: `${total > 0 ? pct : 35}%` }}
                              />
                           </div>
                        )}
                     </div>
                  );
               })
            )}
         </div>

         <ToastBanner message={message} visible={visible} />
      </div>
   );
};
