import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import type { ModeProfile } from '@/lib/types';
import {
   ConfirmButton,
   SectionFooterActions,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const DEFAULT_MODES: ModeProfile[] = [
   {
      id: 'developer',
      name_zh: '开发者模式',
      name_en: 'Developer Mode',
      icon: 'code',
      auto_domains: [
         'localhost',
         '127.0.0.1',
         'github.com',
         'stackoverflow.com',
         'developer.mozilla.org',
      ],
      adblock: true,
      force_dark: false,
      ext_side_panel: true,
      ext_reader_mode: false,
      ext_yt_ad_skipper: false,
      ext_gh_harmonizer: true,
      ext_media_booster: false,
      ext_userscript_engine: true,
      ext_mouse_gestures: true,
      dev_drawer_access: true,
      fps_hud: false,
      theme: '',
      layout: '',
   },
   {
      id: 'study',
      name_zh: '学习阅读模式',
      name_en: 'Study & Reader',
      icon: 'reader',
      auto_domains: [
         'wikipedia.org',
         'arxiv.org',
         'medium.com',
         'substack.com',
      ],
      adblock: true,
      force_dark: false,
      ext_side_panel: false,
      ext_reader_mode: true,
      ext_yt_ad_skipper: true,
      ext_gh_harmonizer: false,
      ext_media_booster: false,
      ext_userscript_engine: true,
      ext_mouse_gestures: true,
      dev_drawer_access: false,
      fps_hud: false,
      theme: '',
      layout: '',
   },
   {
      id: 'media',
      name_zh: '影音娱乐模式',
      name_en: 'Media Mode',
      icon: 'media',
      auto_domains: ['youtube.com', 'bilibili.com', 'twitch.tv', 'netflix.com'],
      adblock: true,
      force_dark: false,
      ext_side_panel: false,
      ext_reader_mode: false,
      ext_yt_ad_skipper: true,
      ext_gh_harmonizer: false,
      ext_media_booster: true,
      ext_userscript_engine: true,
      ext_mouse_gestures: true,
      dev_drawer_access: false,
      fps_hud: false,
      theme: '',
      layout: '',
   },
];

export const ModesSection: React.FC = () => {
   const { payload, config, zh, isMobile, updateConfig } = useSettings();
   const profiles: ModeProfile[] =
      Array.isArray(config.mode_profiles) && config.mode_profiles.length > 0
         ? config.mode_profiles
         : DEFAULT_MODES;
   const [selectedId, setSelectedId] = useState<string>(
      profiles[0]?.id || 'developer',
   );
   const activeProfile =
      profiles.find((p) => p.id === selectedId) || profiles[0];
   const themes = payload.themes ?? [];

   const updateProfile = (id: string, patch: Partial<ModeProfile>) => {
      const next = profiles.map((p) => (p.id === id ? { ...p, ...patch } : p));
      updateConfig({ mode_profiles: next });
   };

   const addProfile = () => {
      const idx = profiles.length + 1;
      const id = `custom_${Date.now().toString(36)}`;
      const next: ModeProfile = {
         id,
         name_zh: `自定义模式 ${idx}`,
         name_en: `Custom Mode ${idx}`,
         icon: 'spark',
         auto_domains: [],
         adblock: true,
         force_dark: false,
         ext_side_panel: false,
         ext_reader_mode: false,
         ext_yt_ad_skipper: false,
         ext_gh_harmonizer: false,
         ext_media_booster: false,
         ext_userscript_engine: true,
         ext_mouse_gestures: true,
         dev_drawer_access: true,
         fps_hud: false,
         theme: '',
         layout: '',
      };
      updateConfig(
         { mode_profiles: [...profiles, next] },
         translate(zh, 'settings.modes.created_new_mode'),
      );
      setSelectedId(id);
   };

   const deleteProfile = (id: string) => {
      if (profiles.length <= 1) return;
      const next = profiles.filter((p) => p.id !== id);
      const activeMode =
         config.active_mode === id ? 'auto' : config.active_mode;
      updateConfig(
         { mode_profiles: next, active_mode: activeMode },
         translate(zh, 'settings.modes.mode_removed'),
      );
      setSelectedId(next[0].id);
   };

   const toggleFlags: Array<{
      key: keyof ModeProfile;
      zh: string;
      en: string;
   }> = [
      { key: 'adblock', zh: '广告护盾', en: 'Adblock Shield' },
      { key: 'force_dark', zh: '强制网页深色', en: 'Force dark web pages' },
      { key: 'ext_side_panel', zh: '侧边栏笔记', en: 'Side Panel' },
      { key: 'ext_reader_mode', zh: '阅读模式', en: 'Reader Mode' },
      {
         key: 'ext_yt_ad_skipper',
         zh: 'YouTube 广告跳过',
         en: 'YouTube Ad Skipper',
      },
      {
         key: 'ext_gh_harmonizer',
         zh: 'GitHub 主题增强',
         en: 'GitHub Harmonizer',
      },
      { key: 'ext_media_booster', zh: '影音倍速与画中画', en: 'Media Booster' },
      {
         key: 'ext_userscript_engine',
         zh: '用户脚本引擎',
         en: 'Userscript Engine',
      },
      ...(!isMobile
         ? [
              {
                 key: 'ext_mouse_gestures' as const,
                 zh: '鼠标手势',
                 en: 'Mouse Gestures',
              },
           ]
         : []),
      {
         key: 'dev_drawer_access',
         zh: '开发者抽屉访问',
         en: 'Dev Drawer Access',
      },
      { key: 'fps_hud', zh: 'FPS 性能悬浮标', en: 'FPS HUD Overlay' },
   ];

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.modes.contextual_modes')}
            actions={
               <Button size="sm" variant="primary" onClick={addProfile}>
                  <Plus className="h-3.5 w-3.5" />
                  {translate(zh, 'settings.modes.new_mode')}
               </Button>
            }
         />

         <SettingCard className="mb-4">
            <SettingRow
               label={translate(zh, 'settings.modes.mode_activation_strategy')}
               hint={
                  translate(zh, 'settings.modes.auto_detect_per_domain_lock_a_single_profi')
               }
            >
               <Select
                  value={config.active_mode || 'auto'}
                  onChange={(e) =>
                     updateConfig({ active_mode: e.target.value })
                  }
                  className="w-56"
               >
                  <option value="auto">
                     {translate(zh, 'settings.modes.auto_detect_by_domain')}
                  </option>
                  <option value="off">
                     {translate(zh, 'settings.modes.off_global_config_only')}
                  </option>
                  {profiles.map((p) => (
                     <option key={p.id} value={p.id}>
                        {zh
                           ? `锁定：${p.name_zh || p.name_en || p.id}`
                           : `Lock: ${p.name_en || p.name_zh || p.id}`}
                     </option>
                  ))}
               </Select>
            </SettingRow>
         </SettingCard>

         {/* Mode tabs */}
         {activeProfile && (
            <div className="mb-4">
               <SegmentedControl
                  value={activeProfile.id}
                  options={profiles.map((p) => ({
                     value: p.id,
                     label: zh
                        ? p.name_zh || p.name_en || p.id
                        : p.name_en || p.name_zh || p.id,
                  }))}
                  onChange={(id) => setSelectedId(id)}
               />
            </div>
         )}

         {activeProfile && (
            <div className="space-y-4 border-t border-(--fnx-hairline) pt-4">
               <div className="flex flex-wrap items-end justify-between gap-2.5">
                  <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.modes.chinese_name')}
                        </span>
                        <Input
                           value={activeProfile.name_zh || ''}
                           onChange={(e) =>
                              updateProfile(activeProfile.id, {
                                 name_zh: e.target.value,
                              })
                           }
                           placeholder={translate(zh, 'settings.modes.chinese_name')}
                           className="h-8 text-[12.5px]"
                        />
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.modes.english_name')}
                        </span>
                        <Input
                           value={activeProfile.name_en || ''}
                           onChange={(e) =>
                              updateProfile(activeProfile.id, {
                                 name_en: e.target.value,
                              })
                           }
                           placeholder={translate(zh, 'settings.modes.english_name')}
                           className="h-8 text-[12.5px]"
                        />
                     </label>
                  </div>
                  {profiles.length > 1 && (
                     <Button
                        variant="danger"
                        onClick={() => deleteProfile(activeProfile.id)}
                     >
                        <Trash2 className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.modes.delete')}
                     </Button>
                  )}
               </div>

               <div className={`grid grid-cols-1 gap-3 ${isMobile ? '' : 'sm:grid-cols-2'}`}>
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                        {translate(zh, 'settings.modes.override_theme_optional')}
                     </label>
                     <Select
                        value={activeProfile.theme || ''}
                        onChange={(e) =>
                           updateProfile(activeProfile.id, {
                              theme: e.target.value,
                           })
                        }
                        className="w-full"
                     >
                        <option value="">
                           {translate(zh, 'settings.modes.follow_global_theme')}
                        </option>
                        {themes.map((t) => (
                           <option key={t.id} value={t.id}>
                              {t.name}
                           </option>
                        ))}
                     </Select>
                  </div>
                  {!isMobile && (
                     <div>
                        <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                           {translate(zh, 'settings.modes.override_layout_optional')}
                        </label>
                        <Select
                           value={activeProfile.layout || ''}
                           onChange={(e) =>
                              updateProfile(activeProfile.id, {
                                 layout: e.target.value,
                              })
                           }
                           className="w-full"
                        >
                           <option value="">
                              {translate(zh, 'settings.modes.follow_global_layout')}
                           </option>
                           <option value="deck">
                              {translate(zh, 'settings.modes.deck_two_row')}
                           </option>
                           <option value="vertical">
                              {translate(zh, 'settings.modes.vertical_sidebar')}
                           </option>
                        </Select>
                     </div>
                  )}
               </div>

               <div>
                  <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                     {translate(zh, 'settings.modes.auto_trigger_domains_comma_or_newline_sepa')}
                  </label>
                  <textarea
                     key={`domains_${activeProfile.id}`}
                     rows={2}
                     defaultValue={(activeProfile.auto_domains ?? []).join(
                        ', ',
                     )}
                     onBlur={(e) => {
                        const list = e.target.value
                           .split(/[\n,]+/)
                           .map((s) => s.trim().toLowerCase())
                           .filter(Boolean);
                        updateProfile(activeProfile.id, { auto_domains: list });
                     }}
                     className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2.5 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                  />
               </div>

               <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                  {toggleFlags.map((flag) => (
                     <div
                        key={flag.key}
                        className="flex items-center justify-between gap-3 py-2.5"
                     >
                        <span className="min-w-0 flex-1 text-[13px] text-(--fnx-fg)">
                           {zh ? flag.zh : flag.en}
                        </span>
                        <Switch
                           checked={Boolean(activeProfile[flag.key])}
                           onChange={(v) =>
                              updateProfile(activeProfile.id, { [flag.key]: v })
                           }
                        />
                     </div>
                  ))}
               </div>
            </div>
         )}

         <SectionFooterActions
            rows={[
               {
                  id: 'reset',
                  label: translate(zh, 'settings.footer.reset_to_defaults'),
                  hint: translate(zh, 'settings.footer.modes_reset_hint'),
                  danger: true,
                  actions: (
                     <ConfirmButton
                        label={translate(zh, 'settings.modes.reset_defaults')}
                        onConfirm={() => {
                           updateConfig(
                              {
                                 active_mode: 'auto',
                                 mode_profiles: DEFAULT_MODES,
                              },
                              translate(
                                 zh,
                                 'settings.modes.reset_mode_profiles',
                              ),
                           );
                           setSelectedId(DEFAULT_MODES[0].id);
                        }}
                     />
                  ),
               },
            ]}
         />
      </div>
   );
};
