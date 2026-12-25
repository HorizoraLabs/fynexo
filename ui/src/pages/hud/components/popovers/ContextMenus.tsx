import React, { useEffect } from 'react';
import {
   ArrowLeft,
   ArrowRight,
   Bookmark,
   BookOpen,
   Camera,
   CheckSquare,
   ChevronRight,
   ClipboardCopy,
   ClipboardPaste,
   Code2,
   Columns2,
   Copy,
   Download,
   ExternalLink,
   Eye,
   FileCode2,
   Image,
   Languages,
   Layers,
   Moon,
   PictureInPicture2,
   Pin,
   Plus,
   Printer,
   Repeat,
   RotateCcw,
   RotateCw,
   Scissors,
   Search,
   Shield,
   ShieldOff,
   SlidersHorizontal,
   Sparkles,
   User,
   Volume2,
   VolumeX,
   Wrench,
   X,
} from 'lucide-react';
import { resolveQuery } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { CONTAINERS } from '../../containers';
import { hudIpc, useHud } from '../../HudContext';
import {
   FlyoutSubmenu,
   MenuDivider,
   MenuRow,
   PopoverShell,
   useFlyoutGroup,
} from './PopoverShared';

export const ContextMenus: React.FC = () => {
   const {
      config,
      tabsState,
      activeTab,
      zh,
      canBack,
      canForward,
      tabCtxMenu,
      setTabCtxMenu,
      pageCtxMenu,
      setPageCtxMenu,
      splitTabId,
      splitGroupTabs,
      autoReloadMap,
      otherWindows,
      selectedTabIds,
      clearTabSelection,
      showToast,
   } = useHud();

   const tabFlyout = useFlyoutGroup<'more_options'>();
   const pageFlyout = useFlyoutGroup<'page_tools'>();

   useEffect(() => {
      tabFlyout.closeAll();
   }, [tabCtxMenu, tabFlyout.closeAll]);

   useEffect(() => {
      pageFlyout.closeAll();
   }, [pageCtxMenu, pageFlyout.closeAll]);

   const curUrl = activeTab?.url || '';
   const closedTabs = tabsState.closed_tabs ?? [];

   return (
      <>
         {/* 9. Tab Context Menu */}
         {tabCtxMenu &&
            (() => {
               const tab = tabCtxMenu.tab;
               const closeTabMenu = () => setTabCtxMenu(null);
               const isBatch =
                  selectedTabIds.length > 1 && selectedTabIds.includes(tab.id);
               const batchIds = isBatch ? selectedTabIds : [];
               const batchTabs = isBatch
                  ? tabsState.tabs.filter((t) => batchIds.includes(t.id))
                  : [];
               const allBatchPinned =
                  batchTabs.length > 0 && batchTabs.every((t) => t.pinned);
               const allBatchMuted =
                  batchTabs.length > 0 && batchTabs.every((t) => t.muted);
               const canSleep =
                  tab.id !== tabsState.active_id &&
                  !tab.suspended &&
                  splitTabId !== tab.id &&
                  !splitGroupTabs.includes(tab.id);
               const hasOtherTabs = tabsState.tabs.length > 1;
               const hasRightTabs =
                  tabsState.tabs.findIndex((t) => t.id === tab.id) <
                  tabsState.tabs.length - 1;
               const canReopen = closedTabs.length > 0;
               const menuW = 248;
               const estH = 380;
               const cappedH = Math.min(
                  estH,
                  Math.max(200, window.innerHeight - 16),
               );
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
                           Math.min(window.innerWidth - menuW - 8, tabCtxMenu.x),
                        ),
                        width: menuW,
                        maxHeight: maxH,
                     }}
                     className="overflow-y-auto p-1.5"
                  >
                     {isBatch && (
                        <>
                           <div className="flex items-center justify-between px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-accent-text) uppercase">
                              <span>
                                 {zh
                                    ? `已选中 ${batchIds.length} 个标签页`
                                    : `${batchIds.length} Tabs Selected`}
                              </span>
                              <button
                                 type="button"
                                 onClick={() => clearTabSelection()}
                                 className="cursor-pointer font-normal normal-case text-(--fnx-muted) hover:text-(--fnx-fg)"
                              >
                                 {zh ? '取消' : 'Clear'}
                              </button>
                           </div>
                           <MenuRow
                              icon={<Pin className="size-3.5" />}
                              label={
                                 allBatchPinned
                                    ? zh
                                       ? `取消固定 ${batchIds.length} 个标签`
                                       : `Unpin ${batchIds.length} tabs`
                                    : zh
                                      ? `固定 ${batchIds.length} 个标签`
                                      : `Pin ${batchIds.length} tabs`
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: batchIds,
                                    action: allBatchPinned ? 'unpin' : 'pin',
                                 });
                                 clearTabSelection();
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={
                                 allBatchMuted ? (
                                    <Volume2 className="size-3.5" />
                                 ) : (
                                    <VolumeX className="size-3.5" />
                                 )
                              }
                              label={
                                 allBatchMuted
                                    ? zh
                                       ? `取消静音 ${batchIds.length} 个标签`
                                       : `Unmute ${batchIds.length} tabs`
                                    : zh
                                      ? `静音 ${batchIds.length} 个标签`
                                      : `Mute ${batchIds.length} tabs`
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: batchIds,
                                    action: allBatchMuted ? 'unmute' : 'mute',
                                 });
                                 clearTabSelection();
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<Layers className="size-3.5" />}
                              label={
                                 zh
                                    ? `将 ${batchIds.length} 个标签加入新分组`
                                    : `Group ${batchIds.length} tabs`
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: batchIds,
                                    action: 'group',
                                    group_name: zh ? '分组' : 'Group',
                                    group_color: 'blue',
                                 });
                                 clearTabSelection();
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<Bookmark className="size-3.5" />}
                              label={
                                 zh
                                    ? `收藏选中的 ${batchIds.length} 个标签`
                                    : `Bookmark ${batchIds.length} tabs`
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: batchIds,
                                    action: 'bookmark',
                                 });
                                 clearTabSelection();
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<X className="size-3.5" />}
                              label={
                                 zh
                                    ? `关闭选中的 ${batchIds.length} 个标签`
                                    : `Close ${batchIds.length} tabs`
                              }
                              danger
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: batchIds,
                                    action: 'close',
                                 });
                                 clearTabSelection();
                                 closeTabMenu();
                              }}
                           />
                           <MenuDivider />
                        </>
                     )}
                     <MenuRow
                        icon={<Plus className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.new_tab_to_right')}
                        onClick={() => {
                           hudIpc({ type: 'NEW_TAB' });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<Copy className="size-3.5" />}
                        label={translate(zh, 'hud.popovers.duplicate_tab')}
                        onClick={() => {
                           hudIpc({ type: 'DUPLICATE_TAB', id: tab.id });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<Pin className="size-3.5" />}
                        label={
                           tab.pinned
                              ? translate(zh, 'hud.popovers.unpin_tab')
                              : translate(zh, 'hud.popovers.pin_tab')
                        }
                        onClick={() => {
                           hudIpc({ type: 'TOGGLE_PIN_TAB', id: tab.id });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<Columns2 className="size-3.5" />}
                        label={
                           splitGroupTabs.includes(tab.id)
                              ? translate(zh, 'hud.ctx.remove_from_split')
                              : splitGroupTabs.length >= 2
                                ? translate(zh, 'hud.ctx.add_to_split')
                                : translate(zh, 'hud.ctx.open_in_split_view')
                        }
                        shortcut="Ctrl+\"
                        active={
                           splitGroupTabs.includes(tab.id) ||
                           (splitTabId > 0 && splitTabId === tab.id)
                        }
                        onClick={() => {
                           if (splitGroupTabs.includes(tab.id)) {
                              hudIpc({
                                 type: 'REMOVE_SPLIT_TAB',
                                 tab_id: tab.id,
                              });
                           } else if (tab.id !== tabsState.active_id) {
                              hudIpc({
                                 type: 'TOGGLE_SPLIT_VIEW',
                                 tab_id: tab.id,
                              });
                           } else {
                              hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                           }
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={
                           tab.muted ? (
                              <Volume2 className="size-3.5" />
                           ) : (
                              <VolumeX className="size-3.5" />
                           )
                        }
                        label={
                           tab.muted
                              ? translate(zh, 'hud.popovers.unmute_tab')
                              : translate(zh, 'hud.popovers.mute_tab')
                        }
                        onClick={() => {
                           hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tab.id });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<RotateCw className="size-3.5" />}
                        label={translate(zh, 'hud.popovers.reload_tab')}
                        onClick={() => {
                           hudIpc({ type: 'RELOAD_TAB', id: tab.id });
                           closeTabMenu();
                        }}
                     />

                     <MenuDivider />

                     <MenuRow
                        danger
                        icon={<X className="size-3.5" />}
                        label={translate(zh, 'hud.popovers.close_tab')}
                        shortcut="Ctrl+W"
                        onClick={() => {
                           hudIpc({ type: 'CLOSE_TAB', id: tab.id });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<Layers className="size-3.5" />}
                        label={translate(zh, 'hud.popovers.close_other_tabs')}
                        disabled={!hasOtherTabs}
                        onClick={() => {
                           hudIpc({ type: 'CLOSE_OTHER_TABS', id: tab.id });
                           closeTabMenu();
                        }}
                     />
                     <MenuRow
                        icon={<RotateCcw className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.reopen_closed')}
                        shortcut="Ctrl+Shift+T"
                        disabled={!canReopen}
                        onClick={() => {
                           hudIpc({ type: 'REOPEN_CLOSED_TAB', index: 0 });
                           closeTabMenu();
                        }}
                     />

                     <MenuDivider />

                     <MenuRow
                        icon={<SlidersHorizontal className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.more_options')}
                        active={tabFlyout.openId === 'more_options'}
                        rightSlot={
                           <ChevronRight className="size-3.5 text-(--fnx-muted)" />
                        }
                        onMouseEnter={(e) =>
                           tabFlyout.scheduleOpen(
                              'more_options',
                              e.currentTarget,
                           )
                        }
                        onMouseLeave={tabFlyout.scheduleClose}
                        onClick={(e) =>
                           tabFlyout.toggle('more_options', e.currentTarget)
                        }
                     />

                     <FlyoutSubmenu
                        open={tabFlyout.openId === 'more_options'}
                        anchorEl={tabFlyout.anchorEl}
                        width={244}
                        preferSide="right"
                        onMouseEnter={tabFlyout.cancelClose}
                        onMouseLeave={tabFlyout.scheduleClose}
                     >
                        <div className="space-y-0.5">
                           {canSleep && (
                              <MenuRow
                                 icon={<Moon className="size-3.5" />}
                                 label={translate(zh, 'hud.taskmgr.sleep_tab')}
                                 onClick={() => {
                                    hudIpc({ type: 'SLEEP_TAB', id: tab.id });
                                    closeTabMenu();
                                 }}
                              />
                           )}
                           <MenuRow
                              icon={<RotateCw className="size-3.5" />}
                              label={
                                 zh ? '刷新全部标签页' : 'Reload all tabs'
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: [],
                                    action: 'reload_all',
                                 });
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<Bookmark className="size-3.5" />}
                              label={
                                 zh
                                    ? '收藏全部标签页到文件夹'
                                    : 'Bookmark all tabs'
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'BATCH_TABS_ACTION',
                                    ids: [],
                                    action: 'bookmark_all',
                                 });
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<ExternalLink className="size-3.5" />}
                              label={translate(
                                 zh,
                                 'hud.popovers.detach_to_new_window',
                              )}
                              onClick={() => {
                                 hudIpc({ type: 'DETACH_TAB', id: tab.id });
                                 closeTabMenu();
                              }}
                           />
                           <MenuRow
                              icon={<Layers className="size-3.5" />}
                              label={
                                 zh
                                    ? '合并移至其他窗口'
                                    : 'Merge into other window'
                              }
                              onClick={() => {
                                 hudIpc({
                                    type: 'MOVE_TAB_TO_OTHER_WINDOW',
                                    id: tab.id,
                                 });
                                 closeTabMenu();
                              }}
                           />
                           {hasRightTabs && (
                              <MenuRow
                                 icon={<ArrowRight className="size-3.5" />}
                                 label={translate(
                                    zh,
                                    'hud.popovers.close_tabs_to_right',
                                 )}
                                 onClick={() => {
                                    hudIpc({
                                       type: 'CLOSE_TABS_TO_RIGHT',
                                       id: tab.id,
                                    });
                                    closeTabMenu();
                                 }}
                              />
                           )}
                           {otherWindows.length > 0 && (
                              <>
                                 <div className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                                    {translate(
                                       zh,
                                       'hud.popovers.move_to_window',
                                    )}
                                 </div>
                                 {otherWindows.slice(0, 4).map((w) => (
                                    <MenuRow
                                       key={w.id}
                                       icon={<Layers className="size-3.5" />}
                                       label={`#${w.id} · ${w.active_title || translate(zh, 'hud.popovers.window')} (${w.tab_count})`}
                                       onClick={() => {
                                          hudIpc({
                                             type: 'MOVE_TAB_TO_WINDOW',
                                             id: tab.id,
                                             target_win_id: w.id,
                                          });
                                          closeTabMenu();
                                       }}
                                    />
                                 ))}
                              </>
                           )}
                           <div className="px-2 py-1">
                              <div className="mb-1 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                                 {translate(zh, 'hud.tab.auto_reload_title')}
                              </div>
                              <div className="flex items-center gap-1">
                                 {[
                                    {
                                       s: 0,
                                       lbl: translate(
                                          zh,
                                          'hud.popovers.off_short',
                                       ),
                                    },
                                    { s: 10, lbl: '10s' },
                                    { s: 30, lbl: '30s' },
                                    { s: 60, lbl: '1m' },
                                    { s: 300, lbl: '5m' },
                                 ].map((opt) => {
                                    const curS = autoReloadMap[tab.id] || 0;
                                    const active = curS === opt.s;
                                    return (
                                       <button
                                          key={opt.s}
                                          type="button"
                                          onClick={() => {
                                             hudIpc({
                                                type: 'SET_TAB_AUTO_RELOAD',
                                                id: tab.id,
                                                interval_secs: opt.s,
                                             });
                                             closeTabMenu();
                                          }}
                                          className={`flex-1 cursor-pointer rounded px-1 py-0.5 font-mono text-[10px] transition-colors ${
                                             active
                                                ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                                : 'bg-(--fnx-panel) text-(--fnx-muted) hover:text-(--fnx-fg)'
                                          }`}
                                       >
                                          {opt.lbl}
                                       </button>
                                    );
                                 })}
                              </div>
                           </div>
                           {/^https?:\/\//i.test(tab.url || '') && (
                              <div className="px-2 py-1">
                                 <div className="mb-1 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                                    {translate(
                                       zh,
                                       'hud.containers.reopen_in_container',
                                    )}
                                 </div>
                                 <div className="flex items-center gap-1">
                                    {CONTAINERS.map((c) => (
                                       <button
                                          key={c.id}
                                          type="button"
                                          onClick={() => {
                                             hudIpc({
                                                type: 'NEW_CONTAINER_TAB',
                                                container: c.id,
                                                url: tab.url,
                                             });
                                             closeTabMenu();
                                          }}
                                          title={translate(zh, c.labelKey)}
                                          className="flex flex-1 cursor-pointer items-center justify-center rounded bg-(--fnx-panel) px-1 py-1 text-[10px] hover:bg-(--fnx-elevated)"
                                       >
                                          <span
                                             className="inline-block size-2 rounded-full"
                                             style={{ background: c.color }}
                                          />
                                       </button>
                                    ))}
                                 </div>
                              </div>
                           )}
                           <div className="px-2 py-1">
                              <div className="mb-1 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                                 {translate(zh, 'hud.popovers.tab_group')}
                              </div>
                              {!tab.group_id ? (
                                 <div className="flex items-center gap-1.5 py-0.5">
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
                                          title={translate(
                                             zh,
                                             'hud.popovers.new_group',
                                             { v0: c.id },
                                          )}
                                          onClick={() => {
                                             hudIpc({
                                                type: 'CREATE_TAB_GROUP',
                                                tab_id: tab.id,
                                                title: translate(
                                                   zh,
                                                   'hud.popovers.group',
                                                ),
                                                color: c.id,
                                             });
                                             closeTabMenu();
                                          }}
                                          className="size-4 cursor-pointer rounded-full border border-white/20 transition-transform hover:scale-115"
                                          style={{ background: c.hex }}
                                       />
                                    ))}
                                 </div>
                              ) : (
                                 <div className="space-y-0.5">
                                    <MenuRow
                                       label={translate(
                                          zh,
                                          'hud.popovers.remove_from_group',
                                       )}
                                       onClick={() => {
                                          hudIpc({
                                             type: 'SET_TAB_GROUP',
                                             tab_id: tab.id,
                                             group_id: '',
                                          });
                                          closeTabMenu();
                                       }}
                                    />
                                    <MenuRow
                                       danger
                                       label={translate(
                                          zh,
                                          'hud.popovers.close_tab_group',
                                       )}
                                       onClick={() => {
                                          hudIpc({
                                             type: 'CLOSE_TAB_GROUP',
                                             group_id: tab.group_id,
                                          });
                                          closeTabMenu();
                                       }}
                                    />
                                 </div>
                              )}
                           </div>
                        </div>
                     </FlyoutSubmenu>
                  </PopoverShell>
               );
            })()}

         {/* 9.5. Custom Theme-Native Page Context Menu (WebView2 ContextMenuRequested) */}
         {pageCtxMenu &&
            (() => {
               const m = pageCtxMenu;
               const hiddenSet = new Set(
                  config.hidden_context_menu_items ?? [],
               );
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

               const copyText = (
                  text: string,
                  msgKey:
                     | 'hud.ctx.copied_link'
                     | 'hud.ctx.copied_image_url'
                     | 'hud.ctx.copied_text',
               ) => {
                  navigator.clipboard?.writeText(text).catch(() => {});
                  showToast(translate(zh, msgKey));
                  closeMenu();
               };

               const menuW = 260;
               const selPreview =
                  selText.length > 18 ? `${selText.slice(0, 18)}…` : selText;
               const customSelActions = hasSel
                  ? (config.selection_actions ?? []).slice(0, 4)
                  : [];
               const estRows =
                  2 +
                  (canForward ? 1 : 0) +
                  (m.is_editable ? (config.general_autofill !== false ? 5 : 4) : 0) +
                  (hasSel && !m.is_editable ? 2 + customSelActions.length : 0) +
                  (hasLink ? 4 : 0) +
                  (!m.is_editable && !hasSel && !hasLink && !isInternalPage ? 1 : 0) +
                  (isVideo ? 3 : 0) +
                  (isImg || hasMediaSrc ? (isImg ? 3 : 2) : 0) +
                  (!isInternalPage ? 2 : 0) +
                  1;
               const estH = Math.min(
                  estRows * 33 + 48,
                  Math.max(200, window.innerHeight - 16),
               );
               const leftPos =
                  m.x + menuW + 8 <= window.innerWidth
                     ? Math.max(8, m.x)
                     : Math.max(8, m.x - menuW);
               const topPos =
                  m.y + estH + 8 <= window.innerHeight
                     ? Math.max(8, m.y)
                     : Math.max(
                          8,
                          Math.min(window.innerHeight - estH - 8, m.y - estH),
                       );
               const maxH = Math.max(160, window.innerHeight - topPos - 8);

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
                     {/* Navigation */}
                     <MenuRow
                        icon={<ArrowLeft className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.back')}
                        shortcut="Alt+←"
                        disabled={!canBack}
                        onClick={() => {
                           hudIpc({ type: 'GO_BACK' });
                           closeMenu();
                        }}
                     />
                     {canForward && (
                        <MenuRow
                           icon={<ArrowRight className="size-3.5" />}
                           label={translate(zh, 'hud.ctx.forward')}
                           shortcut="Alt+→"
                           onClick={() => {
                              hudIpc({ type: 'GO_FORWARD' });
                              closeMenu();
                           }}
                        />
                     )}
                     <MenuRow
                        icon={<RotateCw className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.reload')}
                        shortcut="Ctrl+R"
                        onClick={() => {
                           hudIpc({ type: 'RELOAD' });
                           closeMenu();
                        }}
                     />

                     {/* Editable Input Actions */}
                     {m.is_editable && (
                        <>
                           <MenuDivider />
                           <MenuRow
                              icon={<Scissors className="size-3.5" />}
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
                              icon={<ClipboardCopy className="size-3.5" />}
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
                              icon={<ClipboardPaste className="size-3.5" />}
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
                              icon={<CheckSquare className="size-3.5" />}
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
                                 icon={<User className="size-3.5" />}
                                 label={translate(
                                    zh,
                                    'hud.ctx.autofill_profile',
                                 )}
                                 onClick={() => {
                                    hudIpc({ type: 'AUTOFILL_QUERY_PROFILES' });
                                    closeMenu();
                                 }}
                              />
                           )}
                        </>
                     )}

                     {/* Selection + Link Actions */}
                     {(hasSel && !m.is_editable) || hasLink ? (
                        <>
                           <MenuDivider />
                           {hasSel && !m.is_editable && (
                              <>
                                 <MenuRow
                                    icon={<ClipboardCopy className="size-3.5" />}
                                    label={translate(
                                       zh,
                                       'hud.ctx.copy_selection',
                                    )}
                                    shortcut="Ctrl+C"
                                    onClick={() =>
                                       copyText(selText, 'hud.ctx.copied_text')
                                    }
                                 />
                                 <MenuRow
                                    icon={<Search className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.search_for', {
                                       v0: selPreview,
                                    })}
                                    onClick={() => {
                                       const u = resolveQuery(selText, config);
                                       if (u)
                                          hudIpc({ type: 'NEW_TAB', url: u });
                                       closeMenu();
                                    }}
                                 />
                                 {customSelActions.map((act) => (
                                    <MenuRow
                                       key={act.id}
                                       icon={<Sparkles className="size-3.5" />}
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
                           {hasLink && (
                              <>
                                 <MenuRow
                                    icon={<ExternalLink className="size-3.5" />}
                                    label={translate(
                                       zh,
                                       'hud.ctx.open_link_new_tab',
                                    )}
                                    onClick={() => {
                                       hudIpc({
                                          type: 'NEW_TAB',
                                          url: m.link_uri,
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Eye className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.peek_link')}
                                    shortcut="Shift+Click"
                                    onClick={() => {
                                       hudIpc({
                                          type: 'OPEN_LINK_PEEK',
                                          url: m.link_uri,
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Shield className="size-3.5" />}
                                    label={translate(
                                       zh,
                                       'hud.ctx.open_link_inprivate',
                                    )}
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
                                    icon={<Copy className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.copy_link')}
                                    onClick={() =>
                                       copyText(
                                          m.link_uri,
                                          'hud.ctx.copied_link',
                                       )
                                    }
                                 />
                              </>
                           )}
                        </>
                     ) : (
                        !m.is_editable &&
                        !isInternalPage && (
                           <>
                              <MenuDivider />
                              <MenuRow
                                 icon={<Copy className="size-3.5" />}
                                 label={translate(zh, 'hud.ctx.copy_page_url')}
                                 onClick={() =>
                                    copyText(pageUrl, 'hud.ctx.copied_link')
                                 }
                              />
                           </>
                        )
                     )}

                     {/* Image / Media Actions */}
                     {(isImg || hasMediaSrc || isVideo) && (
                        <>
                           <MenuDivider />
                           {isVideo && (
                              <>
                                 <MenuRow
                                    icon={
                                       <PictureInPicture2 className="size-3.5" />
                                    }
                                    label={translate(
                                       zh,
                                       'hud.ctx.picture_in_picture',
                                    )}
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'toggle_pip',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Camera className="size-3.5" />}
                                    label={translate(
                                       zh,
                                       'hud.media.capture_frame',
                                    )}
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'video_capture_frame',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Repeat className="size-3.5" />}
                                    label={translate(zh, 'hud.media.ab_loop')}
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'video_ab_loop',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                              </>
                           )}
                           {(isImg || hasMediaSrc) && (
                              <MenuRow
                                 icon={<Image className="size-3.5" />}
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
                                 icon={<Download className="size-3.5" />}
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
                                 icon={<Copy className="size-3.5" />}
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

                     {/* Side Flyout Page Tools (keeps default menu clean & scannable) */}
                     {!isInternalPage && (
                        <>
                           <MenuRow
                              icon={<Wrench className="size-3.5" />}
                              label={translate(zh, 'hud.ctx.page_tools')}
                              active={pageFlyout.openId === 'page_tools'}
                              rightSlot={
                                 <ChevronRight className="size-3.5 text-(--fnx-muted)" />
                              }
                              onMouseEnter={(e) =>
                                 pageFlyout.scheduleOpen(
                                    'page_tools',
                                    e.currentTarget,
                                 )
                              }
                              onMouseLeave={pageFlyout.scheduleClose}
                              onClick={(e) =>
                                 pageFlyout.toggle(
                                    'page_tools',
                                    e.currentTarget,
                                 )
                              }
                           />
                           <FlyoutSubmenu
                              open={pageFlyout.openId === 'page_tools'}
                              anchorEl={pageFlyout.anchorEl}
                              width={236}
                              preferSide="right"
                              onMouseEnter={pageFlyout.cancelClose}
                              onMouseLeave={pageFlyout.scheduleClose}
                           >
                              <div className="space-y-0.5">
                                 <MenuRow
                                    icon={<Languages className="size-3.5" />}
                                    label={translate(
                                       zh,
                                       'hud.ctx.translate_page',
                                    )}
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'toggle_translate',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<BookOpen className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.reader_mode')}
                                    shortcut="Alt+R"
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'toggle_reader',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Camera className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.screenshot')}
                                    onClick={() => {
                                       hudIpc({ type: 'CAPTURE_SCREENSHOT' });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Printer className="size-3.5" />}
                                    label={translate(zh, 'hud.ctx.print_pdf')}
                                    shortcut="Ctrl+P"
                                    onClick={() => {
                                       hudIpc({
                                          type: 'CONTENT_ACTION',
                                          action: 'print_page',
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 {!hiddenSet.has('block_element') && (
                                    <MenuRow
                                       icon={<ShieldOff className="size-3.5" />}
                                       label={translate(
                                          zh,
                                          'hud.ctx.block_element',
                                       )}
                                       onClick={() => {
                                          hudIpc({
                                             type: 'CONTENT_ACTION',
                                             action: 'start_element_picker',
                                             payload: { tab_id: m.tab_id },
                                          });
                                          closeMenu();
                                       }}
                                    />
                                 )}
                              </div>
                           </FlyoutSubmenu>
                        </>
                     )}

                     {/* Source & Developer Tools */}
                     <MenuDivider />
                     {!isInternalPage && (
                        <MenuRow
                           icon={<FileCode2 className="size-3.5" />}
                           label={translate(zh, 'hud.ctx.view_source')}
                           shortcut="Ctrl+U"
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
                        icon={<Code2 className="size-3.5" />}
                        label={translate(zh, 'hud.ctx.inspect_element')}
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
      </>
   );
};
