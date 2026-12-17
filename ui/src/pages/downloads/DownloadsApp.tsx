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
import { translate } from '@/lib/i18n';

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
            translate(zh, 'downloads.enter_a_valid_http_or_https_direct_downloa'),
         );
         return;
      }
      sendIpc({ type: 'START_TURBO_DOWNLOAD', url: u });
      setTurboUrl('');
      showToast(translate(zh, 'downloads.download_queued'));
   };

   const handleCopyUrl = (url?: string) => {
      if (!url) return;
      navigator.clipboard?.writeText(url).then(
         () => showToast(translate(zh, 'downloads.download_url_copied')),
         () => showToast(translate(zh, 'downloads.copy_failed')),
      );
   };

   return (
      <div
         data-fnx="downloads-page"
         className="fnx-anim-rise mx-auto flex min-h-dvh w-full max-w-[920px] flex-col gap-5 px-4 py-7 sm:px-6"
      >
         {/* Header */}
         <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
               <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] border border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-accent)">
                  <Download className="h-[18px] w-[18px]" />
               </div>
               <div>
                  <div className="flex items-center gap-2">
                     <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-(--fnx-fg)">
                        {translate(zh, 'downloads.downloads')}
                     </h1>
                     <span className="rounded-full border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-0.5 font-mono text-[var(--t-2xs)] text-(--fnx-muted)">
                        {downloads.length}
                     </span>
                  </div>
                  <p className="text-[var(--t-xs)] text-(--fnx-muted)">
                     {translate(zh, 'downloads.manage_active_downloads_pause_or_resume_an')}
                  </p>
               </div>
            </div>
            <div className="flex items-center gap-2">
               {!isMobile && (
                  <Button
                     onClick={() => sendIpc({ type: 'OPEN_DOWNLOADS_DIR' })}
                  >
                     <FolderOpen className="h-3.5 w-3.5" />
                     <span>{translate(zh, 'downloads.open_folder')}</span>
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
                        translate(zh, 'downloads.download_history_cleared'),
                     );
                  }}
               >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                     {clearArmed
                        ? translate(zh, 'downloads.confirm_clear')
                        : translate(zh, 'downloads.clear_all')}
                  </span>
               </Button>
            </div>
         </header>

         {/* Turbo Direct Download Bar (desktop only) */}
         {!isMobile && (
            <form
               onSubmit={handleTurboSubmit}
               data-fnx="downloads-turbo-bar"
               className="flex flex-col gap-2 rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-panel) p-3 sm:flex-row sm:items-center"
            >
               <div className="relative flex-1">
                  <Zap className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-accent)" />
                  <Input
                     value={turboUrl}
                     onChange={(e) => setTurboUrl(e.target.value)}
                     placeholder={
                        translate(zh, 'downloads.paste_a_direct_http_s_link_for_multi_threa')
                     }
                     className="pl-8.5"
                  />
               </div>
               <Button type="submit" variant="primary" className="shrink-0">
                  <Download className="h-3.5 w-3.5" />
                  <span>{translate(zh, 'downloads.download')}</span>
               </Button>
            </form>
         )}

         {/* Search + Filter Tabs */}
         <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
               {(
                  [
                     ['all', translate(zh, 'downloads.all'), counts.all],
                     ['active', translate(zh, 'downloads.active'), counts.active],
                     [
                        'completed',
                        translate(zh, 'downloads.completed'),
                        counts.completed,
                     ],
                     ['failed', translate(zh, 'downloads.interrupted'), counts.failed],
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
               <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-muted)" />
               <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                     translate(zh, 'downloads.search_downloads')
                  }
                  className="pl-8.5 pr-7"
               />
               {query && (
                  <button
                     type="button"
                     onClick={() => setQuery('')}
                     aria-label={translate(zh, 'downloads.clear_search')}
                     className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-(--fnx-muted) hover:text-(--fnx-fg) cursor-pointer"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               )}
            </div>
         </div>

         {/* Downloads List */}
         <div data-fnx="downloads-list" className="flex flex-col gap-2.5">
            {filtered.length === 0 ? (
               <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-(--fnx-hairline) bg-(--fnx-surface)/50 px-6 py-14 text-center">
                  <Download className="mb-3 h-7 w-7 text-(--fnx-muted) opacity-60" />
                  <div className="text-[var(--t-md)] font-medium text-(--fnx-fg)">
                     {query
                        ? translate(zh, 'downloads.no_matching_downloads')
                        : translate(zh, 'downloads.no_downloads_yet')}
                  </div>
                  <p className="mt-1 text-[var(--t-xs)] text-(--fnx-muted)">
                     {translate(zh, 'downloads.files_you_download_from_the_web_or_queue_a')}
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
                        {translate(zh, 'downloads.downloading')}
                        {total > 0 ? ` ${pct}%` : ''}
                     </span>
                  ) : isPaused ? (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-warning)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-warning)]">
                        {translate(zh, 'downloads.paused')}
                     </span>
                  ) : isCompleted ? (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-success)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-success)]">
                        <CheckCircle2 className="h-3 w-3" />
                        {translate(zh, 'downloads.completed')}
                     </span>
                  ) : (
                     <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--fnx-danger)_16%,transparent)] px-2 py-0.5 text-[var(--t-2xs)] font-medium text-[var(--fnx-danger)]">
                        <XCircle className="h-3 w-3" />
                        {st === 'cancelled'
                           ? translate(zh, 'downloads.cancelled')
                           : translate(zh, 'downloads.failed')}
                     </span>
                  );

                  return (
                     <div
                        key={`${dl.id ?? 0}-${dl.name}-${dl.updated_at ?? idx}`}
                        className="flex flex-col gap-2.5 rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-panel) p-3.5 transition-colors hover:border-(--fnx-hairline-hover)"
                     >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                           <div className="flex min-w-0 items-start gap-3">
                              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-md)] border border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-secondary)">
                                 <Download className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                 <div className="flex flex-wrap items-center gap-2">
                                    <span
                                       className="truncate text-[var(--t-sm)] font-medium text-(--fnx-fg)"
                                       title={dl.name}
                                    >
                                       {dl.name}
                                    </span>
                                    {statusBadge}
                                 </div>
                                 <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--t-xs)] text-(--fnx-muted)">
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
                                    {!isMobile && (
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
                                          <span>{translate(zh, 'downloads.pause')}</span>
                                       </Button>
                                    )}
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
                                       <span>{translate(zh, 'downloads.cancel')}</span>
                                    </Button>
                                 </>
                              )}
                              {isPaused && (
                                 <>
                                    {!isMobile && (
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
                                          <span>{translate(zh, 'downloads.resume')}</span>
                                       </Button>
                                    )}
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
                                       <span>{translate(zh, 'downloads.cancel')}</span>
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
                                       <span>{translate(zh, 'downloads.open')}</span>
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
                                             translate(zh, 'downloads.show_in_folder')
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
                                    <span>{translate(zh, 'downloads.retry')}</span>
                                 </Button>
                              )}
                              {dl.url && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleCopyUrl(dl.url)}
                                    title={translate(zh, 'downloads.copy_link')}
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
                                    title={translate(zh, 'downloads.remove_entry')}
                                 >
                                    <Trash2 className="h-3.5 w-3.5" />
                                 </Button>
                              )}
                           </div>
                        </div>

                        {(isDownloading || isPaused) && (
                           <div className="h-1.5 w-full overflow-hidden rounded-full bg-(--fnx-surface)">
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
