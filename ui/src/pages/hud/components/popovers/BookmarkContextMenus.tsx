import React, { useEffect, useState } from 'react';
import {
   Bookmark,
   Check,
   Copy,
   ExternalLink,
   EyeOff,
   Folder,
   FolderOpen,
   FolderOutput,
   FolderPlus,
   Pencil,
   Plus,
   Shield,
   Trash2,
   X,
} from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../../HudContext';
import { HUD_Z } from '../../ui/shellMetrics';
import { MenuRow, PopoverShell } from './PopoverShared';

export const BookmarkContextMenus: React.FC = () => {
   const {
      boot,
      activeTab,
      zh,
      bmCtxMenu,
      setBmCtxMenu,
      bmFolderCtxMenu,
      setBmFolderCtxMenu,
      bmBarCtxMenu,
      setBmBarCtxMenu,
      bmModal,
      setBmModal,
      showToast,
   } = useHud();

   const curUrl = activeTab?.url || '';
   const isInternal = !curUrl || curUrl.startsWith('fynexo://');

   const [editBmTitle, setEditBmTitle] = useState('');
   const [editBmUrl, setEditBmUrl] = useState('');
   const [editBmFolder, setEditBmFolder] = useState('');
   const [folderDraftName, setFolderDraftName] = useState('');
   const [selectedFolderUrls, setSelectedFolderUrls] = useState<string[]>([]);
   const [includeActiveInFolder, setIncludeActiveInFolder] = useState(false);

   useEffect(() => {
      if (!bmModal) return;
      if (bmModal.kind === 'edit') {
         setEditBmTitle(bmModal.bookmark.title || '');
         setEditBmUrl(bmModal.bookmark.url || '');
         setEditBmFolder(bmModal.bookmark.folder || '');
      } else if (bmModal.kind === 'add') {
         setEditBmTitle(!isInternal ? activeTab?.title || '' : '');
         setEditBmUrl(!isInternal ? curUrl : '');
         setEditBmFolder(bmModal.initialFolder || '');
      } else if (bmModal.kind === 'group') {
         setFolderDraftName(translate(zh, 'hud.bm.default_folder_name'));
      } else if (bmModal.kind === 'new_folder') {
         setFolderDraftName('');
         setSelectedFolderUrls([]);
         const alreadySaved = (boot.bookmarks ?? []).some(
            (b) => b.url === curUrl,
         );
         setIncludeActiveInFolder(
            Boolean(!isInternal && curUrl && !alreadySaved),
         );
      } else if (bmModal.kind === 'rename_folder') {
         setFolderDraftName(bmModal.folder);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [bmModal]);

   return (
      <>
         {/* 9.6. Bookmark Item Context Menu */}
         {bmCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 260, bmCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 220, bmCtxMenu.x),
                  ),
               }}
               className="w-[216px] p-1.5"
            >
               <MenuRow
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_new_tab')}
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: bmCtxMenu.bookmark.url });
                     setBmCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Shield className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_inprivate')}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_WINDOW',
                        url: bmCtxMenu.bookmark.url,
                        incognito: true,
                     });
                     setBmCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Copy className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.copy_link')}
                  onClick={() => {
                     navigator.clipboard
                        ?.writeText(bmCtxMenu.bookmark.url)
                        .catch(() => {});
                     showToast(translate(zh, 'hud.ctx.copied_link'));
                     setBmCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.edit')}
                  onClick={() => {
                     setBmModal({ kind: 'edit', bookmark: bmCtxMenu.bookmark });
                     setBmCtxMenu(null);
                  }}
               />
               {bmCtxMenu.bookmark.folder?.trim() && (
                  <MenuRow
                     icon={<FolderOutput className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.move_out_of_folder')}
                     onClick={() => {
                        hudIpc({
                           type: 'SET_BOOKMARK_FOLDER',
                           url: bmCtxMenu.bookmark.url,
                           folder: '',
                        });
                        showToast(translate(zh, 'hud.bm.moved_to_bar'));
                        setBmCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  danger
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.delete')}
                  onClick={() => {
                     hudIpc({
                        type: 'REMOVE_BOOKMARK',
                        url: bmCtxMenu.bookmark.url,
                     });
                     setBmCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.6b. Bookmark Folder Context Menu */}
         {bmFolderCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 250, bmFolderCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 230, bmFolderCtxMenu.x),
                  ),
               }}
               className="w-[224px] p-1.5"
            >
               <MenuRow
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_open_all', {
                     v0: String(bmFolderCtxMenu.count),
                  })}
                  onClick={() => {
                     const items = (boot.bookmarks ?? []).filter(
                        (b) => b.folder?.trim() === bmFolderCtxMenu.folder,
                     );
                     items.forEach((b, idx) => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: b.url,
                           background: idx > 0,
                        });
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               {!isInternal && curUrl && (
                  <MenuRow
                     icon={<Plus className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.folder_add_current')}
                     onClick={() => {
                        hudIpc({
                           type: 'ADD_BOOKMARK',
                           title: activeTab?.title || curUrl,
                           url: curUrl,
                           folder: bmFolderCtxMenu.folder,
                        });
                        setBmFolderCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  icon={<Bookmark className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.add_bookmark')}
                  onClick={() => {
                     setBmModal({
                        kind: 'add',
                        initialFolder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_rename')}
                  onClick={() => {
                     setBmModal({
                        kind: 'rename_folder',
                        folder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<FolderOutput className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_ungroup')}
                  onClick={() => {
                     hudIpc({
                        type: 'RENAME_BOOKMARK_FOLDER',
                        old_name: bmFolderCtxMenu.folder,
                        new_name: '',
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
               <MenuRow
                  danger
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.folder_delete')}
                  onClick={() => {
                     hudIpc({
                        type: 'DELETE_BOOKMARK_FOLDER',
                        folder: bmFolderCtxMenu.folder,
                     });
                     setBmFolderCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.6c. Bookmarks Bar Empty-Space Context Menu */}
         {bmBarCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 230, bmBarCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 230, bmBarCtxMenu.x),
                  ),
               }}
               className="w-[224px] p-1.5"
            >
               {!isInternal && curUrl && (
                  <MenuRow
                     icon={<Plus className="h-3.5 w-3.5" />}
                     label={translate(zh, 'hud.bm.add_current_page')}
                     onClick={() => {
                        hudIpc({
                           type: 'ADD_BOOKMARK',
                           title: activeTab?.title || curUrl,
                           url: curUrl,
                           folder: '',
                        });
                        setBmBarCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  icon={<Bookmark className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.add_bookmark')}
                  onClick={() => {
                     setBmModal({ kind: 'add' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<FolderPlus className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.new_folder')}
                  onClick={() => {
                     setBmModal({ kind: 'new_folder' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-hairline)" />
               <MenuRow
                  icon={<FolderOpen className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.open_manager')}
                  shortcut="Ctrl+Shift+B"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' });
                     setBmBarCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<EyeOff className="h-3.5 w-3.5" />}
                  label={translate(zh, 'hud.bm.hide_bar')}
                  onClick={() => {
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        bookmarks_bar: 'hidden',
                     });
                     setBmBarCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 9.7. Unified Bookmark / Folder Modals */}
         {bmModal && (
            <div
               data-hud-region="overlay"
               onMouseDown={(e) => e.stopPropagation()}
               style={{ zIndex: HUD_Z.modal }}
               className="fnx-anim-modal fixed top-1/2 left-1/2 w-[390px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-(--r-lg) border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-4 text-(--fnx-fg) shadow-[0_24px_64px_rgba(0,0,0,0.68),0_0_0_1px_rgba(255,255,255,0.04)]"
            >
               {(bmModal.kind === 'edit' || bmModal.kind === 'add') && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="text-[13.5px] font-semibold">
                           {bmModal.kind === 'edit'
                              ? translate(zh, 'hud.bm.edit_title')
                              : translate(zh, 'hud.bm.add_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const cleanUrl = editBmUrl.trim();
                           if (!cleanUrl) return;
                           if (bmModal.kind === 'edit') {
                              hudIpc({
                                 type: 'EDIT_BOOKMARK',
                                 orig_url: bmModal.bookmark.url,
                                 title: editBmTitle.trim() || cleanUrl,
                                 url: cleanUrl,
                                 folder: editBmFolder.trim(),
                              });
                           } else {
                              hudIpc({
                                 type: 'ADD_BOOKMARK',
                                 title: editBmTitle.trim() || cleanUrl,
                                 url: cleanUrl,
                                 folder: editBmFolder.trim(),
                              });
                           }
                           setBmModal(null);
                        }}
                        className="space-y-2.5"
                     >
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_title')}
                           </label>
                           <Input
                              value={editBmTitle}
                              onChange={(e) => setEditBmTitle(e.target.value)}
                              autoFocus
                           />
                        </div>
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_url')}
                           </label>
                           <Input
                              value={editBmUrl}
                              onChange={(e) => setEditBmUrl(e.target.value)}
                              placeholder="https://example.com"
                              className="font-mono text-xs"
                           />
                        </div>
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.field_folder')}
                           </label>
                           <Input
                              value={editBmFolder}
                              onChange={(e) => setEditBmFolder(e.target.value)}
                              placeholder={translate(
                                 zh,
                                 'hud.bm.field_folder_placeholder',
                              )}
                           />
                        </div>
                        <div className="flex items-center justify-between pt-2">
                           {bmModal.kind === 'edit' ? (
                              <Button
                                 size="sm"
                                 variant="danger"
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'REMOVE_BOOKMARK',
                                       url: bmModal.bookmark.url,
                                    });
                                    setBmModal(null);
                                 }}
                              >
                                 {translate(zh, 'hud.bm.delete')}
                              </Button>
                           ) : (
                              <span />
                           )}
                           <div className="flex items-center gap-1.5">
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 type="button"
                                 onClick={() => setBmModal(null)}
                              >
                                 {translate(zh, 'hud.bm.cancel')}
                              </Button>
                              <Button size="sm" variant="primary" type="submit">
                                 {translate(zh, 'hud.popovers.save')}
                              </Button>
                           </div>
                        </div>
                     </form>
                  </>
               )}

               {bmModal.kind === 'group' && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                           <FolderPlus className="size-4 text-(--fnx-accent)" />
                           {translate(zh, 'hud.bm.group_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2">
                        {bmModal.bookmarks.map((b) => (
                           <span
                              key={b.url}
                              className="inline-flex max-w-[164px] items-center gap-1.5 rounded-(--r-sm) bg-(--fnx-panel) px-2 py-1 text-[11px] text-(--fnx-fg)"
                           >
                              <span className="flex size-3.5 shrink-0 items-center justify-center">
                                 <SiteEmblem
                                    url={b.url}
                                    title={b.title}
                                    size="sm"
                                    bare
                                 />
                              </span>
                              <span className="truncate">
                                 {b.title || formatHost(b.url)}
                              </span>
                           </span>
                        ))}
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const name = folderDraftName.trim();
                           if (!name) return;
                           hudIpc({
                              type: 'GROUP_BOOKMARKS',
                              urls: bmModal.bookmarks.map((b) => b.url),
                              folder: name,
                           });
                           setBmModal(null);
                        }}
                        className="space-y-3"
                     >
                        <div className="space-y-1">
                           <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                              {translate(zh, 'hud.bm.folder_name_label')}
                           </label>
                           <Input
                              value={folderDraftName}
                              onChange={(e) =>
                                 setFolderDraftName(e.target.value)
                              }
                              onFocus={(e) => e.currentTarget.select()}
                              placeholder={translate(
                                 zh,
                                 'hud.bm.folder_name_placeholder',
                              )}
                              autoFocus
                           />
                        </div>
                        <div className="flex justify-end gap-1.5">
                           <Button
                              size="sm"
                              variant="ghost"
                              type="button"
                              onClick={() => setBmModal(null)}
                           >
                              {translate(zh, 'hud.bm.cancel')}
                           </Button>
                           <Button
                              size="sm"
                              variant="primary"
                              type="submit"
                              disabled={!folderDraftName.trim()}
                           >
                              {translate(zh, 'hud.bm.create_folder')}
                           </Button>
                        </div>
                     </form>
                  </>
               )}

               {bmModal.kind === 'new_folder' &&
                  (() => {
                     const rootBms = (boot.bookmarks ?? []).filter(
                        (b) => !b.folder?.trim(),
                     );
                     const alreadySavedCur = (boot.bookmarks ?? []).some(
                        (b) => b.url === curUrl,
                     );
                     const canAddCur = Boolean(
                        !isInternal && curUrl && !alreadySavedCur,
                     );
                     const totalPicked =
                        selectedFolderUrls.length +
                        (canAddCur && includeActiveInFolder ? 1 : 0);
                     const toggleUrl = (u: string) =>
                        setSelectedFolderUrls((prev) =>
                           prev.includes(u)
                              ? prev.filter((x) => x !== u)
                              : [...prev, u],
                        );

                     return (
                        <>
                           <div className="mb-3 flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                                 <FolderPlus className="size-4 text-(--fnx-accent)" />
                                 {translate(zh, 'hud.bm.new_folder_title')}
                              </span>
                              <button
                                 type="button"
                                 onClick={() => setBmModal(null)}
                                 className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                              >
                                 <X className="size-3.5" />
                              </button>
                           </div>
                           <form
                              onSubmit={(e) => {
                                 e.preventDefault();
                                 const name = folderDraftName.trim();
                                 if (!name || totalPicked === 0) return;
                                 if (selectedFolderUrls.length > 0) {
                                    hudIpc({
                                       type: 'GROUP_BOOKMARKS',
                                       urls: selectedFolderUrls,
                                       folder: name,
                                    });
                                 }
                                 if (canAddCur && includeActiveInFolder) {
                                    hudIpc({
                                       type: 'ADD_BOOKMARK',
                                       title: activeTab?.title || curUrl,
                                       url: curUrl,
                                       folder: name,
                                    });
                                 }
                                 setBmModal(null);
                              }}
                              className="space-y-3"
                           >
                              <div className="space-y-1">
                                 <label className="block text-[11px] font-medium text-(--fnx-secondary)">
                                    {translate(zh, 'hud.bm.folder_name_label')}
                                 </label>
                                 <Input
                                    value={folderDraftName}
                                    onChange={(e) =>
                                       setFolderDraftName(e.target.value)
                                    }
                                    placeholder={translate(
                                       zh,
                                       'hud.bm.folder_name_placeholder',
                                    )}
                                    autoFocus
                                 />
                              </div>
                              <div className="space-y-1.5">
                                 <div className="text-[11px] font-medium text-(--fnx-secondary)">
                                    {translate(
                                       zh,
                                       'hud.bm.pick_bookmarks_hint',
                                    )}
                                 </div>
                                 <div className="max-h-44 space-y-1 overflow-y-auto rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-1.5">
                                    {canAddCur && (
                                       <button
                                          type="button"
                                          onClick={() =>
                                             setIncludeActiveInFolder((v) => !v)
                                          }
                                          className={`flex w-full cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-xs transition-colors ${
                                             includeActiveInFolder
                                                ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                                : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
                                          }`}
                                       >
                                          <span
                                             className={`flex size-3.5 shrink-0 items-center justify-center rounded border ${
                                                includeActiveInFolder
                                                   ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                                   : 'border-(--fnx-border-hover)'
                                             }`}
                                          >
                                             {includeActiveInFolder && (
                                                <Check className="size-2.5" />
                                             )}
                                          </span>
                                          <span className="min-w-0 flex-1 truncate">
                                             {translate(
                                                zh,
                                                'hud.bm.include_current_page',
                                                {
                                                   v0:
                                                      activeTab?.title ||
                                                      formatHost(curUrl),
                                                },
                                             )}
                                          </span>
                                       </button>
                                    )}
                                    {rootBms.map((b) => {
                                       const picked =
                                          selectedFolderUrls.includes(b.url);
                                       return (
                                          <button
                                             key={b.url}
                                             type="button"
                                             onClick={() => toggleUrl(b.url)}
                                             className={`flex w-full cursor-pointer items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-xs transition-colors ${
                                                picked
                                                   ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                                   : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
                                             }`}
                                          >
                                             <span
                                                className={`flex size-3.5 shrink-0 items-center justify-center rounded border ${
                                                   picked
                                                      ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                                      : 'border-(--fnx-border-hover)'
                                                }`}
                                             >
                                                {picked && (
                                                   <Check className="size-2.5" />
                                                )}
                                             </span>
                                             <span className="flex size-3.5 shrink-0 items-center justify-center">
                                                <SiteEmblem
                                                   url={b.url}
                                                   title={b.title}
                                                   size="sm"
                                                   bare
                                                />
                                             </span>
                                             <span className="min-w-0 flex-1 truncate">
                                                {b.title || formatHost(b.url)}
                                             </span>
                                          </button>
                                       );
                                    })}
                                    {!canAddCur && rootBms.length === 0 && (
                                       <div className="px-2 py-3 text-center text-[11px] text-(--fnx-muted)">
                                          {translate(
                                             zh,
                                             'hud.bm.no_root_bookmarks',
                                          )}
                                       </div>
                                    )}
                                 </div>
                              </div>
                              <div className="flex justify-end gap-1.5">
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    type="button"
                                    onClick={() => setBmModal(null)}
                                 >
                                    {translate(zh, 'hud.bm.cancel')}
                                 </Button>
                                 <Button
                                    size="sm"
                                    variant="primary"
                                    type="submit"
                                    disabled={
                                       !folderDraftName.trim() ||
                                       totalPicked === 0
                                    }
                                 >
                                    {translate(zh, 'hud.bm.create_folder')}
                                 </Button>
                              </div>
                           </form>
                        </>
                     );
                  })()}

               {bmModal.kind === 'rename_folder' && (
                  <>
                     <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                           <Folder className="size-4 text-(--fnx-accent)" />
                           {translate(zh, 'hud.bm.rename_folder_title')}
                        </span>
                        <button
                           type="button"
                           onClick={() => setBmModal(null)}
                           className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <X className="size-3.5" />
                        </button>
                     </div>
                     <form
                        onSubmit={(e) => {
                           e.preventDefault();
                           const nextName = folderDraftName.trim();
                           if (!nextName) return;
                           hudIpc({
                              type: 'RENAME_BOOKMARK_FOLDER',
                              old_name: bmModal.folder,
                              new_name: nextName,
                           });
                           setBmModal(null);
                        }}
                        className="space-y-3"
                     >
                        <Input
                           value={folderDraftName}
                           onChange={(e) => setFolderDraftName(e.target.value)}
                           onFocus={(e) => e.currentTarget.select()}
                           placeholder={translate(
                              zh,
                              'hud.bm.folder_name_placeholder',
                           )}
                           autoFocus
                        />
                        <div className="flex justify-end gap-1.5">
                           <Button
                              size="sm"
                              variant="ghost"
                              type="button"
                              onClick={() => setBmModal(null)}
                           >
                              {translate(zh, 'hud.bm.cancel')}
                           </Button>
                           <Button
                              size="sm"
                              variant="primary"
                              type="submit"
                              disabled={!folderDraftName.trim()}
                           >
                              {translate(zh, 'hud.popovers.save')}
                           </Button>
                        </div>
                     </form>
                  </>
               )}
            </div>
         )}
      </>
   );
};
