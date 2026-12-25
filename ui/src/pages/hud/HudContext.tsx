import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isZhLocale, normalizeUrlKey, resolveSiteOverrideKey, sendIpc } from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import { SHELL_METRICS } from './ui/shellMetrics';
import type { AppConfig, ComponentStyles, DownloadItem, ModeProfile } from '@/lib/types';
import type {
  ActiveModal,
  ActivePopover,
  AutofillProfileSummary,
  BookmarkBarContextMenuState,
  BookmarkContextMenuState,
  BookmarkFolderContextMenuState,
  BookmarkModalState,
  HoverTabCardState,
  HudBootPayload,
  HudPerfStats,
  HudRegionRect,
  OtherWindowItem,
  PageBlockedHostsData,
  PageContextMenuState,
  PageMetaData,
  PopupBlockedPayload,
  SiteCookieItem,
  SplitNode,
  TabContextMenuState,
  TabItem,
  TabPreviewInfo,
  TabState,
  TlsCertInfo,
  VaultMatchPayload,
  VaultSavePromptPayload,
  WebAppItem,
} from './types';
import { translate } from '@/lib/i18n';

function getIpcToken(): string {
  return String((window as unknown as Record<string, unknown>).__FNX_IPC_TOKEN__ || '');
}

function getBridgeToken(): string {
  return String((window as unknown as Record<string, unknown>).__FNX_BRIDGE_TOKEN__ || '');
}

export function hudIpc(data: Record<string, unknown>): void {
  const tok = getIpcToken();
  sendIpc(tok ? { ...data, __t: tok } : data);
}

function mergeHudBoot(prev: HudBootPayload, next: HudBootPayload): HudBootPayload {
  // Rust omits empty optional collections via skip_serializing_if = "is_empty",
  // so reset them to empty defaults whenever a full runtime snapshot arrives.
  return {
    ...prev,
    adblock_whitelist: [],
    reading_list: [],
    notes: [],
    profiles: [],
    chrome_extensions: [],
    downloads: [],
    shared_tabs: [],
    web_apps: [],
    recent_searches: [],
    site_blacklist: [],
    site_permissions: {},
    mode_themes: {},
    ...next,
  };
}

function parseBoot(): HudBootPayload {
  const raw = (window as unknown as Record<string, unknown>).__FNX_BOOT__;
  return (raw && typeof raw === 'object' ? raw : {}) as HudBootPayload;
}

export function resolveActiveMode(config: AppConfig, url: string): ModeProfile | null {
  const modeKey = String(config.active_mode || 'auto').toLowerCase();
  const profiles = config.mode_profiles ?? [];
  if (modeKey === 'off' || profiles.length === 0) return null;
  if (modeKey !== 'auto') {
    return profiles.find((p) => p.id.toLowerCase() === modeKey) ?? null;
  }
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host) return null;
  for (const p of profiles) {
    for (const pat of p.auto_domains ?? []) {
      const clean = pat.trim().toLowerCase();
      if (!clean) continue;
      if (clean.startsWith('*.')) {
        const suffix = clean.slice(2);
        if (host === suffix || host.endsWith(`.${suffix}`)) return p;
      } else if (host === clean || host.endsWith(`.${clean}`)) {
        return p;
      }
    }
  }
  return null;
}

export function resolveEffectiveZoom(
  config: AppConfig,
  url: string,
): { zoom: number; pct: number; host: string; isOverride: boolean } {
  const defaultZoom = Number(config.default_zoom) > 0 ? Number(config.default_zoom) : 1.0;
  const host = resolveSiteOverrideKey(url);
  if (host && config.site_overrides) {
    for (const [k, ov] of Object.entries(config.site_overrides)) {
      if (k.toLowerCase() === host && ov && typeof ov === 'object') {
        const z = Number((ov as Record<string, unknown>).zoom);
        if (Number.isFinite(z) && z >= 0.5 && z <= 2.5) {
          return { zoom: z, pct: Math.round(z * 100), host, isOverride: true };
        }
      }
    }
  }
  return { zoom: defaultZoom, pct: Math.round(defaultZoom * 100), host, isOverride: false };
}

export interface ResponsiveState {
  active: boolean;
  width: number;
  height: number;
  dpr: number;
  mobile: boolean;
  zoom: number;
  preset: string;
  network: 'none' | 'fast4g' | 'slow3g' | 'offline';
  color_scheme: 'auto' | 'light' | 'dark';
  dual_view: boolean;
}

const DEFAULT_RESPONSIVE_STATE: ResponsiveState = {
  active: false,
  width: 390,
  height: 844,
  dpr: 2,
  mobile: true,
  zoom: 0,
  preset: 'iphone15',
  network: 'none',
  color_scheme: 'auto',
  dual_view: false,
};

export interface HudContextValue {
  boot: HudBootPayload;
  config: AppConfig;
  styles: ComponentStyles;
  tabsState: TabState;
  activeTab: TabItem | null;
  activeMode: ModeProfile | null;
  zh: boolean;
  canBack: boolean;
  canForward: boolean;
  isFullscreen: boolean;
  fullscreenPeek: boolean;
  setFullscreenPeek: (v: boolean) => void;
  progress: { active: boolean; pct: number };
  downloads: DownloadItem[];
  splitTabId: number;
  splitTabs: number[];
  splitGroupTabs: number[];
  splitTree: SplitNode | null;
  splitRatio: number;
  setSplitRatioLocal: (ratio: number) => void;
  setSplitTreeLocal: React.Dispatch<React.SetStateAction<SplitNode | null>>;
  devtoolsOpen: boolean;
  devtoolsDockSide: 'right' | 'bottom';
  devtoolsRatio: number;
  setDevtoolsRatioLocal: (ratio: number) => void;
  responsiveState: ResponsiveState;
  setResponsiveStateLocal: (next: ResponsiveState) => void;
  appMode: WebAppItem | null;
  alwaysOnTop: boolean;
  windowOpacity: number;
  linkPeekUrl: string | null;
  autoReloadMap: Record<number, number>;
  pageBlocked: PageBlockedHostsData;
  pageMeta: PageMetaData;
  siteCookies: SiteCookieItem[];
  tlsCert: TlsCertInfo | null;
  setTlsCert: (c: TlsCertInfo | null) => void;
  lanIp: string | null;
  remoteSuggestions: { reqId: number; items: string[] };
  perfStats: HudPerfStats | null;
  vaultMatches: VaultMatchPayload | null;
  clearVaultMatches: () => void;
  autofillProfiles: AutofillProfileSummary[] | null;
  clearAutofillProfiles: () => void;
  otherWindows: OtherWindowItem[];
  vaultSavePrompt: VaultSavePromptPayload | null;
  clearVaultSavePrompt: () => void;
  popupBlocked: PopupBlockedPayload | null;
  clearPopupBlocked: () => void;
  activePopover: ActivePopover;
  setActivePopover: (p: ActivePopover) => void;
  openFolderName: string | null;
  setOpenFolderName: (f: string | null) => void;
  folderAnchorX: number;
  setFolderAnchorX: (x: number) => void;
  popoverAnchorRight: number;
  setPopoverAnchorRight: (x: number) => void;
  activeModal: ActiveModal;
  setActiveModal: (m: ActiveModal) => void;
  sideRailOpen: boolean;
  setSideRailOpen: React.Dispatch<React.SetStateAction<boolean>>;
  sidePanelOpen: boolean;
  setSidePanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  sidePanelTab: 'notes' | 'reading' | 'bookmarks' | 'history' | 'web';
  setSidePanelTab: (t: 'notes' | 'reading' | 'bookmarks' | 'history' | 'web') => void;
  omniboxFocused: boolean;
  setOmniboxFocused: (v: boolean) => void;
  omniboxTriggerSeq: number;
  focusOmnibox: () => void;
  tabCtxMenu: TabContextMenuState | null;
  setTabCtxMenu: (s: TabContextMenuState | null) => void;
  pageCtxMenu: PageContextMenuState | null;
  setPageCtxMenu: (s: PageContextMenuState | null) => void;
  bmCtxMenu: BookmarkContextMenuState | null;
  setBmCtxMenu: (s: BookmarkContextMenuState | null) => void;
  bmFolderCtxMenu: BookmarkFolderContextMenuState | null;
  setBmFolderCtxMenu: (s: BookmarkFolderContextMenuState | null) => void;
  bmBarCtxMenu: BookmarkBarContextMenuState | null;
  setBmBarCtxMenu: (s: BookmarkBarContextMenuState | null) => void;
  bmModal: BookmarkModalState | null;
  setBmModal: (m: BookmarkModalState | null) => void;
  hoverCard: HoverTabCardState | null;
  setHoverCard: (s: HoverTabCardState | null) => void;
  hoverLinkUrl: string;
  findOpen: boolean;
  findResult: { current: number; total: number };
  openFindBar: () => void;
  closeFindBar: () => void;
  selectedTabIds: number[];
  setSelectedTabIds: React.Dispatch<React.SetStateAction<number[]>>;
  clearTabSelection: () => void;
  completedDownloadToast: DownloadItem | null;
  dismissCompletedDownload: () => void;
  tabPreviews: Record<number, TabPreviewInfo>;
  toast: { msg: string; visible: boolean };
  showToast: (msg: string) => void;
  pickScreenColor: () => void;
  dismissAllOverlays: () => void;
  requestLayoutSync: () => void;
  patchConfigOptimistic: (patch: Partial<AppConfig>) => void;
  patchTopbarOptimistic: (patch: Record<string, unknown>) => void;
}

const HudContext = createContext<HudContextValue | null>(null);

export function useHud(): HudContextValue {
  const ctx = useContext(HudContext);
  if (!ctx) throw new Error('useHud must be used within HudProvider');
  return ctx;
}

export const HudProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [boot, setBoot] = useState<HudBootPayload>(() => parseBoot());
  const [tabsState, setTabsState] = useState<TabState>(
    () => boot.tabs ?? { tabs: [], active_id: 0, closed_count: 0, groups: [] }
  );
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenPeek, setFullscreenPeek] = useState(false);
  const [progress, setProgress] = useState<{ active: boolean; pct: number }>({ active: false, pct: 0 });
  const [downloads, setDownloads] = useState<DownloadItem[]>(() => boot.downloads ?? []);
  const [splitTabId, setSplitTabId] = useState(0);
  const [splitTabs, setSplitTabs] = useState<number[]>([]);
  const [splitGroupTabs, setSplitGroupTabs] = useState<number[]>([]);
  const [splitTree, setSplitTreeLocal] = useState<SplitNode | null>(null);
  const [splitRatio, setSplitRatioLocal] = useState(0.5);
  const [devtoolsOpen, setDevtoolsOpen] = useState(false);
  const [devtoolsDockSide, setDevtoolsDockSide] = useState<'right' | 'bottom'>('right');
  const [devtoolsRatio, setDevtoolsRatioLocal] = useState(0.38);
  const [responsiveState, setResponsiveStateLocal] = useState<ResponsiveState>(DEFAULT_RESPONSIVE_STATE);
  const [appMode, setAppMode] = useState<WebAppItem | null>(null);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [windowOpacity, setWindowOpacity] = useState(1.0);
  const [linkPeekUrl, setLinkPeekUrl] = useState<string | null>(null);
  const [autoReloadMap, setAutoReloadMap] = useState<Record<number, number>>({});
  const [pageBlocked, setPageBlocked] = useState<PageBlockedHostsData>({});
  const [pageMeta, setPageMeta] = useState<PageMetaData>({});
  const [siteCookies, setSiteCookies] = useState<SiteCookieItem[]>([]);
  const [tlsCert, setTlsCert] = useState<TlsCertInfo | null>(null);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [remoteSuggestions, setRemoteSuggestions] = useState<{ reqId: number; items: string[] }>({
    reqId: 0,
    items: [],
  });
  const [perfStats, setPerfStats] = useState<HudPerfStats | null>(null);
  const [vaultMatches, setVaultMatches] = useState<VaultMatchPayload | null>(null);
  const [autofillProfiles, setAutofillProfiles] = useState<AutofillProfileSummary[] | null>(null);
  const [otherWindows, setOtherWindows] = useState<OtherWindowItem[]>([]);
  const [vaultSavePrompt, setVaultSavePrompt] = useState<VaultSavePromptPayload | null>(null);
  const [popupBlocked, setPopupBlocked] = useState<PopupBlockedPayload | null>(null);

  const [activePopover, setActivePopoverRaw] = useState<ActivePopover>(null);
  const [openFolderName, setOpenFolderName] = useState<string | null>(null);
  const [folderAnchorX, setFolderAnchorX] = useState(120);
  const [popoverAnchorRight, setPopoverAnchorRight] = useState(0);
  const [activeModal, setActiveModalRaw] = useState<ActiveModal>(null);
  const [sideRailOpen, setSideRailOpen] = useState(true);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [sidePanelTab, setSidePanelTab] = useState<'notes' | 'reading' | 'bookmarks' | 'history' | 'web'>('notes');
  const [omniboxFocused, setOmniboxFocusedRaw] = useState(false);
  const [omniboxTriggerSeq, setOmniboxTriggerSeq] = useState(0);
  const [tabCtxMenu, setTabCtxMenuRaw] = useState<TabContextMenuState | null>(null);
  const [pageCtxMenu, setPageCtxMenuRaw] = useState<PageContextMenuState | null>(null);
  const [bmCtxMenu, setBmCtxMenuRaw] = useState<BookmarkContextMenuState | null>(null);
  const [bmFolderCtxMenu, setBmFolderCtxMenuRaw] = useState<BookmarkFolderContextMenuState | null>(null);
  const [bmBarCtxMenu, setBmBarCtxMenuRaw] = useState<BookmarkBarContextMenuState | null>(null);
  const [bmModal, setBmModal] = useState<BookmarkModalState | null>(null);
  const [hoverCard, setHoverCard] = useState<HoverTabCardState | null>(null);
  const [hoverLinkUrl, setHoverLinkUrl] = useState('');
  const [findOpen, setFindOpen] = useState(false);
  const [findResult, setFindResult] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [selectedTabIds, setSelectedTabIds] = useState<number[]>([]);
  const [completedDownloadToast, setCompletedDownloadToast] = useState<DownloadItem | null>(null);
  const seenCompletedDlKeysRef = useRef<Set<string>>(
    new Set(
      (boot.downloads ?? [])
        .filter((d) => String(d.status || '').toLowerCase() === 'completed')
        .map((d) => `${d.id ?? 0}:${d.name}:${d.saved_path ?? ''}`),
    ),
  );
  const dlToastTimerRef = useRef<number | null>(null);
  const [tabPreviews, setTabPreviews] = useState<Record<number, TabPreviewInfo>>({});
  const tabPreviewOrderRef = useRef<number[]>([]);

  const clearTabSelection = useCallback(() => setSelectedTabIds([]), []);
  const dismissCompletedDownload = useCallback(() => {
    if (dlToastTimerRef.current) {
      window.clearTimeout(dlToastTimerRef.current);
      dlToastTimerRef.current = null;
    }
    setCompletedDownloadToast(null);
  }, []);
  const openFindBar = useCallback(() => {
    setActivePopoverRaw(null);
    setActiveModalRaw(null);
    setTabCtxMenuRaw(null);
    setPageCtxMenuRaw(null);
    setFindOpen(true);
  }, []);
  const closeFindBar = useCallback(() => {
    setFindOpen(false);
    setFindResult({ current: 0, total: 0 });
    hudIpc({ type: 'HUD_FIND_IN_PAGE', query: '', step: 0, case_sensitive: false, close: true });
  }, []);

  // Prune closed tabs from multi-selection & close Find bar on tab switch
  useEffect(() => {
    const live = new Set(tabsState.tabs.map((t) => t.id));
    setSelectedTabIds((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.filter((id) => live.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [tabsState.tabs]);

  useEffect(() => {
    setFindOpen(false);
    setFindResult({ current: 0, total: 0 });
  }, [tabsState.active_id]);

  useEffect(() => {
    try {
      delete (window as unknown as Record<string, unknown>).__FNX_BOOT__;
    } catch {
      // ignore non-configurable host properties
    }
  }, []);

  // Mutual exclusion: opening any popover, context menu, modal, or omnibox closes all other floating menus
  const setActivePopover = useCallback((next: React.SetStateAction<ActivePopover>) => {
    setActivePopoverRaw((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (resolved !== null) {
        setActiveModalRaw(null);
        setTabCtxMenuRaw(null);
        setPageCtxMenuRaw(null);
        setBmCtxMenuRaw(null);
        setBmFolderCtxMenuRaw(null);
        setBmBarCtxMenuRaw(null);
        setHoverCard(null);
        setOmniboxFocusedRaw(false);
      }
      return resolved;
    });
  }, []);

  const setActiveModal = useCallback((next: React.SetStateAction<ActiveModal>) => {
    setActiveModalRaw((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (resolved !== null) {
        setActivePopoverRaw(null);
        setTabCtxMenuRaw(null);
        setPageCtxMenuRaw(null);
        setBmCtxMenuRaw(null);
        setBmFolderCtxMenuRaw(null);
        setBmBarCtxMenuRaw(null);
        setHoverCard(null);
        setOmniboxFocusedRaw(false);
      }
      return resolved;
    });
  }, []);

  const setOmniboxFocused = useCallback((next: boolean) => {
    if (next) {
      setActivePopoverRaw(null);
      setTabCtxMenuRaw(null);
      setPageCtxMenuRaw(null);
      setBmCtxMenuRaw(null);
      setBmFolderCtxMenuRaw(null);
      setBmBarCtxMenuRaw(null);
      setHoverCard(null);
    }
    setOmniboxFocusedRaw(next);
  }, []);

  const setTabCtxMenu = useCallback((next: TabContextMenuState | null) => {
    if (next !== null) {
      setActivePopoverRaw(null);
      setActiveModalRaw(null);
      setPageCtxMenuRaw(null);
      setBmCtxMenuRaw(null);
      setBmFolderCtxMenuRaw(null);
      setBmBarCtxMenuRaw(null);
      setHoverCard(null);
      setOmniboxFocusedRaw(false);
    }
    setTabCtxMenuRaw(next);
  }, []);

  const setPageCtxMenu = useCallback((next: PageContextMenuState | null) => {
    if (next !== null) {
      setActivePopoverRaw(null);
      setActiveModalRaw(null);
      setTabCtxMenuRaw(null);
      setBmCtxMenuRaw(null);
      setBmFolderCtxMenuRaw(null);
      setBmBarCtxMenuRaw(null);
      setHoverCard(null);
      setOmniboxFocusedRaw(false);
    }
    setPageCtxMenuRaw(next);
  }, []);

  const setBmCtxMenu = useCallback((next: BookmarkContextMenuState | null) => {
    if (next !== null) {
      setActivePopoverRaw(null);
      setActiveModalRaw(null);
      setTabCtxMenuRaw(null);
      setPageCtxMenuRaw(null);
      setBmFolderCtxMenuRaw(null);
      setBmBarCtxMenuRaw(null);
      setHoverCard(null);
      setOmniboxFocusedRaw(false);
    }
    setBmCtxMenuRaw(next);
  }, []);

  const setBmFolderCtxMenu = useCallback((next: BookmarkFolderContextMenuState | null) => {
    if (next !== null) {
      setActivePopoverRaw(null);
      setActiveModalRaw(null);
      setTabCtxMenuRaw(null);
      setPageCtxMenuRaw(null);
      setBmCtxMenuRaw(null);
      setBmBarCtxMenuRaw(null);
      setHoverCard(null);
      setOmniboxFocusedRaw(false);
    }
    setBmFolderCtxMenuRaw(next);
  }, []);

  const setBmBarCtxMenu = useCallback((next: BookmarkBarContextMenuState | null) => {
    if (next !== null) {
      setActivePopoverRaw(null);
      setActiveModalRaw(null);
      setTabCtxMenuRaw(null);
      setPageCtxMenuRaw(null);
      setBmCtxMenuRaw(null);
      setBmFolderCtxMenuRaw(null);
      setHoverCard(null);
      setOmniboxFocusedRaw(false);
    }
    setBmBarCtxMenuRaw(next);
  }, []);

  const [toast, setToast] = useState<{ msg: string; visible: boolean }>({ msg: '', visible: false });
  const toastTimerRef = useRef<number | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const layoutRafRef = useRef<number | null>(null);
  const lastLayoutJsonRef = useRef('');
  const activeTabUrlRef = useRef('');
  const syncHudLayoutRef = useRef<() => void>(() => {});

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      if (layoutRafRef.current !== null) {
        cancelAnimationFrame(layoutRafRef.current);
        layoutRafRef.current = null;
      }
    };
  }, []);

  const config: AppConfig = boot.config ?? {};
  const styles: ComponentStyles = boot.styles ?? {};
  const zh = isZhLocale(config.language);

  const activeTab = useMemo(
    () => tabsState.tabs.find((t) => t.id === tabsState.active_id || t.is_active) ?? tabsState.tabs[0] ?? null,
    [tabsState]
  );
  activeTabUrlRef.current = activeTab?.url || '';
  const activeMode = useMemo(
    () => resolveActiveMode(config, activeTab?.url || ''),
    [config, activeTab?.url]
  );

  const showToast = useCallback((msg: string) => {
    const clean = String(msg || '').trim();
    if (!clean) return;
    setToast({ msg: clean, visible: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2600);
  }, []);

  const pickScreenColor = useCallback(() => {
    const EyeDropperCtor = (
      window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (typeof EyeDropperCtor !== 'function') {
      showToast(translate(zh, 'hud.dev.eyedropper_unsupported'));
      return;
    }
    const ed = new EyeDropperCtor();
    ed.open()
      .then((res) => {
        const hex = String(res?.sRGBHex || '').toLowerCase();
        if (!hex) return;
        const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        const rgb = m
          ? `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`
          : '';
        navigator.clipboard?.writeText(hex).catch(() => {});
        showToast(
          translate(zh, 'hud.dev.eyedropper_copied', {
            v0: rgb ? `${hex} · ${rgb}` : hex,
          }),
        );
      })
      .catch(() => {
        // user cancelled
      });
  }, [showToast, zh]);

  const dismissAllOverlays = useCallback(() => {
    setActivePopover(null);
    setOpenFolderName(null);
    setActiveModal(null);
    setTabCtxMenu(null);
    setPageCtxMenu(null);
    setBmCtxMenu(null);
    setBmFolderCtxMenu(null);
    setBmBarCtxMenu(null);
    setBmModal(null);
    setHoverCard(null);
    setOmniboxFocused(false);
    setLinkPeekUrl((prev) => {
      if (prev) hudIpc({ type: 'CLOSE_LINK_PEEK' });
      return null;
    });
  }, []);

  const focusOmnibox = useCallback(() => {
    setActivePopover(null);
    setActiveModal(null);
    setTabCtxMenu(null);
    setBmCtxMenu(null);
    setBmFolderCtxMenu(null);
    setBmBarCtxMenu(null);
    setBmModal(null);
    setOmniboxFocused(true);
    setOmniboxTriggerSeq((s) => s + 1);
  }, []);

  const patchConfigOptimistic = useCallback((patch: Partial<AppConfig>) => {
    setBoot((prev) => ({ ...prev, config: { ...(prev.config ?? {}), ...patch } }));
  }, []);

  const patchTopbarOptimistic = useCallback((patch: Record<string, unknown>) => {
    setBoot((prev) => ({
      ...prev,
      styles: {
        ...(prev.styles ?? {}),
        topbar: {
          ...((prev.styles?.topbar as Record<string, unknown> | undefined) ?? {}),
          ...patch,
        },
      },
    }));
  }, []);

  // Apply theme CSS vars + userChrome.css (tokens.chrome_css)
  useEffect(() => {
    const modeTheme = activeMode?.theme ? boot.mode_themes?.[activeMode.theme] : undefined;
    const effectiveTheme = modeTheme ?? boot.active_theme;
    applyThemeAndTokens(
      styles,
      effectiveTheme,
      config,
      '__fynexo_user_chrome_css__',
      styles.tokens?.chrome_css || ''
    );
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [boot, styles, config, activeMode, zh]);

  // Compute & emit SYNC_HUD_LAYOUT to Rust for Win32 HRGN cutout + content bounds
  const syncHudLayoutNow = useCallback(() => {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;

    const measure = (el: Element | null, fallbackRadius = 0): HudRegionRect | null => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.02) {
        return null;
      }
      const rAttr = el.getAttribute('data-hud-radius');
      const rawR =
        rAttr !== null
          ? Number(rAttr) || 0
          : fallbackRadius >= 0
            ? fallbackRadius
            : parseFloat(cs.borderTopLeftRadius || '0') || 0;
      const isFloating = fallbackRadius < 0;
      const left = Math.max(0, isFloating ? rect.left : Math.floor(rect.left));
      const top = Math.max(0, isFloating ? rect.top : Math.floor(rect.top));
      const right = Math.min(vw, isFloating ? rect.right : Math.ceil(rect.right));
      const bottom = Math.min(vh, isFloating ? rect.bottom : Math.ceil(rect.bottom));
      const w = Math.max(0, right - left);
      const h = Math.max(0, bottom - top);
      if (w < 1 || h < 1) return null;
      const r = rawR > 0 ? Math.min(rawR, Math.min(w, h) / 2) : 0;
      return { x: left, y: top, w, h, r };
    };

    const topbarEl = document.querySelector('[data-hud-chrome="topbar"]');
    const vertEl = document.querySelector('[data-hud-chrome="vertical"]');
    const spEl = document.querySelector('[data-hud-chrome="sidepanel"]');

    const tbRect = measure(topbarEl, 0);
    const vertRect = measure(vertEl, 0);
    const spRect = measure(spEl, 0);

    const topbar = (styles.topbar ?? {}) as Record<string, unknown>;
    const visibleDesktop = topbar.visible_on_desktop !== false;
    const dockBottom = String(topbar.dock_position || 'top').toLowerCase() === 'bottom';
    const autoHide = Boolean(topbar.auto_hide);
    const vertSide = String(topbar.vertical_side || 'left').toLowerCase();
    const vertAutoExpand = Boolean(topbar.vertical_auto_expand);
    const spSideLeft = String(config.side_panel_side || 'left').toLowerCase() === 'left';
    const frameActive = visibleDesktop && !isFullscreen && !autoHide && !appMode;
    const frameInset = frameActive ? SHELL_METRICS.frameInset : 0;
    const frame_radius = frameActive ? SHELL_METRICS.frameRadius : 0;

    const vertInsetW = vertRect
      ? vertAutoExpand
        ? Math.min(SHELL_METRICS.sidePanelRailWidth, vertRect.w)
        : vertRect.w
      : 0;
    const spLeftW = spRect && spSideLeft ? spRect.w : 0;
    const spRightW = spRect && !spSideLeft ? spRect.w : 0;

    const leftChrome = (vertSide === 'right' ? 0 : vertInsetW) + spLeftW;
    const rightChrome = (vertSide === 'right' ? vertInsetW : 0) + spRightW;

    const content_inset = {
      top: isFullscreen || autoHide ? 0 : dockBottom ? frameInset : tbRect ? tbRect.y + tbRect.h : 0,
      left: isFullscreen ? 0 : leftChrome > 0 ? leftChrome : frameInset,
      right: isFullscreen ? 0 : rightChrome > 0 ? rightChrome : frameInset,
      bottom: isFullscreen || autoHide ? 0 : dockBottom ? (tbRect ? tbRect.h : 0) : frameInset,
    };

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--fnx-frame-top', `${content_inset.top}px`);
    rootStyle.setProperty('--fnx-frame-left', `${content_inset.left}px`);
    rootStyle.setProperty('--fnx-frame-right', `${content_inset.right}px`);
    rootStyle.setProperty('--fnx-frame-bottom', `${content_inset.bottom}px`);

    const regions: HudRegionRect[] = [];
    if (tbRect) {
      regions.push(tbRect);
    } else if (isFullscreen || autoHide) {
      regions.push({ x: 0, y: dockBottom ? Math.max(0, vh - 6) : 0, w: vw, h: 6, r: 0 });
    }
    if (vertRect) regions.push(vertRect);
    if (spRect) regions.push(spRect);
    const chrome_count = regions.length;

    let has_overlay = false;
    const overlayEls = document.querySelectorAll('[data-hud-region="overlay"]');
    overlayEls.forEach((el) => {
      const rect = measure(el, -1);
      if (rect) {
        regions.push(rect);
        has_overlay = true;
      }
    });

    const passiveEls = document.querySelectorAll('[data-hud-region="passive"]');
    passiveEls.forEach((el) => {
      const rect = measure(el, -1);
      if (rect) regions.push(rect);
    });

    if (
      activePopover !== null ||
      activeModal !== null ||
      tabCtxMenu !== null ||
      pageCtxMenu !== null ||
      bmCtxMenu !== null ||
      bmFolderCtxMenu !== null ||
      bmBarCtxMenu !== null ||
      bmModal !== null ||
      omniboxFocused ||
      findOpen
    ) {
      has_overlay = true;
    }

    const payload = {
      type: 'SYNC_HUD_LAYOUT',
      content_inset,
      regions,
      chrome_count,
      has_overlay,
      frame_radius,
    };
    const serialized = JSON.stringify(payload);
    if (serialized === lastLayoutJsonRef.current) return;
    lastLayoutJsonRef.current = serialized;
    hudIpc(payload);
  }, [
    styles.topbar,
    config.side_panel_side,
    isFullscreen,
    appMode,
    activePopover,
    activeModal,
    tabCtxMenu,
    pageCtxMenu,
    bmCtxMenu,
    bmFolderCtxMenu,
    bmBarCtxMenu,
    bmModal,
    omniboxFocused,
    findOpen,
  ]);

  syncHudLayoutRef.current = syncHudLayoutNow;

  const requestLayoutSync = useCallback(() => {
    if (layoutRafRef.current !== null) return;
    layoutRafRef.current = window.requestAnimationFrame(() => {
      layoutRafRef.current = null;
      syncHudLayoutRef.current();
    });
  }, []);

  // Sync layout on mount, resize, state changes, and DOM mutations
  useEffect(() => {
    requestLayoutSync();
    const t1 = window.setTimeout(requestLayoutSync, 60);
    const t2 = window.setTimeout(requestLayoutSync, 220);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [
    requestLayoutSync,
    activePopover,
    openFolderName,
    activeModal,
    sideRailOpen,
    sidePanelOpen,
    omniboxFocused,
    tabCtxMenu,
    pageCtxMenu,
    bmCtxMenu,
    bmFolderCtxMenu,
    bmBarCtxMenu,
    bmModal,
    hoverCard,
    toast.visible,
    splitTabId,
    splitTabs,
    splitTree,
    splitRatio,
    devtoolsOpen,
    devtoolsDockSide,
    devtoolsRatio,
    responsiveState,
    appMode,
    linkPeekUrl,
    isFullscreen,
    fullscreenPeek,
    vaultMatches,
    autofillProfiles,
    vaultSavePrompt,
    popupBlocked,
    styles,
    config.side_panel_mode,
    config.side_panel_side,
    tabsState.active_id,
    tabsState.tabs.length,
  ]);

  useEffect(() => {
    const onResize = () => {
      lastLayoutJsonRef.current = '';
      requestLayoutSync();
    };
    window.addEventListener('resize', onResize);
    const onAnimEnd = () => requestLayoutSync();
    const ro = new ResizeObserver(() => requestLayoutSync());
    const reobserveFloating = () => {
      ro.disconnect();
      document
        .querySelectorAll('[data-hud-region="overlay"], [data-hud-region="passive"]')
        .forEach((el) => ro.observe(el));
    };
    const mo = new MutationObserver(() => {
      reobserveFloating();
      requestLayoutSync();
    });
    const rootEl = document.getElementById('root');
    if (rootEl) {
      reobserveFloating();
      mo.observe(rootEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'data-hud-region'] });
      rootEl.addEventListener('animationend', onAnimEnd);
      rootEl.addEventListener('transitionend', onAnimEnd);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      if (rootEl) {
        rootEl.removeEventListener('animationend', onAnimEnd);
        rootEl.removeEventListener('transitionend', onAnimEnd);
      }
      ro.disconnect();
      mo.disconnect();
    };
  }, [requestLayoutSync]);

  // Expose ALL Rust -> HUD window.__fynexo_* bridges with bridge_token verification
  useEffect(() => {
    const expectedTok = getBridgeToken();
    const win = window as unknown as Record<string, unknown>;

    const expose = (name: string, fn: (...args: unknown[]) => void) => {
      win[name] = (...args: unknown[]) => {
        if (expectedTok) {
          if (args.length < 1 || args[args.length - 1] !== expectedTok) return;
          fn(...args.slice(0, -1));
        } else {
          fn(...args);
        }
      };
    };

    expose('__fynexo_boot_sync__', (rtPayload, tPayload) => {
      if (rtPayload && typeof rtPayload === 'object') {
        const next = rtPayload as HudBootPayload;
        setBoot((prev) => mergeHudBoot(prev, next));
        setDownloads(Array.isArray(next.downloads) ? next.downloads : []);
      }
      if (tPayload && typeof tPayload === 'object') {
        setTabsState(tPayload as TabState);
      }
      lastLayoutJsonRef.current = '';
      requestLayoutSync();
    });

    expose('__fynexo_set_runtime__', (rtPayload) => {
      if (rtPayload && typeof rtPayload === 'object') {
        const next = rtPayload as HudBootPayload;
        setBoot((prev) => mergeHudBoot(prev, next));
        setDownloads(Array.isArray(next.downloads) ? next.downloads : []);
      }
    });

    expose('__fynexo_set_config__', (newCfg) => {
      if (newCfg && typeof newCfg === 'object') {
        setBoot((prev) => ({ ...prev, config: { ...(prev.config ?? {}), ...(newCfg as AppConfig) } }));
      }
    });

    expose('__fynexo_set_tabs__', (state) => {
      if (state && typeof state === 'object') {
        const nextTabs = state as TabState;
        setTabsState(nextTabs);
        const liveIds = new Set(
          Array.isArray(nextTabs.tabs) ? nextTabs.tabs.map((t) => Number(t.id)) : [],
        );
        tabPreviewOrderRef.current = tabPreviewOrderRef.current.filter((id) => liveIds.has(id));
        setTabPreviews((prev) => {
          const keys = Object.keys(prev);
          if (keys.length === 0) return prev;
          let pruned = false;
          for (const k of keys) {
            if (!liveIds.has(Number(k))) {
              pruned = true;
              break;
            }
          }
          if (!pruned) return prev;
          const next: Record<number, TabPreviewInfo> = {};
          for (const k of keys) {
            const num = Number(k);
            if (liveIds.has(num)) next[num] = prev[num];
          }
          return next;
        });
      }
    });

    expose('__fynexo_set_nav_state__', (back, fwd) => {
      setCanBack(Boolean(back));
      setCanForward(Boolean(fwd));
    });

    expose('__fynexo_set_fullscreen__', (full) => {
      setIsFullscreen(Boolean(full));
      if (!full) setFullscreenPeek(false);
      lastLayoutJsonRef.current = '';
      requestLayoutSync();
    });

    expose('__fynexo_trigger_progress__', () => {
      if (progressTimerRef.current) window.clearTimeout(progressTimerRef.current);
      setProgress({ active: true, pct: 28 });
      progressTimerRef.current = window.setTimeout(() => {
        setProgress((p) => (p.active ? { active: true, pct: 76 } : p));
      }, 280);
    });

    expose('__fynexo_finish_progress__', (immediate) => {
      if (progressTimerRef.current) window.clearTimeout(progressTimerRef.current);
      if (immediate) {
        setProgress({ active: false, pct: 0 });
      } else {
        setProgress({ active: true, pct: 100 });
        progressTimerRef.current = window.setTimeout(() => {
          setProgress({ active: false, pct: 0 });
        }, 220);
      }
    });

    expose('__fynexo_toast__', (msg) => {
      showToast(String(msg || ''));
    });

    expose('__fynexo_set_downloads__', (list) => {
      if (Array.isArray(list)) {
        const items = list as DownloadItem[];
        setDownloads(items);
        let newestCompleted: DownloadItem | null = null;
        for (const d of items) {
          if (String(d.status || '').toLowerCase() === 'completed') {
            const key = `${d.id ?? 0}:${d.name}:${d.saved_path ?? ''}`;
            if (!seenCompletedDlKeysRef.current.has(key)) {
              seenCompletedDlKeysRef.current.add(key);
              if (!newestCompleted) newestCompleted = d;
            }
          }
        }
        if (newestCompleted) {
          setCompletedDownloadToast(newestCompleted);
          if (dlToastTimerRef.current) window.clearTimeout(dlToastTimerRef.current);
          dlToastTimerRef.current = window.setTimeout(() => {
            setCompletedDownloadToast(null);
            dlToastTimerRef.current = null;
          }, 6500);
        }
      }
    });

    expose('__fynexo_set_hover_link__', (url) => {
      setHoverLinkUrl(typeof url === 'string' ? url : '');
    });

    expose('__fynexo_set_find_result__', (res) => {
      if (res && typeof res === 'object') {
        const r = res as { current?: number; total?: number };
        setFindResult({
          current: Math.max(0, Number(r.current) || 0),
          total: Math.max(0, Number(r.total) || 0),
        });
      }
    });

    expose('__fynexo_set_split_state__', (sid, ratio, activeTabs, groupTabs, treeObj) => {
      setSplitTabId(Number(sid) || 0);
      const r = Number(ratio);
      if (Number.isFinite(r) && r >= 0.15 && r <= 0.85) setSplitRatioLocal(r);
      if (Array.isArray(activeTabs)) {
        setSplitTabs(activeTabs.map((v) => Number(v) || 0).filter((v) => v > 0));
      } else if (!sid) {
        setSplitTabs([]);
      }
      if (Array.isArray(groupTabs)) {
        setSplitGroupTabs(groupTabs.map((v) => Number(v) || 0).filter((v) => v > 0));
      } else if (!sid) {
        setSplitGroupTabs([]);
      }
      if (treeObj && typeof treeObj === 'object' && 'kind' in (treeObj as Record<string, unknown>)) {
        setSplitTreeLocal(treeObj as SplitNode);
      } else {
        setSplitTreeLocal(null);
      }
    });

    expose('__fynexo_set_devtools_state__', (open, side, ratio) => {
      setDevtoolsOpen(Boolean(open));
      const s = String(side || 'right').toLowerCase();
      setDevtoolsDockSide(s === 'bottom' ? 'bottom' : 'right');
      const r = Number(ratio);
      if (Number.isFinite(r) && r >= 0.2 && r <= 0.72) setDevtoolsRatioLocal(r);
    });

    expose('__fynexo_set_responsive_state__', (data) => {
      if (data && typeof data === 'object') {
        const d = data as Partial<ResponsiveState>;
        const net =
          d.network === 'fast4g' || d.network === 'slow3g' || d.network === 'offline'
            ? d.network
            : 'none';
        const cs = d.color_scheme === 'light' || d.color_scheme === 'dark' ? d.color_scheme : 'auto';
        setResponsiveStateLocal({
          active: Boolean(d.active),
          width: Math.max(240, Math.min(3840, Math.round(Number(d.width) || 390))),
          height: Math.max(240, Math.min(2160, Math.round(Number(d.height) || 844))),
          dpr: Number.isFinite(Number(d.dpr)) ? Math.max(1, Math.min(3, Number(d.dpr))) : 2,
          mobile: d.mobile !== undefined ? Boolean(d.mobile) : true,
          zoom: Number.isFinite(Number(d.zoom)) ? Math.max(0, Math.min(2, Number(d.zoom))) : 0,
          preset: typeof d.preset === 'string' && d.preset ? d.preset : 'responsive',
          network: net,
          color_scheme: cs,
          dual_view: Boolean(d.dual_view),
        });
      }
    });

    expose('__fynexo_set_app_mode__', (data) => {
      if (data && typeof data === 'object') {
        const d = data as Partial<WebAppItem>;
        if (d.id && d.url) {
          setAppMode({
            id: String(d.id),
            name: String(d.name || d.url),
            url: String(d.url),
            origin: String(d.origin || ''),
            icon_path: d.icon_path ? String(d.icon_path) : undefined,
            created_at: Number(d.created_at) || 0,
          });
          lastLayoutJsonRef.current = '';
          requestLayoutSync();
          return;
        }
      }
      setAppMode(null);
      lastLayoutJsonRef.current = '';
      requestLayoutSync();
    });

    expose('__fynexo_set_window_pin__', (pinned, opacity) => {
      setAlwaysOnTop(Boolean(pinned));
      const op = Number(opacity);
      if (Number.isFinite(op) && op >= 0.45 && op <= 1.0) {
        setWindowOpacity(op);
      }
    });

    expose('__fynexo_set_link_peek__', (url) => {
      setLinkPeekUrl(typeof url === 'string' && url.trim() ? url.trim() : null);
    });

    expose('__fynexo_set_auto_reload__', (mapObj) => {
      if (mapObj && typeof mapObj === 'object') {
        const next: Record<number, number> = {};
        for (const [k, v] of Object.entries(mapObj as Record<string, unknown>)) {
          const id = Number(k);
          const secs = Number(v);
          if (id > 0 && secs > 0) next[id] = secs;
        }
        setAutoReloadMap(next);
      } else {
        setAutoReloadMap({});
      }
    });

    expose('__fynexo_on_search_suggestions__', (data) => {
      if (data && typeof data === 'object') {
        const d = data as { req_id?: number; suggestions?: string[]; items?: string[] };
        const list = Array.isArray(d.suggestions)
          ? d.suggestions
          : Array.isArray(d.items)
            ? d.items
            : [];
        setRemoteSuggestions({ reqId: Number(d.req_id) || 0, items: list });
      }
    });

    expose('__fynexo_on_resource_stats__', (stats) => {
      if (stats && typeof stats === 'object') setPerfStats(stats as HudPerfStats);
    });

    expose('__fynexo_on_tls_cert__', (info) => {
      if (info && typeof info === 'object') {
        const cert = info as TlsCertInfo;
        if (!activeTabUrlRef.current || cert.url === activeTabUrlRef.current) {
          setTlsCert(cert);
        }
      }
    });

    expose('__fynexo_on_lan_ip__', (ip) => {
      setLanIp(typeof ip === 'string' && ip.trim() ? ip.trim() : null);
    });

    expose('__fynexo_on_tab_preview__', (data) => {
      if (data && typeof data === 'object') {
        const info = data as TabPreviewInfo;
        const tid = Number(info.tab_id);
        if (!tid) return;
        const order = tabPreviewOrderRef.current.filter((id) => id !== tid);
        order.push(tid);
        const evicted: number[] = [];
        while (order.length > 12) {
          const old = order.shift();
          if (old !== undefined) evicted.push(old);
        }
        tabPreviewOrderRef.current = order;
        setTabPreviews((prev) => {
          const existing = prev[tid];
          const next: Record<number, TabPreviewInfo> = {
            ...prev,
            [tid]: {
              ...existing,
              ...info,
              tab_id: tid,
              image_data_url:
                info.image_data_url !== undefined && info.image_data_url !== null
                  ? info.image_data_url
                  : existing?.image_data_url ?? null,
            },
          };
          for (const oldId of evicted) {
            delete next[oldId];
          }
          return next;
        });
      }
    });

    expose('__fynexo_on_page_context_menu__', (data) => {
      if (data && typeof data === 'object') {
        const d = data as Partial<PageContextMenuState>;
        setActivePopover(null);
        setActiveModal(null);
        setTabCtxMenu(null);
        setBmCtxMenu(null);
        setBmFolderCtxMenu(null);
        setBmBarCtxMenu(null);
        setHoverCard(null);
        setOmniboxFocused(false);
        setPageCtxMenu({
          tab_id: Number(d.tab_id) || 0,
          x: Number(d.x) || 40,
          y: Number(d.y) || 80,
          kind: String(d.kind || 'page'),
          is_editable: Boolean(d.is_editable),
          link_uri: String(d.link_uri || ''),
          link_text: String(d.link_text || ''),
          source_uri: String(d.source_uri || ''),
          selection_text: String(d.selection_text || ''),
          page_uri: String(d.page_uri || ''),
        });
      }
    });

    expose('__fynexo_on_site_cookies__', (data) => {
      if (Array.isArray(data)) {
        setSiteCookies(data as SiteCookieItem[]);
      } else if (data && typeof data === 'object' && Array.isArray((data as { cookies?: unknown[] }).cookies)) {
        setSiteCookies((data as { cookies: SiteCookieItem[] }).cookies);
      }
    });

    expose('__fynexo_set_page_blocked_hosts__', (data) => {
      if (data && typeof data === 'object') setPageBlocked(data as PageBlockedHostsData);
    });

    expose('__fynexo_set_page_meta__', (data) => {
      if (data && typeof data === 'object') setPageMeta(data as PageMetaData);
    });

    expose('__fynexo_vault_matches__', (data) => {
      if (data && typeof data === 'object') {
        const payload = data as VaultMatchPayload;
        const list = Array.isArray(payload.matches)
          ? payload.matches
          : Array.isArray(payload.entries)
            ? payload.entries
            : [];
        if (list.length > 0) {
          setVaultMatches({
            ...payload,
            host: payload.host || payload.origin,
            matches: list,
          });
        } else {
          setVaultMatches(null);
        }
      }
    });

    expose('__fynexo_vault_prompt_save__', (data) => {
      if (data && typeof data === 'object') setVaultSavePrompt(data as VaultSavePromptPayload);
    });

    expose('__fynexo_autofill_profiles__', (data) => {
      if (Array.isArray(data) && data.length > 0) {
        setAutofillProfiles(data as AutofillProfileSummary[]);
      } else {
        setAutofillProfiles(null);
      }
    });

    expose('__fynexo_on_windows_list__', (data) => {
      if (Array.isArray(data)) setOtherWindows(data as OtherWindowItem[]);
    });

    expose('__fynexo_popup_blocked__', (data) => {
      if (data && typeof data === 'object') setPopupBlocked(data as PopupBlockedPayload);
    });

    const handleRequestClose = () => {
      if (config.confirm_window_close !== false) {
        setActivePopover(null);
        setActiveModal('confirm_close');
      } else {
        hudIpc({ type: 'WINDOW_CLOSE' });
      }
    };

    expose('__fynexo_request_window_close__', handleRequestClose);

    expose('__fynexo_hud_action__', (rawAction) => {
      const action = String(rawAction || '').trim();
      switch (action) {
        case 'dismiss_overlays':
          dismissAllOverlays();
          break;
        case 'open_omnibox':
          focusOmnibox();
          break;
        case 'open_command_palette':
          setActivePopover(null);
          setActiveModal((m) => (m === 'command_palette' ? null : 'command_palette'));
          break;
        case 'open_tab_search':
          setActivePopover(null);
          setActiveModal((m) => (m === 'tab_search' ? null : 'tab_search'));
          break;
        case 'open_clear_data':
          setActivePopover(null);
          setActiveModal('clear_data');
          break;
        case 'open_history':
        case 'open_bookmarks':
        case 'toggle_downloads':
        case 'open_downloads': {
          const targetPopover: ActivePopover =
            action === 'open_history'
              ? 'history_hub'
              : action === 'open_bookmarks'
                ? 'bookmarks_hub'
                : 'downloads';
          const selector =
            targetPopover === 'downloads'
              ? '[data-fnx="downloads-btn"]'
              : `[data-fnx="hub-btn-${targetPopover}"]`;
          const anchorEl = document.querySelector<HTMLElement>(selector);
          if (anchorEl) {
            setPopoverAnchorRight(Math.round(anchorEl.getBoundingClientRect().right));
          }
          setActiveModal(null);
          setActivePopoverRaw((p) => {
            const next = p === targetPopover ? null : targetPopover;
            if (next !== null) {
              setTabCtxMenuRaw(null);
              setPageCtxMenuRaw(null);
              setBmCtxMenuRaw(null);
              setBmFolderCtxMenuRaw(null);
              setBmBarCtxMenuRaw(null);
              setHoverCard(null);
              setOmniboxFocusedRaw(false);
            }
            return next;
          });
          break;
        }
        case 'request_window_close':
          handleRequestClose();
          break;
        case 'save_workspace_prompt':
          setActivePopover(null);
          setActiveModal('save_workspace');
          break;
        case 'toggle_side_panel': {
          const spMode = String(config.side_panel_mode || 'on')
            .trim()
            .toLowerCase();
          if (spMode === 'off') break;
          setSideRailOpen((prevRail) => {
            if (prevRail) {
              setSidePanelOpen(false);
              return false;
            }
            return true;
          });
          break;
        }
        case 'toggle_split_view':
          hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
          break;
        case 'toggle_bookmark': {
          const url = activeTab?.url || '';
          const isInternal =
            !url ||
            url.startsWith('fynexo://') ||
            url.startsWith('http://fynexo.') ||
            url.startsWith('about:');
          if (isInternal) {
            showToast(
              zh ? '无法收藏内部页面' : 'Cannot bookmark internal pages',
            );
            break;
          }
          const normKey = normalizeUrlKey(url);
          const alreadySaved = (boot.bookmarks ?? []).some(
            (b) => normalizeUrlKey(b.url) === normKey,
          );
          const bmAnchor =
            document.querySelector<HTMLElement>('[data-fnx="bookmark-btn"]') ??
            document.querySelector<HTMLElement>('[data-fnx="omnibox"]');
          if (bmAnchor) {
            setPopoverAnchorRight(Math.round(bmAnchor.getBoundingClientRect().right));
          }
          if (!alreadySaved) {
            hudIpc({
              type: 'ADD_BOOKMARK',
              title: activeTab?.title || url,
              url,
              folder: '',
              silent: true,
            });
          }
          setActiveModal(null);
          setActivePopoverRaw((p) => {
            const next = p === 'bookmark' ? null : 'bookmark';
            if (next !== null) {
              setTabCtxMenuRaw(null);
              setPageCtxMenuRaw(null);
              setBmCtxMenuRaw(null);
              setBmFolderCtxMenuRaw(null);
              setBmBarCtxMenuRaw(null);
              setHoverCard(null);
              setOmniboxFocusedRaw(false);
            }
            return next;
          });
          break;
        }
        case 'toggle_bookmarks_bar': {
          const cur = String(styles.topbar?.bookmarks_bar || 'always').toLowerCase();
          const next = cur === 'hidden' || cur === 'never' ? 'always' : 'hidden';
          hudIpc({ type: 'PATCH_HUD_PREFS', bookmarks_bar: next });
          break;
        }
        case 'copy_url':
          if (activeTab?.url) {
            navigator.clipboard?.writeText(activeTab.url).catch(() => {});
            showToast(translate(zh, 'hud.hudcontext.copied_url'));
          }
          break;
        case 'capture_screenshot':
        case 'capture_full_screenshot':
          hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' });
          break;
        case 'toggle_reader':
        case 'reader_mode':
          hudIpc({ type: 'CONTENT_ACTION', action: 'toggle_reader' });
          break;
        case 'open_find':
        case 'find_in_page':
          openFindBar();
          break;
        case 'toggle_translate':
          hudIpc({ type: 'CONTENT_ACTION', action: 'toggle_translate' });
          break;
        case 'start_element_picker':
          hudIpc({ type: 'CONTENT_ACTION', action: 'start_element_picker' });
          break;
        case 'send_tab_to_cloud':
          if (activeTab?.url) {
            hudIpc({ type: 'SEND_TAB_TO_CLOUD', title: activeTab.title || activeTab.url, url: activeTab.url });
            showToast(translate(zh, 'hud.hudcontext.sent_tab_to_cloud_sync'));
          }
          break;
        case 'add_reading_list':
          if (activeTab?.url) {
            hudIpc({ type: 'ADD_READING_LIST', title: activeTab.title || activeTab.url, url: activeTab.url });
            showToast(translate(zh, 'hud.hudcontext.added_to_reading_list'));
          }
          break;
        case 'boss_key':
          hudIpc({ type: 'WINDOW_MINIMIZE' });
          break;
        case 'toggle_adblock':
          hudIpc({ type: 'PATCH_HUD_PREFS', adblock: config.adblock === false });
          break;
        case 'toggle_incognito':
          hudIpc({ type: 'NEW_WINDOW', incognito: true });
          break;
        case 'export_markdown':
          hudIpc({ type: 'CONTENT_ACTION', action: 'export_markdown' });
          break;
        case 'open_qr':
          setActivePopover(null);
          setActiveModal('qr_code');
          break;
        case 'toggle_preferences':
          hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
          break;
        case 'toggle_force_dark':
        case 'force_dark': {
          const next = !config.force_dark;
          hudIpc({ type: 'PATCH_HUD_PREFS', force_dark: next });
          showToast(next ? (translate(zh, 'hud.hudcontext.smart_force_dark_enabled')) : (translate(zh, 'hud.hudcontext.smart_force_dark_disabled')));
          break;
        }
        case 'fullscreen_peek':
          setFullscreenPeek(true);
          break;
        default:
          break;
      }
    });
  }, [
    activeTab,
    boot.bookmarks,
    config.adblock,
    config.confirm_window_close,
    config.force_dark,
    config.side_panel_mode,
    dismissAllOverlays,
    focusOmnibox,
    requestLayoutSync,
    showToast,
    styles.topbar?.bookmarks_bar,
    tabsState.tabs.length,
    zh,
  ]);

  // Fetch live preview & per-tab RAM whenever hovering a tab
  useEffect(() => {
    if (!hoverCard) return;
    hudIpc({ type: 'GET_TAB_PREVIEW', id: hoverCard.tab.id });
  }, [hoverCard]);

  // Fetch other open windows whenever tab context menu opens
  useEffect(() => {
    if (!tabCtxMenu) return;
    hudIpc({ type: 'LIST_WINDOWS' });
  }, [tabCtxMenu]);

  // Dismiss stale autofill profile prompt when switching tabs/URLs
  useEffect(() => {
    setAutofillProfiles(null);
  }, [tabsState.active_id, activeTab?.url]);

  // Signal Rust on initial boot so tabs & downloads sync immediately
  useEffect(() => {
    hudIpc({ type: 'BOOT_SYNC' });
    requestLayoutSync();
  }, [requestLayoutSync]);

  const value: HudContextValue = {
    boot,
    config,
    styles,
    tabsState,
    activeTab,
    activeMode,
    zh,
    canBack,
    canForward,
    isFullscreen,
    fullscreenPeek,
    setFullscreenPeek,
    progress,
    downloads,
    splitTabId,
    splitTabs,
    splitGroupTabs,
    splitTree,
    splitRatio,
    setSplitRatioLocal,
    setSplitTreeLocal,
    devtoolsOpen,
    devtoolsDockSide,
    devtoolsRatio,
    setDevtoolsRatioLocal,
    responsiveState,
    setResponsiveStateLocal,
    appMode,
    alwaysOnTop,
    windowOpacity,
    linkPeekUrl,
    autoReloadMap,
    pageBlocked,
    pageMeta,
    siteCookies,
    tlsCert,
    setTlsCert,
    lanIp,
    remoteSuggestions,
    perfStats,
    vaultMatches,
    clearVaultMatches: () => setVaultMatches(null),
    autofillProfiles,
    clearAutofillProfiles: () => setAutofillProfiles(null),
    otherWindows,
    vaultSavePrompt,
    clearVaultSavePrompt: () => setVaultSavePrompt(null),
    popupBlocked,
    clearPopupBlocked: () => setPopupBlocked(null),
    activePopover,
    setActivePopover,
    openFolderName,
    setOpenFolderName,
    folderAnchorX,
    setFolderAnchorX,
    popoverAnchorRight,
    setPopoverAnchorRight,
    activeModal,
    setActiveModal,
    sideRailOpen,
    setSideRailOpen,
    sidePanelOpen,
    setSidePanelOpen,
    sidePanelTab,
    setSidePanelTab,
    omniboxFocused,
    setOmniboxFocused,
    omniboxTriggerSeq,
    focusOmnibox,
    tabCtxMenu,
    setTabCtxMenu,
    pageCtxMenu,
    setPageCtxMenu,
    bmCtxMenu,
    setBmCtxMenu,
    bmFolderCtxMenu,
    setBmFolderCtxMenu,
    bmBarCtxMenu,
    setBmBarCtxMenu,
    bmModal,
    setBmModal,
    hoverCard,
    setHoverCard,
    hoverLinkUrl,
    findOpen,
    findResult,
    openFindBar,
    closeFindBar,
    selectedTabIds,
    setSelectedTabIds,
    clearTabSelection,
    completedDownloadToast,
    dismissCompletedDownload,
    tabPreviews,
    toast,
    showToast,
    pickScreenColor,
    dismissAllOverlays,
    requestLayoutSync,
    patchConfigOptimistic,
    patchTopbarOptimistic,
  };

  return <HudContext.Provider value={value}>{children}</HudContext.Provider>;
};
