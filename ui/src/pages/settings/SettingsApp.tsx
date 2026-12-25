import React, {
   useCallback,
   useEffect,
   useMemo,
   useRef,
   useState,
} from 'react';
import {
   Code2,
   Gauge,
   KeyRound,
   Keyboard,
   Layers,
   LayoutGrid,
   Lock,
   Menu,
   Palette,
   Puzzle,
   RotateCw,
   Search,
   Shield,
   Sliders,
   UserCircle,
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
   AutofillProfile,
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
import { AccountSection } from './sections/AccountSection';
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
import { SETTINGS_SEARCH_INDEX, type SearchableSetting } from './searchIndex';
import { translate } from '@/lib/i18n';

interface NavItem {
   id: SectionId;
   group: 'general' | 'appearance' | 'privacy' | 'system' | 'advanced';
   labelZh: string;
   labelEn: string;
   keywords: string;
   desktopOnly?: boolean;
   icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
   // 1. General
   {
      id: 'sec-general',
      group: 'general',
      labelZh: '常规与标签',
      labelEn: 'General',
      keywords:
         'language homepage startup ua download translate tab workspace devtools 语言 主页 启动 下载 翻译 标签 开发者工具',
      icon: Sliders,
   },
   {
      id: 'sec-account',
      group: 'general',
      labelZh: '账户与数据',
      labelEn: 'Account & Data',
      keywords:
         'account profile import export backup sync webdav gist chrome edge firefox brave 账户 档案 导入 导出 备份 同步',
      icon: UserCircle,
   },
   {
      id: 'sec-search',
      group: 'general',
      labelZh: '搜索引擎',
      labelEn: 'Search',
      keywords:
         'search engine google bing duckduckgo baidu bang !bang 搜索引擎 快捷搜索',
      icon: Search,
   },
   // 2. Appearance
   {
      id: 'sec-appearance',
      group: 'appearance',
      labelZh: '外观与主题',
      labelEn: 'Appearance',
      keywords:
         'theme color dark light palette schedule layout zoom font bookmarks bar 主题 配色 深色 浅色 昼夜 布局 缩放 字体 书签栏',
      icon: Palette,
   },
   {
      id: 'sec-bookmarks',
      group: 'appearance',
      labelZh: '起始页',
      labelEn: 'Start Page',
      keywords:
         'start page newtab clock shortcuts bookmark speed dial hero columns history wallpaper background widget 起始页 新标签页 时钟 书签 快捷方式 收藏 壁纸 背景 小组件',
      icon: LayoutGrid,
   },
   // 3. Privacy & Security
   {
      id: 'sec-privacy',
      group: 'privacy',
      labelZh: '隐私与清理',
      labelEn: 'Privacy',
      keywords:
         'https clean url cookie cache history proxy permissions incognito 隐私 清理 代理 权限 无痕',
      icon: Lock,
   },
   {
      id: 'sec-rules',
      group: 'privacy',
      labelZh: '广告拦截',
      labelEn: 'Shield',
      keywords:
         'adblock tracker shield popup filter easylist hosts cosmetic pin blacklist 广告 拦截 护盾 弹窗 过滤 黑名单',
      icon: Shield,
   },
   {
      id: 'sec-passwords',
      group: 'privacy',
      labelZh: '密码与自动填充',
      labelEn: 'Passwords & Autofill',
      keywords:
         'password vault login credential biometric csv generate autofill address form 密码 保险库 账号 生物识别 自动填充',
      icon: KeyRound,
   },
   // 4. System & Extensions
   {
      id: 'sec-performance',
      group: 'system',
      labelZh: '性能与内存',
      labelEn: 'Performance',
      keywords:
         'ram memory sleep efficiency gpu hw accel animation zero fx window mode 内存 休眠 省电 性能 加速 窗口',
      icon: Gauge,
   },
   {
      id: 'sec-extensions',
      group: 'system',
      labelZh: '扩展与脚本',
      labelEn: 'Extensions',
      keywords:
         'extension chrome crx userscript scriptforge reader 扩展 插件 脚本',
      icon: Puzzle,
   },
   {
      id: 'sec-shortcuts',
      group: 'system',
      labelZh: '快捷键与手势',
      labelEn: 'Shortcuts & Gestures',
      keywords:
         'keybind shortcut hotkey keyboard ctrl alt mouse gesture 快捷键 键位 鼠标手势 手势',
      desktopOnly: true,
      icon: Keyboard,
   },
   // 5. Advanced
   {
      id: 'sec-modes',
      group: 'advanced',
      labelZh: '情景模式',
      labelEn: 'Site Modes',
      keywords:
         'contextual mode developer study media auto domain 模式 场景 情景 开发者 学习 影音',
      icon: Layers,
   },
   {
      id: 'sec-styles',
      group: 'advanced',
      labelZh: '界面工作室',
      labelEn: 'UI Studio',
      keywords:
         'studio component topbar toolbar vertical sidebar font radius glass blur css userchrome json 布局 顶栏 字体 圆角 模糊 样式 组件 工作室',
      icon: Code2,
   },
];

const VALID_SECTIONS = new Set<SectionId>(NAV_ITEMS.map((i) => i.id));
const DESKTOP_ONLY_SECTIONS = new Set<SectionId>(
   NAV_ITEMS.filter((i) => i.desktopOnly).map((i) => i.id),
);

function initialSectionFromHash(isMobile: boolean): SectionId {
   const raw = window.location.hash.replace(/^#/, '') as SectionId;
   if (
      VALID_SECTIONS.has(raw) &&
      !(isMobile && DESKTOP_ONLY_SECTIONS.has(raw))
   ) {
      return raw;
   }
   return 'sec-general';
}

const RESTART_KEYS: Record<string, { zh: string; en: string }> = {
   hw_accel: { zh: 'GPU 硬件加速', en: 'GPU hardware acceleration' },
   chrome_extensions_enabled: {
      zh: 'Chrome 原生扩展引擎',
      en: 'Chrome extension engine',
   },
   proxy_mode: { zh: '网络代理设置', en: 'Network proxy' },
   proxy_server: { zh: '网络代理服务器', en: 'Proxy server' },
   proxy_rules_mode: { zh: '按域名代理分流规则', en: 'Per-domain proxy rules' },
   proxy_rules_domains: { zh: '代理分流域名列表', en: 'Proxy rule domains' },
   enable_quic: { zh: 'QUIC (HTTP/3) 协议', en: 'QUIC (HTTP/3) protocol' },
   parallel_downloads: { zh: '多线程下载加速', en: 'Parallel downloads' },
   window_mode: { zh: '窗口架构模式', en: 'Window architecture' },
   devtools_mode: {
      zh: '开发者工具 (F12) 模式',
      en: 'Developer Tools (F12) mode',
   },
   doh_mode: { zh: '安全 DNS (DoH)', en: 'DNS-over-HTTPS (DoH)' },
   doh_custom_url: { zh: '自定义 DoH 地址', en: 'Custom DoH endpoint' },
   webrtc_ip_policy: { zh: 'WebRTC 防 IP 泄漏', en: 'WebRTC IP leak guard' },
};

export const SettingsApp: React.FC = () => {
   const isMobile = getPlatform() === 'mobile';
   const [payload, setPayload] = useState<BootPayload>(() => getBootPayload());
   const [activeSection, setActiveSectionState] = useState<SectionId>(() =>
      initialSectionFromHash(isMobile),
   );
   const [searchQuery, setSearchQuery] = useState('');
   const [searchIdx, setSearchIdx] = useState(0);
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

   useEffect(() => {
      if (!mobileMenuOpen) return;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const onKey = (e: KeyboardEvent) => {
         if (e.key === 'Escape') setMobileMenuOpen(false);
      };
      window.addEventListener('keydown', onKey);
      return () => {
         document.body.style.overflow = prevOverflow;
         window.removeEventListener('keydown', onKey);
      };
   }, [mobileMenuOpen]);
   const [restartItems, setRestartItems] = useState<string[]>([]);
   const [pendingJump, setPendingJump] = useState<{
      section: SectionId;
      needle: string;
   } | null>(null);

   // Live pushed states
   const [perfTelemetry, setPerfTelemetry] = useState<PerfTelemetry | null>(
      null,
   );
   const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([]);
   const [vaultNeverHosts, setVaultNeverHosts] = useState<string[]>([]);
   const [autofillProfiles, setAutofillProfiles] = useState<AutofillProfile[]>(
      [],
   );
   const [vaultLoaded, setVaultLoaded] = useState(false);
   const [generatedPassword, setGeneratedPassword] = useState('');
   const [detectedBrowsers, setDetectedBrowsers] = useState<
      DetectedBrowserProfile[] | null
   >(null);
   const [updateStatus, setUpdateStatus] = useState<UpdateCheckState | null>(
      null,
   );

   const searchInputRef = useRef<HTMLInputElement | null>(null);
   const mainRef = useRef<HTMLElement | null>(null);
   const stylesSaveTimerRef = useRef<number | null>(null);
   const pendingStylesRef = useRef<ComponentStyles | null>(null);
   const browsersScannedRef = useRef(false);
   const { message: toastMsg, visible: toastVisible, showToast } = useToast();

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
      syncDocLangAndTitle(zh, '偏好设置', 'Preferences');
   }, [payload, config, styles, zh]);

   const setActiveSection = useCallback(
      (id: SectionId, skipScrollTop = false) => {
         setActiveSectionState(id);
         setMobileMenuOpen(false);
         if (!skipScrollTop) {
            mainRef.current?.scrollTo({ top: 0 });
         }
         if (window.history?.replaceState) {
            window.history.replaceState(null, '', `#${id}`);
         }
         if (id === 'sec-passwords') {
            sendIpc({ type: 'VAULT_LIST' });
         } else if (id === 'sec-performance' && !isMobile) {
            sendIpc({ type: 'GET_RESOURCE_USAGE' });
         } else if (
            id === 'sec-account' &&
            !isMobile &&
            !browsersScannedRef.current
         ) {
            browsersScannedRef.current = true;
            sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
         }
      },
      [isMobile],
   );

   // Flush any pending debounced styles save before leaving/unmounting
   useEffect(() => {
      const flush = () => {
         if (stylesSaveTimerRef.current !== null) {
            window.clearTimeout(stylesSaveTimerRef.current);
            stylesSaveTimerRef.current = null;
         }
         if (pendingStylesRef.current) {
            sendIpc({ type: 'SAVE_STYLES', styles: pendingStylesRef.current });
            pendingStylesRef.current = null;
         }
      };
      window.addEventListener('beforeunload', flush);
      return () => {
         window.removeEventListener('beforeunload', flush);
         flush();
      };
   }, []);

   // Scroll & highlight the exact target setting after jumping from search
   useEffect(() => {
      if (!pendingJump || pendingJump.section !== activeSection) return;
      const needle = pendingJump.needle.trim().toLowerCase();
      if (!needle) {
         setPendingJump(null);
         return;
      }
      const timer = window.setTimeout(() => {
         const root = mainRef.current;
         if (!root) return;
         const candidates = Array.from(
            root.querySelectorAll<HTMLElement>(
               '[data-fnx="setting-row"], [data-fnx="disclosure"], [data-fnx="group-label"], h1',
            ),
         );
         const target = candidates.find((el) =>
            (el.textContent || '').toLowerCase().includes(needle),
         );
         if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.classList.remove('fnx-search-flash');
            void target.offsetWidth;
            target.classList.add('fnx-search-flash');
            window.setTimeout(() => {
               target.classList.remove('fnx-search-flash');
            }, 1800);
         } else {
            root.scrollTo({ top: 0 });
         }
         setPendingJump(null);
      }, 60);
      return () => window.clearTimeout(timer);
   }, [pendingJump, activeSection]);

   // Trigger initial lazy load if landing directly via hash
   useEffect(() => {
      if (activeSection === 'sec-passwords') sendIpc({ type: 'VAULT_LIST' });
      else if (activeSection === 'sec-performance' && !isMobile)
         sendIpc({ type: 'GET_RESOURCE_USAGE' });
      else if (
         activeSection === 'sec-account' &&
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
               ? { ...next.config, sync_token: next.config.sync_token ?? '' }
               : prev.config,
         }));
      };
      window.__fynexo_on_settings_perf__ = (data: PerfTelemetry) => {
         if (data) setPerfTelemetry(data);
      };
      window.__fynexo_on_vault_list__ = (entries, neverHosts, profiles) => {
         setVaultLoaded(true);
         setVaultEntries(Array.isArray(entries) ? entries : []);
         setVaultNeverHosts(Array.isArray(neverHosts) ? neverHosts : []);
         if (Array.isArray(profiles)) setAutofillProfiles(profiles);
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
               translate(zh, 'settings.imported_bookmarks_history', {
                  v0: summary.bookmarks_imported || 0,
                  v1: summary.history_imported || 0,
               }),
            );
         } else {
            showToast(translate(zh, 'settings.browser_import_complete'));
         }
      };
      window.__fynexo_on_update_check__ = (res) => {
         if (res) setUpdateStatus({ checking: false, ...res });
      };

      const onHash = () => {
         const h = initialSectionFromHash(isMobile);
         setActiveSectionState(h);
         if (h === 'sec-passwords') sendIpc({ type: 'VAULT_LIST' });
         if (h === 'sec-performance' && !isMobile) {
            sendIpc({ type: 'GET_RESOURCE_USAGE' });
         }
         if (h === 'sec-account' && !isMobile && !browsersScannedRef.current) {
            sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
         }
      };
      window.addEventListener('hashchange', onHash);
      return () => window.removeEventListener('hashchange', onHash);
   }, [showToast, zh, isMobile]);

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
            searchInputRef.current?.blur();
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
         const prevCfg = payloadRef.current.config ?? {};
         const nextCfg = { ...prevCfg, ...patch };
         payloadRef.current = { ...payloadRef.current, config: nextCfg };
         setPayload((prev) => ({ ...prev, config: nextCfg }));
         sendIpc({ type: 'SAVE_CONFIG', config: nextCfg });

         // Track settings that require a browser restart to take full effect
         const changedRestartKeys = Object.keys(patch).filter(
            (k) =>
               k in RESTART_KEYS &&
               prevCfg[k as keyof AppConfig] !== patch[k as keyof AppConfig],
         );
         if (changedRestartKeys.length > 0) {
            setRestartItems((prev) => {
               const next = [...prev];
               for (const k of changedRestartKeys) {
                  if (!next.includes(k)) next.push(k);
               }
               return next;
            });
         }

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

         if (toastMsg) {
            if (stylesSaveTimerRef.current !== null) {
               window.clearTimeout(stylesSaveTimerRef.current);
               stylesSaveTimerRef.current = null;
            }
            pendingStylesRef.current = null;
            sendIpc({ type: 'SAVE_STYLES', styles: nextStyles });
            showToast(toastMsg);
         } else {
            pendingStylesRef.current = nextStyles;
            if (stylesSaveTimerRef.current !== null) {
               window.clearTimeout(stylesSaveTimerRef.current);
            }
            stylesSaveTimerRef.current = window.setTimeout(() => {
               stylesSaveTimerRef.current = null;
               if (pendingStylesRef.current) {
                  sendIpc({
                     type: 'SAVE_STYLES',
                     styles: pendingStylesRef.current,
                  });
                  pendingStylesRef.current = null;
               }
            }, 150);
         }
      },
      [showToast],
   );

   const saveAdblock = useCallback(
      (nextAb: AdblockConfig, toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, adblock: nextAb }));
         sendIpc({ type: 'SAVE_ADBLOCK', adblock: nextAb });
         showToast(toastMsg || translate(zh, 'settings.shield_rules_updated'));
      },
      [showToast, zh],
   );

   const saveRules = useCallback(
      (nextRules: SiteRule[], toastMsg?: string) => {
         setPayload((prev) => ({ ...prev, site_rules: nextRules }));
         sendIpc({ type: 'SAVE_RULES', rules: nextRules });
         showToast(toastMsg || translate(zh, 'settings.scripts_saved'));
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

   const itemSearchMatches = useMemo<SearchableSetting[] | null>(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return null;
      const tokens = q.split(/\s+/).filter(Boolean);
      return SETTINGS_SEARCH_INDEX.filter((item) => {
         if (isMobile && item.desktopOnly) return false;
         const hay = `${item.zh} ${item.en} ${item.keywords}`.toLowerCase();
         return tokens.every((t) => hay.includes(t));
      }).slice(0, 14);
   }, [searchQuery, isMobile]);

   useEffect(() => {
      setSearchIdx(0);
   }, [searchQuery]);

   const jumpToSearchItem = useCallback(
      (item: SearchableSetting) => {
         const needle = zh ? item.matchZh || item.zh : item.matchEn || item.en;
         setActiveSection(item.section, true);
         setPendingJump({ section: item.section, needle });
         setSearchQuery('');
         searchInputRef.current?.blur();
      },
      [setActiveSection, zh],
   );

   const navById = useMemo(
      () => new Map<SectionId, NavItem>(NAV_ITEMS.map((i) => [i.id, i])),
      [],
   );

   const vaultCount = vaultLoaded
      ? vaultEntries.length
      : (payload.vault_count ?? 0);
   const extCount =
      (isMobile
         ? 0
         : (payload.chrome_extensions ?? []).filter((e) => e.enabled).length) +
      siteRules.filter((r) => r.enabled).length;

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
      autofillProfiles,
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
         case 'sec-account':
            return <AccountSection />;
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
            return isMobile ? <GeneralSection /> : <KeybindsSection />;
         case 'sec-rules':
            return <ShieldSection />;
         case 'sec-passwords':
            return <PasswordsSection />;
         case 'sec-privacy':
            return <PrivacySection />;
         case 'sec-extensions':
            return <ExtensionsSection />;
         default:
            return <GeneralSection />;
      }
   };

   const renderNavGroup = (
      group: NavItem['group'],
      titleZh: string,
      titleEn: string,
   ) => {
      const items = visibleNav.filter((i) => i.group === group);
      if (items.length === 0) return null;
      return (
         <div className="mb-4">
            <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-(--fnx-muted)">
               {zh ? titleZh : titleEn}
            </div>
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
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
                           active
                              ? 'border-(--fnx-hairline-hover) bg-(--fnx-panel) font-medium text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_6%,transparent)]'
                              : 'border-transparent font-normal text-(--fnx-muted) hover:bg-(--fnx-panel)/60 hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Icon
                           className={`size-3.5 shrink-0 ${
                              active ? 'text-(--fnx-accent)' : 'opacity-75'
                           }`}
                        />
                        <span className="flex-1 truncate">
                           {zh ? item.labelZh : item.labelEn}
                        </span>
                        {badge !== null && badge > 0 && (
                           <span className="rounded-full border border-(--fnx-hairline) bg-(--fnx-surface) px-1.5 py-0.5 font-mono text-[10px] text-(--fnx-muted)">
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
            className="flex min-h-[calc(100dvh-var(--fnx-host-top-offset,0px)-var(--fnx-host-bottom-offset,0px))] bg-(--fnx-surface) text-(--fnx-fg)"
         >
            {/* Mobile header bar */}
            <div className="fixed inset-x-0 top-[var(--fnx-host-top-offset,0px)] z-50 flex h-12 items-center justify-between border-b border-(--fnx-hairline) bg-(--fnx-panel) px-2 md:hidden">
               <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="inline-flex size-10 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-fg) hover:bg-(--fnx-hover)"
                  aria-label="Toggle navigation"
               >
                  {mobileMenuOpen ? (
                     <X className="h-4 w-4" />
                  ) : (
                     <Menu className="h-4 w-4" />
                  )}
               </button>
               <span className="text-sm font-semibold">
                  {translate(zh, 'settings.preferences')}
               </span>
               <span className="w-10" />
            </div>

            {/* Sidebar */}
            <aside
               data-fnx="settings-sidebar"
               className={`fixed inset-x-auto top-[calc(var(--fnx-host-top-offset,0px)+3rem)] bottom-[var(--fnx-host-bottom-offset,0px)] left-0 z-40 flex w-64 shrink-0 flex-col border-r border-(--fnx-hairline) bg-(--fnx-bg) transition-transform md:sticky md:top-0 md:bottom-0 md:h-screen md:translate-x-0 ${
                  mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
               }`}
            >
               <div className="flex flex-1 flex-col overflow-y-auto px-3.5 pt-6 pb-4">
                  {/* Search */}
                  <div className="relative mb-5">
                     <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-(--fnx-muted)" />
                     <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                           if (
                              !itemSearchMatches ||
                              itemSearchMatches.length === 0
                           )
                              return;
                           if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              setSearchIdx(
                                 (i) => (i + 1) % itemSearchMatches.length,
                              );
                           } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              setSearchIdx(
                                 (i) =>
                                    (i - 1 + itemSearchMatches.length) %
                                    itemSearchMatches.length,
                              );
                           } else if (e.key === 'Enter') {
                              e.preventDefault();
                              const picked =
                                 itemSearchMatches[searchIdx] ??
                                 itemSearchMatches[0];
                              if (picked) jumpToSearchItem(picked);
                           }
                        }}
                        placeholder={translate(zh, 'settings.search_settings')}
                        className="h-8 w-full rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) pr-7 pl-8 text-xs text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none transition-colors focus:border-(--fnx-accent)/80 focus:ring-1 focus:ring-(--fnx-accent)/25"
                     />
                     {searchQuery ? (
                        <button
                           type="button"
                           onClick={() => setSearchQuery('')}
                           className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                        >
                           ×
                        </button>
                     ) : !isMobile ? (
                        <kbd className="pointer-events-none absolute top-1/2 right-2 flex size-4 aspect-square -translate-y-1/2 items-center justify-center rounded border border-(--fnx-hairline-hover) bg-(--fnx-panel) font-mono text-[9px] text-(--fnx-secondary)">
                           /
                        </kbd>
                     ) : null}
                  </div>

                  <nav className="flex-1" aria-label="Settings sections">
                     {itemSearchMatches ? (
                        itemSearchMatches.length === 0 ? (
                           <div className="px-2 py-6 text-center text-xs text-(--fnx-muted)">
                              {translate(zh, 'settings.no_matching_sections')}
                           </div>
                        ) : (
                           <div className="space-y-0.5">
                              {itemSearchMatches.map((item, idx) => {
                                 const nav = navById.get(item.section);
                                 const Icon = nav?.icon ?? Sliders;
                                 const highlighted = idx === searchIdx;
                                 return (
                                    <button
                                       key={item.id}
                                       type="button"
                                       onMouseEnter={() => setSearchIdx(idx)}
                                       onClick={() => jumpToSearchItem(item)}
                                       className={`flex w-full cursor-pointer items-start gap-2.5 rounded-[var(--r-md)] px-2.5 py-2 text-left transition-colors ${
                                          highlighted
                                             ? 'bg-(--fnx-hover) text-(--fnx-fg)'
                                             : 'text-(--fnx-secondary) hover:bg-(--fnx-hover)/65 hover:text-(--fnx-fg)'
                                       }`}
                                    >
                                       <Icon
                                          className={`mt-0.5 size-3.5 shrink-0 ${
                                             highlighted
                                                ? 'text-(--fnx-accent)'
                                                : 'opacity-70'
                                          }`}
                                       />
                                       <div className="min-w-0 flex-1">
                                          <div className="truncate text-xs font-medium text-(--fnx-fg)">
                                             {zh ? item.zh : item.en}
                                          </div>
                                          {nav && (
                                             <div className="truncate text-[10.5px] text-(--fnx-muted)">
                                                {zh ? nav.labelZh : nav.labelEn}
                                             </div>
                                          )}
                                       </div>
                                    </button>
                                 );
                              })}
                           </div>
                        )
                     ) : (
                        <>
                           {renderNavGroup('general', '常规', 'General')}
                           {renderNavGroup('appearance', '外观', 'Appearance')}
                           {renderNavGroup(
                              'privacy',
                              '隐私与安全',
                              'Privacy & Security',
                           )}
                           {renderNavGroup('system', '系统与扩展', 'System')}
                           <div className="mt-3 border-t border-(--fnx-hairline) pt-4">
                              {renderNavGroup('advanced', '进阶', 'Advanced')}
                           </div>
                        </>
                     )}
                  </nav>
               </div>

               <div className="border-t border-(--fnx-hairline) px-4 py-2.5 font-mono text-[11px] text-(--fnx-muted)">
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
               ref={mainRef}
               data-fnx="settings-workspace"
               className="min-w-0 flex-1 overflow-y-auto bg-(--fnx-surface) px-4 py-16 sm:px-12 md:pt-6.5"
            >
               <div
                  key={activeSection}
                  className={`fnx-anim-section ${fullWidth ? 'mx-auto w-full max-w-[960px]' : 'mx-auto max-w-[780px]'}`}
               >
                  {renderSection()}
               </div>

               {restartItems.length > 0 && (
                  <div
                     role="status"
                     className={`fnx-anim-pop-up sticky bottom-[calc(var(--fnx-host-bottom-offset,0px)+16px)] z-20 mt-6 flex items-center justify-between gap-3 rounded-(--r-lg) border border-(--fnx-accent)/40 bg-(--fnx-panel) px-4 py-2.5 shadow-lg ${
                        fullWidth
                           ? 'mx-auto w-full max-w-[960px]'
                           : 'mx-auto max-w-[740px]'
                     }`}
                  >
                     <div className="flex min-w-0 items-center gap-2.5 text-[12.5px] text-(--fnx-fg)">
                        <RotateCw className="h-4 w-4 shrink-0 text-(--fnx-accent)" />
                        <span className="truncate">
                           {translate(zh, 'settings.restart_required_banner', {
                              v0: restartItems
                                 .map((k) =>
                                    zh
                                       ? RESTART_KEYS[k]?.zh || k
                                       : RESTART_KEYS[k]?.en || k,
                                 )
                                 .join(zh ? '、' : ', '),
                           })}
                        </span>
                     </div>
                     <button
                        type="button"
                        onClick={() => setRestartItems([])}
                        aria-label="Dismiss"
                        className="shrink-0 cursor-pointer rounded p-1 text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <X className="h-3.5 w-3.5" />
                     </button>
                  </div>
               )}
            </main>
         </div>

         <ToastBanner message={toastMsg} visible={toastVisible} />
      </SettingsContext.Provider>
   );
};
