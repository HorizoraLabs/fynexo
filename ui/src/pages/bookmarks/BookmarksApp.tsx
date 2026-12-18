import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   Bookmark,
   BookOpen,
   Check,
   Copy,
   Download,
   Edit3,
   ExternalLink,
   Folder,
   HeartPulse,
   Plus,
   Search,
   Sparkles,
   Trash2,
   Upload,
   X,
} from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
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
   ReadingListItem,
   ThemeColors,
} from '@/lib/types';
import { translate } from '@/lib/i18n';

type ActiveSection = 'bookmarks' | 'reading';
type ReadingFilter = 'all' | 'unread' | 'read';

export const BookmarksApp: React.FC = () => {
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
   const [readingList, setReadingList] = useState<ReadingListItem[]>(
      Array.isArray(initial.reading_list) ? initial.reading_list : [],
   );

   const [section, setSection] = useState<ActiveSection>(() =>
      window.location.hash.toLowerCase().includes('reading')
         ? 'reading'
         : 'bookmarks',
   );
   const [activeFolder, setActiveFolder] = useState<string>('__all__');
   const [readingFilter, setReadingFilter] = useState<ReadingFilter>('all');
   const [query, setQuery] = useState('');
   const [formOpen, setFormOpen] = useState(false);
   const [editingOrigUrl, setEditingOrigUrl] = useState<string | null>(null);
   const [formTitle, setFormTitle] = useState('');
   const [formUrl, setFormUrl] = useState('');
   const [formFolder, setFormFolder] = useState('');
   const [dragUrl, setDragUrl] = useState('');
   const [clearReadArmed, setClearReadArmed] = useState(false);
   const [checkingHealth, setCheckingHealth] = useState(false);
   const [healthResults, setHealthResults] = useState<
      Array<{ url: string; status: number; ok: boolean; reason: string }>
   >([]);

   const fileInputRef = useRef<HTMLInputElement>(null);
   const searchRef = useRef<HTMLInputElement>(null);
   const { message, visible, showToast } = useToast();

   const zh = isZhLocale(config.language);

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      const brand = String(styles.tokens?.brand_name || '').trim() || 'Fynexo';
      syncDocLangAndTitle(zh, `书签管理 · ${brand}`, `Bookmarks — ${brand}`);
   }, [styles, activeTheme, config, zh]);

   useEffect(() => {
      const onHash = () => {
         setSection(
            window.location.hash.toLowerCase().includes('reading')
               ? 'reading'
               : 'bookmarks',
         );
      };
      window.addEventListener('hashchange', onHash);
      return () => window.removeEventListener('hashchange', onHash);
   }, []);

   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (payload: BootPayload) => {
         if (!payload) return;
         if (payload.config)
            setConfig((prev) => ({ ...prev, ...payload.config }));
         if (payload.styles) setStyles(payload.styles);
         if (payload.active_theme) setActiveTheme(payload.active_theme);
         if (Array.isArray(payload.bookmarks)) setBookmarks(payload.bookmarks);
         if (Array.isArray(payload.reading_list))
            setReadingList(payload.reading_list);
      };
      (window as unknown as Record<string, unknown>).__fynexo_on_bookmarks_health__ = (
         results: unknown,
      ) => {
         setCheckingHealth(false);
         if (Array.isArray(results)) {
            const list = results as Array<{
               url: string;
               status: number;
               ok: boolean;
               reason: string;
            }>;
            setHealthResults(list);
            if (list.length === 0) {
               showToast(
                  zh
                     ? '没有可检测的 HTTP/HTTPS 书签链接'
                     : 'No HTTP/HTTPS bookmark links to check',
               );
            }
         }
      };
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
            searchRef.current?.focus();
         }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
         window.removeEventListener('keydown', onKeyDown);
         delete (window as unknown as Record<string, unknown>).__fynexo_on_bookmarks_health__;
      };
   }, [zh, showToast]);

   useEffect(() => {
      if (!clearReadArmed) return;
      const t = window.setTimeout(() => setClearReadArmed(false), 3500);
      return () => window.clearTimeout(t);
   }, [clearReadArmed]);

   const folders = useMemo(() => {
      const map = new Map<string, number>();
      let unsorted = 0;
      for (const b of bookmarks) {
         const f = String(b.folder || '').trim();
         if (!f) unsorted++;
         else map.set(f, (map.get(f) || 0) + 1);
      }
      return { list: Array.from(map.entries()), unsorted };
   }, [bookmarks]);

   const filteredBookmarks = useMemo(() => {
      const q = query.trim().toLowerCase();
      return bookmarks.filter((b) => {
         const f = String(b.folder || '').trim();
         if (activeFolder === '__unsorted__' && f !== '') return false;
         if (
            activeFolder !== '__all__' &&
            activeFolder !== '__unsorted__' &&
            f !== activeFolder
         )
            return false;
         if (!q) return true;
         return (
            String(b.title || '')
               .toLowerCase()
               .includes(q) ||
            String(b.url || '')
               .toLowerCase()
               .includes(q) ||
            f.toLowerCase().includes(q)
         );
      });
   }, [bookmarks, activeFolder, query]);

   const filteredReading = useMemo(() => {
      const q = query.trim().toLowerCase();
      return readingList.filter((item) => {
         if (readingFilter === 'unread' && item.read) return false;
         if (readingFilter === 'read' && !item.read) return false;
         if (!q) return true;
         return (
            String(item.title || '')
               .toLowerCase()
               .includes(q) ||
            String(item.url || '')
               .toLowerCase()
               .includes(q)
         );
      });
   }, [readingList, readingFilter, query]);

   const unreadCount = useMemo(
      () => readingList.filter((i) => !i.read).length,
      [readingList],
   );

   const openAddForm = () => {
      setEditingOrigUrl(null);
      setFormTitle('');
      setFormUrl('');
      setFormFolder(
         activeFolder !== '__all__' && activeFolder !== '__unsorted__'
            ? activeFolder
            : '',
      );
      setFormOpen(true);
   };

   const openEditForm = (b: BookmarkItem) => {
      setEditingOrigUrl(b.url);
      setFormTitle(b.title || '');
      setFormUrl(b.url);
      setFormFolder(b.folder || '');
      setFormOpen(true);
   };

   const handleSaveForm = (e: React.FormEvent) => {
      e.preventDefault();
      const url = normalizeUrlInput(formUrl);
      if (!url) {
         showToast(translate(zh, 'bookmarks.enter_a_valid_url'));
         return;
      }
      const title = formTitle.trim() || formatHost(url);
      if (section === 'reading') {
         sendIpc({ type: 'ADD_READING_LIST', url, title });
         showToast(translate(zh, 'bookmarks.saved_to_reading_list'));
      } else if (editingOrigUrl) {
         sendIpc({
            type: 'EDIT_BOOKMARK',
            orig_url: editingOrigUrl,
            url,
            title,
            folder: formFolder.trim(),
         });
         showToast(translate(zh, 'bookmarks.bookmark_updated'));
      } else {
         sendIpc({
            type: 'ADD_BOOKMARK',
            url,
            title,
            folder: formFolder.trim(),
         });
         showToast(translate(zh, 'bookmarks.bookmark_added'));
      }
      setFormOpen(false);
      setEditingOrigUrl(null);
   };

   const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
         const raw = String(reader.result || '');
         if (raw.trim()) {
            sendIpc({ type: 'IMPORT_SHORTCUTS_JSON', json: raw, merge: true });
            showToast(translate(zh, 'bookmarks.importing_bookmarks'));
         }
      };
      reader.readAsText(file);
      e.target.value = '';
   };

   return (
      <div
         data-fnx="bookmarks-page"
         className="fnx-anim-rise mx-auto flex min-h-dvh w-full max-w-[1040px] flex-col gap-5 px-4 py-7 sm:px-6"
      >
         {/* Header */}
         <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
               <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] border border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-accent)">
                  {section === 'bookmarks' ? (
                     <Bookmark className="h-[18px] w-[18px]" />
                  ) : (
                     <BookOpen className="h-[18px] w-[18px]" />
                  )}
               </div>
               <div>
                  <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-(--fnx-fg)">
                     {section === 'bookmarks'
                        ? translate(zh, 'bookmarks.bookmarks')
                        : translate(zh, 'bookmarks.reading_list')}
                  </h1>
                  <p className="text-(--fnx-muted)">
                     {section === 'bookmarks'
                        ? translate(zh, 'bookmarks.organize_folders_drag_to_reorder_and_sync')
                        : translate(zh, 'bookmarks.save_articles_and_pages_to_read_later')}
                  </p>
               </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
               <Button variant="primary" onClick={openAddForm}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                     {section === 'bookmarks'
                        ? translate(zh, 'bookmarks.add_bookmark')
                        : translate(zh, 'bookmarks.save_link')}
                  </span>
               </Button>
               {section === 'bookmarks' ? (
                  <>
                     <Button
                        onClick={() => sendIpc({ type: 'DEDUPLICATE_BOOKMARKS' })}
                        disabled={bookmarks.length < 2}
                     >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{translate(zh, 'bookmarks.deduplicate')}</span>
                     </Button>
                     {!isMobile && (
                        <Button
                           disabled={checkingHealth || bookmarks.length === 0}
                           onClick={() => {
                              setCheckingHealth(true);
                              setHealthResults([]);
                              sendIpc({ type: 'CHECK_BOOKMARKS_HEALTH' });
                           }}
                        >
                           <HeartPulse className="h-3.5 w-3.5" />
                           <span>
                              {checkingHealth
                                 ? translate(zh, 'bookmarks.checking_links')
                                 : translate(zh, 'bookmarks.check_broken_links')}
                           </span>
                        </Button>
                     )}
                     <Button onClick={() => fileInputRef.current?.click()}>
                        <Upload className="h-3.5 w-3.5" />
                        <span>{translate(zh, 'bookmarks.import')}</span>
                     </Button>
                     <Button
                        onClick={() => sendIpc({ type: 'EXPORT_SHORTCUTS' })}
                     >
                        <Download className="h-3.5 w-3.5" />
                        <span>{translate(zh, 'bookmarks.export')}</span>
                     </Button>
                     <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json,.html,.htm"
                        className="hidden"
                        onChange={handleImportFile}
                     />
                  </>
               ) : (
                  <Button
                     variant={clearReadArmed ? 'danger' : 'default'}
                     disabled={!readingList.some((i) => i.read)}
                     onClick={() => {
                        if (!clearReadArmed) {
                           setClearReadArmed(true);
                           return;
                        }
                        setClearReadArmed(false);
                        sendIpc({ type: 'CLEAR_READ_READING_LIST' });
                        showToast(translate(zh, 'bookmarks.cleared_read_items'));
                     }}
                  >
                     <Trash2 className="h-3.5 w-3.5" />
                     <span>
                        {clearReadArmed
                           ? translate(zh, 'bookmarks.confirm')
                           : translate(zh, 'bookmarks.clear_read')}
                     </span>
                  </Button>
               )}
            </div>
         </header>

         {/* Broken Link Health Check Summary Banner */}
         {section === 'bookmarks' && healthResults.length > 0 &&
            (() => {
               const broken = healthResults.filter((r) => !r.ok);
               return (
                  <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5 space-y-2.5">
                     <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[13px] font-medium text-(--fnx-fg)">
                           {broken.length === 0
                              ? translate(zh, 'bookmarks.all_links_healthy', {
                                   v0: healthResults.length,
                                })
                              : translate(zh, 'bookmarks.broken_links_found', {
                                   v0: broken.length,
                                   v1: healthResults.length,
                                })}
                        </div>
                        <div className="flex items-center gap-2">
                           {broken.length > 0 && (
                              <Button
                                 size="sm"
                                 variant="danger"
                                 onClick={() => {
                                    sendIpc({
                                       type: 'REMOVE_BOOKMARKS_BATCH',
                                       urls: broken.map((b) => b.url),
                                    });
                                    setHealthResults((prev) =>
                                       prev.filter((x) => x.ok),
                                    );
                                 }}
                              >
                                 <Trash2 className="h-3.5 w-3.5" />
                                 <span>
                                    {translate(zh, 'bookmarks.remove_broken', {
                                       v0: broken.length,
                                    })}
                                 </span>
                              </Button>
                           )}
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setHealthResults([])}
                           >
                              <X className="h-3.5 w-3.5" />
                           </Button>
                        </div>
                     </div>
                     {broken.length > 0 && (
                        <div className="max-h-48 space-y-1 overflow-y-auto border-t border-(--fnx-hairline) pt-2">
                           {broken.map((item) => (
                              <div
                                 key={item.url}
                                 className="flex items-center justify-between gap-2 rounded-(--r-md) bg-(--fnx-surface)/70 px-2.5 py-1.5 text-[12px]"
                              >
                                 <span className="truncate font-mono text-(--fnx-secondary)">
                                    {item.url}
                                 </span>
                                 <div className="flex shrink-0 items-center gap-2">
                                    <span className="rounded bg-[#ef4444]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#f87171]">
                                       {item.reason}
                                    </span>
                                    <button
                                       type="button"
                                       onClick={() => {
                                          sendIpc({
                                             type: 'REMOVE_BOOKMARK',
                                             url: item.url,
                                          });
                                          setHealthResults((prev) =>
                                             prev.filter((x) => x.url !== item.url),
                                          );
                                       }}
                                       className="cursor-pointer text-(--fnx-muted) hover:text-[#f87171]"
                                    >
                                       <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                 </div>
                              </div>
                           ))}
                        </div>
                     )}
                  </div>
               );
            })()}

         {/* Section Switch + Search */}
         <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
               <Button
                  size="sm"
                  active={section === 'bookmarks'}
                  onClick={() => {
                     setSection('bookmarks');
                     setFormOpen(false);
                  }}
               >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{translate(zh, 'bookmarks.bookmarks_2')}</span>
                  <span className="font-mono text-[var(--t-2xs)] opacity-70">
                     {bookmarks.length}
                  </span>
               </Button>
               <Button
                  size="sm"
                  active={section === 'reading'}
                  onClick={() => {
                     setSection('reading');
                     setFormOpen(false);
                  }}
               >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{translate(zh, 'bookmarks.reading_list')}</span>
                  <span className="font-mono text-[var(--t-2xs)] opacity-70">
                     {unreadCount}
                  </span>
               </Button>
            </div>

            <div className="relative w-full sm:w-72">
               <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-muted)" />
               <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                     translate(zh, 'bookmarks.search_title_url_or_folder')
                  }
                  className="pl-8.5 pr-7"
               />
               {query && (
                  <button
                     type="button"
                     onClick={() => setQuery('')}
                     aria-label={translate(zh, 'bookmarks.clear_search')}
                     className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-(--fnx-muted) hover:text-(--fnx-fg) cursor-pointer"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               )}
            </div>
         </div>

         {/* Add / Edit Inline Drawer */}
         {formOpen && (
            <form
               onSubmit={handleSaveForm}
               className="grid grid-cols-1 gap-2.5 rounded-(--r-lg) border border-(--fnx-accent)/45 bg-(--fnx-panel) p-3.5 sm:grid-cols-12"
            >
               <div className="sm:col-span-4">
                  <Input
                     value={formTitle}
                     onChange={(e) => setFormTitle(e.target.value)}
                     placeholder={translate(zh, 'bookmarks.title_optional')}
                  />
               </div>
               <div
                  className={
                     section === 'bookmarks' ? 'sm:col-span-4' : 'sm:col-span-6'
                  }
               >
                  <Input
                     value={formUrl}
                     onChange={(e) => setFormUrl(e.target.value)}
                     placeholder={
                        translate(zh, 'bookmarks.url_e_g_github_com')
                     }
                     autoFocus
                  />
               </div>
               {section === 'bookmarks' && (
                  <div className="sm:col-span-2">
                     <Input
                        value={formFolder}
                        onChange={(e) => setFormFolder(e.target.value)}
                        placeholder={translate(zh, 'bookmarks.folder')}
                        list="fnx-bm-folders-datalist"
                     />
                     <datalist id="fnx-bm-folders-datalist">
                        {folders.list.map(([fname]) => (
                           <option key={fname} value={fname} />
                        ))}
                     </datalist>
                  </div>
               )}
               <div className="flex items-center justify-end gap-1.5 sm:col-span-2">
                  <Button type="submit" variant="primary" className="flex-1">
                     {translate(zh, 'bookmarks.save')}
                  </Button>
                  <Button
                     variant="ghost"
                     onClick={() => setFormOpen(false)}
                     aria-label={translate(zh, 'bookmarks.cancel')}
                  >
                     <X className="h-3.5 w-3.5" />
                  </Button>
               </div>
            </form>
         )}

         {/* Main Workspace */}
         {section === 'bookmarks' ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr]">
               {/* Folder Sidebar */}
               <aside
                  data-fnx="bookmarks-folders"
                  className="flex flex-row gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible"
               >
                  <button
                     type="button"
                     onClick={() => setActiveFolder('__all__')}
                     className={`flex items-center justify-between gap-2 rounded-[var(--r-md)] px-3 py-2 text-[var(--t-xs)] font-medium transition-colors cursor-pointer shrink-0 ${
                        activeFolder === '__all__'
                           ? 'bg-[var(--fnx-accent-soft)] text-(--fnx-fg) border border-(--fnx-accent)/40'
                           : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) border border-transparent'
                     }`}
                  >
                     <span className="flex items-center gap-2">
                        <Bookmark className="h-3.5 w-3.5" />
                        {translate(zh, 'bookmarks.all_bookmarks')}
                     </span>
                     <span className="font-mono text-[var(--t-2xs)] opacity-70">
                        {bookmarks.length}
                     </span>
                  </button>
                  <button
                     type="button"
                     onClick={() => setActiveFolder('__unsorted__')}
                     className={`flex items-center justify-between gap-2 rounded-[var(--r-md)] px-3 py-2 text-[var(--t-xs)] font-medium transition-colors cursor-pointer shrink-0 ${
                        activeFolder === '__unsorted__'
                           ? 'bg-[var(--fnx-accent-soft)] text-(--fnx-fg) border border-(--fnx-accent)/40'
                           : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) border border-transparent'
                     }`}
                  >
                     <span className="flex items-center gap-2">
                        <Folder className="h-3.5 w-3.5 opacity-60" />
                        {translate(zh, 'bookmarks.root_bar')}
                     </span>
                     <span className="font-mono text-[var(--t-2xs)] opacity-70">
                        {folders.unsorted}
                     </span>
                  </button>
                  {folders.list.map(([fname, count]) => (
                     <button
                        key={fname}
                        type="button"
                        onClick={() => setActiveFolder(fname)}
                        className={`flex items-center justify-between gap-2 rounded-[var(--r-md)] px-3 py-2 text-[var(--t-xs)] font-medium transition-colors cursor-pointer shrink-0 ${
                           activeFolder === fname
                              ? 'bg-[var(--fnx-accent-soft)] text-(--fnx-fg) border border-(--fnx-accent)/40'
                              : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) border border-transparent'
                        }`}
                     >
                        <span className="flex items-center gap-2 truncate">
                           <Folder className="h-3.5 w-3.5 shrink-0 text-(--fnx-accent)" />
                           <span className="truncate">{fname}</span>
                        </span>
                        <span className="font-mono text-[var(--t-2xs)] opacity-70">
                           {count}
                        </span>
                     </button>
                  ))}
               </aside>

               {/* Bookmarks List */}
               <div data-fnx="bookmarks-list" className="flex flex-col gap-1.5">
                  {filteredBookmarks.length === 0 ? (
                     <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-(--fnx-hairline) bg-(--fnx-surface)/50 px-6 py-14 text-center">
                        <Bookmark className="mb-3 h-7 w-7 text-(--fnx-muted) opacity-60" />
                        <div className="text-[var(--t-md)] font-medium text-(--fnx-fg)">
                           {query
                              ? translate(zh, 'bookmarks.no_matching_bookmarks')
                              : translate(zh, 'bookmarks.no_bookmarks_here_yet')}
                        </div>
                        <Button
                           size="sm"
                           variant="primary"
                           className="mt-3"
                           onClick={openAddForm}
                        >
                           <Plus className="h-3.5 w-3.5" />
                           <span>
                              {translate(zh, 'bookmarks.add_a_bookmark')}
                           </span>
                        </Button>
                     </div>
                  ) : (
                     filteredBookmarks.map((b) => (
                        <div
                           key={b.url}
                           draggable
                           onDragStart={() => setDragUrl(b.url)}
                           onDragOver={(e) => {
                              if (dragUrl && dragUrl !== b.url)
                                 e.preventDefault();
                           }}
                           onDrop={(e) => {
                              e.preventDefault();
                              if (dragUrl && dragUrl !== b.url) {
                                 sendIpc({
                                    type: 'REORDER_BOOKMARK',
                                    from_url: dragUrl,
                                    to_url: b.url,
                                 });
                              }
                              setDragUrl('');
                           }}
                           onDragEnd={() => setDragUrl('')}
                           onClick={() =>
                              sendIpc({ type: 'NAVIGATE', url: b.url })
                           }
                           className={`group flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-(--fnx-hairline) bg-(--fnx-panel) px-3 py-2.5 transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) cursor-pointer ${
                              dragUrl === b.url ? 'opacity-45' : ''
                           }`}
                        >
                           <div className="flex min-w-0 flex-1 items-center gap-3">
                              <SiteEmblem
                                 url={b.url}
                                 title={b.title}
                                 incognito={!!config.incognito}
                                 size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-2">
                                    <span className="truncate text-[var(--t-sm)] font-medium text-(--fnx-fg)">
                                       {b.title || formatHost(b.url)}
                                    </span>
                                    {b.folder && (
                                       <span className="shrink-0 rounded-[var(--r-xs)] border border-(--fnx-hairline) bg-(--fnx-surface) px-1.5 py-0.5 text-[var(--t-2xs)] text-(--fnx-muted)">
                                          {b.folder}
                                       </span>
                                    )}
                                 </div>
                                 <div className="truncate text-[var(--t-xs)] text-(--fnx-muted)">
                                    {b.url}
                                 </div>
                              </div>
                           </div>
                           <div
                              className={`flex shrink-0 items-center gap-1 transition-opacity ${
                                 isMobile
                                    ? 'opacity-100'
                                    : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
                              }`}
                              onClick={(e) => e.stopPropagation()}
                           >
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={
                                    translate(zh, 'bookmarks.open_in_background_tab')
                                 }
                                 onClick={() =>
                                    sendIpc({
                                       type: 'NEW_TAB',
                                       url: b.url,
                                       title: b.title || '',
                                       background: true,
                                    })
                                 }
                              >
                                 <ExternalLink className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'bookmarks.copy_url')}
                                 onClick={() => {
                                    navigator.clipboard
                                       ?.writeText(b.url)
                                       .then(() =>
                                          showToast(
                                             translate(zh, 'bookmarks.bookmark_url_copied'),
                                          ),
                                       );
                                 }}
                              >
                                 <Copy className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'bookmarks.edit')}
                                 onClick={() => openEditForm(b)}
                              >
                                 <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'bookmarks.remove')}
                                 onClick={() =>
                                    sendIpc({
                                       type: 'REMOVE_BOOKMARK',
                                       url: b.url,
                                    })
                                 }
                              >
                                 <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-danger)]" />
                              </Button>
                           </div>
                        </div>
                     ))
                  )}
               </div>
            </div>
         ) : (
            <div className="flex flex-col gap-3">
               <div className="flex items-center gap-1.5">
                  {(
                     [
                        ['all', translate(zh, 'bookmarks.all')],
                        ['unread', translate(zh, 'bookmarks.unread')],
                        ['read', translate(zh, 'bookmarks.read')],
                     ] as const
                  ).map(([key, label]) => (
                     <Button
                        key={key}
                        size="sm"
                        active={readingFilter === key}
                        onClick={() => setReadingFilter(key)}
                     >
                        {label}
                     </Button>
                  ))}
               </div>
               {filteredReading.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-(--fnx-hairline) bg-(--fnx-surface)/50 px-6 py-14 text-center">
                     <BookOpen className="mb-3 h-7 w-7 text-(--fnx-muted) opacity-60" />
                     <div className="text-[var(--t-md)] font-medium text-(--fnx-fg)">
                        {translate(zh, 'bookmarks.reading_list_is_empty')}
                     </div>
                  </div>
               ) : (
                  <div className="flex flex-col gap-1.5">
                     {filteredReading.map((item) => (
                        <div
                           key={item.id || item.url}
                           onClick={() => {
                              if (!item.read)
                                 sendIpc({
                                    type: 'TOGGLE_READING_LIST_READ',
                                    id: item.id,
                                    url: item.url,
                                    read: true,
                                 });
                              sendIpc({ type: 'NAVIGATE', url: item.url });
                           }}
                           className="group flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-(--fnx-hairline) bg-(--fnx-panel) px-3 py-2.5 transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-hover) cursor-pointer"
                        >
                           <div className="flex min-w-0 flex-1 items-center gap-3">
                              <SiteEmblem
                                 url={item.url}
                                 title={item.title}
                                 incognito={!!config.incognito}
                                 size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                 <div
                                    className={`truncate text-[var(--t-sm)] font-medium ${item.read ? 'text-(--fnx-muted) line-through' : 'text-(--fnx-fg)'}`}
                                 >
                                    {item.title || formatHost(item.url)}
                                 </div>
                                 <div className="flex items-center gap-2 text-[var(--t-xs)] text-(--fnx-muted)">
                                    <span className="truncate">
                                       {formatHost(item.url)}
                                    </span>
                                    {item.added_at ? (
                                       <span className="shrink-0">
                                          {formatTimeAgo(item.added_at, zh)}
                                       </span>
                                    ) : null}
                                 </div>
                              </div>
                           </div>
                           <div
                              className="flex shrink-0 items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                           >
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={
                                    item.read
                                       ? translate(zh, 'bookmarks.mark_unread')
                                       : translate(zh, 'bookmarks.mark_read')
                                 }
                                 onClick={() =>
                                    sendIpc({
                                       type: 'TOGGLE_READING_LIST_READ',
                                       id: item.id,
                                       url: item.url,
                                       read: !item.read,
                                    })
                                 }
                              >
                                 <Check
                                    className={`h-3.5 w-3.5 ${item.read ? 'text-[var(--fnx-success)]' : ''}`}
                                 />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'bookmarks.open_in_new_tab')}
                                 onClick={() => {
                                    if (!item.read)
                                       sendIpc({
                                          type: 'TOGGLE_READING_LIST_READ',
                                          id: item.id,
                                          url: item.url,
                                          read: true,
                                       });
                                    sendIpc({
                                       type: 'NEW_TAB',
                                       url: item.url,
                                       title: item.title || '',
                                       background: false,
                                    });
                                 }}
                              >
                                 <ExternalLink className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'bookmarks.remove_2')}
                                 onClick={() =>
                                    sendIpc({
                                       type: 'REMOVE_READING_LIST',
                                       id: item.id,
                                       url: item.url,
                                    })
                                 }
                              >
                                 <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-danger)]" />
                              </Button>
                           </div>
                        </div>
                     ))}
                  </div>
               )}
            </div>
         )}

         <ToastBanner message={message} visible={visible} />
      </div>
   );
};
