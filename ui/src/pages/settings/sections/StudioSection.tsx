import React, { useEffect, useState } from 'react';
import {
   ArrowDown,
   ArrowUp,
   FolderOpen,
   RefreshCw,
   RotateCcw,
   Save,
} from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { ComponentStyles } from '@/lib/types';
import {
   ConfirmButton,
   DisclosureSection,
   GroupLabel,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';

const DEFAULT_TOOLBAR_ITEMS = ['shield', 'downloads', 'sidepanel'];

const ALL_TOOLBAR_ITEMS = [
   'shield',
   'downloads',
   'sidepanel',
   'vault',
   'extensions',
   'split',
];

const TOOLBAR_LABELS: Record<string, { zh: string; en: string }> = {
   vault: { zh: '密码库', en: 'Passwords' },
   downloads: { zh: '下载', en: 'Downloads' },
   extensions: { zh: '扩展', en: 'Extensions' },
   shield: { zh: '广告护盾', en: 'Shield' },
   sidepanel: { zh: '侧边栏', en: 'Side Panel' },
   split: { zh: '分屏视图', en: 'Split View' },
};

export const StudioSection: React.FC = () => {
   const { styles, zh, isMobile, showToast, updateStyles } = useSettings();

   const [chromeCss, setChromeCss] = useState(styles.tokens?.chrome_css || '');
   const [pagesCss, setPagesCss] = useState(styles.tokens?.pages_css || '');
   const [rawJson, setRawJson] = useState(() =>
      JSON.stringify(styles, null, 2),
   );
   const [jsonError, setJsonError] = useState('');

   useEffect(() => {
      setChromeCss(styles.tokens?.chrome_css || '');
      setPagesCss(styles.tokens?.pages_css || '');
      setRawJson(JSON.stringify(styles, null, 2));
   }, [styles]);

   const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
   const tabs = (styles.tabs ?? {}) as Record<string, unknown>;
   const addr = (styles.address_bar ?? {}) as Record<string, unknown>;
   const mobileBar = (styles.mobile_bar ?? {}) as Record<string, unknown>;
   const nt = styles.newtab ?? {};
   const tokens = styles.tokens ?? {};
   const reader = (styles.reader ?? {}) as Record<string, unknown>;
   const sp = styles.settings_page ?? {};

   const toolbarItems: string[] = Array.isArray(topbar.toolbar_items)
      ? (topbar.toolbar_items as string[])
      : DEFAULT_TOOLBAR_ITEMS;

   const patchTopbar = (patch: Record<string, unknown>, msg?: string) =>
      updateStyles(
         (p) => ({ ...p, topbar: { ...(p.topbar ?? {}), ...patch } }),
         msg,
      );
   const patchTabs = (patch: Record<string, unknown>) =>
      updateStyles((p) => ({ ...p, tabs: { ...(p.tabs ?? {}), ...patch } }));
   const patchAddr = (patch: Record<string, unknown>) =>
      updateStyles((p) => ({
         ...p,
         address_bar: { ...(p.address_bar ?? {}), ...patch },
      }));
   const patchTokens = (
      patch: Partial<NonNullable<ComponentStyles['tokens']>>,
      msg?: string,
   ) =>
      updateStyles(
         (p) => ({ ...p, tokens: { ...(p.tokens ?? {}), ...patch } }),
         msg,
      );
   const patchNewTab = (
      patch: Partial<NonNullable<ComponentStyles['newtab']>>,
   ) =>
      updateStyles((p) => ({
         ...p,
         newtab: { ...(p.newtab ?? {}), ...patch },
      }));
   const patchReader = (patch: Record<string, unknown>) =>
      updateStyles((p) => ({
         ...p,
         reader: { ...(p.reader ?? {}), ...patch },
      }));

   const applyLayoutPreset = (preset: 'deck' | 'compact' | 'arc' | 'zen') => {
      if (preset === 'deck') {
         updateStyles(
            (p) => ({
               ...p,
               topbar: {
                  ...(p.topbar ?? {}),
                  layout: 'deck',
                  bookmarks_bar: 'newtab',
                  auto_hide: false,
                  height: '38px',
                  titlebar_height: '38px',
               },
               tokens: { ...(p.tokens ?? {}), radius_scale: 1.0 },
            }),
            zh ? '已应用极简顶部双层布局' : 'Applied Minimal Top Deck layout',
         );
      } else if (preset === 'compact') {
         updateStyles(
            (p) => ({
               ...p,
               topbar: {
                  ...(p.topbar ?? {}),
                  layout: 'compact',
                  bookmarks_bar: 'newtab',
                  auto_hide: false,
                  height: '38px',
               },
               tokens: { ...(p.tokens ?? {}), radius_scale: 0.95 },
            }),
            zh ? '已应用单行紧凑布局' : 'Applied Single-Row Compact layout',
         );
      } else if (preset === 'arc') {
         updateStyles(
            (p) => ({
               ...p,
               topbar: {
                  ...(p.topbar ?? {}),
                  layout: 'vertical',
                  bookmarks_bar: 'newtab',
                  auto_hide: false,
                  vertical_auto_expand: false,
                  vertical_width: '220px',
                  vertical_side: 'left',
                  height: '38px',
               },
               tokens: { ...(p.tokens ?? {}), radius_scale: 1.05 },
            }),
            zh ? '已应用极简侧边栏布局' : 'Applied Minimal Sidebar layout',
         );
      } else {
         updateStyles(
            (p) => ({
               ...p,
               topbar: {
                  ...(p.topbar ?? {}),
                  layout: 'vertical',
                  vertical_auto_expand: true,
                  auto_hide: true,
                  bookmarks_bar: 'hidden',
               },
            }),
            zh ? '已应用无干扰沉浸布局' : 'Applied Zen Immersion layout',
         );
      }
   };

   const moveToolbarItem = (idx: number, dir: -1 | 1) => {
      const target = idx + dir;
      if (target < 0 || target >= toolbarItems.length) return;
      const next = [...toolbarItems];
      [next[idx], next[target]] = [next[target], next[idx]];
      patchTopbar({ toolbar_items: next });
   };

   const toggleToolbarItem = (id: string, enabled: boolean) => {
      if (enabled) {
         if (!toolbarItems.includes(id)) {
            patchTopbar({ toolbar_items: [...toolbarItems, id] });
         }
      } else {
         patchTopbar({
            toolbar_items: toolbarItems.filter((x) => x !== id),
         });
      }
   };

   const hasCustomCss = Boolean(
      (styles.tokens?.chrome_css || '').trim() ||
      (styles.tokens?.pages_css || '').trim(),
   );

   const applyRawJson = () => {
      try {
         const parsed = JSON.parse(rawJson) as ComponentStyles;
         setJsonError('');
         updateStyles(
            () => parsed,
            zh ? '已应用并保存 JSON 样式配置' : 'Applied & saved JSON styles',
         );
      } catch (err) {
         setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
      }
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '布局与样式' : 'Layout & Style'}
            desc={
               zh
                  ? '一键切换浏览器布局预设、调整顶栏与起始页模块，按需展开精细尺寸或开发者 CSS。'
                  : 'Switch layout presets, customize toolbar & Start Page modules, or expand fine geometry & developer CSS.'
            }
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() => {
                        sendIpc({ type: 'RELOAD_STYLES' });
                        showToast(
                           zh
                              ? '已从磁盘重新加载样式配置'
                              : 'Reloaded styles from disk',
                        );
                     }}
                  >
                     <RefreshCw className="h-3.5 w-3.5" />
                     {zh ? '重新加载' : 'Reload'}
                  </Button>
                  <ConfirmButton
                     label={zh ? '重置全部样式' : 'Reset all'}
                     onConfirm={() => {
                        sendIpc({ type: 'RESET_STYLES' });
                        showToast(
                           zh
                              ? '已恢复组件默认样式'
                              : 'Reset component styles to defaults',
                        );
                     }}
                  />
               </>
            }
         />

         {/* Layout presets */}
         <GroupLabel>
            {zh ? '一键布局预设' : 'One-click UI Layout Preset'}
         </GroupLabel>
         <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
               { id: 'deck' as const, zh: '经典双层', en: 'Classic Deck' },
               { id: 'compact' as const, zh: '单行紧凑', en: 'Compact Single' },
               { id: 'arc' as const, zh: '侧边垂直', en: 'Vertical Sidebar' },
               { id: 'zen' as const, zh: '禅意沉浸', en: 'Zen Auto-hide' },
            ].map((p) => (
               <button
                  key={p.id}
                  type="button"
                  onClick={() => applyLayoutPreset(p.id)}
                  className="cursor-pointer rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) px-3 py-2.5 text-center text-[12.5px] font-medium text-(--fnx-fg) transition-colors hover:border-(--fnx-accent) hover:bg-[var(--fnx-elevated)]"
               >
                  {zh ? p.zh : p.en}
               </button>
            ))}
         </div>

         {/* Desktop Topbar & Omnibox */}
         <GroupLabel>
            {zh ? '桌面顶栏与地址栏' : 'Desktop Topbar & Omnibox'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '显示桌面顶栏' : 'Show desktop topbar'}
               hint={
                  zh
                     ? '关闭后将进入全屏无边框内容视图（可用快捷键呼出地址栏）。'
                     : 'Hide chrome bar for full-bleed viewport.'
               }
            >
               <Switch
                  checked={topbar.visible_on_desktop !== false}
                  onChange={(v) => patchTopbar({ visible_on_desktop: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh ? '顶栏布局与书签栏显示' : 'Header layout & bookmarks bar'
               }
               hint={
                  zh
                     ? '切换双层、单行或垂直侧边栏布局，以及书签栏何时展示。'
                     : 'Choose tab strip layout and bookmarks bar visibility.'
               }
            >
               <div className="flex flex-wrap justify-end gap-2">
                  <Select
                     value={
                        String(topbar.layout || 'deck') === 'single'
                           ? 'compact'
                           : String(topbar.layout || 'deck')
                     }
                     onChange={(e) => patchTopbar({ layout: e.target.value })}
                     className="w-36"
                  >
                     <option value="deck">{zh ? '双层顶栏' : 'Deck'}</option>
                     <option value="compact">
                        {zh ? '单行紧凑' : 'Compact Row'}
                     </option>
                     <option value="vertical">
                        {zh ? '垂直侧边栏' : 'Vertical'}
                     </option>
                  </Select>
                  <Select
                     value={
                        String(topbar.bookmarks_bar || 'always') === 'never'
                           ? 'hidden'
                           : String(topbar.bookmarks_bar || 'always')
                     }
                     onChange={(e) =>
                        patchTopbar({ bookmarks_bar: e.target.value })
                     }
                     className="w-36"
                  >
                     <option value="always">
                        {zh ? '书签栏：始终显示' : 'Bookmarks: Always'}
                     </option>
                     <option value="newtab">
                        {zh ? '书签栏：仅起始页' : 'Bookmarks: NewTab'}
                     </option>
                     <option value="hidden">
                        {zh ? '书签栏：隐藏' : 'Bookmarks: Hidden'}
                     </option>
                  </Select>
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '地址栏与工具栏按钮' : 'Toolbar & omnibox buttons'}
               hint={
                  zh
                     ? '默认仅展示高频按钮，可按需开启或隐藏更多图标。'
                     : 'Only essential icons are shown by default; toggle extras here.'
               }
               alignTop
            >
               <div className="flex max-w-[380px] flex-wrap justify-end gap-3 text-[12px] text-(--fnx-secondary)">
                  {[
                     {
                        key: 'show_star_btn',
                        zh: '收藏星标',
                        en: 'Star',
                        defaultOn: true,
                     },
                     {
                        key: 'show_copy_btn',
                        zh: '复制链接',
                        en: 'Copy URL',
                        defaultOn: false,
                     },
                     {
                        key: 'show_shield_btn',
                        zh: '护盾',
                        en: 'Shield',
                        defaultOn: true,
                     },
                     {
                        key: 'show_downloads_btn',
                        zh: '下载',
                        en: 'Downloads',
                        defaultOn: true,
                     },
                  ].map((b) => (
                     <label
                        key={b.key}
                        className="inline-flex items-center gap-1.5"
                     >
                        <span>{zh ? b.zh : b.en}</span>
                        <Switch
                           checked={
                              b.defaultOn
                                 ? topbar[b.key] !== false
                                 : Boolean(topbar[b.key])
                           }
                           onChange={(v) => patchTopbar({ [b.key]: v })}
                        />
                     </label>
                  ))}
                  {ALL_TOOLBAR_ITEMS.filter((id) =>
                     ['vault', 'extensions', 'sidepanel', 'split'].includes(id),
                  ).map((id) => (
                     <label
                        key={id}
                        className="inline-flex items-center gap-1.5"
                     >
                        <span>
                           {zh ? TOOLBAR_LABELS[id].zh : TOOLBAR_LABELS[id].en}
                        </span>
                        <Switch
                           checked={toolbarItems.includes(id)}
                           onChange={(v) => toggleToolbarItem(id, v)}
                        />
                     </label>
                  ))}
               </div>
            </SettingRow>
         </SettingCard>

         {/* Start Page Quick Settings */}
         <GroupLabel>
            {zh ? '起始页 (fynexo://newtab)' : 'Start Page (fynexo://newtab)'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '主标题与快捷列数' : 'Hero title & grid columns'}
               hint={
                  zh
                     ? '也可以直接在起始页右上角“自定义”抽屉中实时预览调整。'
                     : 'Can also be tweaked live in the Start Page Customizer.'
               }
            >
               <div className="flex items-center gap-2">
                  <Input
                     value={nt.title ?? 'Fynexo'}
                     onChange={(e) => patchNewTab({ title: e.target.value })}
                     className="h-8 w-36 text-[12.5px]"
                  />
                  <Select
                     value={String(nt.shortcuts_columns ?? 0)}
                     onChange={(e) =>
                        patchNewTab({
                           shortcuts_columns: Number(e.target.value),
                        })
                     }
                     className="w-24"
                  >
                     <option value="0">{zh ? '自动' : 'Auto'}</option>
                     {[3, 4, 5, 6].map((n) => (
                        <option key={n} value={String(n)}>
                           {n} {zh ? '列' : 'cols'}
                        </option>
                     ))}
                  </Select>
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '起始页显示模块' : 'Start page modules'}
               hint={
                  zh
                     ? '切换时钟、24 小时制、快捷站点与最近历史模块。'
                     : 'Toggle clock, 24h format, shortcuts, and recent history.'
               }
            >
               <div className="flex flex-wrap justify-end gap-3 text-[12px] text-(--fnx-secondary)">
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '时钟' : 'Clock'}</span>
                     <Switch
                        checked={nt.show_clock !== false}
                        onChange={(v) => patchNewTab({ show_clock: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>24h</span>
                     <Switch
                        checked={nt.use_24h_clock !== false}
                        onChange={(v) => patchNewTab({ use_24h_clock: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '快捷站点' : 'Shortcuts'}</span>
                     <Switch
                        checked={nt.show_shortcuts !== false}
                        onChange={(v) => patchNewTab({ show_shortcuts: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '历史' : 'History'}</span>
                     <Switch
                        checked={nt.show_history !== false}
                        onChange={(v) => patchNewTab({ show_history: v })}
                     />
                  </label>
               </div>
            </SettingRow>
         </SettingCard>

         {/* Visual Style Tokens */}
         <GroupLabel>
            {zh
               ? '圆角、毛玻璃与窗口材质'
               : 'Radius, Glass Blur & Window Backdrop'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={
                  zh
                     ? '全局圆角比例与界面字号缩放'
                     : 'Corner radius & text scale'
               }
               hint={
                  zh
                     ? `圆角：${(tokens.radius_scale ?? 1).toFixed(2)}× · 字号：${Math.round((tokens.font_size_scale ?? 1) * 100)}%`
                     : `Radius: ${(tokens.radius_scale ?? 1).toFixed(2)}× · Font: ${Math.round((tokens.font_size_scale ?? 1) * 100)}%`
               }
            >
               <div className="flex flex-wrap items-center gap-3">
                  <input
                     type="range"
                     min={0}
                     max={2}
                     step={0.1}
                     value={tokens.radius_scale ?? 1}
                     onChange={(e) =>
                        patchTokens({ radius_scale: Number(e.target.value) })
                     }
                     className="w-28 accent-(--fnx-accent)"
                  />
                  <input
                     type="range"
                     min={0.85}
                     max={1.25}
                     step={0.05}
                     value={tokens.font_size_scale ?? 1}
                     onChange={(e) =>
                        patchTokens({ font_size_scale: Number(e.target.value) })
                     }
                     className="w-28 accent-(--fnx-accent)"
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '毛玻璃模糊与表层透明度'
                     : 'Frosted glass blur & surface opacity'
               }
               hint={
                  zh
                     ? `模糊：${tokens.glass_blur ?? 0}px · 透明度：${tokens.surface_opacity ?? 100}%`
                     : `Blur: ${tokens.glass_blur ?? 0}px · Opacity: ${tokens.surface_opacity ?? 100}%`
               }
            >
               <div className="flex flex-wrap items-center gap-3">
                  <input
                     type="range"
                     min={0}
                     max={28}
                     step={1}
                     value={tokens.glass_blur ?? 0}
                     onChange={(e) =>
                        patchTokens({ glass_blur: Number(e.target.value) })
                     }
                     className="w-28 accent-(--fnx-accent)"
                  />
                  <input
                     type="range"
                     min={55}
                     max={100}
                     step={5}
                     value={tokens.surface_opacity ?? 100}
                     onChange={(e) =>
                        patchTokens({ surface_opacity: Number(e.target.value) })
                     }
                     className="w-28 accent-(--fnx-accent)"
                  />
               </div>
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '窗口按钮风格、位置与原生背景材质'
                     : 'Window controls & Win11 backdrop'
               }
               hint={
                  zh
                     ? '自定义右上角控制按钮样式与 Win11 Mica / Acrylic 材质。'
                     : 'Customize traffic-light / Windows controls and DWM backdrop.'
               }
            >
               <div className="flex flex-wrap justify-end gap-1.5">
                  <Select
                     value={tokens.window_controls_style || 'windows'}
                     onChange={(e) =>
                        patchTokens({ window_controls_style: e.target.value })
                     }
                     className="w-28"
                  >
                     <option value="windows">Windows</option>
                     <option value="macos">macOS</option>
                     <option value="minimal">{zh ? '极简' : 'Minimal'}</option>
                  </Select>
                  <Select
                     value={tokens.window_controls_position || 'right'}
                     onChange={(e) =>
                        patchTokens({
                           window_controls_position: e.target.value,
                        })
                     }
                     className="w-24"
                  >
                     <option value="right">{zh ? '居右' : 'Right'}</option>
                     <option value="left">{zh ? '居左' : 'Left'}</option>
                  </Select>
                  <Select
                     value={tokens.window_backdrop || 'none'}
                     onChange={(e) =>
                        patchTokens({ window_backdrop: e.target.value })
                     }
                     className="w-28"
                  >
                     <option value="none">{zh ? '纯色' : 'Solid'}</option>
                     <option value="mica">Mica</option>
                     <option value="acrylic">Acrylic</option>
                     <option value="tabbed">Mica Alt</option>
                  </Select>
               </div>
            </SettingRow>
         </SettingCard>

         {/* Collapsible Fine Geometry & Typography */}
         <DisclosureSection
            title={
               zh
                  ? '精细尺寸、排序与排版细节'
                  : 'Fine Geometry, Toolbar Order & Typography'
            }
            desc={
               zh
                  ? '调整像素尺寸、地址栏样式、工具栏排序、自定义字体、阅读模式纸张和移动端底栏。'
                  : 'Pixel dimensions, address bar style, toolbar ordering, UI fonts, reader paper, and mobile dock.'
            }
         >
            <SettingCard>
               <SettingRow
                  label={
                     zh
                        ? '顶栏 / 标题栏 / 侧边栏尺寸'
                        : 'Topbar, titlebar & sidebar dimensions'
                  }
                  hint={
                     zh
                        ? '自定义 CSS 长度值（如 42px、216px）。'
                        : 'Custom CSS lengths (e.g. 42px, 216px).'
                  }
               >
                  <div className="flex flex-wrap justify-end gap-1.5">
                     <Input
                        value={String(topbar.height || '42px')}
                        onChange={(e) =>
                           patchTopbar({ height: e.target.value })
                        }
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Topbar height"
                     />
                     <Input
                        value={String(topbar.titlebar_height || '44px')}
                        onChange={(e) =>
                           patchTopbar({ titlebar_height: e.target.value })
                        }
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Titlebar height"
                     />
                     <Input
                        value={String(topbar.vertical_width || '216px')}
                        onChange={(e) =>
                           patchTopbar({ vertical_width: e.target.value })
                        }
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Vertical sidebar width"
                     />
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '地址栏形态、对齐与宽度'
                        : 'Address bar style, alignment & width'
                  }
                  hint={
                     zh
                        ? '内联展开或居中胶囊样式。'
                        : 'Inline or pill mode, alignment, and max width.'
                  }
               >
                  <div className="flex flex-wrap justify-end gap-1.5">
                     <Select
                        value={String(addr.mode || 'inline')}
                        onChange={(e) => patchAddr({ mode: e.target.value })}
                        className="w-28"
                     >
                        <option value="inline">{zh ? '内联' : 'Inline'}</option>
                        <option value="pill">{zh ? '居中胶囊' : 'Pill'}</option>
                     </Select>
                     <Select
                        value={String(addr.position || 'center')}
                        onChange={(e) =>
                           patchAddr({ position: e.target.value })
                        }
                        className="w-24"
                     >
                        <option value="left">{zh ? '居左' : 'Left'}</option>
                        <option value="center">{zh ? '居中' : 'Center'}</option>
                     </Select>
                     <Input
                        value={String(addr.width || '100%')}
                        onChange={(e) => patchAddr({ width: e.target.value })}
                        className="h-8 w-24 font-mono text-[12px]"
                     />
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '自定义右侧工具栏排序'
                        : 'Reorder desktop toolbar items'
                  }
                  hint={
                     zh
                        ? '上下调整已启用工具栏图标的顺序。'
                        : 'Reorder enabled right-side action buttons.'
                  }
                  alignTop
               >
                  <div className="w-full max-w-[300px] space-y-1.5">
                     {toolbarItems.map((item, idx) => (
                        <div
                           key={item}
                           className="flex items-center justify-between rounded-[var(--r-sm)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1 text-[12px]"
                        >
                           <span className="text-(--fnx-fg)">
                              {TOOLBAR_LABELS[item]
                                 ? zh
                                    ? TOOLBAR_LABELS[item].zh
                                    : TOOLBAR_LABELS[item].en
                                 : item}
                           </span>
                           <div className="flex items-center gap-1">
                              <button
                                 type="button"
                                 disabled={idx === 0}
                                 onClick={() => moveToolbarItem(idx, -1)}
                                 className="cursor-pointer rounded p-0.5 text-(--fnx-muted) hover:text-(--fnx-fg) disabled:opacity-30"
                              >
                                 <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                 type="button"
                                 disabled={idx === toolbarItems.length - 1}
                                 onClick={() => moveToolbarItem(idx, 1)}
                                 className="cursor-pointer rounded p-0.5 text-(--fnx-muted) hover:text-(--fnx-fg) disabled:opacity-30"
                              >
                                 <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                           </div>
                        </div>
                     ))}
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                           patchTopbar({ toolbar_items: DEFAULT_TOOLBAR_ITEMS })
                        }
                     >
                        <RotateCcw className="h-3 w-3" />
                        {zh ? '恢复默认简洁配置' : 'Reset to clean default'}
                     </Button>
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '标签页尺寸 (高度 · 宽度 · 圆角 · 间距)'
                        : 'Tab geometry (height · width · radius · gap)'
                  }
                  hint={
                     zh
                        ? '精细控制标签页外观比例。'
                        : 'Fine-tune tab dimensions and rounding.'
                  }
               >
                  <div className="flex flex-wrap justify-end gap-1.5">
                     <Input
                        value={String(tabs.height || '32px')}
                        onChange={(e) => patchTabs({ height: e.target.value })}
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Height"
                     />
                     <Input
                        value={String(tabs.width || '204px')}
                        onChange={(e) => patchTabs({ width: e.target.value })}
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Width"
                     />
                     <Input
                        value={String(tabs.border_radius || '8px')}
                        onChange={(e) =>
                           patchTabs({ border_radius: e.target.value })
                        }
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Radius"
                     />
                     <Input
                        value={String(tabs.gap || '4px')}
                        onChange={(e) => patchTabs({ gap: e.target.value })}
                        className="h-8 w-20 font-mono text-[12px]"
                        title="Gap"
                     />
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '标签指示点 & 设置页宽屏布局'
                        : 'Tab indicator dot & full-width settings'
                  }
                  hint={
                     zh
                        ? '显示站点状态指示点，或让设置页展开至全宽。'
                        : 'Toggle tab dot badge and full-width settings workspace.'
                  }
               >
                  <div className="flex items-center gap-4 text-[12px] text-(--fnx-secondary)">
                     <label className="inline-flex items-center gap-1.5">
                        <span>{zh ? '标签徽标' : 'Tab dot'}</span>
                        <Switch
                           checked={tabs.show_indicator_dot !== false}
                           onChange={(v) =>
                              patchTabs({ show_indicator_dot: v })
                           }
                        />
                     </label>
                     <label className="inline-flex items-center gap-1.5">
                        <span>{zh ? '宽屏设置' : 'Full width'}</span>
                        <Switch
                           checked={Boolean(sp.full_width)}
                           onChange={(v) =>
                              updateStyles((p) => ({
                                 ...p,
                                 settings_page: {
                                    ...(p.settings_page ?? {}),
                                    full_width: v,
                                 },
                              }))
                           }
                        />
                     </label>
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '移动端导航栏位置与高度'
                        : 'Mobile dock position & height'
                  }
                  hint={
                     zh
                        ? '用于 Android 端底部或顶部工具栏配置。'
                        : 'Controls mobile dock placement and bar height.'
                  }
               >
                  <div className="flex items-center gap-2">
                     <Select
                        value={String(mobileBar.position || 'bottom')}
                        onChange={(e) =>
                           updateStyles((p) => ({
                              ...p,
                              mobile_bar: {
                                 ...(p.mobile_bar ?? {}),
                                 position: e.target.value,
                              },
                           }))
                        }
                        className="w-28"
                     >
                        <option value="bottom">{zh ? '底部' : 'Bottom'}</option>
                        <option value="top">{zh ? '顶部' : 'Top'}</option>
                     </Select>
                     <Input
                        value={String(mobileBar.height || '54px')}
                        onChange={(e) =>
                           updateStyles((p) => ({
                              ...p,
                              mobile_bar: {
                                 ...(p.mobile_bar ?? {}),
                                 height: e.target.value,
                              },
                           }))
                        }
                        className="h-8 w-20 font-mono text-[12px]"
                     />
                  </div>
               </SettingRow>

               <SettingRow
                  label={zh ? '浏览器界面字体家族' : 'Browser UI font families'}
                  hint={
                     zh
                        ? '留空使用内置 Inter / JetBrains Mono；可点击打开 fonts/ 放入本地字体。'
                        : 'Leave blank for built-in Inter / JetBrains Mono, or drop fonts in fonts/.'
                  }
                  alignTop
               >
                  <div className="flex w-full max-w-[380px] flex-col gap-2">
                     <div className="flex gap-1.5">
                        <Input
                           value={tokens.font_sans || ''}
                           onChange={(e) =>
                              patchTokens({ font_sans: e.target.value })
                           }
                           placeholder="UI Sans font-family"
                           className="h-8 flex-1 font-mono text-[12px]"
                        />
                        {!isMobile && (
                           <Button
                              size="sm"
                              onClick={() =>
                                 sendIpc({ type: 'OPEN_FONTS_DIR' })
                              }
                           >
                              <FolderOpen className="h-3.5 w-3.5" />
                              fonts/
                           </Button>
                        )}
                     </div>
                     <Input
                        value={tokens.font_mono || ''}
                        onChange={(e) =>
                           patchTokens({ font_mono: e.target.value })
                        }
                        placeholder="UI Mono font-family"
                        className="h-8 font-mono text-[12px]"
                     />
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '品牌名称、图标风格与滚动条'
                        : 'Brand name, icon stroke & scrollbar'
                  }
                  hint={
                     zh
                        ? '自定义起始页与窗口标题显示的品牌名称。'
                        : 'Custom brand label, icon weight, and scrollbar style.'
                  }
               >
                  <div className="flex flex-wrap justify-end gap-1.5">
                     <Input
                        value={tokens.brand_name || ''}
                        onChange={(e) =>
                           patchTokens({ brand_name: e.target.value })
                        }
                        placeholder="Fynexo"
                        className="h-8 w-28 text-[12px]"
                     />
                     <Select
                        value={tokens.icon_style || 'regular'}
                        onChange={(e) =>
                           patchTokens({ icon_style: e.target.value })
                        }
                        className="w-24"
                     >
                        <option value="thin">Thin</option>
                        <option value="regular">Regular</option>
                        <option value="bold">Bold</option>
                        <option value="rounded">Rounded</option>
                     </Select>
                     <Select
                        value={tokens.scrollbar_style || 'default'}
                        onChange={(e) =>
                           patchTokens({ scrollbar_style: e.target.value })
                        }
                        className="w-24"
                     >
                        <option value="default">
                           {zh ? '默认' : 'Default'}
                        </option>
                        <option value="thin">{zh ? '细滚动条' : 'Thin'}</option>
                        <option value="hidden">{zh ? '隐藏' : 'Hidden'}</option>
                     </Select>
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     zh
                        ? '阅读模式排版与纸张主题'
                        : 'Reader Mode typography & paper theme'
                  }
                  hint={
                     zh
                        ? '自定义阅读模式的背景纸张与字号。'
                        : 'Default paper theme and font family for Reader Mode.'
                  }
               >
                  <div className="flex flex-wrap justify-end gap-1.5">
                     <Select
                        value={
                           String(reader.theme || 'auto') === 'light'
                              ? 'paper'
                              : String(reader.theme || 'auto')
                        }
                        onChange={(e) => patchReader({ theme: e.target.value })}
                        className="w-28"
                     >
                        <option value="auto">{zh ? '自动' : 'Auto'}</option>
                        <option value="paper">{zh ? '亮白纸' : 'Paper'}</option>
                        <option value="sepia">
                           {zh ? '护眼羊皮' : 'Sepia'}
                        </option>
                        <option value="dark">{zh ? '深色夜读' : 'Dark'}</option>
                     </Select>
                     <Select
                        value={String(reader.font_family || 'sans')}
                        onChange={(e) =>
                           patchReader({ font_family: e.target.value })
                        }
                        className="w-28"
                     >
                        <option value="sans">Sans</option>
                        <option value="serif">Serif</option>
                        <option value="mono">Mono</option>
                     </Select>
                  </div>
               </SettingRow>
            </SettingCard>
         </DisclosureSection>

         {/* Collapsible Developer CSS & JSON Studio */}
         <DisclosureSection
            title={
               zh
                  ? '开发者自定义样式 (userChrome.css · pages_css · JSON)'
                  : 'Developer CSS & Raw JSON Studio'
            }
            desc={
               zh
                  ? '无限制覆写浏览器外壳与内置页面样式，或直接编辑原始 styles.json。'
                  : 'Write unrestricted custom CSS for browser chrome & internal pages, or edit raw styles.json.'
            }
            badge={
               hasCustomCss ? (zh ? '已启用 CSS' : 'CSS Active') : undefined
            }
         >
            <div className="space-y-3 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-4">
               <p className="text-[12px] text-(--fnx-muted)">
                  {zh
                     ? '此处 CSS 注入在无层级样式表末尾，天然覆盖 Tailwind 样式，无需滥用 !important；可针对 [data-fnx="..."] 语义区域精确调整。'
                     : 'Injected as unlayered CSS so your rules cleanly override Tailwind utilities without !important. Target stable [data-fnx="..."] hooks.'}
               </p>
               <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                        {zh
                           ? '浏览器外壳 CSS (tokens.chrome_css)'
                           : 'Browser Chrome CSS (tokens.chrome_css)'}
                     </label>
                     <textarea
                        rows={6}
                        value={chromeCss}
                        onChange={(e) => setChromeCss(e.target.value)}
                        placeholder="/* userChrome.css — e.g. #__fynexo_topbar__ { ... } */"
                        className="w-full rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) p-2.5 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                     />
                  </div>
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                        {zh
                           ? '所有内置页面 CSS (tokens.pages_css)'
                           : 'Internal Pages CSS (tokens.pages_css)'}
                     </label>
                     <textarea
                        rows={6}
                        value={pagesCss}
                        onChange={(e) => setPagesCss(e.target.value)}
                        placeholder="/* Applied to NewTab, Settings, Bookmarks, History, Downloads */"
                        className="w-full rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) p-2.5 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                     />
                  </div>
               </div>
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     onClick={() => {
                        setChromeCss('');
                        setPagesCss('');
                        patchTokens(
                           { chrome_css: '', pages_css: '' },
                           zh ? '已清空自定义 CSS' : 'Cleared custom CSS',
                        );
                     }}
                  >
                     {zh ? '清空 CSS' : 'Clear CSS'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() =>
                        patchTokens(
                           { chrome_css: chromeCss, pages_css: pagesCss },
                           zh
                              ? '已应用并保存自定义 CSS'
                              : 'Applied & saved custom CSS',
                        )
                     }
                  >
                     <Save className="h-3.5 w-3.5" />
                     {zh ? '应用 CSS' : 'Apply CSS'}
                  </Button>
               </div>
            </div>

            <div className="space-y-2.5 rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-4">
               <div className="text-[12.5px] font-medium text-(--fnx-secondary)">
                  {zh ? '原始 styles.json 编辑器' : 'Raw styles.json Editor'}
               </div>
               <textarea
                  rows={10}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) p-2.5 font-mono text-[11.5px] leading-relaxed text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
               />
               {jsonError && (
                  <div className="text-[12px] text-[#f87171]">{jsonError}</div>
               )}
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     onClick={() => setRawJson(JSON.stringify(styles, null, 2))}
                  >
                     {zh ? '还原编辑器' : 'Revert'}
                  </Button>
                  <Button size="sm" variant="primary" onClick={applyRawJson}>
                     <Save className="h-3.5 w-3.5" />
                     {zh ? '应用并保存 JSON' : 'Apply & save'}
                  </Button>
               </div>
            </div>
         </DisclosureSection>
      </div>
   );
};
