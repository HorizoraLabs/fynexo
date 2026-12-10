import React, {
   useCallback,
   useEffect,
   useMemo,
   useRef,
   useState,
} from 'react';
import {
   Bookmark,
   Code2,
   Gauge,
   KeyRound,
   Keyboard,
   Layers,
   Lock,
   Menu,
   Palette,
   Puzzle,
   Search,
   Shield,
   Sliders,
   X,
} from 'lucide-react';
import { ToastBanner, useToast } from '@/components/Primitives';
import {
   getBootPayload,
   getPlatform,
   isZhLocale,
   sendIpc,
   syncDocLangAndTitle,
} from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import type {
   AdblockConfig,
   AppConfig,
   BootPayload,
   ComponentStyles,
   DetectedBrowserProfile,
   PerfTelemetry,
   SiteRule,
   VaultEntry,
} from '@/lib/types';
import {
   type SectionId,
   SettingsContext,
   type SettingsContextValue,
   type UpdateCheckState,
} from './SettingsContext';
import { AppearanceSection } from './sections/AppearanceSection';
import { ExtensionsSection } from './sections/ExtensionsSection';
import { GeneralSection } from './sections/GeneralSection';
import { KeybindsSection } from './sections/KeybindsSection';
import { ModesSection } from './sections/ModesSection';
import { PasswordsSection } from './sections/PasswordsSection';
import { PerformanceSection } from './sections/PerformanceSection';
import { PrivacySection } from './sections/PrivacySection';
import { SearchSection } from './sections/SearchSection';
import { ShieldSection } from './sections/ShieldSection';
import { ShortcutsSection } from './sections/ShortcutsSection';
import { StudioSection } from './sections/StudioSection';

interface NavItem {
   id: SectionId;
   group: 'interface' | 'browsing' | 'privacy' | 'bottom';
   labelZh: string;
   labelEn: string;
   keywords: string;
   desktopOnly?: boolean;
   icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
   {
      id: 'sec-appearance',
      group: 'interface',
      labelZh: '主题与配色',
      labelEn: 'Appearance',
      keywords:
         'theme color dark light palette schedule 主题 配色 深色 浅色 昼夜',
      icon: Palette,
   },
   {
      id: 'sec-styles',
      group: 'interface',
      labelZh: '布局与样式',
      labelEn: 'Layout & Style',
      keywords:
         'studio component topbar layout vertical sidebar font radius glass css userchrome json 布局 顶栏 字体 圆角 样式 组件 工作室',
      icon: Code2,
   },
   {
      id: 'sec-general',
      group: 'browsing',
      labelZh: '浏览与标签页',
      labelEn: 'Browsing & Tabs',
      keywords:
         'language homepage startup ua zoom download translate tab profile workspace gesture 语言 主页 启动 下载 翻译 标签 手势',
      icon: Sliders,
   },
   {
      id: 'sec-performance',
      group: 'browsing',
      labelZh: '性能与内存',
      labelEn: 'Performance',
      keywords:
         'ram memory sleep efficiency gpu hw accel animation zero fx 内存 休眠 省电 性能 加速',
      icon: Gauge,
   },
   {
      id: 'sec-modes',
      group: 'browsing',
      labelZh: '场景模式',
      labelEn: 'Site Modes',
      keywords:
         'contextual mode developer study media auto domain 模式 场景 开发者 学习 影音',
      icon: Layers,
   },
   {
      id: 'sec-search',
      group: 'browsing',
      labelZh: '搜索引擎',
      labelEn: 'Search Engines',
      keywords:
         'search engine google bing duckduckgo baidu bang !bang 搜索引擎 快捷搜索',
      icon: Search,
   },
   {
      id: 'sec-bookmarks',
      group: 'browsing',
      labelZh: '起始页快捷方式',
      labelEn: 'Start Shortcuts',
      keywords: 'bookmark shortcut speed dial import export 书签 快捷方式 收藏',
      icon: Bookmark,
   },
   {
      id: 'sec-shortcuts',
      group: 'browsing',
      labelZh: '快捷键',
      labelEn: 'Keyboard Shortcuts',
      keywords: 'keybind shortcut hotkey keyboard ctrl alt 快捷键 键位',
      desktopOnly: true,
      icon: Keyboard,
   },
   {
      id: 'sec-rules',
      group: 'privacy',
      labelZh: '广告拦截与安全',
      labelEn: 'Ad Blocker & Safety',
      keywords:
         'adblock tracker shield popup filter easylist hosts cosmetic pin blacklist 广告 拦截 护盾 弹窗 过滤 黑名单',
      icon: Shield,
   },
   {
      id: 'sec-passwords',
      group: 'privacy',
      labelZh: '密码保险库',
      labelEn: 'Passwords',
      keywords:
         'password vault login credential biometric csv generate 密码 保险库 账号 生物识别',
      icon: KeyRound,
   },
   {
      id: 'sec-privacy',
      group: 'privacy',
      labelZh: '隐私与数据',
      labelEn: 'Privacy & Data',
      keywords:
         'https clean url cookie cache history sync webdav gist proxy import chrome edge firefox 隐私 清理 同步 代理 导入',
      icon: Lock,
   },
   {
      id: 'sec-extensions',
      group: 'bottom',
      labelZh: '扩展与脚本',
      labelEn: 'Extensions',
      keywords:
         'extension chrome crx userscript scriptforge reader gesture 扩展 插件 脚本',
      icon: Puzzle,
   },
];

const VALID_SECTIONS = new Set<SectionId>(NAV_ITEMS.map((i) => i.id));

function initialSectionFromHash(): SectionId {
   const raw = window.location.hash.replace(/^#/, '') as SectionId;
   if (VALID_SECTIONS.has(raw)) return raw;
   return 'sec-appearance';
}

export const SettingsApp: React.FC = () => {
   const [payload, setPayload] = useState<BootPayload>(() => getBootPayload());
   const [activeSection, setActiveSectionState] = useState<SectionId>(() =>
      initialSectionFromHash(),
   );
   const [searchQuery, setSearchQuery] = useState('');
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

   // Live pushed states
   const [perfTelemetry, setPerfTelemetry] = useState<PerfTelemetry | null>(
      null,
   );
   const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([]);
   const [vaultNeverHosts, setVaultNeverHosts] = useState<string[]>([]);
   const [vaultLoaded, setVaultLoaded] = useState(false);
   const [generatedPassword, setGeneratedPassword] = useState('');
   const [detectedBrowsers, setDetectedBrowsers] = useState<
      DetectedBrowserProfile[] | null
   >(null);
   const [updateStatus, setUpdateStatus] = useState<UpdateCheckState | null>(
      null,
   );

   const searchInputRef = useRef<HTMLInputElement | null>(null);
   const browsersScannedRef = useRef(false);
   const { message: toastMsg, visible: toastVisible, showToast } = useToast();

   const isMobile = getPlatform() === 'mobile';
   const config: AppConfig = payload.config ?? {};
   const styles: ComponentStyles = payload.styles ?? {};
   const adblock: AdblockConfig = payload.adblock ?? {};
   const siteRules: SiteRule[] = payload.site_rules ?? [];
   const keybinds: Record<string, string> = payload.keybinds ?? {};
   const zh = isZhLocale(config.language);

   const payloadRef = useRef<BootPayload>(payload);
   payloadRef.current = payload;

   // Apply theme & tokens live
   useEffect(() => {
      const schedMode = String(
         config.theme_schedule_mode || 'system',
      ).toLowerCase();
      const activeTheme =
         schedMode === 'manual'
            ? (payload.themes?.find((t) => t.id === config.theme)?.colors ??
              payload.active_theme)
            : (payload.active_theme ??
              payload.themes?.find((t) => t.id === config.theme)?.colors);
      applyThemeAndTokens(
         styles,
         activeTheme,
         config,
         '__fynexo_settings_custom_css__',
         styles.settings_page?.custom_css,
      );
      syncDocLangAndTitle(zh, '偏好设置 — Fynexo', 'Preferences — Fynexo');
   }, [payload, config, styles, zh]);

   const setActiveSection = useCallback(
      (id: SectionId) => {
         setActiveSectionState(id);
         setMobileMenuOpen(false);
         if (window.history?.replaceState) {
            window.history.replaceState(null, '', `#${id}`);
         }
         if (id === 'sec-passwords') {
            sendIpc({ type: 'VAULT_LIST' });
         } else if (id === 'sec-performance' && !isMobile) {
            sendIpc({ type: 'GET_RESOURCE_USAGE' });
         } else if (
            id === 'sec-privacy' &&
            !isMobile &&
            !browsersScannedRef.current
         ) {
            browsersScannedRef.current = true;
            sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
         }
      },
      [isMobile],
   );

   // Trigger initial lazy load if landing directly via hash
   useEffect(() => {
      if (activeSection === 'sec-passwords') sendIpc({ type: 'VAULT_LIST' });
      else if (activeSection === 'sec-performance' && !isMobile)
         sendIpc({ type: 'GET_RESOURCE_USAGE' });
      else if (
         activeSection === 'sec-privacy' &&
         !isMobile &&
         !browsersScannedRef.current
      ) {
         browsersScannedRef.current = true;
         sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);

   // Register all Rust -> Settings window bridges
   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (next: BootPayload) => {
         if (!next) return;
         setPayload((prev) => ({
            ...prev,
            ...next,
            config: next.config
               ? { ...(prev.config ?? {}), ...next.config }
               : prev.config,
         }));
      };
      window.__fynexo_on_settings_perf__ = (data: PerfTelemetry) => {
         if (data) setPerfTelemetry(data);
      };
      window.__fynexo_on_vault_list__ = (entries, neverHosts) => {
         setVaultLoaded(true);
         setVaultEntries(Array.isArray(entries) ? entries : []);
         setVaultNeverHosts(Array.isArray(neverHosts) ? neverHosts : []);
      };
      window.__fynexo_on_vault_generated__ = (pw) => {
         setGeneratedPassword(String(pw || ''));
      };
      window.__fynexo_on_detected_browsers__ = (list) => {
         browsersScannedRef.current = true;
         setDetectedBrowsers(Array.isArray(list) ? list : []);
      };
      window.__fynexo_on_browser_import_done__ = (summary) => {
         if (summary) {
            showToast(
               zh
                  ? `已导入：${summary.bookmarks_imported || 0} 条书签、${summary.history_imported || 0} 条历史`
                  : `Imported ${summary.bookmarks_imported || 0} bookmarks, ${summary.history_imported || 0} history`,
            );
         } else {
            showToast(zh ? '浏览器数据导入完成' : 'Browser import complete');
         }
      };
      window.__fynexo_on_update_check__ = (res) => {
         if (res) setUpdateStatus({ checking: false, ...res });
      };

      const onHash = () => {
         const h = initialSectionFromHash();
         setActiveSectionState(h);
      };
      window.addEventListener('hashchange', onHash);
      return () => window.removeEventListener('hashchange', onHash);
   }, [showToast, zh]);

   // Keyboard shortcuts: "/" focuses search, Esc clears
   useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
         if (window.__fynexo_recording_keybind__) return;
         const tag = (e.target as HTMLElement | null)?.tagName;
         const isInput =
            tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
         if (e.key === '/' && !isInput) {
            e.preventDefault();
            searchInputRef.current?.focus();
         } else if (e.key === 'Escape' && searchQuery) {
            setSearchQuery('');
         }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
   }, [searchQuery]);

   // Config / styles / rules / adblock / keybinds mutators
   const replaceConfig = useCallback(
      (nextCfg: AppConfig, toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, config: nextCfg }));
         sendIpc({ type: 'SAVE_CONFIG', config: nextCfg });
         showToast(
            toastMsg ||
               (isZhLocale(nextCfg.language)
                  ? '设置已保存'
                  : 'Preferences saved'),
         );
      },
      [showToast],
   );

   const updateConfig = useCallback(
      (patch: Partial<AppConfig>, toastMsg?: string) => {
         const nextCfg = { ...(payloadRef.current.config ?? {}), ...patch };
         payloadRef.current = { ...payloadRef.current, config: nextCfg };
         setPayload((prev) => ({ ...prev, config: nextCfg }));
         sendIpc({ type: 'SAVE_CONFIG', config: nextCfg });
         showToast(
            toastMsg ||
               (isZhLocale(nextCfg.language)
                  ? '设置已保存'
                  : 'Preferences saved'),
         );
      },
      [showToast],
   );

   const updateStyles = useCallback(
      (
         updater: (prev: ComponentStyles) => ComponentStyles,
         toastMsg?: string,
      ) => {
         const nextStyles = updater(payloadRef.current.styles ?? {});
         payloadRef.current = { ...payloadRef.current, styles: nextStyles };
         setPayload((prev) => ({ ...prev, styles: nextStyles }));
         sendIpc({ type: 'SAVE_STYLES', styles: nextStyles });
         if (toastMsg) showToast(toastMsg);
      },
      [showToast],
   );

   const saveAdblock = useCallback(
      (nextAb: AdblockConfig, toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, adblock: nextAb }));
         sendIpc({ type: 'SAVE_ADBLOCK', adblock: nextAb });
         showToast(
            toastMsg || (zh ? '拦截规则已更新' : 'Shield rules updated'),
         );
      },
      [showToast, zh],
   );

   const saveRules = useCallback(
      (nextRules: SiteRule[], toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, site_rules: nextRules }));
         sendIpc({ type: 'SAVE_RULES', rules: nextRules });
         showToast(toastMsg || (zh ? '脚本规则已保存' : 'Scripts saved'));
      },
      [showToast, zh],
   );

   const saveKeybinds = useCallback(
      (nextKb: Record<string, string>, toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, keybinds: nextKb }));
         sendIpc({ type: 'SAVE_KEYBINDS', keybinds: nextKb });
         if (toastMsg) showToast(toastMsg);
      },
      [showToast],
   );

   const withBiometric = useCallback(
      (purposeZh: string, purposeEn: string, action: () => void) => {
         if (
            config.biometric_lock &&
            typeof window.__fynexo_request_biometric__ === 'function'
         ) {
            window.__fynexo_request_biometric__(
               zh ? purposeZh : purposeEn,
               action,
            );
         } else {
            action();
         }
      },
      [config.biometric_lock, zh],
   );

   const visibleNav = useMemo(
      () => NAV_ITEMS.filter((item) => !(isMobile && item.desktopOnly)),
      [isMobile],
   );

   const searchMatches = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return null;
      return visibleNav.filter(
         (item) =>
            item.labelZh.toLowerCase().includes(q) ||
            item.labelEn.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q),
      );
   }, [searchQuery, visibleNav]);

   const vaultCount = vaultLoaded
      ? vaultEntries.length
      : (payload.vault_count ?? 0);
   const extCount = (payload.chrome_extensions ?? []).length + siteRules.length;

   const ctxValue: SettingsContextValue = {
      payload,
      config,
      styles,
      adblock,
      siteRules,
      keybinds,
      zh,
      isMobile,
      activeSection,
      setActiveSection,
      showToast,
      updateConfig,
      replaceConfig,
      updateStyles,
      saveAdblock,
      saveRules,
      saveKeybinds,
      perfTelemetry,
      vaultEntries,
      vaultNeverHosts,
      vaultLoaded,
      generatedPassword,
      clearGeneratedPassword: () => setGeneratedPassword(''),
      detectedBrowsers,
      updateStatus,
      setUpdateStatus,
      withBiometric,
   };

   const renderSection = () => {
      switch (activeSection) {
         case 'sec-appearance':
            return <AppearanceSection />;
         case 'sec-styles':
            return <StudioSection />;
         case 'sec-general':
            return <GeneralSection />;
         case 'sec-performance':
            return <PerformanceSection />;
         case 'sec-modes':
            return <ModesSection />;
         case 'sec-search':
            return <SearchSection />;
         case 'sec-bookmarks':
            return <ShortcutsSection />;
         case 'sec-shortcuts':
            return <KeybindsSection />;
         case 'sec-rules':
            return <ShieldSection />;
         case 'sec-passwords':
            return <PasswordsSection />;
         case 'sec-privacy':
            return <PrivacySection />;
         case 'sec-extensions':
            return <ExtensionsSection />;
         default:
            return <AppearanceSection />;
      }
   };

   const renderNavGroup = (
      group: NavItem['group'],
      titleZh: string,
      titleEn: string,
   ) => {
      const items = (searchMatches ?? visibleNav).filter(
         (i) => i.group === group,
      );
      if (items.length === 0) return null;
      return (
         <div className="mb-4">
            {group !== 'bottom' && (
               <div className="mb-1.5 px-2.5 text-[11.5px] font-medium text-(--fnx-faint)">
                  {zh ? titleZh : titleEn}
               </div>
            )}
            <div className="space-y-0.5">
               {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const badge =
                     item.id === 'sec-passwords'
                        ? vaultCount
                        : item.id === 'sec-extensions'
                          ? extCount
                          : null;
                  return (
                     <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                           setActiveSection(item.id);
                           if (searchQuery) setSearchQuery('');
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--r-md)] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                           active
                              ? 'bg-[var(--fnx-hover)] font-medium text-(--fnx-fg)'
                              : 'font-normal text-(--fnx-secondary) hover:bg-[var(--fnx-hover)]/65 hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Icon
                           className={`h-4 w-4 shrink-0 ${
                              active ? 'text-(--fnx-accent)' : 'opacity-75'
                           }`}
                        />
                        <span className="flex-1 truncate">
                           {zh ? item.labelZh : item.labelEn}
                        </span>
                        {badge !== null && badge > 0 && (
                           <span className="rounded-full bg-(--fnx-surface) px-1.5 py-0.5 font-mono text-[10.5px] text-(--fnx-muted)">
                              {badge}
                           </span>
                        )}
                     </button>
                  );
               })}
            </div>
         </div>
      );
   };

   const fullWidth = Boolean(styles.settings_page?.full_width);

   return (
      <SettingsContext.Provider value={ctxValue}>
         <div
            id="__fynexo_settings_app__"
            data-fnx="settings-shell"
            className="flex min-h-screen bg-(--fnx-bg) text-(--fnx-fg)"
         >
            {/* Mobile header bar */}
            <div className="fixed inset-x-0 top-0 z-30 flex h-12 items-center justify-between border-b border-(--fnx-border) bg-(--fnx-panel) px-3 md:hidden">
               <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--r-md)] text-(--fnx-fg) hover:bg-[var(--fnx-hover)]"
                  aria-label="Toggle navigation"
               >
                  {mobileMenuOpen ? (
                     <X className="h-4 w-4" />
                  ) : (
                     <Menu className="h-4 w-4" />
                  )}
               </button>
               <span className="text-[14px] font-semibold">
                  {zh ? '偏好设置' : 'Preferences'}
               </span>
               <span className="w-8" />
            </div>

            {/* Sidebar */}
            <aside
               data-fnx="settings-sidebar"
               className={`fixed inset-y-0 left-0 z-40 flex w-[236px] shrink-0 flex-col border-r border-[var(--fnx-hairline)] bg-(--fnx-bg) transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
                  mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
               }`}
            >
               <div className="flex flex-1 flex-col overflow-y-auto p-3.5">
                  {/* Brand */}
                  <div className="mb-3.5 flex items-center gap-2 px-1.5">
                     <svg
                        width="15"
                        height="15"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="text-(--fnx-accent)"
                     >
                        <path
                           d="M3.4 2.1H13.6L11.85 5.25H2.6V2.9C2.6 2.46 2.96 2.1 3.4 2.1Z"
                           fill="currentColor"
                        />
                        <path
                           d="M2.6 6.7H11.25L9.65 9.65H5.9V12.65L2.6 14.05V6.7Z"
                           fill="currentColor"
                           opacity="0.78"
                        />
                     </svg>
                     <span className="text-[14px] font-semibold tracking-tight text-(--fnx-fg)">
                        {zh ? '偏好设置' : 'Preferences'}
                     </span>
                  </div>

                  {/* Search */}
                  <div className="relative mb-4">
                     <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-muted)" />
                     <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={zh ? '搜索设置…' : 'Search settings...'}
                        className="h-8 w-full rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) pr-7 pl-8 text-[12.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none focus:border-(--fnx-accent)"
                     />
                     {searchQuery ? (
                        <button
                           type="button"
                           onClick={() => setSearchQuery('')}
                           className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                        >
                           ×
                        </button>
                     ) : (
                        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-(--fnx-border) bg-(--fnx-panel) px-1 font-mono text-[10px] text-(--fnx-muted)">
                           /
                        </kbd>
                     )}
                  </div>

                  <nav className="flex-1" aria-label="Settings sections">
                     {searchMatches && searchMatches.length === 0 ? (
                        <div className="px-2 py-6 text-center text-[12px] text-(--fnx-muted)">
                           {zh ? '未找到匹配的设置项' : 'No matching sections'}
                        </div>
                     ) : (
                        <>
                           {renderNavGroup(
                              'interface',
                              '外观与界面',
                              'Interface',
                           )}
                           {renderNavGroup('browsing', '浏览体验', 'Browsing')}
                           {renderNavGroup(
                              'privacy',
                              '隐私与安全',
                              'Privacy & Shield',
                           )}
                           <div className="mt-2 border-t border-(--fnx-border) pt-2.5">
                              {renderNavGroup('bottom', '扩展', 'Extensions')}
                           </div>
                        </>
                     )}
                  </nav>
               </div>

               <div className="border-t border-(--fnx-border) px-4 py-2.5 font-mono text-[11px] text-(--fnx-muted)">
                  {styles.tokens?.brand_name || 'Fynexo'} · v
                  {payload.app_version || '0.1.0'}
               </div>
            </aside>

            {/* Mobile overlay */}
            {mobileMenuOpen && (
               <div
                  onClick={() => setMobileMenuOpen(false)}
                  className="fixed inset-0 z-30 bg-black/50 md:hidden"
               />
            )}

            {/* Main Workspace */}
            <main
               data-fnx="settings-workspace"
               className="min-w-0 flex-1 overflow-y-auto px-5 pt-16 pb-16 sm:px-8 md:pt-8"
            >
               <div
                  className={`mx-auto ${fullWidth ? 'max-w-none' : 'max-w-[820px]'}`}
               >
                  {renderSection()}
               </div>
            </main>
         </div>

         <ToastBanner message={toastMsg} visible={toastVisible} />
      </SettingsContext.Provider>
   );
};
