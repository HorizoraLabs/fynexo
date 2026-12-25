import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   Calculator,
   Clock,
   Search,
   Sparkles,
   Star,
   Terminal,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   evalSafeMathExpr,
   fillQueryTemplate,
   formatHost,
   getBangs,
   getEngines,
   getPlatform,
   resolveQuery,
   sendIpc,
} from '@/lib/ipc';
import type { AppConfig, BookmarkItem, HistoryItem } from '@/lib/types';
import { translate } from '@/lib/i18n';

interface SuggestEntry {
   kind:
      | 'math'
      | 'command'
      | 'bookmark'
      | 'history'
      | 'recent'
      | 'remote'
      | 'bang';
   key: string;
   label: string;
   sub?: string;
   url?: string;
   query?: string;
   run: () => void;
   onRemove?: () => void;
}

interface SearchOmniboxProps {
   config: AppConfig;
   bookmarks: BookmarkItem[];
   historyItems: HistoryItem[];
   recentSearches: string[];
   zh: boolean;
   onConfigPatch: (patch: Partial<AppConfig>) => void;
   autoFocus?: boolean;
   showBangs?: boolean;
}

export const SearchOmnibox: React.FC<SearchOmniboxProps> = ({
   config,
   bookmarks,
   historyItems,
   recentSearches,
   zh,
   onConfigPatch,
   autoFocus = true,
   showBangs = false,
}) => {
   const [value, setValue] = useState('');
   const [focused, setFocused] = useState(false);
   const [suggestOpen, setSuggestOpen] = useState(false);
   const [engineOpen, setEngineOpen] = useState(false);
   const [activeIdx, setActiveIdx] = useState(-1);
   const [remoteItems, setRemoteItems] = useState<string[]>([]);

   const isMobile = getPlatform() === 'mobile';
   const inputRef = useRef<HTMLInputElement>(null);
   const wrapRef = useRef<HTMLDivElement>(null);
   const reqSeqRef = useRef(0);
   const remoteCacheRef = useRef<Map<string, string[]>>(new Map());

   const engines = useMemo(() => getEngines(config), [config]);
   const bangs = useMemo(() => getBangs(config), [config]);
   const activeEngine = useMemo(() => currentEngineObj(config), [config]);

   useEffect(() => {
      if (config.incognito) remoteCacheRef.current.clear();
   }, [config.incognito]);

   useEffect(() => {
      if (autoFocus && window.innerWidth > 768) {
         requestAnimationFrame(() => inputRef.current?.focus());
      }
   }, [autoFocus]);

   useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
         const tag = (e.target as HTMLElement | null)?.tagName || '';
         if (
            e.key === '/' &&
            tag !== 'INPUT' &&
            tag !== 'TEXTAREA' &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
         ) {
            e.preventDefault();
            setSuggestOpen(true);
            inputRef.current?.focus();
         }
      };
      const onDocClick = (e: MouseEvent) => {
         if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
            setFocused(false);
            setSuggestOpen(false);
            setEngineOpen(false);
         }
      };
      window.addEventListener('keydown', onKeyDown);
      document.addEventListener('mousedown', onDocClick);
      return () => {
         window.removeEventListener('keydown', onKeyDown);
         document.removeEventListener('mousedown', onDocClick);
      };
   }, []);

   // Bridge for remote suggestions from Rust / Android
   useEffect(() => {
      (window as Record<string, unknown>).__fynexo_on_newtab_suggestions__ =
         (payload?: {
            req_id?: number;
            query?: string;
            suggestions?: string[];
            items?: string[];
         }) => {
            if (!payload || payload.req_id !== reqSeqRef.current) return;
            const rawList = Array.isArray(payload.suggestions)
               ? payload.suggestions
               : Array.isArray(payload.items)
                 ? payload.items
                 : [];
            const list = rawList.slice(0, 6);
            if (payload.query)
               remoteCacheRef.current.set(
                  `${activeEngine.id}:${payload.query}`,
                  list,
               );
            setRemoteItems(list);
         };
   }, [activeEngine.id]);

   // Debounced remote suggestions fetch
   useEffect(() => {
      const raw = value.trim();
      if (
         !focused ||
         !raw ||
         raw.length < 2 ||
         config.incognito ||
         config.search_suggestions_enabled === false ||
         config.search_suggestions === false ||
         raw.startsWith('>') ||
         raw.startsWith('!') ||
         /^https?:\/\//i.test(raw) ||
         evalSafeMathExpr(raw)
      ) {
         setRemoteItems([]);
         return;
      }
      const cacheKey = `${activeEngine.id}:${raw}`;
      const cached = remoteCacheRef.current.get(cacheKey);
      if (cached) {
         setRemoteItems(cached);
         return;
      }
      const t = window.setTimeout(() => {
         const reqId = ++reqSeqRef.current;
         const androidFn = (window as Record<string, unknown>)
            .__fynexo_try_android_suggest__;
         if (
            typeof androidFn === 'function' &&
            (androidFn as (a: number, b: string, c: string) => boolean)(
               reqId,
               activeEngine.id,
               raw,
            )
         ) {
            return;
         }
         sendIpc({
            type: 'FETCH_SEARCH_SUGGESTIONS',
            req_id: reqId,
            engine: activeEngine.id,
            query: raw,
            source: 'newtab',
         });
      }, 150);
      return () => window.clearTimeout(t);
   }, [
      value,
      focused,
      activeEngine.id,
      config.incognito,
      config.search_suggestions,
      config.search_suggestions_enabled,
   ]);

   const navigateWithQuery = (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;
      if (
         !trimmed.startsWith('fynexo://') &&
         !/^https?:\/\//i.test(trimmed) &&
         !trimmed.includes('.')
      ) {
         sendIpc({
            type: 'RECORD_SEARCH',
            query: trimmed,
            incognito: !!config.incognito,
         });
      }
      const target = resolveQuery(trimmed, config, activeEngine.id);
      if (target) sendIpc({ type: 'NAVIGATE', url: target });
   };

   const suggestions = useMemo<SuggestEntry[]>(() => {
      if (!focused) return [];
      const raw = value.trim();
      const q = raw.toLowerCase();
      const out: SuggestEntry[] = [];

      if (raw.startsWith('>')) {
         const cmdQ = raw.slice(1).trim().toLowerCase();
         const commands = [
            {
               id: 'settings',
               label: translate(zh, 'newtab.searchomnibox.open_preferences'),
               kw: 'settings preferences 设置 偏好',
               run: () =>
                  sendIpc({ type: 'NAVIGATE', url: 'fynexo://settings' }),
            },
            {
               id: 'dark',
               label: translate(
                  zh,
                  'newtab.searchomnibox.toggle_smart_force_dark',
               ),
               kw: 'dark theme 暗黑 夜间',
               run: () => {
                  const next = !config.force_dark;
                  onConfigPatch({ force_dark: next });
                  sendIpc({ type: 'PATCH_HUD_PREFS', force_dark: next });
               },
            },
            {
               id: 'adblock',
               label: translate(
                  zh,
                  'newtab.searchomnibox.toggle_adblock_shield',
               ),
               kw: 'adblock shield 广告 拦截',
               run: () => {
                  const next = config.adblock === false;
                  onConfigPatch({ adblock: next });
                  sendIpc({ type: 'PATCH_HUD_PREFS', adblock: next });
               },
            },
            {
               id: 'lang',
               label: translate(
                  zh,
                  'newtab.searchomnibox.switch_interface_language',
               ),
               kw: 'language zh en 语言 中文 英文',
               run: () => {
                  const next = translate(zh, 'newtab.searchomnibox.zh');
                  onConfigPatch({ language: next });
                  sendIpc({ type: 'PATCH_HUD_PREFS', language: next });
               },
            },
            {
               id: 'clear-hist',
               label: translate(
                  zh,
                  'newtab.searchomnibox.clear_browsing_history',
               ),
               kw: 'clear history 清空 历史',
               run: () => sendIpc({ type: 'CLEAR_HISTORY' }),
            },
         ];
         for (const c of commands) {
            if (
               !cmdQ ||
               c.label.toLowerCase().includes(cmdQ) ||
               c.kw.includes(cmdQ)
            ) {
               out.push({
                  kind: 'command',
                  key: `cmd-${c.id}`,
                  label: c.label,
                  sub: translate(zh, 'newtab.searchomnibox.command'),
                  run: c.run,
               });
            }
         }
         return out;
      }

      const math = evalSafeMathExpr(raw);
      if (math) {
         out.push({
            kind: 'math',
            key: 'math',
            label: `= ${math.text}`,
            sub: translate(zh, 'newtab.searchomnibox.click_to_copy_result'),
            run: () => {
               navigator.clipboard
                  ?.writeText(String(math.value))
                  .catch(() => {});
               setValue(String(math.value));
            },
         });
      }

      if (raw.startsWith('!')) {
         for (const b of bangs) {
            const trig = (
               b.trigger.startsWith('!') ? b.trigger : `!${b.trigger}`
            ).toLowerCase();
            if (trig.startsWith(q.split(' ')[0])) {
               const rest = raw.includes(' ')
                  ? raw.slice(raw.indexOf(' ') + 1).trim()
                  : '';
               out.push({
                  kind: 'bang',
                  key: `bang-${trig}`,
                  label: rest ? `${b.name}: ${rest}` : `${trig}  ${b.name}`,
                  sub: b.url,
                  run: () => {
                     if (!rest) {
                        setValue(`${trig} `);
                        inputRef.current?.focus();
                     } else {
                        sendIpc({
                           type: 'NAVIGATE',
                           url: fillQueryTemplate(
                              b.url,
                              encodeURIComponent(rest),
                           ),
                        });
                     }
                  },
               });
            }
         }
      }

      if (!raw) {
         for (const sq of recentSearches.slice(0, 5)) {
            out.push({
               kind: 'recent',
               key: `rec-${sq}`,
               label: sq,
               query: sq,
               sub: translate(zh, 'newtab.searchomnibox.recent_search'),
               run: () => navigateWithQuery(sq),
               onRemove: () => sendIpc({ type: 'REMOVE_SEARCH', query: sq }),
            });
         }
         return out;
      }

      // Matching bookmarks
      for (const b of bookmarks) {
         if (out.length >= 8) break;
         if (
            String(b.title || '')
               .toLowerCase()
               .includes(q) ||
            String(b.url || '')
               .toLowerCase()
               .includes(q)
         ) {
            out.push({
               kind: 'bookmark',
               key: `bm-${b.url}`,
               label: b.title || formatHost(b.url),
               sub: formatHost(b.url),
               url: b.url,
               run: () => sendIpc({ type: 'NAVIGATE', url: b.url }),
            });
         }
      }

      // Matching history
      for (const h of historyItems) {
         if (out.length >= 8) break;
         if (out.some((x) => x.url === h.url)) continue;
         if (
            String(h.title || '')
               .toLowerCase()
               .includes(q) ||
            String(h.url || '')
               .toLowerCase()
               .includes(q)
         ) {
            out.push({
               kind: 'history',
               key: `hist-${h.url}`,
               label: h.title || formatHost(h.url),
               sub: formatHost(h.url),
               url: h.url,
               run: () => sendIpc({ type: 'NAVIGATE', url: h.url }),
               onRemove: () =>
                  sendIpc({ type: 'DELETE_HISTORY_ITEM', url: h.url }),
            });
         }
      }

      // Remote suggestions
      for (const s of remoteItems) {
         if (out.length >= 10) break;
         if (s.toLowerCase() === q) continue;
         out.push({
            kind: 'remote',
            key: `rem-${s}`,
            label: s,
            sub: activeEngine.name,
            run: () => navigateWithQuery(s),
         });
      }

      return out;
   }, [
      focused,
      value,
      bookmarks,
      historyItems,
      recentSearches,
      remoteItems,
      bangs,
      config,
      activeEngine,
      zh,
   ]);

   useEffect(() => {
      setActiveIdx(-1);
   }, [value, focused]);

   const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown') {
         if (suggestions.length > 0) {
            e.preventDefault();
            setActiveIdx((i) => (i + 1) % suggestions.length);
         }
      } else if (e.key === 'ArrowUp') {
         if (suggestions.length > 0) {
            e.preventDefault();
            setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
         }
      } else if (e.key === 'Enter') {
         e.preventDefault();
         if (activeIdx >= 0 && suggestions[activeIdx]) {
            suggestions[activeIdx].run();
         } else {
            navigateWithQuery(value);
         }
      } else if (e.key === 'Escape') {
         setFocused(false);
         setEngineOpen(false);
         inputRef.current?.blur();
      }
   };

   return (
      <div
         ref={wrapRef}
         data-fnx="search-wrap"
         className="relative z-30 flex w-full flex-col items-center gap-2.5"
      >
         <div className="relative w-full">
            <div
               data-fnx="search-box"
               className={`flex h-[46px] w-full items-center gap-2 rounded-[10px] border px-3 transition-all duration-150 ${
                  focused
                     ? 'border-[var(--nt-accent)]/80 bg-[var(--fnx-surface)] ring-2 ring-[var(--nt-accent-soft)]'
                     : 'border-[var(--nt-hairline-hover)] bg-[color-mix(in_srgb,var(--fnx-surface)_84%,var(--fnx-bg))] hover:border-[var(--fnx-border-hover)]'
               }`}
            >
               {/* Search icon doubles as subtle search engine switcher */}
               <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={engineOpen}
                  aria-label={activeEngine.name}
                  title={translate(
                     zh,
                     'newtab.searchomnibox.switch_engine_hint',
                     { v0: activeEngine.name },
                  )}
                  onClick={() => setEngineOpen((o) => !o)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--nt-faint)] hover:bg-[var(--nt-hover)] hover:text-[var(--nt-fg)] cursor-pointer transition-colors"
               >
                  <Search className="h-[15px] w-[15px]" />
               </button>

               <input
                  ref={inputRef}
                  type="text"
                  value={value}
                  onChange={(e) => {
                     setValue(e.target.value);
                     setSuggestOpen(true);
                  }}
                  onClick={() => setSuggestOpen(true)}
                  onFocus={() => {
                     setFocused(true);
                     setEngineOpen(false);
                  }}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  enterKeyHint="go"
                  placeholder={translate(
                     zh,
                     'newtab.searchomnibox.search_web_or_url',
                  )}
                  className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--nt-fg)] placeholder:text-[var(--nt-faint)] outline-none"
               />

               {value && (
                  <button
                     type="button"
                     onClick={() => {
                        setValue('');
                        inputRef.current?.focus();
                     }}
                     aria-label={translate(zh, 'newtab.searchomnibox.clear')}
                     className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--nt-faint)] hover:bg-[var(--nt-hover)] hover:text-[var(--nt-fg)] cursor-pointer"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               )}

               <button
                  type="button"
                  onClick={() => navigateWithQuery(value)}
                  title={translate(zh, 'newtab.searchomnibox.go_enter')}
                  className={`inline-flex h-7 shrink-0 items-center justify-center rounded-md border px-2 text-[11px] font-medium cursor-pointer transition-colors sm:h-6 ${
                     value.trim()
                        ? 'border-[var(--nt-accent)]/55 bg-[var(--nt-accent-soft)] text-[var(--nt-accent)] hover:bg-[var(--nt-accent)] hover:text-[var(--nt-on-accent)]'
                        : 'border-[var(--nt-hairline)] bg-[var(--fnx-panel)]/75 text-[var(--nt-faint)] hover:border-[var(--nt-hairline-hover)] hover:text-[var(--nt-fg)]'
                  }`}
               >
                  {isMobile ? (zh ? '前往' : 'Go') : 'Enter'}
               </button>
            </div>

            {/* Engine dropdown */}
            {engineOpen && (
               <div
                  role="listbox"
                  className="fnx-anim-pop absolute left-0 top-[calc(100%+6px)] z-50 min-w-[196px] rounded-(--r-lg) border border-[var(--nt-hairline-hover)] bg-[var(--nt-surface)] p-1.5 shadow-xl"
               >
                  {engines.map((eng) => {
                     const isCur = eng.id === activeEngine.id;
                     return (
                        <button
                           key={eng.id}
                           type="button"
                           role="option"
                           aria-selected={isCur}
                           onClick={() => {
                              onConfigPatch({ search_engine: eng.id });
                              sendIpc({
                                 type: 'PATCH_HUD_PREFS',
                                 search_engine: eng.id,
                              });
                              setEngineOpen(false);
                              inputRef.current?.focus();
                           }}
                           className={`flex w-full items-center justify-between rounded-[var(--r-md)] px-2.5 py-2 text-left text-[var(--t-sm)] font-medium cursor-pointer transition-colors ${
                              isCur
                                 ? 'bg-[var(--nt-accent-soft)] text-[var(--nt-fg)]'
                                 : 'text-[var(--nt-dim)] hover:bg-[var(--nt-hover)] hover:text-[var(--nt-fg)]'
                           }`}
                        >
                           <span>{eng.name}</span>
                           {isCur && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[var(--nt-accent)]" />
                           )}
                        </button>
                     );
                  })}
               </div>
            )}

            {/* Suggestions dropdown */}
            {focused &&
               suggestOpen &&
               suggestions.length > 0 &&
               !engineOpen && (
                  <div
                     data-fnx="search-suggest"
                     className="fnx-anim-pop absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-[340px] overflow-y-auto rounded-(--r-lg) border border-[var(--nt-hairline-hover)] bg-[var(--nt-surface)] p-1.5 text-left shadow-2xl"
                  >
                     {suggestions.map((item, i) => (
                        <div
                           key={item.key}
                           onMouseDown={(e) => {
                              e.preventDefault();
                              item.run();
                           }}
                           onMouseEnter={() => setActiveIdx(i)}
                           className={`group flex items-center justify-between gap-2.5 rounded-[var(--r-md)] px-2.5 py-2 cursor-pointer transition-colors ${
                              i === activeIdx
                                 ? 'bg-[var(--nt-hover)] text-[var(--nt-fg)]'
                                 : 'text-[var(--nt-dim)] hover:bg-[var(--nt-hover)]'
                           }`}
                        >
                           <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              {item.url ? (
                                 <SiteEmblem
                                    url={item.url}
                                    title={item.label}
                                    incognito={!!config.incognito}
                                    size="sm"
                                 />
                              ) : (
                                 <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-[var(--nt-elevated)] text-[var(--nt-accent)]">
                                    {item.kind === 'math' ? (
                                       <Calculator className="h-3.5 w-3.5" />
                                    ) : item.kind === 'command' ? (
                                       <Terminal className="h-3.5 w-3.5" />
                                    ) : item.kind === 'bang' ? (
                                       <Sparkles className="h-3.5 w-3.5" />
                                    ) : item.kind === 'recent' ? (
                                       <Clock className="h-3.5 w-3.5" />
                                    ) : (
                                       <Search className="h-3.5 w-3.5" />
                                    )}
                                 </span>
                              )}
                              <div className="flex-1 min-w-0">
                                 <div className="truncate text-[var(--t-sm)] font-medium text-[var(--nt-fg)]">
                                    {item.label}
                                 </div>
                                 {item.sub && (
                                    <div className="truncate text-[var(--t-2xs)] text-[var(--nt-faint)]">
                                       {item.sub}
                                    </div>
                                 )}
                              </div>
                           </div>
                           <div className="flex items-center gap-1 shrink-0">
                              {item.kind === 'bookmark' && (
                                 <Star className="h-3 w-3 text-[var(--fnx-warning)]" />
                              )}
                              {item.onRemove && (
                                 <button
                                    type="button"
                                    onMouseDown={(e) => {
                                       e.preventDefault();
                                       e.stopPropagation();
                                       item.onRemove?.();
                                    }}
                                    className="rounded p-1 text-[var(--nt-faint)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-fg)] cursor-pointer"
                                 >
                                    <X className="w-3 h-3" />
                                 </button>
                              )}
                           </div>
                        </div>
                     ))}
                  </div>
               )}
         </div>

         {/* Quick Bangs Bar (opt-in from Start Page settings; typing "!" always works) */}
         {showBangs && bangs.length > 0 && (
            <div className="flex flex-wrap items-center justify-center max-w-full gap-1 mt-1">
               {bangs.slice(0, 6).map((b) => {
                  const trig = b.trigger.startsWith('!')
                     ? b.trigger
                     : `!${b.trigger}`;
                  return (
                     <button
                        key={trig}
                        type="button"
                        onClick={() => {
                           setValue(`${trig} `);
                           setFocused(true);
                           setSuggestOpen(true);
                           inputRef.current?.focus();
                        }}
                        className="group inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-1.5 py-0.5 text-[var(--t-xs)] transition-colors hover:border-[var(--nt-hairline)] hover:bg-[var(--nt-surface)]/80"
                     >
                        <kbd className="inline-flex items-center rounded-[var(--r-xs)] border border-[color-mix(in_srgb,var(--nt-accent)_22%,var(--nt-hairline))] bg-[color-mix(in_srgb,var(--nt-accent)_9%,transparent)] px-1.5 py-[1px] font-mono text-[10.5px] font-medium leading-tight text-[color-mix(in_srgb,var(--nt-accent)_84%,var(--nt-fg))] transition-colors group-hover:border-[color-mix(in_srgb,var(--nt-accent)_42%,transparent)] group-hover:text-[var(--nt-accent)]">
                           {trig}
                        </kbd>
                        <span className="text-[color-mix(in_srgb,var(--nt-fg)_48%,transparent)] transition-colors group-hover:text-[var(--nt-fg)]">
                           {b.name}
                        </span>
                     </button>
                  );
               })}
            </div>
         )}
      </div>
   );
};
