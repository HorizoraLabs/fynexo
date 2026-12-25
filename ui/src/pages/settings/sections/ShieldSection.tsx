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
   SectionFooterActions,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const BUILTIN_SUB_LABELS: Record<string, { zh: string; en: string }> = {
   peter_lowe: {
      zh: 'Peter Lowe 广告与追踪规则库',
      en: "Peter Lowe's Ad & Tracking List",
   },
   easylist: { zh: 'EasyList（通用广告规则）', en: 'EasyList (General Ads)' },
   easyprivacy: {
      zh: 'EasyPrivacy（追踪器防护）',
      en: 'EasyPrivacy (Trackers)',
   },
   easylist_china: {
      zh: 'EasyList China（中文广告规则）',
      en: 'EasyList China (Chinese Ads)',
   },
   hagezi_gambling: {
      zh: 'HaGeZi 赌博网站拦截库',
      en: 'HaGeZi Gambling Blocklist',
   },
   hagezi_nsfw: {
      zh: 'HaGeZi NSFW / 18+ 拦截库',
      en: 'HaGeZi NSFW / 18+ Blocklist',
   },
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
               translate(zh, 'settings.shield.pin_must_be_4_12_alphanumeric_characters'),
            );
            return;
         }
         if (p1 !== pin2.trim()) {
            showToast(
               translate(zh, 'settings.shield.pin_entries_do_not_match'),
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
            title={translate(zh, 'settings.shield.ad_blocker_safety')}
            badge={translate(zh, 'settings.shield.blocked_badge', {
               v0: totalBlocked.toLocaleString(),
            })}
         />

         <SettingCard>
            <SettingRow
               label={
                  translate(zh, 'settings.shield.network_ad_tracker_shield')
               }
               hint={
                  translate(zh, 'settings.shield.block_ad_networks_analytics_trackers_and_t')
               }
            >
               <Switch
                  checked={config.adblock !== false}
                  onChange={(v) => updateConfig({ adblock: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.shield.allowlist_first_3rd_party_shield')
               }
               hint={
                  translate(zh, 'settings.shield.blocks_unknown_3rd_party_scripts_pings_unl')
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
                  translate(zh, 'settings.shield.smart_popup_popunder_blocker')
               }
               hint={
                  translate(zh, 'settings.shield.blocks_click_hijack_and_burst_popups_while')
               }
            >
               <Switch
                  checked={config.popup_blocker !== false}
                  onChange={(v) => updateConfig({ popup_blocker: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.shield.18_gambling_content_filter')
               }
               hint={
                  shieldLocked
                     ? translate(zh, 'settings.shield.locked_by_shield_safety_pin_unlock_to_chan')
                     : translate(zh, 'settings.shield.moderate_blocks_gambling_unverified_18_str')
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
                        { value: 'off', label: translate(zh, 'settings.shield.off') },
                        { value: 'moderate', label: translate(zh, 'settings.shield.moderate') },
                        { value: 'strict', label: translate(zh, 'settings.shield.strict') },
                     ]}
                     onChange={(v) => updateConfig({ content_filter_mode: v })}
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.shield.shield_safety_pin_lock')}
               hint={
                  pinSet
                     ? pinUnlocked
                        ? translate(zh, 'settings.shield.pin_is_set_currently_unlocked')
                        : translate(zh, 'settings.shield.content_filter_site_blacklist_are_currentl')
                     : translate(zh, 'settings.shield.protect_content_filter_and_blacklist_chang')
               }
            >
               <div className="flex flex-wrap items-center gap-1.5">
                  {!pinSet ? (
                     <Button size="sm" onClick={() => setPinMode('set')}>
                        <Lock className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.shield.set_pin')}
                     </Button>
                  ) : shieldLocked ? (
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setPinMode('unlock')}
                     >
                        <Unlock className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.shield.unlock')}
                     </Button>
                  ) : (
                     <>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'SHIELD_LOCK_PIN' })}
                        >
                           <Lock className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.shield.lock_now')}
                        </Button>
                        <Button
                           size="sm"
                           variant="danger"
                           onClick={() =>
                              sendIpc({ type: 'SHIELD_REMOVE_PIN' })
                           }
                        >
                           {translate(zh, 'settings.shield.remove_pin')}
                        </Button>
                     </>
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         {pinMode !== 'none' && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[10px] border border-(--fnx-accent)/50 bg-(--fnx-panel)/88 p-3.5">
               <ShieldAlert className="h-4 w-4 text-(--fnx-accent)" />
               <Input
                  type="password"
                  value={pin1}
                  onChange={(e) => setPin1(e.target.value)}
                  placeholder={
                     pinMode === 'set'
                        ? translate(zh, 'settings.shield.new_pin_4_chars')
                        : translate(zh, 'settings.shield.enter_pin')
                  }
                  className="h-8 w-44 text-[12.5px]"
               />
               {pinMode === 'set' && (
                  <Input
                     type="password"
                     value={pin2}
                     onChange={(e) => setPin2(e.target.value)}
                     placeholder={translate(zh, 'settings.shield.confirm_pin')}
                     className="h-8 w-44 text-[12.5px]"
                  />
               )}
               <Button variant="primary" onClick={submitPin}>
                  {translate(zh, 'settings.shield.confirm')}
               </Button>
               <Button
                  variant="ghost"
                  onClick={() => {
                     setPinMode('none');
                     setPin1('');
                     setPin2('');
                  }}
               >
                  {translate(zh, 'settings.shield.cancel')}
               </Button>
            </div>
         )}

         {/* Filter subscriptions (unified Obsidian card) */}
         <GroupLabel>
            {translate(zh, 'settings.shield.filter_list_subscriptions')}
         </GroupLabel>
         <div className="rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
               <span className="inline-flex items-center gap-1.5 text-[12.5px] text-(--fnx-secondary)">
                  <Shield className="h-3.5 w-3.5 text-(--fnx-accent)" />
                  {translate(zh, 'settings.shield.filter_subscriptions', { v0: subscriptions.length })}
               </span>
               <Button
                  size="sm"
                  onClick={() => {
                     sendIpc({ type: 'ADBLOCK_UPDATE_SUBSCRIPTIONS' });
                     showToast(
                        translate(zh, 'settings.shield.updating_all_filter_lists'),
                     );
                  }}
               >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {translate(zh, 'settings.shield.update_all_lists')}
               </Button>
            </div>

            <div className="divide-y divide-(--fnx-hairline) border-t border-(--fnx-hairline)">
               {subscriptions.map((sub) => (
                  <div
                     key={sub.id}
                     className="flex items-center justify-between gap-3 py-2.5"
                  >
                     <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                           <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                              {BUILTIN_SUB_LABELS[sub.id]
                                 ? zh
                                    ? BUILTIN_SUB_LABELS[sub.id].zh
                                    : BUILTIN_SUB_LABELS[sub.id].en
                                 : sub.name}
                           </span>
                           {sub.rule_count != null && (
                              <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-(--fnx-muted)">
                                 {sub.rule_count.toLocaleString()}{' '}
                                 {translate(zh, 'settings.shield.rules')}
                              </span>
                           )}
                           {sub.last_updated ? (
                              <span className="shrink-0 whitespace-nowrap text-[11px] text-(--fnx-muted)">
                                 · {formatTimeAgo(sub.last_updated, zh)}
                              </span>
                           ) : null}
                        </div>
                        <div className="truncate font-mono text-[11px] text-(--fnx-muted)">
                           {sub.url}
                        </div>
                        {sub.last_error && (
                           <div className="mt-0.5 text-[11px] text-(--fnx-danger)">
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
                              <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                           </Button>
                        )}
                     </div>
                  </div>
               ))}
            </div>

            <div className="space-y-2 border-t border-(--fnx-hairline) py-3">
               <Input
                  value={subUrl}
                  onChange={(e) => setSubUrl(e.target.value)}
                  placeholder="https://easylist.to/easylist/easylist.txt"
                  className="h-8 font-mono text-[12px]"
               />
               <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_180px_auto]">
                  <Input
                     value={subName}
                     onChange={(e) => setSubName(e.target.value)}
                     placeholder={translate(zh, 'settings.shield.list_name')}
                     className="h-8 text-[12px]"
                  />
                  <Select
                     value={subKind}
                     onChange={(e) => setSubKind(e.target.value)}
                     className="h-8 w-full min-w-0 text-[12px]"
                  >
                     <option value="adblock">
                        {translate(zh, 'settings.shield.adblock_trackers')}
                     </option>
                     <option value="gambling">
                        {translate(zh, 'settings.shield.gambling')}
                     </option>
                     <option value="adult">
                        {translate(zh, 'settings.shield.adult_18')}
                     </option>
                  </Select>
                  <Button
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
                     {translate(zh, 'settings.shield.subscribe')}
                  </Button>
               </div>
            </div>
         </div>

         {/* Collapsible Advanced Domain Lists & Hidden Elements */}
         <DisclosureSection
            title={
               translate(zh, 'settings.shield.site_allowlists_blacklist_hidden_elements')
            }
            desc={
               translate(zh, 'settings.shield.manage_adblock_allowlist_custom_blocked_bl')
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
            <div className="divide-y divide-(--fnx-hairline)">
               <div className="pb-4">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.adblock_whitelist')}
                  </div>
                  <DomainTagEditor
                     items={whitelisted}
                     placeholder="example.com"
                     addLabel={translate(zh, 'settings.shield.allow')}
                     emptyText={translate(zh, 'settings.shield.no_whitelisted_domains')}
                     onAdd={(d) => addDomainList('whitelisted_domains', d)}
                     onRemove={(d) =>
                        removeDomainList('whitelisted_domains', d)
                     }
                  />
               </div>

               <div className="py-4">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.custom_blocked_domains')}
                  </div>
                  <DomainTagEditor
                     items={customBlocked}
                     placeholder="ads.example.com"
                     addLabel={translate(zh, 'settings.shield.block')}
                     emptyText={
                        translate(zh, 'settings.shield.no_custom_blocked_domains')
                     }
                     onAdd={(d) => addDomainList('custom_blocked_domains', d)}
                     onRemove={(d) =>
                        removeDomainList('custom_blocked_domains', d)
                     }
                  />
               </div>

               <div className="py-4">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.site_blacklist')}
                  </div>
                  <DomainTagEditor
                     items={siteBlacklist}
                     placeholder="distraction.com"
                     addLabel={translate(zh, 'settings.shield.blacklist')}
                     emptyText={translate(zh, 'settings.shield.no_blacklisted_sites')}
                     disabled={shieldLocked}
                     onAdd={(d) => addDomainList('site_blacklist', d)}
                     onRemove={(d) => removeDomainList('site_blacklist', d)}
                  />
               </div>

               <div className="py-4">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.content_filter_allowlist')}
                  </div>
                  <DomainTagEditor
                     items={contentAllow}
                     placeholder={
                        translate(zh, 'settings.shield.content_filter_allowlist_domain')
                     }
                     addLabel={translate(zh, 'settings.shield.allow')}
                     emptyText={
                        translate(zh, 'settings.shield.no_content_filter_exceptions')
                     }
                     disabled={shieldLocked}
                     onAdd={(d) =>
                        addDomainList('content_filter_allowlist', d)
                     }
                     onRemove={(d) =>
                        removeDomainList('content_filter_allowlist', d)
                     }
                  />
               </div>

               <div className="py-4">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.popup_allowlist')}
                  </div>
                  <DomainTagEditor
                     items={popupAllow}
                     placeholder={
                        translate(zh, 'settings.shield.allow_popups_for_domain')
                     }
                     addLabel={translate(zh, 'settings.shield.trust')}
                     emptyText={
                        translate(zh, 'settings.shield.no_popup_allowed_sites')
                     }
                     onAdd={(d) =>
                        addDomainList('popup_allowed_domains', d)
                     }
                     onRemove={(d) =>
                        removeDomainList('popup_allowed_domains', d)
                     }
                  />
               </div>

               <div className="pt-4">
                  <div className="mb-2.5 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.shield.hidden_page_elements')}
                  </div>
                  <div className="mb-3 grid grid-cols-1 items-center gap-2 lg:grid-cols-[180px_1fr_auto]">
                     <Input
                        value={cosHost}
                        onChange={(e) => setCosHost(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.shield.host_empty_global')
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
                        {translate(zh, 'settings.shield.hide')}
                     </Button>
                  </div>

                  {cosmeticRules.length === 0 ? (
                     <div className="text-[12px] text-(--fnx-muted)">
                        {translate(zh, 'settings.shield.no_hidden_element_rules_yet_right_click_an')}
                     </div>
                  ) : (
                     <div className="divide-y divide-(--fnx-hairline) border-t border-(--fnx-hairline)">
                        {cosmeticRules.map((rule) => (
                           <div
                              key={rule}
                              className="flex items-center justify-between gap-2 py-2 font-mono text-[11.5px]"
                           >
                              <span className="min-w-0 flex-1 truncate text-(--fnx-fg)">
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
                                       translate(zh, 'settings.shield.removed_element_blocking_rule'),
                                    );
                                 }}
                                 className="shrink-0 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                              >
                                 ×
                              </button>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            </div>
         </DisclosureSection>

         <SectionFooterActions
            rows={[
               {
                  id: 'import_export',
                  label: translate(zh, 'settings.footer.import_export_data'),
                  hint: translate(zh, 'settings.footer.shield_io_hint'),
                  actions: (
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
                                    translate(
                                       zh,
                                       'settings.shield.imported_adblock_rules',
                                    ),
                                 );
                              })
                           }
                        >
                           <Upload className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.shield.import')}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'EXPORT_ADBLOCK' })}
                        >
                           <Download className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.shield.export')}
                        </Button>
                     </>
                  ),
               },
            ]}
         />
      </div>
   );
};
