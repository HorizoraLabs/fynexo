import React, {
   useCallback,
   useEffect,
   useMemo,
   useRef,
   useState,
} from 'react';
import {
   ArrowLeft,
   Check,
   CheckSquare,
   Code2,
   Columns2,
   Copy,
   Download,
   ExternalLink,
   Eye,
   FileText,
   Globe,
   Hash,
   Heading2,
   Link2,
   NotebookPen,
   Pencil,
   Pin,
   PinOff,
   Plus,
   Quote,
   Trash2,
   Unlink,
} from 'lucide-react';
import { Button, ToastBanner, useToast } from '@/components/Primitives';
import { Kbd, TagChip } from '@/components/UiChips';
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
   sendIpc,
   syncDocLangAndTitle,
} from '@/lib/ipc';
import {
   deriveNoteTitle,
   formatCompactLinkPath,
   makeNoteId,
   noteExcerpt,
   parseNoteBlocks,
   toggleChecklistLineInText,
} from '@/lib/noteMarkdown';
import { applyThemeAndTokens } from '@/lib/theme';
import type {
   AppConfig,
   BootPayload,
   ComponentStyles,
   NoteItem,
   ThemeColors,
} from '@/lib/types';
import { translate } from '@/lib/i18n';

type EditorMode = 'edit' | 'split' | 'preview';

function sanitizeTagInput(raw: string): string {
   return raw.trim().replace(/^#+/, '').replace(/\s+/g, '-').slice(0, 24);
}

export const NotesApp: React.FC = () => {
   const isMobile = getPlatform() === 'mobile';
   const initial = useMemo(() => getBootPayload(), []);
   const [config, setConfig] = useState<AppConfig>(initial.config || {});
   const [styles, setStyles] = useState<ComponentStyles>(initial.styles || {});
   const [activeTheme, setActiveTheme] = useState<ThemeColors>(
      initial.active_theme || {},
   );
   const [notes, setNotes] = useState<NoteItem[]>(
      Array.isArray(initial.notes) ? initial.notes : [],
   );

   const [activeNav, setActiveNav] = useState<string>('__all__');
   const [query, setQuery] = useState('');
   const [selectedId, setSelectedId] = useState<string | null>(() => {
      const h = window.location.hash.replace(/^#/, '').trim();
      return h || null;
   });
   const [editorMode, setEditorMode] = useState<EditorMode>('edit');
   const [draftTitle, setDraftTitle] = useState('');
   const [draftContent, setDraftContent] = useState('');
   const [draftTags, setDraftTags] = useState<string[]>([]);
   const [draftSiteHost, setDraftSiteHost] = useState('');
   const [draftSiteUrl, setDraftSiteUrl] = useState('');
   const [draftPinned, setDraftPinned] = useState(false);
   const [tagInputOpen, setTagInputOpen] = useState(false);
   const [tagDraft, setTagDraft] = useState('');
   const [deleteArmedId, setDeleteArmedId] = useState<string | null>(null);
   const [dirty, setDirty] = useState(false);

   const searchRef = useRef<HTMLInputElement>(null);
   const titleInputRef = useRef<HTMLInputElement>(null);
   const contentRef = useRef<HTMLTextAreaElement>(null);
   const saveTimerRef = useRef<number | null>(null);
   const dirtyRef = useRef(false);
   const selectedIdRef = useRef<string | null>(selectedId);
   const { message, visible, showToast } = useToast();

   const zh = isZhLocale(config.language);

   useEffect(() => {
      dirtyRef.current = dirty;
   }, [dirty]);

   useEffect(() => {
      selectedIdRef.current = selectedId;
   }, [selectedId]);

   useEffect(() => {
      applyThemeAndTokens(styles, activeTheme, config);
      syncDocLangAndTitle(zh, '笔记', 'Notes');
   }, [styles, activeTheme, config, zh]);

   const loadNoteIntoDraft = useCallback((note: NoteItem) => {
      setDraftTitle(note.title || '');
      setDraftContent(note.content || '');
      setDraftTags(Array.isArray(note.tags) ? note.tags : []);
      setDraftSiteHost(note.site_host || '');
      setDraftSiteUrl(note.site_url || '');
      setDraftPinned(Boolean(note.pinned));
      setTagInputOpen(false);
      setTagDraft('');
      setDirty(false);
   }, []);

   // Hydrate initial hash-selected note if present
   useEffect(() => {
      if (!selectedId) return;
      const found = notes.find((n) => n.id === selectedId);
      if (found) {
         loadNoteIntoDraft(found);
      } else {
         setSelectedId(null);
      }
      // Run once on initial mount for hash deep-link
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);

   useEffect(() => {
      const onHash = () => {
         const h = window.location.hash.replace(/^#/, '').trim();
         if (!h) return;
         const found = notes.find((n) => n.id === h);
         if (found) {
            setSelectedId(found.id);
            loadNoteIntoDraft(found);
         }
      };
      window.addEventListener('hashchange', onHash);
      return () => window.removeEventListener('hashchange', onHash);
   }, [notes, loadNoteIntoDraft]);

   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (payload: BootPayload) => {
         if (!payload) return;
         if (payload.config)
            setConfig((prev) => ({ ...prev, ...payload.config }));
         if (payload.styles) setStyles(payload.styles);
         if (payload.active_theme) setActiveTheme(payload.active_theme);
         if (Array.isArray(payload.notes)) {
            setNotes(payload.notes);
            const curId = selectedIdRef.current;
            if (curId && !dirtyRef.current) {
               const updated = payload.notes.find((n) => n.id === curId);
               if (updated) {
                  loadNoteIntoDraft(updated);
               }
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
      };
   }, [loadNoteIntoDraft]);

   useEffect(() => {
      if (!deleteArmedId) return;
      const t = window.setTimeout(() => setDeleteArmedId(null), 3500);
      return () => window.clearTimeout(t);
   }, [deleteArmedId]);

   useEffect(() => {
      return () => {
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
         }
      };
   }, []);

   const persistNoteNow = useCallback(
      (payload: {
         id: string;
         title: string;
         content: string;
         site_host: string;
         site_url: string;
         tags: string[];
         pinned: boolean;
      }) => {
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
         }
         const now = Math.floor(Date.now() / 1000);
         setNotes((prev) => {
            const existing = prev.find((n) => n.id === payload.id);
            const nextItem: NoteItem = {
               id: payload.id,
               title: payload.title,
               content: payload.content,
               site_host: payload.site_host || undefined,
               site_url: payload.site_url || undefined,
               tags: payload.tags,
               pinned: payload.pinned,
               created_at: existing?.created_at || now,
               updated_at: now,
            };
            const others = prev.filter((n) => n.id !== payload.id);
            const merged = [nextItem, ...others];
            merged.sort((a, b) => {
               const pa = a.pinned ? 1 : 0;
               const pb = b.pinned ? 1 : 0;
               if (pa !== pb) return pb - pa;
               return (b.updated_at || 0) - (a.updated_at || 0);
            });
            return merged;
         });
         sendIpc({
            type: 'UPSERT_NOTE',
            id: payload.id,
            title: payload.title,
            content: payload.content,
            site_host: payload.site_host,
            site_url: payload.site_url,
            tags: payload.tags,
            pinned: payload.pinned,
         });
         setDirty(false);
      },
      [],
   );

   const scheduleSave = useCallback(
      (payload: {
         id: string;
         title: string;
         content: string;
         site_host: string;
         site_url: string;
         tags: string[];
         pinned: boolean;
      }) => {
         setDirty(true);
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
         }
         saveTimerRef.current = window.setTimeout(() => {
            persistNoteNow(payload);
         }, 320);
      },
      [persistNoteNow],
   );

   const flushCurrentDraft = useCallback(() => {
      if (!selectedId || !dirtyRef.current) return;
      persistNoteNow({
         id: selectedId,
         title: draftTitle,
         content: draftContent,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
   }, [
      selectedId,
      draftTitle,
      draftContent,
      draftSiteHost,
      draftSiteUrl,
      draftTags,
      draftPinned,
      persistNoteNow,
   ]);

   const handleCreateNote = () => {
      flushCurrentDraft();
      const newId = makeNoteId();
      const initialTags = activeNav.startsWith('tag:')
         ? [activeNav.slice(4)]
         : [];
      const initialHost = activeNav.startsWith('site:')
         ? activeNav.slice(5)
         : '';
      const initialPinned = activeNav === '__pinned__';
      const created: NoteItem = {
         id: newId,
         title: '',
         content: '',
         site_host: initialHost || undefined,
         site_url: initialHost ? `https://${initialHost}` : undefined,
         tags: initialTags,
         pinned: initialPinned,
         created_at: Math.floor(Date.now() / 1000),
         updated_at: Math.floor(Date.now() / 1000),
      };
      persistNoteNow({
         id: created.id,
         title: created.title,
         content: created.content,
         site_host: created.site_host || '',
         site_url: created.site_url || '',
         tags: created.tags || [],
         pinned: Boolean(created.pinned),
      });
      setSelectedId(newId);
      loadNoteIntoDraft(created);
      setEditorMode('edit');
      requestAnimationFrame(() => titleInputRef.current?.focus());
   };

   const handleSelectNote = (note: NoteItem) => {
      flushCurrentDraft();
      setSelectedId(note.id);
      loadNoteIntoDraft(note);
   };

   const handleBackToList = () => {
      flushCurrentDraft();
      setSelectedId(null);
      if (window.location.hash) {
         try {
            window.history.replaceState(null, '', window.location.pathname);
         } catch {
            // ignore
         }
      }
   };

   const handleDeleteNote = (id: string) => {
      if (deleteArmedId !== id) {
         setDeleteArmedId(id);
         return;
      }
      setDeleteArmedId(null);
      if (saveTimerRef.current !== null) {
         window.clearTimeout(saveTimerRef.current);
         saveTimerRef.current = null;
      }
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (selectedId === id) {
         setSelectedId(null);
         setDirty(false);
      }
      sendIpc({ type: 'DELETE_NOTE', id });
      showToast(translate(zh, 'notes.deleted_toast'));
   };

   const handleTogglePin = (note: NoteItem) => {
      const nextPinned = !note.pinned;
      if (selectedId === note.id) {
         setDraftPinned(nextPinned);
         persistNoteNow({
            id: note.id,
            title: draftTitle,
            content: draftContent,
            site_host: draftSiteHost,
            site_url: draftSiteUrl,
            tags: draftTags,
            pinned: nextPinned,
         });
         return;
      }
      setNotes((prev) => {
         const updated = prev.map((n) =>
            n.id === note.id ? { ...n, pinned: nextPinned } : n,
         );
         updated.sort((a, b) => {
            const pa = a.pinned ? 1 : 0;
            const pb = b.pinned ? 1 : 0;
            if (pa !== pb) return pb - pa;
            return (b.updated_at || 0) - (a.updated_at || 0);
         });
         return updated;
      });
      sendIpc({ type: 'TOGGLE_PIN_NOTE', id: note.id, pinned: nextPinned });
   };

   const handleExportMarkdown = (note: NoteItem) => {
      const title = deriveNoteTitle(
         note.title,
         note.content,
         translate(zh, 'notes.untitled'),
      );
      const headerLines: string[] = [`# ${title}`];
      if (note.site_url || note.site_host) {
         headerLines.push(`> Source: ${note.site_url || note.site_host}`);
      }
      if (Array.isArray(note.tags) && note.tags.length > 0) {
         headerLines.push(`> Tags: ${note.tags.map((t) => `#${t}`).join(' ')}`);
      }
      const body = `${headerLines.join('\n')}\n\n${note.content || ''}\n`;
      sendIpc({
         type: 'SAVE_MARKDOWN_FILE',
         title,
         url: note.site_url || 'fynexo://notes',
         markdown: body,
      });
      if (!isMobile) {
         showToast(translate(zh, 'notes.exported_toast'));
      }
   };

   const handleCopyNote = (text: string) => {
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast(translate(zh, 'notes.copied_toast'));
   };

   const insertSnippet = (snippet: string) => {
      if (!selectedId) return;
      if (editorMode === 'preview') setEditorMode('edit');
      const prefix =
         draftContent.length > 0 && !draftContent.endsWith('\n') ? '\n' : '';
      const next = `${draftContent}${prefix}${snippet}`;
      setDraftContent(next);
      scheduleSave({
         id: selectedId,
         title: draftTitle,
         content: next,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
      requestAnimationFrame(() => {
         const ta = contentRef.current;
         if (ta) {
            ta.focus();
            ta.setSelectionRange(next.length, next.length);
         }
      });
   };

   const handleToggleChecklist = (lineIdx: number) => {
      if (!selectedId) return;
      const next = toggleChecklistLineInText(draftContent, lineIdx);
      setDraftContent(next);
      persistNoteNow({
         id: selectedId,
         title: draftTitle,
         content: next,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
   };

   const handleAddTag = () => {
      if (!selectedId) return;
      const clean = sanitizeTagInput(tagDraft);
      setTagDraft('');
      setTagInputOpen(false);
      if (!clean) return;
      if (draftTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
         return;
      }
      const nextTags = [...draftTags, clean].slice(0, 12);
      setDraftTags(nextTags);
      persistNoteNow({
         id: selectedId,
         title: draftTitle,
         content: draftContent,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: nextTags,
         pinned: draftPinned,
      });
   };

   const handleRemoveTag = (tag: string) => {
      if (!selectedId) return;
      const nextTags = draftTags.filter((t) => t !== tag);
      setDraftTags(nextTags);
      persistNoteNow({
         id: selectedId,
         title: draftTitle,
         content: draftContent,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: nextTags,
         pinned: draftPinned,
      });
   };

   const handleUnlinkSite = () => {
      if (!selectedId) return;
      setDraftSiteHost('');
      setDraftSiteUrl('');
      persistNoteNow({
         id: selectedId,
         title: draftTitle,
         content: draftContent,
         site_host: '',
         site_url: '',
         tags: draftTags,
         pinned: draftPinned,
      });
   };

   const stats = useMemo(() => {
      let pinned = 0;
      let linked = 0;
      let unlinked = 0;
      const tagMap = new Map<string, number>();
      const siteMap = new Map<string, number>();
      for (const n of notes) {
         if (n.pinned) pinned++;
         const host = String(n.site_host || '').trim();
         if (host) {
            linked++;
            siteMap.set(host, (siteMap.get(host) || 0) + 1);
         } else {
            unlinked++;
         }
         if (Array.isArray(n.tags)) {
            for (const t of n.tags) {
               const clean = String(t || '').trim();
               if (clean) tagMap.set(clean, (tagMap.get(clean) || 0) + 1);
            }
         }
      }
      return {
         pinned,
         linked,
         unlinked,
         tags: Array.from(tagMap.entries()).sort((a, b) => b[1] - a[1]),
         sites: Array.from(siteMap.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12),
      };
   }, [notes]);

   const filteredNotes = useMemo(() => {
      const q = query.trim().toLowerCase();
      const cleanQ = q.startsWith('#') ? q.slice(1) : q;
      return notes.filter((n) => {
         if (activeNav === '__pinned__' && !n.pinned) return false;
         if (activeNav === '__linked__' && !n.site_host) return false;
         if (activeNav === '__unlinked__' && Boolean(n.site_host)) return false;
         if (activeNav.startsWith('tag:')) {
            const want = activeNav.slice(4).toLowerCase();
            if (
               !Array.isArray(n.tags) ||
               !n.tags.some((t) => t.toLowerCase() === want)
            ) {
               return false;
            }
         }
         if (activeNav.startsWith('site:')) {
            const want = activeNav.slice(5).toLowerCase();
            if ((n.site_host || '').toLowerCase() !== want) return false;
         }
         if (!q) return true;
         return (
            String(n.title || '')
               .toLowerCase()
               .includes(q) ||
            String(n.content || '')
               .toLowerCase()
               .includes(q) ||
            String(n.site_host || '')
               .toLowerCase()
               .includes(q) ||
            (Array.isArray(n.tags) &&
               n.tags.some((t) => t.toLowerCase().includes(cleanQ)))
         );
      });
   }, [notes, activeNav, query]);

   const navItems = useMemo<InternalNavItem[]>(() => {
      const items: InternalNavItem[] = [
         {
            id: '__all__',
            label: translate(zh, 'notes.nav_all'),
            icon: <NotebookPen className="size-3.5" />,
            count: notes.length,
         },
         {
            id: '__pinned__',
            label: translate(zh, 'notes.nav_pinned'),
            icon: <Pin className="size-3.5" />,
            count: stats.pinned,
         },
         {
            id: '__linked__',
            label: translate(zh, 'notes.nav_linked'),
            icon: <Link2 className="size-3.5" />,
            count: stats.linked,
         },
         {
            id: '__unlinked__',
            label: translate(zh, 'notes.nav_scratch'),
            icon: <FileText className="size-3.5" />,
            count: stats.unlinked,
         },
      ];
      stats.tags.forEach(([tag, count], idx) => {
         items.push({
            id: `tag:${tag}`,
            label: `#${tag}`,
            icon: <Hash className="size-3.5" />,
            count,
            dividerBefore: idx === 0,
         });
      });
      stats.sites.forEach(([host, count], idx) => {
         items.push({
            id: `site:${host}`,
            label: host,
            icon: <Globe className="size-3.5" />,
            count,
            dividerBefore: idx === 0,
         });
      });
      return items;
   }, [zh, notes.length, stats]);

   const activeTitle = useMemo(() => {
      if (activeNav === '__all__') return translate(zh, 'notes.nav_all');
      if (activeNav === '__pinned__') return translate(zh, 'notes.nav_pinned');
      if (activeNav === '__linked__') return translate(zh, 'notes.nav_linked');
      if (activeNav === '__unlinked__')
         return translate(zh, 'notes.nav_scratch');
      if (activeNav.startsWith('tag:')) return `#${activeNav.slice(4)}`;
      if (activeNav.startsWith('site:')) return activeNav.slice(5);
      return translate(zh, 'notes.nav_all');
   }, [activeNav, zh]);

   const selectedNote = useMemo(
      () =>
         selectedId ? notes.find((n) => n.id === selectedId) || null : null,
      [notes, selectedId],
   );

   const parsedBlocks = useMemo(
      () => parseNoteBlocks(draftContent),
      [draftContent],
   );

   const renderPreviewBlocks = () => (
      <div className="space-y-2.5 select-text">
         {parsedBlocks.length === 0 ? (
            <div className="py-10 text-center text-xs text-(--fnx-muted)">
               {translate(zh, 'notes.empty_preview')}
            </div>
         ) : (
            parsedBlocks.map((blk, bIdx) => {
               if (blk.kind === 'heading') {
                  return (
                     <div
                        key={`h_${bIdx}`}
                        className={`font-semibold tracking-[-0.015em] text-(--fnx-fg) ${
                           blk.level === 1
                              ? 'text-[18px]'
                              : blk.level === 2
                                ? 'text-[15.5px]'
                                : 'text-[14px]'
                        }`}
                     >
                        {blk.text}
                     </div>
                  );
               }
               if (blk.kind === 'quote') {
                  return (
                     <blockquote
                        key={`q_${bIdx}`}
                        className="border-l-2 border-(--fnx-accent) py-0.5 pl-3 text-[13px] leading-relaxed text-(--fnx-secondary)"
                     >
                        {blk.lines.join('\n')}
                     </blockquote>
                  );
               }
               if (blk.kind === 'code') {
                  return (
                     <pre
                        key={`c_${bIdx}`}
                        className="overflow-x-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) p-3 font-mono text-[12px] leading-relaxed text-(--fnx-fg)"
                     >
                        <code>{blk.code}</code>
                     </pre>
                  );
               }
               if (blk.kind === 'check') {
                  return (
                     <button
                        key={`chk_${blk.lineIdx}`}
                        type="button"
                        onClick={() => handleToggleChecklist(blk.lineIdx)}
                        className="flex w-full cursor-pointer items-start gap-2.5 text-left text-[13px] leading-snug"
                     >
                        <span
                           className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors ${
                              blk.checked
                                 ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                 : 'border-(--fnx-hairline-hover) bg-(--fnx-bg)'
                           }`}
                        >
                           {blk.checked && (
                              <Check className="size-2.5 stroke-[3]" />
                           )}
                        </span>
                        <span
                           className={
                              blk.checked
                                 ? 'text-(--fnx-muted) line-through'
                                 : 'font-medium text-(--fnx-fg)'
                           }
                        >
                           {blk.text}
                        </span>
                     </button>
                  );
               }
               if (blk.kind === 'bullet') {
                  return (
                     <div
                        key={`b_${bIdx}`}
                        className="flex items-start gap-2 text-[13px] leading-relaxed text-(--fnx-secondary)"
                     >
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-(--fnx-muted)" />
                        <span>{blk.text}</span>
                     </div>
                  );
               }
               return (
                  <p
                     key={`p_${bIdx}`}
                     className="text-[13px] leading-relaxed text-(--fnx-secondary)"
                  >
                     {blk.text}
                  </p>
               );
            })
         )}
      </div>
   );

   return (
      <>
         <InternalPageShell
            pageId="notes-page"
            mobileTitle={translate(zh, 'notes.title')}
            searchPlaceholder={translate(zh, 'notes.search_placeholder')}
            searchValue={query}
            onSearchChange={setQuery}
            searchRef={searchRef}
            navItems={navItems}
            activeNavId={activeNav}
            onSelectNav={(id) => {
               flushCurrentDraft();
               setSelectedId(null);
               setActiveNav(id);
            }}
            sidebarFooter={
               isMobile ? undefined : (
                  <div className="flex items-center justify-between text-[11px] text-(--fnx-muted)">
                     <span>{translate(zh, 'notes.side_panel_tip')}</span>
                     <Kbd size="xs">Alt+S</Kbd>
                  </div>
               )
            }
         >
            {selectedNote ? (
               /* Focused Note Editor */
               <div className="space-y-4">
                  {/* Editor Action Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--fnx-hairline) pb-3">
                     <button
                        type="button"
                        onClick={handleBackToList}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        <ArrowLeft className="size-3.5" />
                        <span>{translate(zh, 'notes.back_to_list')}</span>
                     </button>

                     <div className="flex flex-wrap items-center gap-1.5">
                        {/* Edit / Split / Preview Switcher */}
                        <div className="inline-flex items-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) p-0.5">
                           {(
                              [
                                 {
                                    id: 'edit' as const,
                                    icon: <Pencil className="size-3" />,
                                    label: translate(zh, 'notes.mode_edit'),
                                 },
                                 ...(!isMobile
                                    ? [
                                         {
                                            id: 'split' as const,
                                            icon: (
                                               <Columns2 className="size-3" />
                                            ),
                                            label: translate(
                                               zh,
                                               'notes.mode_split',
                                            ),
                                         },
                                      ]
                                    : []),
                                 {
                                    id: 'preview' as const,
                                    icon: <Eye className="size-3" />,
                                    label: translate(zh, 'notes.mode_preview'),
                                 },
                              ] as const
                           ).map((m) => (
                              <button
                                 key={m.id}
                                 type="button"
                                 title={m.label}
                                 aria-label={m.label}
                                 onClick={() => setEditorMode(m.id)}
                                 className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-[11.5px] font-medium transition-colors sm:h-6.5 sm:px-2 ${
                                    (isMobile && editorMode === 'split'
                                       ? 'edit'
                                       : editorMode) === m.id
                                       ? 'bg-(--fnx-panel) text-(--fnx-fg)'
                                       : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                                 }`}
                              >
                                 {m.icon}
                                 <span className="hidden sm:inline">
                                    {m.label}
                                 </span>
                              </button>
                           ))}
                        </div>

                        <button
                           type="button"
                           onClick={() => handleTogglePin(selectedNote)}
                           title={translate(
                              zh,
                              draftPinned ? 'notes.unpin' : 'notes.pin',
                           )}
                           className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                              draftPinned
                                 ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                 : 'border-(--fnx-hairline) bg-(--fnx-panel) text-(--fnx-muted) hover:text-(--fnx-fg)'
                           }`}
                        >
                           {draftPinned ? (
                              <PinOff className="size-3.5" />
                           ) : (
                              <Pin className="size-3.5" />
                           )}
                        </button>

                        <button
                           type="button"
                           onClick={() => handleCopyNote(draftContent)}
                           title={translate(zh, 'notes.copy_md')}
                           className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel) text-(--fnx-muted) transition-colors hover:text-(--fnx-fg)"
                        >
                           <Copy className="size-3.5" />
                        </button>

                        <button
                           type="button"
                           onClick={() =>
                              handleExportMarkdown({
                                 ...selectedNote,
                                 title: draftTitle,
                                 content: draftContent,
                                 tags: draftTags,
                                 site_host: draftSiteHost,
                                 site_url: draftSiteUrl,
                              })
                           }
                           title={translate(zh, 'notes.export_md')}
                           className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel) text-(--fnx-muted) transition-colors hover:text-(--fnx-fg)"
                        >
                           <Download className="size-3.5" />
                        </button>

                        <button
                           type="button"
                           onClick={() => handleDeleteNote(selectedNote.id)}
                           title={translate(zh, 'notes.delete')}
                           className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors ${
                              deleteArmedId === selectedNote.id
                                 ? 'border-[#ef4444]/60 bg-[#ef4444]/15 text-[#f87171]'
                                 : 'border-(--fnx-hairline) bg-(--fnx-panel) text-(--fnx-muted) hover:border-[#ef4444]/40 hover:text-[#f87171]'
                           }`}
                        >
                           <Trash2 className="size-3.5" />
                           {deleteArmedId === selectedNote.id && (
                              <span>
                                 {translate(zh, 'notes.confirm_delete')}
                              </span>
                           )}
                        </button>
                     </div>
                  </div>

                  {/* Note Surface Card */}
                  <div className="overflow-hidden rounded-xl border border-(--fnx-hairline) bg-(--fnx-panel)/75">
                     {/* Title + Meta */}
                     <div className="space-y-2.5 border-b border-(--fnx-hairline) px-5 pt-4 pb-3.5">
                        <input
                           ref={titleInputRef}
                           type="text"
                           value={draftTitle}
                           onChange={(e) => {
                              const next = e.target.value;
                              setDraftTitle(next);
                              scheduleSave({
                                 id: selectedNote.id,
                                 title: next,
                                 content: draftContent,
                                 site_host: draftSiteHost,
                                 site_url: draftSiteUrl,
                                 tags: draftTags,
                                 pinned: draftPinned,
                              });
                           }}
                           onBlur={flushCurrentDraft}
                           placeholder={translate(
                              zh,
                              'notes.title_placeholder',
                           )}
                           className="w-full bg-transparent text-[20px] font-semibold tracking-[-0.02em] text-(--fnx-fg) placeholder:text-(--fnx-muted)/70 outline-none"
                        />

                        {/* Linked Site + Tags Row */}
                        <div className="flex flex-wrap items-center gap-1.5">
                           {draftSiteHost && (
                              <div className="inline-flex h-6 items-center gap-1.5 rounded-md border border-(--fnx-hairline) bg-(--fnx-bg) px-2 font-mono text-[11px] text-(--fnx-secondary)">
                                 <SiteEmblem
                                    url={
                                       draftSiteUrl ||
                                       `https://${draftSiteHost}`
                                    }
                                    title={draftSiteHost}
                                    size="sm"
                                    bare
                                 />
                                 <button
                                    type="button"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'NEW_TAB',
                                          url:
                                             draftSiteUrl ||
                                             `https://${draftSiteHost}`,
                                       })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 hover:text-(--fnx-fg)"
                                    title={
                                       draftSiteUrl ||
                                       `https://${draftSiteHost}`
                                    }
                                 >
                                    <span>
                                       {formatCompactLinkPath(
                                          draftSiteUrl ||
                                             `https://${draftSiteHost}`,
                                       )}
                                    </span>
                                    <ExternalLink className="size-2.5 opacity-70" />
                                 </button>
                                 <button
                                    type="button"
                                    onClick={handleUnlinkSite}
                                    title={translate(zh, 'notes.unlink_site')}
                                    className="ml-0.5 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                                 >
                                    <Unlink className="size-2.5" />
                                 </button>
                              </div>
                           )}

                           {draftTags.map((tag) => (
                              <TagChip
                                 key={tag}
                                 tag={tag}
                                 onRemove={() => handleRemoveTag(tag)}
                              />
                           ))}

                           {tagInputOpen ? (
                              <input
                                 type="text"
                                 autoFocus
                                 value={tagDraft}
                                 onChange={(e) => setTagDraft(e.target.value)}
                                 onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ',') {
                                       e.preventDefault();
                                       handleAddTag();
                                    } else if (e.key === 'Escape') {
                                       setTagInputOpen(false);
                                       setTagDraft('');
                                    }
                                 }}
                                 onBlur={handleAddTag}
                                 placeholder={translate(
                                    zh,
                                    'notes.tag_placeholder',
                                 )}
                                 className="h-6 w-24 rounded-md border border-(--fnx-accent)/60 bg-(--fnx-bg) px-2 font-mono text-[11px] text-(--fnx-fg) outline-none"
                              />
                           ) : (
                              <button
                                 type="button"
                                 onClick={() => setTagInputOpen(true)}
                                 className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-dashed border-(--fnx-hairline-hover) px-2 text-[11px] text-(--fnx-muted) transition-colors hover:border-(--fnx-accent)/60 hover:text-(--fnx-fg)"
                              >
                                 <Plus className="size-2.5" />
                                 <span>{translate(zh, 'notes.add_tag')}</span>
                              </button>
                           )}
                        </div>
                     </div>

                     {/* Format Toolbar */}
                     <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--fnx-hairline) bg-(--fnx-bg)/50 px-3 py-1.5 sm:px-4">
                        <div className="flex items-center gap-1">
                           <button
                              type="button"
                              onClick={() => insertSnippet('## ')}
                              title={translate(zh, 'notes.insert_heading')}
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                           >
                              <Heading2 className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={() => insertSnippet('> ')}
                              title={translate(zh, 'notes.insert_quote')}
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                           >
                              <Quote className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={() => insertSnippet('```\n\n```')}
                              title={translate(zh, 'notes.insert_code')}
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                           >
                              <Code2 className="size-3.5" />
                           </button>
                           <button
                              type="button"
                              onClick={() => insertSnippet('- [ ] ')}
                              title={translate(zh, 'notes.insert_checklist')}
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                           >
                              <CheckSquare className="size-3.5" />
                           </button>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-(--fnx-muted)">
                           <span>
                              {draftContent.length}{' '}
                              {translate(zh, 'notes.chars')}
                           </span>
                           {selectedNote.updated_at ? (
                              <>
                                 <span>·</span>
                                 <span>
                                    {formatTimeAgo(selectedNote.updated_at, zh)}
                                 </span>
                              </>
                           ) : null}
                        </div>
                     </div>

                     {/* Editor / Split / Preview Body */}
                     {(editorMode === 'edit' ||
                        (isMobile && editorMode === 'split')) && (
                        <textarea
                           ref={contentRef}
                           value={draftContent}
                           onChange={(e) => {
                              const next = e.target.value;
                              setDraftContent(next);
                              scheduleSave({
                                 id: selectedNote.id,
                                 title: draftTitle,
                                 content: next,
                                 site_host: draftSiteHost,
                                 site_url: draftSiteUrl,
                                 tags: draftTags,
                                 pinned: draftPinned,
                              });
                           }}
                           onBlur={flushCurrentDraft}
                           placeholder={translate(
                              zh,
                              'notes.content_placeholder',
                           )}
                           className="min-h-[360px] w-full resize-y bg-transparent px-3.5 py-3.5 text-[13.5px] leading-relaxed text-(--fnx-fg) placeholder:text-(--fnx-muted)/70 outline-none select-text sm:min-h-[420px] sm:px-5 sm:py-4"
                        />
                     )}

                     {editorMode === 'preview' && (
                        <div className="min-h-[360px] px-3.5 py-3.5 sm:min-h-[420px] sm:px-5 sm:py-4">
                           {renderPreviewBlocks()}
                        </div>
                     )}

                     {!isMobile && editorMode === 'split' && (
                        <div className="grid min-h-[420px] grid-cols-1 divide-y divide-(--fnx-hairline) md:grid-cols-2 md:divide-x md:divide-y-0">
                           <textarea
                              ref={contentRef}
                              value={draftContent}
                              onChange={(e) => {
                                 const next = e.target.value;
                                 setDraftContent(next);
                                 scheduleSave({
                                    id: selectedNote.id,
                                    title: draftTitle,
                                    content: next,
                                    site_host: draftSiteHost,
                                    site_url: draftSiteUrl,
                                    tags: draftTags,
                                    pinned: draftPinned,
                                 });
                              }}
                              onBlur={flushCurrentDraft}
                              placeholder={translate(
                                 zh,
                                 'notes.content_placeholder',
                              )}
                              className="min-h-[320px] w-full resize-none bg-transparent px-4 py-4 text-[13px] leading-relaxed text-(--fnx-fg) placeholder:text-(--fnx-muted)/70 outline-none select-text md:min-h-[420px]"
                           />
                           <div className="min-h-[320px] overflow-y-auto bg-(--fnx-bg)/35 px-4 py-4 md:min-h-[420px]">
                              {renderPreviewBlocks()}
                           </div>
                        </div>
                     )}
                  </div>
               </div>
            ) : (
               /* Notes List View */
               <div className="space-y-5">
                  {/* Page Header (matches Bookmarks & Downloads style) */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                     <div className="flex items-center gap-2.5">
                        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
                           {activeTitle}
                        </h1>
                        <span className="rounded-md border border-(--fnx-hairline) bg-(--fnx-panel) px-2 py-0.5 font-mono text-[11px] tabular-nums text-(--fnx-muted)">
                           {filteredNotes.length}
                        </span>
                     </div>
                     <Button
                        variant="primary"
                        size="sm"
                        onClick={handleCreateNote}
                     >
                        <Plus className="size-3.5" />
                        <span>{translate(zh, 'notes.new_note')}</span>
                     </Button>
                  </div>

                  {/* Notes Cards */}
                  {filteredNotes.length === 0 ? (
                     <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-(--fnx-hairline) bg-(--fnx-panel)/40 px-6 py-14 text-center">
                        <NotebookPen className="mb-3 size-8 text-(--fnx-muted)/60" />
                        <p className="text-[14px] font-medium text-(--fnx-fg)">
                           {query.trim()
                              ? translate(zh, 'notes.no_matches')
                              : translate(zh, 'notes.empty_title')}
                        </p>
                        <p className="mt-1 max-w-sm text-xs text-(--fnx-muted)">
                           {query.trim()
                              ? translate(zh, 'notes.no_matches_hint')
                              : translate(
                                   zh,
                                   isMobile
                                      ? 'notes.empty_hint_mobile'
                                      : 'notes.empty_hint',
                                )}
                        </p>
                        {!query.trim() && (
                           <Button
                              variant="primary"
                              size="sm"
                              onClick={handleCreateNote}
                              className="mt-4"
                           >
                              <Plus className="size-3.5" />
                              <span>{translate(zh, 'notes.new_note')}</span>
                           </Button>
                        )}
                     </div>
                  ) : (
                     <div className="space-y-2">
                        {filteredNotes.map((note) => {
                           const displayTitle = deriveNoteTitle(
                              note.title,
                              note.content,
                              translate(zh, 'notes.untitled'),
                           );
                           const excerpt = noteExcerpt(note.content, 130);
                           const armed = deleteArmedId === note.id;
                           return (
                              <div
                                 key={note.id}
                                 onClick={() => handleSelectNote(note)}
                                 role="button"
                                 tabIndex={0}
                                 onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                       e.preventDefault();
                                       handleSelectNote(note);
                                    }
                                 }}
                                 className="group cursor-pointer rounded-xl border border-(--fnx-hairline) bg-(--fnx-panel)/75 px-4 py-3.5 transition-colors hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-panel)"
                              >
                                 <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                                    <div className="min-w-0 flex-1 space-y-1">
                                       <div className="flex items-center gap-2">
                                          {note.pinned && (
                                             <Pin className="size-3.5 shrink-0 text-(--fnx-accent)" />
                                          )}
                                          <h2 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-(--fnx-fg)">
                                             {displayTitle}
                                          </h2>
                                       </div>
                                       {excerpt && (
                                          <p className="line-clamp-2 text-[12.5px] leading-relaxed text-(--fnx-secondary)">
                                             {excerpt}
                                          </p>
                                       )}
                                    </div>

                                    {/* Quick Hover Actions */}
                                    <div
                                       onClick={(e) => e.stopPropagation()}
                                       className="flex shrink-0 items-center justify-end gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                                    >
                                       <button
                                          type="button"
                                          onClick={() => handleTogglePin(note)}
                                          title={translate(
                                             zh,
                                             note.pinned
                                                ? 'notes.unpin'
                                                : 'notes.pin',
                                          )}
                                          className={`flex size-8 cursor-pointer items-center justify-center rounded-md transition-colors sm:size-7 ${
                                             note.pinned
                                                ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                                : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                                          }`}
                                       >
                                          <Pin className="size-3.5" />
                                       </button>
                                       <button
                                          type="button"
                                          onClick={() =>
                                             handleCopyNote(note.content || '')
                                          }
                                          title={translate(zh, 'notes.copy_md')}
                                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                                       >
                                          <Copy className="size-3.5" />
                                       </button>
                                       <button
                                          type="button"
                                          onClick={() =>
                                             handleExportMarkdown(note)
                                          }
                                          title={translate(
                                             zh,
                                             'notes.export_md',
                                          )}
                                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg) sm:size-7"
                                       >
                                          <Download className="size-3.5" />
                                       </button>
                                       <button
                                          type="button"
                                          onClick={() =>
                                             handleDeleteNote(note.id)
                                          }
                                          title={translate(zh, 'notes.delete')}
                                          className={`flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors sm:h-7 sm:px-1.5 ${
                                             armed
                                                ? 'bg-[#ef4444]/15 text-[#f87171]'
                                                : 'text-(--fnx-muted) hover:bg-[#ef4444]/12 hover:text-[#f87171]'
                                          }`}
                                       >
                                          <Trash2 className="size-3.5" />
                                          {armed && (
                                             <span>
                                                {translate(
                                                   zh,
                                                   'notes.confirm_delete',
                                                )}
                                             </span>
                                          )}
                                       </button>
                                    </div>
                                 </div>

                                 {/* Metadata Footer */}
                                 <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-(--fnx-muted)">
                                    {note.site_host && (
                                       <span
                                          onClick={(e) => {
                                             e.stopPropagation();
                                             sendIpc({
                                                type: 'NEW_TAB',
                                                url:
                                                   note.site_url ||
                                                   `https://${note.site_host}`,
                                             });
                                          }}
                                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-(--fnx-hairline) bg-(--fnx-bg)/80 px-1.5 py-0.5 font-mono text-[10.5px] text-(--fnx-secondary) hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                                       >
                                          <SiteEmblem
                                             url={
                                                note.site_url ||
                                                `https://${note.site_host}`
                                             }
                                             title={note.site_host}
                                             size="sm"
                                             bare
                                          />
                                          <span>
                                             {formatHost(
                                                note.site_url || note.site_host,
                                             ) || note.site_host}
                                          </span>
                                       </span>
                                    )}
                                    {Array.isArray(note.tags) &&
                                       note.tags.map((tag) => (
                                          <TagChip
                                             key={tag}
                                             tag={tag}
                                             size="xs"
                                             onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveNav(`tag:${tag}`);
                                             }}
                                          />
                                       ))}
                                    <span className="ml-auto font-mono text-[10.5px] tabular-nums text-(--fnx-muted)/85">
                                       {note.updated_at
                                          ? formatTimeAgo(note.updated_at, zh)
                                          : ''}
                                    </span>
                                 </div>
                              </div>
                           );
                        })}
                     </div>
                  )}
               </div>
            )}
         </InternalPageShell>

         <ToastBanner message={message} visible={visible} />
      </>
   );
};
