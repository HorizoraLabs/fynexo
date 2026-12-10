import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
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
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';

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
   const { payload, config, zh, updateConfig } = useSettings();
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
         zh ? '已新建场景模式' : 'Created new mode',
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
         zh ? '已删除模式' : 'Mode removed',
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
      { key: 'ext_mouse_gestures', zh: '鼠标手势', en: 'Mouse Gestures' },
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
            title={zh ? '场景模式' : 'Contextual Modes'}
            desc={
               zh
                  ? '根据访问的域名自动切换主题、布局与内置模块组合（如开发、学习、影音）。'
                  : 'Automatically switch theme, layout, and built-in modules based on the active domain.'
            }
            actions={
               <>
                  <ConfirmButton
                     label={zh ? '恢复默认' : 'Reset defaults'}
                     onConfirm={() => {
                        updateConfig(
                           {
                              active_mode: 'auto',
                              mode_profiles: DEFAULT_MODES,
                           },
                           zh ? '已恢复默认场景模式' : 'Reset mode profiles',
                        );
                        setSelectedId(DEFAULT_MODES[0].id);
                     }}
                  />
                  <Button size="sm" variant="primary" onClick={addProfile}>
                     <Plus className="h-3.5 w-3.5" />
                     {zh ? '新建模式' : 'New Mode'}
                  </Button>
               </>
            }
         />

         <SettingCard className="mb-4">
            <SettingRow
               label={zh ? '模式激活策略' : 'Mode Activation Strategy'}
               hint={
                  zh
                     ? '自动检测当前域名匹配场景，或手动锁定单一场景 / 关闭场景覆盖。'
                     : 'Auto-detect per domain, lock a single profile globally, or disable.'
               }
            >
               <Select
                  value={config.active_mode || 'auto'}
                  onChange={(e) =>
                     updateConfig({ active_mode: e.target.value })
                  }
                  className="w-48"
               >
                  <option value="auto">
                     {zh ? '自动匹配域名（推荐）' : 'Auto-detect by domain'}
                  </option>
                  <option value="off">
                     {zh
                        ? '关闭（仅使用全局设置）'
                        : 'Off (global config only)'}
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
         <div className="mb-3 flex flex-wrap gap-1.5">
            {profiles.map((p) => {
               const isSel = activeProfile?.id === p.id;
               return (
                  <button
                     key={p.id}
                     type="button"
                     onClick={() => setSelectedId(p.id)}
                     className={`cursor-pointer rounded-[var(--r-md)] border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                        isSel
                           ? 'border-(--fnx-accent) bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                           : 'border-[var(--fnx-border)] bg-[var(--fnx-panel)] text-[var(--fnx-secondary)] hover:text-[var(--fnx-fg)]'
                     }`}
                  >
                     {zh
                        ? p.name_zh || p.name_en || p.id
                        : p.name_en || p.name_zh || p.id}
                  </button>
               );
            })}
         </div>

         {activeProfile && (
            <div className="space-y-4 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-4">
               <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--fnx-border)] pb-3">
                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                     <Input
                        value={activeProfile.name_zh || ''}
                        onChange={(e) =>
                           updateProfile(activeProfile.id, {
                              name_zh: e.target.value,
                           })
                        }
                        placeholder={zh ? '中文名称' : 'Chinese name'}
                        className="h-8 text-[12.5px]"
                     />
                     <Input
                        value={activeProfile.name_en || ''}
                        onChange={(e) =>
                           updateProfile(activeProfile.id, {
                              name_en: e.target.value,
                           })
                        }
                        placeholder={zh ? '英文名称' : 'English name'}
                        className="h-8 text-[12.5px]"
                     />
                  </div>
                  {profiles.length > 1 && (
                     <Button
                        size="sm"
                        variant="danger"
                        onClick={() => deleteProfile(activeProfile.id)}
                     >
                        <Trash2 className="h-3.5 w-3.5" />
                        {zh ? '删除' : 'Delete'}
                     </Button>
                  )}
               </div>

               <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-[var(--fnx-secondary)]">
                        {zh ? '绑定主题（可选）' : 'Override Theme (optional)'}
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
                           {zh ? '跟随当前全局主题' : 'Follow global theme'}
                        </option>
                        {themes.map((t) => (
                           <option key={t.id} value={t.id}>
                              {t.name}
                           </option>
                        ))}
                     </Select>
                  </div>
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-[var(--fnx-secondary)]">
                        {zh
                           ? '绑定顶栏布局（可选）'
                           : 'Override Layout (optional)'}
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
                           {zh ? '跟随当前布局' : 'Follow global layout'}
                        </option>
                        <option value="deck">
                           {zh ? '双层顶栏 (Deck)' : 'Deck (two-row)'}
                        </option>
                        <option value="compact">
                           {zh ? '单行紧凑 (Compact)' : 'Compact single-row'}
                        </option>
                        <option value="vertical">
                           {zh ? '侧边垂直标签 (Vertical)' : 'Vertical Sidebar'}
                        </option>
                     </Select>
                  </div>
               </div>

               <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--fnx-secondary)]">
                     {zh
                        ? '自动触发域名（每行或逗号分隔，支持 *.example.com）'
                        : 'Auto-trigger domains (comma or newline separated, supports *.example.com)'}
                  </label>
                  <textarea
                     key={`domains_${activeProfile.id}`}
                     rows={2}
                     defaultValue={(activeProfile.auto_domains ?? []).join(', ')}
                     onBlur={(e) => {
                        const list = e.target.value
                           .split(/[\n,]+/)
                           .map((s) => s.trim().toLowerCase())
                           .filter(Boolean);
                        updateProfile(activeProfile.id, { auto_domains: list });
                     }}
                     className="w-full rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] p-2.5 font-mono text-[12px] text-[var(--fnx-fg)] outline-none focus:border-(--fnx-accent)"
                  />
               </div>

               <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {toggleFlags.map((flag) => (
                     <div
                        key={flag.key}
                        className="flex items-center justify-between rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-3 py-2"
                     >
                        <span className="text-[12.5px] text-[var(--fnx-fg)]">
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
      </div>
   );
};
