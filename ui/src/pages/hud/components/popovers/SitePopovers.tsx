import React, { useEffect, useState } from 'react';
import {
   ArrowLeft,
   ArrowRight,
   Camera,
   ExternalLink,
   History,
   Lock,
   Pause,
   PictureInPicture2,
   Play,
   Repeat,
   RotateCw,
   Shield,
   ShieldAlert,
   Trash2,
   Volume2,
   VolumeX,
   Zap,
} from 'lucide-react';
import { Button, Switch } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost, isLocalDevHost, resolveSiteOverrideKey } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, resolveEffectiveZoom, useHud } from '../../HudContext';
import {
   clampPopoverLeft,
   clampPopoverRight,
   MenuDivider,
   MenuRow,
   PopoverHeader,
   PopoverKbd,
   PopoverShell,
} from './PopoverShared';

export const SitePopovers: React.FC<{
   vAnchor: React.CSSProperties;
}> = ({ vAnchor }) => {
   const {
      boot,
      config,
      tabsState,
      activeTab,
      zh,
      pageBlocked,
      siteCookies,
      tlsCert,
      activePopover,
      setActivePopover,
      folderAnchorX,
      popoverAnchorRight,
      showToast,
   } = useHud();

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

   const curUrl = activeTab?.url || '';
   const curHost = formatHost(curUrl);
   const siteKey = resolveSiteOverrideKey(curUrl) || curHost;
   const siteOv =
      (siteKey && config.site_overrides?.[siteKey]) ||
      (curHost && config.site_overrides?.[curHost]) ||
      undefined;
   const isInternal = !curUrl || curUrl.startsWith('fynexo://');
   const zoomInfo = resolveEffectiveZoom(config, curUrl);
   const zoomPct = zoomInfo.pct;
   const defaultZoom =
      Number(config.default_zoom) > 0 ? Number(config.default_zoom) : 1.0;
   const blockedItems = Array.isArray(pageBlocked.items)
      ? pageBlocked.items
      : (pageBlocked.blocked_hosts ?? []).map((host) => ({ host, count: 1 }));
   const close = () => setActivePopover(null);

   return (
      <>
         {/* 2. Adblock Shield Popover */}
         {activePopover === 'shield' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverRight(popoverAnchorRight, 310, 44),
               }}
               className="w-[310px] space-y-3 p-3.5"
            >
               <PopoverHeader
                  icon={<Shield className="h-4 w-4 text-(--fnx-accent)" />}
                  title={translate(zh, 'hud.popovers.adblock_shield')}
                  right={
                     <Switch
                        checked={config.adblock !== false}
                        onChange={(v) => {
                           hudIpc({ type: 'PATCH_HUD_PREFS', adblock: v });
                           if (!isInternal) {
                              hudIpc({
                                 type: 'HARD_RELOAD',
                                 clear_site_data: false,
                              });
                           }
                        }}
                     />
                  }
               />

               {!isInternal && curHost && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 py-2 text-xs">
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
                              translate(
                                 zh,
                                 'hud.popovers.toggled_whitelist_for',
                                 {
                                    v0: curHost,
                                 },
                              ),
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
                     <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 px-2.5 py-2 text-[11.5px] text-(--fnx-muted)">
                        {translate(
                           zh,
                           'hud.popovers.no_trackers_blocked_on_this_page_yet',
                        )}
                     </div>
                  ) : (
                     <div className="max-h-40 space-y-1 overflow-y-auto">
                        {blockedItems.map((it) => (
                           <div
                              key={it.host}
                              className="flex items-center justify-between gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 py-1.5 font-mono text-[11px]"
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
                                       translate(zh, 'hud.popovers.allowed', {
                                          v0: it.host,
                                       }),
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
               style={{
                  ...vAnchor,
                  left: clampPopoverLeft(folderAnchorX, 304),
               }}
               className="w-76 space-y-3 p-3.5"
            >
               <PopoverHeader
                  icon={
                     <Lock
                        className={`size-4 ${
                           isInternal
                              ? 'text-(--fnx-accent)'
                              : curUrl.startsWith('https://')
                                ? 'text-(--fnx-success)'
                                : 'text-(--fnx-muted)'
                        }`}
                     />
                  }
                  title={isInternal ? 'Fynexo Internal' : curHost || curUrl}
                  subtitle={
                     isInternal
                        ? translate(zh, 'hud.popovers.protected_internal_page')
                        : curUrl.startsWith('https://')
                          ? translate(
                               zh,
                               'hud.popovers.connection_is_secure_https',
                            )
                          : translate(
                               zh,
                               'hud.popovers.connection_is_not_secure_http',
                            )
                  }
               />

               {!isInternal && (
                  <>
                     {curUrl.startsWith('https://') && (
                        <div className="space-y-1.5 border-t border-(--fnx-border) pt-2.5">
                           <div className="flex items-center justify-between text-[12px]">
                              <span className="flex items-center gap-1.5 font-medium text-(--fnx-secondary)">
                                 <Lock className="size-3 text-(--fnx-success)" />
                                 {translate(zh, 'hud.popovers.tls_certificate')}
                              </span>
                              {tlsCert &&
                                 tlsCert.url === curUrl &&
                                 tlsCert.ok && (
                                    <span className="rounded bg-(--fnx-success)/15 px-1.5 py-0.5 font-mono text-[10px] text-(--fnx-success)">
                                       {tlsCert.key_bits > 0
                                          ? `${tlsCert.key_bits}-bit`
                                          : 'TLS'}
                                    </span>
                                 )}
                           </div>
                           {!tlsCert || tlsCert.url !== curUrl ? (
                              <div className="text-[11px] text-(--fnx-muted)">
                                 {translate(
                                    zh,
                                    'hud.popovers.loading_certificate',
                                 )}
                              </div>
                           ) : tlsCert.error && !tlsCert.ok ? (
                              <div className="rounded-md bg-[#ef4444]/10 px-2 py-1.5 text-[11px] text-[#f87171]">
                                 {tlsCert.error}
                              </div>
                           ) : (
                              <div className="space-y-1 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 p-2.5 text-[11px]">
                                 <div className="flex justify-between gap-2">
                                    <span className="shrink-0 text-(--fnx-muted)">
                                       {translate(
                                          zh,
                                          'hud.popovers.cert_subject',
                                       )}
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
                                          {translate(
                                             zh,
                                             'hud.popovers.cert_issuer',
                                          )}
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
                                          {translate(
                                             zh,
                                             'hud.popovers.cert_validity',
                                          )}
                                       </span>
                                       <span className="truncate text-right font-mono text-[10.5px] text-(--fnx-secondary)">
                                          {tlsCert.valid_from || '?'} →{' '}
                                          {tlsCert.valid_to || '?'}
                                       </span>
                                    </div>
                                 )}
                                 {tlsCert.protocol && (
                                    <div className="flex justify-between gap-2">
                                       <span className="shrink-0 text-(--fnx-muted)">
                                          {translate(
                                             zh,
                                             'hud.popovers.cert_protocol',
                                          )}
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
                                    translate(
                                       zh,
                                       'hud.popovers.cleared_site_cookies',
                                    ),
                                 );
                              }}
                           >
                              {translate(zh, 'hud.popovers.clear_site_cookies')}
                           </Button>
                        )}
                     </div>

                     {isLocalDevHost(curHost) && (
                        <div className="flex items-center justify-between gap-2 border-t border-(--fnx-border) pt-2.5 text-[12px]">
                           <span className="text-(--fnx-secondary)">
                              {translate(zh, 'hud.popovers.trust_local_https')}
                           </span>
                           <Button
                              size="sm"
                              variant={
                                 config.allow_insecure_localhost
                                    ? 'primary'
                                    : 'ghost'
                              }
                              onClick={() => {
                                 const nextVal =
                                    !config.allow_insecure_localhost;
                                 hudIpc({
                                    type: 'PATCH_HUD_PREFS',
                                    allow_insecure_localhost: nextVal,
                                 });
                                 showToast(
                                    translate(
                                       zh,
                                       nextVal
                                          ? 'hud.popovers.trust_local_https_on'
                                          : 'hud.popovers.trust_local_https_off',
                                    ),
                                 );
                                 if (nextVal) {
                                    hudIpc({ type: 'RELOAD' });
                                 }
                              }}
                           >
                              {config.allow_insecure_localhost
                                 ? translate(zh, 'hud.popovers.on')
                                 : translate(zh, 'hud.popovers.off_short')}
                           </Button>
                        </div>
                     )}

                     <div className="flex items-center justify-between gap-2 border-t border-(--fnx-border) pt-2.5 text-[12px]">
                        <span className="text-(--fnx-secondary)">
                           {translate(zh, 'hud.popovers.super_copy')}
                        </span>
                        <Button
                           size="sm"
                           variant={siteOv?.super_copy ? 'primary' : 'ghost'}
                           onClick={() => {
                              const nextSc = !siteOv?.super_copy;
                              hudIpc({
                                 type: 'PATCH_HUD_PREFS',
                                 site_override: {
                                    domain: siteKey,
                                    super_copy: nextSc,
                                 },
                              });
                              showToast(
                                 translate(
                                    zh,
                                    nextSc
                                       ? 'hud.popovers.super_copy_on'
                                       : 'hud.popovers.super_copy_off',
                                 ),
                              );
                           }}
                        >
                           {siteOv?.super_copy
                              ? translate(zh, 'hud.popovers.on')
                              : translate(zh, 'hud.popovers.off_short')}
                        </Button>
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
                                 variant={
                                    (siteOv?.dark_mode || 'auto') === dm
                                       ? 'primary'
                                       : 'default'
                                 }
                                 onClick={() => {
                                    hudIpc({
                                       type: 'PATCH_HUD_PREFS',
                                       site_override: {
                                          domain: siteKey,
                                          dark_mode: dm,
                                       },
                                    });
                                    showToast(`${siteKey}: ${dm}`);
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

         {/* 3.4. Reload / Hard Reload / Empty Cache / Clear Site Data Menu */}
         {activePopover === 'reload_menu' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverLeft(folderAnchorX, 260),
               }}
               className="w-[260px] p-1.5"
            >
               <MenuRow
                  icon={<RotateCw className="size-3.5" />}
                  label={translate(zh, 'hud.popovers.normal_reload')}
                  shortcut="Ctrl+R"
                  onClick={() => {
                     hudIpc({ type: 'RELOAD' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Zap className="size-3.5" />}
                  label={translate(zh, 'hud.popovers.hard_reload_short')}
                  shortcut="Ctrl+Shift+R"
                  onClick={() => {
                     hudIpc({ type: 'HARD_RELOAD', clear_site_data: false });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Trash2 className="size-3.5" />}
                  label={translate(zh, 'hud.popovers.empty_cache_reload')}
                  onClick={() => {
                     hudIpc({ type: 'HARD_RELOAD', clear_site_data: true });
                     close();
                  }}
               />
               <MenuDivider />
               <MenuRow
                  icon={<ShieldAlert className="size-3.5" />}
                  label={translate(zh, 'hud.popovers.clear_site_data')}
                  disabled={isInternal}
                  onClick={() => {
                     hudIpc({ type: 'CLEAR_ORIGIN_COOKIES', uri: curUrl });
                     hudIpc({ type: 'HARD_RELOAD', clear_site_data: true });
                     showToast(
                        translate(zh, 'hud.popovers.cleared_site_cookies'),
                     );
                     close();
                  }}
               />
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
               const entries: Array<{
                  url: string;
                  title: string;
                  offset: number;
               }> = [];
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
                     style={{
                        ...vAnchor,
                        left: clampPopoverLeft(folderAnchorX, 288),
                     }}
                     className="w-72 space-y-0.5 p-1.5"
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
                              hudIpc({
                                 type: isBack ? 'GO_BACK' : 'GO_FORWARD',
                              });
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
                        <div className="max-h-72 space-y-0.5 overflow-y-auto">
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
                                       {entry.title ||
                                          formatHost(entry.url) ||
                                          entry.url}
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
                  (t) =>
                     Boolean(t.playing_audio || t.muted) || stickySet.has(t.id),
               );
               const listToShow =
                  mediaList.length > 0
                     ? mediaList
                     : activeTab && !isInternal
                       ? [activeTab]
                       : [];
               return (
                  <PopoverShell
                     style={{
                        ...vAnchor,
                        left: clampPopoverRight(popoverAnchorRight, 320, 36),
                     }}
                     className="w-80 space-y-3 p-3.5"
                  >
                     <PopoverHeader
                        icon={<Volume2 className="size-4 text-(--fnx-fg)" />}
                        title={translate(
                           zh,
                           'hud.popovers.media_controls_title',
                        )}
                        right={<PopoverKbd>{listToShow.length}</PopoverKbd>}
                     />
                     {listToShow.length === 0 ? (
                        <div className="rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/75 py-5 text-center text-[12px] text-(--fnx-muted)">
                           {translate(zh, 'hud.popovers.no_active_media')}
                        </div>
                     ) : (
                        <div className="max-h-72 space-y-2 overflow-y-auto">
                           {listToShow.map((t) => (
                              <div
                                 key={t.id}
                                 className="space-y-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 p-2.5"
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
                                          hudIpc({
                                             type: 'SWITCH_TAB',
                                             id: t.id,
                                          });
                                          close();
                                       }}
                                       title={translate(
                                          zh,
                                          'hud.popovers.jump_to_tab',
                                       )}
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
                                       title={translate(
                                          zh,
                                          'hud.popovers.picture_in_picture',
                                       )}
                                    >
                                       <PictureInPicture2 className="size-3" />
                                       <span>PiP</span>
                                    </Button>
                                 </div>
                              </div>
                           ))}
                        </div>
                     )}
                     <div className="flex items-center gap-1.5 border-t border-(--fnx-border) pt-2">
                        <Button
                           size="sm"
                           variant="ghost"
                           className="flex-1"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'video_capture_frame',
                                 payload: {},
                              });
                              close();
                           }}
                        >
                           <Camera className="size-3" />
                           <span>
                              {translate(zh, 'hud.media.capture_frame')}
                           </span>
                        </Button>
                        <Button
                           size="sm"
                           variant="ghost"
                           className="flex-1"
                           onClick={() => {
                              hudIpc({
                                 type: 'CONTENT_ACTION',
                                 action: 'video_ab_loop',
                                 payload: {},
                              });
                              close();
                           }}
                        >
                           <Repeat className="size-3" />
                           <span>{translate(zh, 'hud.media.ab_loop')}</span>
                        </Button>
                     </div>
                  </PopoverShell>
               );
            })()}

         {/* 8.5. Per-Site Zoom Popover */}
         {activePopover === 'zoom' && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: clampPopoverRight(popoverAnchorRight, 248, 148),
               }}
               className="w-[248px] space-y-3 p-3.5"
            >
               <PopoverHeader
                  title={
                     zoomInfo.host || translate(zh, 'hud.zoom.default_zoom')
                  }
                  subtitle={
                     zoomInfo.host
                        ? translate(zh, 'hud.zoom.saved_per_site')
                        : translate(zh, 'hud.zoom.global_default')
                  }
                  right={<PopoverKbd>Ctrl±</PopoverKbd>}
               />
               <div className="flex items-center justify-between gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/85 px-2.5 py-2">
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
      </>
   );
};
