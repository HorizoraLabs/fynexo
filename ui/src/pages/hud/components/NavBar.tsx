import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   AppWindow,
   ArrowLeft,
   ArrowRight,
   ChevronLeft,
   ChevronRight,
   Copy,
   Download,
   Globe,
   KeyRound,
   Lock,
   MonitorSmartphone,
   MoreVertical,
   Music2,
   PanelLeft,
   PanelRight,
   Puzzle,
   RotateCw,
   Search,
   Shield,
   Smartphone,
   Sparkles,
   SquareSplitHorizontal,
   Star,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   evalSafeMathExpr,
   fillQueryTemplate,
   formatDisplayAddress,
   formatHost,
   getBangs,
   resolveQuery,
} from '@/lib/ipc';
import UI_DEFAULTS from '@/lib/defaults.json';
import { hudIpc, resolveEffectiveZoom, useHud } from '../HudContext';
import { translate } from '@/lib/i18n';

interface OmniSuggest {
   key: string;
   label: string;
   sub?: string;
   url?: string;
   kind: 'math' | 'bang' | 'bookmark' | 'history' | 'remote' | 'search';
   run: () => void;
}

const DEFAULT_TOOLBAR = UI_DEFAULTS.topbar.toolbar_items;

export const NavBar: React.FC<{
   showVertToggle?: boolean;
   vertHidden?: boolean;
   onToggleVertHidden?: () => void;
}> = ({
   showVertToggle = false,
   vertHidden = false,
   onToggleVertHidden,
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
      downloads,
      pageBlocked,
      remoteSuggestions,
      setTlsCert,
      activePopover,
      setActivePopover,
      setPopoverAnchorRight,
      setActiveModal,
      sidePanelOpen,
      setSidePanelOpen,
      splitTabId,
      responsiveState,
      omniboxFocused,
      setOmniboxFocused,
      omniboxTriggerSeq,
      showToast,
   } = useHud();

   const [draft, setDraft] = useState('');
   const [selIdx, setSelIdx] = useState(-1);
   const [activeSiteSearch, setActiveSiteSearch] = useState<{
      name: string;
      urlTemplate: string;
   } | null>(null);
   const inputRef = useRef<HTMLInputElement | null>(null);
   const reqSeqRef = useRef(0);
   const longPressTimerRef = useRef<number | null>(null);
   const longPressFiredRef = useRef(false);

   useEffect(() => {
      return () => {
         if (longPressTimerRef.current) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
         }
      };
   }, []);

   const siteSearchTriggers = useMemo(() => {
      const list: Array<{ keys: string[]; name: string; urlTemplate: string }> = [
         {
            keys: ['github', 'github.com', 'gh'],
            name: 'GitHub',
            urlTemplate: 'https://github.com/search?q={query}',
         },
         {
            keys: ['youtube', 'youtube.com', 'yt'],
            name: 'YouTube',
            urlTemplate: 'https://www.youtube.com/results?search_query={query}',
         },
         {
            keys: ['bilibili', 'bilibili.com', 'bili'],
            name: 'Bilibili',
            urlTemplate: 'https://search.bilibili.com/all?keyword={query}',
         },
         {
            keys: ['wikipedia', 'wikipedia.org', 'wiki'],
            name: 'Wikipedia',
            urlTemplate: 'https://en.wikipedia.org/wiki/Special:Search?search={query}',
         },
         {
            keys: ['mdn', 'developer.mozilla.org'],
            name: 'MDN',
            urlTemplate: 'https://developer.mozilla.org/en-US/search?q={query}',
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
            urlTemplate: 'https://www.zhihu.com/search?type=content&q={query}',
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
      if (!raw || raw.includes(' ') || raw.startsWith('!') || raw.startsWith('http')) {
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
   const isBookmarked = useMemo(
      () =>
         Boolean(
            curUrl && !isInternal && bookmarks.some((b) => b.url === curUrl),
         ),
      [bookmarks, curUrl, isInternal],
   );

   // Sync input display when focus is triggered externally (Ctrl+L)
   useEffect(() => {
      if (omniboxTriggerSeq > 0) {
         setActiveSiteSearch(null);
         setDraft(isNewTab ? '' : curUrl);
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
               showToast(
                  translate(zh, 'hud.nav.copied', { v0: mathRes.text }),
               );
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
                     (u.hostname === 'localhost' || u.hostname === '127.0.0.1') &&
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
   const addrStyle = (styles.address_bar ?? {}) as Record<string, unknown>;
   const showCopyBtn = Boolean(topbarStyle.show_copy_btn);
   const showStarBtn = topbarStyle.show_star_btn !== false;
   const showShieldBtn = topbarStyle.show_shield_btn !== false;
   const showDlBtn = topbarStyle.show_downloads_btn !== false;
   const toolbarItems: string[] = Array.isArray(topbarStyle.toolbar_items)
      ? (topbarStyle.toolbar_items as string[])
      : DEFAULT_TOOLBAR;

   const activeDls = downloads.filter((d) => d.status === 'downloading');
   const activeDlCount = activeDls.length;
   const dlKnownTotal = activeDls.reduce(
      (acc, d) =>
         acc + (d.total_bytes && d.total_bytes > 0 ? d.total_bytes : 0),
      0,
   );
   const dlKnownRecv = activeDls.reduce(
      (acc, d) =>
         acc +
         (d.total_bytes && d.total_bytes > 0 ? d.bytes_received || 0 : 0),
      0,
   );
   const dlProgress =
      dlKnownTotal > 0
         ? Math.max(0.04, Math.min(1, dlKnownRecv / dlKnownTotal))
         : null;
   const zoomInfo = useMemo(
      () => resolveEffectiveZoom(config, curUrl),
      [config, curUrl],
   );
   const blockedCount =
      pageBlocked.items?.reduce(
         (acc, it) => acc + (Number(it.count) || 1),
         0,
      ) ??
      pageBlocked.blocked_hosts?.length ??
      pageBlocked.total_blocked ??
      0;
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

   const togglePopover = (p: typeof activePopover) => {
      setOmniboxFocused(false);
      setActivePopover(activePopover === p ? null : p);
   };

   const startNavLongPress = (
      dir: 'nav_back' | 'nav_forward' | 'reload_menu',
      enabled: boolean,
   ) => {
      if (!enabled) return;
      longPressFiredRef.current = false;
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = window.setTimeout(() => {
         longPressFiredRef.current = true;
         setOmniboxFocused(false);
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

   return (
      <div
         data-fnx="navbar"
         className="relative flex w-full items-center gap-1.5 px-2.5"
         style={{
            height: String(topbarStyle.height || UI_DEFAULTS.topbar.height),
         }}
      >
         {/* Left Nav Buttons */}
         <div className="flex shrink-0 items-center gap-1.5">
            {showVertToggle && onToggleVertHidden && (
               <button
                  type="button"
                  onClick={onToggleVertHidden}
                  title={
                     vertHidden
                        ? translate(zh, 'hud.nav.show_sidebar')
                        : translate(zh, 'hud.nav.hide_sidebar')
                  }
                  className={`flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                     vertHidden
                        ? 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        : 'bg-(--fnx-surface) text-(--fnx-fg) hover:bg-(--fnx-hover)'
                  }`}
               >
                  <PanelLeft className="h-3.5 w-3.5" />
               </button>
            )}
            <button
               type="button"
               disabled={!canBack}
               onPointerDown={(e) => {
                  if (e.button === 0) startNavLongPress('nav_back', canBack);
               }}
               onPointerUp={() => cancelNavLongPress(false)}
               onPointerLeave={() => cancelNavLongPress(true)}
               onPointerCancel={() => cancelNavLongPress(true)}
               onContextMenu={(e) => {
                  e.preventDefault();
                  cancelNavLongPress(true);
                  if (canBack) togglePopover('nav_back');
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
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-40"
            >
               <ChevronLeft className="size-4.5" />
            </button>
            <button
               type="button"
               disabled={!canForward}
               onPointerDown={(e) => {
                  if (e.button === 0) startNavLongPress('nav_forward', canForward);
               }}
               onPointerUp={() => cancelNavLongPress(false)}
               onPointerLeave={() => cancelNavLongPress(true)}
               onPointerCancel={() => cancelNavLongPress(true)}
               onContextMenu={(e) => {
                  e.preventDefault();
                  cancelNavLongPress(true);
                  if (canForward) togglePopover('nav_forward');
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
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-40"
            >
               <ChevronRight className="size-4.5" />
            </button>
            <button
               type="button"
               onPointerDown={(e) => {
                  if (e.button === 0) startNavLongPress('reload_menu', true);
               }}
               onPointerUp={() => cancelNavLongPress(false)}
               onPointerLeave={() => cancelNavLongPress(true)}
               onPointerCancel={() => cancelNavLongPress(true)}
               onContextMenu={(e) => {
                  e.preventDefault();
                  cancelNavLongPress(true);
                  togglePopover('reload_menu');
               }}
               onClick={(e) => {
                  if (e.detail !== 0 && longPressFiredRef.current) {
                     longPressFiredRef.current = false;
                     return;
                  }
                  longPressFiredRef.current = false;
                  if (e.shiftKey) {
                     hudIpc({ type: 'HARD_RELOAD', clear_site_data: false });
                  } else {
                     hudIpc({ type: 'RELOAD' });
                  }
               }}
               title={translate(zh, 'hud.nav.reload_ctrl_r_hint')}
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <RotateCw className="size-3.5" />
            </button>
         </div>

         {/* Omnibox — borderless at rest, illuminates softly on hover/focus */}
         <div
            className={`relative flex min-w-0 flex-1 items-center ${
               String(addrStyle.position || 'center') === 'center'
                  ? 'justify-center'
                  : 'justify-start'
            }`}
         >
            <div
               data-fnx="omnibox"
               onDragOver={(e) => {
                  const types = e.dataTransfer?.types;
                  if (types && (types.includes('text/uri-list') || types.includes('text/plain'))) {
                     e.preventDefault();
                     const ea = e.dataTransfer.effectAllowed || '';
                     e.dataTransfer.dropEffect =
                        ea === 'move' ? 'move' : ea === 'link' ? 'link' : 'copy';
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
               className={`relative flex w-full items-center gap-1.5 rounded-(--r-md) border px-1 transition-all duration-150 mx-1.5 ${
                  omniboxFocused
                     ? 'border-(--fnx-accent)/75 bg-(--fnx-surface) shadow-xs ring-1 ring-(--fnx-accent)/20'
                     : 'border-transparent bg-(--fnx-surface)/75 hover:border-(--fnx-hairline) hover:bg-(--fnx-surface)'
               }`}
               style={{
                  height: String(
                     addrStyle.height || UI_DEFAULTS.address_bar.height,
                  ),
                  maxWidth: '100%',
               }}
            >
               {/* Lock / Site Info */}
               {config.show_addr_lock !== false && (
                  <button
                     type="button"
                     onClick={() => togglePopover('site_info')}
                     title={translate(zh, 'hud.nav.site_info_permissions')}
                     className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                  >
                     {isInternal ? (
                        <Sparkles className="size-3.5 text-(--fnx-accent)" />
                     ) : isHttps ? (
                        <Lock className="size-3.5 text-[#34d399]" />
                     ) : (
                        <Globe className="size-3.5" />
                     )}
                  </button>
               )}

               {/* Active Tab-to-Search Site Pill */}
               {omniboxFocused && activeSiteSearch && (
                  <span className="inline-flex h-5.5 shrink-0 items-center gap-1 rounded-(--r-sm) bg-(--fnx-accent-bg) px-1.5 text-[11px] font-medium text-(--fnx-accent)">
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
                  value={omniboxFocused ? draft : displayAddress}
                  onFocus={() => {
                     setOmniboxFocused(true);
                     setActiveSiteSearch(null);
                     setDraft(isNewTab ? '' : curUrl);
                     setActivePopover(null);
                     requestAnimationFrame(() => inputRef.current?.select());
                  }}
                  onBlur={() => {
                     setOmniboxFocused(false);
                     setActiveSiteSearch(null);
                  }}
                  onChange={(e) => {
                     setDraft(e.target.value);
                     setSelIdx(-1);
                  }}
                  onKeyDown={(e) => {
                     if (e.key === 'Tab' && matchedSiteSearch && !activeSiteSearch) {
                        e.preventDefault();
                        setActiveSiteSearch(matchedSiteSearch);
                        setDraft('');
                        setSelIdx(-1);
                     } else if (e.key === 'Backspace' && activeSiteSearch && !draft) {
                        e.preventDefault();
                        setActiveSiteSearch(null);
                     } else if (e.key === 'Escape') {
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
                     className="inline-flex h-5.5 shrink-0 cursor-pointer items-center gap-1 rounded-(--r-sm) border border-(--fnx-accent)/40 bg-(--fnx-accent-bg) px-1.5 text-[10.5px] font-medium text-(--fnx-accent)"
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
                        onClick={(e) => {
                           setPopoverAnchorRight(
                              Math.round(
                                 e.currentTarget.getBoundingClientRect().right,
                              ),
                           );
                           togglePopover('mode');
                        }}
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
                     onClick={(e) => {
                        setPopoverAnchorRight(
                           Math.round(
                              e.currentTarget.getBoundingClientRect().right,
                           ),
                        );
                        togglePopover('zoom');
                     }}
                     title={translate(zh, 'hud.nav.page_zoom')}
                     className={`inline-flex h-5.5 shrink-0 cursor-pointer items-center rounded-(--r-sm) border px-1.5 font-mono text-[10.5px] font-medium tabular-nums transition-colors ${
                        activePopover === 'zoom'
                           ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent)'
                           : 'border-(--fnx-hairline-hover) bg-(--fnx-panel)/80 text-(--fnx-secondary) hover:border-(--fnx-accent)/40 hover:text-(--fnx-fg)'
                     }`}
                  >
                     {zoomInfo.pct}%
                  </button>
               )}

               {/* Copy URL, Dev Responsive/Phone Preview & Star Bookmark */}
               {!omniboxFocused && !isNewTab && (
                  <div className="flex shrink-0 items-center gap-0.5">
                     {(isLoopbackDev || responsiveState.active) && (
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' })
                           }
                           title={translate(zh, 'hud.nav.responsive_mode')}
                           className={`flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors ${
                              responsiveState.active
                                 ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                 : 'text-(--fnx-accent) hover:bg-(--fnx-accent-bg)'
                           }`}
                        >
                           <MonitorSmartphone className="size-3.5" />
                        </button>
                     )}
                     {isLoopbackDev && (
                        <button
                           type="button"
                           onClick={() => {
                              setActivePopover(null);
                              setActiveModal('qr_code');
                           }}
                           title={translate(zh, 'hud.nav.preview_on_phone_qr')}
                           className="flex size-6 cursor-pointer items-center justify-center rounded-md text-(--fnx-accent) hover:bg-(--fnx-accent-bg)"
                        >
                           <Smartphone className="size-3.5" />
                        </button>
                     )}
                     {!isInternal && /^https?:\/\//i.test(curUrl) && (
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
                                 ? translate(zh, 'hud.webapp.open_installed_app', {
                                      v0: installedWebApp.name,
                                   })
                                 : translate(zh, 'hud.webapp.install_site_as_app')
                           }
                           className={`flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors ${
                              installedWebApp
                                 ? 'text-(--fnx-accent) hover:bg-(--fnx-accent-bg)'
                                 : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                           }`}
                        >
                           <AppWindow className="size-3.5" />
                        </button>
                     )}
                     {showCopyBtn && (
                        <button
                           type="button"
                           onClick={() => {
                              navigator.clipboard
                                 ?.writeText(curUrl)
                                 .catch(() => {});
                              showToast(translate(zh, 'hud.nav.copied_url'));
                           }}
                           title={translate(zh, 'hud.nav.copy_url')}
                           className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <Copy className="h-3 w-3" />
                        </button>
                     )}
                     {showStarBtn && !isInternal && (
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'TOGGLE_BOOKMARK',
                                 title: activeTab?.title || curUrl,
                                 url: curUrl,
                              })
                           }
                           title={
                              isBookmarked
                                 ? translate(zh, 'hud.nav.remove_bookmark')
                                 : translate(zh, 'hud.nav.bookmark_page_ctrl_d')
                           }
                           className={`flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-(--fnx-hover) ${
                              isBookmarked
                                 ? 'text-[#fbbf24]'
                                 : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                           }`}
                        >
                           <Star
                              className={`size-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                           />
                        </button>
                     )}
                  </div>
               )}

               {/* Omnibox Live Suggestions Dropdown */}
               {omniboxFocused && suggestions.length > 0 && (
                  <div
                     data-hud-region="overlay"
                     data-hud-radius="12"
                     className={`absolute left-0 right-0 z-50 max-h-[360px] overflow-y-auto rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-1.5 shadow-2xl ${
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
                           <div className="min-w-0 flex-1">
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
               <button
                  key={ext.id}
                  type="button"
                  onClick={() => {
                     if (ext.popup_path || ext.popup)
                        hudIpc({ type: 'OPEN_CHROME_EXT_POPUP', id: ext.id });
                     else if (ext.options_path || ext.options_page)
                        hudIpc({ type: 'OPEN_CHROME_EXT_OPTIONS', id: ext.id });
                  }}
                  title={ext.name}
                  className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) hover:bg-(--fnx-hover)"
               >
                  {ext.icon_data_url ? (
                     <img
                        src={ext.icon_data_url}
                        alt=""
                        className="size-4 rounded-xs"
                     />
                  ) : (
                     <Puzzle className="size-4 text-(--fnx-accent)" />
                  )}
               </button>
            ))}

            {toolbarItems.map((key) => {
               if (key === 'vault') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() =>
                           hudIpc({
                              type: 'NEW_TAB',
                              url: 'fynexo://settings#sec-passwords',
                           })
                        }
                        title={translate(zh, 'hud.nav.password_vault')}
                        className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <KeyRound className="size-3.5" />
                     </button>
                  );
               }
               if (key === 'downloads' && showDlBtn) {
                  const ringCirc = 62.83;
                  const dlPctLabel =
                     dlProgress !== null
                        ? ` (${Math.round(dlProgress * 100)}%)`
                        : '';
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('downloads')}
                        title={`${translate(zh, 'hud.nav.downloads_ctrl_j')}${activeDlCount > 0 ? dlPctLabel : ''}`}
                        className={`relative flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'downloads'
                              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                              : activeDlCount > 0
                                ? 'text-(--fnx-accent) hover:bg-(--fnx-hover)'
                                : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        }`}
                     >
                        {activeDlCount > 0 && (
                           <svg
                              viewBox="0 0 24 24"
                              className={`pointer-events-none absolute inset-0.5 size-6 ${
                                 dlProgress === null ? 'animate-spin' : ''
                              }`}
                              aria-hidden="true"
                           >
                              <circle
                                 cx="12"
                                 cy="12"
                                 r="10"
                                 fill="none"
                                 stroke="currentColor"
                                 strokeOpacity="0.18"
                                 strokeWidth="1.9"
                              />
                              <circle
                                 cx="12"
                                 cy="12"
                                 r="10"
                                 fill="none"
                                 stroke="var(--fnx-accent)"
                                 strokeWidth="2"
                                 strokeLinecap="round"
                                 strokeDasharray={
                                    dlProgress !== null
                                       ? `${ringCirc}`
                                       : '18 45'
                                 }
                                 strokeDashoffset={
                                    dlProgress !== null
                                       ? ringCirc * (1 - dlProgress)
                                       : 0
                                 }
                                 transform="rotate(-90 12 12)"
                                 className="transition-[stroke-dashoffset] duration-200"
                              />
                           </svg>
                        )}
                        <Download
                           className={activeDlCount > 0 ? 'size-3' : 'size-3.5'}
                        />
                     </button>
                  );
               }
               if (key === 'extensions') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('extensions')}
                        title={translate(zh, 'hud.nav.extensions')}
                        className={`flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'extensions'
                              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Puzzle className="size-3.5" />
                     </button>
                  );
               }
               if (key === 'shield' && showShieldBtn) {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('shield')}
                        title={translate(zh, 'hud.nav.adblock_shield')}
                        className={`relative flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'shield'
                              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                              : config.adblock !== false
                                ? 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                                : 'text-(--fnx-muted) opacity-60 hover:bg-(--fnx-hover)'
                        }`}
                     >
                        <Shield className="size-3.5" />
                        {blockedCount > 0 && (
                           <span className="absolute -top-0.5 -right-0.5 rounded-full bg-(--fnx-accent) px-1 font-mono text-[9px] leading-3.5 text-[var(--fnx-on-accent)]">
                              {blockedCount > 99 ? '99+' : blockedCount}
                           </span>
                        )}
                     </button>
                  );
               }
               if (key === 'sidepanel') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => setSidePanelOpen((v) => !v)}
                        title={translate(zh, 'hud.nav.side_panel_alt_s')}
                        className={`flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           sidePanelOpen
                              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        }`}
                     >
                        <PanelRight className="size-3.5" />
                     </button>
                  );
               }
               if (key === 'split') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => hudIpc({ type: 'TOGGLE_SPLIT_VIEW' })}
                        title={translate(zh, 'hud.nav.split_view')}
                        className={`flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           splitTabId > 0
                              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                        }`}
                     >
                        <SquareSplitHorizontal className="size-3.5" />
                     </button>
                  );
               }
               return null;
            })}

            {/* Global Media Control Button (shown whenever any tab has audio or PiP) */}
            {(mediaTabs.length > 0 || activePopover === 'media') && (
               <button
                  type="button"
                  onClick={() => togglePopover('media')}
                  title={translate(zh, 'hud.nav.media_controls')}
                  className={`relative flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                     activePopover === 'media'
                        ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                        : hasUnmutedAudio
                          ? 'text-(--fnx-accent) hover:bg-(--fnx-hover)'
                          : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                  }`}
               >
                  <Music2 className="size-3.5" />
                  {hasUnmutedAudio && (
                     <span className="absolute top-1 right-1 size-1.5 rounded-full bg-(--fnx-accent)" />
                  )}
               </button>
            )}

            {/* Main Menu (⋮) */}
            <button
               type="button"
               onClick={() => togglePopover('main_menu')}
               title={translate(zh, 'hud.nav.main_menu')}
               className={`flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                  activePopover === 'main_menu'
                     ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                     : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
               }`}
            >
               <MoreVertical className="size-3.5" />
            </button>
         </div>
      </div>
   );
};
