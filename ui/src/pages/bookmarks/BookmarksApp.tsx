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
   MoreHorizontal,
   Plus,
   Sparkles,
   Trash2,
   Upload,
   X,
} from 'lucide-react';
import { Button, Input, ToastBanner, useToast } from '@/components/Primitives';
import {
   InternalPageShell,
   type InternalNavItem,
} from '@/components/InternalPageShell';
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

   const [activeNav, setActiveNav] = useState<string>(() =>
      window.location.hash.toLowerCase().includes('reading')
         ? '__reading__'
         : '__all__',
   );
   const [readingFilter, setReadingFilter] = useState<ReadingFilter>('all');
   const [query, setQuery] = useState('');
   const [formOpen, setFormOpen] = useState(false);
   const [toolsOpen, setToolsOpen] = useState(false);
   const [editingOrigUrl, setEditingOrigUrl] = useState<string | null>(null);
   const [formTitle, setFormTitle] = useState('');
   const [formUrl, setFormUrl] = useState('');
   const [formFolder, setFormFolder] = useState('');
   const [formTags, setFormTags] = useState('');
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
   const isReading = activeNav === '__reading__';
   const activeFolder = isReading ? '__all__' : activeNav;

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      syncDocLangAndTitle(zh, '书签管理', 'Bookmarks');
   }, [styles, activeTheme, config, zh]);

   useEffect(() => {
      const onHash = () => {
         if (window.location.hash.toLowerCase().includes('reading')) {
            setActiveNav('__reading__');
         }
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
      (
         window as unknown as Record<string, unknown>
      ).__fynexo_on_bookmarks_health__ = (results: unknown) => {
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
         delete (window as unknown as Record<string, unknown>)
            .__fynexo_on_bookmarks_health__;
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
         const cleanQ = q.startsWith('#') ? q.slice(1) : q;
         const tagMatch =
            Array.isArray(b.tags) &&
            b.tags.some((t) => String(t).toLowerCase().includes(cleanQ));
         return (
            String(b.title || '')
               .toLowerCase()
               .includes(q) ||
            String(b.url || '')
               .toLowerCase()
               .includes(q) ||
            f.toLowerCase().includes(q) ||
            tagMatch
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

   const openAddForm = () => {
      setEditingOrigUrl(null);
      setFormTitle('');
      setFormUrl('');
      setFormFolder(
         !isReading &&
            activeFolder !== '__all__' &&
            activeFolder !== '__unsorted__'
            ? activeFolder
            : '',
      );
      setFormTags('');
      setFormOpen(true);
   };

   const openEditForm = (b: BookmarkItem) => {
      setEditingOrigUrl(b.url);
      setFormTitle(b.title || '');
      setFormUrl(b.url);
      setFormFolder(b.folder || '');
      setFormTags(
         Array.isArray(b.tags) && b.tags.length > 0
            ? b.tags.map((t) => `#${t}`).join(' ')
            : '',
      );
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
      const parsedTags = formTags
         .split(/[\s,]+/)
         .map((t) => t.trim().replace(/^#+/, ''))
         .filter(Boolean)
         .slice(0, 12);
      if (isReading) {
         sendIpc({ type: 'ADD_READING_LIST', url, title });
         showToast(translate(zh, 'bookmarks.saved_to_reading_list'));
      } else if (editingOrigUrl) {
         sendIpc({
            type: 'EDIT_BOOKMARK',
            orig_url: editingOrigUrl,
            url,
            title,
            folder: formFolder.trim(),
            tags: parsedTags,
         });
         showToast(translate(zh, 'bookmarks.bookmark_updated'));
      } else {
         sendIpc({
            type: 'ADD_BOOKMARK',
            url,
            title,
            folder: formFolder.trim(),
            tags: parsedTags,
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

   const moveBookmarkToFolder = (url: string, folder: string) => {
      if (!url) return;
      sendIpc({ type: 'SET_BOOKMARK_FOLDER', url, folder });
      showToast(
         folder
            ? zh
               ? `已移至「${folder}」`
               : `Moved to "${folder}"`
            : zh
              ? '已移出文件夹'
              : 'Removed from folder',
      );
   };

   const navItems: InternalNavItem[] = [
      {
         id: '__all__',
         label: translate(zh, 'bookmarks.all_bookmarks'),
         icon: <Bookmark className="size-3.5" />,
         count: bookmarks.length,
      },
      ...folders.list.map(([fname, count]) => ({
         id: fname,
         label: fname,
         icon: <Folder className="size-3.5" />,
         count,
         onDragOverItem: (e: React.DragEvent) => {
            if (dragUrl) e.preventDefault();
         },
         onDropItem: (e: React.DragEvent) => {
            e.preventDefault();
            if (dragUrl) moveBookmarkToFolder(dragUrl, fname);
            setDragUrl('');
         },
      })),
      ...(folders.list.length > 0 && folders.unsorted > 0
         ? [
              {
                 id: '__unsorted__',
                 label: translate(zh, 'bookmarks.root_bar'),
                 icon: <Folder className="size-3.5 opacity-60" />,
                 count: folders.unsorted,
                 onDragOverItem: (e: React.DragEvent) => {
                    if (dragUrl) e.preventDefault();
                 },
                 onDropItem: (e: React.DragEvent) => {
                    e.preventDefault();
                    if (dragUrl) moveBookmarkToFolder(dragUrl, '');
                    setDragUrl('');
                 },
              },
           ]
         : []),
      {
         id: '__reading__',
         label: translate(zh, 'bookmarks.reading_list'),
         icon: <BookOpen className="size-3.5" />,
         count: readingList.length,
         dividerBefore: true,
      },
   ];

   const headingTitle = isReading
      ? translate(zh, 'bookmarks.reading_list')
      : activeFolder === '__all__'
        ? translate(zh, 'bookmarks.all_bookmarks')
        : activeFolder === '__unsorted__'
          ? translate(zh, 'bookmarks.root_bar')
          : activeFolder;

   return (
      <>
         <InternalPageShell
            pageId="bookmarks-page"
            mobileTitle={translate(zh, 'bookmarks.bookmarks')}
            searchPlaceholder={zh ? '筛选书签…' : 'Filter bookmarks...'}
            searchValue={query}
            onSearchChange={setQuery}
            searchRef={searchRef}
            navItems={navItems}
            activeNavId={activeNav}
            onSelectNav={(id) => {
               setActiveNav(id);
               setFormOpen(false);
               setToolsOpen(false);
            }}
         >
            {/* Header */}
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-(--fnx-hairline) pb-5">
               <div className="min-w-0 flex-1">
                  <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
                     {headingTitle}
                  </h1>
                  <p className="mt-1 text-[13px] text-(--fnx-muted)">
                     {isReading
                        ? translate(
                             zh,
                             'bookmarks.save_articles_and_pages_to_read_later',
                          )
                        : isMobile
                          ? zh
                             ? '按文件夹与标签整理收藏网页，随时一键打开。'
                             : 'Organize saved URLs with folders and tags.'
                          : zh
                            ? '按文件夹整理收藏网页，支持拖拽排序与 Ctrl+K 快速跳转。'
                            : 'Organize saved URLs into folders. Drag to reorder or press Ctrl+K from any tab to jump.'}
                  </p>
               </div>
               <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
                  {!isReading ? (
                     <>
                        <Button
                           size="sm"
                           onClick={() => fileInputRef.current?.click()}
                        >
                           <Upload className="size-3.5" />
                           <span>{translate(zh, 'bookmarks.import')}</span>
                        </Button>
                        <Button
                           size="sm"
                           variant="primary"
                           onClick={openAddForm}
                        >
                           <Plus className="size-3.5" />
                           <span>
                              {translate(zh, 'bookmarks.add_bookmark')}
                           </span>
                        </Button>
                        <div className="relative">
                           <Button
                              size="sm"
                              variant="ghost"
                              active={toolsOpen}
                              title={zh ? '更多工具' : 'More tools'}
                              onClick={() => setToolsOpen((v) => !v)}
                           >
                              <MoreHorizontal className="size-3.5" />
                           </Button>
                           {toolsOpen && (
                              <>
                                 <div
                                    onClick={() => setToolsOpen(false)}
                                    className="fixed inset-0 z-20"
                                 />
                                 <div className="absolute left-0 z-30 mt-1.5 w-48 rounded-[10px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-1.5 shadow-2xl sm:right-0 sm:left-auto">
                                    <button
                                       type="button"
                                       onClick={() => {
                                          setToolsOpen(false);
                                          sendIpc({ type: 'EXPORT_SHORTCUTS' });
                                       }}
                                       className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-(--fnx-fg) hover:bg-(--fnx-elevated)"
                                    >
                                       <Download className="size-3.5 text-(--fnx-muted)" />
                                       <span>
                                          {translate(zh, 'bookmarks.export')}
                                       </span>
                                    </button>
                                    <button
                                       type="button"
                                       disabled={bookmarks.length < 2}
                                       onClick={() => {
                                          setToolsOpen(false);
                                          sendIpc({
                                             type: 'DEDUPLICATE_BOOKMARKS',
                                          });
                                       }}
                                       className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-(--fnx-fg) hover:bg-(--fnx-elevated) disabled:cursor-default disabled:opacity-45"
                                    >
                                       <Sparkles className="size-3.5 text-(--fnx-muted)" />
                                       <span>
                                          {translate(
                                             zh,
                                             'bookmarks.deduplicate',
                                          )}
                                       </span>
                                    </button>
                                    {!isMobile && (
                                       <button
                                          type="button"
                                          disabled={
                                             checkingHealth ||
                                             bookmarks.length === 0
                                          }
                                          onClick={() => {
                                             setToolsOpen(false);
                                             setCheckingHealth(true);
                                             setHealthResults([]);
                                             sendIpc({
                                                type: 'CHECK_BOOKMARKS_HEALTH',
                                             });
                                          }}
                                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-(--fnx-fg) hover:bg-(--fnx-elevated) disabled:cursor-default disabled:opacity-45"
                                       >
                                          <HeartPulse className="size-3.5 text-(--fnx-muted)" />
                                          <span>
                                             {checkingHealth
                                                ? translate(
                                                     zh,
                                                     'bookmarks.checking_links',
                                                  )
                                                : translate(
                                                     zh,
                                                     'bookmarks.check_broken_links',
                                                  )}
                                          </span>
                                       </button>
                                    )}
                                 </div>
                              </>
                           )}
                        </div>
                        <input
                           ref={fileInputRef}
                           type="file"
                           accept=".json,.html,.htm"
                           className="hidden"
                           onChange={handleImportFile}
                        />
                     </>
                  ) : (
                     <>
                        <Button
                           size="sm"
                           variant="primary"
                           onClick={openAddForm}
                        >
                           <Plus className="size-3.5" />
                           <span>{translate(zh, 'bookmarks.save_link')}</span>
                        </Button>
                        <Button
                           size="sm"
                           variant={clearReadArmed ? 'danger' : 'default'}
                           disabled={!readingList.some((i) => i.read)}
                           onClick={() => {
                              if (!clearReadArmed) {
                                 setClearReadArmed(true);
                                 return;
                              }
                              setClearReadArmed(false);
                              sendIpc({ type: 'CLEAR_READ_READING_LIST' });
                              showToast(
                                 translate(zh, 'bookmarks.cleared_read_items'),
                              );
                           }}
                        >
                           <Trash2 className="size-3.5" />
                           <span>
                              {clearReadArmed
                                 ? translate(zh, 'bookmarks.confirm')
                                 : translate(zh, 'bookmarks.clear_read')}
                           </span>
                        </Button>
                     </>
                  )}
               </div>
            </header>

            {/* Broken Link Health Check Summary Banner */}
            {!isReading &&
               healthResults.length > 0 &&
               (() => {
                  const broken = healthResults.filter((r) => !r.ok);
                  return (
                     <div className="mt-5 space-y-2.5 rounded-[10px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                           <div className="text-[13px] font-medium text-(--fnx-fg)">
                              {broken.length === 0
                                 ? translate(
                                      zh,
                                      'bookmarks.all_links_healthy',
                                      {
                                         v0: healthResults.length,
                                      },
                                   )
                                 : translate(
                                      zh,
                                      'bookmarks.broken_links_found',
                                      {
                                         v0: broken.length,
                                         v1: healthResults.length,
                                      },
                                   )}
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
                                    <Trash2 className="size-3.5" />
                                    <span>
                                       {translate(
                                          zh,
                                          'bookmarks.remove_broken',
                                          {
                                             v0: broken.length,
                                          },
                                       )}
                                    </span>
                                 </Button>
                              )}
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() => setHealthResults([])}
                              >
                                 <X className="size-3.5" />
                              </Button>
                           </div>
                        </div>
                        {broken.length > 0 && (
                           <div className="max-h-48 space-y-1 overflow-y-auto border-t border-(--fnx-hairline) pt-2">
                              {broken.map((item) => (
                                 <div
                                    key={item.url}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-(--fnx-surface)/75 px-2.5 py-1.5 text-[12px]"
                                 >
                                    <span className="truncate font-mono text-(--fnx-secondary)">
                                       {item.url}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-2">
                                       <span className="rounded bg-(--fnx-danger)/15 px-1.5 py-0.5 font-mono text-[10.5px] text-(--fnx-danger)">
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
                                                prev.filter(
                                                   (x) => x.url !== item.url,
                                                ),
                                             );
                                          }}
                                          className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                                       >
                                          <Trash2 className="size-3.5" />
                                       </button>
                                    </div>
                                 </div>
                              ))}
                           </div>
                        )}
                     </div>
                  );
               })()}

            {/* Add / Edit Inline Drawer */}
            {formOpen && (
               <form
                  onSubmit={handleSaveForm}
                  className="mt-5 grid grid-cols-1 gap-2.5 rounded-[10px] border border-(--fnx-accent)/55 bg-(--fnx-panel) p-3.5 sm:grid-cols-12"
               >
                  <div className="sm:col-span-4">
                     <Input
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder={translate(zh, 'bookmarks.title_optional')}
                     />
                  </div>
                  <div
                     className={!isReading ? 'sm:col-span-4' : 'sm:col-span-6'}
                  >
                     <Input
                        value={formUrl}
                        onChange={(e) => setFormUrl(e.target.value)}
                        placeholder={translate(
                           zh,
                           'bookmarks.url_e_g_github_com',
                        )}
                        autoFocus
                     />
                  </div>
                  {!isReading && (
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
                  {!isReading && (
                     <div className="sm:col-span-4">
                        <Input
                           value={formTags}
                           onChange={(e) => setFormTags(e.target.value)}
                           placeholder={translate(
                              zh,
                              'bookmarks.tags_placeholder',
                           )}
                        />
                     </div>
                  )}
                  <div className="flex items-center justify-end gap-1.5 sm:col-span-2">
                     <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        className="flex-1"
                     >
                        {translate(zh, 'bookmarks.save')}
                     </Button>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setFormOpen(false)}
                        aria-label={translate(zh, 'bookmarks.cancel')}
                     >
                        <X className="size-3.5" />
                     </Button>
                  </div>
               </form>
            )}

            {/* Main List Area */}
            <div className="mt-5">
               {!isReading ? (
                  filteredBookmarks.length === 0 ? (
                     <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/45 px-6 py-16 text-center">
                        <Bookmark className="mb-3 size-7 text-(--fnx-muted) opacity-55" />
                        <div className="text-[14px] font-medium text-(--fnx-fg)">
                           {query
                              ? translate(zh, 'bookmarks.no_matching_bookmarks')
                              : translate(
                                   zh,
                                   'bookmarks.no_bookmarks_here_yet',
                                )}
                        </div>
                        <Button
                           size="sm"
                           variant="primary"
                           className="mt-3"
                           onClick={openAddForm}
                        >
                           <Plus className="size-3.5" />
                           <span>
                              {translate(zh, 'bookmarks.add_a_bookmark')}
                           </span>
                        </Button>
                     </div>
                  ) : (
                     <div
                        data-fnx="bookmarks-list"
                        className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 divide-y divide-(--fnx-hairline)"
                     >
                        {filteredBookmarks.map((b) => (
                           <div
                              key={b.url}
                              draggable={!isMobile}
                              onDragStart={() => {
                                 if (!isMobile) setDragUrl(b.url);
                              }}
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
                              className={`group flex cursor-pointer flex-col gap-2 px-3.5 py-3 transition-colors hover:bg-(--fnx-elevated)/45 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 ${
                                 dragUrl === b.url ? 'opacity-45' : ''
                              }`}
                           >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                 <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface)">
                                    <SiteEmblem
                                       url={b.url}
                                       title={b.title}
                                       incognito={!!config.incognito}
                                       size="sm"
                                       bare
                                    />
                                 </div>
                                 <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                       <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                          {b.title || formatHost(b.url)}
                                       </span>
                                       {b.folder &&
                                          activeFolder === '__all__' && (
                                             <span className="shrink-0 rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-(--fnx-muted)">
                                                {b.folder}
                                             </span>
                                          )}
                                       {Array.isArray(b.tags) &&
                                          b.tags.map((tag, tidx) => (
                                             <button
                                                key={tag}
                                                type="button"
                                                onClick={(e) => {
                                                   e.stopPropagation();
                                                   setQuery(`#${tag}`);
                                                }}
                                                className={`shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 font-mono text-[10.5px] leading-none transition-opacity hover:opacity-90 ${
                                                   tidx === 0
                                                      ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                                      : 'border border-(--fnx-hairline) bg-(--fnx-bg)/80 text-(--fnx-secondary)'
                                                }`}
                                             >
                                                #{tag}
                                             </button>
                                          ))}
                                    </div>
                                    <div className="mt-0.5 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                                       {b.url}
                                    </div>
                                 </div>
                              </div>
                              <div
                                 className="flex shrink-0 items-center justify-end gap-1"
                                 onClick={(e) => e.stopPropagation()}
                              >
                                 <button
                                    type="button"
                                    title={translate(
                                       zh,
                                       'bookmarks.open_in_background_tab',
                                    )}
                                    onClick={() =>
                                       sendIpc({
                                          type: 'NEW_TAB',
                                          url: b.url,
                                          title: b.title || '',
                                          background: true,
                                       })
                                    }
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                                 >
                                    <ExternalLink className="size-3.5" />
                                 </button>
                                 <button
                                    type="button"
                                    title={translate(zh, 'bookmarks.copy_url')}
                                    onClick={() => {
                                       navigator.clipboard
                                          ?.writeText(b.url)
                                          .then(() =>
                                             showToast(
                                                translate(
                                                   zh,
                                                   'bookmarks.bookmark_url_copied',
                                                ),
                                             ),
                                          );
                                    }}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                                 >
                                    <Copy className="size-3.5" />
                                 </button>
                                 <button
                                    type="button"
                                    title={translate(zh, 'bookmarks.edit')}
                                    onClick={() => openEditForm(b)}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-75 transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) hover:opacity-100 sm:size-7"
                                 >
                                    <Edit3 className="size-3.5" />
                                 </button>
                                 <button
                                    type="button"
                                    title={translate(zh, 'bookmarks.remove')}
                                    onClick={() =>
                                       sendIpc({
                                          type: 'REMOVE_BOOKMARK',
                                          url: b.url,
                                       })
                                    }
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) opacity-75 transition-colors hover:bg-(--fnx-danger)/12 hover:text-(--fnx-danger) hover:opacity-100 sm:size-7"
                                 >
                                    <Trash2 className="size-3.5" />
                                 </button>
                              </div>
                           </div>
                        ))}
                     </div>
                  )
               ) : (
                  <div className="space-y-4">
                     <div className="inline-flex rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg)/65 p-[3px]">
                        {(
                           [
                              ['all', translate(zh, 'bookmarks.all')],
                              ['unread', translate(zh, 'bookmarks.unread')],
                              ['read', translate(zh, 'bookmarks.read')],
                           ] as const
                        ).map(([key, label]) => (
                           <button
                              key={key}
                              type="button"
                              onClick={() => setReadingFilter(key)}
                              className={`cursor-pointer rounded-md px-3 py-1 text-[12px] font-medium transition-colors ${
                                 readingFilter === key
                                    ? 'bg-(--fnx-elevated) text-(--fnx-fg)'
                                    : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                              }`}
                           >
                              {label}
                           </button>
                        ))}
                     </div>
                     {filteredReading.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/45 px-6 py-16 text-center">
                           <BookOpen className="mb-3 size-7 text-(--fnx-muted) opacity-55" />
                           <div className="text-[14px] font-medium text-(--fnx-fg)">
                              {translate(zh, 'bookmarks.reading_list_is_empty')}
                           </div>
                        </div>
                     ) : (
                        <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 divide-y divide-(--fnx-hairline)">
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
                                    sendIpc({
                                       type: 'NAVIGATE',
                                       url: item.url,
                                    });
                                 }}
                                 className="group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-(--fnx-elevated)/45"
                              >
                                 <div className="flex min-w-0 flex-1 items-center gap-3">
                                    <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface)">
                                       <SiteEmblem
                                          url={item.url}
                                          title={item.title}
                                          incognito={!!config.incognito}
                                          size="sm"
                                          bare
                                       />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                       <div
                                          className={`truncate text-[13px] font-medium ${item.read ? 'text-(--fnx-muted) line-through' : 'text-(--fnx-fg)'}`}
                                       >
                                          {item.title || formatHost(item.url)}
                                       </div>
                                       <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-(--fnx-muted)">
                                          <span className="truncate">
                                             {formatHost(item.url)}
                                          </span>
                                          {item.added_at ? (
                                             <span className="shrink-0">
                                                ·{' '}
                                                {formatTimeAgo(
                                                   item.added_at,
                                                   zh,
                                                )}
                                             </span>
                                          ) : null}
                                       </div>
                                    </div>
                                 </div>
                                 <div
                                    className="flex shrink-0 items-center gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                 >
                                    <button
                                       type="button"
                                       title={
                                          item.read
                                             ? translate(
                                                  zh,
                                                  'bookmarks.mark_unread',
                                               )
                                             : translate(
                                                  zh,
                                                  'bookmarks.mark_read',
                                               )
                                       }
                                       onClick={() =>
                                          sendIpc({
                                             type: 'TOGGLE_READING_LIST_READ',
                                             id: item.id,
                                             url: item.url,
                                             read: !item.read,
                                          })
                                       }
                                       className="flex size-7 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <Check
                                          className={`size-3.5 ${item.read ? 'text-(--fnx-success)' : ''}`}
                                       />
                                    </button>
                                    <button
                                       type="button"
                                       title={translate(
                                          zh,
                                          'bookmarks.open_in_new_tab',
                                       )}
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
                                       className="flex size-7 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <ExternalLink className="size-3.5" />
                                    </button>
                                    <button
                                       type="button"
                                       title={translate(
                                          zh,
                                          'bookmarks.remove_2',
                                       )}
                                       onClick={() =>
                                          sendIpc({
                                             type: 'REMOVE_READING_LIST',
                                             id: item.id,
                                             url: item.url,
                                          })
                                       }
                                       className="flex size-7 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-danger)/12 hover:text-(--fnx-danger)"
                                    >
                                       <Trash2 className="size-3.5" />
                                    </button>
                                 </div>
                              </div>
                           ))}
                        </div>
                     )}
                  </div>
               )}
            </div>
         </InternalPageShell>
         <ToastBanner message={message} visible={visible} />
      </>
   );
};
