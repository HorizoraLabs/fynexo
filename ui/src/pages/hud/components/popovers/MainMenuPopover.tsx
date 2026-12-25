import React, { useEffect } from 'react';
import {
   Activity,
   Bookmark,
   BookOpen,
   Camera,
   ChevronRight,
   Code2,
   Columns2,
   Download,
   ExternalLink,
   FileText,
   History,
   KeyRound,
   Languages,
   Minus,
   MonitorSmartphone,
   Moon,
   NotebookPen,
   Plus,
   Puzzle,
   RotateCcw,
   Search,
   Settings,
   Shield,
   Sliders,
   Trash2,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { CONTAINERS } from '../../containers';
import { hudIpc, resolveEffectiveZoom, useHud } from '../../HudContext';
import {
   clampPopoverRight,
   FlyoutSubmenu,
   MenuDivider,
   MenuRow,
   PopoverShell,
   useFlyoutGroup,
} from './PopoverShared';

export const MainMenuPopover: React.FC<{
   vAnchor: React.CSSProperties;
}> = ({ vAnchor }) => {
   const {
      boot,
      config,
      tabsState,
      activeTab,
      zh,
      activePopover,
      setActivePopover,
      popoverAnchorRight,
      setActiveModal,
      responsiveState,
   } = useHud();

   const flyout = useFlyoutGroup<'recently_closed' | 'more_tools'>();

   useEffect(() => {
      if (activePopover !== 'main_menu') {
         flyout.closeAll();
      }
   }, [activePopover, flyout.closeAll]);

   if (activePopover !== 'main_menu') return null;

   const curUrl = activeTab?.url || '';
   const isInternal = !curUrl || curUrl.startsWith('fynexo://');
   const zoomInfo = resolveEffectiveZoom(config, curUrl);
   const zoomPct = zoomInfo.pct;
   const defaultZoom =
      Number(config.default_zoom) > 0 ? Number(config.default_zoom) : 1.0;
   const closedTabs = tabsState.closed_tabs ?? [];
   const kb = boot.keybinds ?? {};
   const close = () => {
      flyout.closeAll();
      setActivePopover(null);
   };
   const onMainItemHover = () => {
      if (flyout.openId !== null) flyout.scheduleClose();
   };

   return (
      <>
         <PopoverShell
            style={{
               ...vAnchor,
               left: clampPopoverRight(popoverAnchorRight, 288, 8),
            }}
            className="w-[288px] max-h-[calc(100vh-40px)] overflow-y-auto p-1.5"
         >
            <MenuRow
               icon={<Plus className="size-3.5" />}
               label={translate(zh, 'hud.popovers.new_tab')}
               shortcut={kb.new_tab || 'Ctrl+T'}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({ type: 'NEW_TAB' });
                  close();
               }}
            />
            <MenuRow
               icon={<ExternalLink className="size-3.5" />}
               label={translate(zh, 'hud.popovers.new_window')}
               shortcut={kb.new_window || 'Ctrl+N'}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({ type: 'NEW_WINDOW', incognito: false });
                  close();
               }}
            />
            <MenuRow
               icon={<Shield className="size-3.5" />}
               label={translate(zh, 'hud.popovers.new_inprivate_window')}
               shortcut={kb.new_incognito_window || 'Ctrl+Shift+N'}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({ type: 'NEW_WINDOW', incognito: true });
                  close();
               }}
            />

            <MenuDivider />

            {/* Zoom stepper row */}
            <div
               onMouseEnter={onMainItemHover}
               className="flex items-center justify-between px-2.5 py-1 text-[12.5px]"
            >
               <span className="flex items-center gap-1.5 font-medium text-(--fnx-secondary)">
                  <span>{translate(zh, 'hud.popovers.zoom')}</span>
                  {zoomInfo.isOverride && (
                     <span className="rounded bg-(--fnx-accent-bg) px-1 py-px font-mono text-[9.5px] text-(--fnx-accent-text)">
                        {translate(zh, 'hud.zoom.site_badge')}
                     </span>
                  )}
               </span>
               <div className="flex items-center gap-1">
                  <button
                     type="button"
                     aria-label="Zoom out"
                     onClick={() => hudIpc({ type: 'SET_ZOOM', delta: -0.1 })}
                     className="flex size-6 cursor-pointer items-center justify-center rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-elevated) hover:text-(--fnx-fg)"
                  >
                     <Minus className="size-3" />
                  </button>
                  <button
                     type="button"
                     title={translate(zh, 'hud.zoom.reset')}
                     onClick={() =>
                        hudIpc({ type: 'SET_ZOOM', zoom: defaultZoom })
                     }
                     className="min-w-11 cursor-pointer rounded-md px-1.5 py-1 font-mono text-[11px] font-medium tabular-nums text-(--fnx-fg) transition-colors hover:bg-(--fnx-elevated)"
                  >
                     {zoomPct}%
                  </button>
                  <button
                     type="button"
                     aria-label="Zoom in"
                     onClick={() => hudIpc({ type: 'SET_ZOOM', delta: 0.1 })}
                     className="flex size-6 cursor-pointer items-center justify-center rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-elevated) hover:text-(--fnx-fg)"
                  >
                     <Plus className="size-3" />
                  </button>
               </div>
            </div>

            <MenuDivider />

            <MenuRow
               icon={<History className="size-3.5" />}
               label={translate(zh, 'hud.popovers.history')}
               shortcut="Ctrl+H"
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  flyout.closeAll();
                  setActivePopover('history_hub');
               }}
            />
            {closedTabs.length > 0 && (
               <MenuRow
                  icon={<RotateCcw className="size-3.5" />}
                  label={translate(zh, 'hud.popovers.recently_closed')}
                  active={flyout.openId === 'recently_closed'}
                  onMouseEnter={(e) =>
                     flyout.scheduleOpen('recently_closed', e.currentTarget)
                  }
                  onMouseLeave={flyout.scheduleClose}
                  onClick={(e) =>
                     flyout.toggle('recently_closed', e.currentTarget)
                  }
                  rightSlot={
                     <span className="flex items-center gap-1.5">
                        <span className="rounded bg-(--fnx-surface) px-1.5 py-px font-mono text-[10px] text-(--fnx-muted)">
                           {closedTabs.length}
                        </span>
                        <ChevronRight className="size-3.5 shrink-0 text-(--fnx-muted)" />
                     </span>
                  }
               />
            )}
            <MenuRow
               icon={<Bookmark className="size-3.5" />}
               label={translate(zh, 'hud.popovers.bookmarks_reading')}
               shortcut="Ctrl+Shift+O"
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  flyout.closeAll();
                  setActivePopover('bookmarks_hub');
               }}
            />
            <MenuRow
               icon={<Download className="size-3.5" />}
               label={translate(zh, 'hud.popovers.downloads')}
               shortcut="Ctrl+J"
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  flyout.closeAll();
                  setActivePopover('downloads');
               }}
            />
            <MenuRow
               icon={<NotebookPen className="size-3.5" />}
               label={translate(zh, 'hud.side.notes')}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  flyout.closeAll();
                  setActivePopover('notes_hub');
               }}
            />

            <MenuDivider />

            <MenuRow
               icon={<Search className="size-3.5" />}
               label={translate(zh, 'hud.popovers.find_in_page')}
               shortcut={kb.find_in_page || 'Ctrl+F'}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({ type: 'CONTENT_ACTION', action: 'open_find' });
                  close();
               }}
            />
            <MenuRow
               icon={<Languages className="size-3.5" />}
               label={translate(zh, 'hud.popovers.translate_page')}
               disabled={isInternal}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'toggle_translate',
                  });
                  close();
               }}
            />
            <MenuRow
               icon={<Moon className="size-3.5" />}
               label={translate(zh, 'hud.popovers.smart_force_dark')}
               shortcut={kb.force_dark || 'Alt+Shift+D'}
               active={Boolean(config.force_dark)}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({
                     type: 'PATCH_HUD_PREFS',
                     force_dark: !config.force_dark,
                  });
                  close();
               }}
            />

            <MenuDivider />

            <MenuRow
               icon={<Sliders className="size-3.5" />}
               label={translate(zh, 'hud.popovers.more_tools')}
               active={flyout.openId === 'more_tools'}
               onMouseEnter={(e) =>
                  flyout.scheduleOpen('more_tools', e.currentTarget)
               }
               onMouseLeave={flyout.scheduleClose}
               onClick={(e) => flyout.toggle('more_tools', e.currentTarget)}
               rightSlot={
                  <ChevronRight className="size-3.5 shrink-0 text-(--fnx-muted)" />
               }
            />

            <MenuDivider />

            <MenuRow
               icon={<Settings className="size-3.5" />}
               label={translate(zh, 'hud.popovers.preferences')}
               shortcut={kb.preferences || 'Ctrl+,'}
               onMouseEnter={onMainItemHover}
               onClick={() => {
                  hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
                  close();
               }}
            />
         </PopoverShell>

         {/* Flyout 1: Recently Closed Tabs */}
         <FlyoutSubmenu
            open={flyout.openId === 'recently_closed' && closedTabs.length > 0}
            anchorEl={flyout.anchorEl}
            width={276}
            preferSide="left"
            onMouseEnter={flyout.cancelClose}
            onMouseLeave={flyout.scheduleClose}
         >
            <div className="space-y-0.5">
               {closedTabs.slice(0, 8).map((ct, idx) => (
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
                     className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-[7px] text-left text-[12.5px] font-medium text-(--fnx-fg) transition-colors hover:bg-(--fnx-elevated)"
                  >
                     <span className="flex size-4 shrink-0 items-center justify-center">
                        <SiteEmblem
                           url={ct.url}
                           title={ct.title}
                           size="sm"
                           bare
                        />
                     </span>
                     <span className="min-w-0 flex-1 truncate">
                        {ct.title || formatHost(ct.url) || ct.url}
                     </span>
                     {idx === 0 && (
                        <kbd className="shrink-0 font-mono text-[10.5px] font-normal text-(--fnx-muted)">
                           Ctrl+Shift+T
                        </kbd>
                     )}
                  </button>
               ))}
            </div>
         </FlyoutSubmenu>

         {/* Flyout 2: More Tools (compact, everyday & developer utilities) */}
         <FlyoutSubmenu
            open={flyout.openId === 'more_tools'}
            anchorEl={flyout.anchorEl}
            width={268}
            preferSide="left"
            onMouseEnter={flyout.cancelClose}
            onMouseLeave={flyout.scheduleClose}
         >
            <MenuRow
               icon={<Columns2 className="size-3.5" />}
               label={translate(zh, 'hud.popovers.toggle_split_view')}
               shortcut="Ctrl+\\"
               onClick={() => {
                  hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                  close();
               }}
            />
            <MenuRow
               icon={<BookOpen className="size-3.5" />}
               label={translate(zh, 'hud.popovers.toggle_reader_mode')}
               shortcut={kb.reader_mode || 'Alt+R'}
               disabled={isInternal}
               onClick={() => {
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'toggle_reader',
                  });
                  close();
               }}
            />
            <MenuRow
               icon={<Camera className="size-3.5" />}
               label={translate(zh, 'hud.popovers.full_page_screenshot')}
               disabled={isInternal}
               onClick={() => {
                  hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' });
                  close();
               }}
            />
            <MenuRow
               icon={<FileText className="size-3.5" />}
               label={translate(zh, 'hud.popovers.save_page_as_pdf')}
               shortcut="Ctrl+S"
               disabled={isInternal}
               onClick={() => {
                  hudIpc({ type: 'SAVE_PAGE_PDF' });
                  close();
               }}
            />
            <MenuRow
               icon={<ExternalLink className="size-3.5" />}
               label={translate(zh, 'hud.popovers.share_copy_link_card')}
               onClick={() => {
                  close();
                  setActiveModal('qr_code');
               }}
            />

            <MenuDivider />

            <div className="px-2.5 py-1">
               <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                  {translate(zh, 'hud.containers.new_container_tab')}
               </div>
               <div className="grid grid-cols-2 gap-1">
                  {CONTAINERS.map((c) => (
                     <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                           hudIpc({
                              type: 'NEW_CONTAINER_TAB',
                              container: c.id,
                           });
                           close();
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-1 text-[11px] text-(--fnx-secondary) transition-colors hover:border-(--fnx-accent)/50 hover:text-(--fnx-fg)"
                     >
                        <span
                           className="inline-block size-2 shrink-0 rounded-full"
                           style={{ background: c.color }}
                        />
                        <span className="truncate">
                           {translate(zh, c.labelKey)}
                        </span>
                     </button>
                  ))}
               </div>
            </div>

            <MenuDivider />

            <MenuRow
               icon={<KeyRound className="size-3.5" />}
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
               icon={<Puzzle className="size-3.5" />}
               label={translate(zh, 'hud.popovers.extensions')}
               onClick={() => {
                  hudIpc({
                     type: 'NEW_TAB',
                     url: 'fynexo://settings#sec-extensions',
                  });
                  close();
               }}
            />
            <MenuRow
               icon={<Activity className="size-3.5" />}
               label={translate(zh, 'hud.popovers.task_manager_ram')}
               onClick={() => {
                  flyout.closeAll();
                  hudIpc({ type: 'GET_RESOURCE_USAGE' });
                  setActivePopover('taskmgr');
               }}
            />
            <MenuRow
               icon={<Trash2 className="size-3.5" />}
               label={translate(zh, 'hud.popovers.clear_browsing_data')}
               onClick={() => {
                  close();
                  setActiveModal('clear_data');
               }}
            />
            <MenuRow
               icon={<Code2 className="size-3.5" />}
               label={translate(zh, 'hud.popovers.developer_tools')}
               shortcut={kb.devtools || 'F12'}
               onClick={() => {
                  hudIpc({ type: 'OPEN_DEVTOOLS' });
                  close();
               }}
            />
            <MenuRow
               icon={<MonitorSmartphone className="size-3.5" />}
               label={translate(zh, 'hud.popovers.responsive_mode')}
               shortcut="Ctrl+Shift+M"
               active={responsiveState.active}
               onClick={() => {
                  hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' });
                  close();
               }}
            />

            {(boot.profiles ?? []).length > 1 && (
               <>
                  <MenuDivider />
                  <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                     {translate(zh, 'hud.popovers.profiles')}
                  </div>
                  {(boot.profiles ?? []).map((prof) => {
                     const isCur =
                        prof.id === (boot.active_profile_id || 'default');
                     return (
                        <MenuRow
                           key={prof.id}
                           icon={
                              <span
                                 className="inline-block h-2.5 w-2.5 rounded-full"
                                 style={{
                                    background:
                                       prof.avatar_color || 'var(--fnx-accent)',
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
         </FlyoutSubmenu>
      </>
   );
};
