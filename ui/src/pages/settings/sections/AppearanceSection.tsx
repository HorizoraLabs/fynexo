import React, { useEffect, useRef, useState } from 'react';
import {
   Copy,
   Download,
   FolderOpen,
   Palette,
   Plus,
   RotateCcw,
   Trash2,
   Upload,
   X,
} from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import UI_DEFAULTS from '@/lib/defaults.json';
import { sendIpc } from '@/lib/ipc';
import { isLightHex } from '@/lib/theme';
import type { ThemeColors } from '@/lib/types';
import {
   DisclosureSection,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const ACCENT_PRESETS: Array<{ hex: string; nameEn: string; nameZh: string }> = [
   { hex: '#818cf8', nameEn: 'Iris', nameZh: '鸢尾紫' },
   { hex: '#3b82f6', nameEn: 'Blue', nameZh: '钴蓝' },
   { hex: '#06b6d4', nameEn: 'Cyan', nameZh: '青蓝' },
   { hex: '#10b981', nameEn: 'Emerald', nameZh: '翡翠绿' },
   { hex: '#22c55e', nameEn: 'Green', nameZh: '翠绿' },
   { hex: '#eab308', nameEn: 'Amber', nameZh: '琥珀黄' },
   { hex: '#f97316', nameEn: 'Orange', nameZh: '暖橙' },
   { hex: '#f43f5e', nameEn: 'Rose', nameZh: '玫红' },
   { hex: '#a855f7', nameEn: 'Purple', nameZh: '紫罗兰' },
];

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

function mixHex(hexA: string, hexB: string, weightA: number): string {
   const parse = (h: string) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
      if (!m) return [30, 34, 48];
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
   };
   const [r1, g1, b1] = parse(hexA);
   const [r2, g2, b2] = parse(hexB);
   const w = Math.max(0, Math.min(1, weightA));
   const ch = (a: number, b: number) =>
      Math.round(a * w + b * (1 - w))
         .toString(16)
         .padStart(2, '0');
   return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`;
}

const LayoutPreviewCard: React.FC<{
   active: boolean;
   label: string;
   variant: 'deck' | 'vertical' | 'zen';
   onClick: () => void;
}> = ({ active, label, variant, onClick }) => (
   <button
      type="button"
      onClick={onClick}
      className={`group flex flex-col rounded-(--r-lg) border p-2.5 text-left cursor-pointer transition-all ${
         active
            ? 'border-(--fnx-accent) bg-(--fnx-surface) ring-1 ring-(--fnx-accent)/55'
            : 'border-(--fnx-hairline) bg-(--fnx-surface)/40 hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-surface)/75'
      }`}
   >
      {/* Miniature wireframe browser window */}
      <div className="mb-2.5 flex h-[72px] w-full overflow-hidden rounded-(--r-sm) border border-(--fnx-hairline) bg-(--fnx-bg)">
         {variant === 'deck' && (
            <div className="flex w-full flex-col">
               <div className="flex items-end gap-1 bg-(--fnx-bg) px-1.5 pt-1.5">
                  <span className="h-2.5 w-8 rounded-t-[3px] bg-(--fnx-elevated)" />
                  <span className="h-2 w-7 rounded-t-[3px] bg-(--fnx-panel)/70" />
                  <span className="h-2 w-6 rounded-t-[3px] bg-(--fnx-panel)/50" />
               </div>
               <div className="flex h-3.5 items-center gap-1 border-b border-(--fnx-hairline) bg-(--fnx-panel) px-1.5">
                  <span className="h-1.5 w-full rounded-full bg-(--fnx-surface)" />
               </div>
               <div className="flex-1 bg-(--fnx-bg)/60" />
            </div>
         )}
         {variant === 'vertical' && (
            <div className="flex w-full">
               <div className="flex w-[32%] flex-col gap-1 border-r border-(--fnx-hairline) bg-(--fnx-panel)/70 p-1.5">
                  <span className="h-2 w-full rounded-[2px] bg-(--fnx-elevated)" />
                  <span className="h-1.5 w-4/5 rounded-[2px] bg-(--fnx-muted)/35" />
                  <span className="h-1.5 w-3/4 rounded-[2px] bg-(--fnx-muted)/25" />
               </div>
               <div className="flex flex-1 flex-col">
                  <div className="flex h-3.5 items-center border-b border-(--fnx-hairline) bg-(--fnx-panel)/50 px-1.5">
                     <span className="h-1.5 w-full rounded-full bg-(--fnx-surface)" />
                  </div>
                  <div className="flex-1 bg-(--fnx-bg)/60" />
               </div>
            </div>
         )}
         {variant === 'zen' && (
            <div className="relative flex w-full flex-col bg-(--fnx-bg)/60">
               <div className="flex h-3 items-center justify-center border-b border-dashed border-(--fnx-hairline-hover) bg-(--fnx-panel)/35">
                  <span className="h-[3px] w-9 rounded-full bg-(--fnx-accent)/70" />
               </div>
               <div className="flex flex-1 items-center justify-center px-3">
                  <span className="h-7 w-full rounded-[3px] border border-(--fnx-hairline)/60 bg-(--fnx-surface)/30" />
               </div>
            </div>
         )}
      </div>
      <span
         className={`text-[12.5px] font-medium ${
            active ? 'text-(--fnx-fg)' : 'text-(--fnx-secondary)'
         }`}
      >
         {label}
      </span>
   </button>
);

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
   const [designerOpen, setDesignerOpen] = useState(false);
   const customAccentInputRef = useRef<HTMLInputElement | null>(null);
   const [customFontDraft, setCustomFontDraft] = useState(
      config.page_font_family || '',
   );
   useEffect(() => {
      setCustomFontDraft(config.page_font_family || '');
   }, [config.page_font_family]);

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

   const currentBg = String(activeColors.bg || '#111318');
   const currentIsLight = isLightHex(currentBg);
   const appearanceMode: 'system' | 'light' | 'dark' =
      schedMode === 'system'
         ? 'system'
         : currentIsLight
           ? 'light'
           : 'dark';

   const currentAccent = String(activeColors.accent || '#818cf8').toLowerCase();
   const topbar = styles.topbar ?? {};
   const currentLayout = String(
      topbar.layout || UI_DEFAULTS.topbar.layout,
   ).toLowerCase();
   const layoutKind: 'deck' | 'vertical' | 'zen' = Boolean(topbar.auto_hide)
      ? 'zen'
      : currentLayout === 'vertical'
        ? 'vertical'
        : 'deck';

   const bmBarVal =
      String(topbar.bookmarks_bar || UI_DEFAULTS.topbar.bookmarks_bar) ===
      'never'
         ? 'hidden'
         : String(topbar.bookmarks_bar || UI_DEFAULTS.topbar.bookmarks_bar);

   const setAppearanceMode = (mode: 'system' | 'light' | 'dark') => {
      if (mode === 'system') {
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
            { theme_schedule_mode: 'system' },
            translate(zh, 'settings.appearance.appearance_set_to_system'),
         );
         return;
      }
      const targetThemeId =
         mode === 'light'
            ? config.theme_light_id || 'light'
            : config.theme_dark_id || 'dark';
      const targetPreset = themes.find((t) => t.id === targetThemeId);
      if (customEnabled && targetPreset?.colors) {
         const nextBg = String(targetPreset.colors.bg || '#111318');
         const nextLight = isLightHex(nextBg);
         const preservedAccent = String(
            styles.colors?.accent || targetPreset.colors.accent || '#818cf8',
         );
         updateStyles((prev) => ({
            ...prev,
            colors: {
               ...(prev.colors ?? {}),
               ...targetPreset.colors,
               use_custom_colors: true,
               accent: preservedAccent,
               accent_bg: mixHex(
                  preservedAccent,
                  nextBg,
                  nextLight ? 0.16 : 0.22,
               ),
            },
         }));
      } else if (customEnabled) {
         updateStyles((prev) => ({
            ...prev,
            colors: {
               ...(prev.colors ?? {}),
               use_custom_colors: false,
            },
         }));
      }
      updateConfig(
         { theme_schedule_mode: 'manual', theme: targetThemeId },
         mode === 'light'
            ? translate(zh, 'settings.appearance.switched_to_light_appearance')
            : translate(zh, 'settings.appearance.switched_to_dark_appearance'),
      );
   };

   const applyAccentColor = (hex: string) => {
      const baseThemeColors =
         (schedMode === 'manual'
            ? themes.find((t) => t.id === config.theme)?.colors
            : undefined) ??
         payload.active_theme ??
         {};
      const base = customEnabled ? activeColors : baseThemeColors;
      const baseBg = String(base.bg || '#111318');
      const accentBg = mixHex(hex, baseBg, isLightHex(baseBg) ? 0.16 : 0.22);
      updateStyles((prev) => ({
         ...prev,
         colors: {
            ...(prev.colors ?? {}),
            ...base,
            use_custom_colors: true,
            accent: hex,
            accent_bg: accentBg,
         },
      }));
   };

   const resetAccentToTheme = () => {
      updateStyles(
         (prev) => ({
            ...prev,
            colors: {
               ...(prev.colors ?? {}),
               use_custom_colors: false,
            },
         }),
         translate(zh, 'settings.appearance.restored_theme_default_accent'),
      );
   };

   const applyLayout = (next: 'deck' | 'vertical' | 'zen') => {
      updateStyles(
         (prev) => ({
            ...prev,
            topbar: {
               ...(prev.topbar ?? {}),
               layout: next === 'vertical' ? 'vertical' : 'deck',
               auto_hide: next === 'zen',
               vertical_auto_expand: false,
            },
         }),
         next === 'deck'
            ? translate(zh, 'settings.appearance.switched_to_tabs_on_top')
            : next === 'vertical'
              ? translate(zh, 'settings.appearance.switched_to_tabs_on_the_side')
              : translate(zh, 'settings.appearance.switched_to_zen_auto_hide'),
      );
   };

   const handleImportTheme = () => {
      pickJsonFile((json, filename) => {
         sendIpc({ type: 'IMPORT_THEME_JSON', json, filename });
         showToast(
            translate(zh, 'settings.appearance.imported_theme', { v0: filename }),
         );
      });
   };

   const handleSaveCustomTheme = (includeStyles: boolean) => {
      const rawName = newThemeName.trim() || (translate(zh, 'settings.appearance.custom_theme'));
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
         description: translate(zh, 'settings.appearance.custom_theme_exported_from_visual_color_de'),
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
      showToast(translate(zh, 'settings.appearance.saved_theme', { v0: rawName }));
      setNewThemeName('');
      setDesignerOpen(false);
   };

   const updateColorToken = (key: keyof ThemeColors, value: string) => {
      updateStyles((prev) => ({
         ...prev,
         colors: {
            ...(prev.colors ?? {}),
            ...activeColors,
            use_custom_colors: true,
            [key]: value,
         },
      }));
   };

   return (
      <div>
         <SectionHeader title={translate(zh, 'settings.appearance.appearance')} />

         <SettingCard>
            {/* 1. System / Light / Dark */}
            <SettingRow label={translate(zh, 'settings.appearance.color_mode')}>
               <SegmentedControl
                  value={appearanceMode}
                  onChange={setAppearanceMode}
                  options={[
                     { value: 'system', label: translate(zh, 'settings.appearance.system') },
                     { value: 'light', label: translate(zh, 'settings.appearance.light') },
                     { value: 'dark', label: translate(zh, 'settings.appearance.dark') },
                  ]}
               />
            </SettingRow>

            {/* 2. Accent color swatches */}
            <SettingRow
               label={translate(zh, 'settings.appearance.accent_color')}
               hint={
                  translate(zh, 'settings.appearance.the_colors_of_tabs_toolbars_menus_and_high')
               }
            >
               <div className="flex flex-wrap items-center gap-2">
                  {customEnabled && (
                     <button
                        type="button"
                        onClick={resetAccentToTheme}
                        title={
                           translate(zh, 'settings.appearance.reset_to_theme_default_accent')
                        }
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline-hover) bg-(--fnx-surface) text-(--fnx-muted) transition-colors hover:text-(--fnx-fg)"
                     >
                        <RotateCcw className="h-3 w-3" />
                     </button>
                  )}
                  <button
                     type="button"
                     onClick={() => customAccentInputRef.current?.click()}
                     title={translate(zh, 'settings.appearance.custom_accent_color')}
                     className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-(--fnx-hairline-hover) p-[2px] transition-transform hover:scale-110"
                     style={{
                        background:
                           'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #6366f1, #ec4899, #ef4444)',
                     }}
                  >
                     <span className="h-full w-full rounded-full border border-black/25 bg-transparent" />
                     <input
                        ref={customAccentInputRef}
                        type="color"
                        value={
                           /^#[0-9a-f]{6}$/i.test(currentAccent)
                              ? currentAccent
                              : '#818cf8'
                        }
                        onChange={(e) => applyAccentColor(e.target.value)}
                        aria-label={translate(zh, 'settings.appearance.custom_accent_color')}
                        className="sr-only"
                     />
                  </button>
                  {ACCENT_PRESETS.map((preset) => {
                     const selected =
                        currentAccent === preset.hex.toLowerCase();
                     return (
                        <button
                           key={preset.hex}
                           type="button"
                           onClick={() => applyAccentColor(preset.hex)}
                           title={zh ? preset.nameZh : preset.nameEn}
                           aria-label={zh ? preset.nameZh : preset.nameEn}
                           aria-pressed={selected}
                           className={`h-5.5 w-5.5 cursor-pointer rounded-full transition-transform hover:scale-110 ${
                              selected
                                 ? 'ring-2 ring-(--fnx-fg) ring-offset-2 ring-offset-(--fnx-bg)'
                                 : ''
                           }`}
                           style={{ backgroundColor: preset.hex }}
                        />
                     );
                  })}
               </div>
            </SettingRow>

            {/* 3. Force dark mode */}
            <SettingRow
               label={translate(zh, 'settings.appearance.force_dark_mode')}
               hint={
                  translate(zh, 'settings.appearance.darken_web_pages_that_don_t_provide_a_dark')
               }
            >
               <Switch
                  checked={Boolean(config.force_dark)}
                  onChange={(next) =>
                     updateConfig(
                        { force_dark: next },
                        next
                           ? translate(zh, 'settings.appearance.force_dark_mode_enabled')
                           : translate(zh, 'settings.appearance.force_dark_mode_disabled'),
                     )
                  }
               />
            </SettingRow>

            {/* 4. Visual Layout Picker (Desktop) */}
            {!isMobile && (
               <div className="border-b border-(--fnx-hairline) py-4">
                  <div className="mb-3 text-[13.5px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.appearance.layout')}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                     <LayoutPreviewCard
                        variant="deck"
                        active={layoutKind === 'deck'}
                        label={translate(zh, 'settings.appearance.tabs_on_top')}
                        onClick={() => applyLayout('deck')}
                     />
                     <LayoutPreviewCard
                        variant="vertical"
                        active={layoutKind === 'vertical'}
                        label={translate(zh, 'settings.appearance.tabs_on_the_side')}
                        onClick={() => applyLayout('vertical')}
                     />
                     <LayoutPreviewCard
                        variant="zen"
                        active={layoutKind === 'zen'}
                        label={translate(zh, 'settings.appearance.zen_auto_hide')}
                        onClick={() => applyLayout('zen')}
                     />
                  </div>
               </div>
            )}

            {/* 5. Show bookmarks bar */}
            {!isMobile && (
               <SettingRow label={translate(zh, 'settings.appearance.show_bookmarks_bar')}>
                  <Select
                     value={bmBarVal}
                     onChange={(e) =>
                        updateStyles((prev) => ({
                           ...prev,
                           topbar: {
                              ...(prev.topbar ?? {}),
                              bookmarks_bar: e.target.value,
                           },
                        }))
                     }
                     className="w-44"
                  >
                     <option value="always">{translate(zh, 'settings.appearance.always')}</option>
                     <option value="newtab">
                        {translate(zh, 'settings.appearance.new_tab_only')}
                     </option>
                     <option value="hidden">{translate(zh, 'settings.appearance.hidden')}</option>
                  </Select>
               </SettingRow>
            )}

            {/* 6. Default page zoom */}
            <SettingRow label={translate(zh, 'settings.appearance.default_page_zoom')}>
               <Select
                  value={String(config.default_zoom ?? 1.0)}
                  onChange={(e) => {
                     const z = Number(e.target.value) || 1.0;
                     updateConfig({ default_zoom: z });
                     sendIpc({ type: 'SET_ZOOM', zoom: z, global: true });
                  }}
                  className="w-28"
               >
                  {[
                     0.5, 0.75, 0.85, 0.9, 1.0, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5,
                     1.75, 2.0,
                  ].map((z) => (
                     <option key={z} value={String(z)}>
                        {Math.round(z * 100)}%
                     </option>
                  ))}
               </Select>
            </SettingRow>

            {/* 7. Web page font & minimum size */}
            <SettingRow
               label={translate(
                  zh,
                  'settings.general.web_page_font_minimum_size',
               )}
               hint={translate(
                  zh,
                  'settings.general.override_body_font_family_or_enforce_reada',
               )}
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

         {/* 7. Built-in & Custom Theme Presets (3-column grid aligned with Layout cards + Customize card) */}
         <GroupLabel>{translate(zh, 'settings.appearance.themes')}</GroupLabel>
         <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {themes.map((t) => {
               const selected = config.theme === t.id && !designerOpen;
               const c = t.colors || {};
               const activateTheme = () => {
                  setDesignerOpen(false);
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
                     translate(zh, 'settings.appearance.switched_theme', { v0: t.name }),
                  );
               };
               return (
                  <div
                     key={t.id}
                     role="button"
                     tabIndex={0}
                     aria-pressed={selected}
                     onClick={activateTheme}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                           e.preventDefault();
                           activateTheme();
                        }
                     }}
                     className={`group relative cursor-pointer rounded-(--r-lg) border p-2.5 outline-none transition-all focus-visible:ring-2 focus-visible:ring-(--fnx-accent) ${
                        selected
                           ? 'border-(--fnx-accent) bg-(--fnx-surface) ring-1 ring-(--fnx-accent)/55'
                           : 'border-(--fnx-hairline) bg-(--fnx-surface)/40 hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-surface)/75'
                     }`}
                  >
                     <div
                        className="mb-2.5 flex h-[62px] flex-col justify-between overflow-hidden rounded-(--r-sm) border p-2"
                        style={{
                           background: c.bg || '#111318',
                           borderColor: c.border || '#2e3444',
                        }}
                     >
                        <div className="flex items-center gap-1.5">
                           <span
                              className="h-2.5 w-10 rounded-t-[3px]"
                              style={{
                                 background:
                                    c.tab_active || c.panel || '#1f232d',
                              }}
                           />
                           <span
                              className="h-2 w-7 rounded-t-[3px] opacity-65"
                              style={{
                                 background: c.surface || '#181b22',
                              }}
                           />
                           <span
                              className="ml-auto h-2.5 w-2.5 rounded-full"
                              style={{ background: c.accent || '#818cf8' }}
                           />
                        </div>
                        <div
                           className="flex h-4 items-center rounded-[3px] px-1.5"
                           style={{ background: c.surface || '#181b22' }}
                        >
                           <span
                              className="h-1.5 w-14 rounded-full opacity-65"
                              style={{ background: c.fg || '#dfe3ec' }}
                           />
                           <span
                              className="ml-auto h-1.5 w-5 rounded-full"
                              style={{ background: c.accent || '#818cf8' }}
                           />
                        </div>
                     </div>
                     <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[12.5px] font-medium text-(--fnx-fg)">
                           {t.name}
                        </span>
                        {!t.builtin && (
                           <button
                              type="button"
                              onClick={(e) => {
                                 e.stopPropagation();
                                 sendIpc({ type: 'DELETE_THEME', id: t.id });
                                 showToast(
                                    translate(zh, 'settings.appearance.deleted_theme', { v0: t.name }),
                                 );
                              }}
                              className={`cursor-pointer rounded p-0.5 text-(--fnx-muted) transition-opacity hover:text-(--fnx-danger) focus-visible:opacity-100 ${
                                 isMobile
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100'
                              }`}
                              title={translate(zh, 'settings.appearance.delete_theme')}
                           >
                              <Trash2 className="h-3.5 w-3.5" />
                           </button>
                        )}
                     </div>
                  </div>
               );
            })}

            {/* Last Card: + Customize */}
            <button
               type="button"
               onClick={() => {
                  const nextOpen = !designerOpen;
                  setDesignerOpen(nextOpen);
                  if (nextOpen && !customEnabled) {
                     updateStyles((prev) => ({
                        ...prev,
                        colors: {
                           ...(prev.colors ?? {}),
                           ...activeColors,
                           use_custom_colors: true,
                        },
                     }));
                  }
               }}
               className={`group flex flex-col rounded-(--r-lg) border border-dashed p-2.5 text-left cursor-pointer transition-all ${
                  designerOpen
                     ? 'border-(--fnx-accent) bg-(--fnx-surface) ring-1 ring-(--fnx-accent)/55'
                     : 'border-(--fnx-hairline-hover) bg-(--fnx-surface)/25 hover:border-(--fnx-accent)/70 hover:bg-(--fnx-surface)/60'
               }`}
            >
               <div className="mb-2.5 flex h-[62px] w-full items-center justify-center gap-1.5 rounded-(--r-sm) border border-dashed border-(--fnx-hairline) bg-(--fnx-bg)/50 text-(--fnx-muted) transition-colors group-hover:text-(--fnx-accent)">
                  <Plus className="h-4 w-4" />
                  <Palette className="h-4 w-4" />
               </div>
               <span
                  className={`text-[12.5px] font-medium ${
                     designerOpen
                        ? 'text-(--fnx-accent)'
                        : 'text-(--fnx-secondary) group-hover:text-(--fnx-fg)'
                  }`}
               >
                  {translate(zh, 'settings.appearance.customize')}
               </span>
            </button>
         </div>

         {/* Inline Theme Customizer Panel (opens directly when clicking "+ Customize") */}
         {designerOpen && (
            <div className="fnx-anim-pop mt-4 space-y-3.5 rounded-(--r-lg) border border-(--fnx-hairline-hover) bg-(--fnx-surface)/55 p-4">
               <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                     <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-(--fnx-accent)" />
                        <span className="text-[13.5px] font-medium text-(--fnx-fg)">
                           {translate(zh, 'settings.appearance.customize')}
                        </span>
                     </div>
                     <p className="mt-0.5 text-[12px] text-(--fnx-muted)">
                        {translate(zh, 'settings.appearance.customize_theme_desc')}
                     </p>
                  </div>
                  <button
                     type="button"
                     onClick={() => setDesignerOpen(false)}
                     className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     aria-label="Close"
                  >
                     <X className="h-4 w-4" />
                  </button>
               </div>

               <div className="flex flex-wrap items-center gap-2">
                  <Input
                     value={newThemeName}
                     onChange={(e) => setNewThemeName(e.target.value)}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter' && newThemeName.trim()) {
                           handleSaveCustomTheme(false);
                        }
                     }}
                     placeholder={translate(
                        zh,
                        'settings.appearance.theme_name_e_g_solarized',
                     )}
                     className="h-8 min-w-[200px] flex-1 text-[12.5px]"
                  />
                  <Button
                     variant="primary"
                     onClick={() => handleSaveCustomTheme(false)}
                  >
                     {translate(zh, 'settings.appearance.save_theme')}
                  </Button>
                  <Button
                     onClick={() => handleSaveCustomTheme(true)}
                  >
                     {translate(zh, 'settings.appearance.save_full_pack')}
                  </Button>
               </div>

               <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {COLOR_TOKENS.map((tok) => {
                     const raw = String(
                        styles.colors?.[tok.key] ||
                           activeColors[tok.key] ||
                           '#111318',
                     );
                     const hexPicker = /^#[0-9a-fA-F]{6}$/.test(raw)
                        ? raw
                        : '#818cf8';
                     return (
                        <div
                           key={tok.key}
                           className="flex items-center gap-2 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2"
                        >
                           <input
                              type="color"
                              value={hexPicker}
                              onChange={(e) =>
                                 updateColorToken(tok.key, e.target.value)
                              }
                              className="h-6 w-6 shrink-0 cursor-pointer rounded border border-(--fnx-hairline-hover) bg-transparent p-0"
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

         {/* 8. Schedule & Theme Packs (Collapsible) */}
         <DisclosureSection
            title={translate(zh, 'settings.appearance.schedule_theme_packs')}
            desc={translate(zh, 'settings.appearance.schedule_theme_packs_desc')}
            defaultOpen={schedMode === 'schedule'}
         >
            <SettingCard flush>
               <SettingRow
                  label={translate(zh, 'settings.appearance.auto_day_night_schedule')}
               >
                  <Select
                     value={schedMode}
                     onChange={(e) =>
                        updateConfig({ theme_schedule_mode: e.target.value })
                     }
                     className="w-40"
                  >
                     <option value="manual">{translate(zh, 'settings.appearance.manual')}</option>
                     <option value="system">
                        {translate(zh, 'settings.appearance.follow_os')}
                     </option>
                     <option value="schedule">
                        {translate(zh, 'settings.appearance.schedule')}
                     </option>
                  </Select>
               </SettingRow>

               {schedMode !== 'manual' && (
                  <div className="grid grid-cols-1 gap-3 border-b border-(--fnx-hairline) py-4 sm:grid-cols-2">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.appearance.day_theme')}
                        </span>
                        <Select
                           value={config.theme_light_id || 'light'}
                           onChange={(e) =>
                              updateConfig({ theme_light_id: e.target.value })
                           }
                           className="w-full"
                        >
                           {themes.map((t) => (
                              <option key={t.id} value={t.id}>
                                 {t.name}
                              </option>
                           ))}
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.appearance.night_theme')}
                        </span>
                        <Select
                           value={config.theme_dark_id || 'dark'}
                           onChange={(e) =>
                              updateConfig({ theme_dark_id: e.target.value })
                           }
                           className="w-full"
                        >
                           {themes.map((t) => (
                              <option key={t.id} value={t.id}>
                                 {t.name}
                              </option>
                           ))}
                        </Select>
                     </label>

                     {schedMode === 'schedule' && (
                        <>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.appearance.day_start_hour')}
                              </span>
                              <div className="flex items-center gap-1.5">
                                 <Input
                                    type="number"
                                    min={0}
                                    max={23}
                                    value={config.theme_day_start ?? 7}
                                    onChange={(e) =>
                                       updateConfig({
                                          theme_day_start: Math.max(
                                             0,
                                             Math.min(
                                                23,
                                                Number(e.target.value) || 0,
                                             ),
                                          ),
                                       })
                                    }
                                    className="h-8 w-20 px-2 text-center font-mono text-[12px]"
                                 />
                                 <span className="font-mono text-[12px] text-(--fnx-muted)">
                                    :00
                                 </span>
                              </div>
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.appearance.night_start_hour')}
                              </span>
                              <div className="flex items-center gap-1.5">
                                 <Input
                                    type="number"
                                    min={0}
                                    max={23}
                                    value={config.theme_night_start ?? 19}
                                    onChange={(e) =>
                                       updateConfig({
                                          theme_night_start: Math.max(
                                             0,
                                             Math.min(
                                                23,
                                                Number(e.target.value) || 0,
                                             ),
                                          ),
                                       })
                                    }
                                    className="h-8 w-20 px-2 text-center font-mono text-[12px]"
                                 />
                                 <span className="font-mono text-[12px] text-(--fnx-muted)">
                                    :00
                                 </span>
                              </div>
                           </label>
                        </>
                     )}
                  </div>
               )}
            </SettingCard>

            {/* Import / Export / themes folder */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
               <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" onClick={handleImportTheme}>
                     <Upload className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.appearance.import_json')}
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
                     {translate(zh, 'settings.appearance.export_json')}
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
                     {translate(zh, 'settings.appearance.export_full_pack')}
                  </Button>
                  {!isMobile && (
                     <Button
                        size="sm"
                        onClick={() => sendIpc({ type: 'OPEN_THEMES_DIR' })}
                     >
                        <FolderOpen className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.appearance.open_themes')}
                     </Button>
                  )}
               </div>
               {payload.themes_dir && (
                  <button
                     type="button"
                     onClick={() => {
                        navigator.clipboard
                           ?.writeText(String(payload.themes_dir))
                           .catch(() => {});
                        showToast(
                           translate(zh, 'settings.appearance.copied_themes_path'),
                        );
                     }}
                     className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     title={payload.themes_dir}
                  >
                     <Copy className="h-3 w-3" />
                     <span className="max-w-[220px] truncate">
                        {payload.themes_dir}
                     </span>
                  </button>
               )}
            </div>
         </DisclosureSection>
      </div>
   );
};
