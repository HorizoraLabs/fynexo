import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Folder, FolderPlus } from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import UI_DEFAULTS from '@/lib/defaults.json';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../HudContext';

const BM_DRAG_MIME = 'application/x-fynexo-bookmark';

type DropIntent = {
   url: string;
   mode: 'before' | 'merge' | 'after';
};

export const BookmarksBar: React.FC<{ verticalLeftRail?: boolean }> = ({
   verticalLeftRail = false,
}) => {
   const {
      boot,
      styles,
      activeTab,
      zh,
      activePopover,
      setActivePopover,
      openFolderName,
      setOpenFolderName,
      setFolderAnchorX,
      setBmCtxMenu,
      setBmFolderCtxMenu,
      setBmBarCtxMenu,
      setBmModal,
      setTabCtxMenu,
      setPageCtxMenu,
      showToast,
   } = useHud();

   const [dragUrl, setDragUrl] = useState<string | null>(null);
   const [dropIntent, setDropIntent] = useState<DropIntent | null>(null);
   const [dropFolder, setDropFolder] = useState<string | null>(null);
   const [dropBarBg, setDropBarBg] = useState(false);

   const bb = String(
      styles.topbar?.bookmarks_bar || UI_DEFAULTS.topbar.bookmarks_bar,
   ).toLowerCase();
   const isNewTab = !activeTab?.url || activeTab.url === 'fynexo://newtab';
   const visible = bb === 'always' || (bb === 'newtab' && isNewTab);

   const bookmarks = boot.bookmarks ?? [];
   const { rootItems, folders } = useMemo(() => {
      const roots = bookmarks.filter((b) => !b.folder?.trim());
      const fMap = new Map<string, typeof bookmarks>();
      for (const b of bookmarks) {
         const f = b.folder?.trim();
         if (!f) continue;
         const arr = fMap.get(f) ?? [];
         arr.push(b);
         fMap.set(f, arr);
      }
      return { rootItems: roots, folders: Array.from(fMap.entries()) };
   }, [bookmarks]);

   const layout = String(styles.topbar?.layout || 'deck').toLowerCase();
   const dockBottom =
      String(styles.topbar?.dock_position || 'top').toLowerCase() === 'bottom';
   const fusedDeck = layout !== 'vertical' && !dockBottom;

   const clearDrag = useCallback(() => {
      setDragUrl(null);
      setDropIntent(null);
      setDropFolder(null);
      setDropBarBg(false);
   }, []);

   useEffect(() => {
      if (!visible) return;
      window.addEventListener('dragend', clearDrag);
      return () => window.removeEventListener('dragend', clearDrag);
   }, [visible, clearDrag]);

   if (!visible) return null;

   const isBookmarkDrag = (dt: DataTransfer) =>
      Boolean(dragUrl) || Array.from(dt.types).includes(BM_DRAG_MIME);

   const readDraggedBookmarkUrl = (dt: DataTransfer) =>
      dragUrl || dt.getData(BM_DRAG_MIME) || '';

   const closeOtherMenus = () => {
      setActivePopover(null);
      setOpenFolderName(null);
      setTabCtxMenu(null);
      setPageCtxMenu(null);
      setBmCtxMenu(null);
      setBmFolderCtxMenu(null);
      setBmBarCtxMenu(null);
   };

   const managerTitle = translate(zh, 'hud.bm.open_manager_shortcut');
   const openManager = (inNewTab = false) => {
      hudIpc({
         type: inNewTab ? 'NEW_TAB' : 'NAVIGATE',
         url: 'fynexo://bookmarks',
      });
   };

   return (
      <div
         data-fnx="bookmarks-bar"
         onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            closeOtherMenus();
            setBmBarCtxMenu({ x: e.clientX, y: e.clientY });
         }}
         onDragOver={(e) => {
            if (e.target === e.currentTarget && isBookmarkDrag(e.dataTransfer)) {
               e.preventDefault();
               e.dataTransfer.dropEffect = 'move';
               setDropIntent(null);
               setDropFolder(null);
               setDropBarBg(true);
            }
         }}
         onDragLeave={(e) => {
            if (e.target === e.currentTarget) setDropBarBg(false);
         }}
         onDrop={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            const from = readDraggedBookmarkUrl(e.dataTransfer);
            if (from) {
               const src = bookmarks.find((b) => b.url === from);
               if (src?.folder?.trim()) {
                  hudIpc({
                     type: 'SET_BOOKMARK_FOLDER',
                     url: from,
                     folder: '',
                  });
                  setActivePopover(null);
                  setOpenFolderName(null);
                  showToast(translate(zh, 'hud.bm.moved_to_bar'));
               }
            }
            clearDrag();
         }}
         className={`flex h-8.5 w-full items-center gap-1.5 overflow-x-auto border-b border-(--fnx-hairline) text-sm transition-colors [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            verticalLeftRail ? 'pr-3 pl-0' : 'px-3'
         } ${fusedDeck ? 'bg-(--fnx-panel)' : ''} ${
            dropBarBg ? 'bg-(--fnx-accent-bg)/20' : ''
         }`}
      >
         {/* Bookmarks Manager shortcut — aligns seamlessly with the 52px vertical rail in vertical mode */}
         {verticalLeftRail ? (
            <div className="flex h-full w-[52px] shrink-0 items-center justify-center border-r border-(--fnx-hairline-hover)">
               <button
                  type="button"
                  onClick={() => openManager(false)}
                  onMouseDown={(e) => {
                     if (e.button === 1) {
                        e.preventDefault();
                        openManager(true);
                     }
                  }}
                  onContextMenu={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     closeOtherMenus();
                     setBmBarCtxMenu({ x: e.clientX, y: e.clientY });
                  }}
                  title={managerTitle}
                  className="inline-flex size-6.5 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Bookmark className="size-3.5 text-(--fnx-muted)" />
               </button>
            </div>
         ) : (
            <>
               <button
                  type="button"
                  onClick={() => openManager(false)}
                  onMouseDown={(e) => {
                     if (e.button === 1) {
                        e.preventDefault();
                        openManager(true);
                     }
                  }}
                  onContextMenu={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     closeOtherMenus();
                     setBmBarCtxMenu({ x: e.clientX, y: e.clientY });
                  }}
                  title={managerTitle}
                  className="inline-flex size-6.5 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) text-(--fnx-secondary) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <Bookmark className="size-3.5 text-(--fnx-muted)" />
               </button>

               {(rootItems.length > 0 || folders.length > 0) && (
                  <span className="mx-0.5 h-5 w-px shrink-0 bg-(--fnx-border)" />
               )}
            </>
         )}

         {/* Root bookmarks — edges reorder (vertical bar), center merges into a folder */}
         {rootItems.map((bm) => {
            const isDragging = dragUrl === bm.url;
            const intent =
               dropIntent && dropIntent.url === bm.url && dragUrl !== bm.url
                  ? dropIntent.mode
                  : null;
            const isMerge = intent === 'merge';
            const isBefore = intent === 'before';
            const isAfter = intent === 'after';

            return (
               <div key={`${bm.url}_${bm.title}`} className="relative shrink-0">
                  {isBefore && (
                     <span className="pointer-events-none absolute top-1 bottom-1 -left-1 z-20 w-[2.5px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)]" />
                  )}
                  {isAfter && (
                     <span className="pointer-events-none absolute top-1 -right-1 bottom-1 z-20 w-[2.5px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)]" />
                  )}
                  <button
                     type="button"
                     draggable
                     onDragStart={(e) => {
                        setDragUrl(bm.url);
                        e.dataTransfer.effectAllowed = 'copyMove';
                        e.dataTransfer.setData(BM_DRAG_MIME, bm.url);
                        e.dataTransfer.setData('text/plain', bm.url);
                     }}
                     onDragOver={(e) => {
                        if (dragUrl === bm.url || !isBookmarkDrag(e.dataTransfer)) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        setDropFolder(null);
                        setDropBarBg(false);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const rel =
                           rect.width > 0
                              ? (e.clientX - rect.left) / rect.width
                              : 0.5;
                        const mode: DropIntent['mode'] =
                           rel < 0.26
                              ? 'before'
                              : rel > 0.74
                                ? 'after'
                                : 'merge';
                        if (
                           dropIntent?.url !== bm.url ||
                           dropIntent.mode !== mode
                        ) {
                           setDropIntent({ url: bm.url, mode });
                        }
                     }}
                     onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                           if (dropIntent?.url === bm.url) setDropIntent(null);
                        }
                     }}
                     onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const from = readDraggedBookmarkUrl(e.dataTransfer);
                        const mode =
                           dropIntent?.url === bm.url
                              ? dropIntent.mode
                              : 'before';
                        clearDrag();
                        if (!from || from === bm.url) return;
                        const fromBm = bookmarks.find((b) => b.url === from);
                        if (!fromBm) return;
                        if (mode === 'merge') {
                           closeOtherMenus();
                           setBmModal({
                              kind: 'group',
                              bookmarks: [fromBm, bm],
                           });
                        } else {
                           if (fromBm.folder?.trim()) {
                              hudIpc({
                                 type: 'SET_BOOKMARK_FOLDER',
                                 url: from,
                                 folder: '',
                              });
                              setActivePopover(null);
                              setOpenFolderName(null);
                           }
                           hudIpc({
                              type: 'REORDER_BOOKMARK',
                              from_url: from,
                              to_url: bm.url,
                              position: mode === 'after' ? 'after' : 'before',
                           });
                        }
                     }}
                     onDragEnd={clearDrag}
                     onClick={() => hudIpc({ type: 'NAVIGATE', url: bm.url })}
                     onMouseDown={(e) => {
                        if (e.button === 1) {
                           e.preventDefault();
                           hudIpc({ type: 'NEW_TAB', url: bm.url });
                        }
                     }}
                     onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        closeOtherMenus();
                        setBmCtxMenu({
                           bookmark: bm,
                           x: e.clientX,
                           y: e.clientY,
                        });
                     }}
                     title={
                        isMerge
                           ? translate(zh, 'hud.bm.drop_to_group')
                           : bm.url
                     }
                     className={`inline-flex h-6.5 max-w-44 cursor-pointer items-center justify-center gap-1.5 rounded-(--r-md) px-2 transition-all duration-120 ${
                        isDragging ? 'opacity-40' : ''
                     } ${
                        isMerge
                           ? 'scale-[1.03] bg-(--fnx-accent-bg) text-(--fnx-accent) ring-1 ring-(--fnx-accent)'
                           : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                     } ${isBefore ? 'translate-x-0.5' : ''} ${
                        isAfter ? '-translate-x-0.5' : ''
                     }`}
                  >
                     <span className="flex size-4 shrink-0 items-center justify-center overflow-hidden">
                        <SiteEmblem
                           url={bm.url}
                           title={bm.title}
                           size="sm"
                           bare
                        />
                     </span>
                     <span className="truncate pt-px text-[11px]">
                        {bm.title || bm.url}
                     </span>
                     {isMerge && (
                        <FolderPlus className="size-3 shrink-0 text-(--fnx-accent)" />
                     )}
                  </button>
               </div>
            );
         })}

         {/* Bookmark folders — drop any bookmark here to add it to this folder */}
         {folders.map(([name, items]) => {
            const isOpen =
               activePopover === 'folder' && openFolderName === name;
            const isDropTarget = dropFolder === name;
            return (
               <button
                  key={`folder_${name}`}
                  type="button"
                  onDragOver={(e) => {
                     if (!isBookmarkDrag(e.dataTransfer)) return;
                     e.preventDefault();
                     e.dataTransfer.dropEffect = 'move';
                     setDropIntent(null);
                     setDropBarBg(false);
                     if (dropFolder !== name) setDropFolder(name);
                  }}
                  onDragLeave={(e) => {
                     if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        if (dropFolder === name) setDropFolder(null);
                     }
                  }}
                  onDrop={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     const from = readDraggedBookmarkUrl(e.dataTransfer);
                     clearDrag();
                     if (!from) return;
                     const src = bookmarks.find((b) => b.url === from);
                     if (!src || src.folder?.trim() === name) return;
                     hudIpc({
                        type: 'SET_BOOKMARK_FOLDER',
                        url: from,
                        folder: name,
                     });
                     setActivePopover(null);
                     setOpenFolderName(null);
                     showToast(
                        translate(zh, 'hud.bm.moved_to_folder', { v0: name }),
                     );
                  }}
                  onClick={(e) => {
                     if (isOpen) {
                        setActivePopover(null);
                        setOpenFolderName(null);
                     } else {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setFolderAnchorX(rect.left);
                        setOpenFolderName(name);
                        setActivePopover('folder');
                     }
                  }}
                  onContextMenu={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     closeOtherMenus();
                     setBmFolderCtxMenu({
                        folder: name,
                        count: items.length,
                        x: e.clientX,
                        y: e.clientY,
                     });
                  }}
                  title={name}
                  className={`inline-flex h-6.5 max-w-44 shrink-0 cursor-pointer items-center gap-1.5 rounded-(--r-md) px-2 transition-all duration-120 ${
                     isDropTarget
                        ? 'scale-[1.03] bg-(--fnx-accent-bg) text-(--fnx-accent) ring-1 ring-(--fnx-accent)'
                        : isOpen
                          ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                          : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                  }`}
               >
                  <Folder className="size-3 shrink-0" />
                  <span className="truncate text-[11px]">{name}</span>
                  <span className="font-mono text-[10.5px] opacity-60">
                     ({items.length})
                  </span>
               </button>
            );
         })}
      </div>
   );
};
