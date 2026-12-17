import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ArrowLeft,
   ArrowRight,
   ChevronLeft,
   ChevronRight,
   Copy,
   Download,
   Globe,
   KeyRound,
   Lock,
   MoreVertical,
   PanelLeft,
   PanelRight,
   Puzzle,
   RotateCw,
   Search,
   Shield,
   Sparkles,
   SquareSplitHorizontal,
   Star,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   evalSafeMathExpr,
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
      activeTab,
      activeMode,
      zh,
      canBack,
      canForward,
      downloads,
      pageBlocked,
      remoteSuggestions,
      activePopover,
      setActivePopover,
      setPopoverAnchorRight,
      sidePanelOpen,
      setSidePanelOpen,
      splitTabId,
      omniboxFocused,
      setOmniboxFocused,
      omniboxTriggerSeq,
      showToast,
   } = useHud();

   const [draft, setDraft] = useState('');
   const [selIdx, setSelIdx] = useState(-1);
   const inputRef = useRef<HTMLInputElement | null>(null);
   const reqSeqRef = useRef(0);

   const curUrl = activeTab?.url || '';
   const isInternal = curUrl.startsWith('fynexo://');
   const isHttps = curUrl.startsWith('https://');
   const isNewTab = curUrl === 'fynexo://newtab' || curUrl === '';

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
      if (!omniboxFocused) return [];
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

   const togglePopover = (p: typeof activePopover) => {
      setOmniboxFocused(false);
      if (p === 'shield') {
         hudIpc({ type: 'GET_PAGE_BLOCKED_HOSTS', host: formatHost(curUrl) });
      }
      if (p === 'site_info' && curUrl && !isInternal) {
         hudIpc({ type: 'GET_SITE_COOKIES', uri: curUrl });
      }
      setActivePopover(activePopover === p ? null : p);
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
               onClick={() => hudIpc({ type: 'GO_BACK' })}
               title={translate(zh, 'hud.nav.back_alt_left')}
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
            >
               <ChevronLeft className="size-4.5" />
            </button>
            <button
               type="button"
               disabled={!canForward}
               onClick={() => hudIpc({ type: 'GO_FORWARD' })}
               title={translate(zh, 'hud.nav.forward_alt_right')}
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
            >
               <ChevronRight className="size-4.5" />
            </button>
            <button
               type="button"
               onClick={() => hudIpc({ type: 'RELOAD' })}
               title={translate(zh, 'hud.nav.reload_ctrl_r')}
               className="flex size-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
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
                     className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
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

               {/* Input */}
               <input
                  ref={inputRef}
                  type="text"
                  value={omniboxFocused ? draft : displayAddress}
                  onFocus={() => {
                     setOmniboxFocused(true);
                     setDraft(isNewTab ? '' : curUrl);
                     setActivePopover(null);
                     requestAnimationFrame(() => inputRef.current?.select());
                  }}
                  onChange={(e) => {
                     setDraft(e.target.value);
                     setSelIdx(-1);
                  }}
                  onKeyDown={(e) => {
                     if (e.key === 'Escape') {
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
                        if (selIdx >= 0 && suggestions[selIdx]) {
                           suggestions[selIdx].run();
                        } else {
                           navigate(draft);
                        }
                     }
                  }}
                  placeholder={
                     translate(zh, 'hud.nav.search_or_enter_address')
                  }
                  spellCheck={false}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-xs text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
               />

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

               {/* Copy URL & Star Bookmark */}
               {!omniboxFocused && !isNewTab && (
                  <div className="flex shrink-0 items-center gap-0.5">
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
                           className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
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
