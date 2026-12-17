import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import {
   DisclosureSection,
   GroupLabel,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const DEFAULT_GESTURES: Record<string, string> = {
   L: 'go_back',
   R: 'go_forward',
   U: 'scroll_top',
   D: 'scroll_bottom',
   DR: 'close_tab',
   DL: 'reopen_closed_tab',
   UD: 'reload',
   UR: 'next_tab',
   UL: 'prev_tab',
};

const GESTURE_ACTIONS = [
   { v: 'go_back', zh: '后退', en: 'Go Back' },
   { v: 'go_forward', zh: '前进', en: 'Go Forward' },
   { v: 'reload', zh: '刷新页面', en: 'Reload' },
   { v: 'new_tab', zh: '新建标签页', en: 'New Tab' },
   { v: 'close_tab', zh: '关闭当前标签', en: 'Close Tab' },
   { v: 'reopen_closed_tab', zh: '恢复关闭的标签', en: 'Reopen Closed Tab' },
   { v: 'scroll_top', zh: '回到顶部', en: 'Scroll to Top' },
   { v: 'scroll_bottom', zh: '滚到底部', en: 'Scroll to Bottom' },
   { v: 'next_tab', zh: '下一标签', en: 'Next Tab' },
   { v: 'prev_tab', zh: '上一标签', en: 'Prev Tab' },
   { v: 'none', zh: '禁用', en: 'Disabled' },
];

export const GeneralSection: React.FC = () => {
   const {
      payload,
      config,
      zh,
      isMobile,
      updateStatus,
      setUpdateStatus,
      showToast,
      updateConfig,
   } = useSettings();

   const [newWsName, setNewWsName] = useState('');
   const [selActLabel, setSelActLabel] = useState('');
   const [selActUrl, setSelActUrl] = useState('');
   const [wpLabel, setWpLabel] = useState('');
   const [wpUrl, setWpUrl] = useState('');
   const [chainName, setChainName] = useState('');
   const [chainSteps, setChainSteps] = useState('');

   const [homepageDraft, setHomepageDraft] = useState(
      config.homepage || 'fynexo://newtab',
   );
   const [startupUrlsDraft, setStartupUrlsDraft] = useState(
      (config.startup_urls ?? []).join('\n'),
   );
   const [customUaDraft, setCustomUaDraft] = useState(
      config.custom_user_agent || '',
   );
   const [customFontDraft, setCustomFontDraft] = useState(
      config.page_font_family || '',
   );
   const [downloadsDirDraft, setDownloadsDirDraft] = useState(
      config.downloads_dir || '',
   );

   useEffect(() => {
      setHomepageDraft(config.homepage || 'fynexo://newtab');
   }, [config.homepage]);
   useEffect(() => {
      setStartupUrlsDraft((config.startup_urls ?? []).join('\n'));
   }, [config.startup_urls]);
   useEffect(() => {
      setCustomUaDraft(config.custom_user_agent || '');
   }, [config.custom_user_agent]);
   useEffect(() => {
      setCustomFontDraft(config.page_font_family || '');
   }, [config.page_font_family]);
   useEffect(() => {
      setDownloadsDirDraft(config.downloads_dir || '');
   }, [config.downloads_dir]);

   const uaMode = (config.user_agent_mode || 'default') as
      | 'default'
      | 'desktop'
      | 'mobile'
      | 'custom';
   const startupMode = (config.startup_mode || 'restore') as
      | 'restore'
      | 'newtab'
      | 'urls';
   const workspaces = payload.workspaces ?? [];
   const gestures = { ...DEFAULT_GESTURES, ...(config.gesture_bindings ?? {}) };
   const selectionActions = config.selection_actions ?? [];
   const webPanels = config.web_panels ?? [];
   const commandChains = config.command_chains ?? [];

   const pageFontPresets = [
      '',
      "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif",
      "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif",
      "'Noto Serif SC', 'Songti SC', Georgia, serif",
      "'JetBrains Mono', Consolas, monospace",
   ];
   const curFont = config.page_font_family || '';
   const fontSelectVal = pageFontPresets.includes(curFont)
      ? curFont
      : '__custom__';

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.general.general_title')}
         />

         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.general.interface_language')}
               hint={
                  translate(zh, 'settings.general.switch_all_menus_start_page_and_preference')
               }
            >
               <Select
                  value={config.language || 'zh'}
                  onChange={(e) => updateConfig({ language: e.target.value })}
                  className="w-40"
               >
                  <option value="zh">简体中文</option>
                  <option value="en">English</option>
               </Select>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.general.new_tab_homepage')}
               hint={
                  translate(zh, 'settings.general.destination_loaded_when_opening_a_fresh_ta')
               }
               alignTop
            >
               <div className="flex w-full sm:w-[340px] max-w-full flex-col gap-2">
                  <Input
                     value={homepageDraft}
                     onChange={(e) => setHomepageDraft(e.target.value)}
                     onBlur={() => {
                        const trimmed =
                           homepageDraft.trim() || 'fynexo://newtab';
                        if (
                           trimmed !== (config.homepage || 'fynexo://newtab')
                        ) {
                           updateConfig({ homepage: trimmed });
                        }
                     }}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                           (e.target as HTMLInputElement).blur();
                        }
                     }}
                     placeholder="fynexo://newtab"
                     className="h-8 font-mono text-[12px]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                     {[
                        {
                           label: translate(zh, 'settings.general.start_page'),
                           url: 'fynexo://newtab',
                        },
                        { label: 'Google', url: 'https://www.google.com' },
                        { label: 'DuckDuckGo', url: 'https://duckduckgo.com' },
                        { label: 'GitHub', url: 'https://github.com' },
                     ].map((p) => (
                        <button
                           key={p.url}
                           type="button"
                           onClick={() => updateConfig({ homepage: p.url })}
                           className="cursor-pointer rounded-full border border-(--fnx-hairline) bg-(--fnx-surface)/60 px-2.5 py-0.5 text-[11.5px] text-(--fnx-secondary) hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                        >
                           {p.label}
                        </button>
                     ))}
                  </div>
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.general.startup_behavior')}
               hint={
                  translate(zh, 'settings.general.restore_previous_tabs_open_clean_start_pag')
               }
               alignTop={startupMode === 'urls'}
            >
               <div className="flex w-full sm:w-[340px] max-w-full flex-col gap-2">
                  <Select
                     value={startupMode}
                     onChange={(e) =>
                        updateConfig({ startup_mode: e.target.value })
                     }
                     className="w-full"
                  >
                     <option value="restore">
                        {translate(zh, 'settings.general.restore_previous_session')}
                     </option>
                     <option value="newtab">
                        {translate(zh, 'settings.general.open_clean_start_page')}
                     </option>
                     <option value="urls">
                        {translate(zh, 'settings.general.open_custom_startup_urls')}
                     </option>
                  </Select>
                  {startupMode === 'urls' && (
                     <textarea
                        rows={3}
                        value={startupUrlsDraft}
                        onChange={(e) => setStartupUrlsDraft(e.target.value)}
                        onBlur={() =>
                           updateConfig({
                              startup_urls: startupUrlsDraft
                                 .split('\n')
                                 .map((s) => s.trim())
                                 .filter(Boolean),
                           })
                        }
                        placeholder={
                           'https://github.com\nhttps://mail.google.com'
                        }
                        className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                     />
                  )}
               </div>
            </SettingRow>

            <SettingRow
               label="User-Agent"
               hint={
                  translate(zh, 'settings.general.system_recommended_preserves_native_client')
               }
               alignTop={uaMode === 'custom'}
            >
               <div className="flex w-full sm:w-[340px] max-w-full flex-col items-start sm:items-end gap-2">
                  <SegmentedControl
                     value={uaMode}
                     options={[
                        { value: 'default', label: translate(zh, 'settings.general.system') },
                        { value: 'desktop', label: translate(zh, 'settings.general.desktop') },
                        { value: 'mobile', label: translate(zh, 'settings.general.mobile') },
                        { value: 'custom', label: translate(zh, 'settings.general.custom') },
                     ]}
                     onChange={(v) => updateConfig({ user_agent_mode: v })}
                  />
                  {uaMode === 'custom' && (
                     <Input
                        value={customUaDraft}
                        onChange={(e) => setCustomUaDraft(e.target.value)}
                        onBlur={() => {
                           if (
                              customUaDraft !== (config.custom_user_agent || '')
                           ) {
                              updateConfig({
                                 custom_user_agent: customUaDraft,
                              });
                           }
                        }}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter')
                              (e.target as HTMLInputElement).blur();
                        }}
                        placeholder="Mozilla/5.0 ..."
                        className="h-8 w-full font-mono text-[12px]"
                     />
                  )}
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.general.selection_floating_toolbar')}
               hint={
                  translate(zh, 'settings.general.show_instant_translate_search_copy_pill_wh')
               }
            >
               <Switch
                  checked={config.selection_popup !== false}
                  onChange={(v) => updateConfig({ selection_popup: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.general.web_page_font_minimum_size')
               }
               hint={
                  translate(zh, 'settings.general.override_body_font_family_or_enforce_reada')
               }
               alignTop={fontSelectVal === '__custom__'}
            >
               <div className="flex w-full sm:w-[340px] max-w-full flex-col gap-2">
                  <div className="flex gap-2">
                     <Select
                        value={fontSelectVal}
                        onChange={(e) => {
                           const v = e.target.value;
                           if (v !== '__custom__')
                              updateConfig({ page_font_family: v });
                           else
                              updateConfig({
                                 page_font_family:
                                    curFont || "'LXGW WenKai', sans-serif",
                              });
                        }}
                        className="flex-1"
                     >
                        <option value="">
                           {translate(zh, 'settings.general.site_default')}
                        </option>
                        <option value={pageFontPresets[1]}>
                           {translate(zh, 'settings.general.system_sans')}
                        </option>
                        <option value={pageFontPresets[2]}>
                           {translate(zh, 'settings.general.clean_cjk_sans')}
                        </option>
                        <option value={pageFontPresets[3]}>
                           {translate(zh, 'settings.general.reading_serif')}
                        </option>
                        <option value={pageFontPresets[4]}>
                           {translate(zh, 'settings.general.monospace')}
                        </option>
                        <option value="__custom__">
                           {translate(zh, 'settings.general.custom_font')}
                        </option>
                     </Select>
                     <Select
                        value={String(config.min_font_size || 0)}
                        onChange={(e) =>
                           updateConfig({
                              min_font_size: Number(e.target.value),
                           })
                        }
                        className="w-28"
                     >
                        <option value="0">
                           {translate(zh, 'settings.general.min_off')}
                        </option>
                        {[12, 13, 14, 15, 16, 18].map((px) => (
                           <option key={px} value={String(px)}>
                              {zh ? `最小 ${px} px` : `Min ${px} px`}
                           </option>
                        ))}
                     </Select>
                  </div>
                  {fontSelectVal === '__custom__' && (
                     <Input
                        value={customFontDraft}
                        onChange={(e) => setCustomFontDraft(e.target.value)}
                        onBlur={() => {
                           if (
                              customFontDraft !==
                              (config.page_font_family || '')
                           ) {
                              updateConfig({
                                 page_font_family: customFontDraft,
                              });
                           }
                        }}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter')
                              (e.target as HTMLInputElement).blur();
                        }}
                        placeholder="'LXGW WenKai', sans-serif"
                        className="h-8 font-mono text-[12px]"
                     />
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         <GroupLabel>
            {translate(zh, 'settings.general.downloads_translation_system')}
         </GroupLabel>
         <SettingCard>
            {!isMobile && (
               <>
                  <SettingRow
                     label={translate(zh, 'settings.general.downloads_folder')}
                     hint={
                        translate(zh, 'settings.general.leave_blank_for_default_system_downloads_f')
                     }
                     stacked
                  >
                     <div className="flex flex-wrap items-center gap-2">
                        <Input
                           value={downloadsDirDraft}
                           onChange={(e) =>
                              setDownloadsDirDraft(e.target.value)
                           }
                           onBlur={() => {
                              if (
                                 downloadsDirDraft !==
                                 (config.downloads_dir || '')
                              ) {
                                 updateConfig({
                                    downloads_dir: downloadsDirDraft,
                                 });
                              }
                           }}
                           onKeyDown={(e) => {
                              if (e.key === 'Enter')
                                 (e.target as HTMLInputElement).blur();
                           }}
                           placeholder={
                              translate(zh, 'settings.general.default_system_downloads_folder')
                           }
                           className="h-8 min-w-[200px] flex-1 font-mono text-[12px]"
                        />
                        <Button
                           onClick={() =>
                              sendIpc({ type: 'BROWSE_DOWNLOADS_DIR' })
                           }
                        >
                           <FolderOpen className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.general.browse')}
                        </Button>
                        <Button
                           onClick={() =>
                              updateConfig(
                                 { downloads_dir: '' },
                                 translate(zh, 'settings.general.reset_downloads_folder'),
                              )
                           }
                        >
                           {translate(zh, 'settings.general.default')}
                        </Button>
                     </div>
                  </SettingRow>

                  <SettingRow
                     label={
                        translate(zh, 'settings.general.ask_where_to_save_each_file')
                     }
                     hint={
                        translate(zh, 'settings.general.show_system_save_as_dialog_before_starting')
                     }
                  >
                     <Switch
                        checked={Boolean(config.ask_download_location)}
                        onChange={(v) =>
                           updateConfig({ ask_download_location: v })
                        }
                     />
                  </SettingRow>

                  <SettingRow
                     label={
                        translate(zh, 'settings.general.multi_threaded_download_accelerator')
                     }
                     hint={
                        translate(zh, 'settings.general.splits_2mb_http_s_files_into_parallel_rang')
                     }
                  >
                     <div className="flex items-center gap-2">
                        <Select
                           value={String(config.download_threads || 8)}
                           disabled={config.parallel_downloads === false}
                           onChange={(e) =>
                              updateConfig({
                                 download_threads: Number(e.target.value),
                              })
                           }
                           className="w-28"
                        >
                           {[4, 8, 12, 16].map((n) => (
                              <option key={n} value={String(n)}>
                                 {n} {translate(zh, 'settings.general.threads')}
                              </option>
                           ))}
                        </Select>
                        <Switch
                           checked={config.parallel_downloads !== false}
                           onChange={(v) =>
                              updateConfig({ parallel_downloads: v })
                           }
                        />
                     </div>
                  </SettingRow>
               </>
            )}

            <SettingRow
               label={translate(zh, 'settings.general.page_translation_service')}
               hint={
                  translate(zh, 'settings.general.provider_used_by_translate_page_in_the_bro')
               }
            >
               <Select
                  value={config.translate_provider || 'google'}
                  onChange={(e) =>
                     updateConfig({ translate_provider: e.target.value })
                  }
                  className="w-44"
               >
                  <option value="google">Google Translate</option>
                  <option value="bing">Bing Translator</option>
                  <option value="youdao">
                     {translate(zh, 'settings.general.youdao_translate')}
                  </option>
               </Select>
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={
                     translate(zh, 'settings.general.default_browser_updates')
                  }
                  hint={
                     updateStatus?.message ||
                     (updateStatus?.status === 'error'
                        ? zh
                           ? `检查更新失败：${updateStatus.error || '网络错误'}`
                           : `Update check failed: ${updateStatus.error || 'network error'}`
                        : updateStatus?.status === 'no_release'
                          ? translate(zh, 'settings.general.current_v_no_published_release_yet', { v0: updateStatus.current_version || payload.app_version || '0.1.0' })
                          : updateStatus?.status === 'manual'
                            ? translate(zh, 'settings.general.visit_the_releases_page_to_check_for_updat')
                            : updateStatus?.status === 'up_to_date'
                              ? translate(zh, 'settings.general.up_to_date_v', { v0: updateStatus.current_version || payload.app_version || '0.1.0' })
                              : updateStatus?.status === 'update_available'
                                ? translate(zh, 'settings.general.new_version_available_v', { v0: updateStatus.latest_version })
                                : translate(zh, 'settings.general.register_fynexo_in_windows_default_apps_pe'))
                  }
                  stacked
               >
                  <div className="flex flex-wrap items-center gap-2">
                     <span className="rounded bg-(--fnx-surface) px-2 py-1 font-mono text-[11.5px] text-(--fnx-secondary)">
                        v{payload.app_version || '0.1.0'}
                     </span>
                     <Button
                        size="sm"
                        disabled={Boolean(updateStatus?.checking)}
                        onClick={() => {
                           setUpdateStatus({
                              checking: true,
                              message: translate(zh, 'settings.general.checking_for_updates'),
                           });
                           sendIpc({ type: 'CHECK_APP_UPDATE' });
                        }}
                     >
                        <RefreshCw
                           className={`h-3.5 w-3.5 ${updateStatus?.checking ? 'animate-spin' : ''}`}
                        />
                        {translate(zh, 'settings.general.check_updates')}
                     </Button>
                     {updateStatus?.release_url &&
                        (updateStatus.status === 'update_available' ||
                           updateStatus.status === 'manual') && (
                           <Button
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                 sendIpc({
                                    type: 'NEW_TAB',
                                    url: updateStatus.release_url,
                                 })
                              }
                           >
                              {translate(zh, 'settings.general.download')}
                           </Button>
                        )}
                     <Button
                        size="sm"
                        onClick={() => {
                           sendIpc({
                              type: 'PATCH_HUD_PREFS',
                              onboarding_completed: false,
                           });
                           sendIpc({
                              type: 'NAVIGATE',
                              url: 'fynexo://newtab',
                           });
                        }}
                     >
                        <Sparkles className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.general.welcome_guide')}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() =>
                           sendIpc({ type: 'REGISTER_DEFAULT_BROWSER' })
                        }
                     >
                        {translate(zh, 'settings.general.set_default')}
                     </Button>
                  </div>
               </SettingRow>
            )}
         </SettingCard>

         {/* Tabs & Address bar */}
         <GroupLabel>
            {isMobile
               ? translate(zh, 'settings.general.address_bar_behavior_mobile')
               : translate(zh, 'settings.general.tab_address_bar_behavior')}
         </GroupLabel>
         <SettingCard>
            {!isMobile && (
               <>
                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.new_tab_position_label',
                     )}
                  >
                     <Select
                        value={config.new_tab_position || 'end'}
                        onChange={(e) =>
                           updateConfig({ new_tab_position: e.target.value })
                        }
                        className="w-48"
                     >
                        <option value="end">
                           {translate(zh, 'settings.general.opt_end')}
                        </option>
                        <option value="after_active">
                           {translate(zh, 'settings.general.opt_after_active')}
                        </option>
                     </Select>
                  </SettingRow>

                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.close_tab_focus_label',
                     )}
                  >
                     <Select
                        value={config.close_tab_focus || 'right'}
                        onChange={(e) =>
                           updateConfig({ close_tab_focus: e.target.value })
                        }
                        className="w-48"
                     >
                        <option value="right">
                           {translate(zh, 'settings.general.opt_focus_right')}
                        </option>
                        <option value="left">
                           {translate(zh, 'settings.general.opt_focus_left')}
                        </option>
                        <option value="mru">
                           {translate(zh, 'settings.general.opt_focus_mru')}
                        </option>
                     </Select>
                  </SettingRow>

                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.tab_dblclick_label',
                     )}
                  >
                     <Select
                        value={config.tab_dblclick_action || 'none'}
                        onChange={(e) =>
                           updateConfig({
                              tab_dblclick_action: e.target.value,
                           })
                        }
                        className="w-48"
                     >
                        <option value="none">
                           {translate(zh, 'settings.general.opt_dbl_off')}
                        </option>
                        <option value="close">
                           {translate(zh, 'settings.general.opt_dbl_close')}
                        </option>
                        <option value="reload">
                           {translate(zh, 'settings.general.opt_dbl_reload')}
                        </option>
                        <option value="duplicate">
                           {translate(zh, 'settings.general.opt_dbl_duplicate')}
                        </option>
                        <option value="pin">
                           {translate(zh, 'settings.general.opt_dbl_pin')}
                        </option>
                        <option value="mute">
                           {translate(zh, 'settings.general.opt_dbl_mute')}
                        </option>
                     </Select>
                  </SettingRow>

                  <SettingRow
                     label={translate(zh, 'settings.general.wheel_switch_tabs')}
                  >
                     <Switch
                        checked={Boolean(config.wheel_switch_tabs)}
                        onChange={(v) => updateConfig({ wheel_switch_tabs: v })}
                     />
                  </SettingRow>

                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.tab_hover_preview_card',
                     )}
                  >
                     <Switch
                        checked={config.tab_hover_preview !== false}
                        onChange={(v) => updateConfig({ tab_hover_preview: v })}
                     />
                  </SettingRow>
               </>
            )}

            <SettingRow
               label={translate(zh, 'settings.general.address_bar_show_full_url')}
            >
               <Switch
                  checked={Boolean(config.show_full_url)}
                  onChange={(v) => updateConfig({ show_full_url: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(
                  zh,
                  'settings.general.address_bar_live_suggestions',
               )}
            >
               <Switch
                  checked={config.search_suggestions_enabled !== false}
                  onChange={(v) =>
                     updateConfig({ search_suggestions_enabled: v })
                  }
               />
            </SettingRow>

            {!isMobile && (
               <>
                  <SettingRow
                     label={translate(zh, 'settings.general.address_bar_lock_icon')}
                  >
                     <Switch
                        checked={config.show_addr_lock !== false}
                        onChange={(v) => updateConfig({ show_addr_lock: v })}
                     />
                  </SettingRow>

                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.address_bar_shortcut_hints',
                     )}
                  >
                     <Switch
                        checked={config.show_addr_hint !== false}
                        onChange={(v) => updateConfig({ show_addr_hint: v })}
                     />
                  </SettingRow>

                  <SettingRow
                     label={
                        translate(zh, 'settings.general.confirm_before_closing_window')
                     }
                     hint={
                        translate(zh, 'settings.general.ask_for_confirmation_when_closing_a_window')
                     }
                  >
                     <Switch
                        checked={config.confirm_window_close !== false}
                        onChange={(v) =>
                           updateConfig({ confirm_window_close: v })
                        }
                     />
                  </SettingRow>

                  <SettingRow
                     label={translate(
                        zh,
                        'settings.general.developer_tools_f12',
                     )}
                     hint={translate(
                        zh,
                        'settings.general.developer_tools_f12_hint',
                     )}
                  >
                     <Select
                        value={
                           config.devtools_mode === 'window'
                              ? 'window'
                              : config.devtools_mode === 'drawer'
                                ? 'drawer'
                                : 'docked'
                        }
                        onChange={(e) =>
                           updateConfig({ devtools_mode: e.target.value })
                        }
                        className="w-44"
                     >
                        <option value="docked">
                           {translate(zh, 'settings.general.docked')}
                        </option>
                        <option value="window">
                           {translate(zh, 'settings.general.native_window')}
                        </option>
                        <option value="drawer">
                           {translate(zh, 'settings.general.drawer')}
                        </option>
                     </Select>
                  </SettingRow>
               </>
            )}

            <SettingRow
               label={translate(
                  zh,
                  'settings.general.allow_console_js_eval',
               )}
               hint={translate(
                  zh,
                  'settings.general.allow_console_js_eval_hint',
               )}
            >
               <Switch
                  checked={Boolean(config.allow_page_eval)}
                  onChange={(v) => updateConfig({ allow_page_eval: v })}
                  ariaLabel={translate(
                     zh,
                     'settings.general.allow_console_js_eval',
                  )}
               />
            </SettingRow>
         </SettingCard>

         {/* Profiles & Workspaces (Collapsible) */}
         {!isMobile && (
            <DisclosureSection
               title={translate(zh, 'settings.general.workspace_snapshots')}
               desc={
                  translate(zh, 'settings.general.save_restore_named_tab_workspace_snapshots')
               }
               badge={`${workspaces.length}`}
            >
               <div className="space-y-3">
                  <div className="divide-y divide-(--fnx-hairline) border-b border-(--fnx-hairline)">
                     {workspaces.length === 0 ? (
                        <div className="pb-3 text-[12px] text-(--fnx-muted)">
                           {translate(zh, 'settings.general.no_saved_workspaces_yet')}
                        </div>
                     ) : (
                        workspaces.map((w) => (
                           <div
                              key={w.name}
                              className="flex items-center justify-between gap-2 py-2 first:pt-0"
                           >
                              <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-(--fnx-fg)">
                                 {w.name}
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'LOAD_WORKSPACE',
                                          name: w.name,
                                       })
                                    }
                                 >
                                    {translate(zh, 'settings.general.restore')}
                                 </Button>
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'DELETE_WORKSPACE',
                                          name: w.name,
                                       })
                                    }
                                 >
                                    <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                                 </Button>
                              </div>
                           </div>
                        ))
                     )}
                  </div>
                  <div className="flex items-center gap-2">
                     <Input
                        value={newWsName}
                        onChange={(e) => setNewWsName(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.general.workspace_name')
                        }
                        className="h-8 flex-1 text-[12px]"
                     />
                     <Button
                        disabled={!newWsName.trim()}
                        onClick={() => {
                           sendIpc({
                              type: 'SAVE_WORKSPACE',
                              name: newWsName.trim(),
                           });
                           setNewWsName('');
                           showToast(
                              translate(zh, 'settings.general.saved_workspace_snapshot'),
                           );
                        }}
                     >
                        {translate(zh, 'settings.general.save_tabs')}
                     </Button>
                  </div>
               </div>
            </DisclosureSection>
         )}

         {/* Power customization (Collapsible) */}
         <DisclosureSection
            title={
               isMobile
                  ? translate(zh, 'settings.general.power_customization_mobile_title')
                  : translate(zh, 'settings.general.power_customization_gestures_selection_act')
            }
            desc={
               isMobile
                  ? translate(zh, 'settings.general.power_customization_mobile_desc')
                  : translate(zh, 'settings.general.configure_right_click_mouse_gestures_selec')
            }
            badge={(() => {
               const total =
                  selectionActions.length +
                  webPanels.length +
                  (isMobile ? 0 : commandChains.length);
               return total > 0 ? String(total) : undefined;
            })()}
         >
            <div className="space-y-3">
               {/* Mouse Gestures */}
               {!isMobile && (
                  <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                     <div className="mb-2.5 flex items-center justify-between">
                        <div className="text-[13px] font-medium text-(--fnx-fg)">
                           {translate(zh, 'settings.general.right_click_mouse_gestures')}
                        </div>
                        <Button
                           size="sm"
                           onClick={() =>
                              updateConfig(
                                 { gesture_bindings: {} },
                                 translate(zh, 'settings.general.reset_gestures'),
                              )
                           }
                        >
                           {translate(zh, 'settings.general.reset')}
                        </Button>
                     </div>
                     <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {Object.keys(DEFAULT_GESTURES).map((seq) => (
                           <div
                              key={seq}
                              className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5"
                           >
                              <kbd className="shrink-0 font-mono text-[12px] font-semibold text-(--fnx-accent)">
                                 {seq}
                              </kbd>
                              <Select
                                 value={gestures[seq] || 'none'}
                                 onChange={(e) =>
                                    updateConfig({
                                       gesture_bindings: {
                                          ...gestures,
                                          [seq]: e.target.value,
                                       },
                                    })
                                 }
                                 className="h-7 min-w-0 flex-1 text-[12px]"
                              >
                                 {GESTURE_ACTIONS.map((a) => (
                                    <option key={a.v} value={a.v}>
                                       {zh ? a.zh : a.en}
                                    </option>
                                 ))}
                              </Select>
                           </div>
                        ))}
                     </div>
                  </div>
               )}

               {/* Custom Selection Actions */}
               <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.general.custom_selection_toolbar_actions_selection')}
                  </div>
                  <div className="space-y-1.5">
                     {selectionActions.map((act) => (
                        <div
                           key={act.id}
                           className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5 text-[12px]"
                        >
                           <span className="font-medium text-(--fnx-fg)">
                              {act.label}
                           </span>
                           <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                              {act.url_template}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 updateConfig({
                                    selection_actions: selectionActions.filter(
                                       (x) => x.id !== act.id,
                                    ),
                                 })
                              }
                              className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 items-center gap-2 sm:grid-cols-[140px_1fr_auto]">
                     <Input
                        value={selActLabel}
                        onChange={(e) => setSelActLabel(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.general.label_e_g_deepl')
                        }
                        className="h-8 text-[12px]"
                     />
                     <Input
                        value={selActUrl}
                        onChange={(e) => setSelActUrl(e.target.value)}
                        placeholder="https://www.deepl.com/translator#auto/zh/{selection}"
                        className="h-8 font-mono text-[12px]"
                     />
                     <Button
                        disabled={!selActLabel.trim() || !selActUrl.trim()}
                        onClick={() => {
                           updateConfig({
                              selection_actions: [
                                 ...selectionActions,
                                 {
                                    id: `sa_${Date.now().toString(36)}`,
                                    label: selActLabel.trim(),
                                    url_template: selActUrl.trim(),
                                 },
                              ],
                           });
                           setSelActLabel('');
                           setSelActUrl('');
                        }}
                     >
                        {translate(zh, 'settings.general.add')}
                     </Button>
                  </div>
               </div>

               {/* Side Panel Web Panels */}
               <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                     <div className="text-[13px] font-medium text-(--fnx-fg)">
                        {translate(zh, 'settings.general.side_panel_custom_web_panels_dock_side')}
                     </div>
                     <SegmentedControl
                        value={
                           (config.side_panel_side || 'right') as
                              | 'left'
                              | 'right'
                        }
                        options={[
                           { value: 'left', label: translate(zh, 'settings.general.left') },
                           { value: 'right', label: translate(zh, 'settings.general.right') },
                        ]}
                        onChange={(v) => updateConfig({ side_panel_side: v })}
                     />
                  </div>
                  <div className="space-y-1.5">
                     {webPanels.map((wp) => (
                        <div
                           key={wp.id}
                           className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5 text-[12px]"
                        >
                           <span className="font-medium text-(--fnx-fg)">
                              {wp.label}
                           </span>
                           <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                              {wp.url}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 updateConfig({
                                    web_panels: webPanels.filter(
                                       (x) => x.id !== wp.id,
                                    ),
                                 })
                              }
                              className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 items-center gap-2 sm:grid-cols-[140px_1fr_auto]">
                     <Input
                        value={wpLabel}
                        onChange={(e) => setWpLabel(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.general.name_e_g_notes')
                        }
                        className="h-8 text-[12px]"
                     />
                     <Input
                        value={wpUrl}
                        onChange={(e) => setWpUrl(e.target.value)}
                        placeholder="https://chatgpt.com"
                        className="h-8 font-mono text-[12px]"
                     />
                     <Button
                        disabled={!wpLabel.trim() || !wpUrl.trim()}
                        onClick={() => {
                           updateConfig({
                              web_panels: [
                                 ...webPanels,
                                 {
                                    id: `wp_${Date.now().toString(36)}`,
                                    label: wpLabel.trim(),
                                    url: wpUrl.trim(),
                                 },
                              ],
                           });
                           setWpLabel('');
                           setWpUrl('');
                        }}
                     >
                        {translate(zh, 'settings.general.pin_panel')}
                     </Button>
                  </div>
               </div>

               {/* Command Chains (desktop only) */}
               {!isMobile && (
                  <div className="rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-3.5">
                     <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[13px] font-medium text-(--fnx-fg)">
                           {translate(zh, 'settings.general.command_chains_macros_in_ctrl_k')}
                        </div>
                        <Button
                           size="sm"
                           onClick={() =>
                              updateConfig({
                                 command_chains: [
                                    ...commandChains,
                                    {
                                       id: `chain_${Date.now().toString(36)}`,
                                       name: translate(zh, 'settings.general.zen_reading_chain'),
                                       pinned_to_topbar: true,
                                       steps: [
                                          'toggle_reader',
                                          'toggle_side_panel',
                                       ],
                                    },
                                 ],
                              })
                           }
                        >
                           {translate(zh, 'settings.general.zen_reading_chain_2')}
                        </Button>
                     </div>
                     <div className="space-y-1.5">
                        {commandChains.map((ch) => (
                           <div
                              key={ch.id}
                              className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface)/65 px-2.5 py-1.5 text-[12px]"
                           >
                              <span className="font-medium text-(--fnx-fg)">
                                 {ch.name}
                              </span>
                              <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                                 {(ch.steps ?? []).join(' → ')}
                              </span>
                              <button
                                 type="button"
                                 onClick={() =>
                                    updateConfig({
                                       command_chains: commandChains.filter(
                                          (x) => x.id !== ch.id,
                                       ),
                                    })
                                 }
                                 className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                              >
                                 ×
                              </button>
                           </div>
                        ))}
                     </div>
                     <div className="mt-2.5 grid grid-cols-1 items-center gap-2 sm:grid-cols-[150px_1fr_auto]">
                        <Input
                           value={chainName}
                           onChange={(e) => setChainName(e.target.value)}
                           placeholder={translate(zh, 'settings.general.chain_name')}
                           className="h-8 text-[12px]"
                        />
                        <Input
                           value={chainSteps}
                           onChange={(e) => setChainSteps(e.target.value)}
                           placeholder="toggle_reader, toggle_force_dark"
                           className="h-8 font-mono text-[12px]"
                        />
                        <Button
                           disabled={!chainName.trim() || !chainSteps.trim()}
                           onClick={() => {
                              const steps = chainSteps
                                 .split(',')
                                 .map((s) => s.trim())
                                 .filter(Boolean);
                              if (!steps.length) return;
                              updateConfig({
                                 command_chains: [
                                    ...commandChains,
                                    {
                                       id: `chain_${Date.now().toString(36)}`,
                                       name: chainName.trim(),
                                       steps,
                                       pinned_to_topbar: false,
                                    },
                                 ],
                              });
                              setChainName('');
                              setChainSteps('');
                           }}
                        >
                           {translate(zh, 'settings.general.save_chain')}
                        </Button>
                     </div>
                  </div>
               )}
            </div>
         </DisclosureSection>
      </div>
   );
};
