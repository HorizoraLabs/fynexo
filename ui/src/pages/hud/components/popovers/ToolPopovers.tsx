import React, { useEffect } from 'react';
import {
   Cpu,
   Download,
   FolderOpen,
   Layers,
   Moon,
   Pause,
   Pin,
   Play,
   Puzzle,
   ShieldOff,
   Sliders,
   X,
} from 'lucide-react';
import { Button } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatBytes, formatHost, formatSpeed } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../../HudContext';
import {
   clampPopoverLeft,
   clampPopoverRight,
   MenuRow,
   PopoverHeader,
   PopoverKbd,
   PopoverShell,
} from './PopoverShared';

export const ToolPopovers: React.FC<{
   vAnchor: React.CSSProperties;
   folderVAnchor: React.CSSProperties;
}> = ({ vAnchor, folderVAnchor }) => {
   const {
      boot,
      config,
      tabsState,
      zh,
      downloads,
      perfStats,
      activePopover,
      setActivePopover,
      openFolderName,
      folderAnchorX,
      popoverAnchorRight,
      setBmCtxMenu,
      splitTabId,
   } = useHud();

   useEffect(() => {
      if (activePopover === 'folder' && openFolderName) {
         const hasItems = (boot.bookmarks ?? []).some(
            (b) => b.folder?.trim() === openFolderName,
         );
         if (!hasItems) {
            setActivePopover(null);
         }
      }
   }, [activePopover, openFolderName, boot.bookmarks, setActivePopover]);

   const totalRam =
      perfStats?.total_mb ?? perfStats?.total_ram_mb ?? perfStats?.ram_mb;
   const hostRam = perfStats?.host_mb ?? perfStats?.host_ram_mb;
   const webviewRam = perfStats?.webview_mb ?? perfStats?.webview_ram_mb;
   const close = () => setActivePopover(null);

   return (
      <>
         {/* 4. Downloads Popover */}
         {activePopover === 'downloads' &&
            (() => {
               const totalSpeedBps = downloads.reduce(
                  (acc, d) =>
                     d.status === 'downloading' && d.speed_bps
                        ? acc + d.speed_bps
                        : acc,
                  0,
               );
               const totalSpdStr =
                  totalSpeedBps > 0 ? formatSpeed(totalSpeedBps) : '';
               return (
                  <PopoverShell
                     style={{
                        ...vAnchor,
                        left: clampPopoverRight(popoverAnchorRight, 324, 64),
                     }}
                     className="w-[324px] space-y-3 p-3.5"
                  >
                     <PopoverHeader
                        icon={<Download className="size-4 text-(--fnx-fg)" />}
                        title={translate(zh, 'hud.popovers.recent_downloads')}
                        right={
                           <>
                              {totalSpdStr && (
                                 <span className="font-mono text-[11px] font-medium tabular-nums text-(--fnx-accent)">
                                    {totalSpdStr}
                                 </span>
                              )}
                              <PopoverKbd>Ctrl+J</PopoverKbd>
                           </>
                        }
                     />

                     {downloads.length === 0 ? (
                        <div className="rounded-[8px] border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-6 text-center text-[12px] text-(--fnx-muted)">
                           {translate(zh, 'hud.popovers.no_recent_downloads')}
                        </div>
                     ) : (
                        <div className="max-h-[290px] space-y-1.5 overflow-y-auto">
                           {downloads.slice(0, 6).map((dl, idx) => {
                              const pct =
                                 dl.total_bytes && dl.total_bytes > 0
                                    ? Math.min(
                                         100,
                                         Math.round(
                                            ((dl.bytes_received || 0) /
                                               dl.total_bytes) *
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
                                            (dl.total_bytes -
                                               (dl.bytes_received || 0)) /
                                               dl.speed_bps,
                                         ),
                                      )
                                    : null;
                              return (
                                 <div
                                    key={`${dl.id ?? idx}_${dl.name}`}
                                    className="rounded-[8px] border border-(--fnx-hairline) bg-(--fnx-bg)/85 p-2.5"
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
                                             }
                                          }}
                                          className={`min-w-0 flex-1 truncate text-left text-[12px] font-medium text-(--fnx-fg) ${
                                             dl.status === 'completed'
                                                ? 'cursor-pointer hover:text-(--fnx-accent)'
                                                : 'cursor-default'
                                          }`}
                                       >
                                          {dl.name}
                                       </button>
                                       <div className="flex shrink-0 items-center gap-1">
                                          {dl.status === 'downloading' &&
                                             dl.id != null && (
                                                <button
                                                   type="button"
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
                                             )}
                                          {dl.status === 'paused' &&
                                             dl.id != null && (
                                                <button
                                                   type="button"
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
                                                onClick={() =>
                                                   hudIpc({
                                                      type: 'REVEAL_DOWNLOAD_FILE',
                                                      filename: dl.name,
                                                      id: dl.id,
                                                   })
                                                }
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
                                       <span>
                                          {dl.status === 'downloading'
                                             ? `${formatBytes(dl.bytes_received)} / ${formatBytes(dl.total_bytes)}`
                                             : dl.status === 'completed'
                                               ? `${formatBytes(dl.total_bytes || dl.bytes_received)} · ${zh ? '已完成' : 'Done'}`
                                               : dl.status}
                                       </span>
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

                     <div className="flex items-center justify-between border-t border-(--fnx-hairline) pt-2.5">
                        <button
                           type="button"
                           onClick={() => {
                              hudIpc({ type: 'OPEN_DOWNLOADS_DIR' });
                              close();
                           }}
                           className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[7px] px-2 text-[12px] font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <FolderOpen className="size-3.5 text-(--fnx-muted)" />
                           <span>{translate(zh, 'downloads.open_folder')}</span>
                        </button>
                        <button
                           type="button"
                           onClick={() => {
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: 'fynexo://downloads',
                              });
                              close();
                           }}
                           className="inline-flex h-7 cursor-pointer items-center justify-center rounded-[7px] border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 text-[11.5px] font-medium text-(--fnx-fg) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover)"
                        >
                           {translate(zh, 'hud.popovers.all')}
                        </button>
                     </div>
                  </PopoverShell>
               );
            })()}

         {/* 5. Extensions Popover */}
         {activePopover === 'extensions' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverRight(popoverAnchorRight, 296, 54),
               }}
               className="w-[296px] space-y-3 p-3.5"
            >
               <PopoverHeader
                  icon={<Puzzle className="size-4 text-(--fnx-fg)" />}
                  title={translate(zh, 'hud.popovers.extensions_2')}
                  right={
                     <button
                        type="button"
                        onClick={() => {
                           hudIpc({
                              type: 'NEW_TAB',
                              url: 'fynexo://settings#sec-extensions',
                           });
                           close();
                        }}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[7px] border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2 text-[11.5px] font-medium text-(--fnx-fg) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover)"
                     >
                        {translate(zh, 'hud.popovers.manage')}
                     </button>
                  }
               />
               {(boot.chrome_extensions ?? []).length === 0 ? (
                  <div className="py-5 text-center text-[12px] text-(--fnx-muted)">
                     {translate(
                        zh,
                        'hud.popovers.no_chrome_extensions_installed',
                     )}
                  </div>
               ) : (
                  <div className="max-h-[260px] space-y-1.5 overflow-y-auto">
                     {(boot.chrome_extensions ?? []).map((ext) => (
                        <div
                           key={ext.id}
                           className="flex items-center justify-between gap-2 rounded-[8px] border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 py-2"
                        >
                           <button
                              type="button"
                              onClick={() => {
                                 if (ext.popup_path || ext.popup)
                                    hudIpc({
                                       type: 'OPEN_CHROME_EXT_POPUP',
                                       id: ext.id,
                                    });
                                 else if (ext.options_path || ext.options_page)
                                    hudIpc({
                                       type: 'OPEN_CHROME_EXT_OPTIONS',
                                       id: ext.id,
                                    });
                                 close();
                              }}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                           >
                              {ext.icon_data_url ? (
                                 <img
                                    src={ext.icon_data_url}
                                    alt=""
                                    className="h-4 w-4 rounded-xs"
                                 />
                              ) : (
                                 <Puzzle className="h-4 w-4 text-(--fnx-accent)" />
                              )}
                              <span className="truncate text-[12px] font-medium">
                                 {ext.name}
                              </span>
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'PIN_CHROME_EXT', id: ext.id })
                              }
                              className={`cursor-pointer rounded p-1 ${
                                 ext.pinned
                                    ? 'text-(--fnx-accent)'
                                    : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                              }`}
                           >
                              <Pin className="h-3 w-3" />
                           </button>
                        </div>
                     ))}
                  </div>
               )}
            </PopoverShell>
         )}

         {/* 6. Mode Switcher Popover */}
         {activePopover === 'mode' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverRight(popoverAnchorRight, 230, 160),
               }}
               className="w-[230px] p-1.5"
            >
               <MenuRow
                  icon={<Layers className="size-3" />}
                  label={translate(zh, 'hud.popovers.auto_detect')}
                  active={(config.active_mode || 'auto') === 'auto'}
                  onClick={() => {
                     hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: 'auto' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<ShieldOff className="size-3" />}
                  label={translate(zh, 'hud.popovers.off')}
                  active={config.active_mode === 'off'}
                  onClick={() => {
                     hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: 'off' });
                     close();
                  }}
               />
               <div className="my-1.5 border-t border-(--fnx-border)" />
               {(config.mode_profiles ?? []).map((p) => (
                  <MenuRow
                     key={p.id}
                     icon={<Sliders className="size-3" />}
                     label={
                        zh
                           ? p.name_zh || p.name_en || p.id
                           : p.name_en || p.name_zh || p.id
                     }
                     active={config.active_mode === p.id}
                     onClick={() => {
                        hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: p.id });
                        close();
                     }}
                  />
               ))}
            </PopoverShell>
         )}

         {/* 7. Task Manager Popover (Real WebView2 Process Roles + Tab Sleep/Close) */}
         {activePopover === 'taskmgr' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverRight(popoverAnchorRight, 356, 12),
               }}
               className="max-h-[calc(100vh-56px)] w-[356px] space-y-3 overflow-y-auto p-3.5"
            >
               <PopoverHeader
                  icon={<Cpu className="size-4 text-(--fnx-accent)" />}
                  title={translate(zh, 'hud.popovers.task_manager')}
                  right={
                     <button
                        type="button"
                        onClick={close}
                        className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                     >
                        <X className="size-3.5" />
                     </button>
                  }
               />

               {perfStats ? (
                  <>
                     <div className="grid grid-cols-3 gap-1.5 rounded-[8px] border border-(--fnx-hairline) bg-(--fnx-bg)/85 p-2.5 font-mono">
                        <div>
                           <div className="text-[10px] text-(--fnx-muted)">
                              {translate(zh, 'hud.popovers.total_ram')}
                           </div>
                           <div className="text-[13px] font-semibold text-(--fnx-fg)">
                              {Math.round(totalRam ?? 0)} MB
                           </div>
                        </div>
                        <div>
                           <div className="text-[10px] text-(--fnx-muted)">
                              {translate(zh, 'hud.taskmgr.processes')}
                           </div>
                           <div className="text-[13px] font-semibold text-(--fnx-fg)">
                              {perfStats.process_count ?? '—'}
                           </div>
                        </div>
                        <div>
                           <div className="text-[10px] text-(--fnx-muted)">
                              {translate(zh, 'hud.taskmgr.live_tabs')}
                           </div>
                           <div className="text-[13px] font-semibold text-(--fnx-fg)">
                              {perfStats.live_tabs ?? 0}/
                              {perfStats.total_tabs ?? tabsState.tabs.length}
                           </div>
                        </div>
                     </div>

                     <div className="space-y-1 font-mono text-[11.5px]">
                        {hostRam != null && (
                           <div className="flex justify-between text-(--fnx-secondary)">
                              <span>{translate(zh, 'hud.taskmgr.role_host')}</span>
                              <span>{Math.round(hostRam)} MB</span>
                           </div>
                        )}
                        {(perfStats.renderer_mb ?? 0) > 0 ? (
                           <>
                              <div className="flex justify-between text-(--fnx-secondary)">
                                 <span>
                                    {translate(zh, 'hud.taskmgr.role_renderers')}
                                 </span>
                                 <span>{Math.round(perfStats.renderer_mb ?? 0)} MB</span>
                              </div>
                              {(perfStats.gpu_mb ?? 0) > 0 && (
                                 <div className="flex justify-between text-(--fnx-muted)">
                                    <span>{translate(zh, 'hud.taskmgr.role_gpu')}</span>
                                    <span>{Math.round(perfStats.gpu_mb ?? 0)} MB</span>
                                 </div>
                              )}
                              {(perfStats.browser_mb ?? 0) > 0 && (
                                 <div className="flex justify-between text-(--fnx-muted)">
                                    <span>
                                       {translate(zh, 'hud.taskmgr.role_browser')}
                                    </span>
                                    <span>{Math.round(perfStats.browser_mb ?? 0)} MB</span>
                                 </div>
                              )}
                              {(perfStats.utility_mb ?? 0) > 0 && (
                                 <div className="flex justify-between text-(--fnx-muted)">
                                    <span>
                                       {translate(zh, 'hud.taskmgr.role_utility')}
                                    </span>
                                    <span>{Math.round(perfStats.utility_mb ?? 0)} MB</span>
                                 </div>
                              )}
                           </>
                        ) : (
                           webviewRam != null && (
                              <div className="flex justify-between text-(--fnx-muted)">
                                 <span>WebView2</span>
                                 <span>{Math.round(webviewRam)} MB</span>
                              </div>
                           )
                        )}
                     </div>

                     {Array.isArray(perfStats.processes) &&
                        perfStats.processes.length > 0 && (
                           <div className="space-y-1 border-t border-(--fnx-hairline) pt-2">
                              <div className="text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                                 {translate(zh, 'hud.taskmgr.top_processes')}
                              </div>
                              <div className="max-h-28 space-y-0.5 overflow-y-auto pr-0.5 font-mono text-[11px]">
                                 {perfStats.processes.slice(0, 8).map((p) => (
                                    <div
                                       key={p.pid}
                                       className="flex items-center justify-between gap-2 rounded bg-(--fnx-surface)/70 px-2 py-1"
                                    >
                                       <span className="flex items-center gap-1.5 truncate text-(--fnx-secondary)">
                                          <span className="rounded bg-(--fnx-panel) px-1 py-px text-[9.5px] text-(--fnx-muted) uppercase">
                                             {p.kind}
                                          </span>
                                          <span className="text-(--fnx-muted)">
                                             #{p.pid}
                                          </span>
                                       </span>
                                       <span className="shrink-0 font-medium text-(--fnx-fg)">
                                          {Math.round(p.mb)} MB
                                       </span>
                                    </div>
                                 ))}
                              </div>
                           </div>
                        )}
                  </>
               ) : (
                  <div className="text-[12px] text-(--fnx-muted)">
                     {translate(zh, 'hud.popovers.sampling')}
                  </div>
               )}

               {tabsState.tabs.length > 0 && (
                  <div className="space-y-1 border-t border-(--fnx-hairline) pt-2">
                     <div className="text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                        {translate(zh, 'hud.taskmgr.open_tabs')}
                     </div>
                     <div className="max-h-40 space-y-0.5 overflow-y-auto pr-0.5">
                        {tabsState.tabs.map((t) => {
                           const isAct =
                              t.id === tabsState.active_id ||
                              t.is_active ||
                              (splitTabId > 0 && splitTabId === t.id);
                           return (
                              <div
                                 key={t.id}
                                 className="flex items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] hover:bg-(--fnx-hover)"
                              >
                                 <span
                                    className={`size-1.5 shrink-0 rounded-full ${
                                       t.suspended
                                          ? 'bg-(--fnx-success)'
                                          : isAct
                                            ? 'bg-(--fnx-accent)'
                                            : 'bg-[#fbbf24]'
                                    }`}
                                 />
                                 <button
                                    type="button"
                                    onClick={() => {
                                       hudIpc({ type: 'SWITCH_TAB', id: t.id });
                                       close();
                                    }}
                                    className="min-w-0 flex-1 cursor-pointer truncate text-left text-(--fnx-fg)"
                                 >
                                    {t.title || formatHost(t.url) || t.url}
                                 </button>
                                 {!isAct && !t.suspended && (
                                    <button
                                       type="button"
                                       title={translate(
                                          zh,
                                          'hud.taskmgr.sleep_tab',
                                       )}
                                       onClick={() =>
                                          hudIpc({ type: 'SLEEP_TAB', id: t.id })
                                       }
                                       className="shrink-0 cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-surface) hover:text-(--fnx-fg)"
                                    >
                                       <Moon className="size-3" />
                                    </button>
                                 )}
                                 {tabsState.tabs.length > 1 && (
                                    <button
                                       type="button"
                                       title={translate(
                                          zh,
                                          'hud.popovers.close_tab',
                                       )}
                                       onClick={() =>
                                          hudIpc({ type: 'CLOSE_TAB', id: t.id })
                                       }
                                       className="shrink-0 cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-danger)/15 hover:text-(--fnx-danger)"
                                    >
                                       <X className="size-3" />
                                    </button>
                                 )}
                              </div>
                           );
                        })}
                     </div>
                  </div>
               )}

               <div className="flex gap-1.5 border-t border-(--fnx-hairline) pt-2.5">
                  <Button
                     size="sm"
                     onClick={() => hudIpc({ type: 'GET_RESOURCE_USAGE' })}
                  >
                     {translate(zh, 'hud.popovers.refresh')}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => hudIpc({ type: 'FORCE_TRIM_MEMORY' })}
                  >
                     {translate(zh, 'hud.popovers.flush_ram')}
                  </Button>
               </div>
            </PopoverShell>
         )}

         {/* 8. Bookmark Folder Dropdown */}
         {activePopover === 'folder' &&
            openFolderName &&
            (() => {
               const folderItems = (boot.bookmarks ?? []).filter(
                  (b) => b.folder?.trim() === openFolderName,
               );
               if (folderItems.length === 0) return null;
               return (
                  <PopoverShell
                     style={{
                        ...folderVAnchor,
                        left: clampPopoverLeft(folderAnchorX, 240),
                     }}
                     className="max-h-[340px] w-[240px] overflow-y-auto p-1.5"
                  >
                     {folderItems.map((bm) => (
                        <div
                           key={bm.url}
                           draggable
                           onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'copyMove';
                              e.dataTransfer.setData(
                                 'application/x-fynexo-bookmark',
                                 bm.url,
                              );
                              e.dataTransfer.setData('text/plain', bm.url);
                           }}
                           onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              close();
                              setBmCtxMenu({
                                 bookmark: bm,
                                 x: e.clientX,
                                 y: e.clientY,
                              });
                           }}
                        >
                           <MenuRow
                              icon={
                                 <SiteEmblem
                                    url={bm.url}
                                    title={bm.title}
                                    size="sm"
                                 />
                              }
                              label={bm.title || bm.url}
                              onClick={() => {
                                 hudIpc({ type: 'NAVIGATE', url: bm.url });
                                 close();
                              }}
                           />
                        </div>
                     ))}
                  </PopoverShell>
               );
            })()}
      </>
   );
};
