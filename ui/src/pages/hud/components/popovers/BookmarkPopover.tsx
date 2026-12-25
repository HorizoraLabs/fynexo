import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { formatHost, normalizeUrlKey } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../../HudContext';
import {
   clampPopoverRight,
   PopoverFieldLabel,
   PopoverHeader,
   PopoverKbd,
   PopoverShell,
} from './PopoverShared';

const NEW_FOLDER_SENTINEL = '__fnx_new_folder__';

export const BookmarkPopover: React.FC<{
   vAnchor: React.CSSProperties;
}> = ({ vAnchor }) => {
   const {
      boot,
      activeTab,
      zh,
      activePopover,
      setActivePopover,
      popoverAnchorRight,
   } = useHud();

   const curUrl = activeTab?.url || '';
   const existing = useMemo(() => {
      if (!curUrl) return undefined;
      const key = normalizeUrlKey(curUrl);
      return (boot.bookmarks ?? []).find((b) => normalizeUrlKey(b.url) === key);
   }, [boot.bookmarks, curUrl]);

   const folders = useMemo(() => {
      const set = new Set<string>();
      for (const b of boot.bookmarks ?? []) {
         const f = (b.folder || '').trim();
         if (f) set.add(f);
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b));
   }, [boot.bookmarks]);

   const [title, setTitle] = useState('');
   const [folder, setFolder] = useState('');
   const [creatingFolder, setCreatingFolder] = useState(false);
   const [newFolderDraft, setNewFolderDraft] = useState('');
   const [tags, setTags] = useState<string[]>([]);
   const [addingTag, setAddingTag] = useState(false);
   const [tagDraft, setTagDraft] = useState('');

   const nameInputRef = useRef<HTMLInputElement | null>(null);
   const newFolderInputRef = useRef<HTMLInputElement | null>(null);
   const tagInputRef = useRef<HTMLInputElement | null>(null);
   const initUrlRef = useRef<string>('');

   useEffect(() => {
      if (activePopover !== 'bookmark') {
         initUrlRef.current = '';
         setCreatingFolder(false);
         setAddingTag(false);
         setTagDraft('');
         setNewFolderDraft('');
         return;
      }
      if (initUrlRef.current === curUrl) return;
      initUrlRef.current = curUrl;
      setTitle(
         existing?.title || activeTab?.title || formatHost(curUrl) || curUrl,
      );
      setFolder((existing?.folder || '').trim());
      setTags(Array.isArray(existing?.tags) ? [...existing.tags] : []);
      setCreatingFolder(false);
      setAddingTag(false);
      setTagDraft('');
      setNewFolderDraft('');
      requestAnimationFrame(() => {
         nameInputRef.current?.focus();
         nameInputRef.current?.select();
      });
   }, [activePopover, curUrl, existing, activeTab?.title]);

   useEffect(() => {
      if (creatingFolder) {
         requestAnimationFrame(() => newFolderInputRef.current?.focus());
      }
   }, [creatingFolder]);

   useEffect(() => {
      if (addingTag) {
         requestAnimationFrame(() => tagInputRef.current?.focus());
      }
   }, [addingTag]);

   if (activePopover !== 'bookmark' || !curUrl) return null;

   const close = () => setActivePopover(null);

   const commitNewTag = (raw: string): string[] => {
      const cleaned = raw
         .trim()
         .replace(/^#+/, '')
         .replace(/\s+/g, '')
         .slice(0, 24);
      if (!cleaned) return tags;
      if (tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
         return tags;
      }
      const next = [...tags, cleaned].slice(0, 12);
      setTags(next);
      return next;
   };

   const handleDone = () => {
      const finalTags =
         addingTag && tagDraft.trim() ? commitNewTag(tagDraft) : tags;
      const finalFolder = creatingFolder
         ? newFolderDraft.trim()
         : folder.trim();
      const finalTitle = title.trim() || formatHost(curUrl) || curUrl;
      const origUrl = existing?.url || curUrl;
      hudIpc({
         type: 'EDIT_BOOKMARK',
         orig_url: origUrl,
         url: origUrl,
         title: finalTitle,
         folder: finalFolder,
         tags: finalTags,
         silent: true,
      });
      close();
   };

   const handleRemove = () => {
      hudIpc({
         type: 'REMOVE_BOOKMARK',
         url: existing?.url || curUrl,
      });
      close();
   };

   const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
         e.preventDefault();
         e.stopPropagation();
         close();
      }
   };

   const folderOptions =
      folder && !folders.includes(folder) ? [folder, ...folders] : folders;

   return (
      <PopoverShell
         style={{
            ...vAnchor,
            left: clampPopoverRight(popoverAnchorRight, 320, 48),
         }}
         className="w-[320px] p-3.5"
      >
         <div onKeyDown={handleKeyDown} className="space-y-3">
            {/* Header: Icon + Bookmark Saved + Ctrl+D kbd */}
            <PopoverHeader
               icon={<Bookmark className="size-4 text-(--fnx-fg)" />}
               title={translate(zh, 'hud.bookmark_pop.saved_title')}
               right={
                  <PopoverKbd>
                     {boot.keybinds?.bookmark_page || 'Ctrl+D'}
                  </PopoverKbd>
               }
            />

            {/* Name */}
            <div>
               <PopoverFieldLabel htmlFor="fnx-bm-pop-name">
                  {translate(zh, 'hud.bookmark_pop.name')}
               </PopoverFieldLabel>
               <input
                  id="fnx-bm-pop-name"
                  ref={nameInputRef}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => {
                     if (e.key === 'Enter') {
                        e.preventDefault();
                        handleDone();
                     }
                  }}
                  placeholder={formatHost(curUrl) || curUrl}
                  className="h-9 w-full rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) px-3 text-[12.5px] font-medium text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none transition-colors focus:border-(--fnx-accent)/80"
               />
            </div>

            {/* Folder */}
            <div>
               <PopoverFieldLabel htmlFor="fnx-bm-pop-folder">
                  {translate(zh, 'hud.bookmark_pop.folder')}
               </PopoverFieldLabel>
               {creatingFolder ? (
                  <div className="flex items-center gap-1.5">
                     <input
                        ref={newFolderInputRef}
                        type="text"
                        value={newFolderDraft}
                        onChange={(e) => setNewFolderDraft(e.target.value)}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter') {
                              e.preventDefault();
                              const clean = newFolderDraft.trim();
                              if (clean) setFolder(clean);
                              setCreatingFolder(false);
                           } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setCreatingFolder(false);
                              setNewFolderDraft('');
                           }
                        }}
                        placeholder={translate(
                           zh,
                           'hud.bookmark_pop.new_folder_placeholder',
                        )}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-(--fnx-accent)/75 bg-(--fnx-bg) px-3 text-[12.5px] font-medium text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
                     />
                     <button
                        type="button"
                        onClick={() => {
                           const clean = newFolderDraft.trim();
                           if (clean) setFolder(clean);
                           setCreatingFolder(false);
                        }}
                        className="h-9 shrink-0 cursor-pointer rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 text-[11.5px] font-medium text-(--fnx-fg) hover:bg-(--fnx-hover)"
                     >
                        {translate(zh, 'hud.bookmark_pop.apply')}
                     </button>
                  </div>
               ) : (
                  <div className="relative">
                     <select
                        id="fnx-bm-pop-folder"
                        value={folder}
                        onChange={(e) => {
                           const v = e.target.value;
                           if (v === NEW_FOLDER_SENTINEL) {
                              setNewFolderDraft('');
                              setCreatingFolder(true);
                           } else {
                              setFolder(v);
                           }
                        }}
                        className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-(--fnx-hairline) bg-(--fnx-bg) pr-8 pl-3 text-[12.5px] font-medium text-(--fnx-fg) outline-none transition-colors hover:border-(--fnx-hairline-hover) focus:border-(--fnx-accent)/80"
                     >
                        <option value="">
                           {translate(zh, 'hud.bookmark_pop.unsorted_folder')}
                        </option>
                        {folderOptions.map((f) => (
                           <option key={f} value={f}>
                              {f}
                           </option>
                        ))}
                        <option value={NEW_FOLDER_SENTINEL}>
                           {translate(zh, 'hud.bookmark_pop.create_new_folder')}
                        </option>
                     </select>
                     <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-(--fnx-muted)"
                     />
                  </div>
               )}
            </div>

            {/* Tags */}
            <div>
               <PopoverFieldLabel>
                  {translate(zh, 'hud.bookmark_pop.tags')}
               </PopoverFieldLabel>
               <div className="flex flex-wrap items-center gap-1.5">
                  {tags.map((tag, idx) => (
                     <span
                        key={tag}
                        className={`group/tag inline-flex h-[24px] items-center gap-1 rounded-md px-2 font-mono text-[11.5px] font-medium transition-colors ${
                           idx === 0
                              ? 'bg-(--fnx-accent) text-(--fnx-on-accent)'
                              : 'border border-(--fnx-hairline) bg-(--fnx-bg) text-(--fnx-secondary)'
                        }`}
                     >
                        <span>#{tag}</span>
                        <button
                           type="button"
                           onClick={() =>
                              setTags((prev) => prev.filter((x) => x !== tag))
                           }
                           aria-label={`Remove ${tag}`}
                           className={`flex size-3.5 cursor-pointer items-center justify-center rounded-sm transition-opacity ${
                              idx === 0
                                 ? 'opacity-75 hover:bg-black/15 hover:opacity-100'
                                 : 'text-(--fnx-muted) opacity-70 hover:bg-(--fnx-hover) hover:text-(--fnx-fg) hover:opacity-100'
                           }`}
                        >
                           <X className="size-2.5" />
                        </button>
                     </span>
                  ))}

                  {addingTag ? (
                     <input
                        ref={tagInputRef}
                        type="text"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        onKeyDown={(e) => {
                           if (
                              e.key === 'Enter' ||
                              e.key === ',' ||
                              e.key === ' '
                           ) {
                              e.preventDefault();
                              if (tagDraft.trim()) {
                                 commitNewTag(tagDraft);
                                 setTagDraft('');
                              } else {
                                 setAddingTag(false);
                              }
                           } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setAddingTag(false);
                              setTagDraft('');
                           }
                        }}
                        onBlur={() => {
                           if (tagDraft.trim()) commitNewTag(tagDraft);
                           setTagDraft('');
                           setAddingTag(false);
                        }}
                        placeholder={translate(
                           zh,
                           'hud.bookmark_pop.tag_placeholder',
                        )}
                        className="h-[24px] w-[96px] rounded-md border border-(--fnx-accent)/80 bg-(--fnx-bg) px-2 font-mono text-[11.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
                     />
                  ) : (
                     tags.length < 12 && (
                        <button
                           type="button"
                           onClick={() => setAddingTag(true)}
                           className="inline-flex h-[24px] cursor-pointer items-center gap-1 rounded-md border border-dashed border-(--fnx-hairline-hover) px-2 font-mono text-[11.5px] font-medium text-(--fnx-muted) transition-colors hover:border-(--fnx-accent)/70 hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <Plus className="size-3" />
                           <span>
                              {translate(zh, 'hud.bookmark_pop.add_tag')}
                           </span>
                        </button>
                     )
                  )}
               </div>
            </div>

            {/* Footer: Remove (left) + Done (right) */}
            <div className="flex items-center justify-between border-t border-(--fnx-hairline) pt-3">
               <button
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-[#f87171] transition-colors hover:bg-[#ef4444]/12"
               >
                  <Trash2 className="size-3.5" />
                  <span>{translate(zh, 'hud.bookmark_pop.remove')}</span>
               </button>
               <button
                  type="button"
                  onClick={handleDone}
                  className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg bg-(--fnx-accent) px-4 text-[12.5px] font-semibold text-(--fnx-on-accent) transition-opacity hover:opacity-90"
               >
                  {translate(zh, 'hud.bookmark_pop.done')}
               </button>
            </div>
         </div>
      </PopoverShell>
   );
};
