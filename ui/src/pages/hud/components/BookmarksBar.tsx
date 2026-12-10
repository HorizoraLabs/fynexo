import React, { useMemo } from 'react';
import { Folder, LayoutGrid } from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { hudIpc, useHud } from '../HudContext';

export const BookmarksBar: React.FC = () => {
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
   } = useHud();

   const bb = String(styles.topbar?.bookmarks_bar || 'newtab').toLowerCase();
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

   if (!visible) return null;

   return (
      <div
         data-fnx="bookmarks-bar"
         className="flex h-[28px] w-full items-center gap-1 overflow-x-auto border-t border-[var(--fnx-hairline)]/60 px-2.5 text-[11.5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
         {/* Start page chip */}
         <button
            type="button"
            onClick={() => hudIpc({ type: 'NAVIGATE', url: 'fynexo://newtab' })}
            className="inline-flex h-5.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-(--r-sm) px-2 text-(--fnx-secondary) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
         >
            <LayoutGrid className="h-3 w-3 text-(--fnx-muted)" />
            <span>{zh ? '起始页' : 'Start'}</span>
         </button>

         {(rootItems.length > 0 || folders.length > 0) && (
            <span className="mx-0.5 h-3.5 w-px shrink-0 bg-(--fnx-border)" />
         )}

         {/* Root bookmarks */}
         {rootItems.map((bm) => (
            <button
               key={`${bm.url}_${bm.title}`}
               type="button"
               onClick={() => hudIpc({ type: 'NAVIGATE', url: bm.url })}
               onMouseDown={(e) => {
                  if (e.button === 1) {
                     e.preventDefault();
                     hudIpc({ type: 'NEW_TAB', url: bm.url });
                  }
               }}
               title={bm.url}
               className="inline-flex h-5.5 max-w-[148px] shrink-0 cursor-pointer items-center gap-1.5 rounded-(--r-sm) px-2 text-(--fnx-secondary) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
            >
               <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center overflow-hidden">
                  <SiteEmblem url={bm.url} title={bm.title} size="sm" />
               </span>
               <span className="truncate">{bm.title || bm.url}</span>
            </button>
         ))}

         {/* Bookmark folders */}
         {folders.map(([name, items]) => {
            const isOpen =
               activePopover === 'folder' && openFolderName === name;
            return (
               <button
                  key={`folder_${name}`}
                  type="button"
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
                  className={`inline-flex h-5.5 max-w-[140px] shrink-0 cursor-pointer items-center gap-1.5 rounded-(--r-sm) px-2 transition-colors ${
                     isOpen
                        ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                        : 'text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)'
                  }`}
               >
                  <Folder className="h-3 w-3 shrink-0" />
                  <span className="truncate">{name}</span>
                  <span className="font-mono text-[10px] opacity-60">
                     {items.length}
                  </span>
               </button>
            );
         })}
      </div>
   );
};
