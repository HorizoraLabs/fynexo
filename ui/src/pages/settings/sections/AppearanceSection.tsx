import React, { useState } from 'react';
import {
   Copy,
   Download,
   FolderOpen,
   Palette,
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
import { sendIpc } from '@/lib/ipc';
import type { ThemeColors } from '@/lib/types';
import {
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';

const COLOR_TOKENS: Array<{
   key: keyof ThemeColors;
   labelEn: string;
   labelZh: string;
}> = [
   { key: 'bg', labelEn: 'Canvas BG', labelZh: '画布背景' },
   { key: 'panel', labelEn: 'Panel / Sidebar', labelZh: '面板 / 侧边栏' },
   { key: 'surface', labelEn: 'Surface / Input', labelZh: '表层 / 输入框' },
   { key: 'elevated', labelEn: 'Elevated / Active', labelZh: '浮层 / 激活态' },
   { key: 'border', labelEn: 'Border', labelZh: '边框线' },
   { key: 'border_hover', labelEn: 'Border Hover', labelZh: '边框悬停' },
   { key: 'fg', labelEn: 'Primary Text', labelZh: '主文字色' },
   { key: 'secondary', labelEn: 'Secondary Text', labelZh: '次文字色' },
   { key: 'muted', labelEn: 'Muted Text', labelZh: '弱化文字' },
   { key: 'accent', labelEn: 'Accent', labelZh: '主题强调色' },
   { key: 'accent_bg', labelEn: 'Accent Tint', labelZh: '强调色底纹' },
   { key: 'hover', labelEn: 'Hover Fill', labelZh: '悬停底色' },
   { key: 'tab_active', labelEn: 'Active Tab', labelZh: '当前标签页' },
   { key: 'tab_inactive', labelEn: 'Inactive Tab', labelZh: '非激活标签页' },
];

export const AppearanceSection: React.FC = () => {
   const {
      payload,
      config,
      styles,
      zh,
      isMobile,
      showToast,
      updateConfig,
      updateStyles,
   } = useSettings();
   const [newThemeName, setNewThemeName] = useState('');

   const themes = payload.themes ?? [];
   const activeColors: ThemeColors = {
      ...(payload.active_theme ?? {}),
      ...(styles.colors?.use_custom_colors ? styles.colors : {}),
   };
   const customEnabled = Boolean(styles.colors?.use_custom_colors);
   const schedMode = (config.theme_schedule_mode || 'system') as
      | 'manual'
      | 'system'
      | 'schedule';

   const handleImportTheme = () => {
      pickJsonFile((json, filename) => {
         sendIpc({ type: 'IMPORT_THEME_JSON', json, filename });
         showToast(
            zh ? `已导入主题：${filename}` : `Imported theme: ${filename}`,
         );
      });
   };

   const handleSaveCustomTheme = (includeStyles: boolean) => {
      const rawName = newThemeName.trim() || (zh ? '我的主题' : 'Custom Theme');
      const slug =
         rawName
            .toLowerCase()
            .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'custom-theme';
      const colors: Record<string, string> = {};
      for (const t of COLOR_TOKENS) {
         const v = styles.colors?.[t.key] ?? activeColors[t.key];
         if (typeof v === 'string' && v) colors[t.key] = v;
      }
      const presetObj: Record<string, unknown> = {
         id: slug,
         name: rawName,
         author: 'User',
         description: zh
            ? '可视化调色板导出的自定义主题'
            : 'Custom theme exported from Visual Color Designer',
         colors,
      };
      if (includeStyles) {
         presetObj.styles = styles;
      }
      sendIpc({
         type: 'IMPORT_THEME_JSON',
         json: JSON.stringify(presetObj, null, 2),
         filename: `${slug}.json`,
      });
      showToast(zh ? `已保存主题：${rawName}` : `Saved theme: ${rawName}`);
      setNewThemeName('');
   };

   const updateColorToken = (key: keyof ThemeColors, value: string) => {
      updateStyles((prev) => ({
         ...prev,
         colors: {
            ...activeColors,
            ...(prev.colors ?? {}),
            use_custom_colors: true,
            [key]: value,
         },
      }));
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '主题与配色' : 'Appearance'}
            desc={
               zh
                  ? '选择内置主题、配置昼夜自动切换，或导入 / 导出完整主题包。'
                  : 'Pick a built-in palette, schedule day/night switching, or import/export *.json themes.'
            }
            actions={
               <>
                  <Button size="sm" onClick={handleImportTheme}>
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入 .json' : 'Import .json'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({
                           type: 'EXPORT_THEME',
                           id: config.theme || 'dark',
                        })
                     }
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出 .json' : 'Export .json'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({
                           type: 'EXPORT_THEME',
                           id: config.theme || 'dark',
                           include_styles: true,
                        })
                     }
                  >
                     {zh ? '导出完整包' : 'Export Full Pack'}
                  </Button>
                  {!isMobile && (
                     <Button
                        size="sm"
                        onClick={() => sendIpc({ type: 'OPEN_THEMES_DIR' })}
                     >
                        <FolderOpen className="h-3.5 w-3.5" />
                        {zh ? '打开 themes/' : 'Open themes/'}
                     </Button>
                  )}
               </>
            }
         />

         <SettingCard>
            <SettingRow
               label={zh ? '自定义调色板覆盖' : 'Custom color palette'}
               hint={
                  zh
                     ? '开启后可实时微调界面 14 项色彩令牌，并导出为独立 themes/*.json 主题文件。'
                     : 'Override all 14 color tokens live and save as a standalone themes/*.json file.'
               }
            >
               <Switch
                  checked={customEnabled}
                  onChange={(next) =>
                     updateStyles(
                        (prev) => ({
                           ...prev,
                           colors: {
                              ...activeColors,
                              ...(prev.colors ?? {}),
                              use_custom_colors: next,
                           },
                        }),
                        next
                           ? zh
                              ? '已启用自定义调色板'
                              : 'Custom color palette enabled'
                           : zh
                             ? '已恢复使用预设主题色'
                             : 'Using active theme preset colors',
                     )
                  }
               />
            </SettingRow>

            <SettingRow
               label={
                  zh ? '昼夜自动主题切换' : 'Auto day / night theme switching'
               }
               hint={
                  zh
                     ? '手动锁定、跟随系统深浅色，或按每日时段自动切换日间 / 夜间主题。'
                     : 'Lock manually, follow OS light/dark preference, or switch on a daily schedule.'
               }
               alignTop={schedMode !== 'manual'}
            >
               <div className="flex flex-wrap items-center justify-end gap-2">
                  <Select
                     value={schedMode}
                     onChange={(e) =>
                        updateConfig({ theme_schedule_mode: e.target.value })
                     }
                     className="w-36"
                  >
                     <option value="manual">
                        {zh ? '手动选择' : 'Manual'}
                     </option>
                     <option value="system">
                        {zh ? '跟随系统' : 'Follow OS'}
                     </option>
                     <option value="schedule">
                        {zh ? '按时间切换' : 'Day / Night Schedule'}
                     </option>
                  </Select>
                  {schedMode !== 'manual' && (
                     <>
                        <Select
                           value={config.theme_light_id || 'light'}
                           onChange={(e) =>
                              updateConfig({ theme_light_id: e.target.value })
                           }
                           className="w-auto min-w-36"
                           aria-label={zh ? '日间主题' : 'Day theme'}
                        >
                           {themes.map((t) => (
                              <option key={t.id} value={t.id}>
                                 {zh ? `日: ${t.name}` : `Day: ${t.name}`}
                              </option>
                           ))}
                        </Select>
                        <Select
                           value={config.theme_dark_id || 'dark'}
                           onChange={(e) =>
                              updateConfig({ theme_dark_id: e.target.value })
                           }
                           className="w-auto min-w-36"
                           aria-label={zh ? '夜间主题' : 'Night theme'}
                        >
                           {themes.map((t) => (
                              <option key={t.id} value={t.id}>
                                 {zh ? `夜: ${t.name}` : `Night: ${t.name}`}
                              </option>
                           ))}
                        </Select>
                     </>
                  )}
                  {schedMode === 'schedule' && (
                     <div className="flex items-center gap-1.5 text-[12px] text-(--fnx-secondary)">
                        <Input
                           type="number"
                           min={0}
                           max={23}
                           value={config.theme_day_start ?? 7}
                           onChange={(e) =>
                              updateConfig({
                                 theme_day_start: Math.max(
                                    0,
                                    Math.min(23, Number(e.target.value) || 0),
                                 ),
                              })
                           }
                           className="h-8 w-16 font-mono text-center"
                           title={
                              zh
                                 ? '日间开始小时 (0-23)'
                                 : 'Day start hour (0-23)'
                           }
                        />
                        <span>–</span>
                        <Input
                           type="number"
                           min={0}
                           max={23}
                           value={config.theme_night_start ?? 19}
                           onChange={(e) =>
                              updateConfig({
                                 theme_night_start: Math.max(
                                    0,
                                    Math.min(23, Number(e.target.value) || 0),
                                 ),
                              })
                           }
                           className="h-8 w-16 font-mono text-center"
                           title={
                              zh
                                 ? '夜间开始小时 (0-23)'
                                 : 'Night start hour (0-23)'
                           }
                        />
                     </div>
                  )}
               </div>
            </SettingRow>
         </SettingCard>

         {customEnabled && (
            <div className="mt-4 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-4">
               <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                     <Palette className="h-4 w-4 text-(--fnx-accent)" />
                     <span className="text-[13.5px] font-medium text-(--fnx-fg)">
                        {zh ? '可视化调色器' : 'Visual Color Designer'}
                     </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                     <Input
                        value={newThemeName}
                        onChange={(e) => setNewThemeName(e.target.value)}
                        placeholder={
                           zh
                              ? '主题名称（如 Solarized）'
                              : 'Theme name (e.g. Solarized)'
                        }
                        className="h-8 w-44 text-[12px]"
                     />
                     <Button
                        size="sm"
                        onClick={() => handleSaveCustomTheme(false)}
                     >
                        {zh ? '保存主题 .json' : 'Save .json'}
                     </Button>
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleSaveCustomTheme(true)}
                     >
                        {zh ? '保存完整包' : 'Save Full Pack'}
                     </Button>
                  </div>
               </div>
               <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                  {COLOR_TOKENS.map((tok) => {
                     const raw = String(
                        styles.colors?.[tok.key] ||
                           activeColors[tok.key] ||
                           '#111113',
                     );
                     const hexPicker = /^#[0-9a-fA-F]{6}$/.test(raw)
                        ? raw
                        : '#7c6af7';
                     return (
                        <div
                           key={tok.key}
                           className="flex items-center gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) p-2"
                        >
                           <input
                              type="color"
                              value={hexPicker}
                              onChange={(e) =>
                                 updateColorToken(tok.key, e.target.value)
                              }
                              className="h-7 w-7 shrink-0 cursor-pointer rounded border border-(--fnx-border) bg-transparent p-0"
                           />
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[11.5px] font-medium text-(--fnx-fg)">
                                 {zh ? tok.labelZh : tok.labelEn}
                              </div>
                              <input
                                 type="text"
                                 value={raw}
                                 onChange={(e) =>
                                    updateColorToken(tok.key, e.target.value)
                                 }
                                 className="mt-0.5 w-full bg-transparent font-mono text-[11px] text-(--fnx-muted) outline-none focus:text-(--fnx-fg)"
                              />
                           </div>
                        </div>
                     );
                  })}
               </div>
            </div>
         )}

         <div className="mt-6 mb-2 flex items-center justify-between gap-2">
            <GroupLabel>{zh ? '可用主题' : 'Themes'}</GroupLabel>
            {payload.themes_dir && (
               <button
                  type="button"
                  onClick={() => {
                     navigator.clipboard
                        ?.writeText(String(payload.themes_dir))
                        .catch(() => {});
                     showToast(
                        zh ? '已复制 themes/ 目录路径' : 'Copied themes/ path',
                     );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] text-(--fnx-muted) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
                  title={payload.themes_dir}
               >
                  <Copy className="h-3 w-3" />
                  <span className="max-w-[260px] truncate">
                     {payload.themes_dir}
                  </span>
               </button>
            )}
         </div>

         <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {themes.map((t) => {
               const selected = config.theme === t.id;
               const c = t.colors || {};
               return (
                  <div
                     key={t.id}
                     onClick={() => {
                        if (customEnabled) {
                           updateStyles((prev) => ({
                              ...prev,
                              colors: {
                                 ...(prev.colors ?? {}),
                                 use_custom_colors: false,
                              },
                           }));
                        }
                        updateConfig(
                           { theme: t.id, theme_schedule_mode: 'manual' },
                           zh
                              ? `已切换主题：${t.name}`
                              : `Switched theme: ${t.name}`,
                        );
                     }}
                     className={`group relative cursor-pointer rounded-(--r-lg) border p-3 transition-all ${
                        selected
                           ? 'border-(--fnx-accent) bg-[var(--fnx-elevated)] ring-1 ring-(--fnx-accent)/40'
                           : 'border-(--fnx-border) bg-(--fnx-panel) hover:border-[var(--fnx-border-hover)]'
                     }`}
                  >
                     {/* Mini browser preview */}
                     <div
                        className="mb-2.5 h-14 overflow-hidden rounded-[var(--r-md)] border p-2"
                        style={{
                           background: c.bg || '#111',
                           borderColor: c.border || '#333',
                        }}
                     >
                        <div className="flex items-center gap-1.5">
                           <span
                              className="h-3 w-12 rounded-sm"
                              style={{
                                 background:
                                    c.tab_active || c.elevated || '#222',
                              }}
                           />
                           <span
                              className="h-3 w-10 rounded-sm opacity-75"
                              style={{
                                 background:
                                    c.tab_inactive || c.panel || '#1a1a1a',
                              }}
                           />
                           <span
                              className="ml-auto h-2.5 w-2.5 rounded-full"
                              style={{ background: c.accent || '#7c6af7' }}
                           />
                        </div>
                        <div
                           className="mt-2 flex h-4 items-center rounded-sm px-1.5"
                           style={{ background: c.surface || '#19191c' }}
                        >
                           <span
                              className="h-1.5 w-16 rounded-full"
                              style={{
                                 background: c.fg || '#e4e4e7',
                                 opacity: 0.7,
                              }}
                           />
                           <span
                              className="ml-auto h-1.5 w-6 rounded-full"
                              style={{ background: c.accent || '#7c6af7' }}
                           />
                        </div>
                     </div>

                     <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                           <div className="truncate text-[13px] font-medium text-(--fnx-fg)">
                              {t.name}
                           </div>
                           <div className="truncate text-[11px] text-(--fnx-muted)">
                              {t.description ||
                                 (t.builtin
                                    ? zh
                                       ? '内置主题'
                                       : 'Built-in'
                                    : t.author || 'Custom')}
                           </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                           {selected && (
                              <span className="rounded-full bg-[var(--fnx-accent-bg)] px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-accent)">
                                 {zh ? '使用中' : 'Active'}
                              </span>
                           )}
                           {!t.builtin && (
                              <button
                                 type="button"
                                 onClick={(e) => {
                                    e.stopPropagation();
                                    sendIpc({ type: 'DELETE_THEME', id: t.id });
                                    showToast(
                                       zh
                                          ? `已删除主题：${t.name}`
                                          : `Deleted theme: ${t.name}`,
                                    );
                                 }}
                                 className="cursor-pointer rounded p-1 text-(--fnx-muted) opacity-0 transition-opacity hover:bg-[#ef4444]/15 hover:text-[#f87171] group-hover:opacity-100"
                                 title={
                                    zh
                                       ? '删除自定义主题'
                                       : 'Delete custom theme'
                                 }
                              >
                                 <Trash2 className="h-3.5 w-3.5" />
                              </button>
                           )}
                        </div>
                     </div>
                  </div>
               );
            })}
         </div>
      </div>
   );
};
