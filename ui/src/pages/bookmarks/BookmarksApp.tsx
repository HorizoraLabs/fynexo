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
   Plus,
   Search,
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

type ActiveSection = 'bookmarks' | 'reading';
type ReadingFilter = 'all' | 'unread' | 'read';

export const BookmarksApp: React.FC = () => {
   const initial = useMemo(() => getBootPayload(), []);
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
      return () => window.removeEventListener('keydown', onKeyDown);
   }, []);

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
         showToast(zh ? '请输入有效网址' : 'Enter a valid URL');
         return;
      }
      const title = formTitle.trim() || formatHost(url);
      if (section === 'reading') {
         sendIpc({ type: 'ADD_READING_LIST', url, title });
         showToast(zh ? '已加入稍后阅读' : 'Saved to Reading List');
      } else if (editingOrigUrl) {
         sendIpc({
            type: 'EDIT_BOOKMARK',
            orig_url: editingOrigUrl,
            url,
            title,
            folder: formFolder.trim(),
         });
         showToast(zh ? '已更新书签' : 'Bookmark updated');
      } else {
         sendIpc({
            type: 'ADD_BOOKMARK',
            url,
            title,
            folder: formFolder.trim(),
         });
         showToast(zh ? '已添加书签' : 'Bookmark added');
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
            showToast(zh ? '正在导入书签...' : 'Importing bookmarks...');
         }
      };
      reader.readAsText(file);
      e.target.value = '';
   };

   return (
      <div
         data-fnx="bookmarks-page"
         className="mx-auto flex min-h-dvh w-full max-w-[1040px] flex-col gap-5 px-4 py-7 sm:px-6"
      >
         {/* Header */}
         <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
               <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] text-(--fnx-accent)">
                  {section === 'bookmarks' ? (
                     <Bookmark className="h-[18px] w-[18px]" />
                  ) : (
                     <BookOpen className="h-[18px] w-[18px]" />
                  )}
               </div>
               <div>
                  <h1 className="text-[var(--t-xl)] font-semibold tracking-tight text-[var(--fnx-fg)]">
                     {section === 'bookmarks'
                        ? zh
                           ? '书签管理'
                           : 'Bookmarks'
                        : zh
                          ? '稍后阅读'
                          : 'Reading List'}
                  </h1>
                  <p className="text-[var(--t-xs)] text-[var(--fnx-muted)]">
                     {section === 'bookmarks'
                        ? zh
                           ? '整理文件夹、拖拽排序，并与顶栏书签栏实时同步'
                           : 'Organize folders, drag to reorder, and sync live with the bookmarks bar'
                        : zh
                          ? '暂存未读文章与链接，读完一键归档'
                          : 'Save articles and pages to read later'}
                  </p>
               </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
               <Button variant="primary" onClick={openAddForm}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                     {section === 'bookmarks'
                        ? zh
                           ? '添加书签'
                           : 'Add bookmark'
                        : zh
                          ? '添加文章'
                          : 'Save link'}
                  </span>
               </Button>
               {section === 'bookmarks' ? (
                  <>
                     <Button onClick={() => fileInputRef.current?.click()}>
                        <Upload className="h-3.5 w-3.5" />
                        <span>{zh ? '导入' : 'Import'}</span>
                     </Button>
                     <Button
                        onClick={() => sendIpc({ type: 'EXPORT_SHORTCUTS' })}
                     >
                        <Download className="h-3.5 w-3.5" />
                        <span>{zh ? '导出' : 'Export'}</span>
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
                        showToast(zh ? '已清理已读文章' : 'Cleared read items');
                     }}
                  >
                     <Trash2 className="h-3.5 w-3.5" />
                     <span>
                        {clearReadArmed
                           ? zh
                              ? '确认清理？'
                              : 'Confirm?'
                           : zh
                             ? '清理已读'
                             : 'Clear read'}
                     </span>
                  </Button>
               )}
            </div>
         </header>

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
                  <span>{zh ? '书签' : 'Bookmarks'}</span>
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
                  <span>{zh ? '稍后阅读' : 'Reading List'}</span>
                  <span className="font-mono text-[var(--t-2xs)] opacity-70">
                     {unreadCount}
                  </span>
               </Button>
            </div>

            <div className="relative w-full sm:w-72">
               <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fnx-muted)]" />
               <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                     zh
                        ? '搜索标题、网址或文件夹...'
                        : 'Search title, URL, or folder...'
                  }
                  className="pl-8.5 pr-7"
               />
               {query && (
                  <button
                     type="button"
                     onClick={() => setQuery('')}
                     aria-label={zh ? '清除搜索' : 'Clear search'}
                     className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--fnx-muted)] hover:text-[var(--fnx-fg)] cursor-pointer"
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
               className="grid grid-cols-1 gap-2.5 rounded-(--r-lg) border border-(--fnx-accent)/45 bg-[var(--fnx-panel)] p-3.5 sm:grid-cols-12"
            >
               <div className="sm:col-span-4">
                  <Input
                     value={formTitle}
                     onChange={(e) => setFormTitle(e.target.value)}
                     placeholder={zh ? '标题（可选）' : 'Title (optional)'}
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
                        zh ? '网址 (例如 github.com)' : 'URL (e.g. github.com)'
                     }
                     autoFocus
                  />
               </div>
               {section === 'bookmarks' && (
                  <div className="sm:col-span-2">
                     <Input
                        value={formFolder}
                        onChange={(e) => setFormFolder(e.target.value)}
                        placeholder={zh ? '文件夹' : 'Folder'}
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
                     {zh ? '保存' : 'Save'}
                  </Button>
                  <Button
                     variant="ghost"
                     onClick={() => setFormOpen(false)}
                     aria-label={zh ? '取消' : 'Cancel'}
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
                           ? 'bg-[var(--fnx-accent-soft)] text-[var(--fnx-fg)] border border-(--fnx-accent)/40'
                           : 'text-[var(--fnx-secondary)] hover:bg-[var(--fnx-hover)] border border-transparent'
                     }`}
                  >
                     <span className="flex items-center gap-2">
                        <Bookmark className="h-3.5 w-3.5" />
                        {zh ? '全部书签' : 'All bookmarks'}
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
                           ? 'bg-[var(--fnx-accent-soft)] text-[var(--fnx-fg)] border border-(--fnx-accent)/40'
                           : 'text-[var(--fnx-secondary)] hover:bg-[var(--fnx-hover)] border border-transparent'
                     }`}
                  >
                     <span className="flex items-center gap-2">
                        <Folder className="h-3.5 w-3.5 opacity-60" />
                        {zh ? '根目录' : 'Root bar'}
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
                              ? 'bg-[var(--fnx-accent-soft)] text-[var(--fnx-fg)] border border-(--fnx-accent)/40'
                              : 'text-[var(--fnx-secondary)] hover:bg-[var(--fnx-hover)] border border-transparent'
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
                     <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-[var(--fnx-hairline)] bg-[var(--fnx-surface)]/50 px-6 py-14 text-center">
                        <Bookmark className="mb-3 h-7 w-7 text-[var(--fnx-muted)] opacity-60" />
                        <div className="text-[var(--t-md)] font-medium text-[var(--fnx-fg)]">
                           {query
                              ? zh
                                 ? '未找到匹配书签'
                                 : 'No matching bookmarks'
                              : zh
                                ? '这里还没有书签'
                                : 'No bookmarks here yet'}
                        </div>
                        <Button
                           size="sm"
                           variant="primary"
                           className="mt-3"
                           onClick={openAddForm}
                        >
                           <Plus className="h-3.5 w-3.5" />
                           <span>
                              {zh ? '添加第一个书签' : 'Add a bookmark'}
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
                           className={`group flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] px-3 py-2.5 transition-colors hover:border-[var(--fnx-hairline-hover)] hover:bg-[var(--fnx-hover)] cursor-pointer ${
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
                                    <span className="truncate text-[var(--t-sm)] font-medium text-[var(--fnx-fg)]">
                                       {b.title || formatHost(b.url)}
                                    </span>
                                    {b.folder && (
                                       <span className="shrink-0 rounded-[var(--r-xs)] border border-[var(--fnx-hairline)] bg-[var(--fnx-surface)] px-1.5 py-0.5 text-[var(--t-2xs)] text-[var(--fnx-muted)]">
                                          {b.folder}
                                       </span>
                                    )}
                                 </div>
                                 <div className="truncate text-[var(--t-xs)] text-[var(--fnx-muted)]">
                                    {b.url}
                                 </div>
                              </div>
                           </div>
                           <div
                              className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                              onClick={(e) => e.stopPropagation()}
                           >
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={
                                    zh
                                       ? '后台新标签打开'
                                       : 'Open in background tab'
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
                                 title={zh ? '复制网址' : 'Copy URL'}
                                 onClick={() => {
                                    navigator.clipboard
                                       ?.writeText(b.url)
                                       .then(() =>
                                          showToast(
                                             zh
                                                ? '已复制书签网址'
                                                : 'Bookmark URL copied',
                                          ),
                                       );
                                 }}
                              >
                                 <Copy className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={zh ? '编辑' : 'Edit'}
                                 onClick={() => openEditForm(b)}
                              >
                                 <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={zh ? '删除' : 'Remove'}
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
                        ['all', zh ? '全部' : 'All'],
                        ['unread', zh ? '未读' : 'Unread'],
                        ['read', zh ? '已读' : 'Read'],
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
                  <div className="flex flex-col items-center justify-center rounded-(--r-lg) border border-dashed border-[var(--fnx-hairline)] bg-[var(--fnx-surface)]/50 px-6 py-14 text-center">
                     <BookOpen className="mb-3 h-7 w-7 text-[var(--fnx-muted)] opacity-60" />
                     <div className="text-[var(--t-md)] font-medium text-[var(--fnx-fg)]">
                        {zh ? '稍后阅读列表为空' : 'Reading List is empty'}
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
                           className="group flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-[var(--fnx-panel)] px-3 py-2.5 transition-colors hover:border-[var(--fnx-hairline-hover)] hover:bg-[var(--fnx-hover)] cursor-pointer"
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
                                    className={`truncate text-[var(--t-sm)] font-medium ${item.read ? 'text-[var(--fnx-muted)] line-through' : 'text-[var(--fnx-fg)]'}`}
                                 >
                                    {item.title || formatHost(item.url)}
                                 </div>
                                 <div className="flex items-center gap-2 text-[var(--t-xs)] text-[var(--fnx-muted)]">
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
                                       ? zh
                                          ? '标为未读'
                                          : 'Mark unread'
                                       : zh
                                         ? '标为已读'
                                         : 'Mark read'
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
                                 title={zh ? '新标签打开' : 'Open in new tab'}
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
                                 title={zh ? '移除' : 'Remove'}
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
