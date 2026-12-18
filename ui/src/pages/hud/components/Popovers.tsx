import React, { useEffect, useState } from 'react';
import {
   Activity,
   ArrowLeft,
   ArrowRight,
   Bookmark,
   BookOpen,
   Camera,
   Check,
   CheckSquare,
   ChevronRight,
   ClipboardPaste,
   Code2,
   Columns2,
   Copy,
   Cpu,
   Download,
   ExternalLink,
   EyeOff,
   FileText,
   Folder,
   FolderOpen,
   FolderOutput,
   FolderPlus,
   Globe,
   History,
   Image,
   KeyRound,
   Languages,
   Layers,
   Lock,
   Moon,
   PanelLeft,
   PanelTop,
   Pause,
   Pencil,
   PictureInPicture2,
   Pin,
   Play,
   Plus,
   Printer,
   Puzzle,
   RotateCcw,
   RotateCw,
   Scissors,
   Search,
   Settings,
   Shield,
   ShieldOff,
   Sliders,
   Sparkles,
   Terminal,
   Trash2,
   User,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { Button, Input, Switch } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatBytes, formatHost, formatSpeed, resolveQuery } from '@/lib/ipc';
import { hudIpc, resolveEffectiveZoom, useHud } from '../HudContext';
import { translate } from '@/lib/i18n';

const PopoverShell: React.FC<{
   children: React.ReactNode;
   className?: string;
   style?: React.CSSProperties;
}> = ({ children, className = '', style }) => (
   <div
      data-hud-region="overlay"
      data-hud-radius="12"
      onMouseDown={(e) => e.stopPropagation()}
      style={style}
      className={`fixed z-50 rounded-(--r-md) border border-(--fnx-hairline-hover) bg-(--fnx-panel) text-(--fnx-fg) shadow-[0_14px_38px_rgba(0,0,0,0.4)] ${
         style?.bottom !== undefined ? 'fnx-anim-pop-up' : 'fnx-anim-pop'
      } ${className}`}
   >
      {children}
   </div>
);

const MenuRow: React.FC<{
   icon?: React.ReactNode;
   label: string;
   shortcut?: string;
   active?: boolean;
   danger?: boolean;
   onClick: () => void;
}> = ({ icon, label, shortcut, active, danger, onClick }) => (
   <button
      type="button"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-sm) px-2.5 py-1.5 text-left text-xs transition-colors ${
         danger
            ? 'text-[#f87171] hover:bg-[#ef4444]/15'
            : active
              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
              : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
      }`}
   >
      {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {shortcut && (
         <kbd className="shrink-0 font-mono text-[10px] leading-tight text-(--fnx-muted)">
            {shortcut}
         </kbd>
      )}
   </button>
);

export const Popovers: React.FC<{
   anchorTop: number;
   navAnchorTop?: number;
   dockBottom?: boolean;
}> = ({ anchorTop, navAnchorTop, dockBottom = false }) => {
   const {
      boot,
      config,
      styles,
      tabsState,
      activeTab,
      zh,
      downloads,
      pageBlocked,
      siteCookies,
      tlsCert,
      perfStats,
      activePopover,
      setActivePopover,
      openFolderName,
      folderAnchorX,
      popoverAnchorRight,
      setActiveModal,
      canBack,
      canForward,
      tabCtxMenu,
      setTabCtxMenu,
      pageCtxMenu,
      setPageCtxMenu,
      bmCtxMenu,
      setBmCtxMenu,
      bmFolderCtxMenu,
      setBmFolderCtxMenu,
      bmBarCtxMenu,
      setBmBarCtxMenu,
      bmModal,
      setBmModal,
      hoverCard,
      tabPreviews,
      splitTabId,
      vaultMatches,
      clearVaultMatches,
      autofillProfiles,
      clearAutofillProfiles,
      otherWindows,
      vaultSavePrompt,
      clearVaultSavePrompt,
      popupBlocked,
      clearPopupBlocked,
      showToast,
   } = useHud();

   const curUrl = activeTab?.url || '';
   const curHost = formatHost(curUrl);
   const isInternal = !curUrl || curUrl.startsWith('fynexo://');
   const zoomInfo = resolveEffectiveZoom(config, curUrl);
   const zoomPct = zoomInfo.pct;
   const defaultZoom =
      Number(config.default_zoom) > 0 ? Number(config.default_zoom) : 1.0;
   const closedTabs = tabsState.closed_tabs ?? [];
   const edgePx = Math.max(40, anchorTop + 4);
   const navEdgePx = Math.max(40, (navAnchorTop ?? anchorTop) + 0);
   const vAnchor: React.CSSProperties = dockBottom
      ? { bottom: edgePx }
      : { top: navEdgePx };
   const folderVAnchor: React.CSSProperties = dockBottom
      ? { bottom: edgePx }
      : { top: edgePx };
   const blockedItems = Array.isArray(pageBlocked.items)
      ? pageBlocked.items
      : (pageBlocked.blocked_hosts ?? []).map((host) => ({ host, count: 1 }));
   const vaultList = vaultMatches?.matches ?? vaultMatches?.entries ?? [];
   const totalRam =
      perfStats?.total_mb ?? perfStats?.total_ram_mb ?? perfStats?.ram_mb;
   const hostRam = perfStats?.host_mb ?? perfStats?.host_ram_mb;

   const [mediaStickyIds, setMediaStickyIds] = useState<number[]>([]);
   useEffect(() => {
      if (activePopover !== 'media') {
         setMediaStickyIds([]);
         return;
      }
      const liveIds = tabsState.tabs
         .filter((t) => Boolean(t.playing_audio || t.muted))
         .map((t) => t.id);
      setMediaStickyIds((prev) => Array.from(new Set([...prev, ...liveIds])));
   }, [activePopover, tabsState.tabs]);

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
   const webviewRam = perfStats?.webview_mb ?? perfStats?.webview_ram_mb;

   const [moreToolsOpen, setMoreToolsOpen] = useState(false);
   const [recentlyClosedOpen, setRecentlyClosedOpen] = useState(false);
   const [editBmTitle, setEditBmTitle] = useState('');
   const [editBmUrl, setEditBmUrl] = useState('');
   const [editBmFolder, setEditBmFolder] = useState('');
   const [folderDraftName, setFolderDraftName] = useState('');
   const [selectedFolderUrls, setSelectedFolderUrls] = useState<string[]>([]);
   const [includeActiveInFolder, setIncludeActiveInFolder] = useState(false);

   useEffect(() => {
      if (activePopover !== 'main_menu') {
         setMoreToolsOpen(false);
         setRecentlyClosedOpen(false);
      }
   }, [activePopover]);

   useEffect(() => {
      if (!bmModal) return;
      if (bmModal.kind === 'edit') {
         setEditBmTitle(bmModal.bookmark.title || '');
         setEditBmUrl(bmModal.bookmark.url || '');
         setEditBmFolder(bmModal.bookmark.folder || '');
      } else if (bmModal.kind === 'add') {
         setEditBmTitle(!isInternal ? activeTab?.title || '' : '');
         setEditBmUrl(!isInternal ? curUrl : '');
         setEditBmFolder(bmModal.initialFolder || '');
      } else if (bmModal.kind === 'group') {
         setFolderDraftName(translate(zh, 'hud.bm.default_folder_name'));
      } else if (bmModal.kind === 'new_folder') {
         setFolderDraftName('');
         setSelectedFolderUrls([]);
         const alreadySaved = (boot.bookmarks ?? []).some(
            (b) => b.url === curUrl,
         );
         setIncludeActiveInFolder(Boolean(!isInternal && curUrl && !alreadySaved));
      } else if (bmModal.kind === 'rename_folder') {
         setFolderDraftName(bmModal.folder);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [bmModal]);

   const close = () => setActivePopover(null);

   return (
      <>
         {/* 1. Main Menu (⋮) */}
         {activePopover === 'main_menu' && (
            <PopoverShell
               style={{ ...vAnchor, right: 8 }}
               className="w-80 max-h-[calc(100vh-40px)] overflow-y-auto p-1.5"
            >
               <MenuRow
                  icon={<Plus className="size-3" />}
                  label={translate(zh, 'hud.popovers.new_tab')}
                  shortcut="Ctrl+T"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<ExternalLink className="size-3" />}
                  label={translate(zh, 'hud.popovers.new_window')}
                  shortcut="Ctrl+N"
                  onClick={() => {
                     hudIpc({ type: 'NEW_WINDOW', incognito: false });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Shield className="size-3" />}
                  label={translate(zh, 'hud.popovers.new_inprivate_window')}
                  shortcut="Ctrl+Shift+N"
                  onClick={() => {
                     hudIpc({ type: 'NEW_WINDOW', incognito: true });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               {/* Zoom row */}
               <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                  <span className="ml-0.5 flex items-center gap-1.5 text-(--fnx-secondary)">
                     <span>{translate(zh, 'hud.popovers.zoom')}</span>
                     {zoomInfo.isOverride && (
                        <span className="rounded bg-(--fnx-accent-bg) px-1 py-px font-mono text-[9.5px] text-(--fnx-accent)">
                           {translate(zh, 'hud.zoom.site_badge')}
                        </span>
                     )}
                  </span>
                  <div className="flex items-center gap-1.5">
                     <Button
                        size="sm"
                        className="aspect-square size-6!"
                        onClick={() =>
                           hudIpc({ type: 'SET_ZOOM', delta: -0.1 })
                        }
                     >
                        −
                     </Button>
                     <button
                        type="button"
                        title={translate(zh, 'hud.zoom.reset')}
                        onClick={() =>
                           hudIpc({ type: 'SET_ZOOM', zoom: defaultZoom })
                        }
                        className="min-w-10 cursor-pointer rounded py-1 font-mono text-[10px] text-(--fnx-fg) hover:bg-(--fnx-hover)"
                     >
                        {zoomPct}%
                     </button>
                     <Button
                        size="sm"
                        className="aspect-square size-6!"
                        onClick={() => hudIpc({ type: 'SET_ZOOM', delta: 0.1 })}
                     >
                        +
                     </Button>
                  </div>
               </div>

               <div className="my-1 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<History className="size-3" />}
                  label={translate(zh, 'hud.popovers.history')}
                  shortcut="Ctrl+H"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://history' });
                     close();
                  }}
               />
               {closedTabs.length > 0 && (
                  <>
                     <button
                        type="button"
                        onClick={() => setRecentlyClosedOpen((v) => !v)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-sm) px-2.5 py-1.5 text-left text-xs text-(--fnx-fg) transition-colors hover:bg-(--fnx-hover)"
                     >
                        <RotateCcw className="size-3 shrink-0 opacity-80" />
                        <span className="min-w-0 flex-1 truncate">
                           {translate(zh, 'hud.popovers.recently_closed')}
                        </span>
                        <span className="rounded bg-(--fnx-surface) px-1.5 py-px font-mono text-[10px] text-(--fnx-muted)">
                           {closedTabs.length}
                        </span>
                        <ChevronRight
                           className={`size-3 shrink-0 text-(--fnx-muted) transition-transform duration-150 ${
                              recentlyClosedOpen ? 'rotate-90' : ''
                           }`}
                        />
                     </button>
                     {recentlyClosedOpen && (
                        <div className="my-1 space-y-0.5 rounded-(--r-md) border border-(--fnx-border)/70 bg-(--fnx-surface)/60 p-1">
                           {closedTabs.slice(0, 6).map((ct, idx) => (
                              <button
                                 key={`${idx}_${ct.url}`}
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'REOPEN_CLOSED_TAB',
                                       index: idx,
                                    });
                                    close();
                                 }}
                                 title={ct.url}
                                 className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-xs text-(--fnx-fg) transition-colors hover:bg-(--fnx-hover)"
                              >
                                 <span className="flex size-3.5 shrink-0 items-center justify-center">
                                    <SiteEmblem
                                       url={ct.url}
                                       title={ct.title}
                                       size="sm"
                                       bare
                                    />
                                 </span>
                                 <span className="min-w-0 flex-1 truncate text-[11.5px]">
                                    {ct.title || formatHost(ct.url) || ct.url}
                                 </span>
                                 {idx === 0 && (
                                    <kbd className="shrink-0 font-mono text-[9.5px] text-(--fnx-muted)">
                                       Ctrl+Shift+T
                                    </kbd>
                                 )}
                              </button>
                           ))}
                        </div>
                     )}
                  </>
               )}
               <MenuRow
                  icon={<Bookmark className="size-3" />}
                  label={translate(zh, 'hud.popovers.bookmarks_reading')}
                  shortcut="Ctrl+Shift+B"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Download className="size-3" />}
                  label={translate(zh, 'hud.popovers.downloads')}
                  shortcut="Ctrl+J"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://downloads' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<KeyRound className="size-3" />}
                  label={translate(zh, 'hud.popovers.passwords')}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_TAB',
                        url: 'fynexo://settings#sec-passwords',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Puzzle className="size-3" />}
                  label={translate(zh, 'hud.popovers.extensions')}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_TAB',
                        url: 'fynexo://settings#sec-extensions',
                     });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<Search className="size-3" />}
                  label={translate(zh, 'hud.popovers.find_in_page')}
                  shortcut="Ctrl+F"
                  onClick={() => {
                     hudIpc({ type: 'CONTENT_ACTION', action: 'open_find' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<BookOpen className="size-3" />}
                  label={translate(zh, 'hud.popovers.toggle_reader_mode')}
                  shortcut="Alt+R"
                  onClick={() => {
                     hudIpc({
                        type: 'CONTENT_ACTION',
                        action: 'toggle_reader',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={
                     String(styles.topbar?.layout || 'deck').toLowerCase() ===
                     'vertical' ? (
                        <PanelTop className="size-3" />
                     ) : (
                        <PanelLeft className="size-3" />
                     )
                  }
                  label={
                     String(styles.topbar?.layout || 'deck').toLowerCase() ===
                     'vertical'
                        ? translate(zh, 'hud.popovers.switch_to_top_tabs')
                        : translate(zh, 'hud.popovers.switch_to_vertical_sidebar')
                  }
                  onClick={() => {
                     const isVert =
                        String(
                           styles.topbar?.layout || 'deck',
                        ).toLowerCase() === 'vertical';
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        topbar_layout: isVert ? 'deck' : 'vertical',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Moon className="size-3" />}
                  label={translate(zh, 'hud.popovers.smart_force_dark')}
                  active={Boolean(config.force_dark)}
                  onClick={() => {
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        force_dark: !config.force_dark,
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Languages className="size-3" />}
                  label={translate(zh, 'hud.popovers.translate_page')}
                  onClick={() => {
                     hudIpc({
                        type: 'CONTENT_ACTION',
                        action: 'toggle_translate',
                     });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               {/* Collapsible More Tools drawer so first-time users see a clean, focused menu */}
               <button
                  type="button"
                  onClick={() => setMoreToolsOpen((v) => !v)}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-md) px-2.5 py-1.5 text-left text-xs text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Sliders className="size-3 shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1 truncate">
                     {translate(zh, 'hud.popovers.more_tools')}
                  </span>
                  <ChevronRight
                     className={`size-3 shrink-0 text-(--fnx-muted) transition-transform duration-150 ${
                        moreToolsOpen ? 'rotate-90' : ''
                     }`}
                  />
               </button>

               {moreToolsOpen && (
                  <div className="mt-1 space-y-0.5 rounded-(--r-md) border border-(--fnx-border)/70 bg-(--fnx-surface)/60 p-1">
                     <MenuRow
                        icon={<Columns2 className="size-3" />}
                        label={translate(zh, 'hud.popovers.toggle_split_view')}
                        onClick={() => {
                           hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<Camera className="size-3" />}
                        label={translate(zh, 'hud.popovers.full_page_screenshot')}
                        onClick={() => {
                           hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<FileText className="size-3" />}
                        label={translate(zh, 'hud.popovers.save_page_as_pdf')}
                        onClick={() => {
                           hudIpc({ type: 'SAVE_PAGE_PDF' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<FileText className="size-3" />}
                        label={
                           translate(zh, 'hud.popovers.export_page_as_markdown')
                        }
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'export_markdown',
                           });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<Download className="size-3" />}
                        label={translate(zh, 'hud.popovers.save_offline_html')}
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'save_offline_archive',
                           });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<ExternalLink className="size-3" />}
                        label={
                           translate(zh, 'hud.popovers.share_copy_link_card')
                        }
                        onClick={() => {
                           close();
                           setActiveModal('qr_code');
                        }}
                     />
                     <MenuRow
                        icon={<Sparkles className="size-3" />}
                        label={translate(zh, 'hud.popovers.command_palette')}
                        shortcut="Ctrl+K"
                        onClick={() => {
                           close();
                           setActiveModal('command_palette');
                        }}
                     />
                     <MenuRow
                        icon={<Activity className="size-3" />}
                        label={translate(zh, 'hud.popovers.task_manager_ram')}
                        onClick={() => {
                           hudIpc({ type: 'GET_RESOURCE_USAGE' });
                           setActivePopover('taskmgr');
                        }}
                     />
                     <MenuRow
                        icon={<Trash2 className="size-3" />}
                        label={translate(zh, 'hud.popovers.clear_browsing_data')}
                        onClick={() => {
                           close();
                           setActiveModal('clear_data');
                        }}
                     />
                     <MenuRow
                        icon={<Code2 className="size-3" />}
                        label={translate(zh, 'hud.popovers.developer_tools')}
                        shortcut="F12"
                        onClick={() => {
                           hudIpc({ type: 'OPEN_DEVTOOLS' });
                           close();
                        }}
                     />

                     {(boot.profiles ?? []).length > 1 && (
                        <>
                           <div className="my-1.5 border-t border-(--fnx-border)" />
                           <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                              {translate(zh, 'hud.popovers.profiles')}
                           </div>
                           {(boot.profiles ?? []).map((prof) => {
                              const isCur =
                                 prof.id ===
                                 (boot.active_profile_id || 'default');
                              return (
                                 <MenuRow
                                    key={prof.id}
                                    icon={
                                       <span
                                          className="inline-block h-2.5 w-2.5 rounded-full"
                                          style={{
                                             background:
                                                prof.avatar_color ||
                                                'var(--fnx-accent)',
                                          }}
                                       />
                                    }
                                    label={prof.name}
                                    active={isCur}
                                    onClick={() => {
                                       if (!isCur)
                                          hudIpc({
                                             type: 'LAUNCH_PROFILE',
                                             id: prof.id,
                                          });
                                       close();
                                    }}
                                 />
                              );
                           })}
                        </>
                     )}
                  </div>
               )}

               <div className="my-1.5 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<Settings className="size-3" />}
                  label={translate(zh, 'hud.popovers.preferences')}
                  shortcut="Ctrl+,"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
                     close();
                  }}
               />
            </PopoverShell>
         )}

         {/* 2. Adblock Shield Popover */}
         {activePopover === 'shield' && (
            <PopoverShell
               style={{ ...vAnchor, right: 44 }}
               className="w-[310px] p-3.5 space-y-3"
            >
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <Shield className="h-4 w-4 text-(--fnx-accent)" />
                     <span className="text-[13.5px] font-semibold">
                        {translate(zh, 'hud.popovers.adblock_shield')}
                     </span>
                  </div>
                  <Switch
                     checked={config.adblock !== false}
                     onChange={(v) =>
                        hudIpc({ type: 'PATCH_HUD_PREFS', adblock: v })
                     }
                  />
               </div>

               {!isInternal && curHost && (
                  <div className="flex items-center justify-between rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-2 text-xs">
                     <span className="truncate font-mono text-(--fnx-fg)">
                        {curHost}
                     </span>
                     <Button
                        size="sm"
                        onClick={() => {
                           hudIpc({
                              type: 'SHIELD_TOGGLE_WHITELIST',
                              host: curHost,
                           });
                           showToast(
                              translate(zh, 'hud.popovers.toggled_whitelist_for', { v0: curHost }),
                           );
                        }}
                     >
                        {(boot.adblock_whitelist ?? []).includes(curHost)
                           ? translate(zh, 'hud.popovers.enable_shield')
                           : translate(zh, 'hud.popovers.trust_site')}
                     </Button>
                  </div>
               )}

               <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-(--fnx-muted)">
                     <span>
                        {translate(zh, 'hud.popovers.blocked_on_this_page')}
                     </span>
                     <span className="font-mono">{blockedItems.length}</span>
                  </div>
                  {blockedItems.length === 0 ? (
                     <div className="rounded-(--r-md) bg-(--fnx-surface) px-2.5 py-2 text-[11.5px] text-(--fnx-muted)">
                        {translate(zh, 'hud.popovers.no_trackers_blocked_on_this_page_yet')}
                     </div>
                  ) : (
                     <div className="max-h-40 space-y-1 overflow-y-auto">
                        {blockedItems.map((it) => (
                           <div
                              key={it.host}
                              className="flex items-center justify-between gap-2 rounded bg-(--fnx-surface) px-2 py-1 font-mono text-[11px]"
                           >
                              <span className="truncate text-(--fnx-secondary)">
                                 {it.host}
                                 {it.count && it.count > 1
                                    ? ` (${it.count})`
                                    : ''}
                              </span>
                              <button
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'SHIELD_ALLOW_THIRD_PARTY_HOST',
                                       host: it.host,
                                       page_host: curHost,
                                    });
                                    showToast(
                                       translate(zh, 'hud.popovers.allowed', { v0: it.host }),
                                    );
                                 }}
                                 className="shrink-0 cursor-pointer text-(--fnx-accent) hover:underline"
                              >
                                 {translate(zh, 'hud.popovers.allow')}
                              </button>
                           </div>
                        ))}
                     </div>
                  )}
               </div>

               <div className="flex items-center justify-between gap-2 border-t border-(--fnx-border) pt-2.5">
                  {!isInternal && (
                     <Button
                        size="sm"
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'start_element_picker',
                           });
                           close();
                        }}
                     >
                        {translate(zh, 'hud.popovers.pick_element')}
                     </Button>
                  )}
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: 'fynexo://settings#sec-rules',
                        });
                        close();
                     }}
                  >
                     {translate(zh, 'hud.popovers.shield_settings')}
                  </Button>
               </div>
            </PopoverShell>
         )}

         {/* 3. Site Info Popover */}
         {activePopover === 'site_info' && (
            <PopoverShell
               style={{ ...vAnchor, left: 110 }}
               className="w-76 p-3.5 space-y-3"
            >
               <div>
                  <div className="truncate text-[13.5px] font-semibold">
                     {isInternal ? 'Fynexo Internal' : curHost || curUrl}
                  </div>
                  <div className="text-[11.5px] text-(--fnx-muted)">
                     {isInternal
                        ? translate(zh, 'hud.popovers.protected_internal_page')
                        : curUrl.startsWith('https://')
                          ? translate(zh, 'hud.popovers.connection_is_secure_https')
                          : translate(zh, 'hud.popovers.connection_is_not_secure_http')}
                  </div>
               </div>

               {!isInternal && (
                  <>
                     {curUrl.startsWith('https://') && (
                        <div className="space-y-1.5 border-t border-(--fnx-border) pt-2.5">
                           <div className="flex items-center justify-between text-[12px]">
                              <span className="flex items-center gap-1.5 font-medium text-(--fnx-secondary)">
                                 <Lock className="size-3 text-[#34d399]" />
                                 {translate(zh, 'hud.popovers.tls_certificate')}
                              </span>
                              {tlsCert && tlsCert.url === curUrl && tlsCert.ok && (
                                 <span className="rounded bg-[#34d399]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#34d399]">
                                    {tlsCert.key_bits > 0
                                       ? `${tlsCert.key_bits}-bit`
                                       : 'TLS'}
                                 </span>
                              )}
                           </div>
                           {!tlsCert || tlsCert.url !== curUrl ? (
                              <div className="text-[11px] text-(--fnx-muted)">
                                 {translate(zh, 'hud.popovers.loading_certificate')}
                              </div>
                           ) : tlsCert.error && !tlsCert.ok ? (
                              <div className="rounded-md bg-[#ef4444]/10 px-2 py-1.5 text-[11px] text-[#f87171]">
                                 {tlsCert.error}
                              </div>
                           ) : (
                              <div className="space-y-1 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface)/70 p-2 text-[11px]">
                                 <div className="flex justify-between gap-2">
                                    <span className="shrink-0 text-(--fnx-muted)">
                                       {translate(zh, 'hud.popovers.cert_subject')}
                                    </span>
                                    <span
                                       className="truncate text-right font-mono text-(--fnx-fg)"
                                       title={tlsCert.subject}
                                    >
                                       {tlsCert.subject || curHost}
                                    </span>
                                 </div>
                                 {tlsCert.issuer && (
                                    <div className="flex justify-between gap-2">
                                       <span className="shrink-0 text-(--fnx-muted)">
                                          {translate(zh, 'hud.popovers.cert_issuer')}
                                       </span>
                                       <span
                                          className="truncate text-right text-(--fnx-secondary)"
                                          title={tlsCert.issuer}
                                       >
                                          {tlsCert.issuer}
                                       </span>
                                    </div>
                                 )}
                                 {(tlsCert.valid_from || tlsCert.valid_to) && (
                                    <div className="flex justify-between gap-2">
                                       <span className="shrink-0 text-(--fnx-muted)">
                                          {translate(zh, 'hud.popovers.cert_validity')}
                                       </span>
                                       <span className="truncate text-right font-mono text-[10.5px] text-(--fnx-secondary)">
                                          {tlsCert.valid_from || '?'} → {tlsCert.valid_to || '?'}
                                       </span>
                                    </div>
                                 )}
                                 {tlsCert.protocol && (
                                    <div className="flex justify-between gap-2">
                                       <span className="shrink-0 text-(--fnx-muted)">
                                          {translate(zh, 'hud.popovers.cert_protocol')}
                                       </span>
                                       <span className="truncate text-right font-mono text-[10.5px] text-(--fnx-secondary)">
                                          {tlsCert.protocol}
                                       </span>
                                    </div>
                                 )}
                              </div>
                           )}
                        </div>
                     )}

                     <div className="space-y-1.5 border-t border-(--fnx-border) pt-2.5">
                        <div className="flex items-center justify-between text-[12px]">
                           <span className="text-(--fnx-secondary)">
                              {translate(zh, 'hud.popovers.cookies')}
                           </span>
                           <span className="font-mono text-[11.5px]">
                              {siteCookies.length}
                           </span>
                        </div>
                        {siteCookies.length > 0 && (
                           <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                 hudIpc({
                                    type: 'CLEAR_ORIGIN_COOKIES',
                                    uri: curUrl,
                                 });
                                 showToast(
                                    translate(zh, 'hud.popovers.cleared_site_cookies'),
                                 );
                              }}
                           >
                              {translate(zh, 'hud.popovers.clear_site_cookies')}
                           </Button>
                        )}
                     </div>

                     <div className="flex items-center justify-between border-t border-(--fnx-border) pt-2.5 text-[12px]">
                        <span className="text-(--fnx-secondary)">
                           {translate(zh, 'hud.popovers.site_force_dark')}
                        </span>
                        <div className="flex gap-1">
                           {(['auto', 'on', 'off'] as const).map((dm) => (
                              <Button
                                 key={dm}
                                 size="sm"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'PATCH_HUD_PREFS',
                                       site_override: {
                                          domain: curHost,
                                          dark_mode: dm,
                                       },
                                    });
                                    showToast(`${curHost}: ${dm}`);
                                 }}
                              >
                                 {dm}
                              </Button>
                           ))}
                        </div>
                     </div>
                  </>
               )}
            </PopoverShell>
         )}

         {/* 3.5. Back / Forward Tab History Popover */}
         {(activePopover === 'nav_back' || activePopover === 'nav_forward') &&
            (() => {
               const navHist = activeTab?.nav_history ?? [];
               const navIdx =
                  typeof activeTab?.nav_index === 'number'
                     ? activeTab.nav_index
                     : Math.max(0, navHist.length - 1);
               const isBack = activePopover === 'nav_back';
               const entries: Array<{ url: string; title: string; offset: number }> = [];
               if (isBack) {
                  for (let i = navIdx - 1; i >= 0; i--) {
                     const it = navHist[i];
                     if (it) entries.push({ ...it, offset: i - navIdx });
                  }
               } else {
                  for (let i = navIdx + 1; i < navHist.length; i++) {
                     const it = navHist[i];
                     if (it) entries.push({ ...it, offset: i - navIdx });
                  }
               }
               return (
                  <PopoverShell
                     style={{ ...vAnchor, left: isBack ? 10 : 42 }}
                     className="w-72 p-1.5 space-y-0.5"
                  >
                     <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-(--fnx-muted)">
                        <span>
                           {translate(
                              zh,
                              isBack
                                 ? 'hud.popovers.back_history'
                                 : 'hud.popovers.forward_history',
                           )}
                        </span>
                        <History className="size-3" />
                     </div>
                     {entries.length === 0 ? (
                        <button
                           type="button"
                           onClick={() => {
                              hudIpc({ type: isBack ? 'GO_BACK' : 'GO_FORWARD' });
                              close();
                           }}
                           className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) px-2.5 py-1.5 text-left text-[12px] text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           {isBack ? (
                              <ArrowLeft className="size-3.5 shrink-0" />
                           ) : (
                              <ArrowRight className="size-3.5 shrink-0" />
                           )}
                           <span className="truncate">
                              {translate(
                                 zh,
                                 isBack
                                    ? 'hud.popovers.previous_page'
                                    : 'hud.popovers.next_page',
                              )}
                           </span>
                        </button>
                     ) : (
                        <div className="max-h-72 overflow-y-auto space-y-0.5">
                           {entries.map((entry) => (
                              <button
                                 key={`${entry.offset}_${entry.url}`}
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'JUMP_TAB_HISTORY',
                                       offset: entry.offset,
                                    });
                                    close();
                                 }}
                                 className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) px-2 py-1.5 text-left transition-colors hover:bg-(--fnx-hover)"
                              >
                                 <SiteEmblem
                                    url={entry.url}
                                    title={entry.title}
                                    size="sm"
                                    bare
                                 />
                                 <div className="min-w-0 flex-1">
                                    <div className="truncate text-[12px] text-(--fnx-fg)">
                                       {entry.title || formatHost(entry.url) || entry.url}
                                    </div>
                                    <div className="truncate text-[10.5px] text-(--fnx-muted)">
                                       {formatHost(entry.url) || entry.url}
                                    </div>
                                 </div>
                              </button>
                           ))}
                        </div>
                     )}
                  </PopoverShell>
               );
            })()}

         {/* 3.6. Global Media Control & Picture-in-Picture Popover */}
         {activePopover === 'media' &&
            (() => {
               const stickySet = new Set(mediaStickyIds);
               const mediaList = tabsState.tabs.filter(
                  (t) => Boolean(t.playing_audio || t.muted) || stickySet.has(t.id),
               );
               const listToShow =
                  mediaList.length > 0
                     ? mediaList
                     : activeTab && !isInternal
                       ? [activeTab]
                       : [];
               return (
                  <PopoverShell
                     style={{ ...vAnchor, right: 36 }}
                     className="w-80 p-3 space-y-2.5"
                  >
                     <div className="flex items-center justify-between">
                        <span className="text-[13px] font-semibold">
                           {translate(zh, 'hud.popovers.media_controls_title')}
                        </span>
                        <span className="text-[11px] text-(--fnx-muted)">
                           {listToShow.length}
                        </span>
                     </div>
                     {listToShow.length === 0 ? (
                        <div className="py-5 text-center text-[12px] text-(--fnx-muted)">
                           {translate(zh, 'hud.popovers.no_active_media')}
                        </div>
                     ) : (
                        <div className="max-h-72 space-y-2 overflow-y-auto">
                           {listToShow.map((t) => (
                              <div
                                 key={t.id}
                                 className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface)/70 p-2.5 space-y-2"
                              >
                                 <div className="flex items-center gap-2">
                                    <SiteEmblem
                                       url={t.url}
                                       title={t.title}
                                       size="sm"
                                       bare
                                    />
                                    <div className="min-w-0 flex-1">
                                       <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                          {t.title || formatHost(t.url)}
                                       </div>
                                       <div className="truncate text-[10.5px] text-(--fnx-muted)">
                                          {formatHost(t.url)}
                                       </div>
                                    </div>
                                    <button
                                       type="button"
                                       onClick={() => {
                                          hudIpc({ type: 'SWITCH_TAB', id: t.id });
                                          close();
                                       }}
                                       title={translate(zh, 'hud.popovers.jump_to_tab')}
                                       className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <ExternalLink className="size-3" />
                                    </button>
                                 </div>
                                 <div className="flex items-center gap-1.5">
                                    <Button
                                       size="sm"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'MEDIA_CONTROL',
                                             tab_id: t.id,
                                             action: 'toggle_play',
                                          })
                                       }
                                    >
                                       {t.playing_audio ? (
                                          <Pause className="size-3" />
                                       ) : (
                                          <Play className="size-3" />
                                       )}
                                       <span>
                                          {translate(
                                             zh,
                                             t.playing_audio
                                                ? 'hud.popovers.media_pause'
                                                : 'hud.popovers.media_play',
                                          )}
                                       </span>
                                    </Button>
                                    <Button
                                       size="sm"
                                       variant="ghost"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'MEDIA_CONTROL',
                                             tab_id: t.id,
                                             action: 'mute',
                                          })
                                       }
                                    >
                                       {t.muted ? (
                                          <VolumeX className="size-3 text-[#f87171]" />
                                       ) : (
                                          <Volume2 className="size-3" />
                                       )}
                                       <span>
                                          {translate(
                                             zh,
                                             t.muted
                                                ? 'hud.popovers.unmute_tab'
                                                : 'hud.popovers.mute_tab',
                                          )}
                                       </span>
                                    </Button>
                                    <Button
                                       size="sm"
                                       variant="ghost"
                                       onClick={() => {
                                          hudIpc({
                                             type: 'MEDIA_CONTROL',
                                             tab_id: t.id,
                                             action: 'pip',
                                          });
                                          close();
                                       }}
                                       title={translate(zh, 'hud.popovers.picture_in_picture')}
                                    >
                                       <PictureInPicture2 className="size-3" />
                                       <span>PiP</span>
                                    </Button>
                                 </div>
                              </div>
                           ))}
                        </div>
                     )}
                  </PopoverShell>
               );
            })()}

         {/* 4. Downloads Popover */}
         {activePopover === 'downloads' && (
            <PopoverShell
               style={{ ...vAnchor, right: 64 }}
               className="w-76 p-3 space-y-2.5"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">
                     {translate(zh, 'hud.popovers.recent_downloads')}
                  </span>
                  <div className="flex gap-1">
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           hudIpc({ type: 'OPEN_DOWNLOADS_DIR' });
                           close();
                        }}
                     >
                        <FolderOpen className="size-3" />
                     </Button>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           hudIpc({
                              type: 'NEW_TAB',
                              url: 'fynexo://downloads',
                           });
                           close();
                        }}
                     >
                        {translate(zh, 'hud.popovers.all')}
                     </Button>
                  </div>
               </div>

               {downloads.length === 0 ? (
                  <div className="py-6 text-center text-[12px] text-(--fnx-muted)">
                     {translate(zh, 'hud.popovers.no_recent_downloads')}
                  </div>
               ) : (
                  <div className="max-h-[280px] space-y-2 overflow-y-auto">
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
                        return (
                           <div
                              key={`${dl.id ?? idx}_${dl.name}`}
                              className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-2.5"
                           >
                              <div className="flex items-center justify-between gap-2">
                                 <span className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                    {dl.name}
                                 </span>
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
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:text-(--fnx-fg)"
                                          >
                                             <Pause className="h-3 w-3" />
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
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:text-(--fnx-fg)"
                                          >
                                             <Play className="h-3 w-3" />
                                          </button>
                                       )}
                                    {dl.status === 'completed' && (
                                       <button
                                          type="button"
                                          onClick={() =>
                                             hudIpc({
                                                type: 'OPEN_DOWNLOAD_FILE',
                                                filename: dl.name,
                                                id: dl.id,
                                             })
                                          }
                                          className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-(--fnx-accent) hover:bg-(--fnx-accent-bg)"
                                       >
                                          {translate(zh, 'hud.popovers.open')}
                                       </button>
                                    )}
                                 </div>
                              </div>
                              <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-(--fnx-muted)">
                                 <span>
                                    {dl.status === 'downloading'
                                       ? `${formatBytes(dl.bytes_received)} / ${formatBytes(dl.total_bytes)} · ${formatSpeed(dl.speed_bps)}`
                                       : dl.status === 'completed'
                                         ? formatBytes(
                                              dl.total_bytes ||
                                                 dl.bytes_received,
                                           )
                                         : dl.status}
                                 </span>
                                 {dl.status === 'downloading' && (
                                    <span>{pct}%</span>
                                 )}
                              </div>
                              {dl.status === 'downloading' && (
                                 <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-(--fnx-panel)">
                                    <div
                                       className="h-full bg-(--fnx-accent)"
                                       style={{ width: `${pct}%` }}
                                    />
                                 </div>
                              )}
                           </div>
                        );
                     })}
                  </div>
               )}
            </PopoverShell>
         )}

         {/* 5. Extensions Popover */}
         {activePopover === 'extensions' && (
            <PopoverShell
               style={{ ...vAnchor, right: 54 }}
               className="w-[290px] p-3 space-y-2.5"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">
                     {translate(zh, 'hud.popovers.extensions_2')}
                  </span>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: 'fynexo://settings#sec-extensions',
                        });
                        close();
                     }}
                  >
                     {translate(zh, 'hud.popovers.manage')}
                  </Button>
               </div>
               {(boot.chrome_extensions ?? []).length === 0 ? (
                  <div className="py-5 text-center text-[12px] text-(--fnx-muted)">
                     {translate(zh, 'hud.popovers.no_chrome_extensions_installed')}
                  </div>
               ) : (
                  <div className="max-h-[260px] space-y-1.5 overflow-y-auto">
                     {(boot.chrome_extensions ?? []).map((ext) => (
                        <div
                           key={ext.id}
                           className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-2"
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
                  left: Math.max(
                     8,
                     Math.min(
                        window.innerWidth - 238,
                        popoverAnchorRight > 0
                           ? popoverAnchorRight - 230
                           : window.innerWidth - 390,
                     ),
                  ),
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
               style={{ ...vAnchor, right: 12 }}
               className="w-[356px] max-h-[calc(100vh-56px)] overflow-y-auto p-3.5 space-y-3"
            >
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <Cpu className="size-3.5 text-(--fnx-accent)" />
                     <span className="text-[13px] font-semibold">
                        {translate(zh, 'hud.popovers.task_manager')}
                     </span>
                  </div>
                  <button
                     type="button"
                     onClick={close}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="size-3.5" />
                  </button>
               </div>

               {perfStats ? (
                  <>
                     {/* Summary strip */}
                     <div className="grid grid-cols-3 gap-1.5 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2 font-mono">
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
                              {perfStats.live_tabs ?? 0}/{perfStats.total_tabs ?? tabsState.tabs.length}
                           </div>
                        </div>
                     </div>

                     {/* Real WebView2 Process Role Breakdown */}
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
                                 <span>{translate(zh, 'hud.taskmgr.role_renderers')}</span>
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
                                    <span>{translate(zh, 'hud.taskmgr.role_browser')}</span>
                                    <span>{Math.round(perfStats.browser_mb ?? 0)} MB</span>
                                 </div>
                              )}
                              {(perfStats.utility_mb ?? 0) > 0 && (
                                 <div className="flex justify-between text-(--fnx-muted)">
                                    <span>{translate(zh, 'hud.taskmgr.role_utility')}</span>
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

                     {/* Top Processes by Working Set */}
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

               {/* Open Tabs Quick Control */}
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
                                       title={translate(zh, 'hud.taskmgr.sleep_tab')}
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
                                       title={translate(zh, 'hud.popovers.close_tab')}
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
                        left: Math.max(
                           8,
                           Math.min(window.innerWidth - 250, folderAnchorX),
                        ),
                     }}
                     className="w-[240px] max-h-[340px] overflow-y-auto p-1.5"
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

         {/* 8.5. Per-Site Zoom Popover */}
         {activePopover === 'zoom' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: Math.max(
                     8,
                     Math.min(
                        window.innerWidth - 248,
                        popoverAnchorRight > 0
                           ? popoverAnchorRight - 240
                           : window.innerWidth - 388,
                     ),
                  ),
               }}
               className="w-60 p-3 space-y-2.5"
            >
               <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                     <div className="truncate text-[12.5px] font-semibold text-(--fnx-fg)">
                        {zoomInfo.host || translate(zh, 'hud.zoom.default_zoom')}
                     </div>
                     <div className="text-[10.5px] text-(--fnx-muted)">
                        {zoomInfo.host
                           ? translate(zh, 'hud.zoom.saved_per_site')
                           : translate(zh, 'hud.zoom.global_default')}
                     </div>
                  </div>
                  <button
                     type="button"
                     onClick={close}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="size-3.5" />
                  </button>
               </div>
               <div className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                     <Button
                        size="sm"
                        className="aspect-square size-6!"
                        onClick={() =>
                           hudIpc({ type: 'SET_ZOOM', delta: -0.1 })
                        }
                     >
                        −
                     </Button>
                     <span className="min-w-11 text-center font-mono text-xs font-semibold tabular-nums text-(--fnx-fg)">
                        {zoomPct}%
                     </span>
                     <Button
                        size="sm"
                        className="aspect-square size-6!"
                        onClick={() => hudIpc({ type: 'SET_ZOOM', delta: 0.1 })}
                     >
                        +
                     </Button>
                  </div>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({ type: 'SET_ZOOM', zoom: defaultZoom });
                     }}
                  >
                     {translate(zh, 'hud.zoom.reset')}
                  </Button>
               </div>
            </PopoverShell>
         )}

         {/* 9. Tab Context Menu */}
         {tabCtxMenu && (() => {
            const canSleep =
               tabCtxMenu.tab.id !== tabsState.active_id &&
               !tabCtxMenu.tab.suspended &&
               splitTabId !== tabCtxMenu.tab.id;
            const winRows = Math.min(5, otherWindows.length);
            const closedRows = Math.min(4, closedTabs.length);
            const estH =
               340 +
               (canSleep ? 30 : 0) +
               (winRows > 0 ? 24 + winRows * 30 : 0) +
               (tabCtxMenu.tab.group_id ? 34 : 0) +
               (closedRows > 0 ? 32 + closedRows * 30 : 0);
            const cappedH = Math.min(estH, Math.max(200, window.innerHeight - 16));
            const topPos = Math.max(
               8,
               Math.min(window.innerHeight - cappedH - 8, tabCtxMenu.y),
            );
            const maxH = Math.max(160, window.innerHeight - topPos - 8);
            return (
            <PopoverShell
               style={{
                  top: topPos,
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 216, tabCtxMenu.x),
                  ),
                  maxHeight: maxH,
               }}
               className="w-[208px] overflow-y-auto p-1.5"
            >
               <MenuRow
                  label={translate(zh, 'hud.popovers.reload_tab')}
                  onClick={() => {
                     hudIpc({ type: 'RELOAD_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  label={translate(zh, 'hud.popovers.duplicate_tab')}
                  onClick={() => {
                     hudIpc({ type: 'DUPLICATE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Pin className="size-3" />}
                  label={
                     tabCtxMenu.tab.pinned
                        ? translate(zh, 'hud.popovers.unpin_tab')
                        : translate(zh, 'hud.popovers.pin_tab')
                  }
                  onClick={() => {
                     hudIpc({ type: 'TOGGLE_PIN_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={
                     tabCtxMenu.tab.muted ? (
                        <Volume2 className="size-3" />
                     ) : (
                        <VolumeX className="size-3" />
                     )
                  }
                  label={
                     tabCtxMenu.tab.muted
                        ? translate(zh, 'hud.popovers.unmute_tab')
                        : translate(zh, 'hud.popovers.mute_tab')
                  }
                  onClick={() => {
                     hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               {tabCtxMenu.tab.id !== tabsState.active_id &&
                  !tabCtxMenu.tab.suspended &&
                  splitTabId !== tabCtxMenu.tab.id && (
                     <MenuRow
                        icon={<Moon className="size-3" />}
                        label={translate(zh, 'hud.taskmgr.sleep_tab')}
                        onClick={() => {
                           hudIpc({
                              type: 'SLEEP_TAB',
                              id: tabCtxMenu.tab.id,
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                  )}
               <MenuRow
                  icon={<ExternalLink className="size-3" />}
                  label={translate(zh, 'hud.popovers.detach_to_new_window')}
                  onClick={() => {
                     hudIpc({ type: 'DETACH_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               {otherWindows.length > 0 && (
                  <>
                     <div className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                        {translate(zh, 'hud.popovers.move_to_window')}
                     </div>
                     {otherWindows.slice(0, 5).map((w) => (
                        <MenuRow
                           key={w.id}
                           icon={<Layers className="size-3" />}
                           label={`#${w.id} · ${w.active_title || translate(zh, 'hud.popovers.window')} (${w.tab_count})`}
                           onClick={() => {
                              hudIpc({
                                 type: 'MOVE_TAB_TO_WINDOW',
                                 id: tabCtxMenu.tab.id,
                                 target_win_id: w.id,
                              });
                              setTabCtxMenu(null);
                           }}
                        />
                     ))}
                  </>
               )}
               <div className="my-1.5 border-t border-(--fnx-border)" />
               <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                  {translate(zh, 'hud.popovers.tab_group')}
               </div>
               {!tabCtxMenu.tab.group_id ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1">
                     {[
                        { id: 'blue', hex: '#60a5fa' },
                        { id: 'purple', hex: '#a78bfa' },
                        { id: 'emerald', hex: '#34d399' },
                        { id: 'amber', hex: '#fbbf24' },
                        { id: 'rose', hex: '#fb7185' },
                        { id: 'cyan', hex: '#22d3ee' },
                     ].map((c) => (
                        <button
                           key={c.id}
                           type="button"
                           title={
                              translate(zh, 'hud.popovers.new_group', { v0: c.id })
                           }
                           onClick={() => {
                              hudIpc({
                                 type: 'CREATE_TAB_GROUP',
                                 tab_id: tabCtxMenu.tab.id,
                                 title: translate(zh, 'hud.popovers.group'),
                                 color: c.id,
                              });
                              setTabCtxMenu(null);
                           }}
                           className="h-4 w-4 cursor-pointer rounded-full border border-white/20 transition-transform hover:scale-115"
                           style={{ background: c.hex }}
                        />
                     ))}
                  </div>
               ) : (
                  <>
                     <MenuRow
                        label={translate(zh, 'hud.popovers.remove_from_group')}
                        onClick={() => {
                           hudIpc({
                              type: 'SET_TAB_GROUP',
                              tab_id: tabCtxMenu.tab.id,
                              group_id: '',
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                     <MenuRow
                        danger
                        label={translate(zh, 'hud.popovers.close_tab_group')}
                        onClick={() => {
                           hudIpc({
                              type: 'CLOSE_TAB_GROUP',
                              group_id: tabCtxMenu.tab.group_id,
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                  </>
               )}
               <div className="my-1 border-t border-(--fnx-border)" />
               {closedTabs.length > 0 && (
                  <>
                     <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                        {translate(zh, 'hud.popovers.recently_closed')}
                     </div>
                     {closedTabs.slice(0, 4).map((ct, idx) => (
                        <MenuRow
                           key={`${idx}_${ct.url}`}
                           icon={
                              <span className="flex size-3.5 items-center justify-center">
                                 <SiteEmblem
                                    url={ct.url}
                                    title={ct.title}
                                    size="sm"
                                    bare
                                 />
                              </span>
                           }
                           label={ct.title || formatHost(ct.url) || ct.url}
                           shortcut={idx === 0 ? 'Ctrl+Shift+T' : undefined}
                           onClick={() => {
                              hudIpc({
                                 type: 'REOPEN_CLOSED_TAB',
                                 index: idx,
                              });
                              setTabCtxMenu(null);
                           }}
                        />
                     ))}
                     <div className="my-1 border-t border-(--fnx-border)" />
                  </>
               )}
               <MenuRow
                  label={translate(zh, 'hud.popovers.close_other_tabs')}
                  onClick={() => {
                     hudIpc({
                        type: 'CLOSE_OTHER_TABS',
                        id: tabCtxMenu.tab.id,
                     });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  label={translate(zh, 'hud.popovers.close_tabs_to_right')}
                  onClick={() => {
                     hudIpc({
                        type: 'CLOSE_TABS_TO_RIGHT',
                        id: tabCtxMenu.tab.id,
                     });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  danger
                  label={translate(zh, 'hud.popovers.close_tab')}
                  onClick={() => {
                     hudIpc({ type: 'CLOSE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
            </PopoverShell>
            );
         })()}

         {/* 9.5. Custom Theme-Native Page Context Menu (WebView2 ContextMenuRequested) */}
         {pageCtxMenu && (() => {
            const m = pageCtxMenu;
            const hiddenSet = new Set(config.hidden_context_menu_items ?? []);
            const hasLink = Boolean(m.link_uri);
            const isImg = m.kind === 'image' && Boolean(m.source_uri);
            const isVideo = m.kind === 'video';
            const hasMediaSrc =
               (m.kind === 'audio' || m.kind === 'video') &&
               Boolean(m.source_uri);
            const selText = m.selection_text.trim();
            const hasSel = selText.length > 0;
            const pageUrl = m.page_uri || curUrl;
            const isInternalPage =
               !pageUrl ||
               pageUrl.startsWith('fynexo://') ||
               pageUrl.startsWith('about:');
            const closeMenu = () => setPageCtxMenu(null);

            const copyText = (text: string, msgKey: 'hud.ctx.copied_link' | 'hud.ctx.copied_image_url' | 'hud.ctx.copied_text') => {
               navigator.clipboard?.writeText(text).catch(() => {});
               showToast(translate(zh, msgKey));
               closeMenu();
            };

            const menuW = 240;
            // Estimate dynamic height so menu never overflows bottom viewport edge
            const estH =
               175 +
               (hasLink ? 102 : 0) +
               (isImg || hasMediaSrc ? 102 : 0) +
               (hasSel ? 76 : 0) +
               (m.is_editable ? 132 : 0) +
               (!isInternalPage ? 150 : 0);
            const cappedH = Math.min(
               estH,
               Math.max(200, window.innerHeight - 16),
            );
            const leftPos = Math.max(
               8,
               Math.min(window.innerWidth - menuW - 8, m.x),
            );
            const topPos = Math.max(
               8,
               Math.min(window.innerHeight - cappedH - 8, m.y),
            );
            const maxH = Math.max(160, window.innerHeight - topPos - 8);
            const selPreview =
               selText.length > 18 ? `${selText.slice(0, 18)}…` : selText;
            const customSelActions = hasSel
               ? (config.selection_actions ?? []).slice(0, 4)
               : [];

            return (
               <PopoverShell
                  style={{
                     top: topPos,
                     left: leftPos,
                     width: menuW,
                     maxHeight: maxH,
                  }}
                  className="overflow-y-auto p-1.5"
               >
                  {/* Compact 4-button Navigation Strip */}
                  <div className="mb-1 flex items-center justify-between gap-1 px-0.5 py-0.5">
                     <button
                        type="button"
                        disabled={!canBack}
                        title={translate(zh, 'hud.ctx.back')}
                        onClick={() => {
                           hudIpc({ type: 'GO_BACK' });
                           closeMenu();
                        }}
                        className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
                     >
                        <ArrowLeft className="h-3.5 w-3.5" />
                     </button>
                     <button
                        type="button"
                        disabled={!canForward}
                        title={translate(zh, 'hud.ctx.forward')}
                        onClick={() => {
                           hudIpc({ type: 'GO_FORWARD' });
                           closeMenu();
                        }}
                        className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
                     >
                        <ArrowRight className="h-3.5 w-3.5" />
                     </button>
                     <button
                        type="button"
                        title={translate(zh, 'hud.ctx.reload')}
                        onClick={() => {
                           hudIpc({ type: 'RELOAD' });
                           closeMenu();
                        }}
                        className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <RotateCw className="h-3.5 w-3.5" />
                     </button>
                     <button
                        type="button"
                        title={translate(zh, 'hud.ctx.copy_page_url')}
                        onClick={() => copyText(pageUrl, 'hud.ctx.copied_link')}
                        className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <Copy className="h-3.5 w-3.5" />
                     </button>
                  </div>

                  {/* Link Actions */}
                  {hasLink && (
                     <>
                        <div className="my-1 border-t border-(--fnx-hairline)" />
                        <MenuRow
                           icon={<ExternalLink className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.open_link_new_tab')}
                           onClick={() => {
                              hudIpc({ type: 'NEW_TAB', url: m.link_uri });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<Shield className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.open_link_inprivate')}
                           onClick={() => {
                              hudIpc({
                                 type: 'NEW_WINDOW',
                                 url: m.link_uri,
                                 incognito: true,
                              });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<Copy className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.copy_link')}
                           onClick={() =>
                              copyText(m.link_uri, 'hud.ctx.copied_link')
                           }
                        />
                     </>
                  )}

                  {/* Image / Media Actions */}
                  {(isImg || hasMediaSrc || isVideo) && (
                     <>
                        <div className="my-1 border-t border-(--fnx-hairline)" />
                        {isVideo && (
                           <MenuRow
                              icon={
                                 <PictureInPicture2 className="h-3.5 w-3.5" />
                              }
                              label={translate(
                                 zh,
                                 'hud.ctx.picture_in_picture',
                              )}
                              onClick={() => {
                                 hudIpc({
                                    type: 'CONTENT_ACTION',
                                    action: 'toggle_pip',
                                    payload: {},
                                 });
                                 closeMenu();
                              }}
                           />
                        )}
                        {(isImg || hasMediaSrc) && (
                           <MenuRow
                              icon={<Image className="h-3.5 w-3.5" />}
                              label={translate(
                                 zh,
                                 'hud.ctx.open_image_new_tab',
                              )}
                              onClick={() => {
                                 hudIpc({
                                    type: 'NEW_TAB',
                                    url: m.source_uri,
                                 });
                                 closeMenu();
                              }}
                           />
                        )}
                        {isImg && (
                           <MenuRow
                              icon={<Download className="h-3.5 w-3.5" />}
                              label={translate(zh, 'hud.ctx.save_image')}
                              onClick={() => {
                                 hudIpc({
                                    type: 'SAVE_IMAGE_URL',
                                    url: m.source_uri,
                                 });
                                 closeMenu();
                              }}
                           />
                        )}
                        {(isImg || hasMediaSrc) && (
                           <MenuRow
                              icon={<Copy className="h-3.5 w-3.5" />}
                              label={translate(zh, 'hud.ctx.copy_image_url')}
                              onClick={() =>
                                 copyText(
                                    m.source_uri,
                                    'hud.ctx.copied_image_url',
                                 )
                              }
                           />
                        )}
                     </>
                  )}

                  {/* Editable Input Actions */}
                  {m.is_editable && (
                     <>
                        <div className="my-1 border-t border-(--fnx-hairline)" />
                        <MenuRow
                           icon={<Scissors className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.cut')}
                           shortcut="Ctrl+X"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'edit_cut',
                                 payload: { tab_id: m.tab_id },
                              });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<Copy className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.copy')}
                           shortcut="Ctrl+C"
                           onClick={() => {
                              if (hasSel) {
                                 copyText(selText, 'hud.ctx.copied_text');
                              } else {
                                 hudIpc({
                                    type: 'CONTENT_ACTION',
                                    action: 'edit_copy',
                                    payload: { tab_id: m.tab_id },
                                 });
                                 closeMenu();
                              }
                           }}
                        />
                        <MenuRow
                           icon={<ClipboardPaste className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.paste')}
                           shortcut="Ctrl+V"
                           onClick={() => {
                              const doPaste = (text: string | null) => {
                                 hudIpc({
                                    type: 'CONTENT_ACTION',
                                    action: 'edit_paste',
                                    payload: { text, tab_id: m.tab_id },
                                 });
                                 closeMenu();
                              };
                              if (navigator.clipboard?.readText) {
                                 navigator.clipboard
                                    .readText()
                                    .then(doPaste)
                                    .catch(() => doPaste(null));
                              } else {
                                 doPaste(null);
                              }
                           }}
                        />
                        <MenuRow
                           icon={<CheckSquare className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.select_all')}
                           shortcut="Ctrl+A"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'edit_select_all',
                                 payload: { tab_id: m.tab_id },
                              });
                              closeMenu();
                           }}
                        />
                        {config.general_autofill !== false && (
                           <MenuRow
                              icon={<User className="h-3.5 w-3.5" />}
                              label={translate(zh, 'hud.ctx.autofill_profile')}
                              onClick={() => {
                                 hudIpc({ type: 'AUTOFILL_QUERY_PROFILES' });
                                 closeMenu();
                              }}
                           />
                        )}
                     </>
                  )}

                  {/* Selected Text Actions (non-editable) */}
                  {hasSel && !m.is_editable && (
                     <>
                        <div className="my-1 border-t border-(--fnx-hairline)" />
                        <MenuRow
                           icon={<Copy className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.copy')}
                           shortcut="Ctrl+C"
                           onClick={() =>
                              copyText(selText, 'hud.ctx.copied_text')
                           }
                        />
                        <MenuRow
                           icon={<Search className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.search_for', {
                              v0: selPreview,
                           })}
                           onClick={() => {
                              const u = resolveQuery(selText, config);
                              if (u) hudIpc({ type: 'NEW_TAB', url: u });
                              closeMenu();
                           }}
                        />
                        {customSelActions.map((act) => (
                           <MenuRow
                              key={act.id}
                              icon={<Sparkles className="h-3.5 w-3.5" />}
                              label={act.label}
                              onClick={() => {
                                 const u = act.url_template.replace(
                                    /\{selection\}|\{query\}/g,
                                    encodeURIComponent(selText),
                                 );
                                 hudIpc({ type: 'NEW_TAB', url: u });
                                 closeMenu();
                              }}
                           />
                        ))}
                     </>
                  )}

                  {/* Page Tools (external pages) */}
                  {!isInternalPage && (
                     <>
                        <div className="my-1 border-t border-(--fnx-hairline)" />
                        <MenuRow
                           icon={<Languages className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.translate_page')}
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'translate_page',
                                 payload: {},
                              });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<BookOpen className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.reader_mode')}
                           shortcut="Alt+R"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'toggle_reader',
                                 payload: {},
                              });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<Camera className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.screenshot')}
                           onClick={() => {
                              hudIpc({ type: 'CAPTURE_SCREENSHOT' });
                              closeMenu();
                           }}
                        />
                        <MenuRow
                           icon={<Printer className="h-3.5 w-3.5" />}
                           label={translate(zh, 'hud.ctx.print_pdf')}
                           shortcut="Ctrl+P"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'print_page',
                                 payload: {},
                              });
                              closeMenu();
                           }}
                        />
                        {!hiddenSet.has('block_element') && (
                           <MenuRow
                              icon={<ShieldOff className="h-3.5 w-3.5" />}
                              label={translate(zh, 'hud.ctx.block_element')}
                              onClick={() => {
                                 hudIpc({
                                    type: 'CONTENT_ACTION',
                                    action: 'start_element_picker',
                                    payload: {},
                                 });
                                 closeMenu();
                              }}
                           />
                        )}
                     </>
                  )}

                  {/* Source & Developer Tools */}
                  <div className="my-1 border-t border-(--fnx-hairline)" />
                  {!isInternalPage && (
                     <MenuRow
                        icon={<Code2 className="h-3.5 w-3.5" />}
                        label={translate(zh, 'hud.ctx.view_source')}
                        onClick={() => {
                           hudIpc({
                              type: 'NEW_TAB',
                              url: `view-source:${pageUrl}`,
                           });
                           closeMenu();
                        }}
                     />
                  )}
                  <MenuRow
                     icon={<Terminal className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.ctx.inspect')}
                     shortcut="F12"
                     onClick={() => {
                        hudIpc({
                           type: 'CONTENT_ACTION',
                           action: 'inspect_target',
                           payload: { tab_id: m.tab_id },
                        });
                        hudIpc({ type: 'OPEN_DEVTOOLS', force_open: true });
                        closeMenu();
                     }}
                  />
               </PopoverShell>
            );
         })()}

         {/* 9.6. Bookmark Item Context Menu */}
         {bmCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 260, bmCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 220, bmCtxMenu.x),
                  ),
               }}
               className="w-[216px] p-1.5"
            >
               <MenuRow
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_new_tab')}
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: bmCtxMenu.bookmark.url });
                     setBmCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Shield className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_inprivate')}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_WINDOW',
                        url: bmCtxMenu.bookmark.url,
                        incognito: true,
                     });
                     setBmCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Copy className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.copy_link')}
                  onClick={() => {
                     navigator.clipboard
                        ?.writeText(bmCtxMenu.bookmark.url)
                        .catch(() => {});
                     showToast(translate(zh, 'hud.ctx.copied_link'));
                     setBmCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.edit')}
                  onClick={() => {
                     setBmModal({ kind: 'edit', bookmark: bmCtxMenu.bookmark });
                     setBmCtxMenu(null);
                  }}
               />
               {bmCtxMenu.bookmark.folder?.trim() && (
                  <MenuRow
                     icon={<FolderOutput className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.move_out_of_folder')}
                     onClick={() => {
                        hudIpc({
                           type: 'SET_BOOKMARK_FOLDER',
                           url: bmCtxMenu.bookmark.url,
                           folder: '',
                        });
                        showToast(translate(zh, 'hud.bm.moved_to_bar'));
                        setBmCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  danger
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.delete')}
                  onClick={() => {
                     hudIpc({
                        type: 'REMOVE_BOOKMARK',
                        url: bmCtxMenu.bookmark.url,
                     });
                     setBmCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.6b. Bookmark Folder Context Menu */}
         {bmFolderCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 250, bmFolderCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 230, bmFolderCtxMenu.x),
                  ),
               }}
               className="w-[224px] p-1.5"
            >
               <MenuRow
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_open_all', {
                     v0: String(bmFolderCtxMenu.count),
                  })}
                  onClick={() => {
                     const items = (boot.bookmarks ?? []).filter(
                        (b) => b.folder?.trim() === bmFolderCtxMenu.folder,
                     );
                     items.forEach((b, idx) => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: b.url,
                           background: idx > 0,
                        });
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               {!isInternal && curUrl && (
                  <MenuRow
                     icon={<Plus className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.folder_add_current')}
                     onClick={() => {
                        hudIpc({
                           type: 'ADD_BOOKMARK',
                           title: activeTab?.title || curUrl,
                           url: curUrl,
                           folder: bmFolderCtxMenu.folder,
                        });
                        setBmFolderCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  icon={<Bookmark className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.add_bookmark')}
                  onClick={() => {
                     setBmModal({
                        kind: 'add',
                        initialFolder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_rename')}
                  onClick={() => {
                     setBmModal({
                        kind: 'rename_folder',
                        folder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<FolderOutput className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_ungroup')}
                  onClick={() => {
                     hudIpc({
                        type: 'RENAME_BOOKMARK_FOLDER',
                        old_name: bmFolderCtxMenu.folder,
                        new_name: '',
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <MenuRow
                  danger
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_delete')}
                  onClick={() => {
                     hudIpc({
                        type: 'DELETE_BOOKMARK_FOLDER',
                        folder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.6c. Bookmarks Bar Empty-Space Context Menu */}
         {bmBarCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 230, bmBarCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 230, bmBarCtxMenu.x),
                  ),
               }}
               className="w-[224px] p-1.5"
            >
               {!isInternal && curUrl && (
                  <MenuRow
                     icon={<Plus className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.add_current_page')}
                     onClick={() => {
                        hudIpc({
                           type: 'ADD_BOOKMARK',
                           title: activeTab?.title || curUrl,
                           url: curUrl,
                           folder: '',
                        });
                        setBmBarCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  icon={<Bookmark className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.add_bookmark')}
                  onClick={() => {
                     setBmModal({ kind: 'add' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<FolderPlus className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.new_folder')}
                  onClick={() => {
                     setBmModal({ kind: 'new_folder' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<FolderOpen className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_manager')}
                  shortcut="Ctrl+Shift+B"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<EyeOff className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.hide_bar')}
                  onClick={() => {
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        bookmarks_bar: 'hidden',
                     });
                     setBmBarCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.7. Unified Bookmark / Folder Modals */}
         {bmModal && (
            <div
               data-hud-region="overlay"
               data-hud-radius="14"
               onMouseDown={(e) => e.stopPropagation()}
               className="fnx-anim-pop fixed top-1/2 left-1/2 z-50 w-[390px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-(--r-lg) border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-4 text-(--fnx-fg) shadow-2xl"
            >
               {(bmModal.kind === 'edit' || bmModal.kind === 'add') && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="text-[13.5px] font-semibold">
                           {bmModal.kind === 'edit'
                              ? translate(zh, 'hud.bm.edit_title')
                              : translate(zh, 'hud.bm.add_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const cleanUrl = editBmUrl.trim();
                           if (!cleanUrl) return;
                           if (bmModal.kind === 'edit') {
                              hudIpc({
                                 type: 'EDIT_BOOKMARK',
                                 orig_url: bmModal.bookmark.url,
                                 title: editBmTitle.trim() || cleanUrl,
                                 url: cleanUrl,
                                 folder: editBmFolder.trim(),
                              });
                           } else {
                              hudIpc({
                                 type: 'ADD_BOOKMARK',
                                 title: editBmTitle.trim() || cleanUrl,
                                 url: cleanUrl,
                                 folder: editBmFolder.trim(),
                              });
                           }
                           setBmModal(null);
                        }}
                        className="space-y-2.5"
                     >
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_title')}
                           </label>
                           <Input
                              value={editBmTitle}
                              onChange={(e) => setEditBmTitle(e.target.value)}
                              autoFocus
                           />
                        </div>
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_url')}
                           </label>
                           <Input
                              value={editBmUrl}
                              onChange={(e) => setEditBmUrl(e.target.value)}
                              placeholder="https://example.com"
                              className="font-mono text-xs"
                           />
                        </div>
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_folder')}
                           </label>
                           <Input
                              value={editBmFolder}
                              onChange={(e) => setEditBmFolder(e.target.value)}
                              placeholder={translate(
                                 zh,
                                 'hud.bm.field_folder_placeholder',
                              )}
                           />
                        </div>
                        <div className="flex items-center justify-between pt-2">
                           {bmModal.kind === 'edit' ? (
                              <Button
                                 size="sm"
                                 variant="danger"
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'REMOVE_BOOKMARK',
                                       url: bmModal.bookmark.url,
                                    });
                                    setBmModal(null);
                                 }}
                              >
                                 {translate(zh, 'hud.bm.delete')}
                              </Button>
                           ) : (
                              <span />
                           )}
                           <div className="flex items-center gap-1.5">
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 type="button"
                                 onClick={() => setBmModal(null)}
                              >
                                 {translate(zh, 'hud.bm.cancel')}
                              </Button>
                              <Button size="sm" variant="primary" type="submit">
                                 {translate(zh, 'hud.popovers.save')}
                              </Button>
                           </div>
                        </div>
                     </form>
                  </>
               )}

               {bmModal.kind === 'group' && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                           <FolderPlus className="size-4 text-(--fnx-accent)" />
                           {translate(zh, 'hud.bm.group_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2">
                        {bmModal.bookmarks.map((b) => (
                           <span
                              key={b.url}
                              className="inline-flex max-w-[164px] items-center gap-1.5 rounded-(--r-sm) bg-(--fnx-panel) px-2 py-1 text-[11px] text-(--fnx-fg)"
                           >
                              <span className="flex size-3.5 shrink-0 items-center justify-center">
                                 <SiteEmblem
                                    url={b.url}
                                    title={b.title}
                                    size="sm"
                                    bare
                                 />
                              </span>
                              <span className="truncate">
                                 {b.title || formatHost(b.url)}
                              </span>
                           </span>
                        ))}
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const name = folderDraftName.trim();
                           if (!name) return;
                           hudIpc({
                              type: 'GROUP_BOOKMARKS',
                              urls: bmModal.bookmarks.map((b) => b.url),
                              folder: name,
                           });
                           setBmModal(null);
                        }}
                        className="space-y-3"
                     >
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.folder_name_label')}
                           </label>
                           <Input
                              value={folderDraftName}
                              onChange={(e) =>
                                 setFolderDraftName(e.target.value)
                              }
                              onFocus={(e) => e.currentTarget.select()}
                              placeholder={translate(
                                 zh,
                                 'hud.bm.folder_name_placeholder',
                              )}
                              autoFocus
                           />
                        </div>
                        <div className="flex justify-end gap-1.5">
                           <Button
                              size="sm"
                              variant="ghost"
                              type="button"
                              onClick={() => setBmModal(null)}
                           >
                              {translate(zh, 'hud.bm.cancel')}
                           </Button>
                           <Button
                              size="sm"
                              variant="primary"
                              type="submit"
                              disabled={!folderDraftName.trim()}
                           >
                              {translate(zh, 'hud.bm.create_folder')}
                           </Button>
                        </div>
                     </form>
                  </>
               )}

               {bmModal.kind === 'new_folder' && (() => {
                  const rootBms = (boot.bookmarks ?? []).filter(
                     (b) => !b.folder?.trim(),
                  );
                  const alreadySavedCur = (boot.bookmarks ?? []).some(
                     (b) => b.url === curUrl,
                  );
                  const canAddCur = Boolean(
                     !isInternal && curUrl && !alreadySavedCur,
                  );
                  const totalPicked =
                     selectedFolderUrls.length +
                     (canAddCur && includeActiveInFolder ? 1 : 0);
                  const toggleUrl = (u: string) =>
                     setSelectedFolderUrls((prev) =>
                        prev.includes(u)
                           ? prev.filter((x) => x !== u)
                           : [...prev, u],
                     );

                  return (
                     <>
                        <div className="mb-3 flex items-center justify-between">
                           <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                              <FolderPlus className="size-4 text-(--fnx-accent)" />
                              {translate(zh, 'hud.bm.new_folder_title')}
                           </span>
                           <button
                              type="button"
                              onClick={() => setBmModal(null)}
                              className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                           >
                              <X className="size-3.5" />
                           </button>
                        </div>
                        <form
                           onSubmit={(e) => {
                              e.preventDefault();
                              const name = folderDraftName.trim();
                              if (!name || totalPicked === 0) return;
                              if (selectedFolderUrls.length > 0) {
                                 hudIpc({
                                    type: 'GROUP_BOOKMARKS',
                                    urls: selectedFolderUrls,
                                    folder: name,
                                 });
                              }
                              if (canAddCur && includeActiveInFolder) {
                                 hudIpc({
                                    type: 'ADD_BOOKMARK',
                                    title: activeTab?.title || curUrl,
                                    url: curUrl,
                                    folder: name,
                                 });
                              }
                              setBmModal(null);
                           }}
                           className="space-y-3"
                        >
                           <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                                 {translate(zh, 'hud.bm.folder_name_label')}
                              </label>
                              <Input
                                 value={folderDraftName}
                                 onChange={(e) =>
                                    setFolderDraftName(e.target.value)
                                 }
                                 placeholder={translate(
                                    zh,
                                    'hud.bm.folder_name_placeholder',
                                 )}
                                 autoFocus
                              />
                           </div>
                           <div className="space-y-1.5">
                              <div className="text-[11px] font-medium text-(--fnx-secondary)">
                                 {translate(zh, 'hud.bm.pick_bookmarks_hint')}
                              </div>
                              <div className="max-h-44 space-y-1 overflow-y-auto rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-1.5">
                                 {canAddCur && (
                                    <button
                                       type="button"
                                       onClick={() =>
                                          setIncludeActiveInFolder((v) => !v)
                                       }
                                       className={`flex w-full cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-xs transition-colors ${
                                          includeActiveInFolder
                                             ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                             : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
                                       }`}
                                    >
                                       <span
                                          className={`flex size-3.5 shrink-0 items-center justify-center rounded border ${
                                             includeActiveInFolder
                                                ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                                : 'border-(--fnx-border-hover)'
                                          }`}
                                       >
                                          {includeActiveInFolder && (
                                             <Check className="size-2.5" />
                                          )}
                                       </span>
                                       <span className="min-w-0 flex-1 truncate">
                                          {translate(
                                             zh,
                                             'hud.bm.include_current_page',
                                             {
                                                v0:
                                                   activeTab?.title ||
                                                   formatHost(curUrl),
                                             },
                                          )}
                                       </span>
                                    </button>
                                 )}
                                 {rootBms.map((b) => {
                                    const picked = selectedFolderUrls.includes(
                                       b.url,
                                    );
                                    return (
                                       <button
                                          key={b.url}
                                          type="button"
                                          onClick={() => toggleUrl(b.url)}
                                          className={`flex w-full cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-xs transition-colors ${
                                             picked
                                                ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                                : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
                                          }`}
                                       >
                                          <span
                                             className={`flex size-3.5 shrink-0 items-center justify-center rounded border ${
                                                picked
                                                   ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                                   : 'border-(--fnx-border-hover)'
                                             }`}
                                          >
                                             {picked && (
                                                <Check className="size-2.5" />
                                             )}
                                          </span>
                                          <span className="flex size-3.5 shrink-0 items-center justify-center">
                                             <SiteEmblem
                                                url={b.url}
                                                title={b.title}
                                                size="sm"
                                                bare
                                             />
                                          </span>
                                          <span className="min-w-0 flex-1 truncate">
                                             {b.title || formatHost(b.url)}
                                          </span>
                                       </button>
                                    );
                                 })}
                                 {!canAddCur && rootBms.length === 0 && (
                                    <div className="px-2 py-3 text-center text-[11px] text-(--fnx-muted)">
                                       {translate(
                                          zh,
                                          'hud.bm.no_root_bookmarks',
                                       )}
                                    </div>
                                 )}
                              </div>
                           </div>
                           <div className="flex justify-end gap-1.5">
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 type="button"
                                 onClick={() => setBmModal(null)}
                              >
                                 {translate(zh, 'hud.bm.cancel')}
                              </Button>
                              <Button
                                 size="sm"
                                 variant="primary"
                                 type="submit"
                                 disabled={
                                    !folderDraftName.trim() || totalPicked === 0
                                 }
                              >
                                 {translate(zh, 'hud.bm.create_folder')}
                              </Button>
                           </div>
                        </form>
                     </>
                  );
               })()}

               {bmModal.kind === 'rename_folder' && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                           <Folder className="size-4 text-(--fnx-accent)" />
                           {translate(zh, 'hud.bm.rename_folder_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const nextName = folderDraftName.trim();
                           if (!nextName) return;
                           hudIpc({
                              type: 'RENAME_BOOKMARK_FOLDER',
                              old_name: bmModal.folder,
                              new_name: nextName,
                           });
                           setBmModal(null);
                        }}
                        className="space-y-3"
                     >
                        <Input
                           value={folderDraftName}
                           onChange={(e) => setFolderDraftName(e.target.value)}
                           onFocus={(e) => e.currentTarget.select()}
                           placeholder={translate(
                              zh,
                              'hud.bm.folder_name_placeholder',
                           )}
                           autoFocus
                        />
                        <div className="flex justify-end gap-1.5">
                           <Button
                              size="sm"
                              variant="ghost"
                              type="button"
                              onClick={() => setBmModal(null)}
                           >
                              {translate(zh, 'hud.bm.cancel')}
                           </Button>
                           <Button
                              size="sm"
                              variant="primary"
                              type="submit"
                              disabled={!folderDraftName.trim()}
                           >
                              {translate(zh, 'hud.popovers.save')}
                           </Button>
                        </div>
                     </form>
                  </>
               )}
            </div>
         )}

         {/* 10. Rich Hover Tab Preview Card (Passive — Side-mounted in Vertical mode) */}
         {hoverCard && !tabCtxMenu && !pageCtxMenu && !activePopover && (() => {
            const tab = hoverCard.tab;
            const info = tabPreviews[tab.id];
            const cardW = 276;
            const cardH = 248;
            const isSleeping = Boolean(
               tab.suspended || info?.suspended || info?.tier === 'sleeping',
            );
            const isLowRam = !isSleeping && info?.tier === 'low';
            const isHttps = tab.url.startsWith('https://');
            const isInternalTab =
               !tab.url || tab.url.startsWith('fynexo://');
            const isSplitPane = splitTabId > 0 && splitTabId === tab.id;
            const ramVal =
               info?.ram_mb != null
                  ? isSleeping
                     ? '0 MB'
                     : `~${Math.round(info.ram_mb)} MB`
                  : isSleeping
                    ? '0 MB'
                    : null;

            let posStyle: React.CSSProperties;
            let animCls = 'fnx-anim-pop';
            if (hoverCard.placement === 'right') {
               posStyle = {
                  left: Math.min(window.innerWidth - cardW - 10, hoverCard.x),
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - cardH - 10, hoverCard.y - 6),
                  ),
               };
               animCls = 'fnx-anim-slide-left';
            } else if (hoverCard.placement === 'left') {
               posStyle = {
                  left: Math.max(10, hoverCard.x - cardW),
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - cardH - 10, hoverCard.y - 6),
                  ),
               };
               animCls = 'fnx-anim-slide-right';
            } else if (hoverCard.placement === 'top') {
               posStyle = {
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - cardW - 10, hoverCard.x),
                  ),
                  bottom: Math.max(8, window.innerHeight - hoverCard.y),
               };
               animCls = 'fnx-anim-pop-up';
            } else {
               posStyle = {
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - cardW - 10, hoverCard.x),
                  ),
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - cardH - 10, hoverCard.y),
                  ),
               };
               animCls = 'fnx-anim-pop';
            }

            return (
               <div
                  data-hud-region="passive"
                  data-hud-radius="12"
                  style={{ ...posStyle, width: cardW }}
                  className={`${animCls} pointer-events-none fixed z-40 overflow-hidden rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) shadow-2xl`}
               >
                  {/* 16:9 Live / Cached Page Thumbnail */}
                  <div className="relative h-[142px] w-full overflow-hidden border-b border-(--fnx-hairline) bg-(--fnx-bg)">
                     {info?.image_data_url ? (
                        <img
                           src={info.image_data_url}
                           alt=""
                           className={`h-full w-full object-cover object-top transition-opacity ${
                              isSleeping ? 'opacity-50 grayscale-[35%]' : ''
                           }`}
                        />
                     ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-(--fnx-surface)/85 to-(--fnx-bg) px-4">
                           <div className="flex size-10 items-center justify-center rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-panel) shadow-xs">
                              <SiteEmblem
                                 url={tab.url}
                                 title={tab.title}
                                 incognito={Boolean(
                                    tab.private_ephemeral || config.incognito,
                                 )}
                                 size="md"
                                 bare
                              />
                           </div>
                           <span className="max-w-full truncate font-mono text-[10.5px] text-(--fnx-muted)">
                              {formatHost(tab.url) ||
                                 translate(zh, 'hud.hover.no_preview')}
                           </span>
                        </div>
                     )}

                     {/* Subtle bottom sheen + status pill overlay */}
                     <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/35 to-transparent" />
                     {isSleeping && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border border-(--fnx-success)/35 bg-(--fnx-panel)/90 px-2 py-0.5 text-[10px] font-medium text-(--fnx-success) backdrop-blur-xs">
                           <Moon className="size-2.5" />
                           {translate(zh, 'hud.hover.sleeping')}
                        </span>
                     )}
                     {tab.private_ephemeral && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-(--fnx-accent)/40 bg-(--fnx-panel)/90 px-2 py-0.5 text-[10px] font-medium text-(--fnx-accent)">
                           {translate(zh, 'hud.hover.inprivate')}
                        </span>
                     )}
                  </div>

                  {/* Title + URL */}
                  <div className="px-3 py-2.5">
                     <div className="flex items-center gap-2">
                        <span className="flex size-4 shrink-0 items-center justify-center">
                           <SiteEmblem
                              url={tab.url}
                              title={tab.title}
                              incognito={Boolean(
                                 tab.private_ephemeral || config.incognito,
                              )}
                              size="sm"
                              bare
                           />
                        </span>
                        <div className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-(--fnx-fg)">
                           {tab.title || formatHost(tab.url)}
                        </div>
                     </div>
                     <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-(--fnx-muted)">
                        {isInternalTab ? (
                           <Sparkles className="size-2.5 shrink-0 text-(--fnx-accent)" />
                        ) : isHttps ? (
                           <Lock className="size-2.5 shrink-0 text-(--fnx-success)" />
                        ) : (
                           <Globe className="size-2.5 shrink-0" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-mono">
                           {formatHost(tab.url) || tab.url}
                        </span>
                     </div>
                  </div>

                  {/* Footer Telemetry Strip: RAM + Memory Tier + Media/Pin Badges */}
                  <div className="flex items-center justify-between gap-2 border-t border-(--fnx-hairline) bg-(--fnx-surface)/55 px-3 py-1.5 text-[11px]">
                     <div className="flex items-center gap-2">
                        <span
                           className={`inline-flex items-center gap-1 font-mono font-medium tabular-nums ${
                              isSleeping
                                 ? 'text-(--fnx-success)'
                                 : 'text-(--fnx-secondary)'
                           }`}
                        >
                           <Cpu className="size-3 shrink-0 opacity-80" />
                           {ramVal ?? '…'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-(--fnx-muted)">
                           <span
                              className={`size-1.5 rounded-full ${
                                 isSleeping
                                    ? 'bg-(--fnx-success)'
                                    : isLowRam
                                      ? 'bg-[#fbbf24]'
                                      : 'bg-(--fnx-accent)'
                              }`}
                           />
                           {isSleeping
                              ? translate(zh, 'hud.hover.sleeping')
                              : isLowRam
                                ? translate(zh, 'hud.hover.low_ram')
                                : info?.tier === 'hot'
                                  ? translate(zh, 'hud.hover.warm')
                                  : translate(zh, 'hud.hover.active')}
                        </span>
                     </div>

                     <div className="flex items-center gap-1.5 text-[10.5px] text-(--fnx-muted)">
                        {tab.playing_audio && !tab.muted && (
                           <span className="inline-flex items-center gap-0.5 text-(--fnx-accent)">
                              <Volume2 className="size-3" />
                           </span>
                        )}
                        {tab.muted && (
                           <span className="inline-flex items-center gap-0.5">
                              <VolumeX className="size-3" />
                           </span>
                        )}
                        {tab.pinned && <Pin className="size-3" />}
                        {isSplitPane && (
                           <span className="rounded bg-(--fnx-accent-bg) px-1 font-mono text-[9.5px] text-(--fnx-accent)">
                              2
                           </span>
                        )}
                     </div>
                  </div>
               </div>
            );
         })()}

         {/* 11–13. Stacked Floating HUD Cards (never overlap each other) */}
         {((vaultMatches && vaultList.length > 0) ||
            (autofillProfiles && autofillProfiles.length > 0) ||
            Boolean(vaultSavePrompt) ||
            Boolean(popupBlocked)) && (
            <div
               style={{
                  ...(dockBottom
                     ? { bottom: edgePx + 8 }
                     : { top: edgePx + 8 }),
                  right: 16,
               }}
               className="pointer-events-none fixed z-50 flex flex-col items-end gap-2"
            >
               {/* 11. Floating Vault Autofill Matches Card */}
               {vaultMatches && vaultList.length > 0 && (
                  <div
                     data-hud-region="passive"
                     data-hud-radius="12"
                     className={`pointer-events-auto w-[280px] rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-3 shadow-2xl ${dockBottom ? 'fnx-anim-pop-up' : 'fnx-anim-pop'}`}
                  >
                     <div className="mb-2 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
                           <KeyRound className="size-3 text-(--fnx-accent)" />
                           {translate(zh, 'hud.popovers.autofill_saved_login')}
                        </span>
                        <button
                           type="button"
                           onClick={clearVaultMatches}
                           className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3" />
                        </button>
                     </div>
                     <div className="space-y-1">
                        {vaultList.map((entry) => (
                           <button
                              key={entry.id}
                              type="button"
                              onClick={() => {
                                 hudIpc({ type: 'VAULT_FILL_ENTRY', id: entry.id });
                                 clearVaultMatches();
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) bg-(--fnx-surface) px-2.5 py-1.5 text-left hover:bg-(--fnx-hover)"
                           >
                              <User className="size-3 text-(--fnx-muted)" />
                              <div className="min-w-0 flex-1">
                                 <div className="truncate text-[12px] font-medium">
                                    {entry.username ||
                                       entry.title ||
                                       entry.host ||
                                       entry.origin}
                                 </div>
                              </div>
                           </button>
                        ))}
                     </div>
                  </div>
               )}

               {/* 11.5. Floating Personal Info / Address Autofill Card */}
               {autofillProfiles && autofillProfiles.length > 0 && (
                  <div
                     data-hud-region="passive"
                     data-hud-radius="12"
                     className={`pointer-events-auto w-[290px] rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-3 shadow-2xl ${dockBottom ? 'fnx-anim-pop-up' : 'fnx-anim-pop'}`}
                  >
                     <div className="mb-2 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
                           <User className="size-3.5 text-(--fnx-accent)" />
                           {translate(zh, 'hud.popovers.autofill_profile_title')}
                        </span>
                        <button
                           type="button"
                           onClick={clearAutofillProfiles}
                           className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3" />
                        </button>
                     </div>
                     <div className="space-y-1">
                        {autofillProfiles.map((pf) => (
                           <button
                              key={pf.id}
                              type="button"
                              onClick={() => {
                                 hudIpc({ type: 'AUTOFILL_FILL_PROFILE', id: pf.id });
                                 clearAutofillProfiles();
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) bg-(--fnx-surface) px-2.5 py-1.5 text-left transition-colors hover:bg-(--fnx-hover)"
                           >
                              <User className="size-3.5 shrink-0 text-(--fnx-muted)" />
                              <div className="min-w-0 flex-1">
                                 <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                    {pf.label || pf.full_name}
                                 </div>
                                 {(pf.full_name || pf.email) && (
                                    <div className="truncate text-[10.5px] text-(--fnx-muted)">
                                       {[pf.full_name, pf.email]
                                          .filter(Boolean)
                                          .join(' · ')}
                                    </div>
                                 )}
                              </div>
                           </button>
                        ))}
                     </div>
                  </div>
               )}

               {/* 12. Floating Vault Save Prompt Card */}
               {vaultSavePrompt && (
                  <div
                     data-hud-region="passive"
                     data-hud-radius="12"
                     className={`pointer-events-auto w-[300px] rounded-(--r-lg) border border-(--fnx-accent)/50 bg-(--fnx-panel) p-3.5 shadow-2xl ${dockBottom ? 'fnx-anim-pop-up' : 'fnx-anim-pop'}`}
                  >
                     <div className="mb-1 text-[13px] font-semibold">
                        {vaultSavePrompt.is_update
                           ? translate(zh, 'hud.popovers.update_saved_password')
                           : translate(zh, 'hud.popovers.save_login_to_vault')}
                     </div>
                     <div className="mb-3 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                        {vaultSavePrompt.username} · {vaultSavePrompt.origin}
                     </div>
                     <div className="flex justify-end gap-1.5">
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => {
                              hudIpc({
                                 type: 'VAULT_SAVE_DECISION',
                                 decision: 'never',
                                 origin: vaultSavePrompt.origin,
                              });
                              clearVaultSavePrompt();
                           }}
                        >
                           {translate(zh, 'hud.popovers.never')}
                        </Button>
                        <Button size="sm" onClick={clearVaultSavePrompt}>
                           {translate(zh, 'hud.popovers.not_now')}
                        </Button>
                        <Button
                           size="sm"
                           variant="primary"
                           onClick={() => {
                              hudIpc({
                                 type: 'VAULT_SAVE_DECISION',
                                 decision: 'save',
                                 origin: vaultSavePrompt.origin,
                                 username: vaultSavePrompt.username,
                                 password: vaultSavePrompt.password,
                                 title: vaultSavePrompt.title,
                              });
                              clearVaultSavePrompt();
                           }}
                        >
                           {translate(zh, 'hud.popovers.save')}
                        </Button>
                     </div>
                  </div>
               )}

               {/* 13. Popup Blocked Floating Pill */}
               {popupBlocked && (
                  <div
                     data-hud-region="passive"
                     data-hud-radius="12"
                     className={`pointer-events-auto w-[310px] rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-3 shadow-2xl ${dockBottom ? 'fnx-anim-pop-up' : 'fnx-anim-pop'}`}
                  >
                     <div className="mb-1 flex items-center justify-between">
                        <span className="text-[12.5px] font-semibold">
                           {translate(zh, 'hud.popovers.popup_blocked')}
                        </span>
                        <button
                           type="button"
                           onClick={clearPopupBlocked}
                           className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3" />
                        </button>
                     </div>
                     <div className="mb-2.5 truncate font-mono text-[11px] text-(--fnx-muted)">
                        {popupBlocked.target_url || popupBlocked.source_host}
                     </div>
                     <div className="flex justify-end gap-1.5">
                        {popupBlocked.target_url && (
                           <Button
                              size="sm"
                              onClick={() => {
                                 hudIpc({
                                    type: 'SHIELD_ALLOW_POPUP_ONCE',
                                    url: popupBlocked.target_url,
                                 });
                                 clearPopupBlocked();
                              }}
                           >
                              {translate(zh, 'hud.popovers.open_once')}
                           </Button>
                        )}
                        {popupBlocked.source_host && (
                           <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                 hudIpc({
                                    type: 'SHIELD_TRUST_POPUP_SITE',
                                    host: popupBlocked.source_host,
                                 });
                                 clearPopupBlocked();
                              }}
                           >
                              {translate(zh, 'hud.popovers.always_allow')}
                           </Button>
                        )}
                     </div>
                  </div>
               )}
            </div>
         )}
      </>
   );
};
