import React from 'react';
import {
   ArrowLeft,
   ArrowRight,
   BookOpen,
   Camera,
   CheckSquare,
   ClipboardPaste,
   Code2,
   Copy,
   Download,
   ExternalLink,
   Eye,
   Image,
   Languages,
   Layers,
   Moon,
   PictureInPicture2,
   Pin,
   Printer,
   Repeat,
   RotateCw,
   Scissors,
   Search,
   Shield,
   ShieldOff,
   Sparkles,
   Terminal,
   User,
   Volume2,
   VolumeX,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost, resolveQuery } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { CONTAINERS } from '../../containers';
import { hudIpc, useHud } from '../../HudContext';
import { MenuRow, PopoverShell } from './PopoverShared';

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
      autoReloadMap,
      otherWindows,
      showToast,
   } = useHud();

   const curUrl = activeTab?.url || '';
   const closedTabs = tabsState.closed_tabs ?? [];

   return (
      <>
         {/* 9. Tab Context Menu */}
         {tabCtxMenu &&
            (() => {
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
                           hudIpc({
                              type: 'DUPLICATE_TAB',
                              id: tabCtxMenu.tab.id,
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                     <div className="px-2 py-1">
                        <div className="mb-1 text-[10px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                           {translate(zh, 'hud.tab.auto_reload_title')}
                        </div>
                        <div className="flex items-center gap-1">
                           {[
                              {
                                 s: 0,
                                 lbl: translate(zh, 'hud.popovers.off_short'),
                              },
                              { s: 10, lbl: '10s' },
                              { s: 30, lbl: '30s' },
                              { s: 60, lbl: '1m' },
                              { s: 300, lbl: '5m' },
                           ].map((opt) => {
                              const curS = autoReloadMap[tabCtxMenu.tab.id] || 0;
                              const active = curS === opt.s;
                              return (
                                 <button
                                    key={opt.s}
                                    type="button"
                                    onClick={() => {
                                       hudIpc({
                                          type: 'SET_TAB_AUTO_RELOAD',
                                          id: tabCtxMenu.tab.id,
                                          interval_secs: opt.s,
                                       });
                                       setTabCtxMenu(null);
                                    }}
                                    className={`flex-1 cursor-pointer rounded px-1 py-0.5 font-mono text-[10px] transition-colors ${
                                       active
                                          ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                          : 'bg-(--fnx-surface) text-(--fnx-muted) hover:text-(--fnx-fg)'
                                    }`}
                                 >
                                    {opt.lbl}
                                 </button>
                              );
                           })}
                        </div>
                     </div>
                     {/^https?:\/\//i.test(tabCtxMenu.tab.url || '') && (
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
                                          url: tabCtxMenu.tab.url,
                                       });
                                       setTabCtxMenu(null);
                                    }}
                                    title={translate(zh, c.labelKey)}
                                    className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded bg-(--fnx-surface) px-1 py-1 text-[10px] text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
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
                     <MenuRow
                        icon={<Pin className="size-3" />}
                        label={
                           tabCtxMenu.tab.pinned
                              ? translate(zh, 'hud.popovers.unpin_tab')
                              : translate(zh, 'hud.popovers.pin_tab')
                        }
                        onClick={() => {
                           hudIpc({
                              type: 'TOGGLE_PIN_TAB',
                              id: tabCtxMenu.tab.id,
                           });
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
                           hudIpc({
                              type: 'TOGGLE_MUTE_TAB',
                              id: tabCtxMenu.tab.id,
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                     {canSleep && (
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
                                 title={translate(zh, 'hud.popovers.new_group', {
                                    v0: c.id,
                                 })}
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
                              label={translate(
                                 zh,
                                 'hud.popovers.remove_from_group',
                              )}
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
                              label={translate(
                                 zh,
                                 'hud.popovers.close_tab_group',
                              )}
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

               const menuW = 240;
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
                           onClick={() =>
                              copyText(pageUrl, 'hud.ctx.copied_link')
                           }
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
                              icon={<Eye className="h-3.5 w-3.5" />}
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
                              icon={<Shield className="h-3.5 w-3.5" />}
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
                              <>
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
                                          payload: { tab_id: m.tab_id },
                                       });
                                       closeMenu();
                                    }}
                                 />
                                 <MenuRow
                                    icon={<Camera className="h-3.5 w-3.5" />}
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
                                    icon={<Repeat className="h-3.5 w-3.5" />}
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
                                    action: 'toggle_translate',
                                    payload: { tab_id: m.tab_id },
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
                                    payload: { tab_id: m.tab_id },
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
                                    payload: { tab_id: m.tab_id },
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
                                       payload: { tab_id: m.tab_id },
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
      </>
   );
};
