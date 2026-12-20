import React from 'react';
import {
   Cpu,
   Globe,
   KeyRound,
   Lock,
   Moon,
   Pin,
   Sparkles,
   User,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { Button } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../../HudContext';

export const FloatingPrompts: React.FC<{
   edgePx: number;
   dockBottom: boolean;
}> = ({ edgePx, dockBottom }) => {
   const {
      config,
      zh,
      activePopover,
      tabCtxMenu,
      pageCtxMenu,
      hoverCard,
      tabPreviews,
      splitTabId,
      vaultMatches,
      clearVaultMatches,
      autofillProfiles,
      clearAutofillProfiles,
      vaultSavePrompt,
      clearVaultSavePrompt,
      popupBlocked,
      clearPopupBlocked,
   } = useHud();

   const vaultList = vaultMatches?.matches ?? vaultMatches?.entries ?? [];

   return (
      <>
         {/* 10. Rich Hover Tab Preview Card (Passive — Side-mounted in Vertical mode) */}
         {hoverCard &&
            !tabCtxMenu &&
            !pageCtxMenu &&
            !activePopover &&
            (() => {
               const tab = hoverCard.tab;
               const info = tabPreviews[tab.id];
               const cardW = 276;
               const cardH = 248;
               const isSleeping = Boolean(
                  tab.suspended || info?.suspended || info?.tier === 'sleeping',
               );
               const isLowRam = !isSleeping && info?.tier === 'low';
               const isHttps = tab.url.startsWith('https://');
               const isInternalTab = !tab.url || tab.url.startsWith('fynexo://');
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
                        Math.min(
                           window.innerHeight - cardH - 10,
                           hoverCard.y - 6,
                        ),
                     ),
                  };
                  animCls = 'fnx-anim-slide-left';
               } else if (hoverCard.placement === 'left') {
                  posStyle = {
                     left: Math.max(10, hoverCard.x - cardW),
                     top: Math.max(
                        8,
                        Math.min(
                           window.innerHeight - cardH - 10,
                           hoverCard.y - 6,
                        ),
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
                                       tab.private_ephemeral ||
                                          config.incognito,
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

                     {/* Footer Telemetry Strip */}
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
                                 hudIpc({
                                    type: 'VAULT_FILL_ENTRY',
                                    id: entry.id,
                                 });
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
                           {translate(
                              zh,
                              'hud.popovers.autofill_profile_title',
                           )}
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
                                 hudIpc({
                                    type: 'AUTOFILL_FILL_PROFILE',
                                    id: pf.id,
                                 });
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
