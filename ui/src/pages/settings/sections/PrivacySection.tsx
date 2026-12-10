import React, { useEffect, useState } from 'react';
import {
   Cloud,
   Download,
   ExternalLink,
   FolderOpen,
   RefreshCw,
   Trash2,
   Upload,
} from 'lucide-react';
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
   pickJsonFile,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';

export const PrivacySection: React.FC = () => {
   const {
      payload,
      config,
      zh,
      isMobile,
      detectedBrowsers,
      showToast,
      updateConfig,
   } = useSettings();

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
   const [proxyServer, setProxyServer] = useState(config.proxy_server || '');

   useEffect(() => {
      setSyncUrl(config.sync_url || '');
      setSyncUser(config.sync_username || '');
      setSyncToken(config.sync_token || '');
      setSyncDevName(config.sync_device_name || '');
      setSyncPass(config.sync_vault_passphrase || '');
      setProxyServer(config.proxy_server || '');
   }, [
      config.sync_url,
      config.sync_username,
      config.sync_token,
      config.sync_device_name,
      config.sync_vault_passphrase,
      config.proxy_server,
   ]);

   const rawSyncProvider = (config.sync_provider || '').toLowerCase();
   const syncProvider = (
      rawSyncProvider === 'github_gist' ? 'gist' : rawSyncProvider
   ) as '' | 'webdav' | 'gist';
   const proxyMode = (config.proxy_mode || 'system') as
      | 'system'
      | 'direct'
      | 'custom';
   const privateDomains = config.private_history_domains ?? [];
   const sharedTabs = payload.shared_tabs ?? [];
   const sitePermissions = payload.site_permissions ?? {};
   const permOrigins = Object.keys(sitePermissions);
   const historyPreview = (payload.history ?? []).slice(0, 8);

   return (
      <div>
         <SectionHeader
            title={zh ? '隐私、同步与数据' : 'Privacy & Data'}
            desc={
               zh
                  ? '保护浏览隐私、清理站点数据、配置 WebDAV / GitHub Gist 云同步与网络代理，或一键导入其他浏览器数据。'
                  : 'Manage HTTPS-First, tracking cleanup, WebDAV/Gist cloud sync, browser import, proxy, and site permissions.'
            }
            actions={
               <>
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
                              zh
                                 ? '正在导入完整备份配置…'
                                 : 'Importing full setup bundle...',
                           );
                        })
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入完整备份' : 'Import setup'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_FULL_SETUP' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出完整备份' : 'Export setup'}
                  </Button>
               </>
            }
         />

         <GroupLabel>{zh ? '隐私防护' : 'Privacy Protections'}</GroupLabel>
         <SettingCard>
            <SettingRow
               label={
                  zh
                     ? '始终优先使用 HTTPS (HTTPS-First)'
                     : 'Always use HTTPS (HTTPS-First)'
               }
               hint={
                  zh
                     ? '自动将明文 HTTP 请求升级为加密 HTTPS 连接。'
                     : 'Automatically upgrades plain HTTP navigations to HTTPS.'
               }
            >
               <Switch
                  checked={config.https_first !== false}
                  onChange={(v) => updateConfig({ https_first: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '自动净化 URL 追踪参数并跳过跳转页'
                     : 'Strip tracking parameters & skip redirects'
               }
               hint={
                  zh
                     ? '移除 utm_*、fbclid、spm 等追踪尾巴，直接抵达目标网址。'
                     : 'Removes utm_*, fbclid, gclid, and redirect wrappers.'
               }
            >
               <Switch
                  checked={config.clean_urls !== false}
                  onChange={(v) => updateConfig({ clean_urls: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '历史与最近关闭中自动过滤 18+ 页面'
                     : 'Auto-filter 18+ pages from history'
               }
               hint={
                  zh
                     ? '不记录敏感站点到历史记录和最近关闭列表。'
                     : 'Prevents adult sites from being recorded in history.'
               }
            >
               <div className="flex items-center gap-2">
                  <Button
                     size="sm"
                     onClick={() => {
                        sendIpc({ type: 'PURGE_NSFW_HISTORY' });
                        showToast(
                           zh
                              ? '已清理匹配的历史记录'
                              : 'Purged matching history entries',
                        );
                     }}
                  >
                     {zh ? '清理已有记录' : 'Purge'}
                  </Button>
                  <Switch
                     checked={config.filter_nsfw_history !== false}
                     onChange={(v) => updateConfig({ filter_nsfw_history: v })}
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '重启时不恢复敏感标签页'
                     : 'Do not restore sensitive tabs on restart'
               }
               hint={
                  zh
                     ? '会话恢复时自动跳过敏感或隐私域名。'
                     : 'Excludes sensitive sites from startup session restore.'
               }
            >
               <Switch
                  checked={config.filter_nsfw_session !== false}
                  onChange={(v) => updateConfig({ filter_nsfw_session: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh ? '默认开启无痕 / 隐私模式' : 'Private / Incognito mode'
               }
               hint={
                  zh
                     ? '不向磁盘写入浏览历史与搜索记录。'
                     : 'Avoid persisting browsing and search history to disk.'
               }
            >
               <Switch
                  checked={Boolean(config.incognito)}
                  onChange={(v) => updateConfig({ incognito: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '密码保存提示与表单自动填充'
                     : 'Password prompt & form autofill'
               }
               hint={
                  zh
                     ? '登录时询问是否保存到本地保险库，并启用常用表单自动填充。'
                     : 'Offer to save credentials and autofill form fields.'
               }
            >
               <div className="flex items-center gap-4 text-[12px] text-(--fnx-secondary)">
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '保存密码' : 'Passwords'}</span>
                     <Switch
                        checked={config.password_autosave !== false}
                        onChange={(v) => updateConfig({ password_autosave: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '自动填充' : 'Autofill'}</span>
                     <Switch
                        checked={config.general_autofill !== false}
                        onChange={(v) => updateConfig({ general_autofill: v })}
                     />
                  </label>
               </div>
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '自定义隐私域名（永不写入历史）'
                     : 'Custom private domains'
               }
               hint={
                  zh
                     ? '访问以下域名时自动免记录浏览历史。'
                     : 'Visits to these domains are never written to history.'
               }
               alignTop
            >
               <div className="w-full max-w-[380px]">
                  <DomainTagEditor
                     items={privateDomains}
                     placeholder="private.example.com"
                     addLabel={zh ? '+ 添加' : '+ Add'}
                     emptyText={
                        zh ? '暂无自定义隐私域名' : 'No private domains'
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
               </div>
            </SettingRow>
         </SettingCard>

         {/* Clear data & Storage */}
         <GroupLabel>
            {zh ? '数据清理与本地目录' : 'Clear Browsing Data & Storage'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '浏览数据与缓存清理' : 'Profile storage & cache'}
               hint={
                  payload.data_dir ||
                  (zh
                     ? '按时间范围清理或直接清除全部历史、Cookie 与缓存。'
                     : 'Clear history, cookies, and site cache.')
               }
            >
               <div className="flex flex-wrap justify-end gap-1.5">
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({
                           type: 'HUD_ACTION',
                           action: 'open_clear_data',
                        })
                     }
                  >
                     {zh ? '按时间段清理…' : 'Clear by range...'}
                  </Button>
                  <ConfirmButton
                     label={zh ? '清空历史' : 'Clear history'}
                     onConfirm={() => {
                        sendIpc({ type: 'CLEAR_HISTORY' });
                        showToast(
                           zh ? '已清空浏览历史' : 'Cleared browsing history',
                        );
                     }}
                  />
                  <ConfirmButton
                     label={zh ? '清空缓存与 Cookie' : 'Clear cache & cookies'}
                     onConfirm={() => {
                        sendIpc({ type: 'CLEAR_SITE_DATA' });
                        showToast(
                           zh
                              ? '已清空站点缓存与 Cookie'
                              : 'Cleared cache and cookies',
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
                           {zh ? '数据目录' : 'Profile folder'}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() =>
                              sendIpc({ type: 'OPEN_DOWNLOADS_DIR' })
                           }
                        >
                           {zh ? '下载目录' : 'Downloads'}
                        </Button>
                     </>
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         {/* Cloud Sync (Collapsible unless enabled) */}
         <DisclosureSection
            title={
               zh
                  ? '跨设备云同步 (WebDAV / GitHub Gist)'
                  : 'Cloud Sync (WebDAV / GitHub Gist)'
            }
            desc={
               zh
                  ? '将书签、历史、密码库与云标签同步到你自己的 WebDAV 或 GitHub Gist。'
                  : 'Sync bookmarks, history, encrypted vault, and shared tabs via WebDAV or GitHub Gist.'
            }
            badge={
               syncProvider === 'webdav'
                  ? 'WebDAV'
                  : syncProvider === 'gist'
                    ? 'GitHub Gist'
                    : zh
                      ? '未启用'
                      : 'Off'
            }
            defaultOpen={syncProvider !== ''}
         >
            <div className="space-y-3 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-4">
               <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                     <Cloud className="h-4 w-4 text-(--fnx-accent)" />
                     <span className="text-[13px] font-medium text-(--fnx-fg)">
                        {zh ? '同步服务商' : 'Sync Provider'}
                     </span>
                     {config.sync_last_at ? (
                        <span className="text-[11.5px] text-(--fnx-muted)">
                           · {zh ? '上次同步：' : 'Last sync: '}
                           {formatTimeAgo(config.sync_last_at, zh)}
                        </span>
                     ) : null}
                  </div>
                  <SegmentedControl
                     value={syncProvider}
                     options={[
                        { value: '', label: zh ? '关闭' : 'Off' },
                        { value: 'webdav', label: 'WebDAV' },
                        { value: 'gist', label: 'GitHub Gist' },
                     ]}
                     onChange={(v) => updateConfig({ sync_provider: v })}
                  />
               </div>

               {syncProvider !== '' && (
                  <div className="space-y-2.5 border-t border-(--fnx-border) pt-3">
                     <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                           value={syncUrl}
                           onChange={(e) => setSyncUrl(e.target.value)}
                           placeholder={
                              syncProvider === 'webdav'
                                 ? 'https://dav.example.com/fynexo/sync.json'
                                 : zh
                                   ? 'Gist ID（留空自动创建）'
                                   : 'Gist ID (leave blank to auto-create)'
                           }
                           className="h-8 font-mono text-[12px]"
                        />
                        {syncProvider === 'webdav' && (
                           <Input
                              value={syncUser}
                              onChange={(e) => setSyncUser(e.target.value)}
                              placeholder={
                                 zh ? 'WebDAV 用户名' : 'WebDAV username'
                              }
                              className="h-8 text-[12px]"
                           />
                        )}
                        <Input
                           type="password"
                           value={syncToken}
                           onChange={(e) => setSyncToken(e.target.value)}
                           placeholder={
                              syncProvider === 'webdav'
                                 ? zh
                                    ? 'WebDAV 密码 / 应用令牌'
                                    : 'WebDAV password / app token'
                                 : 'GitHub Personal Access Token (gist scope)'
                           }
                           className="h-8 font-mono text-[12px]"
                        />
                        <Input
                           value={syncDevName}
                           onChange={(e) => setSyncDevName(e.target.value)}
                           placeholder={
                              zh
                                 ? '设备名称（如 My-PC）'
                                 : 'Device name (e.g. Work-PC)'
                           }
                           className="h-8 text-[12px]"
                        />
                     </div>

                     <div className="flex flex-wrap items-center gap-4 text-[12px] text-(--fnx-secondary)">
                        <label className="inline-flex items-center gap-1.5">
                           <span>{zh ? '自动同步' : 'Auto sync'}</span>
                           <Switch
                              checked={Boolean(config.sync_auto)}
                              onChange={(v) => updateConfig({ sync_auto: v })}
                           />
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                           <span>{zh ? '同步历史' : 'Sync history'}</span>
                           <Switch
                              checked={config.sync_history !== false}
                              onChange={(v) =>
                                 updateConfig({ sync_history: v })
                              }
                           />
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                           <span>
                              {zh ? '端到端加密同步密码库' : 'E2EE Vault sync'}
                           </span>
                           <Switch
                              checked={Boolean(config.sync_vault)}
                              onChange={(v) => updateConfig({ sync_vault: v })}
                           />
                        </label>
                     </div>

                     {config.sync_vault && (
                        <Input
                           type="password"
                           value={syncPass}
                           onChange={(e) => setSyncPass(e.target.value)}
                           placeholder={
                              zh
                                 ? '密码库端到端加密口令（本地加解密）'
                                 : 'Vault E2EE sync passphrase'
                           }
                           className="h-8 font-mono text-[12px]"
                        />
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
                                 zh
                                    ? '已保存同步凭据'
                                    : 'Saved sync credentials',
                              )
                           }
                        >
                           {zh ? '保存凭据' : 'Save'}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'CLOUD_SYNC_NOW' })}
                        >
                           {zh ? '双向同步' : 'Sync now'}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'CLOUD_SYNC_PULL' })}
                        >
                           {zh ? '拉取云端' : 'Pull'}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'CLOUD_SYNC_PUSH' })}
                        >
                           {zh ? '推送云端' : 'Push'}
                        </Button>
                     </div>
                  </div>
               )}

               {sharedTabs.length > 0 && (
                  <div className="border-t border-(--fnx-border) pt-3">
                     <div className="mb-2 text-[12px] font-medium text-(--fnx-secondary)">
                        {zh
                           ? '来自其他设备的共享标签页'
                           : 'Shared tabs across devices'}
                     </div>
                     <div className="space-y-1.5">
                        {sharedTabs.map((item) => (
                           <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5 text-[12px]"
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
                                 {zh ? '打开' : 'Open'}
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
         </DisclosureSection>

         {/* One-Click Browser Importer */}
         {!isMobile && (
            <>
               <GroupLabel>
                  {zh
                     ? '一键导入其他浏览器数据'
                     : 'Import from Chrome / Edge / Brave / Firefox'}
               </GroupLabel>
               <div className="space-y-3 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                     <div className="flex flex-wrap items-center gap-4 text-[12px] text-(--fnx-secondary)">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impBm}
                              onChange={(e) => setImpBm(e.target.checked)}
                           />
                           <span>{zh ? '书签' : 'Bookmarks'}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impHist}
                              onChange={(e) => setImpHist(e.target.checked)}
                           />
                           <span>{zh ? '历史' : 'History'}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                           <input
                              type="checkbox"
                              checked={impEng}
                              onChange={(e) => setImpEng(e.target.checked)}
                           />
                           <span>{zh ? '搜索引擎' : 'Search engines'}</span>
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
                           {zh ? '扫描本机浏览器' : 'Scan browsers'}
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
                              {zh ? '全部导入' : 'Import all'}
                           </Button>
                        )}
                     </div>
                  </div>

                  {detectedBrowsers && detectedBrowsers.length > 0 ? (
                     <div className="space-y-1.5">
                        {detectedBrowsers.map((prof) => (
                           <div
                              key={prof.id}
                              className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-3 py-2"
                           >
                              <div className="min-w-0">
                                 <div className="text-[12.5px] font-medium text-(--fnx-fg)">
                                    {prof.display_name || prof.browser}
                                 </div>
                                 <div className="text-[11px] text-(--fnx-muted)">
                                    {prof.bookmark_count_hint
                                       ? `${prof.bookmark_count_hint} ${zh ? '条书签' : 'bookmarks'}`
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
                                 {zh ? '导入' : 'Import'}
                              </Button>
                           </div>
                        ))}
                     </div>
                  ) : (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {detectedBrowsers === null
                           ? zh
                              ? '点击“扫描本机浏览器”自动发现已安装的 Chrome / Edge / Brave / Firefox 配置。'
                              : 'Click "Scan browsers" to detect local Chrome, Edge, Brave, or Firefox profiles.'
                           : zh
                             ? '未检测到可导入的本机浏览器配置。'
                             : 'No importable local browser profiles found.'}
                     </div>
                  )}
               </div>
            </>
         )}

         {/* Network Proxy, Site Permissions & History Preview (Collapsible) */}
         <DisclosureSection
            title={
               zh
                  ? '网络代理、站点权限与最近历史'
                  : 'Network Proxy, Site Permissions & Recent History'
            }
            desc={
               zh
                  ? '配置自定义 HTTP/SOCKS5 代理、重置已授权站点权限或快速清理近期记录。'
                  : 'Configure custom HTTP/SOCKS5 proxy, manage saved site permissions, and review recent history.'
            }
            badge={
               proxyMode === 'custom'
                  ? zh
                     ? '自定义代理'
                     : 'Custom Proxy'
                  : permOrigins.length > 0
                    ? `${permOrigins.length} ${zh ? '站点权限' : 'perms'}`
                    : undefined
            }
            defaultOpen={proxyMode === 'custom'}
         >
            {!isMobile && (
               <SettingCard>
                  <SettingRow
                     label={zh ? '代理模式 (HTTP / SOCKS5)' : 'Proxy mode'}
                     hint={
                        zh
                           ? '修改代理设置后需重启浏览器生效。'
                           : 'Restart browser after updating proxy settings.'
                     }
                     alignTop={proxyMode === 'custom'}
                  >
                     <div className="flex w-full max-w-[380px] flex-col items-end gap-2">
                        <SegmentedControl
                           value={proxyMode}
                           options={[
                              {
                                 value: 'system',
                                 label: zh ? '跟随系统' : 'System',
                              },
                              {
                                 value: 'direct',
                                 label: zh ? '直连' : 'Direct',
                              },
                              {
                                 value: 'custom',
                                 label: zh ? '自定义' : 'Custom',
                              },
                           ]}
                           onChange={(v) => updateConfig({ proxy_mode: v })}
                        />
                        {proxyMode === 'custom' && (
                           <div className="flex w-full gap-1.5">
                              <Input
                                 value={proxyServer}
                                 onChange={(e) =>
                                    setProxyServer(e.target.value)
                                 }
                                 placeholder="socks5://127.0.0.1:7890"
                                 className="h-8 flex-1 font-mono text-[12px]"
                              />
                              <Button
                                 size="sm"
                                 variant="primary"
                                 onClick={() =>
                                    updateConfig(
                                       {
                                          proxy_mode: 'custom',
                                          proxy_server: proxyServer.trim(),
                                       },
                                       zh
                                          ? '已保存代理服务器，重启生效'
                                          : 'Saved proxy server (restart to apply)',
                                    )
                                 }
                              >
                                 {zh ? '保存' : 'Save'}
                              </Button>
                           </div>
                        )}
                     </div>
                  </SettingRow>
               </SettingCard>
            )}

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
               <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                     <span className="text-[13px] font-medium text-(--fnx-fg)">
                        {zh ? '已授权站点权限' : 'Site Permissions'}
                     </span>
                     {permOrigins.length > 0 && (
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() =>
                              sendIpc({ type: 'CLEAR_SITE_PERMISSIONS' })
                           }
                        >
                           {zh ? '全部重置' : 'Reset all'}
                        </Button>
                     )}
                  </div>
                  {permOrigins.length === 0 ? (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {zh
                           ? '暂无已记忆的摄像头 / 麦克风 / 定位权限。'
                           : 'No saved site permissions.'}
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
                                 className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5 text-[12px]"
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
                                    {zh ? '重置' : 'Reset'}
                                 </Button>
                              </div>
                           );
                        })}
                     </div>
                  )}
               </div>

               <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                     <span className="text-[13px] font-medium text-(--fnx-fg)">
                        {zh ? '最近浏览历史' : 'Recent History'}
                     </span>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                           sendIpc({ type: 'NEW_TAB', url: 'fynexo://history' })
                        }
                     >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {zh ? '全部历史' : 'View all'}
                     </Button>
                  </div>
                  {historyPreview.length === 0 ? (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {zh ? '暂无浏览记录。' : 'No recent history.'}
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
                                 className="cursor-pointer text-(--fnx-muted) hover:text-[#f87171]"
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
