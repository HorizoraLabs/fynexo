import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ArrowDownCircle,
   Copy,
   Download,
   FileArchive,
   FileCode2,
   FileImage,
   FileText,
   FolderOpen,
   Layers,
   Lock,
   Package,
   Pause,
   Play,
   RotateCw,
   Trash2,
   X,
   XCircle,
   Zap,
} from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import {
   InternalPageShell,
   type InternalNavItem,
} from '@/components/InternalPageShell';
import {
   formatBytes,
   formatHost,
   formatSpeed,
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

type FilterTab = 'all' | 'active' | 'packages' | 'assets' | 'failed';

const PACKAGE_EXTS = new Set([
   'zip',
   '7z',
   'rar',
   'tar',
   'gz',
   'bz2',
   'xz',
   'msi',
   'msix',
   'exe',
   'cab',
   'dmg',
   'pkg',
   'deb',
   'rpm',
   'apk',
   'iso',
   'appimage',
]);

const ASSET_EXTS = new Set([
   'json',
   'svg',
   'png',
   'jpg',
   'jpeg',
   'webp',
   'gif',
   'ico',
   'avif',
   'pdf',
   'js',
   'ts',
   'tsx',
   'jsx',
   'css',
   'html',
   'md',
   'txt',
   'csv',
   'xml',
   'yaml',
   'yml',
   'woff',
   'woff2',
   'ttf',
   'otf',
   'mp4',
   'webm',
   'mp3',
   'wav',
   'flac',
]);

function fileExt(name?: string): string {
   const s = String(name || '');
   const dot = s.lastIndexOf('.');
   if (dot <= 0 || dot === s.length - 1) return '';
   return s.slice(dot + 1).toLowerCase();
}

function formatEta(recv: number, total: number, speedBps?: number, zh = false): string {
   if (!speedBps || speedBps <= 0 || total <= recv) return '';
   const secs = Math.max(1, Math.round((total - recv) / speedBps));
   if (secs < 60) return zh ? `剩余 ${secs} 秒` : `${secs}s remaining`;
   const mins = Math.floor(secs / 60);
   const rem = secs % 60;
   if (mins < 60) {
      return zh
         ? `剩余 ${mins} 分 ${rem} 秒`
         : `${mins}m ${rem}s remaining`;
   }
   const hrs = Math.floor(mins / 60);
   return zh ? `剩余 ${hrs} 小时` : `${hrs}h remaining`;
}

function formatClock(ts?: number): string {
   if (!ts) return '';
   const d = new Date(ts * 1000);
   return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function downloadDayHeader(ts: number, zh: boolean): string {
   if (!ts) return zh ? '更早' : 'EARLIER';
   const now = new Date();
   const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000;
   const startYesterday = startToday - 86400;
   const d = new Date(ts * 1000);
   const shortDate = d.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
   });
   if (ts >= startToday) {
      return zh ? `今天 — ${shortDate}` : `TODAY — ${shortDate.toUpperCase()}`;
   }
   if (ts >= startYesterday) {
      return zh ? `昨天 — ${shortDate}` : `YESTERDAY — ${shortDate.toUpperCase()}`;
   }
   return d
      .toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
         year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
         month: 'short',
         day: 'numeric',
         weekday: 'short',
      })
      .toUpperCase();
}

function renderFileGlyph(name?: string, active = false): React.ReactNode {
   const ext = fileExt(name);
   if (active) return <Package className="size-4.5 text-(--fnx-accent)" />;
   if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'ico'].includes(ext)) {
      return <FileImage className="size-4 text-(--fnx-success)" />;
   }
   if (['enc', 'key', 'pem', 'p12', 'kdbx'].includes(ext)) {
      return <Lock className="size-4 text-(--fnx-accent)" />;
   }
   if (PACKAGE_EXTS.has(ext)) {
      return <FileArchive className="size-4 text-(--fnx-secondary)" />;
   }
   if (['json', 'js', 'ts', 'tsx', 'css', 'html', 'xml', 'yaml', 'yml'].includes(ext)) {
      return <FileCode2 className="size-4 text-(--fnx-accent)" />;
   }
   return <FileText className="size-4 text-(--fnx-secondary)" />;
}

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
   const [turboOpen, setTurboOpen] = useState(false);
   const [turboUrl, setTurboUrl] = useState('');
   const [clearArmed, setClearArmed] = useState(false);
   const searchRef = useRef<HTMLInputElement>(null);
   const { message, visible, showToast } = useToast();

   const zh = isZhLocale(config.language);

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      syncDocLangAndTitle(zh, '下载管理', 'Downloads');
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

   const counts = useMemo(() => {
      let active = 0;
      let packages = 0;
      let assets = 0;
      let failed = 0;
      for (const d of downloads) {
         const st = String(d.status || '').toLowerCase();
         const ext = fileExt(d.name);
         if (st === 'downloading' || st === 'paused') active++;
         else if (st !== 'completed') failed++;
         if (PACKAGE_EXTS.has(ext)) packages++;
         if (ASSET_EXTS.has(ext)) assets++;
      }
      return { all: downloads.length, active, packages, assets, failed };
   }, [downloads]);

   const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      return downloads.filter((dl) => {
         const st = String(dl.status || '').toLowerCase();
         const ext = fileExt(dl.name);
         if (filter === 'active' && st !== 'downloading' && st !== 'paused')
            return false;
         if (filter === 'packages' && !PACKAGE_EXTS.has(ext)) return false;
         if (filter === 'assets' && !ASSET_EXTS.has(ext)) return false;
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

   const activeItems = useMemo(
      () =>
         filtered.filter((d) => {
            const st = String(d.status || '').toLowerCase();
            return st === 'downloading' || st === 'paused';
         }),
      [filtered],
   );

   const pastGrouped = useMemo(() => {
      const map = new Map<string, DownloadItem[]>();
      for (const dl of filtered) {
         const st = String(dl.status || '').toLowerCase();
         if (st === 'downloading' || st === 'paused') continue;
         const label = downloadDayHeader(Number(dl.updated_at) || 0, zh);
         const arr = map.get(label) || [];
         arr.push(dl);
         map.set(label, arr);
      }
      return Array.from(map.entries());
   }, [filtered, zh]);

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
      setTurboOpen(false);
      showToast(translate(zh, 'downloads.download_queued'));
   };

   const handleCopyUrl = (url?: string) => {
      if (!url) return;
      navigator.clipboard?.writeText(url).then(
         () => showToast(translate(zh, 'downloads.download_url_copied')),
         () => showToast(translate(zh, 'downloads.copy_failed')),
      );
   };

   const navItems: InternalNavItem[] = [
      {
         id: 'all',
         label: zh ? '全部下载' : 'All Downloads',
         icon: <Layers className="size-3.5" />,
         count: counts.all,
      },
      {
         id: 'active',
         label: zh ? '进行中' : 'In Progress',
         icon: <ArrowDownCircle className="size-3.5" />,
         count: counts.active,
      },
      {
         id: 'packages',
         label: zh ? '安装包与压缩包' : 'Packages & Zips',
         icon: <Package className="size-3.5" />,
         count: counts.packages,
      },
      {
         id: 'assets',
         label: zh ? '代码与素材' : 'Code & Assets',
         icon: <FileCode2 className="size-3.5" />,
         count: counts.assets,
      },
      ...(counts.failed > 0
         ? [
              {
                 id: 'failed',
                 label: translate(zh, 'downloads.interrupted'),
                 icon: <XCircle className="size-3.5" />,
                 count: counts.failed,
                 dividerBefore: true,
              },
           ]
         : []),
   ];

   return (
      <>
         <InternalPageShell
            pageId="downloads-page"
            mobileTitle={translate(zh, 'downloads.downloads')}
            searchPlaceholder={zh ? '筛选文件…' : 'Filter files...'}
            searchValue={query}
            onSearchChange={setQuery}
            searchRef={searchRef}
            navItems={navItems}
            activeNavId={filter}
            onSelectNav={(id) => setFilter(id as FilterTab)}
         >
            {/* Header */}
            <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
               <div className="min-w-0 flex-1">
                  <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
                     {translate(zh, 'downloads.downloads')}
                  </h1>
                  <p className="mt-1 text-[13px] text-(--fnx-muted)">
                     {isMobile
                        ? zh
                           ? '查看从网页下载或导出的文件记录。'
                           : 'View files downloaded or exported from the web.'
                        : translate(
                             zh,
                             'downloads.manage_active_downloads_pause_or_resume_an',
                          )}
                  </p>
               </div>
               <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
                  {!isMobile && (
                     <Button
                        size="sm"
                        active={turboOpen}
                        onClick={() => setTurboOpen((v) => !v)}
                     >
                        <Zap className="size-3.5 text-(--fnx-accent)" />
                        <span>{zh ? '直链下载' : 'Direct URL'}</span>
                     </Button>
                  )}
                  {!isMobile && (
                     <Button
                        size="sm"
                        onClick={() => sendIpc({ type: 'OPEN_DOWNLOADS_DIR' })}
                     >
                        <FolderOpen className="size-3.5" />
                        <span>{translate(zh, 'downloads.open_folder')}</span>
                     </Button>
                  )}
                  {downloads.length > 0 && (
                     <Button
                        size="sm"
                        variant={clearArmed ? 'danger' : 'ghost'}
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
                        <Trash2 className="size-3.5" />
                        <span>
                           {clearArmed
                              ? translate(zh, 'downloads.confirm_clear')
                              : translate(zh, 'downloads.clear_all')}
                        </span>
                     </Button>
                  )}
               </div>
            </header>

            {/* Collapsible Turbo Direct Download Bar */}
            {!isMobile && turboOpen && (
               <form
                  onSubmit={handleTurboSubmit}
                  data-fnx="downloads-turbo-bar"
                  className="mb-6 flex flex-col gap-2 rounded-[10px] border border-(--fnx-accent)/55 bg-(--fnx-panel) p-3 sm:flex-row sm:items-center"
               >
                  <div className="relative flex-1">
                     <Zap className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-(--fnx-accent)" />
                     <Input
                        value={turboUrl}
                        onChange={(e) => setTurboUrl(e.target.value)}
                        placeholder={translate(
                           zh,
                           'downloads.paste_a_direct_http_s_link_for_multi_threa',
                        )}
                        className="pl-8.5"
                        autoFocus
                     />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                     <Download className="size-3.5" />
                     <span>{translate(zh, 'downloads.download')}</span>
                  </Button>
               </form>
            )}

            {/* Empty State */}
            {filtered.length === 0 ? (
               <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/45 px-6 py-16 text-center">
                  <Download className="mb-3 size-7 text-(--fnx-muted) opacity-55" />
                  <div className="text-[14px] font-medium text-(--fnx-fg)">
                     {query
                        ? translate(zh, 'downloads.no_matching_downloads')
                        : translate(zh, 'downloads.no_downloads_yet')}
                  </div>
                  <p className="mt-1 text-[12.5px] text-(--fnx-muted)">
                     {isMobile
                        ? zh
                           ? '你在网页上下载或导出的文件会显示在这里。'
                           : 'Files you download or export from the web will appear here.'
                        : translate(
                             zh,
                             'downloads.files_you_download_from_the_web_or_queue_a',
                          )}
                  </p>
               </div>
            ) : (
               <div data-fnx="downloads-list" className="space-y-7">
                  {/* IN PROGRESS Section */}
                  {activeItems.length > 0 && (
                     <section className="space-y-2.5">
                        <div className="text-[11px] font-semibold tracking-[0.06em] text-(--fnx-muted) uppercase">
                           {zh ? '进行中' : 'IN PROGRESS'}
                        </div>
                        <div className="space-y-3">
                           {activeItems.map((dl, idx) => {
                              const st = String(dl.status || '').toLowerCase();
                              const isPaused = st === 'paused';
                              const recv = Number(dl.bytes_received) || 0;
                              const total = Number(dl.total_bytes) || 0;
                              const pct =
                                 total > 0
                                    ? Math.min(100, Math.round((recv * 100) / total))
                                    : 0;
                              const spd = formatSpeed(dl.speed_bps);
                              const eta = !isPaused
                                 ? formatEta(recv, total, dl.speed_bps, zh)
                                 : zh
                                   ? '已暂停'
                                   : 'Paused';
                              return (
                                 <div
                                    key={`${dl.id ?? 0}-${dl.name}-${idx}`}
                                    className="rounded-[10px] border border-(--fnx-accent)/55 bg-(--fnx-panel) p-4 shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-accent)_16%,transparent)]"
                                 >
                                    <div className="flex items-start justify-between gap-3">
                                       <div className="flex min-w-0 flex-1 items-center gap-3">
                                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-(--fnx-accent)/30 bg-(--fnx-accent-bg)">
                                             {renderFileGlyph(dl.name, true)}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                             <div
                                                className="truncate text-[13.5px] font-semibold text-(--fnx-fg)"
                                                title={dl.name}
                                             >
                                                {dl.name}
                                             </div>
                                             {dl.url && (
                                                <div
                                                   className="mt-0.5 truncate font-mono text-[11.5px] text-(--fnx-muted)"
                                                   title={dl.url}
                                                >
                                                   {dl.url}
                                                </div>
                                             )}
                                          </div>
                                       </div>
                                       <div className="flex shrink-0 items-center gap-1.5">
                                          {!isMobile && (
                                             <Button
                                                size="sm"
                                                onClick={() =>
                                                   sendIpc({
                                                      type: isPaused
                                                         ? 'RESUME_DOWNLOAD'
                                                         : 'PAUSE_DOWNLOAD',
                                                      id: Number(dl.id) || 0,
                                                   })
                                                }
                                             >
                                                {isPaused ? (
                                                   <Play className="size-3.5" />
                                                ) : (
                                                   <Pause className="size-3.5" />
                                                )}
                                                <span>
                                                   {isPaused
                                                      ? translate(zh, 'downloads.resume')
                                                      : translate(zh, 'downloads.pause')}
                                                </span>
                                             </Button>
                                          )}
                                          <Button
                                             size="sm"
                                             variant="ghost"
                                             title={translate(zh, 'downloads.cancel')}
                                             onClick={() =>
                                                sendIpc({
                                                   type: 'CANCEL_DOWNLOAD',
                                                   id: Number(dl.id) || 0,
                                                })
                                             }
                                          >
                                             <X className="size-3.5 text-(--fnx-danger)" />
                                          </Button>
                                       </div>
                                    </div>

                                    <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-(--fnx-surface)">
                                       <div
                                          className={`h-full rounded-full transition-all duration-200 ${
                                             isPaused
                                                ? 'bg-(--fnx-warning)'
                                                : 'bg-(--fnx-accent)'
                                          }`}
                                          style={{
                                             width: `${total > 0 ? pct : 35}%`,
                                          }}
                                       />
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px] tabular-nums text-(--fnx-muted)">
                                       <span>
                                          {total > 0
                                             ? zh
                                                ? `${formatBytes(recv)} / ${formatBytes(total)}`
                                                : `${formatBytes(recv)} of ${formatBytes(total)}`
                                             : formatBytes(recv)}
                                          {spd && !isPaused ? ` · ${spd}` : ''}
                                       </span>
                                       <span className="font-medium text-(--fnx-fg)">
                                          {total > 0 ? `${pct}%` : ''}
                                          {eta ? `${total > 0 ? ' · ' : ''}${eta}` : ''}
                                       </span>
                                    </div>
                                 </div>
                              );
                           })}
                        </div>
                     </section>
                  )}

                  {/* Date-Grouped Completed / Failed Downloads */}
                  {pastGrouped.map(([dayLabel, items]) => (
                     <section key={dayLabel} className="space-y-2.5">
                        <div className="text-[11px] font-semibold tracking-[0.06em] text-(--fnx-muted) uppercase">
                           {dayLabel}
                        </div>
                        <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 divide-y divide-(--fnx-hairline)">
                           {items.map((dl, idx) => {
                              const st = String(dl.status || '').toLowerCase();
                              const isCompleted = st === 'completed';
                              const sizeBytes = Math.max(
                                 Number(dl.total_bytes) || 0,
                                 Number(dl.bytes_received) || 0,
                              );
                              const host = dl.url ? formatHost(dl.url) : '';
                              const clock = formatClock(dl.updated_at);
                              return (
                                 <div
                                    key={`${dl.id ?? 0}-${dl.name}-${dl.updated_at ?? idx}`}
                                    onClick={() => {
                                       if (isCompleted) {
                                          sendIpc({
                                             type: 'OPEN_DOWNLOAD_FILE',
                                             id: Number(dl.id) || 0,
                                             filename: dl.name,
                                          });
                                       }
                                    }}
                                    className={`group flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-(--fnx-elevated)/45 sm:flex-row sm:items-center sm:justify-between ${
                                       isCompleted ? 'cursor-pointer' : ''
                                    }`}
                                 >
                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                       <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface)">
                                          {isCompleted ? (
                                             renderFileGlyph(dl.name)
                                          ) : (
                                             <XCircle className="size-4 text-(--fnx-danger)" />
                                          )}
                                       </div>
                                       <div className="min-w-0 flex-1">
                                          <div
                                             className="truncate text-[13px] font-medium text-(--fnx-fg)"
                                             title={dl.name}
                                          >
                                             {dl.name}
                                          </div>
                                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] tabular-nums text-(--fnx-muted)">
                                             {!isCompleted && (
                                                <span className="text-(--fnx-danger)">
                                                   {st === 'cancelled'
                                                      ? translate(zh, 'downloads.cancelled')
                                                      : translate(zh, 'downloads.failed')}
                                                </span>
                                             )}
                                             {sizeBytes > 0 && (
                                                <span>
                                                   {!isCompleted ? '· ' : ''}
                                                   {formatBytes(sizeBytes)}
                                                </span>
                                             )}
                                             {host && (
                                                <span className="truncate max-w-[220px]">
                                                   · {host}
                                                </span>
                                             )}
                                             {clock && <span>· {clock}</span>}
                                          </div>
                                       </div>
                                    </div>

                                    <div
                                       className="flex shrink-0 items-center gap-1.5"
                                       onClick={(e) => e.stopPropagation()}
                                    >
                                       {isCompleted && !isMobile && (
                                          <Button
                                             size="sm"
                                             onClick={() =>
                                                sendIpc({
                                                   type: 'REVEAL_DOWNLOAD_FILE',
                                                   id: Number(dl.id) || 0,
                                                   filename: dl.name,
                                                })
                                             }
                                          >
                                             <FolderOpen className="size-3.5" />
                                             <span>
                                                {translate(
                                                   zh,
                                                   'downloads.show_in_folder',
                                                )}
                                             </span>
                                          </Button>
                                       )}
                                       {!isCompleted && dl.url && (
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
                                             <RotateCw className="size-3.5" />
                                             <span>
                                                {translate(zh, 'downloads.retry')}
                                             </span>
                                          </Button>
                                       )}
                                       {dl.url && (
                                          <button
                                             type="button"
                                             onClick={() => handleCopyUrl(dl.url)}
                                             title={translate(zh, 'downloads.copy_link')}
                                             className="flex size-7 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                          >
                                             <Copy className="size-3.5" />
                                          </button>
                                       )}
                                       <button
                                          type="button"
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
                                          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-70 transition-colors hover:bg-(--fnx-danger)/12 hover:text-(--fnx-danger) hover:opacity-100"
                                       >
                                          <Trash2 className="size-3.5" />
                                       </button>
                                    </div>
                                 </div>
                              );
                           })}
                        </div>
                     </section>
                  ))}
               </div>
            )}
         </InternalPageShell>
         <ToastBanner message={message} visible={visible} />
      </>
   );
};
