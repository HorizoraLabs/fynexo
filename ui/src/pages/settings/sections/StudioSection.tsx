import React, { useEffect, useState } from 'react';
import {
   ArrowDown,
   ArrowUp,
   Columns2,
   Copy,
   Download,
   FolderOpen,
   KeyRound,
   Puzzle,
   RefreshCw,
   RotateCcw,
   Save,
   Shield,
   Star,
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
import type { ComponentStyles } from '@/lib/types';
import {
   ConfirmButton,
   DisclosureSection,
   GroupLabel,
   SectionFooterActions,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const DEFAULT_TOOLBAR_ITEMS = UI_DEFAULTS.topbar.toolbar_items;

const TOOLBAR_LABELS: Record<string, { zh: string; en: string }> = {
   vault: { zh: '密码库', en: 'Passwords' },
   downloads: { zh: '下载', en: 'Downloads' },
   extensions: { zh: '扩展', en: 'Extensions' },
   shield: { zh: '广告护盾', en: 'Shield' },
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
   const patchReader = (patch: Record<string, unknown>) =>
      updateStyles((p) => ({
         ...p,
         reader: { ...(p.reader ?? {}), ...patch },
      }));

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
            translate(zh, 'settings.studio.applied_saved_json_styles'),
         );
      } catch (err) {
         setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
      }
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.studio.ui_studio_title')}
         />

         {!isMobile && (
            <SettingCard>
               <SettingRow
                  label={translate(zh, 'settings.studio.show_desktop_topbar')}
                  hint={
                     translate(zh, 'settings.studio.hide_chrome_bar_for_full_bleed_viewport')
                  }
               >
                  <Switch
                     checked={topbar.visible_on_desktop !== false}
                     onChange={(v) => patchTopbar({ visible_on_desktop: v })}
                  />
               </SettingRow>

               <SettingRow
                  label={translate(zh, 'settings.studio.auto_hide_topbar_zen_mode')}
                  hint={
                     translate(zh, 'settings.studio.hide_the_topbar_automatically_and_reveal_i')
                  }
               >
                  <Switch
                     checked={Boolean(topbar.auto_hide)}
                     onChange={(v) => patchTopbar({ auto_hide: v })}
                  />
               </SettingRow>

               <div className="border-b border-(--fnx-hairline) py-4">
                  <div className="text-[13.5px] font-medium text-(--fnx-fg)">
                     {translate(zh, 'settings.studio.toolbar_omnibox_buttons')}
                  </div>
                  <div className="mt-0.5 text-[12.5px] leading-relaxed text-(--fnx-muted)">
                     {translate(zh, 'settings.studio.only_essential_icons_are_shown_by_default')}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                     {[
                        {
                           id: 'show_star_btn',
                           zh: '收藏星标',
                           en: 'Star',
                           icon: Star,
                           checked: topbar.show_star_btn !== false,
                           toggle: (v: boolean) =>
                              patchTopbar({ show_star_btn: v }),
                        },
                        {
                           id: 'show_copy_btn',
                           zh: '复制链接',
                           en: 'Copy URL',
                           icon: Copy,
                           checked: Boolean(topbar.show_copy_btn),
                           toggle: (v: boolean) =>
                              patchTopbar({ show_copy_btn: v }),
                        },
                        {
                           id: 'show_shield_btn',
                           zh: '护盾',
                           en: 'Shield',
                           icon: Shield,
                           checked: topbar.show_shield_btn !== false,
                           toggle: (v: boolean) => {
                              const next = v
                                 ? toolbarItems.includes('shield')
                                    ? toolbarItems
                                    : ['shield', ...toolbarItems]
                                 : toolbarItems.filter((x) => x !== 'shield');
                              patchTopbar({
                                 show_shield_btn: v,
                                 toolbar_items: next,
                              });
                           },
                        },
                        {
                           id: 'show_downloads_btn',
                           zh: '下载',
                           en: 'Downloads',
                           icon: Download,
                           checked: topbar.show_downloads_btn !== false,
                           toggle: (v: boolean) => {
                              const next = v
                                 ? toolbarItems.includes('downloads')
                                    ? toolbarItems
                                    : [...toolbarItems, 'downloads']
                                 : toolbarItems.filter((x) => x !== 'downloads');
                              patchTopbar({
                                 show_downloads_btn: v,
                                 toolbar_items: next,
                              });
                           },
                        },
                        {
                           id: 'vault',
                           zh: TOOLBAR_LABELS.vault.zh,
                           en: TOOLBAR_LABELS.vault.en,
                           icon: KeyRound,
                           checked: toolbarItems.includes('vault'),
                           toggle: (v: boolean) => toggleToolbarItem('vault', v),
                        },
                        {
                           id: 'extensions',
                           zh: TOOLBAR_LABELS.extensions.zh,
                           en: TOOLBAR_LABELS.extensions.en,
                           icon: Puzzle,
                           checked: toolbarItems.includes('extensions'),
                           toggle: (v: boolean) =>
                              toggleToolbarItem('extensions', v),
                        },
                        {
                           id: 'split',
                           zh: TOOLBAR_LABELS.split.zh,
                           en: TOOLBAR_LABELS.split.en,
                           icon: Columns2,
                           checked: toolbarItems.includes('split'),
                           toggle: (v: boolean) => toggleToolbarItem('split', v),
                        },
                     ].map((item) => {
                        const Icon = item.icon;
                        return (
                           <button
                              key={item.id}
                              type="button"
                              aria-pressed={item.checked}
                              onClick={() => item.toggle(!item.checked)}
                              className={`flex cursor-pointer items-center gap-2 rounded-(--r-md) border px-3 py-2 text-left text-[12.5px] font-medium transition-all ${
                                 item.checked
                                    ? 'border-(--fnx-accent)/70 bg-(--fnx-accent-soft) text-(--fnx-fg)'
                                    : 'border-(--fnx-hairline) bg-(--fnx-surface)/40 text-(--fnx-muted) hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)'
                              }`}
                           >
                              <Icon
                                 className={`h-3.5 w-3.5 shrink-0 ${
                                    item.checked
                                       ? 'text-(--fnx-accent)'
                                       : 'text-(--fnx-muted)'
                                 }`}
                              />
                              <span className="min-w-0 flex-1 truncate">
                                 {zh ? item.zh : item.en}
                              </span>
                              <span
                                 className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                                    item.checked
                                       ? 'bg-(--fnx-accent)'
                                       : 'bg-(--fnx-hairline-hover)'
                                 }`}
                              />
                           </button>
                        );
                     })}
                  </div>
               </div>
            </SettingCard>
         )}

         {/* Visual Style Tokens */}
         <GroupLabel>
            {isMobile
               ? translate(zh, 'settings.studio.radius_glass_blur_mobile')
               : translate(zh, 'settings.studio.radius_glass_blur_window_backdrop')}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.studio.corner_radius')}
            >
               <div className="flex items-center gap-3">
                  <input
                     type="range"
                     min={0}
                     max={2}
                     step={0.1}
                     value={tokens.radius_scale ?? 1}
                     onChange={(e) =>
                        patchTokens({ radius_scale: Number(e.target.value) })
                     }
                     aria-label={translate(zh, 'settings.studio.corner_radius')}
                     className="w-36 accent-(--fnx-accent)"
                  />
                  <span className="w-11 text-right font-mono text-[12px] tabular-nums text-(--fnx-secondary)">
                     {(tokens.radius_scale ?? 1).toFixed(1)}×
                  </span>
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.text_scale')}
            >
               <div className="flex items-center gap-3">
                  <input
                     type="range"
                     min={0.85}
                     max={1.25}
                     step={0.05}
                     value={tokens.font_size_scale ?? 1}
                     onChange={(e) =>
                        patchTokens({ font_size_scale: Number(e.target.value) })
                     }
                     aria-label={translate(zh, 'settings.studio.text_scale')}
                     className="w-36 accent-(--fnx-accent)"
                  />
                  <span className="w-11 text-right font-mono text-[12px] tabular-nums text-(--fnx-secondary)">
                     {Math.round((tokens.font_size_scale ?? 1) * 100)}%
                  </span>
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.frosted_glass_blur')}
            >
               <div className="flex items-center gap-3">
                  <input
                     type="range"
                     min={0}
                     max={28}
                     step={1}
                     value={tokens.glass_blur ?? 0}
                     onChange={(e) =>
                        patchTokens({ glass_blur: Number(e.target.value) })
                     }
                     aria-label={translate(zh, 'settings.studio.frosted_glass_blur')}
                     className="w-36 accent-(--fnx-accent)"
                  />
                  <span className="w-11 text-right font-mono text-[12px] tabular-nums text-(--fnx-secondary)">
                     {tokens.glass_blur ?? 0}px
                  </span>
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.surface_opacity')}
            >
               <div className="flex items-center gap-3">
                  <input
                     type="range"
                     min={55}
                     max={100}
                     step={5}
                     value={tokens.surface_opacity ?? 100}
                     onChange={(e) =>
                        patchTokens({ surface_opacity: Number(e.target.value) })
                     }
                     aria-label={translate(zh, 'settings.studio.surface_opacity')}
                     className="w-36 accent-(--fnx-accent)"
                  />
                  <span className="w-11 text-right font-mono text-[12px] tabular-nums text-(--fnx-secondary)">
                     {tokens.surface_opacity ?? 100}%
                  </span>
               </div>
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={
                     translate(zh, 'settings.studio.window_controls_win11_backdrop')
                  }
                  hint={
                     translate(zh, 'settings.studio.customize_traffic_light_windows_controls_a')
                  }
                  stacked
               >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_window_controls_style')}
                        </span>
                        <Select
                           value={tokens.window_controls_style || 'windows'}
                           onChange={(e) =>
                              patchTokens({
                                 window_controls_style: e.target.value,
                              })
                           }
                           className="w-full"
                        >
                           <option value="windows">Windows</option>
                           <option value="macos">macOS</option>
                           <option value="minimal">{translate(zh, 'settings.studio.minimal')}</option>
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_window_controls_position')}
                        </span>
                        <Select
                           value={tokens.window_controls_position || 'right'}
                           onChange={(e) =>
                              patchTokens({
                                 window_controls_position: e.target.value,
                              })
                           }
                           className="w-full"
                        >
                           <option value="right">{translate(zh, 'settings.studio.right')}</option>
                           <option value="left">{translate(zh, 'settings.studio.left')}</option>
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_window_backdrop')}
                        </span>
                        <Select
                           value={tokens.window_backdrop || 'none'}
                           onChange={(e) =>
                              patchTokens({ window_backdrop: e.target.value })
                           }
                           className="w-full"
                        >
                           <option value="none">{translate(zh, 'settings.studio.solid')}</option>
                           <option value="mica">Mica</option>
                           <option value="acrylic">Acrylic</option>
                           <option value="tabbed">Mica Alt</option>
                        </Select>
                     </label>
                  </div>
               </SettingRow>
            )}
         </SettingCard>

         {/* Collapsible Fine Geometry & Typography */}
         <DisclosureSection
            title={
               isMobile
                  ? translate(zh, 'settings.studio.mobile_dock_typography_title')
                  : translate(zh, 'settings.studio.fine_geometry_toolbar_order_typography')
            }
            desc={
               isMobile
                  ? translate(zh, 'settings.studio.mobile_dock_typography_desc')
                  : translate(zh, 'settings.studio.pixel_dimensions_address_bar_style_toolbar')
            }
         >
            <SettingCard flush>
               {!isMobile && (
                  <>
                     <SettingRow
                        label={
                           translate(zh, 'settings.studio.topbar_titlebar_sidebar_dimensions')
                        }
                        hint={
                           translate(zh, 'settings.studio.leave_blank_to_follow_defaults', { v0: UI_DEFAULTS.topbar.height, v1: UI_DEFAULTS.topbar.titlebar_height, v2: UI_DEFAULTS.topbar.vertical_width })
                        }
                        stacked
                     >
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_topbar_height')}
                              </span>
                              <Input
                                 value={String(topbar.height || '')}
                                 placeholder={UI_DEFAULTS.topbar.height}
                                 onChange={(e) =>
                                    patchTopbar({ height: e.target.value })
                                 }
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_titlebar_height')}
                              </span>
                              <Input
                                 value={String(topbar.titlebar_height || '')}
                                 placeholder={UI_DEFAULTS.topbar.titlebar_height}
                                 onChange={(e) =>
                                    patchTopbar({ titlebar_height: e.target.value })
                                 }
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_sidebar_width')}
                              </span>
                              <Input
                                 value={String(topbar.vertical_width || '')}
                                 placeholder={UI_DEFAULTS.topbar.vertical_width}
                                 onChange={(e) =>
                                    patchTopbar({ vertical_width: e.target.value })
                                 }
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                        </div>
                     </SettingRow>

                     <SettingRow
                        label={
                           translate(zh, 'settings.studio.address_bar_style_alignment_width')
                        }
                        hint={
                           translate(zh, 'settings.studio.inline_or_pill_mode_alignment_and_max_widt')
                        }
                        stacked
                     >
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.lbl_addr_mode')}
                              </span>
                              <Select
                                 value={String(addr.mode || 'inline')}
                                 onChange={(e) => patchAddr({ mode: e.target.value })}
                                 className="h-8 w-full text-[12.5px]"
                              >
                                 <option value="inline">{translate(zh, 'settings.studio.inline')}</option>
                                 <option value="pill">{translate(zh, 'settings.studio.pill')}</option>
                              </Select>
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.lbl_addr_align')}
                              </span>
                              <Select
                                 value={String(addr.position || 'center')}
                                 onChange={(e) =>
                                    patchAddr({ position: e.target.value })
                                 }
                                 className="h-8 w-full text-[12.5px]"
                              >
                                 <option value="left">{translate(zh, 'settings.studio.left')}</option>
                                 <option value="center">{translate(zh, 'settings.studio.center')}</option>
                              </Select>
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.lbl_addr_max_width')}
                              </span>
                              <Input
                                 value={String(addr.width || '100%')}
                                 placeholder="100%"
                                 onChange={(e) => patchAddr({ width: e.target.value })}
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                        </div>
                     </SettingRow>
                  </>
               )}

               {!isMobile && (
                  <SettingRow
                     label={
                        translate(zh, 'settings.studio.reorder_desktop_toolbar_items')
                     }
                     hint={
                        translate(zh, 'settings.studio.reorder_enabled_right_side_action_buttons')
                     }
                     alignTop
                  >
                     <div className="w-full sm:w-[260px] max-w-full space-y-1.5">
                        {toolbarItems.map((item, idx) => (
                           <div
                              key={item}
                              className="flex items-center justify-between rounded-(--r-sm) border border-(--fnx-hairline) bg-(--fnx-surface)/60 px-2.5 py-1 text-[12px]"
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
                              patchTopbar({
                                 toolbar_items: DEFAULT_TOOLBAR_ITEMS,
                                 show_shield_btn: true,
                                 show_downloads_btn: true,
                              })
                           }
                        >
                           <RotateCcw className="h-3 w-3" />
                           {translate(zh, 'settings.studio.reset_to_clean_default')}
                        </Button>
                     </div>
                  </SettingRow>
               )}

               {!isMobile && (
                  <>
                     <SettingRow
                        label={
                           translate(zh, 'settings.studio.tab_geometry_height_width_radius_gap')
                        }
                        hint={
                           translate(zh, 'settings.studio.fine_tune_tab_dimensions_and_rounding')
                        }
                        stacked
                     >
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_tab_height')}
                              </span>
                              <Input
                                 value={String(tabs.height || '32px')}
                                 onChange={(e) => patchTabs({ height: e.target.value })}
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_tab_width')}
                              </span>
                              <Input
                                 value={String(tabs.width || UI_DEFAULTS.tabs.width)}
                                 onChange={(e) => patchTabs({ width: e.target.value })}
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_tab_radius')}
                              </span>
                              <Input
                                 value={String(tabs.border_radius || '8px')}
                                 onChange={(e) =>
                                    patchTabs({ border_radius: e.target.value })
                                 }
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                           <label className="flex flex-col gap-1">
                              <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                                 {translate(zh, 'settings.studio.dim_tab_gap')}
                              </span>
                              <Input
                                 value={String(tabs.gap || '4px')}
                                 onChange={(e) => patchTabs({ gap: e.target.value })}
                                 className="h-8 font-mono text-[12px]"
                              />
                           </label>
                        </div>
                     </SettingRow>

                     <SettingRow
                        label={translate(zh, 'settings.studio.show_tab_dot_badge')}
                     >
                        <Switch
                           checked={tabs.show_indicator_dot !== false}
                           onChange={(v) => patchTabs({ show_indicator_dot: v })}
                        />
                     </SettingRow>

                     <SettingRow
                        label={translate(
                           zh,
                           'settings.studio.full_width_settings_layout',
                        )}
                     >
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
                     </SettingRow>
                  </>
               )}

               <SettingRow
                  label={
                     translate(zh, 'settings.studio.mobile_dock_position_height')
                  }
                  hint={
                     translate(zh, 'settings.studio.controls_mobile_dock_placement_and_bar_hei')
                  }
                  stacked
               >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_mobile_pos')}
                        </span>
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
                           className="h-8 w-full text-[12.5px]"
                        >
                           <option value="bottom">{translate(zh, 'settings.studio.bottom')}</option>
                           <option value="top">{translate(zh, 'settings.studio.top')}</option>
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_mobile_height')}
                        </span>
                        <Input
                           value={String(mobileBar.height || '54px')}
                           placeholder="54px"
                           onChange={(e) =>
                              updateStyles((p) => ({
                                 ...p,
                                 mobile_bar: {
                                    ...(p.mobile_bar ?? {}),
                                    height: e.target.value,
                                 },
                              }))
                           }
                           className="h-8 font-mono text-[12px]"
                        />
                     </label>
                  </div>
               </SettingRow>

               <SettingRow
                  label={translate(zh, 'settings.studio.browser_ui_font_families')}
                  hint={
                     translate(zh, 'settings.studio.leave_blank_for_built_in_inter_jetbrains_m')
                  }
                  stacked
               >
                  <div className="flex flex-col gap-2">
                     <div className="flex items-center gap-2">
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
                     translate(zh, 'settings.studio.brand_name_icon_stroke_scrollbar')
                  }
                  hint={
                     translate(zh, 'settings.studio.custom_brand_label_icon_weight_and_scrollb')
                  }
                  stacked
               >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_brand_name')}
                        </span>
                        <Input
                           value={tokens.brand_name || ''}
                           onChange={(e) =>
                              patchTokens({ brand_name: e.target.value })
                           }
                           placeholder="Fynexo"
                           className="h-8 text-[12px]"
                        />
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_icon_stroke')}
                        </span>
                        <Select
                           value={tokens.icon_style || 'regular'}
                           onChange={(e) =>
                              patchTokens({ icon_style: e.target.value })
                           }
                           className="h-8 w-full text-[12.5px]"
                        >
                           <option value="thin">Thin</option>
                           <option value="regular">Regular</option>
                           <option value="bold">Bold</option>
                           <option value="rounded">Rounded</option>
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_scrollbar_style')}
                        </span>
                        <Select
                           value={tokens.scrollbar_style || 'default'}
                           onChange={(e) =>
                              patchTokens({ scrollbar_style: e.target.value })
                           }
                           className="h-8 w-full text-[12.5px]"
                        >
                           <option value="default">
                              {translate(zh, 'settings.studio.default')}
                           </option>
                           <option value="thin">{translate(zh, 'settings.studio.thin')}</option>
                           <option value="hidden">{translate(zh, 'settings.studio.hidden')}</option>
                        </Select>
                     </label>
                  </div>
               </SettingRow>

               <SettingRow
                  label={
                     translate(zh, 'settings.studio.reader_mode_typography_paper_theme')
                  }
                  hint={
                     translate(zh, 'settings.studio.default_paper_theme_and_font_family_for_re')
                  }
                  stacked
               >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_reader_paper')}
                        </span>
                        <Select
                           value={
                              String(reader.theme || 'auto') === 'light'
                                 ? 'paper'
                                 : String(reader.theme || 'auto')
                           }
                           onChange={(e) => patchReader({ theme: e.target.value })}
                           className="h-8 w-full text-[12.5px]"
                        >
                           <option value="auto">{translate(zh, 'settings.studio.auto')}</option>
                           <option value="paper">{translate(zh, 'settings.studio.paper')}</option>
                           <option value="sepia">
                              {translate(zh, 'settings.studio.sepia')}
                           </option>
                           <option value="dark">{translate(zh, 'settings.studio.dark')}</option>
                        </Select>
                     </label>
                     <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                           {translate(zh, 'settings.studio.lbl_reader_font')}
                        </span>
                        <Select
                           value={String(reader.font_family || 'sans')}
                           onChange={(e) =>
                              patchReader({ font_family: e.target.value })
                           }
                           className="h-8 w-full text-[12.5px]"
                        >
                           <option value="sans">Sans</option>
                           <option value="serif">Serif</option>
                           <option value="mono">Mono</option>
                        </Select>
                     </label>
                  </div>
               </SettingRow>
            </SettingCard>
         </DisclosureSection>

         {/* Collapsible Developer CSS & JSON Studio */}
         <DisclosureSection
            title={
               translate(zh, 'settings.studio.developer_css_raw_json_studio')
            }
            desc={
               translate(zh, 'settings.studio.write_unrestricted_custom_css_for_browser')
            }
            badge={
               hasCustomCss ? (translate(zh, 'settings.studio.css_active')) : undefined
            }
         >
            <div className="space-y-3 rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-4">
               <p className="text-[12px] text-(--fnx-muted)">
                  {translate(zh, 'settings.studio.injected_as_unlayered_css_so_your_rules_cl')}
               </p>
               <div className="space-y-3">
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                        {translate(zh, 'settings.studio.browser_chrome_css_tokens_chrome_css')}
                     </label>
                     <textarea
                        rows={5}
                        value={chromeCss}
                        onChange={(e) => setChromeCss(e.target.value)}
                        placeholder="/* userChrome.css — e.g. #__fynexo_topbar__ { ... } */"
                        className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2.5 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                     />
                  </div>
                  <div>
                     <label className="mb-1 block text-[12px] font-medium text-(--fnx-secondary)">
                        {translate(zh, 'settings.studio.internal_pages_css_tokens_pages_css')}
                     </label>
                     <textarea
                        rows={5}
                        value={pagesCss}
                        onChange={(e) => setPagesCss(e.target.value)}
                        placeholder="/* Applied to NewTab, Settings, Bookmarks, History, Downloads */"
                        className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2.5 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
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
                           translate(zh, 'settings.studio.cleared_custom_css'),
                        );
                     }}
                  >
                     {translate(zh, 'settings.studio.clear_css')}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() =>
                        patchTokens(
                           { chrome_css: chromeCss, pages_css: pagesCss },
                           translate(zh, 'settings.studio.applied_saved_custom_css'),
                        )
                     }
                  >
                     <Save className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.studio.apply_css')}
                  </Button>
               </div>
            </div>

            <div className="space-y-2.5 rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/40 p-4">
               <div className="text-[12.5px] font-medium text-(--fnx-secondary)">
                  {translate(zh, 'settings.studio.raw_styles_json_editor')}
               </div>
               <textarea
                  rows={10}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2.5 font-mono text-[11.5px] leading-relaxed text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
               />
               {jsonError && (
                  <div className="text-[12px] text-(--fnx-danger)">{jsonError}</div>
               )}
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     onClick={() => setRawJson(JSON.stringify(styles, null, 2))}
                  >
                     {translate(zh, 'settings.studio.revert')}
                  </Button>
                  <Button size="sm" variant="primary" onClick={applyRawJson}>
                     <Save className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.studio.apply_save')}
                  </Button>
               </div>
            </div>
         </DisclosureSection>

         <SectionFooterActions
            rows={[
               {
                  id: 'reload',
                  label: translate(zh, 'settings.footer.reload_from_disk'),
                  hint: translate(zh, 'settings.footer.studio_reload_hint'),
                  actions: (
                     <Button
                        size="sm"
                        onClick={() => {
                           sendIpc({ type: 'RELOAD_STYLES' });
                           showToast(
                              translate(
                                 zh,
                                 'settings.studio.reloaded_styles_from_disk',
                              ),
                           );
                        }}
                     >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.studio.reload')}
                     </Button>
                  ),
               },
               {
                  id: 'reset',
                  label: translate(zh, 'settings.footer.reset_to_defaults'),
                  hint: translate(zh, 'settings.footer.studio_reset_hint'),
                  danger: true,
                  actions: (
                     <ConfirmButton
                        label={translate(zh, 'settings.studio.reset_all')}
                        onConfirm={() => {
                           sendIpc({ type: 'RESET_STYLES' });
                           showToast(
                              translate(
                                 zh,
                                 'settings.studio.reset_component_styles_to_defaults',
                              ),
                           );
                        }}
                     />
                  ),
               },
            ]}
         />
      </div>
   );
};
