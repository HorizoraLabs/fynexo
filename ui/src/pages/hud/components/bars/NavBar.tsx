import React, {
   useEffect,
   useLayoutEffect,
   useMemo,
   useRef,
   useState,
} from 'react';
import {
   AppWindow,
   Bookmark,
   ChevronDown,
   ChevronLeft,
   ChevronRight,
   ClipboardPaste,
   Copy,
   Download,
   Globe,
   History,
   KeyRound,
   Lock,
   MonitorSmartphone,
   MoreHorizontal,
   Music2,
   NotebookPen,
   PanelLeft,
   Plus,
   Puzzle,
   RotateCw,
   Scissors,
   Search,
   Shield,
   Smartphone,
   SquareSplitHorizontal,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   evalSafeMathExpr,
   fillQueryTemplate,
   formatDisplayAddress,
   formatHost,
   getBangs,
   normalizeUrlKey,
   resolveQuery,
} from '@/lib/ipc';
import UI_DEFAULTS from '@/lib/defaults.json';
import { hudIpc, resolveEffectiveZoom, useHud } from '../../HudContext';
import { HUD_Z } from '../../ui/shellMetrics';
import {
   hitTestViewportSplit4Way,
   syncViewportSplitPreview,
   type ViewportSplitHit,
} from '../../splitLayout';
import { translate } from '@/lib/i18n';
import { DropIndicator } from '../../ui/HudPrimitives';
import { MenuDivider, MenuRow, PopoverShell } from '../popovers/PopoverShared';
import { BTN_ACTIVE, ICON_CLASS, ICON_NAV, IconButton } from '../../ui/Button';
import { TabStrip } from './TabStrip';
import { TabTitleMarquee } from './TabTitleMarquee';

interface OmniSuggest {
   key: string;
   label: string;
   sub?: string;
   url?: string;
   kind: 'math' | 'bang' | 'bookmark' | 'history' | 'remote' | 'search';
   run: () => void;
}

const DEFAULT_TOOLBAR = UI_DEFAULTS.topbar.toolbar_items;

export const BrandLogoButton: React.FC<{ className?: string }> = ({
   className = '',
}) => {
   const {
      zh,
      activeModal,
      setActiveModal,
      setActivePopover,
      setOmniboxFocused,
   } = useHud();
   const dragCleanupRef = useRef<(() => void) | null>(null);

   useEffect(() => {
      return () => {
         dragCleanupRef.current?.();
      };
   }, []);

   const handleMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      dragCleanupRef.current?.();
      if (e.detail === 2) {
         setActivePopover(null);
         setActiveModal(null);
         hudIpc({ type: 'WINDOW_MAXIMIZE' });
         return;
      }
      const startX = e.clientX;
      const startY = e.clientY;
      let dragged = false;
      const cleanup = () => {
         window.removeEventListener('mousemove', onMove);
         window.removeEventListener('mouseup', onUp);
         dragCleanupRef.current = null;
      };
      const onMove = (ev: MouseEvent) => {
         if (Math.hypot(ev.clientX - startX, ev.clientY - startY) >= 5) {
            dragged = true;
            cleanup();
            setActivePopover(null);
            setActiveModal(null);
            hudIpc({ type: 'WINDOW_DRAG' });
         }
      };
      const wasOpen = activeModal === 'command_palette';
      const onUp = () => {
         cleanup();
         if (!dragged) {
            setOmniboxFocused(false);
            setActiveModal(wasOpen ? null : 'command_palette');
         }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      dragCleanupRef.current = cleanup;
   };

   return (
      <button
         type="button"
         data-fnx="brand-menu-btn"
         aria-haspopup="dialog"
         aria-expanded={activeModal === 'command_palette'}
         onMouseDown={handleMouseDown}
         onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
               e.preventDefault();
               setOmniboxFocused(false);
               setActiveModal(
                  activeModal === 'command_palette' ? null : 'command_palette',
               );
            }
         }}
         title={translate(zh, 'hud.brand.drag_or_click_hint')}
         className={`inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
            activeModal === 'command_palette'
               ? `border-(--fnx-hairline-hover) ${BTN_ACTIVE}`
               : 'border-transparent text-(--fnx-fg) hover:bg-(--fnx-hover)'
         } ${className}`}
      >
         <BrandMark size={15} />
      </button>
   );
};

export const NavBar: React.FC<{
   showVertToggle?: boolean;
   vertHidden?: boolean;
   onToggleVertHidden?: () => void;
   inlineTabs?: boolean;
   dualRow?: boolean;
   viewportWidth?: number;
}> = ({
   showVertToggle = false,
   vertHidden = false,
   onToggleVertHidden,
   inlineTabs = false,
   dualRow = false,
   viewportWidth = 1280,
}) => {
   const {
      boot,
      config,
      styles,
      tabsState,
      activeTab,
      activeMode,
      zh,
      canBack,
      canForward,
      progress,
      downloads,
      remoteSuggestions,
      setTlsCert,
      activePopover,
      setActivePopover,
      setFolderAnchorX,
      setPopoverAnchorRight,
      setActiveModal,
      setTabCtxMenu,
      splitTabId,
      splitTabs,
      splitTree,
      devtoolsOpen,
      devtoolsDockSide,
      devtoolsRatio,
      responsiveState,
      omniboxFocused,
      setOmniboxFocused,
      omniboxTriggerSeq,
      showToast,
      requestLayoutSync,
      patchTopbarOptimistic,
   } = useHud();

   const [draft, setDraft] = useState('');
   const [selIdx, setSelIdx] = useState(-1);
   const [activeSiteSearch, setActiveSiteSearch] = useState<{
      name: string;
      urlTemplate: string;
   } | null>(null);
   const [omniboxCtx, setOmniboxCtx] = useState<{
      x: number;
      y: number;
      clipText: string;
   } | null>(null);
   const [dragToolKey, setDragToolKey] = useState<string | null>(null);
   const [toolDropTarget, setToolDropTarget] = useState<{
      key: string;
      edge: 'before' | 'after';
   } | null>(null);
   const inputRef = useRef<HTMLInputElement | null>(null);
   const tabDraftsRef = useRef<Map<number, string>>(new Map());
   const pasteAndGoPendingRef = useRef(false);
   const toolbarGroupRef = useRef<HTMLDivElement | null>(null);
   const toolDraggedRef = useRef(false);
   const toolDragCleanupRef = useRef<(() => void) | null>(null);
   const reqSeqRef = useRef(0);
   const longPressTimerRef = useRef<number | null>(null);
   const longPressFiredRef = useRef(false);
   const compactDragCleanupRef = useRef<(() => void) | null>(null);
   const compactViewportDropRef = useRef<ViewportSplitHit | null>(null);

   // Prune saved omnibox drafts for closed tabs
   useEffect(() => {
      const liveIds = new Set(tabsState.tabs.map((t) => t.id));
      for (const tid of tabDraftsRef.current.keys()) {
         if (!liveIds.has(tid)) tabDraftsRef.current.delete(tid);
      }
   }, [tabsState.tabs]);

   useEffect(() => {
      if (!omniboxCtx) return;
      requestLayoutSync();
      const closeCtx = () => setOmniboxCtx(null);
      const onKey = (e: KeyboardEvent) => {
         if (e.key === 'Escape') closeCtx();
      };
      window.addEventListener('mousedown', closeCtx);
      window.addEventListener('keydown', onKey);
      return () => {
         window.removeEventListener('mousedown', closeCtx);
         window.removeEventListener('keydown', onKey);
         requestLayoutSync();
      };
   }, [omniboxCtx, requestLayoutSync]);

   useEffect(() => {
      return () => {
         if (longPressTimerRef.current) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
         }
         compactDragCleanupRef.current?.();
         compactDragCleanupRef.current = null;
         toolDragCleanupRef.current?.();
         toolDragCleanupRef.current = null;
      };
   }, []);

   // In single-row mode, collapse overflow tabs to "[Active Tab] + [N v]" before inline tabs clip
   const tabMinWidthPx = Math.max(
      88,
      Number.parseFloat(
         String(
            (styles.tabs as Record<string, unknown> | undefined)?.min_width ||
               UI_DEFAULTS.tabs.min_width,
         ),
      ) || 128,
   );
   const estOmniboxPx = Math.min(360, Math.max(210, viewportWidth * 0.26));
   const availInlineTabPx = viewportWidth - (520 + estOmniboxPx);
   const maxInlineTabs = Math.min(
      3,
      Math.max(1, Math.floor(availInlineTabPx / (tabMinWidthPx + 10))),
   );
   const compactTabs =
      inlineTabs &&
      (viewportWidth < 1020 || tabsState.tabs.length > maxInlineTabs);
   const narrowToolbar = inlineTabs && viewportWidth < 900;

   const siteSearchTriggers = useMemo(() => {
      const list: Array<{ keys: string[]; name: string; urlTemplate: string }> =
         [
            {
               keys: ['github', 'github.com', 'gh'],
               name: 'GitHub',
               urlTemplate: 'https://github.com/search?q={query}',
            },
            {
               keys: ['youtube', 'youtube.com', 'yt'],
               name: 'YouTube',
               urlTemplate:
                  'https://www.youtube.com/results?search_query={query}',
            },
            {
               keys: ['bilibili', 'bilibili.com', 'bili'],
               name: 'Bilibili',
               urlTemplate: 'https://search.bilibili.com/all?keyword={query}',
            },
            {
               keys: ['wikipedia', 'wikipedia.org', 'wiki'],
               name: 'Wikipedia',
               urlTemplate:
                  'https://en.wikipedia.org/wiki/Special:Search?search={query}',
            },
            {
               keys: ['mdn', 'developer.mozilla.org'],
               name: 'MDN',
               urlTemplate:
                  'https://developer.mozilla.org/en-US/search?q={query}',
            },
            {
               keys: ['npm', 'npmjs.com'],
               name: 'npm',
               urlTemplate: 'https://www.npmjs.com/search?q={query}',
            },
            {
               keys: ['crates', 'crates.io'],
               name: 'crates.io',
               urlTemplate: 'https://crates.io/search?q={query}',
            },
            {
               keys: ['reddit', 'reddit.com'],
               name: 'Reddit',
               urlTemplate: 'https://www.reddit.com/search/?q={query}',
            },
            {
               keys: ['zhihu', 'zhihu.com'],
               name: 'Zhihu',
               urlTemplate:
                  'https://www.zhihu.com/search?type=content&q={query}',
            },
         ];
      for (const eng of config.search_engines ?? []) {
         if (eng.url && eng.name) {
            const idKey = eng.id.toLowerCase();
            const nameKey = eng.name.toLowerCase();
            if (!list.some((x) => x.keys.includes(idKey))) {
               list.push({
                  keys: [idKey, nameKey],
                  name: eng.name,
                  urlTemplate: eng.url,
               });
            }
         }
      }
      for (const b of getBangs(config)) {
         const clean = b.trigger.replace(/^!/, '').toLowerCase();
         if (clean && b.url && !list.some((x) => x.keys.includes(clean))) {
            list.push({
               keys: [clean, b.name.toLowerCase()],
               name: b.name,
               urlTemplate: b.url,
            });
         }
      }
      return list;
   }, [config]);

   const matchedSiteSearch = useMemo(() => {
      if (!omniboxFocused || activeSiteSearch) return null;
      const raw = draft.trim().toLowerCase();
      if (
         !raw ||
         raw.includes(' ') ||
         raw.startsWith('!') ||
         raw.startsWith('http')
      ) {
         return null;
      }
      const clean = raw.replace(/^www\./, '').replace(/\/+$/, '');
      for (const item of siteSearchTriggers) {
         if (item.keys.some((k) => k === clean)) {
            return { name: item.name, urlTemplate: item.urlTemplate };
         }
      }
      return null;
   }, [omniboxFocused, activeSiteSearch, draft, siteSearchTriggers]);

   const mediaTabs = useMemo(
      () => tabsState.tabs.filter((t) => Boolean(t.playing_audio || t.muted)),
      [tabsState.tabs],
   );
   const hasUnmutedAudio = useMemo(
      () => mediaTabs.some((t) => Boolean(t.playing_audio && !t.muted)),
      [mediaTabs],
   );

   const curUrl = activeTab?.url || '';
   const isInternal = curUrl.startsWith('fynexo://');
   const isHttps = curUrl.startsWith('https://');
   const isNewTab = curUrl === 'fynexo://newtab' || curUrl === '';
   const installedWebApp = useMemo(() => {
      if (!curUrl || !/^https?:\/\//i.test(curUrl)) return null;
      try {
         const origin = new URL(curUrl).origin.toLowerCase();
         return (
            (boot.web_apps ?? []).find(
               (a) => a.origin.toLowerCase() === origin,
            ) ?? null
         );
      } catch {
         return null;
      }
   }, [boot.web_apps, curUrl]);
   const isLoopbackDev = useMemo(() => {
      if (!/^https?:\/\//i.test(curUrl)) return false;
      try {
         const h = new URL(curUrl).hostname.toLowerCase();
         return (
            h === 'localhost' ||
            h === '127.0.0.1' ||
            h === '0.0.0.0' ||
            h === '[::1]' ||
            h === '::1' ||
            h.endsWith('.localhost')
         );
      } catch {
         return false;
      }
   }, [curUrl]);

   const bookmarks = boot.bookmarks ?? [];
   const history = boot.history ?? [];
   const isBookmarked = useMemo(() => {
      if (!curUrl || isInternal) return false;
      const curKey = normalizeUrlKey(curUrl);
      return Boolean(
         curKey && bookmarks.some((b) => normalizeUrlKey(b.url) === curKey),
      );
   }, [bookmarks, curUrl, isInternal]);

   // Sync input display when focus is triggered externally (Ctrl+L)
   useEffect(() => {
      if (omniboxTriggerSeq > 0) {
         setActiveSiteSearch(null);
         const savedDraft = activeTab?.id
            ? tabDraftsRef.current.get(activeTab.id)
            : undefined;
         setDraft(savedDraft !== undefined ? savedDraft : isNewTab ? '' : curUrl);
         setSelIdx(-1);
         requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
         });
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [omniboxTriggerSeq]);

   // Debounced remote suggestions fetch
   const activeEngine = currentEngineObj(config);
   useEffect(() => {
      const raw = draft.trim();
      if (
         !omniboxFocused ||
         activeSiteSearch !== null ||
         raw.length < 2 ||
         config.incognito ||
         config.search_suggestions_enabled === false ||
         raw.startsWith('!') ||
         raw.startsWith('>') ||
         /^https?:\/\//i.test(raw) ||
         evalSafeMathExpr(raw)
      ) {
         return;
      }
      const t = window.setTimeout(() => {
         const reqId = ++reqSeqRef.current;
         hudIpc({
            type: 'FETCH_SEARCH_SUGGESTIONS',
            req_id: reqId,
            engine: activeEngine.id,
            query: raw,
            source: 'hud',
         });
      }, 150);
      return () => window.clearTimeout(t);
   }, [
      draft,
      omniboxFocused,
      activeSiteSearch,
      config.incognito,
      config.search_suggestions_enabled,
      activeEngine.id,
   ]);

   const navigate = (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;
      if (activeTab?.id) tabDraftsRef.current.delete(activeTab.id);
      setOmniboxFocused(false);
      inputRef.current?.blur();
      if (trimmed.startsWith('fynexo://')) {
         hudIpc({ type: 'NAVIGATE', url: trimmed });
         return;
      }
      if (!/^https?:\/\//i.test(trimmed) && !trimmed.includes('.')) {
         hudIpc({
            type: 'RECORD_SEARCH',
            query: trimmed,
            incognito: Boolean(config.incognito),
         });
      }
      const url = resolveQuery(trimmed, config, activeEngine.id);
      if (url) hudIpc({ type: 'NAVIGATE', url });
   };

   const suggestions = useMemo<OmniSuggest[]>(() => {
      if (!omniboxFocused || activeSiteSearch !== null) return [];
      const raw = draft.trim();
      const q = raw.toLowerCase();
      const out: OmniSuggest[] = [];

      if (!raw) {
         for (const b of bookmarks.slice(0, 5)) {
            out.push({
               key: `bm_${b.url}`,
               label: b.title || b.url,
               sub: b.url,
               url: b.url,
               kind: 'bookmark',
               run: () => navigate(b.url),
            });
         }
         return out;
      }

      const mathRes = evalSafeMathExpr(raw);
      if (mathRes !== null) {
         out.push({
            key: 'math',
            label: `= ${mathRes.text}`,
            sub: translate(zh, 'hud.nav.click_to_copy_result'),
            kind: 'math',
            run: () => {
               navigator.clipboard?.writeText(mathRes.text).catch(() => {});
               showToast(translate(zh, 'hud.nav.copied', { v0: mathRes.text }));
               setOmniboxFocused(false);
            },
         });
      }

      if (raw.startsWith(':')) {
         if (/^:\d{2,5}(?:[/?#].*)?$/.test(raw)) {
            const targetUrl = `http://localhost${raw}`;
            out.push({
               key: `localport_${raw}`,
               label: targetUrl,
               sub: translate(zh, 'hud.nav.localhost_port_shortcut'),
               url: targetUrl,
               kind: 'bookmark',
               run: () => navigate(targetUrl),
            });
         } else if (raw === ':') {
            const seenPorts = new Set<string>();
            for (const h of history) {
               if (seenPorts.size >= 4) break;
               try {
                  const u = new URL(h.url);
                  if (
                     (u.hostname === 'localhost' ||
                        u.hostname === '127.0.0.1') &&
                     u.port &&
                     !seenPorts.has(u.port)
                  ) {
                     seenPorts.add(u.port);
                     const portUrl = `${u.protocol}//localhost:${u.port}`;
                     out.push({
                        key: `localhist_${u.port}`,
                        label: `:${u.port}  ${h.title || portUrl}`,
                        sub: portUrl,
                        url: portUrl,
                        kind: 'history',
                        run: () => navigate(portUrl),
                     });
                  }
               } catch {
                  // ignore
               }
            }
            for (const p of ['5173', '3000', '8080', '8000']) {
               if (out.length >= 6 || seenPorts.has(p)) continue;
               const portUrl = `http://localhost:${p}`;
               out.push({
                  key: `localdef_${p}`,
                  label: `:${p}  →  ${portUrl}`,
                  sub: translate(zh, 'hud.nav.localhost_port_shortcut'),
                  url: portUrl,
                  kind: 'bookmark',
                  run: () => navigate(portUrl),
               });
            }
         }
      }

      if (raw.startsWith('!')) {
         for (const b of getBangs(config)) {
            if (
               b.trigger.toLowerCase().startsWith(q) ||
               b.name.toLowerCase().includes(q.slice(1))
            ) {
               out.push({
                  key: `bang_${b.trigger}`,
                  label: `${b.trigger}  ${b.name}`,
                  sub: b.url,
                  kind: 'bang',
                  run: () => {
                     setDraft(`${b.trigger} `);
                     inputRef.current?.focus();
                  },
               });
            }
         }
      }

      for (const b of bookmarks) {
         if (out.length >= 8) break;
         if (
            b.title.toLowerCase().includes(q) ||
            b.url.toLowerCase().includes(q)
         ) {
            out.push({
               key: `bm_${b.url}`,
               label: b.title || b.url,
               sub: b.url,
               url: b.url,
               kind: 'bookmark',
               run: () => navigate(b.url),
            });
         }
      }

      for (const h of history) {
         if (out.length >= 8) break;
         if (out.some((x) => x.url === h.url)) continue;
         if (
            h.title.toLowerCase().includes(q) ||
            h.url.toLowerCase().includes(q)
         ) {
            out.push({
               key: `h_${h.url}`,
               label: h.title || h.url,
               sub: h.url,
               url: h.url,
               kind: 'history',
               run: () => navigate(h.url),
            });
         }
      }

      if (remoteSuggestions.reqId === reqSeqRef.current) {
         for (const item of remoteSuggestions.items) {
            if (out.length >= 9) break;
            out.push({
               key: `rem_${item}`,
               label: item,
               sub: activeEngine.name,
               kind: 'remote',
               run: () => navigate(item),
            });
         }
      }

      return out;
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [
      omniboxFocused,
      activeSiteSearch,
      draft,
      bookmarks,
      history,
      remoteSuggestions,
      config,
      activeEngine.name,
      zh,
   ]);

   const topbarStyle = (styles.topbar ?? {}) as Record<string, unknown>;
   const tabStyle = (styles.tabs ?? {}) as Record<string, unknown>;
   const addrStyle = (styles.address_bar ?? {}) as Record<string, unknown>;
   const tabHeight = String(tabStyle.height || UI_DEFAULTS.tabs.height);
   const showCopyBtn = Boolean(topbarStyle.show_copy_btn);
   const showStarBtn = topbarStyle.show_star_btn !== false;
   const showShieldBtn = topbarStyle.show_shield_btn !== false;
   const rawToolbarItems: string[] = Array.isArray(topbarStyle.toolbar_items)
      ? (topbarStyle.toolbar_items as string[])
      : DEFAULT_TOOLBAR;
   const toolbarItems: string[] = rawToolbarItems.filter(
      (k) => k !== 'sidepanel' && k !== 'downloads',
   );

   const startToolbarItemDrag = (
      key: string,
      e: React.PointerEvent<HTMLElement>,
   ) => {
      if (e.button !== 0 || toolbarItems.length < 2) return;
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;
      let latestTarget: { key: string; edge: 'before' | 'after' } | null = null;

      const computeDrop = (clientX: number) => {
         const container = toolbarGroupRef.current;
         if (!container) return null;
         const nodes = Array.from(
            container.querySelectorAll<HTMLElement>('[data-toolbar-key]'),
         );
         if (nodes.length === 0) return null;
         let best: {
            key: string;
            edge: 'before' | 'after';
            dist: number;
         } | null = null;
         for (const node of nodes) {
            const k = node.dataset.toolbarKey;
            if (!k) continue;
            const rect = node.getBoundingClientRect();
            const mid = rect.left + rect.width / 2;
            const dist = Math.abs(clientX - mid);
            const edge: 'before' | 'after' = clientX < mid ? 'before' : 'after';
            if (!best || dist < best.dist) {
               best = { key: k, edge, dist };
            }
         }
         if (!best || best.key === key) return null;
         return { key: best.key, edge: best.edge };
      };

      const onMove = (ev: PointerEvent) => {
         if (!moved) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
               return;
            }
            moved = true;
            toolDraggedRef.current = true;
            setActivePopover(null);
            setDragToolKey(key);
         }
         latestTarget = computeDrop(ev.clientX);
         setToolDropTarget(latestTarget);
      };

      const finish = (commit: boolean) => {
         window.removeEventListener('pointermove', onMove);
         window.removeEventListener('pointerup', onUp);
         window.removeEventListener('pointercancel', onCancel);
         toolDragCleanupRef.current = null;
         setDragToolKey(null);
         setToolDropTarget(null);
         if (commit && moved && latestTarget) {
            const filtered = toolbarItems.filter((k) => k !== key);
            const idx = filtered.indexOf(latestTarget.key);
            if (idx >= 0) {
               const insertAt = latestTarget.edge === 'after' ? idx + 1 : idx;
               filtered.splice(insertAt, 0, key);
               if (filtered.join(',') !== toolbarItems.join(',')) {
                  patchTopbarOptimistic({ toolbar_items: filtered });
                  hudIpc({ type: 'PATCH_HUD_PREFS', toolbar_items: filtered });
               }
            }
         }
         if (moved) {
            window.setTimeout(() => {
               toolDraggedRef.current = false;
            }, 0);
         }
      };

      const onUp = () => finish(true);
      const onCancel = () => finish(false);

      toolDragCleanupRef.current?.();
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      toolDragCleanupRef.current = () => finish(false);
   };

   const activeDls = downloads.filter((d) => d.status === 'downloading');
   const activeDlCount = activeDls.length;
   const dlKnownTotal = activeDls.reduce(
      (acc, d) =>
         acc + (d.total_bytes && d.total_bytes > 0 ? d.total_bytes : 0),
      0,
   );
   const dlKnownRecv = activeDls.reduce(
      (acc, d) =>
         acc + (d.total_bytes && d.total_bytes > 0 ? d.bytes_received || 0 : 0),
      0,
   );
   const dlProgress =
      dlKnownTotal > 0
         ? Math.max(0.04, Math.min(1, dlKnownRecv / dlKnownTotal))
         : null;
   const showEphemeralDownloads =
      activePopover === 'downloads' || activeDlCount > 0;
   const ephemeralHub: null | {
      kind: 'history_hub' | 'bookmarks_hub' | 'notes_hub';
      label: string;
      icon: React.ReactNode;
   } =
      activePopover === 'history_hub'
         ? {
              kind: 'history_hub',
              label: translate(zh, 'hud.popovers.history'),
              icon: <History className={ICON_CLASS} />,
           }
         : activePopover === 'bookmarks_hub'
           ? {
                kind: 'bookmarks_hub',
                label: translate(zh, 'hud.popovers.bookmarks_reading'),
                icon: <Bookmark className={ICON_CLASS} />,
             }
           : activePopover === 'notes_hub'
             ? {
                  kind: 'notes_hub',
                  label: translate(zh, 'hud.side.notes'),
                  icon: <NotebookPen className={ICON_CLASS} />,
               }
             : null;

   // Synchronously anchor hub dropdowns to their newly-mounted (or pinned) toolbar icon before paint
   useLayoutEffect(() => {
      if (
         activePopover !== 'downloads' &&
         activePopover !== 'history_hub' &&
         activePopover !== 'bookmarks_hub' &&
         activePopover !== 'notes_hub'
      ) {
         return;
      }
      const selector =
         activePopover === 'downloads'
            ? '[data-fnx="downloads-btn"]'
            : `[data-fnx="hub-btn-${activePopover}"]`;
      const btn = document.querySelector<HTMLElement>(selector);
      if (btn) {
         setPopoverAnchorRight(Math.round(btn.getBoundingClientRect().right));
      }
   }, [activePopover, showEphemeralDownloads, setPopoverAnchorRight]);
   const zoomInfo = useMemo(
      () => resolveEffectiveZoom(config, curUrl),
      [config, curUrl],
   );
   const isLoading = progress.active && progress.pct < 100;
   const curHostLower = formatHost(curUrl).toLowerCase();
   const isSiteTrusted =
      !isInternal &&
      curHostLower.length > 0 &&
      (boot.adblock_whitelist ?? []).some(
         (d) => d.toLowerCase() === curHostLower,
      );
   const shieldRunning = config.adblock !== false && !isSiteTrusted;
   const pinnedChromeExts = (boot.chrome_extensions ?? []).filter(
      (e) => e.enabled && e.pinned,
   );
   const dockBottom =
      String(topbarStyle.dock_position || 'top').toLowerCase() === 'bottom';

   const displayAddress = useMemo(() => {
      if (isNewTab) return '';
      if (config.show_full_url || isInternal) return curUrl;
      return formatDisplayAddress(curUrl) || curUrl;
   }, [curUrl, isNewTab, isInternal, config.show_full_url]);

   useEffect(() => {
      if (activePopover === 'shield') {
         hudIpc({ type: 'GET_PAGE_BLOCKED_HOSTS', host: formatHost(curUrl) });
      } else if (activePopover === 'site_info') {
         setTlsCert(null);
         if (curUrl && !isInternal) {
            hudIpc({ type: 'GET_SITE_COOKIES', uri: curUrl });
            if (curUrl.startsWith('https://')) {
               hudIpc({ type: 'GET_TLS_CERT', url: curUrl });
            }
         }
      }
   }, [activePopover, curUrl, isInternal, setTlsCert]);

   const setPopoverAnchorFromEl = (anchorEl?: HTMLElement | null) => {
      if (!anchorEl) return;
      const rect = anchorEl.getBoundingClientRect();
      setFolderAnchorX(Math.round(rect.left));
      setPopoverAnchorRight(Math.round(rect.right));
   };

   const togglePopover = (
      p: typeof activePopover,
      anchorEl?: HTMLElement | null,
   ) => {
      setOmniboxFocused(false);
      setPopoverAnchorFromEl(anchorEl);
      setActivePopover(activePopover === p ? null : p);
   };

   const startNavLongPress = (
      dir: 'nav_back' | 'nav_forward' | 'reload_menu',
      enabled: boolean,
      anchorEl?: HTMLElement | null,
   ) => {
      if (!enabled) return;
      longPressFiredRef.current = false;
      if (longPressTimerRef.current)
         window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = window.setTimeout(() => {
         longPressFiredRef.current = true;
         setOmniboxFocused(false);
         setPopoverAnchorFromEl(anchorEl);
         setActivePopover(dir);
      }, 400);
   };

   const cancelNavLongPress = (resetFired = false) => {
      if (longPressTimerRef.current) {
         window.clearTimeout(longPressTimerRef.current);
         longPressTimerRef.current = null;
      }
      if (resetFired) {
         longPressFiredRef.current = false;
      }
   };

   const navHeight = String(
      topbarStyle.height || (dualRow ? '34px' : UI_DEFAULTS.topbar.height),
   );
   const addressBarHeight = String(
      addrStyle.height || (dualRow ? '28px' : UI_DEFAULTS.address_bar.height),
   );
   const pillH = dualRow ? 'h-6' : 'h-7';

   return (
      <div
         data-fnx="navbar"
         className={`relative flex w-full items-center gap-2 px-2`}
         style={{
            height: navHeight,
         }}
      >
         {/* Left Nav Buttons (+ Brand Pill in Single-Row / Vertical; in Dual-Row it sits top-left in Row 1) */}
         <div
            className={`flex shrink-0 items-center ${dualRow ? 'mr-1 gap-0.5' : 'mr-2 gap-1'}`}
         >
            {!dualRow && <BrandLogoButton />}
            {showVertToggle && onToggleVertHidden && (
               <IconButton
                  active={vertHidden}
                  onClick={onToggleVertHidden}
                  title={
                     vertHidden
                        ? translate(zh, 'hud.nav.show_sidebar')
                        : translate(zh, 'hud.nav.hide_sidebar')
                  }
               >
                  <PanelLeft className={ICON_CLASS} />
               </IconButton>
            )}
            <IconButton
               disabled={!canBack}
               onPointerDown={(e) => {
                  if (e.button === 0)
                     startNavLongPress('nav_back', canBack, e.currentTarget);
               }}
               onPointerUp={() => cancelNavLongPress(false)}
               onPointerLeave={() => cancelNavLongPress(true)}
               onPointerCancel={() => cancelNavLongPress(true)}
               onContextMenu={(e) => {
                  e.preventDefault();
                  cancelNavLongPress(true);
                  if (canBack) togglePopover('nav_back', e.currentTarget);
               }}
               onClick={(e) => {
                  if (e.detail !== 0 && longPressFiredRef.current) {
                     longPressFiredRef.current = false;
                     return;
                  }
                  longPressFiredRef.current = false;
                  hudIpc({ type: 'GO_BACK' });
               }}
               title={translate(zh, 'hud.nav.back_alt_left')}
            >
               <ChevronLeft className={ICON_NAV} />
            </IconButton>
            {(!narrowToolbar || canForward) && (
               <IconButton
                  disabled={!canForward}
                  onPointerDown={(e) => {
                     if (e.button === 0)
                        startNavLongPress(
                           'nav_forward',
                           canForward,
                           e.currentTarget,
                        );
                  }}
                  onPointerUp={() => cancelNavLongPress(false)}
                  onPointerLeave={() => cancelNavLongPress(true)}
                  onPointerCancel={() => cancelNavLongPress(true)}
                  onContextMenu={(e) => {
                     e.preventDefault();
                     cancelNavLongPress(true);
                     if (canForward)
                        togglePopover('nav_forward', e.currentTarget);
                  }}
                  onClick={(e) => {
                     if (e.detail !== 0 && longPressFiredRef.current) {
                        longPressFiredRef.current = false;
                        return;
                     }
                     longPressFiredRef.current = false;
                     hudIpc({ type: 'GO_FORWARD' });
                  }}
                  title={translate(zh, 'hud.nav.forward_alt_right')}
               >
                  <ChevronRight className={ICON_NAV} />
               </IconButton>
            )}
            <IconButton
               onPointerDown={(e) => {
                  if (e.button === 0 && !isLoading)
                     startNavLongPress('reload_menu', true, e.currentTarget);
               }}
               onPointerUp={() => cancelNavLongPress(false)}
               onPointerLeave={() => cancelNavLongPress(true)}
               onPointerCancel={() => cancelNavLongPress(true)}
               onContextMenu={(e) => {
                  e.preventDefault();
                  cancelNavLongPress(true);
                  if (!isLoading) togglePopover('reload_menu', e.currentTarget);
               }}
               onClick={(e) => {
                  if (e.detail !== 0 && longPressFiredRef.current) {
                     longPressFiredRef.current = false;
                     return;
                  }
                  longPressFiredRef.current = false;
                  if (isLoading) {
                     hudIpc({ type: 'STOP_LOADING' });
                  } else if (e.shiftKey) {
                     hudIpc({ type: 'HARD_RELOAD', clear_site_data: false });
                  } else {
                     hudIpc({ type: 'RELOAD' });
                  }
               }}
               title={
                  isLoading
                     ? translate(zh, 'hud.nav.stop_loading')
                     : translate(zh, 'hud.nav.reload_ctrl_r_hint')
               }
            >
               {isLoading ? (
                  <X className={ICON_CLASS} />
               ) : (
                  <RotateCw className={ICON_CLASS} />
               )}
            </IconButton>
         </div>

         {/* Inline Tab Zone (Single-Row mode): Full inline tabs when wide+few, or "[Active Tab] + [N v] [drag grip]" when many/narrow */}
         {inlineTabs && (
            <div
               data-fnx="inline-tab-zone"
               className={`flex h-full min-w-0 items-center gap-1.5 overflow-hidden ${
                  compactTabs ? 'shrink-0' : 'flex-1'
               }`}
            >
               {config.incognito && (
                  <span className="shrink-0 rounded-full bg-[var(--fnx-incog-accent,#8b5cf6)]/18 px-2 py-0.5 text-[10.5px] font-medium text-[var(--fnx-incog-accent,#8b5cf6)]">
                     InPrivate
                  </span>
               )}
               {compactTabs ? (
                  <>
                     {/* Pinned Active Tab Pill — always visible even with 20 tabs or narrow window */}
                     {activeTab && (
                        <div
                           data-fnx="compact-active-tab"
                           onPointerDown={(e) => {
                              if (e.button !== 0) return;
                              const targetEl = e.target as HTMLElement | null;
                              if (targetEl?.closest('button')) return;
                              e.preventDefault();
                              e.stopPropagation();
                              compactDragCleanupRef.current?.();

                              const el = e.currentTarget;
                              const pointerId = e.pointerId;
                              const startX = e.clientX;
                              const startY = e.clientY;
                              const accent =
                                 (styles.colors?.use_custom_colors &&
                                    styles.colors?.accent) ||
                                 boot.active_theme?.accent ||
                                 '#5e6ad2';
                              const dockBottom =
                                 String(
                                    styles.topbar?.dock_position ||
                                       UI_DEFAULTS.topbar.dock_position,
                                 ).toLowerCase() === 'bottom';
                              const vertSide = String(
                                 styles.topbar?.vertical_side ||
                                    UI_DEFAULTS.topbar.vertical_side,
                              ).toLowerCase();
                              let dragging = false;
                              let cancelled = false;
                              try {
                                 el.setPointerCapture(pointerId);
                              } catch {
                                 // ignore
                              }

                              const clearDrag = () => {
                                 syncViewportSplitPreview(
                                    compactViewportDropRef,
                                    null,
                                    accent,
                                    zh,
                                 );
                                 document.body.style.cursor = '';
                              };

                              const finish = (
                                 ev?: PointerEvent,
                                 isCancel = false,
                              ) => {
                                 window.removeEventListener(
                                    'pointermove',
                                    onMove,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'pointerup',
                                    onUp,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'pointercancel',
                                    onCancel,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'keydown',
                                    onKeyDown,
                                    true,
                                 );
                                 compactDragCleanupRef.current = null;
                                 try {
                                    if (el.hasPointerCapture(pointerId)) {
                                       el.releasePointerCapture(pointerId);
                                    }
                                 } catch {
                                    // ignore
                                 }
                                 const wasDragging = dragging;
                                 const finalVp = compactViewportDropRef.current;
                                 clearDrag();
                                 if (isCancel || cancelled) return;
                                 if (!wasDragging) {
                                    togglePopover('tabs_overflow', el);
                                    return;
                                 }
                                 if (finalVp) {
                                    hudIpc({
                                       type: 'SPLIT_DROP_TAB',
                                       source_tab_id: activeTab.id,
                                       target_tab_id: finalVp.targetTabId,
                                       side: finalVp.side,
                                    });
                                    return;
                                 }
                                 if (
                                    ev &&
                                    String(
                                       config.window_mode || 'multi',
                                    ).toLowerCase() !== 'single'
                                 ) {
                                    const outsideViewport =
                                       ev.clientX < -8 ||
                                       ev.clientY < -8 ||
                                       ev.clientX >
                                          (window.innerWidth || 1280) + 8 ||
                                       ev.clientY >
                                          (window.innerHeight || 720) + 8;
                                    const pulledDown =
                                       tabsState.tabs.length > 1 &&
                                       Math.abs(ev.clientY - startY) >= 56;
                                    if (outsideViewport || pulledDown) {
                                       hudIpc({
                                          type: 'DETACH_TAB',
                                          id: activeTab.id,
                                          from_drag: true,
                                       });
                                    }
                                 }
                              };

                              const onMove = (ev: PointerEvent) => {
                                 if (ev.pointerId !== pointerId) return;
                                 if (!dragging) {
                                    if (
                                       Math.hypot(
                                          ev.clientX - startX,
                                          ev.clientY - startY,
                                       ) < 5
                                    ) {
                                       return;
                                    }
                                    dragging = true;
                                    document.body.style.cursor = 'grabbing';
                                    try {
                                       el.setPointerCapture(pointerId);
                                    } catch {
                                       // ignore
                                    }
                                 }
                                 ev.preventDefault();
                                 const vpDrop = hitTestViewportSplit4Way(
                                    ev.clientX,
                                    ev.clientY,
                                    activeTab.id,
                                    {
                                       activeTabId: tabsState.active_id,
                                       splitTree,
                                       splitTabs,
                                       dockBottom,
                                       vertSide,
                                       devtoolsOpen,
                                       devtoolsDockSide,
                                       devtoolsRatio,
                                    },
                                 );
                                 syncViewportSplitPreview(
                                    compactViewportDropRef,
                                    vpDrop,
                                    accent,
                                    zh,
                                 );
                              };
                              const onUp = (ev: PointerEvent) => {
                                 if (ev.pointerId !== pointerId) return;
                                 finish(ev, false);
                              };
                              const onCancel = (ev: PointerEvent) => {
                                 if (ev.pointerId !== pointerId) return;
                                 finish(ev, true);
                              };
                              const onKeyDown = (ev: KeyboardEvent) => {
                                 if (ev.key === 'Escape') {
                                    cancelled = true;
                                    finish(undefined, true);
                                 }
                              };
                              compactDragCleanupRef.current = () => {
                                 window.removeEventListener(
                                    'pointermove',
                                    onMove,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'pointerup',
                                    onUp,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'pointercancel',
                                    onCancel,
                                    true,
                                 );
                                 window.removeEventListener(
                                    'keydown',
                                    onKeyDown,
                                    true,
                                 );
                                 clearDrag();
                              };
                              window.addEventListener(
                                 'pointermove',
                                 onMove,
                                 true,
                              );
                              window.addEventListener('pointerup', onUp, true);
                              window.addEventListener(
                                 'pointercancel',
                                 onCancel,
                                 true,
                              );
                              window.addEventListener(
                                 'keydown',
                                 onKeyDown,
                                 true,
                              );
                           }}
                           onMouseDown={(e) => {
                              e.stopPropagation();
                              if (e.button === 1) {
                                 e.preventDefault();
                                 hudIpc({
                                    type: 'CLOSE_TAB',
                                    id: activeTab.id,
                                 });
                              }
                           }}
                           onAuxClick={(e) => {
                              if (e.button === 1) {
                                 e.preventDefault();
                                 e.stopPropagation();
                              }
                           }}
                           onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setTabCtxMenu({
                                 tab: activeTab,
                                 x: e.clientX,
                                 y: e.clientY,
                              });
                           }}
                           title={`${activeTab.title || formatHost(activeTab.url)}\n${activeTab.url}`}
                           style={{ height: tabHeight }}
                           className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border border-(--fnx-hairline-hover) bg-(--fnx-panel) px-2 text-[10.5px] font-medium text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_10%,transparent)] select-none touch-none transition-colors hover:border-(--fnx-border-hover) ${
                              narrowToolbar
                                 ? 'w-[clamp(112px,18vw,156px)]'
                                 : 'w-[clamp(156px,15vw,196px)]'
                           }`}
                        >
                           <SiteEmblem
                              url={activeTab.url}
                              title={activeTab.title}
                              incognito={Boolean(
                                 activeTab.private_ephemeral ||
                                 config.incognito,
                              )}
                              size="sm"
                              bare
                           />
                           <TabTitleMarquee
                              text={
                                 activeTab.title ||
                                 formatHost(activeTab.url) ||
                                 translate(zh, 'hud.tab.new_tab')
                              }
                              active
                              loading={isLoading}
                              tabKey={`${activeTab.id}:${activeTab.url}`}
                           />
                           <div className="flex shrink-0 items-center gap-0.5">
                              {(activeTab.playing_audio || activeTab.muted) && (
                                 <button
                                    type="button"
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                       e.stopPropagation();
                                       hudIpc({
                                          type: 'TOGGLE_MUTE_TAB',
                                          id: activeTab.id,
                                       });
                                    }}
                                    title={
                                       activeTab.muted
                                          ? translate(zh, 'hud.tab.unmute')
                                          : translate(zh, 'hud.tab.mute_tab')
                                    }
                                    className="flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-accent) hover:bg-(--fnx-elevated)"
                                 >
                                    {activeTab.muted ? (
                                       <VolumeX className="size-3" />
                                    ) : (
                                       <Volume2 className="size-3" />
                                    )}
                                 </button>
                              )}
                              {!activeTab.pinned &&
                                 tabsState.tabs.length > 1 && (
                                    <button
                                       type="button"
                                       onMouseDown={(e) => e.stopPropagation()}
                                       onClick={(e) => {
                                          e.stopPropagation();
                                          hudIpc({
                                             type: 'CLOSE_TAB',
                                             id: activeTab.id,
                                          });
                                       }}
                                       title={translate(
                                          zh,
                                          'hud.tab.close_tab_ctrl_w',
                                       )}
                                       className="flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-65 transition-opacity hover:bg-(--fnx-elevated) hover:text-(--fnx-fg) hover:opacity-100"
                                    >
                                       <X className="size-2.5" />
                                    </button>
                                 )}
                           </div>
                        </div>
                     )}
                     <button
                        type="button"
                        data-fnx="new-tab-btn"
                        onClick={() => hudIpc({ type: 'NEW_TAB' })}
                        title={translate(zh, 'hud.tab.new_tab_ctrl_t_2')}
                        className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <Plus className="size-3.5" />
                     </button>
                     <button
                        type="button"
                        data-fnx="tabs-overflow-btn"
                        aria-haspopup="menu"
                        aria-expanded={activePopover === 'tabs_overflow'}
                        onClick={(e) => {
                           togglePopover('tabs_overflow', e.currentTarget);
                        }}
                        title={translate(zh, 'hud.tabs_popover.open_tabs', {
                           v0: String(tabsState.tabs.length),
                        })}
                        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                           activePopover === 'tabs_overflow'
                              ? `border-(--fnx-hairline-hover) ${BTN_ACTIVE}`
                              : 'border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-secondary) hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        }`}
                     >
                        <span>{tabsState.tabs.length}</span>
                        <ChevronDown className="size-2.5 opacity-75" />
                     </button>
                  </>
               ) : (
                  <>
                     <div className="flex h-full min-w-0 max-w-[calc(100%-28px)] items-center overflow-hidden">
                        <TabStrip inline />
                     </div>
                     <div
                        data-fnx="drag-spacer"
                        className="h-full min-w-[28px] flex-1"
                     />
                  </>
               )}
            </div>
         )}

         {/* Flexible drag spacer in compact mode so narrow windows still breathe cleanly */}
         {compactTabs && (
            <div data-fnx="drag-spacer" className="h-full min-w-[4px] flex-1" />
         )}

         {/* Omnibox — crisp recessed hairline surface */}
         <div
            className={`relative flex min-w-0 items-center ${
               compactTabs
                  ? 'min-w-[120px] max-w-90 flex-[2_1_220px]'
                  : inlineTabs
                    ? 'w-[clamp(210px,26vw,360px)] shrink-0'
                    : `flex-1 ${
                         String(addrStyle.position || 'center') === 'center'
                            ? 'justify-center'
                            : 'justify-start'
                      }`
            }`}
         >
            <div
               data-fnx="omnibox"
               onDragOver={(e) => {
                  const types = e.dataTransfer?.types;
                  if (
                     types &&
                     (types.includes('text/uri-list') ||
                        types.includes('text/plain'))
                  ) {
                     e.preventDefault();
                     const ea = e.dataTransfer.effectAllowed || '';
                     e.dataTransfer.dropEffect =
                        ea === 'move'
                           ? 'move'
                           : ea === 'link'
                             ? 'link'
                             : 'copy';
                  }
               }}
               onDrop={(e) => {
                  const raw =
                     e.dataTransfer?.getData('text/uri-list') ||
                     e.dataTransfer?.getData('text/plain') ||
                     '';
                  const firstLine = raw
                     .split(/\r?\n/)
                     .map((l) => l.trim())
                     .find((l) => l && !l.startsWith('#'));
                  if (!firstLine) return;
                  e.preventDefault();
                  if (/^https?:\/\//i.test(firstLine)) {
                     navigate(firstLine);
                  } else {
                     setOmniboxFocused(true);
                     setDraft(firstLine);
                     requestAnimationFrame(() => inputRef.current?.focus());
                  }
               }}
               className={`relative flex w-full items-center gap-1.5 rounded-lg border px-1.5 transition-all duration-150 ${
                  inlineTabs ? '' : dualRow ? 'mx-1' : 'mx-1.5'
               } ${
                  omniboxFocused
                     ? 'border-(--fnx-accent)/80 bg-(--fnx-surface) ring-1 ring-(--fnx-accent)/25'
                     : 'border-(--fnx-hairline) bg-[color-mix(in_srgb,var(--fnx-surface)_88%,var(--fnx-bg))] hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-surface)'
               }`}
               style={{
                  height: addressBarHeight,
                  maxWidth: inlineTabs
                     ? '100%'
                     : (dualRow || showVertToggle) &&
                         (!addrStyle.width ||
                            String(addrStyle.width).trim() === '100%')
                       ? dualRow
                          ? '580px'
                          : '620px'
                       : String(addrStyle.width || '100%'),
               }}
            >
               {/* Search icon (internal/editing) or Lock / Site Info (external pages) */}
               {config.show_addr_lock !== false &&
                  (isInternal || omniboxFocused ? (
                     <span
                        aria-hidden="true"
                        onMouseDown={(e) => {
                           e.preventDefault();
                           inputRef.current?.focus();
                        }}
                        className="flex size-5.5 shrink-0 cursor-text items-center justify-center text-(--fnx-muted)"
                     >
                        <Search className="size-3" />
                     </span>
                  ) : (
                     <button
                        type="button"
                        onClick={(e) =>
                           togglePopover(
                              'site_info',
                              (e.currentTarget.closest(
                                 '[data-fnx="omnibox"]',
                              ) as HTMLElement | null) ?? e.currentTarget,
                           )
                        }
                        title={translate(zh, 'hud.nav.site_info_permissions')}
                        className="flex size-5.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        {isHttps ? (
                           <Lock className="size-3 text-(--fnx-success)" />
                        ) : (
                           <Globe className="size-3" />
                        )}
                     </button>
                  ))}

               {/* Active Tab-to-Search Site Pill */}
               {omniboxFocused && activeSiteSearch && (
                  <span className="inline-flex h-5.5 shrink-0 items-center gap-1 rounded-(--r-sm) bg-(--fnx-accent-bg) px-1.5 text-[11px] font-medium text-(--fnx-accent-text)">
                     <span>
                        {translate(zh, 'hud.nav.search_site_pill', {
                           v0: activeSiteSearch.name,
                        })}
                     </span>
                     <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                           setActiveSiteSearch(null);
                           inputRef.current?.focus();
                        }}
                        className="flex size-3.5 cursor-pointer items-center justify-center rounded-full hover:bg-(--fnx-accent)/20"
                     >
                        <X className="size-2.5" />
                     </button>
                  </span>
               )}

               {/* Input */}
               <input
                  ref={inputRef}
                  type="text"
                  value={
                     omniboxFocused
                        ? draft
                        : (activeTab?.id &&
                             tabDraftsRef.current.get(activeTab.id)) ||
                          displayAddress
                  }
                  onFocus={() => {
                     setOmniboxFocused(true);
                     setActiveSiteSearch(null);
                     const savedDraft = activeTab?.id
                        ? tabDraftsRef.current.get(activeTab.id)
                        : undefined;
                     setDraft(
                        savedDraft !== undefined
                           ? savedDraft
                           : isNewTab
                             ? ''
                             : curUrl,
                     );
                     setActivePopover(null);
                     requestAnimationFrame(() => {
                        if (savedDraft !== undefined) {
                           const len = savedDraft.length;
                           inputRef.current?.setSelectionRange(len, len);
                        } else {
                           inputRef.current?.select();
                        }
                     });
                  }}
                  onBlur={() => {
                     if (activeTab?.id) {
                        const clean = draft.trim();
                        if (!clean || draft === curUrl) {
                           tabDraftsRef.current.delete(activeTab.id);
                        } else {
                           tabDraftsRef.current.set(activeTab.id, draft);
                        }
                     }
                     setOmniboxFocused(false);
                     setActiveSiteSearch(null);
                  }}
                  onChange={(e) => {
                     const nextVal = e.target.value;
                     setDraft(nextVal);
                     if (activeTab?.id) {
                        if (!nextVal.trim() || nextVal === curUrl) {
                           tabDraftsRef.current.delete(activeTab.id);
                        } else {
                           tabDraftsRef.current.set(activeTab.id, nextVal);
                        }
                     }
                     setSelIdx(-1);
                  }}
                  onPaste={(e) => {
                     if (!pasteAndGoPendingRef.current) return;
                     pasteAndGoPendingRef.current = false;
                     const pasted = (
                        e.clipboardData?.getData('text/plain') || ''
                     ).trim();
                     if (pasted) {
                        e.preventDefault();
                        navigate(pasted);
                     }
                  }}
                  onKeyDown={(e) => {
                     if (
                        (e.ctrlKey || e.metaKey) &&
                        e.shiftKey &&
                        !e.altKey &&
                        (e.code === 'KeyV' || e.key.toLowerCase() === 'v')
                     ) {
                        pasteAndGoPendingRef.current = true;
                        if (navigator.clipboard?.readText) {
                           e.preventDefault();
                           navigator.clipboard
                              .readText()
                              .then((txt) => {
                                 pasteAndGoPendingRef.current = false;
                                 const cleaned = (txt || '').trim();
                                 if (cleaned) navigate(cleaned);
                              })
                              .catch(() => {
                                 pasteAndGoPendingRef.current = false;
                              });
                        }
                        return;
                     }
                     if (
                        e.key === 'Tab' &&
                        matchedSiteSearch &&
                        !activeSiteSearch
                     ) {
                        e.preventDefault();
                        setActiveSiteSearch(matchedSiteSearch);
                        setDraft('');
                        setSelIdx(-1);
                     } else if (
                        e.key === 'Backspace' &&
                        activeSiteSearch &&
                        !draft
                     ) {
                        e.preventDefault();
                        setActiveSiteSearch(null);
                     } else if (e.key === 'Escape') {
                        if (activeTab?.id) {
                           tabDraftsRef.current.delete(activeTab.id);
                        }
                        setActiveSiteSearch(null);
                        setOmniboxFocused(false);
                        inputRef.current?.blur();
                     } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setSelIdx((i) =>
                           Math.min(suggestions.length - 1, i + 1),
                        );
                     } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setSelIdx((i) => Math.max(-1, i - 1));
                     } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (activeSiteSearch) {
                           const q = draft.trim();
                           if (q) {
                              const target = fillQueryTemplate(
                                 activeSiteSearch.urlTemplate,
                                 encodeURIComponent(q),
                              );
                              setActiveSiteSearch(null);
                              setOmniboxFocused(false);
                              inputRef.current?.blur();
                              hudIpc({ type: 'NAVIGATE', url: target });
                           }
                        } else if (selIdx >= 0 && suggestions[selIdx]) {
                           suggestions[selIdx].run();
                        } else {
                           navigate(draft);
                        }
                     }
                  }}
                  onContextMenu={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     const x = e.clientX;
                     const y = e.clientY;
                     setOmniboxCtx({ x, y, clipText: '' });
                     navigator.clipboard
                        ?.readText()
                        .then((txt) => {
                           setOmniboxCtx((prev) =>
                              prev
                                 ? { ...prev, clipText: (txt || '').trim() }
                                 : null,
                           );
                        })
                        .catch(() => {});
                  }}
                  placeholder={
                     activeSiteSearch
                        ? translate(zh, 'hud.nav.search_site_placeholder', {
                             v0: activeSiteSearch.name,
                          })
                        : translate(zh, 'hud.nav.search_or_enter_address')
                  }
                  spellCheck={false}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-xs text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
               />

               {/* Inline Tab-to-Search Hint */}
               {omniboxFocused && matchedSiteSearch && !activeSiteSearch && (
                  <button
                     type="button"
                     onMouseDown={(e) => {
                        e.preventDefault();
                        setActiveSiteSearch(matchedSiteSearch);
                        setDraft('');
                        setSelIdx(-1);
                     }}
                     className="inline-flex h-5.5 shrink-0 cursor-pointer items-center gap-1 rounded-(--r-sm) border border-(--fnx-accent)/40 bg-(--fnx-accent-bg) px-1.5 text-[10.5px] font-medium text-(--fnx-accent-text)"
                  >
                     <kbd className="rounded bg-(--fnx-surface) px-1 font-mono text-[9.5px] text-(--fnx-fg)">
                        Tab
                     </kbd>
                     <span>
                        {translate(zh, 'hud.nav.search_site_pill', {
                           v0: matchedSiteSearch.name,
                        })}
                     </span>
                  </button>
               )}

               {/* Active Contextual Mode pill (only shown when explicitly locked to a named mode) */}
               {activeMode &&
                  config.active_mode &&
                  config.active_mode !== 'auto' &&
                  config.active_mode !== 'off' &&
                  !omniboxFocused && (
                     <button
                        type="button"
                        onClick={(e) => togglePopover('mode', e.currentTarget)}
                        className="hidden shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--fnx-border-hover)] bg-[var(--fnx-elevated)] px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-secondary) hover:text-(--fnx-fg) sm:inline-flex"
                        title={translate(zh, 'hud.nav.switch_contextual_mode')}
                     >
                        <span>
                           {zh
                              ? activeMode.name_zh || activeMode.id
                              : activeMode.name_en || activeMode.id}
                        </span>
                     </button>
                  )}

               {/* Per-site / Page Zoom Pill */}
               {!omniboxFocused && zoomInfo.pct !== 100 && (
                  <button
                     type="button"
                     onClick={(e) => togglePopover('zoom', e.currentTarget)}
                     title={translate(zh, 'hud.nav.page_zoom')}
                     className={`inline-flex h-5.5 shrink-0 cursor-pointer items-center rounded-(--r-sm) border px-1.5 font-mono text-[10.5px] font-medium tabular-nums transition-colors ${
                        activePopover === 'zoom'
                           ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                           : 'border-(--fnx-hairline-hover) bg-(--fnx-panel)/80 text-(--fnx-secondary) hover:border-(--fnx-accent)/40 hover:text-(--fnx-fg)'
                     }`}
                  >
                     {zoomInfo.pct}%
                  </button>
               )}

               {/* Subtle omnibox shortcut badge on clean New Tab omnibox */}
               {!omniboxFocused &&
                  isNewTab &&
                  !(activeTab?.id && tabDraftsRef.current.get(activeTab.id)) &&
                  config.show_addr_hint !== false && (
                     <kbd
                        data-fnx="omnibox-kbd"
                        className="pointer-events-none hidden shrink-0 items-center rounded-md border border-(--fnx-hairline) bg-(--fnx-panel)/75 px-1.5 py-1 font-mono text-[10px] leading-none text-(--fnx-muted) md:inline-flex"
                     >
                        {boot.keybinds?.omnibox || 'Ctrl+L'}
                     </kbd>
                  )}

               {/* Copy URL, Dev Responsive/Phone Preview & Star Bookmark (kept minimal on narrow single-row so URL stays readable) */}
               {!omniboxFocused && !isNewTab && (
                  <div className="flex shrink-0 items-center gap-0.5">
                     {!narrowToolbar &&
                        (isLoopbackDev || responsiveState.active) && (
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' })
                              }
                              title={translate(zh, 'hud.nav.responsive_mode')}
                              className={`flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors ${
                                 responsiveState.active
                                    ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                    : 'text-(--fnx-accent) hover:bg-(--fnx-accent-bg)'
                              }`}
                           >
                              <MonitorSmartphone className="size-3" />
                           </button>
                        )}
                     {!narrowToolbar && isLoopbackDev && (
                        <button
                           type="button"
                           onClick={() => {
                              setActivePopover(null);
                              setActiveModal('qr_code');
                           }}
                           title={translate(zh, 'hud.nav.preview_on_phone_qr')}
                           className="flex size-6 cursor-pointer items-center justify-center rounded-md text-(--fnx-accent) hover:bg-(--fnx-accent-bg)"
                        >
                           <Smartphone className="size-3" />
                        </button>
                     )}
                     {!narrowToolbar &&
                        !isInternal &&
                        /^https?:\/\//i.test(curUrl) && (
                           <button
                              type="button"
                              onClick={() => {
                                 setActivePopover(null);
                                 if (installedWebApp) {
                                    hudIpc({
                                       type: 'LAUNCH_WEB_APP',
                                       id: installedWebApp.id,
                                    });
                                 } else {
                                    setActiveModal('install_app');
                                 }
                              }}
                              title={
                                 installedWebApp
                                    ? translate(
                                         zh,
                                         'hud.webapp.open_installed_app',
                                         {
                                            v0: installedWebApp.name,
                                         },
                                      )
                                    : translate(
                                         zh,
                                         'hud.webapp.install_site_as_app',
                                      )
                              }
                              className={`flex size-5.5 cursor-pointer items-center justify-center rounded-md transition-colors ${
                                 installedWebApp
                                    ? 'text-(--fnx-accent) hover:bg-(--fnx-accent-bg)'
                                    : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                              }`}
                           >
                              <AppWindow className="size-3" />
                           </button>
                        )}
                     {!narrowToolbar && showCopyBtn && (
                        <button
                           type="button"
                           onClick={() => {
                              navigator.clipboard
                                 ?.writeText(curUrl)
                                 .catch(() => {});
                              showToast(translate(zh, 'hud.nav.copied_url'));
                           }}
                           title={translate(zh, 'hud.nav.copy_url')}
                           className="flex size-5.5 cursor-pointer items-center justify-center rounded text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <Copy className="size-3" />
                        </button>
                     )}
                     {showStarBtn && !isInternal && (
                        <button
                           type="button"
                           data-fnx="bookmark-btn"
                           onClick={(e) => {
                              if (activePopover === 'bookmark') {
                                 setActivePopover(null);
                                 return;
                              }
                              if (!isBookmarked) {
                                 hudIpc({
                                    type: 'ADD_BOOKMARK',
                                    title: activeTab?.title || curUrl,
                                    url: curUrl,
                                    folder: '',
                                    silent: true,
                                 });
                              }
                              const rect =
                                 e.currentTarget.getBoundingClientRect();
                              setPopoverAnchorRight(Math.round(rect.right));
                              setActivePopover('bookmark');
                           }}
                           title={
                              isBookmarked
                                 ? translate(
                                      zh,
                                      'hud.bookmark_pop.edit_tooltip',
                                   )
                                 : translate(zh, 'hud.nav.bookmark_page_ctrl_d')
                           }
                           className={`flex size-5.5 cursor-pointer items-center justify-center rounded-md transition-colors ${
                              activePopover === 'bookmark'
                                 ? 'bg-(--fnx-elevated) text-(--fnx-accent)'
                                 : isBookmarked
                                   ? 'text-(--fnx-accent) hover:bg-(--fnx-hover)'
                                   : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                           }`}
                        >
                           <Bookmark
                              className={`size-3 ${isBookmarked ? 'fill-current' : ''}`}
                           />
                        </button>
                     )}
                     {dualRow && !narrowToolbar && (
                        <button
                           type="button"
                           onClick={() => setActiveModal('command_palette')}
                           title={translate(zh, 'hud.popovers.command_palette')}
                           className="ml-0.5 inline-flex h-[20px] shrink-0 cursor-pointer items-center rounded-md border border-(--fnx-hairline) bg-(--fnx-panel)/75 px-1.5 font-mono text-[10px] font-medium leading-none tracking-tight text-(--fnx-muted) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                        >
                           Ctrl+K
                        </button>
                     )}
                  </div>
               )}

               {/* Omnibox Live Suggestions Dropdown */}
               {omniboxFocused && suggestions.length > 0 && (
                  <div
                     data-hud-region="overlay"
                     style={{ zIndex: HUD_Z.popover }}
                     className={`absolute max-h-[360px] overflow-y-auto rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-1.5 ${
                        inlineTabs
                           ? 'right-0 w-full min-w-[320px]'
                           : 'left-0 right-0'
                     } ${
                        dockBottom
                           ? 'fnx-anim-pop-up bottom-[calc(100%+6px)]'
                           : 'fnx-anim-pop top-[calc(100%+6px)]'
                     }`}
                  >
                     {suggestions.map((s, idx) => (
                        <button
                           key={s.key}
                           type="button"
                           onMouseDown={(e) => {
                              e.preventDefault();
                              s.run();
                           }}
                           onMouseEnter={() => setSelIdx(idx)}
                           className={`flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-md) px-2.5 py-2 text-left transition-colors ${
                              idx === selIdx
                                 ? 'bg-(--fnx-hover) text-(--fnx-fg)'
                                 : 'text-(--fnx-secondary) hover:bg-(--fnx-hover)'
                           }`}
                        >
                           {s.url ? (
                              <SiteEmblem
                                 url={s.url}
                                 title={s.label}
                                 size="sm"
                              />
                           ) : (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-(--fnx-surface) text-(--fnx-accent)">
                                 <Search className="h-3.5 w-3.5" />
                              </span>
                           )}
                           <div className="flex-1 min-w-0">
                              <div className="truncate text-[12.5px] font-medium text-(--fnx-fg)">
                                 {s.label}
                              </div>
                              {s.sub && (
                                 <div className="truncate font-mono text-[11px] text-(--fnx-muted)">
                                    {s.sub}
                                 </div>
                              )}
                           </div>
                        </button>
                     ))}
                  </div>
               )}
            </div>
         </div>

         {/* Right Toolbar */}
         <div className="flex shrink-0 items-center gap-1.5">
            {pinnedChromeExts.map((ext) => (
               <IconButton
                  key={ext.id}
                  onClick={() => {
                     if (ext.popup_path || ext.popup)
                        hudIpc({ type: 'OPEN_CHROME_EXT_POPUP', id: ext.id });
                     else if (ext.options_path || ext.options_page)
                        hudIpc({ type: 'OPEN_CHROME_EXT_OPTIONS', id: ext.id });
                  }}
                  title={ext.name}
               >
                  {ext.icon_data_url ? (
                     <img
                        src={ext.icon_data_url}
                        alt=""
                        className="size-3.5 rounded-xs"
                     />
                  ) : (
                     <Puzzle className={`${ICON_CLASS} text-(--fnx-accent)`} />
                  )}
               </IconButton>
            ))}

            <div
               ref={toolbarGroupRef}
               className="flex items-center gap-1 shrink-0"
            >
               {toolbarItems
                  .filter((key) => !narrowToolbar || key === 'shield')
                  .map((key) => {
                     let btnNode: React.ReactNode = null;
                     if (key === 'shield' && showShieldBtn) {
                        btnNode = (
                           <IconButton
                              data-fnx="shield-pill"
                              active={activePopover === 'shield'}
                              muted={!shieldRunning}
                              onClick={(e) => {
                                 if (toolDraggedRef.current) return;
                                 togglePopover('shield', e.currentTarget);
                              }}
                              title={translate(zh, 'hud.nav.adblock_shield')}
                           >
                              <Shield className={ICON_CLASS} />
                              <span
                                 aria-hidden="true"
                                 className={`pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full ring-1 ring-(--fnx-bg) ${
                                    shieldRunning
                                       ? 'bg-(--fnx-success)'
                                       : 'bg-(--fnx-muted)/55'
                                 }`}
                              />
                           </IconButton>
                        );
                     } else if (key === 'vault') {
                        btnNode = (
                           <IconButton
                              onClick={() => {
                                 if (toolDraggedRef.current) return;
                                 hudIpc({
                                    type: 'NEW_TAB',
                                    url: 'fynexo://settings#sec-passwords',
                                 });
                              }}
                              title={translate(zh, 'hud.nav.password_vault')}
                           >
                              <KeyRound className={ICON_CLASS} />
                           </IconButton>
                        );
                     } else if (key === 'extensions') {
                        btnNode = (
                           <IconButton
                              active={activePopover === 'extensions'}
                              onClick={(e) => {
                                 if (toolDraggedRef.current) return;
                                 togglePopover('extensions', e.currentTarget);
                              }}
                              title={translate(zh, 'hud.nav.extensions')}
                           >
                              <Puzzle className={ICON_CLASS} />
                           </IconButton>
                        );
                     } else if (key === 'split') {
                        btnNode = (
                           <IconButton
                              active={splitTabId > 0}
                              onClick={() => {
                                 if (toolDraggedRef.current) return;
                                 hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                              }}
                              title={translate(zh, 'hud.nav.split_view')}
                           >
                              <SquareSplitHorizontal className={ICON_CLASS} />
                           </IconButton>
                        );
                     }
                     if (!btnNode) return null;
                     const isDragged = dragToolKey === key;
                     const dropBefore =
                        toolDropTarget?.key === key &&
                        toolDropTarget.edge === 'before';
                     const dropAfter =
                        toolDropTarget?.key === key &&
                        toolDropTarget.edge === 'after';
                     return (
                        <div
                           key={key}
                           data-toolbar-key={key}
                           onPointerDown={(e) => startToolbarItemDrag(key, e)}
                           className={`relative flex shrink-0 items-center select-none touch-none transition-transform ${
                              isDragged ? 'scale-95 opacity-45' : ''
                           }`}
                        >
                           {dropBefore && (
                              <DropIndicator axis="x" edge="before" />
                           )}
                           {btnNode}
                           {dropAfter && (
                              <DropIndicator axis="x" edge="after" />
                           )}
                        </div>
                     );
                  })}
            </div>

            {/* Edge-style ephemeral Downloads icon (auto-appears when downloading or viewing Downloads if not pinned) */}
            {showEphemeralDownloads &&
               (activeDlCount > 0 ? (
                  <button
                     type="button"
                     data-fnx="downloads-btn"
                     onClick={(e) =>
                        togglePopover('downloads', e.currentTarget)
                     }
                     title={`${translate(zh, 'hud.nav.downloads_ctrl_j')}${dlProgress !== null ? ` (${Math.round(dlProgress * 100)}%)` : ''}`}
                     className={`inline-flex ${pillH} cursor-pointer items-center gap-1.5 rounded-lg border px-2 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                        activePopover === 'downloads'
                           ? `border-(--fnx-hairline-hover) ${BTN_ACTIVE}`
                           : 'border-(--fnx-accent)/55 bg-(--fnx-accent-bg)/85 text-(--fnx-fg) hover:border-(--fnx-accent)'
                     }`}
                  >
                     <Download
                        className={`${ICON_CLASS} shrink-0 text-(--fnx-accent)`}
                     />
                     <span>
                        {dlProgress !== null
                           ? `${Math.round(dlProgress * 100)}%`
                           : '...'}
                     </span>
                  </button>
               ) : (
                  <IconButton
                     data-fnx="downloads-btn"
                     active={activePopover === 'downloads'}
                     onClick={(e) =>
                        togglePopover('downloads', e.currentTarget)
                     }
                     title={translate(zh, 'hud.nav.downloads_ctrl_j')}
                  >
                     <Download className={ICON_CLASS} />
                  </IconButton>
               ))}

            {/* Edge-style ephemeral Hub icon (History / Bookmarks & Reading / Notes) */}
            {ephemeralHub && (
               <IconButton
                  data-fnx={`hub-btn-${ephemeralHub.kind}`}
                  active
                  onClick={(e) =>
                     togglePopover(ephemeralHub.kind, e.currentTarget)
                  }
                  title={ephemeralHub.label}
               >
                  {ephemeralHub.icon}
               </IconButton>
            )}

            {/* Global Media Control Button (shown whenever any tab has audio or PiP) */}
            {(mediaTabs.length > 0 || activePopover === 'media') && (
               <IconButton
                  active={activePopover === 'media'}
                  accent={hasUnmutedAudio}
                  onClick={(e) => togglePopover('media', e.currentTarget)}
                  title={translate(zh, 'hud.nav.media_controls')}
               >
                  <Music2 className={ICON_CLASS} />
                  {hasUnmutedAudio && (
                     <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-(--fnx-accent)" />
                  )}
               </IconButton>
            )}

            {/* Main Menu */}
            <IconButton
               active={activePopover === 'main_menu'}
               onClick={(e) => togglePopover('main_menu', e.currentTarget)}
               title={translate(zh, 'hud.nav.main_menu')}
            >
               <MoreHorizontal className={ICON_CLASS} />
            </IconButton>
         </div>

         {/* Omnibox Custom Context Menu (Cut / Copy / Paste / Paste & Go) */}
         {omniboxCtx &&
            (() => {
               const el = inputRef.current;
               const hasSel = Boolean(
                  el &&
                  el.selectionStart !== null &&
                  el.selectionEnd !== null &&
                  el.selectionEnd > el.selectionStart,
               );
               const clip = omniboxCtx.clipText;
               const clipLooksUrl =
                  /^https?:\/\//i.test(clip) ||
                  (/^[^\s]+\.[a-z]{2,}/i.test(clip) && !clip.includes(' '));
               const menuW = 228;
               const left = Math.max(
                  8,
                  Math.min(
                     (window.innerWidth || 1280) - menuW - 8,
                     omniboxCtx.x,
                  ),
               );
               const top = Math.max(
                  8,
                  Math.min((window.innerHeight || 720) - 240, omniboxCtx.y + 4),
               );
               return (
                  <PopoverShell
                     style={{ left, top, width: menuW }}
                     className="p-1.5"
                  >
                     <MenuRow
                        icon={<Scissors className="size-3.5" />}
                        label={zh ? '剪切' : 'Cut'}
                        shortcut="Ctrl+X"
                        disabled={!hasSel}
                        onClick={() => {
                           setOmniboxCtx(null);
                           el?.focus();
                           document.execCommand('cut');
                        }}
                     />
                     <MenuRow
                        icon={<Copy className="size-3.5" />}
                        label={zh ? '复制' : 'Copy'}
                        shortcut="Ctrl+C"
                        disabled={!curUrl && !draft}
                        onClick={() => {
                           setOmniboxCtx(null);
                           const selText =
                              hasSel && el
                                 ? el.value.slice(
                                      el.selectionStart || 0,
                                      el.selectionEnd || 0,
                                   )
                                 : omniboxFocused
                                   ? draft
                                   : curUrl;
                           if (selText) {
                              navigator.clipboard
                                 ?.writeText(selText)
                                 .catch(() => {});
                              showToast(zh ? '已复制到剪贴板' : 'Copied');
                           }
                        }}
                     />
                     <MenuRow
                        icon={<ClipboardPaste className="size-3.5" />}
                        label={zh ? '粘贴' : 'Paste'}
                        shortcut="Ctrl+V"
                        onClick={() => {
                           setOmniboxCtx(null);
                           navigator.clipboard
                              ?.readText()
                              .then((txt) => {
                                 if (!txt) return;
                                 setOmniboxFocused(true);
                                 setDraft(txt);
                                 requestAnimationFrame(() => el?.focus());
                              })
                              .catch(() => {});
                        }}
                     />
                     <MenuRow
                        icon={<Globe className="size-3.5" />}
                        label={
                           clipLooksUrl
                              ? zh
                                 ? '粘贴并访问'
                                 : 'Paste and go'
                              : zh
                                ? '粘贴并搜索'
                                : 'Paste and search'
                        }
                        shortcut="Ctrl+Shift+V"
                        onClick={() => {
                           setOmniboxCtx(null);
                           if (clip) {
                              navigate(clip);
                           } else {
                              navigator.clipboard
                                 ?.readText()
                                 .then((txt) => {
                                    const cleaned = (txt || '').trim();
                                    if (cleaned) navigate(cleaned);
                                 })
                                 .catch(() => {});
                           }
                        }}
                     />
                     <MenuDivider />
                     <MenuRow
                        icon={<Search className="size-3.5" />}
                        label={zh ? '全选' : 'Select all'}
                        shortcut="Ctrl+A"
                        onClick={() => {
                           setOmniboxCtx(null);
                           setOmniboxFocused(true);
                           requestAnimationFrame(() => {
                              el?.focus();
                              el?.select();
                           });
                        }}
                     />
                  </PopoverShell>
               );
            })()}
      </div>
   );
};
