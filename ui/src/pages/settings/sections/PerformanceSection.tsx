import React, { useMemo } from 'react';
import { Activity, Cpu, RefreshCw, Sparkles, Zap } from 'lucide-react';
import { Button, Select, SettingRow, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig } from '@/lib/types';
import {
   GroupLabel,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

function estimateRamRange(cfg: AppConfig): [number, number] {
   let lo = 95;
   let hi = 145;
   if (cfg.efficiency_mode === false) {
      lo += 35;
      hi += 65;
   }
   const cache = cfg.tab_cache_mode || 'balanced';
   if (cache === 'smooth' || cache === 'keep_all') {
      lo += 90;
      hi += 220;
   } else if (cache === 'balanced' || cache === 'medium') {
      lo += 25;
      hi += 65;
   }
   if (cfg.adblock !== false) {
      lo += 20;
      hi += 45;
   }
   if (cfg.chrome_extensions_enabled !== false) {
      lo += 15;
      hi += 40;
   }
   if (cfg.enforce_perf) {
      lo = Math.max(70, lo - 15);
      hi = Math.max(110, hi - 25);
   }
   return [lo, hi];
}

const PRESET_PROFILES = {
   low: {
      efficiency_mode: true,
      auto_trim_ram: true,
      tab_cache_mode: 'eco',
      tab_sleep_minutes: 10,
      enforce_perf: false,
      reduce_animations: false,
   },
   medium: {
      efficiency_mode: true,
      auto_trim_ram: true,
      tab_cache_mode: 'balanced',
      tab_sleep_minutes: 20,
      enforce_perf: false,
      reduce_animations: false,
   },
   high: {
      efficiency_mode: false,
      auto_trim_ram: false,
      tab_cache_mode: 'smooth',
      tab_sleep_minutes: 0,
      enforce_perf: false,
      reduce_animations: false,
   },
} as const;

function detectPerfPreset(cfg: {
   efficiency_mode?: boolean;
   auto_trim_ram?: boolean;
   tab_cache_mode?: string;
   tab_sleep_minutes?: number;
   enforce_perf?: boolean;
   reduce_animations?: boolean;
   perf_preset?: string;
}): 'low' | 'medium' | 'high' | 'custom' {
   if ((cfg.perf_preset || '').toLowerCase() === 'custom') return 'custom';
   const eff = cfg.efficiency_mode !== false;
   const trim = cfg.auto_trim_ram !== false;
   const cache =
      cfg.tab_cache_mode === 'keep_all'
         ? 'smooth'
         : cfg.tab_cache_mode || 'balanced';
   const sleep = cfg.tab_sleep_minutes ?? 15;
   const zeroFx = Boolean(cfg.enforce_perf);
   const redAnim = Boolean(cfg.reduce_animations);
   for (const id of ['low', 'medium', 'high'] as const) {
      const p = PRESET_PROFILES[id];
      if (
         eff === p.efficiency_mode &&
         trim === p.auto_trim_ram &&
         cache === p.tab_cache_mode &&
         sleep === p.tab_sleep_minutes &&
         zeroFx === p.enforce_perf &&
         redAnim === p.reduce_animations
      ) {
         return id;
      }
   }
   return 'custom';
}

export const PerformanceSection: React.FC = () => {
   const {
      payload,
      config,
      zh,
      isMobile,
      perfTelemetry,
      showToast,
      updateConfig,
      setActiveSection,
   } = useSettings();

   const preset = detectPerfPreset(config);
   const [estLo, estHi] = useMemo(() => estimateRamRange(config), [config]);

   const updatePerfKnob = (patch: Partial<typeof config>) => {
      const next = { ...config, ...patch, perf_preset: '' };
      const matched = detectPerfPreset(next);
      updateConfig({ ...patch, perf_preset: matched });
   };

   const builtinExtKeys = [
      'ext_side_panel',
      'ext_reader_mode',
      'ext_yt_ad_skipper',
      'ext_gh_harmonizer',
      'ext_media_booster',
      'ext_userscript_engine',
      ...(!isMobile ? (['ext_mouse_gestures'] as const) : []),
   ] as const;
   const activeBuiltinCount = builtinExtKeys.filter((k) =>
      Boolean(config[k]),
   ).length;
   const activeChromeExtCount = (payload.chrome_extensions ?? []).filter(
      (e) => e.enabled,
   ).length;

   const applyPreset = (next: 'low' | 'medium' | 'high' | 'custom') => {
      if (next === 'custom') {
         updateConfig(
            { perf_preset: 'custom' },
            translate(zh, 'settings.performance.applied_custom_preset'),
         );
         return;
      }
      updateConfig(
         {
            perf_preset: next,
            ...PRESET_PROFILES[next],
         },
         next === 'low'
            ? translate(zh, 'settings.performance.applied_low_memory_preset')
            : next === 'medium'
              ? translate(zh, 'settings.performance.applied_balanced_preset')
              : translate(
                   zh,
                   'settings.performance.applied_high_responsiveness_preset',
                ),
      );
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.performance.performance')}
            actions={
               !isMobile && (
                  <>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           sendIpc({ type: 'GET_RESOURCE_USAGE' });
                           showToast(
                              translate(zh, 'settings.performance.refreshing_live_ram_metrics'),
                           );
                        }}
                     >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.performance.refresh_ram')}
                     </Button>
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                           sendIpc({ type: 'FORCE_TRIM_MEMORY' });
                           showToast(
                              translate(zh, 'settings.performance.triggered_idle_ram_flush'),
                           );
                        }}
                     >
                        <Sparkles className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.performance.flush_idle_ram')}
                     </Button>
                  </>
               )
            }
         />

         {/* Desktop-only Telemetry, Presets & Sleeping Tabs */}
         {!isMobile && (
            <>
               {/* Telemetry Banner */}
               <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-4">
                     <div className="flex items-center justify-between text-[11.5px] font-medium text-(--fnx-muted)">
                        <span className="inline-flex items-center gap-1.5">
                           <Cpu className="h-3.5 w-3.5 text-(--fnx-accent)" />
                           {translate(zh, 'settings.performance.estimated_footprint')}
                        </span>
                        <span className="rounded-full bg-(--fnx-accent-bg) px-2 py-0.5 text-[10.5px] text-(--fnx-accent-text)">
                           {preset === 'low'
                              ? translate(zh, 'settings.performance.preset_low')
                              : preset === 'high'
                                ? translate(zh, 'settings.performance.preset_high')
                                : preset === 'custom'
                                  ? translate(zh, 'settings.performance.preset_custom')
                                  : translate(zh, 'settings.performance.preset_balanced')}
                        </span>
                     </div>
                     <div className="mt-2 font-mono text-[22px] font-semibold tracking-tight text-(--fnx-fg)">
                        {estLo}–{estHi} MB
                     </div>
                     <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--fnx-surface)">
                        <div
                           className="h-full rounded-full bg-(--fnx-accent) transition-all"
                           style={{
                              width: `${Math.min(100, Math.round((estHi / 450) * 100))}%`,
                           }}
                        />
                     </div>
                     <p className="mt-2 text-[11.5px] text-(--fnx-muted)">
                        {translate(zh, 'settings.performance.estimated_from_cache_limit_sleeping_tabs_a')}
                     </p>
                  </div>

                  <div className="rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-4">
                     <div className="flex items-center justify-between text-[11.5px] font-medium text-(--fnx-muted)">
                        <span className="inline-flex items-center gap-1.5">
                           <Activity className="h-3.5 w-3.5 text-(--fnx-success)" />
                           {translate(zh, 'settings.performance.live_telemetry')}
                        </span>
                        {perfTelemetry?.process_count != null && (
                           <span className="font-mono text-[11px] text-(--fnx-secondary)">
                              {perfTelemetry.process_count}{' '}
                              {translate(zh, 'settings.performance.procs')}
                           </span>
                        )}
                     </div>
                     {perfTelemetry ? (
                        <>
                           <div className="mt-2 font-mono text-[22px] font-semibold tracking-tight text-(--fnx-fg)">
                              {Math.round(
                                 perfTelemetry.total_mb ??
                                    perfTelemetry.total_ram_mb ??
                                    (perfTelemetry.host_mb ??
                                       perfTelemetry.host_ram_mb ??
                                       0) +
                                       (perfTelemetry.webview_mb ??
                                          perfTelemetry.webview_ram_mb ??
                                          0),
                              )}{' '}
                              MB
                           </div>
                           <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11.5px] text-(--fnx-secondary)">
                              <span>
                                 Host:{' '}
                                 {Math.round(
                                    perfTelemetry.host_mb ??
                                       perfTelemetry.host_ram_mb ??
                                       0,
                                 )}{' '}
                                 MB
                              </span>
                              <span>
                                 WebView:{' '}
                                 {Math.round(
                                    perfTelemetry.webview_mb ??
                                       perfTelemetry.webview_ram_mb ??
                                       0,
                                 )}{' '}
                                 MB
                              </span>
                              {perfTelemetry.live_tabs != null &&
                                 perfTelemetry.total_tabs != null && (
                                    <span>
                                       {translate(zh, 'settings.performance.live_tabs')}:{' '}
                                       {perfTelemetry.live_tabs}/
                                       {perfTelemetry.total_tabs}
                                    </span>
                                 )}
                           </div>
                        </>
                     ) : (
                        <div className="mt-3 text-[12.5px] text-(--fnx-muted)">
                           {translate(zh, 'settings.performance.click_refresh_ram_to_sample_live_host_webv')}
                        </div>
                     )}
                  </div>
               </div>

               {/* Presets (2x2 Obsidian grid with Custom auto-switch) */}
               <GroupLabel>
                  {translate(zh, 'settings.performance.performance_quality_preset')}
               </GroupLabel>
               <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                     {
                        id: 'low' as const,
                        titleZh: '省电低占用',
                        titleEn: 'Low Memory',
                        descZh: '积极休眠后台标签并自动回收内存',
                        descEn: 'Aggressive tab sleeping & auto RAM trim',
                     },
                     {
                        id: 'medium' as const,
                        titleZh: '均衡模式',
                        titleEn: 'Balanced',
                        descZh: '流畅切换常用标签，兼顾内存占用',
                        descEn: 'Fast recent tabs with moderate RAM budget',
                     },
                     {
                        id: 'high' as const,
                        titleZh: '极致响应',
                        titleEn: 'High Performance',
                        descZh: '保留全部标签存活，零休眠延迟',
                        descEn: 'Keep tabs warm with zero wake latency',
                     },
                     {
                        id: 'custom' as const,
                        titleZh: '自定义',
                        titleEn: 'Custom',
                        descZh: '按下方细项手动调节，不覆盖默认预设',
                        descEn: 'Fine-tuned individually without altering presets',
                     },
                  ].map((p) => {
                     const active = preset === p.id;
                     return (
                        <button
                           key={p.id}
                           type="button"
                           onClick={() => applyPreset(p.id)}
                           className={`cursor-pointer rounded-[10px] border p-3.5 text-left transition-colors ${
                              active
                                 ? 'border-(--fnx-accent)/80 bg-(--fnx-panel) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-accent)_16%,transparent)]'
                                 : 'border-(--fnx-hairline) bg-(--fnx-panel)/60 hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-panel)'
                           }`}
                        >
                           <div className="flex items-center justify-between">
                              <span className="text-[13.5px] font-medium text-(--fnx-fg)">
                                 {zh ? p.titleZh : p.titleEn}
                              </span>
                              <Zap
                                 className={`h-3.5 w-3.5 ${
                                    active
                                       ? 'text-(--fnx-accent)'
                                       : 'text-(--fnx-muted)'
                                 }`}
                              />
                           </div>
                           <p className="mt-1 text-[12px] text-(--fnx-muted)">
                              {zh ? p.descZh : p.descEn}
                           </p>
                        </button>
                     );
                  })}
               </div>

               <GroupLabel>
                  {translate(zh, 'settings.performance.memory_sleeping_tabs')}
               </GroupLabel>
               <SettingCard>
                  <SettingRow
                     label={translate(zh, 'settings.performance.efficiency_mode')}
                     hint={
                        translate(zh, 'settings.performance.throttles_background_webview_priority_save')
                     }
                  >
                     <Switch
                        checked={config.efficiency_mode !== false}
                        onChange={(v) => updatePerfKnob({ efficiency_mode: v })}
                     />
                  </SettingRow>

                  <SettingRow
                     label={translate(zh, 'settings.performance.background_cached_tab_limit')}
                     hint={
                        translate(zh, 'settings.performance.idle_tabs_beyond_the_warm_pool_reclaim_ful')
                     }
                  >
                     <Select
                        value={
                           config.tab_cache_mode === 'keep_all'
                              ? 'smooth'
                              : config.tab_cache_mode || 'balanced'
                        }
                        onChange={(e) =>
                           updatePerfKnob({ tab_cache_mode: e.target.value })
                        }
                        className="w-56"
                     >
                        <option value="minimal">
                           {translate(zh, 'settings.performance.minimal_1_warm')}
                        </option>
                        <option value="eco">
                           {translate(zh, 'settings.performance.eco_1_2_warm')}
                        </option>
                        <option value="balanced">
                           {translate(zh, 'settings.performance.balanced_4_warm')}
                        </option>
                        <option value="smooth">
                           {translate(zh, 'settings.performance.smooth_high_cache')}
                        </option>
                     </Select>
                  </SettingRow>

                  <SettingRow
                     label={
                        translate(zh, 'settings.performance.put_idle_background_tabs_to_sleep')
                     }
                     hint={
                        translate(zh, 'settings.performance.automatically_suspend_inactive_background')
                     }
                  >
                     <Select
                        value={String(config.tab_sleep_minutes ?? 15)}
                        onChange={(e) =>
                           updatePerfKnob({ tab_sleep_minutes: Number(e.target.value) })
                        }
                        className="w-40"
                     >
                        <option value="0">{translate(zh, 'settings.performance.never')}</option>
                        <option value="5">{translate(zh, 'settings.performance.5_minutes')}</option>
                        <option value="10">{translate(zh, 'settings.performance.10_minutes')}</option>
                        <option value="15">{translate(zh, 'settings.performance.15_minutes')}</option>
                        <option value="20">{translate(zh, 'settings.performance.20_minutes')}</option>
                        <option value="30">{translate(zh, 'settings.performance.30_minutes')}</option>
                        <option value="60">{translate(zh, 'settings.performance.60_minutes')}</option>
                     </Select>
                  </SettingRow>

                  <SettingRow
                     label={translate(zh, 'settings.performance.auto_working_set_ram_trim')}
                     hint={
                        translate(zh, 'settings.performance.periodically_trims_host_working_set_ram_wh')
                     }
                  >
                     <Switch
                        checked={config.auto_trim_ram !== false}
                        onChange={(v) => updatePerfKnob({ auto_trim_ram: v })}
                     />
                  </SettingRow>
               </SettingCard>
            </>
         )}

         <GroupLabel>
            {translate(zh, 'settings.performance.rendering_hardware')}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.performance.zero_fx_ui_filter')}
               hint={
                  translate(zh, 'settings.performance.disables_blur_filters_and_heavy_shadows_to')
               }
            >
               <Switch
                  checked={Boolean(config.enforce_perf)}
                  onChange={(v) => updatePerfKnob({ enforce_perf: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.performance.reduce_ui_page_animations')}
               hint={
                  translate(zh, 'settings.performance.minimizes_transition_animations_to_lower_c')
               }
            >
               <Switch
                  checked={Boolean(config.reduce_animations)}
                  onChange={(v) => updatePerfKnob({ reduce_animations: v })}
               />
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={translate(zh, 'settings.performance.gpu_hardware_acceleration')}
                  hint={
                     translate(zh, 'settings.performance.use_gpu_for_compositing_and_video_decoding')
                  }
               >
                  <Switch
                     checked={config.hw_accel !== false}
                     onChange={(v) =>
                        updateConfig(
                           { hw_accel: v },
                           translate(zh, 'settings.performance.saved_restart_browser_to_apply'),
                        )
                     }
                  />
               </SettingRow>
            )}
         </SettingCard>

         <GroupLabel>
            {translate(zh, 'settings.performance.features_affecting_memory')}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.performance.network_adblock_shield')}
               hint={
                  translate(zh, 'settings.performance.loads_network_filter_engine_35_75_mb_while')
               }
            >
               <Switch
                  checked={config.adblock !== false}
                  onChange={(v) => updateConfig({ adblock: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.performance.built_in_opt_in_modules')}
               hint={
                  translate(zh, 'settings.performance.active_disabled_modules_consume_0_mb', { v0: activeBuiltinCount })
               }
            >
               <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                     size="sm"
                     onClick={() =>
                        updateConfig(
                           {
                              ext_yt_ad_skipper: false,
                              ext_gh_harmonizer: false,
                              ext_media_booster: false,
                           },
                           translate(zh, 'settings.performance.disabled_heavy_built_in_modules'),
                        )
                     }
                  >
                     {translate(zh, 'settings.performance.disable_heavy')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => setActiveSection('sec-extensions')}
                  >
                     {translate(zh, 'settings.performance.manage')}
                  </Button>
               </div>
            </SettingRow>

            {!isMobile && (
               <>
                  <SettingRow
                     label={
                        translate(zh, 'settings.performance.chrome_native_extension_engine')
                     }
                     hint={
                        translate(zh, 'settings.performance.active_extensions_toggle_requires_restart', { v0: activeChromeExtCount })
                     }
                  >
                     <Switch
                        checked={config.chrome_extensions_enabled !== false}
                        onChange={(v) =>
                           updateConfig({ chrome_extensions_enabled: v })
                        }
                     />
                  </SettingRow>

                  <SettingRow
                     label={translate(zh, 'settings.performance.window_architecture_mode')}
                     hint={
                        translate(zh, 'settings.performance.single_window_keeps_one_host_multi_window')
                     }
                  >
                     <SegmentedControl
                        value={
                           (config.window_mode || 'multi') as 'multi' | 'single'
                        }
                        options={[
                           {
                              value: 'multi',
                              label: translate(zh, 'settings.performance.multi_window'),
                           },
                           {
                              value: 'single',
                              label: translate(zh, 'settings.performance.single_window'),
                           },
                        ]}
                        onChange={(next) =>
                           updateConfig(
                              { window_mode: next },
                              next === 'single'
                                 ? translate(zh, 'settings.performance.switched_to_single_window_mode')
                                 : translate(zh, 'settings.performance.switched_to_multi_window_mode'),
                           )
                        }
                     />
                  </SettingRow>
               </>
            )}
         </SettingCard>
      </div>
   );
};
