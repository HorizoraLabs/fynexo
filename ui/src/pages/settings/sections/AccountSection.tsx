import React, { useEffect, useState } from 'react';
import {
   Cloud,
   Download,
   Plus,
   RefreshCw,
   Trash2,
   Upload,
} from 'lucide-react';
import { Button, Input, Select, SettingRow, Switch } from '@/components/Primitives';
import { formatTimeAgo, sendIpc } from '@/lib/ipc';
import {
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

export const AccountSection: React.FC = () => {
   const {
      payload,
      config,
      zh,
      isMobile,
      detectedBrowsers,
      showToast,
      updateConfig,
   } = useSettings();

   const [newProfileName, setNewProfileName] = useState('');
   const [impBm, setImpBm] = useState(true);
   const [impHist, setImpHist] = useState(true);
   const [impEng, setImpEng] = useState(true);

   const [syncUrl, setSyncUrl] = useState(config.sync_url || '');
   const [syncUser, setSyncUser] = useState(config.sync_username || '');
   const [syncToken, setSyncToken] = useState(config.sync_token || '');
   const [syncDevName, setSyncDevName] = useState(
      config.sync_device_name || '',
   );
   const [syncPass, setSyncPass] = useState(config.sync_vault_passphrase || '');

   useEffect(() => {
      setSyncUrl(config.sync_url || '');
      setSyncUser(config.sync_username || '');
      setSyncToken(config.sync_token || '');
      setSyncDevName(config.sync_device_name || '');
      setSyncPass(config.sync_vault_passphrase || '');
   }, [
      config.sync_url,
      config.sync_username,
      config.sync_token,
      config.sync_device_name,
      config.sync_vault_passphrase,
   ]);

   const profiles = payload.profiles ?? [];
   const activeProfileId = payload.active_profile_id || 'default';
   const sharedTabs = payload.shared_tabs ?? [];
   const rawSyncProvider = (config.sync_provider || '').toLowerCase();
   const syncProvider = (
      rawSyncProvider === 'github_gist' ? 'gist' : rawSyncProvider
   ) as '' | 'webdav' | 'gist';

   return (
      <div>
         <SectionHeader title={translate(zh, 'settings.account.account')} />

         <SettingCard>
            {/* 1. Full Setup Backup & Restore */}
            <SettingRow
               label={translate(zh, 'settings.account.backup_restore')}
               hint={
                  translate(zh, 'settings.account.export_or_import_your_complete_fynexo_setu')
               }
            >
               <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                     size="sm"
                     onClick={() =>
                        pickJsonFile((json, filename) => {
                           sendIpc({
                              type: 'IMPORT_FULL_SETUP_JSON',
                              json,
                              filename,
                           });
                           showToast(
                              translate(zh, 'settings.account.importing_full_setup_bundle'),
                           );
                        })
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.account.import_setup')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_FULL_SETUP' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.account.export_setup')}
                  </Button>
               </div>
            </SettingRow>

            {/* 2. Cloud Sync Provider */}
            <SettingRow
               label={translate(zh, 'settings.account.cloud_sync')}
               hint={
                  config.sync_last_at
                     ? zh
                        ? `通过 WebDAV 或 GitHub Gist 同步书签、历史与密码库 · 上次同步：${formatTimeAgo(config.sync_last_at, true)}`
                        : `Sync bookmarks, history, and encrypted vault · Last sync: ${formatTimeAgo(config.sync_last_at, false)}`
                     : translate(zh, 'settings.account.sync_bookmarks_history_encrypted_vault_and')
               }
            >
               <SegmentedControl
                  value={syncProvider}
                  options={[
                     { value: '', label: translate(zh, 'settings.account.off') },
                     { value: 'webdav', label: 'WebDAV' },
                     { value: 'gist', label: 'GitHub Gist' },
                  ]}
                  onChange={(v) => updateConfig({ sync_provider: v })}
               />
            </SettingRow>
         </SettingCard>

         {/* Cloud Sync Credentials & Controls (when enabled) */}
         {syncProvider !== '' && (
            <div className="mt-4 space-y-3 rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-4">
               <div className="flex items-center gap-2 text-[13px] font-medium text-(--fnx-fg)">
                  <Cloud className="h-4 w-4 text-(--fnx-accent)" />
                  <span>
                     {syncProvider === 'webdav'
                        ? translate(zh, 'settings.account.webdav_credentials')
                        : translate(zh, 'settings.account.github_gist_credentials')}
                  </span>
               </div>

               <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {syncProvider === 'webdav'
                           ? translate(zh, 'settings.account.lbl_webdav_url')
                           : translate(zh, 'settings.account.lbl_gist_id')}
                     </span>
                     <Input
                        value={syncUrl}
                        onChange={(e) => setSyncUrl(e.target.value)}
                        placeholder={
                           syncProvider === 'webdav'
                              ? 'https://dav.example.com/fynexo/sync.json'
                              : translate(zh, 'settings.account.gist_id_leave_blank_to_auto_create')
                        }
                        className="h-8 font-mono text-[12px]"
                     />
                  </label>
                  {syncProvider === 'webdav' && (
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.account.lbl_username')}
                        </span>
                        <Input
                           value={syncUser}
                           onChange={(e) => setSyncUser(e.target.value)}
                           placeholder={translate(zh, 'settings.account.webdav_username')}
                           className="h-8 text-[12px]"
                        />
                     </label>
                  )}
                  <label className="flex flex-col gap-1">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {syncProvider === 'webdav'
                           ? translate(zh, 'settings.account.lbl_password_token')
                           : translate(zh, 'settings.account.lbl_github_token')}
                     </span>
                     <Input
                        type="password"
                        value={syncToken}
                        onChange={(e) => setSyncToken(e.target.value)}
                        placeholder={
                           syncProvider === 'webdav'
                              ? translate(zh, 'settings.account.webdav_password_app_token')
                              : 'GitHub Personal Access Token (gist scope)'
                        }
                        className="h-8 font-mono text-[12px]"
                     />
                  </label>
                  <label
                     className={`flex flex-col gap-1 ${
                        syncProvider === 'gist' ? 'sm:col-span-2' : ''
                     }`}
                  >
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.account.lbl_device_name')}
                     </span>
                     <Input
                        value={syncDevName}
                        onChange={(e) => setSyncDevName(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.account.device_name_e_g_work_pc')
                        }
                        className="h-8 text-[12px]"
                     />
                  </label>
               </div>

               <div className="divide-y divide-(--fnx-hairline) border-t border-b border-(--fnx-hairline)">
                  <div className="flex items-center justify-between py-2.5 text-[12.5px] text-(--fnx-fg)">
                     <span>{translate(zh, 'settings.account.auto_sync')}</span>
                     <Switch
                        checked={Boolean(config.sync_auto)}
                        onChange={(v) => updateConfig({ sync_auto: v })}
                     />
                  </div>
                  {config.sync_auto && (
                     <div className="flex items-center justify-between py-2.5 text-[12.5px] text-(--fnx-fg)">
                        <span>{translate(zh, 'settings.account.sync_interval')}</span>
                        <Select
                           value={String(config.sync_interval_minutes || 30)}
                           onChange={(e) =>
                              updateConfig({
                                 sync_interval_minutes: Number(e.target.value) || 30,
                              })
                           }
                           className="h-8 w-36 text-[12px]"
                        >
                           <option value="15">
                              {translate(zh, 'settings.account.every_15_min')}
                           </option>
                           <option value="30">
                              {translate(zh, 'settings.account.every_30_min')}
                           </option>
                           <option value="60">
                              {translate(zh, 'settings.account.every_60_min')}
                           </option>
                           <option value="180">
                              {translate(zh, 'settings.account.every_3_hours')}
                           </option>
                        </Select>
                     </div>
                  )}
                  <div className="flex items-center justify-between py-2.5 text-[12.5px] text-(--fnx-fg)">
                     <span>{translate(zh, 'settings.account.sync_history')}</span>
                     <Switch
                        checked={config.sync_history !== false}
                        onChange={(v) => updateConfig({ sync_history: v })}
                     />
                  </div>
                  <div className="flex items-center justify-between py-2.5 text-[12.5px] text-(--fnx-fg)">
                     <span>
                        {translate(zh, 'settings.account.e2ee_vault_sync')}
                     </span>
                     <Switch
                        checked={Boolean(config.sync_vault)}
                        onChange={(v) => updateConfig({ sync_vault: v })}
                     />
                  </div>
               </div>

               {config.sync_vault && (
                  <label className="flex flex-col gap-1">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.account.lbl_vault_passphrase')}
                     </span>
                     <Input
                        type="password"
                        value={syncPass}
                        onChange={(e) => setSyncPass(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.account.vault_e2ee_sync_passphrase')
                        }
                        className="h-8 font-mono text-[12px]"
                     />
                  </label>
               )}

               <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() =>
                        updateConfig(
                           {
                              sync_url: syncUrl.trim(),
                              sync_username: syncUser.trim(),
                              sync_token: syncToken.trim(),
                              sync_device_name: syncDevName.trim(),
                              sync_vault_passphrase: syncPass,
                           },
                           translate(zh, 'settings.account.saved_sync_credentials'),
                        )
                     }
                  >
                     {translate(zh, 'settings.account.save')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'CLOUD_SYNC_NOW' })}
                  >
                     {translate(zh, 'settings.account.sync_now')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'CLOUD_SYNC_PULL' })}
                  >
                     {translate(zh, 'settings.account.pull')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'CLOUD_SYNC_PUSH' })}
                  >
                     {translate(zh, 'settings.account.push')}
                  </Button>
               </div>

               {sharedTabs.length > 0 && (
                  <div className="border-t border-(--fnx-hairline) pt-3">
                     <div className="mb-2 text-[12px] font-medium text-(--fnx-secondary)">
                        {translate(zh, 'settings.account.shared_tabs_across_devices')}
                     </div>
                     <div className="space-y-1.5">
                        {sharedTabs.map((item) => (
                           <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5 text-[12px]"
                           >
                              <div className="min-w-0 flex-1">
                                 <div className="truncate font-medium text-(--fnx-fg)">
                                    {item.title || item.url}
                                 </div>
                                 <div className="truncate font-mono text-[11px] text-(--fnx-muted)">
                                    {item.device ? `[${item.device}] ` : ''}
                                    {item.url}
                                 </div>
                              </div>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() =>
                                    sendIpc({
                                       type: 'OPEN_SHARED_TAB',
                                       id: item.id,
                                       url: item.url,
                                       dismiss: false,
                                    })
                                 }
                              >
                                 {translate(zh, 'settings.account.open')}
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() =>
                                    sendIpc({
                                       type: 'DISMISS_SHARED_TAB',
                                       id: item.id,
                                    })
                                 }
                              >
                                 ×
                              </Button>
                           </div>
                        ))}
                     </div>
                  </div>
               )}
            </div>
         )}

         {/* 3. Import from Other Browsers */}
         {!isMobile && (
            <>
               <GroupLabel>
                  {translate(zh, 'settings.account.import_from_chrome_edge_brave_firefox')}
               </GroupLabel>
               <div className="rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                     <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-(--fnx-secondary)">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impBm}
                              onChange={(e) => setImpBm(e.target.checked)}
                              className="accent-(--fnx-accent)"
                           />
                           <span>{translate(zh, 'settings.account.bookmarks')}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impHist}
                              onChange={(e) => setImpHist(e.target.checked)}
                              className="accent-(--fnx-accent)"
                           />
                           <span>{translate(zh, 'settings.account.history')}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impEng}
                              onChange={(e) => setImpEng(e.target.checked)}
                              className="accent-(--fnx-accent)"
                           />
                           <span>{translate(zh, 'settings.account.search_engines')}</span>
                        </label>
                     </div>
                     <div className="flex gap-1.5">
                        <Button
                           size="sm"
                           onClick={() =>
                              sendIpc({ type: 'DETECT_BROWSER_PROFILES' })
                           }
                        >
                           <RefreshCw className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.account.scan_browsers')}
                        </Button>
                        {detectedBrowsers && detectedBrowsers.length > 0 && (
                           <Button
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                 sendIpc({
                                    type: 'IMPORT_BROWSER_PROFILE',
                                    profile_id: '__all__',
                                    bookmarks: impBm,
                                    history: impHist,
                                    search_engines: impEng,
                                 })
                              }
                           >
                              {translate(zh, 'settings.account.import_all')}
                           </Button>
                        )}
                     </div>
                  </div>

                  {detectedBrowsers && detectedBrowsers.length > 0 ? (
                     <div className="divide-y divide-(--fnx-hairline) border-t border-(--fnx-hairline)">
                        {detectedBrowsers.map((prof) => (
                           <div
                              key={prof.id}
                              className="flex items-center justify-between gap-2 py-2.5"
                           >
                              <div className="min-w-0">
                                 <div className="text-[13px] font-medium text-(--fnx-fg)">
                                    {prof.display_name || prof.browser}
                                 </div>
                                 <div className="text-[11.5px] text-(--fnx-muted)">
                                    {prof.bookmark_count_hint
                                       ? `${prof.bookmark_count_hint} ${translate(zh, 'settings.account.bookmarks_2')}`
                                       : prof.browser}
                                 </div>
                              </div>
                              <Button
                                 size="sm"
                                 onClick={() =>
                                    sendIpc({
                                       type: 'IMPORT_BROWSER_PROFILE',
                                       profile_id: prof.id,
                                       bookmarks: impBm,
                                       history: impHist,
                                       search_engines: impEng,
                                    })
                                 }
                              >
                                 {translate(zh, 'settings.account.import')}
                              </Button>
                           </div>
                        ))}
                     </div>
                  ) : (
                     <div className="border-t border-(--fnx-hairline) py-3 text-[12px] text-(--fnx-muted)">
                        {detectedBrowsers === null
                           ? translate(zh, 'settings.account.click_scan_browsers_to_detect_local_chrome')
                           : translate(zh, 'settings.account.no_importable_local_browser_profiles_found')}
                     </div>
                  )}
               </div>
            </>
         )}

         {/* 4. Local Browser Profiles */}
         {!isMobile && (
            <>
               <GroupLabel>
                  {translate(zh, 'settings.account.browser_profiles')}
               </GroupLabel>
               <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                  {profiles.map((p) => (
                     <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-2.5"
                     >
                        <div className="flex items-center gap-2.5">
                           <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                 background:
                                    p.avatar_color || 'var(--fnx-accent)',
                              }}
                           />
                           <span className="text-[13px] font-medium text-(--fnx-fg)">
                              {p.name}
                           </span>
                           {p.id === activeProfileId && (
                              <span className="rounded-full bg-(--fnx-accent-bg) px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-accent-text)">
                                 {translate(zh, 'settings.account.active')}
                              </span>
                           )}
                        </div>
                        <div className="flex items-center gap-1">
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                 sendIpc({ type: 'LAUNCH_PROFILE', id: p.id })
                              }
                           >
                              {translate(zh, 'settings.account.launch')}
                           </Button>
                           {p.id !== 'default' && p.id !== activeProfileId && (
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() =>
                                    sendIpc({
                                       type: 'DELETE_PROFILE',
                                       id: p.id,
                                    })
                                 }
                              >
                                 <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                              </Button>
                           )}
                        </div>
                     </div>
                  ))}
                  <div className="flex items-center gap-2 py-3">
                     <Input
                        value={newProfileName}
                        onChange={(e) => setNewProfileName(e.target.value)}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter' && newProfileName.trim()) {
                              sendIpc({
                                 type: 'CREATE_PROFILE',
                                 name: newProfileName.trim(),
                              });
                              setNewProfileName('');
                           }
                        }}
                        placeholder={
                           translate(zh, 'settings.account.new_profile_name')
                        }
                        className="h-8 flex-1 text-[12px]"
                     />
                     <Button
                        disabled={!newProfileName.trim()}
                        onClick={() => {
                           sendIpc({
                              type: 'CREATE_PROFILE',
                              name: newProfileName.trim(),
                           });
                           setNewProfileName('');
                        }}
                     >
                        <Plus className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.account.new')}
                     </Button>
                  </div>
               </div>
            </>
         )}
      </div>
   );
};
