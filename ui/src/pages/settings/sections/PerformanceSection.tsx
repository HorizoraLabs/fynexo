import React, { useMemo } from 'react';
import { Activity, Cpu, RefreshCw, Sparkles, Zap } from 'lucide-react';
import { Button, Select, SettingRow, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig } from '@/lib/types';
import {
   GroupLabel,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';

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

   const preset = (config.perf_preset || 'low').toLowerCase();
   const [estLo, estHi] = useMemo(() => estimateRamRange(config), [config]);

   const builtinExtKeys = [
      'ext_side_panel',
      'ext_reader_mode',
      'ext_yt_ad_skipper',
      'ext_gh_harmonizer',
      'ext_media_booster',
      'ext_userscript_engine',
      'ext_mouse_gestures',
   ] as const;
   const activeBuiltinCount = builtinExtKeys.filter((k) =>
      Boolean(config[k]),
   ).length;
   const activeChromeExtCount = (payload.chrome_extensions ?? []).filter(
      (e) => e.enabled,
   ).length;

   const applyPreset = (next: 'low' | 'medium' | 'high') => {
      if (next === 'low') {
         updateConfig(
            {
               perf_preset: 'low',
               efficiency_mode: true,
               auto_trim_ram: true,
               tab_cache_mode: 'eco',
               tab_sleep_minutes: 10,
               enforce_perf: false,
               reduce_animations: false,
            },
            zh ? '已切换至极致省电 / 低内存预设' : 'Applied Low-Memory preset',
         );
      } else if (next === 'medium') {
         updateConfig(
            {
               perf_preset: 'medium',
               efficiency_mode: true,
               auto_trim_ram: true,
               tab_cache_mode: 'balanced',
               tab_sleep_minutes: 20,
               enforce_perf: false,
               reduce_animations: false,
            },
            zh ? '已切换至均衡预设' : 'Applied Balanced preset',
         );
      } else {
         updateConfig(
            {
               perf_preset: 'high',
               efficiency_mode: false,
               auto_trim_ram: false,
               tab_cache_mode: 'smooth',
               tab_sleep_minutes: 0,
               enforce_perf: false,
               reduce_animations: false,
            },
            zh ? '已切换至高响应预设' : 'Applied High-Responsiveness preset',
         );
      }
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '性能与内存' : 'Performance'}
            desc={
               zh
                  ? '实时查看内存占用，配置后台标签休眠、工作集压缩和渲染性能预设。'
                  : 'Monitor live RAM usage and tune sleeping tabs, working-set trimming, and rendering presets.'
            }
            actions={
               !isMobile && (
                  <>
                     <Button
                        size="sm"
                        onClick={() => {
                           sendIpc({ type: 'GET_RESOURCE_USAGE' });
                           showToast(
                              zh
                                 ? '正在刷新实时内存读数…'
                                 : 'Refreshing live RAM metrics...',
                           );
                        }}
                     >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {zh ? '刷新内存' : 'Refresh RAM'}
                     </Button>
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                           sendIpc({ type: 'FORCE_TRIM_MEMORY' });
                           showToast(
                              zh
                                 ? '已触发闲置内存回收'
                                 : 'Triggered idle RAM flush',
                           );
                        }}
                     >
                        <Sparkles className="h-3.5 w-3.5" />
                        {zh ? '立即释放内存' : 'Flush idle RAM'}
                     </Button>
                  </>
               )
            }
         />

         {/* Telemetry Banner */}
         <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-4">
               <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--fnx-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                     <Cpu className="h-3.5 w-3.5 text-(--fnx-accent)" />
                     {zh ? '预计基础内存' : 'Estimated Footprint'}
                  </span>
                  <span className="rounded-full bg-[var(--fnx-accent-bg)] px-2 py-0.5 text-[10.5px] text-(--fnx-accent) uppercase">
                     {preset}
                  </span>
               </div>
               <div className="mt-2 font-mono text-[22px] font-semibold tracking-tight text-[var(--fnx-fg)]">
                  {estLo}–{estHi} MB
               </div>
               <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--fnx-surface)]">
                  <div
                     className="h-full rounded-full bg-(--fnx-accent) transition-all"
                     style={{
                        width: `${Math.min(100, Math.round((estHi / 450) * 100))}%`,
                     }}
                  />
               </div>
               <p className="mt-2 text-[11.5px] text-[var(--fnx-muted)]">
                  {zh
                     ? '根据当前缓存、休眠与扩展配置估算。'
                     : 'Estimated from cache limit, sleeping tabs, and active modules.'}
               </p>
            </div>

            <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-4">
               <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--fnx-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                     <Activity className="h-3.5 w-3.5 text-[#34d399]" />
                     {zh ? '实时进程监控' : 'Live Telemetry'}
                  </span>
                  {perfTelemetry?.process_count != null && (
                     <span className="font-mono text-[11px] text-[var(--fnx-secondary)]">
                        {perfTelemetry.process_count} {zh ? '进程' : 'procs'}
                     </span>
                  )}
               </div>
               {perfTelemetry ? (
                  <>
                     <div className="mt-2 font-mono text-[22px] font-semibold tracking-tight text-[var(--fnx-fg)]">
                        {Math.round(
                           perfTelemetry.total_mb ??
                              perfTelemetry.total_ram_mb ??
                              (perfTelemetry.host_mb ?? perfTelemetry.host_ram_mb ?? 0) +
                                 (perfTelemetry.webview_mb ??
                                    perfTelemetry.webview_ram_mb ??
                                    0),
                        )}{' '}
                        MB
                     </div>
                     <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11.5px] text-[var(--fnx-secondary)]">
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
                                 {zh ? '活跃标签' : 'Live Tabs'}:{' '}
                                 {perfTelemetry.live_tabs}/
                                 {perfTelemetry.total_tabs}
                              </span>
                           )}
                     </div>
                  </>
               ) : (
                  <div className="mt-3 text-[12.5px] text-[var(--fnx-muted)]">
                     {zh
                        ? '点击右上角“刷新内存”读取当前主进程与 WebView2 实时内存。'
                        : 'Click "Refresh RAM" to sample live host & WebView2 memory usage.'}
                  </div>
               )}
            </div>
         </div>

         {/* Presets */}
         <GroupLabel>
            {zh ? '性能质量预设' : 'Performance Quality Preset'}
         </GroupLabel>
         <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
            ].map((p) => {
               const active = preset === p.id;
               return (
                  <button
                     key={p.id}
                     type="button"
                     onClick={() => applyPreset(p.id)}
                     className={`cursor-pointer rounded-(--r-lg) border p-3.5 text-left transition-colors ${
                        active
                           ? 'border-(--fnx-accent) bg-[var(--fnx-elevated)]'
                           : 'border-[var(--fnx-border)] bg-[var(--fnx-panel)] hover:border-[var(--fnx-border-hover)]'
                     }`}
                  >
                     <div className="flex items-center justify-between">
                        <span className="text-[13.5px] font-medium text-[var(--fnx-fg)]">
                           {zh ? p.titleZh : p.titleEn}
                        </span>
                        <Zap
                           className={`h-3.5 w-3.5 ${
                              active
                                 ? 'text-(--fnx-accent)'
                                 : 'text-[var(--fnx-muted)]'
                           }`}
                        />
                     </div>
                     <p className="mt-1 text-[12px] text-[var(--fnx-muted)]">
                        {zh ? p.descZh : p.descEn}
                     </p>
                  </button>
               );
            })}
         </div>

         <GroupLabel>
            {zh ? '内存与标签休眠' : 'Memory & Sleeping Tabs'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? 'Edge 风格效率模式' : 'Efficiency Mode'}
               hint={
                  zh
                     ? '降低后台标签页优先级，节省约 25–35% 后台内存与 CPU。'
                     : 'Throttles background WebView priority (saves ~25–35% BG RAM).'
               }
            >
               <Switch
                  checked={config.efficiency_mode !== false}
                  onChange={(v) => updateConfig({ efficiency_mode: v })}
               />
            </SettingRow>

            <SettingRow
               label={zh ? '后台常驻标签上限' : 'Background cached tab limit'}
               hint={
                  zh
                     ? '超出上限的闲置标签将释放底层渲染视图，切回时自动恢复。'
                     : 'Idle tabs beyond the warm pool reclaim full WebView memory.'
               }
            >
               <Select
                  value={
                     config.tab_cache_mode === 'keep_all'
                        ? 'smooth'
                        : config.tab_cache_mode || 'balanced'
                  }
                  onChange={(e) =>
                     updateConfig({ tab_cache_mode: e.target.value })
                  }
                  className="w-44"
               >
                  <option value="minimal">
                     {zh ? '极简（仅当前标签）' : 'Minimal (1 warm)'}
                  </option>
                  <option value="eco">
                     {zh ? '极省（仅保留 1–2 个）' : 'Eco (1–2 warm)'}
                  </option>
                  <option value="balanced">
                     {zh ? '均衡（保留 4 个）' : 'Balanced (4 warm)'}
                  </option>
                  <option value="smooth">
                     {zh ? '流畅常驻（不积极回收）' : 'Smooth (high cache)'}
                  </option>
               </Select>
            </SettingRow>

            <SettingRow
               label={
                  zh
                     ? '闲置标签自动休眠时间'
                     : 'Put idle background tabs to sleep'
               }
               hint={
                  zh
                     ? '后台标签持续未访问超过设定时长后自动释放渲染内存。'
                     : 'Automatically suspend inactive background tabs after idle timeout.'
               }
            >
               <Select
                  value={String(config.tab_sleep_minutes ?? 15)}
                  onChange={(e) =>
                     updateConfig({ tab_sleep_minutes: Number(e.target.value) })
                  }
                  className="w-40"
               >
                  <option value="0">{zh ? '从不休眠' : 'Never'}</option>
                  <option value="5">{zh ? '5 分钟' : '5 minutes'}</option>
                  <option value="10">{zh ? '10 分钟' : '10 minutes'}</option>
                  <option value="15">{zh ? '15 分钟' : '15 minutes'}</option>
                  <option value="30">{zh ? '30 分钟' : '30 minutes'}</option>
                  <option value="60">{zh ? '60 分钟' : '60 minutes'}</option>
               </Select>
            </SettingRow>

            <SettingRow
               label={zh ? '自动压缩工作集内存' : 'Auto working-set RAM trim'}
               hint={
                  zh
                     ? '在窗口最小化或空闲时周期性收缩宿主工作集内存。'
                     : 'Periodically trims host working-set RAM when idle (~10% lighter).'
               }
            >
               <Switch
                  checked={config.auto_trim_ram !== false}
                  onChange={(v) => updateConfig({ auto_trim_ram: v })}
               />
            </SettingRow>
         </SettingCard>

         <GroupLabel>
            {zh ? '渲染与硬件加速' : 'Rendering & Hardware'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '零特效模式 (Zero-FX)' : 'Zero-FX UI filter'}
               hint={
                  zh
                     ? '禁用界面模糊与阴影滤镜，减少老旧显卡合成负载。'
                     : 'Disables blur filters and heavy shadows to save GPU frames.'
               }
            >
               <Switch
                  checked={Boolean(config.enforce_perf)}
                  onChange={(v) => updateConfig({ enforce_perf: v })}
               />
            </SettingRow>

            <SettingRow
               label={zh ? '减少界面与页面动画' : 'Reduce UI & page animations'}
               hint={
                  zh
                     ? '关闭平滑过渡动画以降低合成器开销并提升响应速度。'
                     : 'Minimizes transition animations to lower compositor overhead.'
               }
            >
               <Switch
                  checked={Boolean(config.reduce_animations)}
                  onChange={(v) => updateConfig({ reduce_animations: v })}
               />
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={zh ? 'GPU 硬件加速' : 'GPU hardware acceleration'}
                  hint={
                     zh
                        ? '启用 GPU 渲染网页与视频解码（修改后需重启浏览器生效）。'
                        : 'Use GPU for compositing and video decoding (restart to apply).'
                  }
               >
                  <Switch
                     checked={config.hw_accel !== false}
                     onChange={(v) =>
                        updateConfig(
                           { hw_accel: v },
                           zh
                              ? '已保存，重启浏览器后生效'
                              : 'Saved — restart browser to apply',
                        )
                     }
                  />
               </SettingRow>
            )}
         </SettingCard>

         <GroupLabel>
            {zh ? '影响内存的功能模块' : 'Features Affecting Memory'}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '网络级广告拦截护盾' : 'Network Adblock Shield'}
               hint={
                  zh
                     ? '开启时加载规则引擎（约 35–75 MB），可拦截广告脚本降低页面负载。'
                     : 'Loads network filter engine (~35–75 MB) while trimming heavy ad scripts.'
               }
            >
               <Switch
                  checked={config.adblock !== false}
                  onChange={(v) => updateConfig({ adblock: v })}
               />
            </SettingRow>

            <SettingRow
               label={zh ? '内置扩展模块' : 'Built-in opt-in modules'}
               hint={
                  zh
                     ? `当前已开启 ${activeBuiltinCount} 项；未开启的模块占用 0 MB。`
                     : `${activeBuiltinCount} active — disabled modules consume 0 MB.`
               }
            >
               <div className="flex items-center gap-2">
                  <Button
                     size="sm"
                     onClick={() =>
                        updateConfig(
                           {
                              ext_yt_ad_skipper: false,
                              ext_gh_harmonizer: false,
                              ext_media_booster: false,
                           },
                           zh
                              ? '已关闭高开销内置模块'
                              : 'Disabled heavy built-in modules',
                        )
                     }
                  >
                     {zh ? '停用高耗模块' : 'Disable heavy'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => setActiveSection('sec-extensions')}
                  >
                     {zh ? '管理扩展' : 'Manage'}
                  </Button>
               </div>
            </SettingRow>

            {!isMobile && (
               <>
                  <SettingRow
                     label={
                        zh
                           ? 'Chrome 原生扩展引擎'
                           : 'Chrome native extension engine'
                     }
                     hint={
                        zh
                           ? `已启用 ${activeChromeExtCount} 个 Chrome 扩展（关闭后重启可节省内存）。`
                           : `${activeChromeExtCount} active extensions — toggle requires restart.`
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
                     label={zh ? '窗口架构模式' : 'Window architecture mode'}
                     hint={
                        zh
                           ? '单窗口模式仅维护一个宿主进程；多窗口支持独立窗口（每窗口 +80–150 MB）。'
                           : 'Single-window keeps one host; Multi-window adds ~80–150 MB per extra window.'
                     }
                  >
                     <Button
                        size="sm"
                        onClick={() => {
                           const next =
                              config.window_mode === 'single'
                                 ? 'multi'
                                 : 'single';
                           updateConfig(
                              { window_mode: next },
                              next === 'single'
                                 ? zh
                                    ? '已切换为单窗口模式'
                                    : 'Switched to Single-Window mode'
                                 : zh
                                   ? '已切换为多窗口模式'
                                   : 'Switched to Multi-Window mode',
                           );
                        }}
                     >
                        {config.window_mode === 'single'
                           ? zh
                              ? '当前：单窗口'
                              : 'Single-Window'
                           : zh
                             ? '当前：多窗口'
                             : 'Multi-Window'}
                     </Button>
                  </SettingRow>
               </>
            )}
         </SettingCard>
      </div>
   );
};
