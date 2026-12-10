import React, { useState } from 'react';
import {
   Download,
   Lock,
   Plus,
   RefreshCw,
   Shield,
   ShieldAlert,
   Trash2,
   Unlock,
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
   DisclosureSection,
   DomainTagEditor,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';

const BUILTIN_SUB_LABELS: Record<string, { zh: string; en: string }> = {
   peter_lowe: { zh: 'Peter Lowe 广告与追踪规则库', en: "Peter Lowe's Ad & Tracking List" },
   easylist: { zh: 'EasyList（通用广告规则）', en: 'EasyList (General Ads)' },
   easyprivacy: { zh: 'EasyPrivacy（追踪器防护）', en: 'EasyPrivacy (Trackers)' },
   easylist_china: { zh: 'EasyList China（中文广告规则）', en: 'EasyList China (Chinese Ads)' },
   hagezi_gambling: { zh: 'HaGeZi 赌博网站拦截库', en: 'HaGeZi Gambling Blocklist' },
   hagezi_nsfw: { zh: 'HaGeZi NSFW / 18+ 拦截库', en: 'HaGeZi NSFW / 18+ Blocklist' },
};

export const ShieldSection: React.FC = () => {
   const {
      payload,
      config,
      adblock,
      zh,
      showToast,
      updateConfig,
      saveAdblock,
   } = useSettings();

   const [subName, setSubName] = useState('');
   const [subUrl, setSubUrl] = useState('');
   const [subKind, setSubKind] = useState('adblock');
   const [cosHost, setCosHost] = useState('');
   const [cosSel, setCosSel] = useState('');

   // Shield PIN panel
   const [pinMode, setPinMode] = useState<'none' | 'set' | 'unlock'>('none');
   const [pin1, setPin1] = useState('');
   const [pin2, setPin2] = useState('');

   const pinSet = Boolean(payload.shield_pin_set);
   const pinUnlocked = Boolean(payload.shield_pin_unlocked);
   const shieldLocked = pinSet && !pinUnlocked;

   const androidBlocked =
      typeof window.__fynexo_android__?.getSessionBlockedAds === 'function'
         ? Number(window.__fynexo_android__.getSessionBlockedAds()) || 0
         : 0;
   const totalBlocked = (Number(payload.blocked_ads) || 0) + androidBlocked;

   const subscriptions = adblock.subscriptions ?? [];
   const whitelisted = adblock.whitelisted_domains ?? [];
   const customBlocked = adblock.custom_blocked_domains ?? [];
   const siteBlacklist = adblock.site_blacklist ?? [];
   const contentAllow = adblock.content_filter_allowlist ?? [];
   const popupAllow = adblock.popup_allowed_domains ?? [];
   const cosmeticRules = adblock.cosmetic_rules ?? [];

   const submitPin = () => {
      const p1 = pin1.trim();
      if (!p1) return;
      if (pinMode === 'set') {
         if (!/^[A-Za-z0-9]{4,12}$/.test(p1)) {
            showToast(
               zh
                  ? 'PIN 需为 4–12 位字母或数字'
                  : 'PIN must be 4–12 alphanumeric characters',
            );
            return;
         }
         if (p1 !== pin2.trim()) {
            showToast(
               zh ? '两次输入的 PIN 不一致' : 'PIN entries do not match',
            );
            return;
         }
         sendIpc({ type: 'SHIELD_SET_PIN', pin: p1 });
      } else if (pinMode === 'unlock') {
         sendIpc({ type: 'SHIELD_VERIFY_PIN', pin: p1 });
      }
      setPinMode('none');
      setPin1('');
      setPin2('');
   };

   const addDomainList = (
      field:
         | 'whitelisted_domains'
         | 'custom_blocked_domains'
         | 'site_blacklist'
         | 'content_filter_allowlist'
         | 'popup_allowed_domains',
      dom: string,
   ) => {
      const list = adblock[field] ?? [];
      if (list.includes(dom)) return;
      saveAdblock({ ...adblock, [field]: [...list, dom] });
   };

   const removeDomainList = (
      field:
         | 'whitelisted_domains'
         | 'custom_blocked_domains'
         | 'site_blacklist'
         | 'content_filter_allowlist'
         | 'popup_allowed_domains',
      dom: string,
   ) => {
      const list = adblock[field] ?? [];
      saveAdblock({ ...adblock, [field]: list.filter((d) => d !== dom) });
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '广告拦截与安全' : 'Ad Blocker & Safety'}
            desc={
               zh
                  ? `已累计拦截 ${totalBlocked.toLocaleString()} 次广告与追踪请求。管理内容安全过滤与订阅源，高级规则可在下方按需展开。`
                  : `${totalBlocked.toLocaleString()} ads & trackers blocked. Manage content safety and filter lists; expand advanced rules below.`
            }
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() =>
                        pickJsonFile((json, filename) => {
                           sendIpc({
                              type: 'IMPORT_ADBLOCK_JSON',
                              json,
                              filename,
                           });
                           showToast(
                              zh ? '已导入拦截规则' : 'Imported adblock rules',
                           );
                        })
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入 .json' : 'Import'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_ADBLOCK' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出 .json' : 'Export'}
                  </Button>
               </>
            }
         />

         <SettingCard>
            <SettingRow
               label={
                  zh ? '网络级广告与追踪拦截' : 'Network ad & tracker shield'
               }
               hint={
                  zh
                     ? '在请求发出前拦截广告、分析追踪脚本与恶意域名。'
                     : 'Block ad networks, analytics trackers, and telemetry before requests leave.'
               }
            >
               <Switch
                  checked={config.adblock !== false}
                  onChange={(v) => updateConfig({ adblock: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh ? '白名单优先严格模式' : 'Allowlist-first 3rd-party shield'
               }
               hint={
                  zh
                     ? '拦截未知第三方脚本与埋点请求，仅放行同站、常见 CDN 或已信任站点。'
                     : 'Blocks unknown 3rd-party scripts/pings unless same-site, verified CDN, or whitelisted.'
               }
            >
               <Switch
                  checked={config.adblock_strict_third_party !== false}
                  onChange={(v) =>
                     updateConfig({ adblock_strict_third_party: v })
                  }
               />
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '智能弹窗 / 后台诱导页拦截'
                     : 'Smart popup & popunder blocker'
               }
               hint={
                  zh
                     ? '拦截点击劫持、空页诱导与高频突发广告弹窗，不影响正常登录授权窗口。'
                     : 'Blocks click-hijack and burst popups while preserving normal OAuth windows.'
               }
            >
               <Switch
                  checked={config.popup_blocker !== false}
                  onChange={(v) => updateConfig({ popup_blocker: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '18+ 与赌博内容安全过滤'
                     : '18+ & Gambling Content Filter'
               }
               hint={
                  shieldLocked
                     ? zh
                        ? '当前已由安全 PIN 锁定，解锁后方可调整。'
                        : 'Locked by Shield Safety PIN — unlock to change.'
                     : zh
                       ? '适中模式（推荐）拦截赌博与未认证高风险站点；严格模式仅允许安全内容。'
                       : 'Moderate blocks gambling & unverified 18+; Strict allows safe sites only.'
               }
            >
               <div
                  className={
                     shieldLocked ? 'pointer-events-none opacity-50' : ''
                  }
               >
                  <SegmentedControl
                     value={
                        (config.content_filter_mode || 'moderate') as
                           | 'off'
                           | 'moderate'
                           | 'strict'
                     }
                     options={[
                        { value: 'off', label: zh ? '关闭' : 'Off' },
                        { value: 'moderate', label: zh ? '适中' : 'Moderate' },
                        { value: 'strict', label: zh ? '严格' : 'Strict' },
                     ]}
                     onChange={(v) => updateConfig({ content_filter_mode: v })}
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '护盾安全 PIN 锁（可选）' : 'Shield Safety PIN Lock'}
               hint={
                  pinSet
                     ? pinUnlocked
                        ? zh
                           ? '已设置 PIN（当前已临时解锁）。'
                           : 'PIN is set (currently unlocked).'
                        : zh
                          ? '已锁定内容过滤与站点黑名单设置。'
                          : 'Content filter & site blacklist are currently locked.'
                     : zh
                       ? '为内容过滤和黑名单设置本地 PIN 保护，防止误改。'
                       : 'Protect Content Filter and Blacklist changes with a local PIN.'
               }
            >
               <div className="flex flex-wrap items-center gap-1.5">
                  {!pinSet ? (
                     <Button size="sm" onClick={() => setPinMode('set')}>
                        <Lock className="h-3.5 w-3.5" />
                        {zh ? '设置 PIN' : 'Set PIN'}
                     </Button>
                  ) : shieldLocked ? (
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setPinMode('unlock')}
                     >
                        <Unlock className="h-3.5 w-3.5" />
                        {zh ? '输入 PIN 解锁' : 'Unlock'}
                     </Button>
                  ) : (
                     <>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'SHIELD_LOCK_PIN' })}
                        >
                           <Lock className="h-3.5 w-3.5" />
                           {zh ? '立即锁定' : 'Lock now'}
                        </Button>
                        <Button
                           size="sm"
                           variant="danger"
                           onClick={() =>
                              sendIpc({ type: 'SHIELD_REMOVE_PIN' })
                           }
                        >
                           {zh ? '移除 PIN' : 'Remove PIN'}
                        </Button>
                     </>
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         {pinMode !== 'none' && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-(--r-lg) border border-(--fnx-accent)/50 bg-[var(--fnx-panel)] p-3.5">
               <ShieldAlert className="h-4 w-4 text-(--fnx-accent)" />
               <Input
                  type="password"
                  value={pin1}
                  onChange={(e) => setPin1(e.target.value)}
                  placeholder={
                     pinMode === 'set'
                        ? zh
                           ? '输入新 PIN（≥4位）'
                           : 'New PIN (4+ chars)'
                        : zh
                          ? '输入当前 PIN'
                          : 'Enter PIN'
                  }
                  className="h-8 w-44 text-[12.5px]"
               />
               {pinMode === 'set' && (
                  <Input
                     type="password"
                     value={pin2}
                     onChange={(e) => setPin2(e.target.value)}
                     placeholder={zh ? '再次确认 PIN' : 'Confirm PIN'}
                     className="h-8 w-44 text-[12.5px]"
                  />
               )}
               <Button size="sm" variant="primary" onClick={submitPin}>
                  {zh ? '确认' : 'Confirm'}
               </Button>
               <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                     setPinMode('none');
                     setPin1('');
                     setPin2('');
                  }}
               >
                  {zh ? '取消' : 'Cancel'}
               </Button>
            </div>
         )}

         {/* Filter subscriptions (primary visible section) */}
         <GroupLabel>
            {zh ? '过滤规则订阅源' : 'Filter List Subscriptions'}
         </GroupLabel>
         <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
               <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--fnx-secondary)]">
                  <Shield className="h-3.5 w-3.5 text-(--fnx-accent)" />
                  {zh
                     ? `共 ${subscriptions.length} 个订阅源`
                     : `${subscriptions.length} filter subscriptions`}
               </span>
               <Button
                  size="sm"
                  onClick={() => {
                     sendIpc({ type: 'ADBLOCK_UPDATE_SUBSCRIPTIONS' });
                     showToast(
                        zh
                           ? '正在后台拉取最新规则列表…'
                           : 'Updating all filter lists...',
                     );
                  }}
               >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {zh ? '全部更新' : 'Update all lists'}
               </Button>
            </div>

            <div className="space-y-2">
               {subscriptions.map((sub) => (
                  <div
                     key={sub.id}
                     className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-3 py-2"
                  >
                     <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                           <span className="truncate text-[13px] font-medium text-[var(--fnx-fg)]">
                              {BUILTIN_SUB_LABELS[sub.id]
                                 ? zh
                                    ? BUILTIN_SUB_LABELS[sub.id].zh
                                    : BUILTIN_SUB_LABELS[sub.id].en
                                 : sub.name}
                           </span>
                           {sub.rule_count != null && (
                              <span className="font-mono text-[11px] text-[var(--fnx-muted)]">
                                 {sub.rule_count.toLocaleString()}{' '}
                                 {zh ? '条' : 'rules'}
                              </span>
                           )}
                           {sub.last_updated ? (
                              <span className="text-[11px] text-[var(--fnx-muted)]">
                                 · {formatTimeAgo(sub.last_updated, zh)}
                              </span>
                           ) : null}
                        </div>
                        <div className="truncate font-mono text-[11px] text-[var(--fnx-muted)]">
                           {sub.url}
                        </div>
                        {sub.last_error && (
                           <div className="mt-0.5 text-[11px] text-[#f87171]">
                              {sub.last_error}
                           </div>
                        )}
                     </div>
                     <div className="flex shrink-0 items-center gap-2">
                        <Switch
                           checked={Boolean(sub.enabled)}
                           onChange={(enabled) =>
                              sendIpc({
                                 type: 'ADBLOCK_TOGGLE_SUBSCRIPTION',
                                 id: sub.id,
                                 enabled,
                              })
                           }
                        />
                        {!sub.builtin && (
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                 sendIpc({
                                    type: 'ADBLOCK_REMOVE_SUBSCRIPTION',
                                    id: sub.id,
                                 })
                              }
                           >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-muted)] hover:text-[#f87171]" />
                           </Button>
                        )}
                     </div>
                  </div>
               ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--fnx-border)] pt-3 sm:grid-cols-[140px_1fr_110px_auto]">
               <Input
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder={zh ? '订阅名称' : 'List name'}
                  className="h-8 text-[12px]"
               />
               <Input
                  value={subUrl}
                  onChange={(e) => setSubUrl(e.target.value)}
                  placeholder="https://easylist.to/easylist/easylist.txt"
                  className="h-8 font-mono text-[12px]"
               />
               <Select
                  value={subKind}
                  onChange={(e) => setSubKind(e.target.value)}
                  className="h-8"
               >
                  <option value="adblock">
                     {zh ? '广告与追踪' : 'Adblock / Trackers'}
                  </option>
                  <option value="gambling">
                     {zh ? '赌博拦截' : 'Gambling'}
                  </option>
                  <option value="adult">
                     {zh ? '成人内容 (18+)' : 'Adult (18+)'}
                  </option>
               </Select>
               <Button
                  size="sm"
                  variant="primary"
                  disabled={!subUrl.trim()}
                  onClick={() => {
                     sendIpc({
                        type: 'ADBLOCK_ADD_SUBSCRIPTION',
                        name: subName.trim() || 'Custom List',
                        url: subUrl.trim(),
                        kind: subKind,
                     });
                     setSubName('');
                     setSubUrl('');
                  }}
               >
                  <Plus className="h-3.5 w-3.5" />
                  {zh ? '订阅' : 'Subscribe'}
               </Button>
            </div>
         </div>

         {/* Collapsible Advanced Domain Lists & Hidden Elements */}
         <DisclosureSection
            title={
               zh
                  ? '高级站点规则与页面元素屏蔽'
                  : 'Site Allowlists, Blacklist & Hidden Elements'
            }
            desc={
               zh
                  ? '管理广告白名单、自定义拦截/黑名单域名、弹窗放行以及已隐藏的页面元素。'
                  : 'Manage adblock allowlist, custom blocked/blacklisted domains, popup exceptions, and hidden page elements.'
            }
            badge={
               whitelisted.length +
                  customBlocked.length +
                  siteBlacklist.length +
                  contentAllow.length +
                  popupAllow.length +
                  cosmeticRules.length >
               0
                  ? String(
                       whitelisted.length +
                          customBlocked.length +
                          siteBlacklist.length +
                          contentAllow.length +
                          popupAllow.length +
                          cosmeticRules.length,
                    )
                  : undefined
            }
         >
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
               <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-[var(--fnx-fg)]">
                     {zh ? '广告拦截白名单' : 'Adblock Whitelist'}
                  </div>
                  <DomainTagEditor
                     items={whitelisted}
                     placeholder="example.com"
                     addLabel={zh ? '+ 放行' : '+ Allow'}
                     emptyText={zh ? '暂无放行域名' : 'No whitelisted domains'}
                     onAdd={(d) => addDomainList('whitelisted_domains', d)}
                     onRemove={(d) =>
                        removeDomainList('whitelisted_domains', d)
                     }
                  />
               </div>

               <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-[var(--fnx-fg)]">
                     {zh ? '自定义拦截域名' : 'Custom Blocked Domains'}
                  </div>
                  <DomainTagEditor
                     items={customBlocked}
                     placeholder="ads.example.com"
                     addLabel={zh ? '+ 拦截' : '+ Block'}
                     emptyText={
                        zh ? '暂无自定义拦截域名' : 'No custom blocked domains'
                     }
                     onAdd={(d) => addDomainList('custom_blocked_domains', d)}
                     onRemove={(d) =>
                        removeDomainList('custom_blocked_domains', d)
                     }
                  />
               </div>

               <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-[var(--fnx-fg)]">
                     {zh ? '整站访问黑名单' : 'Site Blacklist'}
                  </div>
                  <DomainTagEditor
                     items={siteBlacklist}
                     placeholder="distraction.com"
                     addLabel={zh ? '+ 拉黑' : '+ Blacklist'}
                     emptyText={zh ? '暂无黑名单网站' : 'No blacklisted sites'}
                     disabled={shieldLocked}
                     onAdd={(d) => addDomainList('site_blacklist', d)}
                     onRemove={(d) => removeDomainList('site_blacklist', d)}
                  />
               </div>

               <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-[var(--fnx-fg)]">
                     {zh
                        ? '内容过滤放行 & 弹窗信任域名'
                        : 'Content Filter & Popup Allowlist'}
                  </div>
                  <div className="space-y-3">
                     <DomainTagEditor
                        items={contentAllow}
                        placeholder={
                           zh
                              ? '内容过滤放行域名'
                              : 'Content filter allowlist domain'
                        }
                        addLabel={zh ? '+ 放行' : '+ Allow'}
                        emptyText={
                           zh
                              ? '无内容过滤放行项'
                              : 'No content-filter exceptions'
                        }
                        disabled={shieldLocked}
                        onAdd={(d) =>
                           addDomainList('content_filter_allowlist', d)
                        }
                        onRemove={(d) =>
                           removeDomainList('content_filter_allowlist', d)
                        }
                     />
                     <div className="border-t border-[var(--fnx-border)] pt-2.5">
                        <DomainTagEditor
                           items={popupAllow}
                           placeholder={
                              zh ? '允许弹窗域名' : 'Allow popups for domain'
                           }
                           addLabel={zh ? '+ 信任弹窗' : '+ Trust'}
                           emptyText={
                              zh ? '无弹窗白名单' : 'No popup-allowed sites'
                           }
                           onAdd={(d) =>
                              addDomainList('popup_allowed_domains', d)
                           }
                           onRemove={(d) =>
                              removeDomainList('popup_allowed_domains', d)
                           }
                        />
                     </div>
                  </div>
               </div>
            </div>

            <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
               <div className="mb-2.5 text-[13px] font-medium text-[var(--fnx-fg)]">
                  {zh ? '已隐藏的页面元素' : 'Hidden Page Elements'}
               </div>
               <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]">
                  <Input
                     value={cosHost}
                     onChange={(e) => setCosHost(e.target.value)}
                     placeholder={
                        zh ? '域名（空=全局）' : 'Host (empty = global)'
                     }
                     className="h-8 font-mono text-[12px]"
                  />
                  <Input
                     value={cosSel}
                     onChange={(e) => setCosSel(e.target.value)}
                     placeholder=".ad-banner, #promo-popup"
                     className="h-8 font-mono text-[12px]"
                  />
                  <Button
                     size="sm"
                     disabled={!cosSel.trim()}
                     onClick={() => {
                        sendIpc({
                           type: 'ADBLOCK_ADD_COSMETIC_RULE',
                           host: cosHost.trim(),
                           selector: cosSel.trim(),
                        });
                        setCosHost('');
                        setCosSel('');
                     }}
                  >
                     {zh ? '+ 隐藏元素' : '+ Hide'}
                  </Button>
               </div>

               {cosmeticRules.length === 0 ? (
                  <div className="text-[12px] text-[var(--fnx-muted)]">
                     {zh
                        ? '暂无自定义元素屏蔽规则，可在网页中右键使用“拦截此元素”快速添加。'
                        : 'No hidden-element rules yet. Right-click any ad element on a page to hide it.'}
                  </div>
               ) : (
                  <div className="space-y-1.5">
                     {cosmeticRules.map((rule) => (
                        <div
                           key={rule}
                           className="flex items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-2.5 py-1.5 font-mono text-[11.5px]"
                        >
                           <span className="truncate text-[var(--fnx-fg)]">
                              {rule}
                           </span>
                           <button
                              type="button"
                              onClick={() => {
                                 sendIpc({
                                    type: 'ADBLOCK_REMOVE_COSMETIC_RULE',
                                    rule,
                                 });
                                 showToast(
                                    zh
                                       ? '已移除元素屏蔽规则'
                                       : 'Removed element-blocking rule',
                                 );
                              }}
                              className="cursor-pointer text-[var(--fnx-muted)] hover:text-[#f87171]"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
               )}
            </div>
         </DisclosureSection>
      </div>
   );
};
