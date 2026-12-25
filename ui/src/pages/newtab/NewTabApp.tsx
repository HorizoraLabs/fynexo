import React, {
   useCallback,
   useEffect,
   useLayoutEffect,
   useMemo,
   useState,
} from 'react';
import { Plus, Shield, Trash2, X } from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { OnboardingModal } from './OnboardingModal';
import { SearchOmnibox } from './SearchOmnibox';
import { WidgetsGrid } from './WidgetsGrid';
import {
   formatHost,
   formatTimeAgo,
   getBootPayload,
   getPlatform,
   isZhLocale,
   normalizeUrlInput,
   sendIpc,
   syncDocLangAndTitle,
} from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import type {
   AppConfig,
   BookmarkItem,
   BootPayload,
   ComponentStyles,
   HistoryItem,
   NewTabPrefs,
   ThemeColors,
} from '@/lib/types';
import { translate } from '@/lib/i18n';

const DEFAULT_NEWTAB_TITLE = 'Fynexo';
const DEFAULT_NEWTAB_SUBTITLE =
   'Modular studio browser · Deeply customizable UI & workflows';

function greetingForHour(hour: number, zh: boolean): string {
   if (hour >= 5 && hour < 12) return translate(zh, 'newtab.good_morning');
   if (hour >= 12 && hour < 14) return translate(zh, 'newtab.good_afternoon');
   if (hour >= 14 && hour < 18) return translate(zh, 'newtab.good_afternoon_2');
   if (hour >= 18 && hour < 23) return translate(zh, 'newtab.good_evening');
   return translate(zh, 'newtab.good_night');
}

export const NewTabApp: React.FC = () => {
   const initial = useMemo(() => getBootPayload(), []);
   const isMobile = getPlatform() === 'mobile';
   const [config, setConfig] = useState<AppConfig>(initial.config || {});
   const [styles, setStyles] = useState<ComponentStyles>(initial.styles || {});
   const [activeTheme, setActiveTheme] = useState<ThemeColors>(
      initial.active_theme || {},
   );
   const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(
      Array.isArray(initial.bookmarks) ? initial.bookmarks : [],
   );
   const [historyItems, setHistoryItems] = useState<HistoryItem[]>(
      Array.isArray(initial.history) ? initial.history : [],
   );
   const [recentSearches, setRecentSearches] = useState<string[]>(
      Array.isArray(initial.recent_searches) ? initial.recent_searches : [],
   );
   const [blockedAds, setBlockedAds] = useState<number>(
      Number(initial.blocked_ads) || 0,
   );

   const [now, setNow] = useState(() => new Date());
   const [addBarOpen, setAddBarOpen] = useState(false);
   const [addTitle, setAddTitle] = useState('');
   const [addUrl, setAddUrl] = useState('');
   const [bmEditMode, setBmEditMode] = useState(false);
   const [clearHistArmed, setClearHistArmed] = useState(false);
   const [obDismissed, setObDismissed] = useState(false);

   const { message, visible, showToast } = useToast();
   const zh = isZhLocale(config.language);
   const nt: NewTabPrefs = styles.newtab || {};

   // Tick clock aligned to minute boundaries
   useEffect(() => {
      let timer = 0;
      const schedule = () => {
         const delay = Math.max(250, 60000 - (Date.now() % 60000) + 40);
         timer = window.setTimeout(() => {
            setNow(new Date());
            schedule();
         }, delay);
      };
      schedule();
      return () => window.clearTimeout(timer);
   }, []);

   // Apply theme, tokens, wallpaper, and document title synchronously before first paint
   // (prevents dark->light flash on Alabaster / Sand themes when opening a new tab)
   useLayoutEffect(() => {
      applyThemeAndTokens(
         styles,
         activeTheme,
         config,
         '__fynexo_newtab_custom_css__',
         nt.custom_css,
      );
      const root = document.documentElement;
      const rawBg = String(nt.background_image || '').trim();
      if (rawBg) {
         const isCssFn =
            /^(?:url|linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient)\s*\(/i.test(
               rawBg,
            );
         const safeCssBg = isCssFn
            ? rawBg
            : /^(?:https?:\/\/|data:image\/)/i.test(rawBg)
              ? `url("${rawBg.replace(/"/g, '\\"')}")`
              : '';
         if (safeCssBg) {
            const dimPct =
               nt.background_dim !== undefined ? Number(nt.background_dim) : 45;
            const dimVal =
               Math.max(
                  0,
                  Math.min(90, Number.isFinite(dimPct) ? dimPct : 45),
               ) / 100;
            const blurVal = Math.max(
               0,
               Math.min(24, Number(nt.background_blur) || 0),
            );
            root.style.setProperty('--nt-wallpaper-img', safeCssBg);
            root.style.setProperty('--nt-wallpaper-dim', String(dimVal));
            root.style.setProperty('--nt-wallpaper-blur', `${blurVal}px`);
            root.classList.add('has-wallpaper');
         } else {
            root.classList.remove('has-wallpaper');
         }
      } else {
         root.classList.remove('has-wallpaper');
      }
      const incog = !!config.incognito;
      syncDocLangAndTitle(
         zh,
         incog ? '无痕起始页' : '起始页',
         incog ? 'InPrivate' : 'New Tab',
      );
   }, [
      styles,
      activeTheme,
      config,
      nt.background_image,
      nt.background_dim,
      nt.background_blur,
      nt.custom_css,
      zh,
   ]);

   // Listen to live runtime pushes from Rust
   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (payload: BootPayload) => {
         if (!payload) return;
         if (payload.config)
            setConfig((prev) => ({ ...prev, ...payload.config }));
         if (payload.styles) setStyles(payload.styles);
         if (payload.active_theme) setActiveTheme(payload.active_theme);
         if (Array.isArray(payload.bookmarks)) setBookmarks(payload.bookmarks);
         if (Array.isArray(payload.history)) setHistoryItems(payload.history);
         if (Array.isArray(payload.recent_searches))
            setRecentSearches(payload.recent_searches);
         if (typeof payload.blocked_ads === 'number')
            setBlockedAds(payload.blocked_ads);
      };
   }, []);

   const patchConfig = useCallback((patch: Partial<AppConfig>) => {
      setConfig((prev) => ({ ...prev, ...patch }));
   }, []);

   const patchNewtabPref = useCallback((patch: Partial<NewTabPrefs>) => {
      setStyles((prev) => ({
         ...prev,
         newtab: { ...(prev.newtab || {}), ...patch },
      }));
      sendIpc({ type: 'PATCH_HUD_PREFS', newtab_prefs: patch });
   }, []);

   const handleSaveShortcut = (e: React.FormEvent) => {
      e.preventDefault();
      const url = normalizeUrlInput(addUrl);
      if (!url) {
         showToast(translate(zh, 'newtab.enter_a_valid_url'));
         return;
      }
      const title = addTitle.trim() || formatHost(url);
      sendIpc({ type: 'ADD_BOOKMARK', url, title });
      setAddTitle('');
      setAddUrl('');
      setAddBarOpen(false);
      showToast(translate(zh, 'newtab.shortcut_saved'));
   };

   // Optional modules (minimalist studio defaults: clock, greeting, recent history, bangs all opt-in)
   const showClock = nt.show_clock === true;
   const showGreeting = nt.show_greeting === true;
   const showHistory = nt.show_history === true;
   const showBangs = nt.show_bangs === true;
   const rawH = now.getHours();
   const use24h = nt.use_24h_clock !== false;
   const hhStr = use24h
      ? String(rawH).padStart(2, '0')
      : String(rawH % 12 || 12);
   const mmStr = String(now.getMinutes()).padStart(2, '0');
   const ampmStr = use24h ? '' : rawH >= 12 ? 'PM' : 'AM';
   const wk = now.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      weekday: zh ? 'short' : 'long',
   });
   const md = now.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
   });
   const longDate = translate(zh, 'newtab.text', { v0: wk, v1: md });

   const rawTitle = String(nt.title ?? '').trim();
   const rawSub = String(nt.subtitle ?? '').trim();
   const hasCustomTitle = rawTitle !== '' && rawTitle !== DEFAULT_NEWTAB_TITLE;
   const hasCustomSub = rawSub !== '' && rawSub !== DEFAULT_NEWTAB_SUBTITLE;

   const alignVal = String(nt.content_align || 'center').toLowerCase();
   const justifyCls =
      alignVal === 'top'
         ? 'justify-start'
         : alignVal === 'bottom'
           ? 'justify-end'
           : 'justify-center';

   const fixedCols = Number(nt.shortcuts_columns) || 0;
   const effectiveCols =
      fixedCols >= 2 && fixedCols <= 6
         ? isMobile
            ? Math.min(fixedCols, 4)
            : fixedCols
         : 0;
   const gridStyle: React.CSSProperties | undefined =
      effectiveCols >= 2
         ? { gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))` }
         : undefined;

   const showOnboarding =
      config.onboarding_completed === false &&
      !config.incognito &&
      !obDismissed;
   const iconStyle = String(nt.shortcut_icon_style || 'favicon').toLowerCase();

   // Auto-disarm destructive Clear History confirmation after 4s of inactivity
   useEffect(() => {
      if (!clearHistArmed) return;
      const t = window.setTimeout(() => setClearHistArmed(false), 4000);
      return () => window.clearTimeout(t);
   }, [clearHistArmed]);

   // Deduplicate recent history by normalized URL (keeps latest visit) and cap to 5 items
   const recentHistory = useMemo(() => {
      const seen = new Set<string>();
      const out: HistoryItem[] = [];
      for (const item of historyItems) {
         if (!item || !item.url) continue;
         let norm = item.url.trim().replace(/\/+$/, '').toLowerCase();
         try {
            // Same site + same title (e.g. google.com/ vs google.com/?q=) counts as one entry
            const u = new URL(item.url);
            norm = `${u.hostname.replace(/^www\./, '')}|${(item.title || '').trim().toLowerCase()}`;
         } catch {
            /* keep URL-based key for non-standard URLs */
         }
         if (seen.has(norm)) continue;
         seen.add(norm);
         out.push(item);
         if (out.length >= 5) break;
      }
      return out;
   }, [historyItems]);

   // Hide the host column when the title already says it (e.g. YouTube / youtube.com)
   const hostRedundant = (item: HistoryItem) => {
      const title = (item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const host = formatHost(item.url)
         .toLowerCase()
         .replace(/[^a-z0-9]/g, '');
      return !item.title || (title.length >= 3 && host.includes(title));
   };

   return (
      <div
         id="__fynexo_newtab_app__"
         data-fnx="newtab-app"
         className={`relative z-10 flex min-h-full w-full flex-col items-center px-4 py-5 sm:px-6 ${justifyCls}`}
      >
         <div
            data-fnx="newtab-shell"
            className="flex max-h-full w-full max-w-[580px] flex-col gap-4"
         >
            {/* Hero: Clock + Search */}
            <section className="relative z-30 flex shrink-0 flex-col items-center gap-4 text-center">
               {(showClock || showGreeting) && (
                  <div
                     data-fnx="newtab-clock"
                     className="fnx-anim-rise flex flex-col items-center gap-1.5 select-none"
                  >
                     {showClock && (
                        <div className="inline-flex items-baseline justify-center text-[clamp(52px,6.2vw,68px)] font-light leading-[0.94] tracking-[-0.04em] text-[var(--nt-fg)] tabular-nums">
                           <span>{hhStr}</span>
                           <span className="fnx-colon-pulse mx-[0.04em] inline-block -translate-y-[0.06em] text-[var(--nt-accent)] opacity-92">
                              :
                           </span>
                           <span>{mmStr}</span>
                           {ampmStr && (
                              <span className="ml-2 text-[var(--t-md)] font-medium tracking-[0.04em] text-[var(--nt-dim)]">
                                 {ampmStr}
                              </span>
                           )}
                        </div>
                     )}
                     <div
                        className={`flex items-center gap-2 text-[var(--nt-dim)] ${showClock ? 'text-[var(--t-sm)]' : 'text-[var(--t-md)]'}`}
                     >
                        {showGreeting && (
                           <span
                              className={
                                 showClock
                                    ? 'font-medium text-[var(--nt-fg)]'
                                    : 'text-[var(--t-xl)] font-semibold text-[var(--nt-fg)]'
                              }
                           >
                              {greetingForHour(rawH, zh)}
                           </span>
                        )}
                        {showGreeting && (
                           <span className="opacity-45" aria-hidden="true">
                              /
                           </span>
                        )}
                        <span>{longDate}</span>
                     </div>
                  </div>
               )}

               {(hasCustomTitle || hasCustomSub) && (
                  <div className="flex flex-col items-center gap-1 select-none">
                     {hasCustomTitle && (
                        <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-[var(--nt-fg)]">
                           {rawTitle}
                        </h1>
                     )}
                     {hasCustomSub && (
                        <p className="text-[var(--t-xs)] text-[var(--nt-dim)]">
                           {rawSub}
                        </p>
                     )}
                  </div>
               )}

               <div className="fnx-anim-rise fnx-stagger-1 relative z-30 w-full">
                  <SearchOmnibox
                     config={config}
                     bookmarks={bookmarks}
                     historyItems={historyItems}
                     recentSearches={recentSearches}
                     zh={zh}
                     onConfigPatch={patchConfig}
                     autoFocus={!showOnboarding}
                     showBangs={showBangs}
                  />
               </div>
            </section>

            {/* InPrivate Banner */}
            {config.incognito && (
               <section
                  aria-live="polite"
                  className="flex items-center gap-3 rounded-(--r-lg) border border-[color-mix(in_srgb,var(--fnx-incog-accent)_38%,var(--nt-hairline))] bg-[color-mix(in_srgb,var(--fnx-incog-accent)_10%,var(--nt-surface))] px-3.5 py-3"
               >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-md)] bg-[color-mix(in_srgb,var(--fnx-incog-accent)_18%,transparent)] text-[var(--fnx-incog-accent)]">
                     <Shield className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                     <div className="flex items-center gap-2">
                        <span className="text-[var(--t-sm)] font-semibold text-[var(--nt-fg)]">
                           {translate(zh, 'newtab.inprivate_session_active')}
                        </span>
                        <span className="rounded-full bg-[color-mix(in_srgb,var(--fnx-incog-accent)_20%,transparent)] px-2 py-0.5 text-[10px] font-medium text-[var(--fnx-incog-accent)]">
                           {translate(zh, 'newtab.isolated')}
                        </span>
                     </div>
                     <p className="mt-0.5 text-[var(--t-xs)] text-[var(--nt-dim)]">
                        {translate(
                           zh,
                           'newtab.browsing_history_search_queries_form_entri',
                        )}
                     </p>
                  </div>
                  <Button
                     size="sm"
                     onClick={() => {
                        patchConfig({ incognito: false });
                        sendIpc({
                           type: 'PATCH_HUD_PREFS',
                           incognito: false,
                           exit_incognito_window: true,
                        });
                     }}
                  >
                     {translate(zh, 'newtab.exit')}
                  </Button>
               </section>
            )}

            {/* Shortcuts Card Grid (flush 4x2 studio layout aligned cleanly with search bar) */}
            {nt.show_shortcuts !== false && (
               <section
                  data-fnx="newtab-shortcuts"
                  className="fnx-anim-rise fnx-stagger-2 relative z-10 flex flex-col gap-3"
               >
                  {bookmarks.length === 0 ? (
                     <div className="rounded-[10px] border border-dashed border-[var(--nt-hairline)] py-7 text-center text-[var(--t-xs)] text-[var(--nt-faint)]">
                        {translate(
                           zh,
                           'newtab.no_shortcuts_yet_click_add_above_to_pin_yo',
                        )}
                     </div>
                  ) : (
                     <div
                        style={gridStyle}
                        className={
                           gridStyle
                              ? 'grid gap-2.5'
                              : 'grid grid-cols-2 gap-2.5 sm:grid-cols-4'
                        }
                     >
                        {bookmarks.map((bm) => (
                           <div
                              key={bm.url}
                              data-fnx="shortcut-card"
                              onClick={() => {
                                 if (!bmEditMode)
                                    sendIpc({ type: 'NAVIGATE', url: bm.url });
                              }}
                              title={`${bm.title || formatHost(bm.url)}\n${bm.url}`}
                              className="group relative flex min-h-[92px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[10px] border border-[var(--nt-hairline)] bg-[color-mix(in_srgb,var(--fnx-surface)_76%,var(--fnx-bg))] px-3 py-4 transition-[background-color,border-color] duration-150 hover:border-[var(--nt-hairline-hover)] hover:bg-[color-mix(in_srgb,var(--fnx-panel)_70%,var(--fnx-surface))] select-none"
                           >
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--nt-hairline)] bg-[color-mix(in_srgb,var(--fnx-bg)_72%,transparent)] transition-colors group-hover:border-[var(--nt-hairline-hover)]">
                                 <SiteEmblem
                                    url={bm.url}
                                    title={bm.title}
                                    incognito={!!config.incognito}
                                    iconStyle={iconStyle}
                                    size="md"
                                    bare
                                 />
                              </span>
                              <span className="w-full truncate text-center text-[12.5px] font-medium tracking-[-0.01em] text-[color-mix(in_srgb,var(--nt-fg)_92%,transparent)] group-hover:text-[var(--nt-fg)]">
                                 {bm.title || formatHost(bm.url)}
                              </span>
                              <button
                                 type="button"
                                 aria-label={translate(zh, 'newtab.remove')}
                                 onClick={(e) => {
                                    e.stopPropagation();
                                    sendIpc({
                                       type: 'REMOVE_BOOKMARK',
                                       url: bm.url,
                                    });
                                 }}
                                 className={`absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full border border-[var(--nt-hairline-hover)] bg-[var(--nt-elevated)] text-[var(--nt-dim)] hover:border-[var(--fnx-danger)] hover:text-[var(--fnx-danger)] cursor-pointer transition-opacity sm:size-5 ${
                                    bmEditMode
                                       ? 'opacity-100'
                                       : 'opacity-0 group-hover:opacity-100'
                                 }`}
                              >
                                 <X className="h-3 w-3" />
                              </button>
                           </div>
                        ))}
                     </div>
                  )}

                  {addBarOpen && (
                     <form
                        onSubmit={handleSaveShortcut}
                        className="fnx-anim-pop flex flex-col gap-2 sm:flex-row"
                     >
                        <Input
                           value={addTitle}
                           onChange={(e) => setAddTitle(e.target.value)}
                           placeholder={translate(zh, 'newtab.name_optional')}
                           className="sm:max-w-[180px]"
                        />
                        <Input
                           value={addUrl}
                           onChange={(e) => setAddUrl(e.target.value)}
                           placeholder={translate(
                              zh,
                              'newtab.url_e_g_github_com',
                           )}
                           autoFocus
                        />
                        <Button
                           type="submit"
                           variant="primary"
                           className="shrink-0"
                        >
                           {translate(zh, 'newtab.save')}
                        </Button>
                     </form>
                  )}

                  {/* Understated footer controls keep search bar -> card grid rhythm spotless */}
                  <div className="-mr-2 flex items-center justify-end gap-1 pt-0.5">
                     <Button
                        size="sm"
                        variant="ghost"
                        className={`${isMobile ? '' : 'sm:hidden'} !h-6 !px-2 !text-[11.5px] !text-[color-mix(in_srgb,var(--nt-fg)_40%,transparent)] hover:!bg-[var(--fnx-surface)] hover:!text-[var(--nt-fg)]`}
                        active={bmEditMode}
                        onClick={() => setBmEditMode((v) => !v)}
                     >
                        {bmEditMode
                           ? translate(zh, 'newtab.done')
                           : translate(zh, 'newtab.edit')}
                     </Button>
                     <Button
                        size="sm"
                        variant="ghost"
                        className="!h-6 !px-2 !text-[11.5px] !text-[color-mix(in_srgb,var(--nt-fg)_40%,transparent)] hover:!bg-[var(--fnx-surface)] hover:!text-[var(--nt-fg)]"
                        onClick={() =>
                           sendIpc({
                              type: 'NAVIGATE',
                              url: 'fynexo://bookmarks',
                           })
                        }
                     >
                        {translate(zh, 'newtab.manage')}
                     </Button>
                     <Button
                        size="sm"
                        variant="ghost"
                        className={
                           addBarOpen
                              ? '!h-6 !px-2 !text-[11.5px]'
                              : '!h-6 !px-2 !text-[11.5px] !text-[color-mix(in_srgb,var(--nt-fg)_40%,transparent)] hover:!bg-[var(--fnx-surface)] hover:!text-[var(--nt-fg)]'
                        }
                        active={addBarOpen}
                        onClick={() => setAddBarOpen((v) => !v)}
                     >
                        <Plus className="h-3 w-3" />
                        <span>{translate(zh, 'newtab.add')}</span>
                     </Button>
                  </div>
               </section>
            )}

            {/* Modular Widgets */}
            <WidgetsGrid
               nt={nt}
               config={config}
               blockedAds={blockedAds}
               bookmarksCount={bookmarks.length}
               zh={zh}
               onPatchNotes={(notes_text) => patchNewtabPref({ notes_text })}
               onToast={showToast}
            />

            {/* Recent History (opt-in from Start Page settings) */}
            {showHistory && recentHistory.length > 0 && (
               <section
                  data-fnx="newtab-history"
                  className="fnx-anim-rise fnx-stagger-3 flex min-h-0 flex-col gap-1.5"
               >
                  <div className="flex items-center justify-between">
                     <span className="text-[11px] font-semibold tracking-[0.04em] uppercase text-[var(--nt-dim)]">
                        {translate(zh, 'newtab.recent')}
                     </span>
                     <div className="-mr-2 flex items-center gap-2.5">
                        <Button
                           size="sm"
                           variant="ghost"
                           className="!text-[color-mix(in_srgb,var(--nt-fg)_48%,transparent)] hover:!bg-[var(--nt-surface)] hover:!text-[var(--nt-fg)]"
                           onClick={() =>
                              sendIpc({
                                 type: 'NAVIGATE',
                                 url: 'fynexo://history',
                              })
                           }
                        >
                           {translate(zh, 'newtab.all')}
                        </Button>
                        <span
                           aria-hidden="true"
                           className="h-3 w-px bg-[var(--nt-hairline)]"
                        />
                        <Button
                           size="sm"
                           variant={clearHistArmed ? 'danger' : 'ghost'}
                           className={
                              clearHistArmed
                                 ? ''
                                 : '!text-[color-mix(in_srgb,var(--nt-fg)_44%,transparent)] hover:!bg-[color-mix(in_srgb,var(--fnx-danger)_12%,transparent)] hover:!text-[var(--fnx-danger)]'
                           }
                           onClick={() => {
                              if (!clearHistArmed) {
                                 setClearHistArmed(true);
                                 return;
                              }
                              setClearHistArmed(false);
                              sendIpc({ type: 'CLEAR_HISTORY' });
                           }}
                        >
                           {clearHistArmed ? (
                              <>
                                 <Trash2 className="h-3 w-3" />
                                 <span>{translate(zh, 'newtab.confirm')}</span>
                              </>
                           ) : (
                              <span>{translate(zh, 'newtab.clear')}</span>
                           )}
                        </Button>
                     </div>
                  </div>
                  <div className="-mx-3 flex flex-col gap-0.5">
                     {recentHistory.map((item, idx) => (
                        <div
                           key={`${item.url}-${item.visited_at}-${idx}`}
                           onClick={() =>
                              sendIpc({ type: 'NAVIGATE', url: item.url })
                           }
                           className="group flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-transparent px-3 py-1.5 hover:border-[var(--nt-hairline)] hover:bg-[var(--nt-surface)]/80 cursor-pointer transition-colors"
                        >
                           <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <SiteEmblem
                                 url={item.url}
                                 title={item.title}
                                 incognito={!!config.incognito}
                                 size="sm"
                              />
                              <span className="truncate text-[var(--t-sm)] text-[color-mix(in_srgb,var(--nt-fg)_88%,transparent)] group-hover:text-[var(--nt-fg)]">
                                 {item.title || formatHost(item.url)}
                              </span>
                           </div>
                           <div className="flex shrink-0 items-center gap-3 text-[var(--t-2xs)] text-[color-mix(in_srgb,var(--nt-fg)_44%,transparent)] transition-colors group-hover:text-[color-mix(in_srgb,var(--nt-fg)_60%,transparent)]">
                              <span className="hidden max-w-[150px] truncate text-right sm:inline">
                                 {hostRedundant(item)
                                    ? ''
                                    : formatHost(item.url)}
                              </span>
                              <span className="w-[56px] shrink-0 whitespace-nowrap text-right tabular-nums">
                                 {formatTimeAgo(item.visited_at, zh)}
                              </span>
                           </div>
                        </div>
                     ))}
                  </div>
               </section>
            )}
         </div>

         {/* First-Run Onboarding */}
         {showOnboarding && (
            <OnboardingModal
               config={config}
               zh={zh}
               onPatchConfig={patchConfig}
               onDone={() => setObDismissed(true)}
            />
         )}

         <ToastBanner message={message} visible={visible} />
      </div>
   );
};
