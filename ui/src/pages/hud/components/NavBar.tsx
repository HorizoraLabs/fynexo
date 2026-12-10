import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   ArrowLeft,
   ArrowRight,
   Columns2,
   Copy,
   Download,
   Globe,
   KeyRound,
   Lock,
   MoreVertical,
   PanelRight,
   Puzzle,
   RotateCw,
   Search,
   Shield,
   Sparkles,
   Star,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import {
   currentEngineObj,
   evalSafeMathExpr,
   formatHost,
   getBangs,
   resolveQuery,
} from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';

interface OmniSuggest {
   key: string;
   label: string;
   sub?: string;
   url?: string;
   kind: 'math' | 'bang' | 'bookmark' | 'history' | 'remote' | 'search';
   run: () => void;
}

const DEFAULT_TOOLBAR = ['shield', 'downloads', 'sidepanel'];

export const NavBar: React.FC<{ compact?: boolean }> = ({
   compact = false,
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
            sub: zh ? '点击复制计算结果' : 'Click to copy result',
            kind: 'math',
            run: () => {
               navigator.clipboard?.writeText(mathRes.text).catch(() => {});
               showToast(
                  zh
                     ? `已复制结果：${mathRes.text}`
                     : `Copied: ${mathRes.text}`,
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

   const activeDlCount = downloads.filter(
      (d) => d.status === 'downloading',
   ).length;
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
      return formatHost(curUrl) || curUrl;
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
         className="relative flex w-full items-center gap-1.5 px-2"
         style={{ height: String(topbarStyle.height || '38px') }}
      >
         {/* Left Nav Buttons */}
         <div className="flex shrink-0 items-center gap-0.5">
            <button
               type="button"
               disabled={!canBack}
               onClick={() => hudIpc({ type: 'GO_BACK' })}
               title={zh ? '后退 (Alt+←)' : 'Back (Alt+Left)'}
               className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
            >
               <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
               type="button"
               disabled={!canForward}
               onClick={() => hudIpc({ type: 'GO_FORWARD' })}
               title={zh ? '前进 (Alt+→)' : 'Forward (Alt+Right)'}
               className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg) disabled:cursor-default disabled:opacity-30"
            >
               <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
               type="button"
               onClick={() => hudIpc({ type: 'RELOAD' })}
               title={zh ? '刷新 (Ctrl+R)' : 'Reload (Ctrl+R)'}
               className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-muted) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
            >
               <RotateCw className="h-3.5 w-3.5" />
            </button>
         </div>

         {/* Omnibox — borderless at rest, illuminates softly on hover/focus */}
         <div
            className={`relative flex min-w-0 flex-1 items-center ${
               String(addrStyle.position || 'center') === 'center' && !compact
                  ? 'justify-center'
                  : 'justify-start'
            }`}
         >
            <div
               data-fnx="omnibox"
               className={`relative flex w-full items-center gap-1.5 rounded-(--r-md) border px-2.5 transition-all duration-150 ${
                  omniboxFocused
                     ? 'border-(--fnx-accent)/75 bg-(--fnx-surface) shadow-xs ring-2 ring-(--fnx-accent)/18'
                     : 'border-transparent bg-(--fnx-surface)/75 hover:border-[var(--fnx-hairline)] hover:bg-(--fnx-surface)'
               }`}
               style={{
                  height: String(addrStyle.height || '28px'),
                  maxWidth: compact
                     ? '380px'
                     : String(addrStyle.mode === 'pill' ? '620px' : '740px'),
               }}
            >
               {/* Lock / Site Info */}
               {config.show_addr_lock !== false && (
                  <button
                     type="button"
                     onClick={() => togglePopover('site_info')}
                     title={zh ? '站点信息与权限' : 'Site info & permissions'}
                     className="flex h-5.5 w-5.5 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
                  >
                     {isInternal ? (
                        <Sparkles className="h-3 w-3 text-(--fnx-accent)" />
                     ) : isHttps ? (
                        <Lock className="h-3 w-3 text-[#34d399]" />
                     ) : (
                        <Globe className="h-3 w-3" />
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
                     zh ? '搜索或输入网址' : 'Search or enter address'
                  }
                  spellCheck={false}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-[12.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
               />

               {/* Active Contextual Mode pill (only shown when explicitly locked to a named mode) */}
               {activeMode &&
                  config.active_mode &&
                  config.active_mode !== 'auto' &&
                  config.active_mode !== 'off' &&
                  !omniboxFocused && (
                     <button
                        type="button"
                        onClick={() => togglePopover('mode')}
                        className="hidden shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--fnx-border-hover)] bg-[var(--fnx-elevated)] px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-secondary) hover:text-(--fnx-fg) sm:inline-flex"
                        title={zh ? '切换场景模式' : 'Switch Contextual Mode'}
                     >
                        <span>
                           {zh
                              ? activeMode.name_zh || activeMode.id
                              : activeMode.name_en || activeMode.id}
                        </span>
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
                              showToast(zh ? '已复制当前网址' : 'Copied URL');
                           }}
                           title={zh ? '复制链接' : 'Copy URL'}
                           className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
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
                                 ? zh
                                    ? '移出书签'
                                    : 'Remove bookmark'
                                 : zh
                                   ? '添加书签 (Ctrl+D)'
                                   : 'Bookmark page (Ctrl+D)'
                           }
                           className={`flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded hover:bg-[var(--fnx-hover)] ${
                              isBookmarked
                                 ? 'text-[#fbbf24]'
                                 : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                           }`}
                        >
                           <Star
                              className={`h-3 w-3 ${isBookmarked ? 'fill-current' : ''}`}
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
                           ? 'bottom-[calc(100%+6px)]'
                           : 'top-[calc(100%+6px)]'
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
                                 ? 'bg-[var(--fnx-hover)] text-(--fnx-fg)'
                                 : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)]'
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
         <div className="flex shrink-0 items-center gap-0.5">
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
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) hover:bg-[var(--fnx-hover)]"
               >
                  {ext.icon_data_url ? (
                     <img
                        src={ext.icon_data_url}
                        alt=""
                        className="h-4 w-4 rounded-xs"
                     />
                  ) : (
                     <Puzzle className="h-3.5 w-3.5 text-(--fnx-accent)" />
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
                        title={zh ? '密码保险库' : 'Password Vault'}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
                     >
                        <KeyRound className="h-3.5 w-3.5" />
                     </button>
                  );
               }
               if (key === 'downloads' && showDlBtn) {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('downloads')}
                        title={zh ? '下载 (Ctrl+J)' : 'Downloads (Ctrl+J)'}
                        className={`relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'downloads'
                              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Download className="h-3.5 w-3.5" />
                        {activeDlCount > 0 && (
                           <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-(--fnx-accent)" />
                        )}
                     </button>
                  );
               }
               if (key === 'extensions') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('extensions')}
                        title={zh ? '扩展与模块' : 'Extensions'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'extensions'
                              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Puzzle className="h-3.5 w-3.5" />
                     </button>
                  );
               }
               if (key === 'shield' && showShieldBtn) {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => togglePopover('shield')}
                        title={zh ? '广告拦截与安全护盾' : 'Adblock Shield'}
                        className={`relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           activePopover === 'shield'
                              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                              : config.adblock !== false
                                ? 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                                : 'text-(--fnx-muted) opacity-60 hover:bg-[var(--fnx-hover)]'
                        }`}
                     >
                        <Shield className="h-3.5 w-3.5" />
                        {blockedCount > 0 && (
                           <span className="absolute -top-0.5 -right-0.5 rounded-full bg-(--fnx-accent) px-1 font-mono text-[9px] leading-[13px] text-[var(--fnx-on-accent)]">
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
                        title={zh ? '侧边栏 (Alt+S)' : 'Side Panel (Alt+S)'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           sidePanelOpen
                              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                        }`}
                     >
                        <PanelRight className="h-3.5 w-3.5" />
                     </button>
                  );
               }
               if (key === 'split') {
                  return (
                     <button
                        key={key}
                        type="button"
                        onClick={() => hudIpc({ type: 'TOGGLE_SPLIT_VIEW' })}
                        title={zh ? '分屏视图' : 'Split View'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                           splitTabId > 0
                              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                              : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                        }`}
                     >
                        <Columns2 className="h-3.5 w-3.5" />
                     </button>
                  );
               }
               return null;
            })}

            {/* Main Menu (⋮) */}
            <button
               type="button"
               onClick={() => togglePopover('main_menu')}
               title={zh ? '主菜单' : 'Main menu'}
               className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-(--r-md) transition-colors ${
                  activePopover === 'main_menu'
                     ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                     : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
               }`}
            >
               <MoreVertical className="h-3.5 w-3.5" />
            </button>
         </div>
      </div>
   );
};
