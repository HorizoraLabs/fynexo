import React, { useEffect, useState } from 'react';
import { ExternalLink, FolderOpen, Trash2 } from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { formatTimeAgo, sendIpc } from '@/lib/ipc';
import {
   ConfirmButton,
   DisclosureSection,
   DomainTagEditor,
   GroupLabel,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

export const PrivacySection: React.FC = () => {
   const { payload, config, zh, isMobile, showToast, updateConfig } =
      useSettings();

   const [proxyServer, setProxyServer] = useState(config.proxy_server || '');

   useEffect(() => {
      setProxyServer(config.proxy_server || '');
   }, [config.proxy_server]);

   const proxyMode = (config.proxy_mode || 'system') as
      | 'system'
      | 'direct'
      | 'custom';
   const privateDomains = config.private_history_domains ?? [];
   const sitePermissions = payload.site_permissions ?? {};
   const permOrigins = Object.keys(sitePermissions);
   const historyPreview = (payload.history ?? []).slice(0, 8);

   return (
      <div>
         <SectionHeader title={translate(zh, 'settings.privacy.privacy')} />

         <SettingCard>
            <SettingRow
               label={
                  translate(zh, 'settings.privacy.always_use_https_https_first')
               }
               hint={
                  translate(zh, 'settings.privacy.automatically_upgrades_plain_http_navigati')
               }
            >
               <Switch
                  checked={config.https_first !== false}
                  onChange={(v) => updateConfig({ https_first: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.privacy.strip_tracking_parameters_skip_redirects')
               }
               hint={
                  translate(zh, 'settings.privacy.removes_utm_fbclid_gclid_and_redirect_wrap')
               }
            >
               <Switch
                  checked={config.clean_urls !== false}
                  onChange={(v) => updateConfig({ clean_urls: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.privacy.auto_filter_18_pages_from_history')
               }
               hint={
                  translate(zh, 'settings.privacy.prevents_adult_sites_from_being_recorded_i')
               }
            >
               <div className="flex items-center gap-2">
                  <Button
                     size="sm"
                     onClick={() => {
                        sendIpc({ type: 'PURGE_NSFW_HISTORY' });
                        showToast(
                           translate(zh, 'settings.privacy.purged_matching_history_entries'),
                        );
                     }}
                  >
                     {translate(zh, 'settings.privacy.purge')}
                  </Button>
                  <Switch
                     checked={config.filter_nsfw_history !== false}
                     onChange={(v) => updateConfig({ filter_nsfw_history: v })}
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.privacy.do_not_restore_sensitive_tabs_on_restart')
               }
               hint={
                  translate(zh, 'settings.privacy.excludes_sensitive_sites_from_startup_sess')
               }
            >
               <Switch
                  checked={config.filter_nsfw_session !== false}
                  onChange={(v) => updateConfig({ filter_nsfw_session: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.privacy.private_incognito_mode')
               }
               hint={
                  translate(zh, 'settings.privacy.avoid_persisting_browsing_and_search_histo')
               }
            >
               <Switch
                  checked={Boolean(config.incognito)}
                  onChange={(v) => updateConfig({ incognito: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.privacy.offer_save_passwords')}
            >
               <Switch
                  checked={config.password_autosave !== false}
                  onChange={(v) => updateConfig({ password_autosave: v })}
               />
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={translate(zh, 'settings.privacy.enable_form_autofill')}
               >
                  <Switch
                     checked={config.general_autofill !== false}
                     onChange={(v) => updateConfig({ general_autofill: v })}
                  />
               </SettingRow>
            )}

            <SettingRow
               label={
                  translate(zh, 'settings.privacy.custom_private_domains')
               }
               hint={
                  translate(zh, 'settings.privacy.visits_to_these_domains_are_never_written')
               }
               stacked
            >
               <DomainTagEditor
                  items={privateDomains}
                  placeholder="private.example.com"
                  addLabel={translate(zh, 'settings.privacy.add')}
                  emptyText={
                     translate(zh, 'settings.privacy.no_private_domains')
                  }
                  onAdd={(d) => {
                     if (privateDomains.includes(d)) return;
                     updateConfig({
                        private_history_domains: [...privateDomains, d],
                     });
                  }}
                  onRemove={(d) =>
                     updateConfig({
                        private_history_domains: privateDomains.filter(
                           (x) => x !== d,
                        ),
                     })
                  }
               />
            </SettingRow>
         </SettingCard>

         {/* Clear data & Storage */}
         <GroupLabel>
            {translate(zh, 'settings.privacy.clear_browsing_data_storage')}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.privacy.profile_storage_cache')}
               hint={
                  payload.data_dir ? (
                     <span className="font-mono break-all">
                        {payload.data_dir}
                     </span>
                  ) : (
                     translate(zh, 'settings.privacy.clear_history_cookies_and_site_cache')
                  )
               }
               stacked
            >
               <div className="flex flex-wrap items-center gap-2">
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({
                           type: 'HUD_ACTION',
                           action: 'open_clear_data',
                        })
                     }
                  >
                     {translate(zh, 'settings.privacy.clear_by_range')}
                  </Button>
                  <ConfirmButton
                     label={translate(zh, 'settings.privacy.clear_history')}
                     onConfirm={() => {
                        sendIpc({ type: 'CLEAR_HISTORY' });
                        showToast(
                           translate(zh, 'settings.privacy.cleared_browsing_history'),
                        );
                     }}
                  />
                  <ConfirmButton
                     label={translate(zh, 'settings.privacy.clear_cache_cookies')}
                     onConfirm={() => {
                        sendIpc({ type: 'CLEAR_SITE_DATA' });
                        showToast(
                           translate(zh, 'settings.privacy.cleared_cache_and_cookies'),
                        );
                     }}
                  />
                  {!isMobile && (
                     <>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'OPEN_DATA_DIR' })}
                        >
                           <FolderOpen className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.privacy.profile_folder')}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() =>
                              sendIpc({ type: 'OPEN_DOWNLOADS_DIR' })
                           }
                        >
                           {translate(zh, 'settings.privacy.downloads')}
                        </Button>
                     </>
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         {/* Network Proxy, Site Permissions & History Preview (Collapsible) */}
         <DisclosureSection
            title={
               isMobile
                  ? translate(zh, 'settings.privacy.site_permissions_recent_history_mobile')
                  : translate(zh, 'settings.privacy.network_proxy_site_permissions_recent_hist')
            }
            desc={
               isMobile
                  ? translate(zh, 'settings.privacy.manage_site_permissions_mobile_desc')
                  : translate(zh, 'settings.privacy.configure_custom_http_socks5_proxy_manage')
            }
            badge={
               !isMobile && proxyMode === 'custom'
                  ? translate(zh, 'settings.privacy.custom_proxy')
                  : permOrigins.length > 0
                    ? `${permOrigins.length} ${translate(zh, 'settings.privacy.perms')}`
                    : undefined
            }
            defaultOpen={!isMobile && proxyMode === 'custom'}
         >
            {!isMobile && (
               <SettingCard flush>
                  <SettingRow
                     label={translate(zh, 'settings.privacy.proxy_mode')}
                     hint={
                        translate(zh, 'settings.privacy.restart_browser_after_updating_proxy_setti')
                     }
                     stacked={proxyMode === 'custom'}
                  >
                     <div
                        className={`flex flex-col gap-2 ${
                           proxyMode === 'custom'
                              ? 'w-full'
                              : 'items-start sm:items-end'
                        }`}
                     >
                        <SegmentedControl
                           value={proxyMode}
                           options={[
                              {
                                 value: 'system',
                                 label: translate(zh, 'settings.privacy.system'),
                              },
                              {
                                 value: 'direct',
                                 label: translate(zh, 'settings.privacy.direct'),
                              },
                              {
                                 value: 'custom',
                                 label: translate(zh, 'settings.privacy.custom'),
                              },
                           ]}
                           onChange={(v) => updateConfig({ proxy_mode: v })}
                        />
                        {proxyMode === 'custom' && (
                           <div className="flex w-full items-center gap-2">
                              <Input
                                 value={proxyServer}
                                 onChange={(e) =>
                                    setProxyServer(e.target.value)
                                 }
                                 placeholder="socks5://127.0.0.1:7890"
                                 className="h-8 flex-1 font-mono text-[12px]"
                              />
                              <Button
                                 variant="primary"
                                 onClick={() =>
                                    updateConfig(
                                       {
                                          proxy_mode: 'custom',
                                          proxy_server: proxyServer.trim(),
                                       },
                                       translate(zh, 'settings.privacy.saved_proxy_server_restart_to_apply'),
                                    )
                                 }
                              >
                                 {translate(zh, 'settings.privacy.save')}
                              </Button>
                           </div>
                        )}
                     </div>
                  </SettingRow>
               </SettingCard>
            )}

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
               <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                     <span className="text-[13px] font-medium text-(--fnx-fg)">
                        {translate(zh, 'settings.privacy.site_permissions')}
                     </span>
                     {permOrigins.length > 0 && (
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() =>
                              sendIpc({ type: 'CLEAR_SITE_PERMISSIONS' })
                           }
                        >
                           {translate(zh, 'settings.privacy.reset_all')}
                        </Button>
                     )}
                  </div>
                  {permOrigins.length === 0 ? (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {translate(zh, 'settings.privacy.no_saved_site_permissions')}
                     </div>
                  ) : (
                     <div className="space-y-1.5">
                        {permOrigins.map((origin) => {
                           const perms = sitePermissions[origin] || {};
                           const summary = Object.entries(perms)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' · ');
                           return (
                              <div
                                 key={origin}
                                 className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5 text-[12px]"
                              >
                                 <div className="min-w-0 flex-1">
                                    <div className="truncate font-mono text-[11.5px] text-(--fnx-fg)">
                                       {origin}
                                    </div>
                                    <div className="truncate text-[11px] text-(--fnx-muted)">
                                       {summary}
                                    </div>
                                 </div>
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'CLEAR_SITE_PERMISSIONS',
                                          origin,
                                       })
                                    }
                                 >
                                    {translate(zh, 'settings.privacy.reset')}
                                 </Button>
                              </div>
                           );
                        })}
                     </div>
                  )}
               </div>

               <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                     <span className="text-[13px] font-medium text-(--fnx-fg)">
                        {translate(zh, 'settings.privacy.recent_history')}
                     </span>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                           sendIpc({ type: 'NEW_TAB', url: 'fynexo://history' })
                        }
                     >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.privacy.view_all')}
                     </Button>
                  </div>
                  {historyPreview.length === 0 ? (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {translate(zh, 'settings.privacy.no_recent_history')}
                     </div>
                  ) : (
                     <div className="space-y-1">
                        {historyPreview.map((h) => (
                           <div
                              key={`${h.url}_${h.visited_at}`}
                              className="flex items-center justify-between gap-2 rounded px-2 py-1 text-[12px] hover:bg-(--fnx-surface)"
                           >
                              <button
                                 type="button"
                                 onClick={() =>
                                    sendIpc({ type: 'NEW_TAB', url: h.url })
                                 }
                                 className="min-w-0 flex-1 cursor-pointer truncate text-left text-(--fnx-fg) hover:text-(--fnx-accent)"
                              >
                                 {h.title || h.url}
                              </button>
                              <button
                                 type="button"
                                 onClick={() =>
                                    sendIpc({
                                       type: 'DELETE_HISTORY_ITEM',
                                       url: h.url,
                                    })
                                 }
                                 className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                              >
                                 <Trash2 className="h-3 w-3" />
                              </button>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            </div>
         </DisclosureSection>
      </div>
   );
};
