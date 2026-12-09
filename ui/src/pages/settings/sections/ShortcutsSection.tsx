import React, { useState } from 'react';
import { Download, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { normalizeUrlInput, sendIpc } from '@/lib/ipc';
import {
   ConfirmButton,
   pickJsonFile,
   SectionHeader,
   useSettings,
} from '../SettingsContext';

export const ShortcutsSection: React.FC = () => {
   const { payload, zh, showToast } = useSettings();
   const bookmarks = payload.bookmarks ?? [];
   const [title, setTitle] = useState('');
   const [url, setUrl] = useState('');
   const [folder, setFolder] = useState('');

   const addShortcut = () => {
      const cleanUrl = normalizeUrlInput(url);
      if (!cleanUrl) return;
      const label =
         title.trim() || cleanUrl.replace(/^https?:\/\//, '').split('/')[0];
      sendIpc({
         type: 'ADD_BOOKMARK',
         title: label,
         url: cleanUrl,
         folder: folder.trim(),
      });
      showToast(zh ? `已添加书签：${label}` : `Added shortcut: ${label}`);
      setTitle('');
      setUrl('');
      setFolder('');
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '书签与快捷方式' : 'Shortcuts & Bookmarks'}
            desc={
               zh
                  ? '管理起始页与书签栏展示的常用站点，或打开完整书签管理器整理文件夹。'
                  : 'Manage pinned Start Page shortcuts and bookmarks, or open the full Bookmarks manager.'
            }
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({ type: 'NAVIGATE', url: 'fynexo://bookmarks' })
                     }
                  >
                     <ExternalLink className="h-3.5 w-3.5" />
                     {zh ? '打开书签管理器' : 'Open Bookmarks'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() =>
                        pickJsonFile((json, filename) => {
                           sendIpc({
                              type: 'IMPORT_SHORTCUTS_JSON',
                              json,
                              filename,
                              merge: true,
                           });
                           showToast(
                              zh ? '已导入书签数据' : 'Imported shortcuts',
                           );
                        }, '.json,.html,text/html,application/json')
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入 HTML / JSON' : 'Import'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_SHORTCUTS' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出 .json' : 'Export'}
                  </Button>
                  <ConfirmButton
                     label={zh ? '恢复默认' : 'Reset'}
                     onConfirm={() => {
                        sendIpc({ type: 'RESET_SHORTCUTS' });
                        showToast(
                           zh
                              ? '已恢复默认快捷方式'
                              : 'Reset shortcuts to defaults',
                        );
                     }}
                  />
               </>
            }
         />

         {/* Add form */}
         <div className="mb-4 grid grid-cols-1 gap-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5 sm:grid-cols-[150px_1fr_120px_auto]">
            <Input
               value={title}
               onChange={(e) => setTitle(e.target.value)}
               placeholder={zh ? '标题（如 GitHub）' : 'Title (e.g. GitHub)'}
               className="h-8 text-[12.5px]"
            />
            <Input
               value={url}
               onChange={(e) => setUrl(e.target.value)}
               onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                     e.preventDefault();
                     addShortcut();
                  }
               }}
               placeholder="https://github.com"
               className="h-8 font-mono text-[12px]"
            />
            <Input
               value={folder}
               onChange={(e) => setFolder(e.target.value)}
               placeholder={zh ? '文件夹（可选）' : 'Folder (opt)'}
               className="h-8 text-[12px]"
            />
            <Button
               size="sm"
               variant="primary"
               onClick={addShortcut}
               disabled={!url.trim()}
            >
               <Plus className="h-3.5 w-3.5" />
               {zh ? '添加' : 'Add'}
            </Button>
         </div>

         {/* Bookmarks list */}
         <div className="space-y-1.5 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3">
            {bookmarks.length === 0 ? (
               <div className="py-8 text-center text-[13px] text-[var(--fnx-muted)]">
                  {zh
                     ? '暂无快捷方式，可在上方添加。'
                     : 'No shortcuts yet — add one above.'}
               </div>
            ) : (
               bookmarks.map((bm) => (
                  <div
                     key={`${bm.url}_${bm.title}`}
                     className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-transparent px-2.5 py-2 transition-colors hover:border-[var(--fnx-border)] hover:bg-[var(--fnx-surface)]"
                  >
                     <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <SiteEmblem url={bm.url} title={bm.title} size="sm" />
                        <div className="min-w-0 flex-1">
                           <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-medium text-[var(--fnx-fg)]">
                                 {bm.title || bm.url}
                              </span>
                              {bm.folder && (
                                 <span className="rounded bg-[var(--fnx-elevated)] px-1.5 py-0.5 text-[10.5px] text-[var(--fnx-secondary)]">
                                    {bm.folder}
                                 </span>
                              )}
                           </div>
                           <div className="truncate font-mono text-[11.5px] text-[var(--fnx-muted)]">
                              {bm.url}
                           </div>
                        </div>
                     </div>
                     <div className="flex shrink-0 items-center gap-1">
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() =>
                              sendIpc({ type: 'NEW_TAB', url: bm.url })
                           }
                        >
                           <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => {
                              sendIpc({ type: 'REMOVE_BOOKMARK', url: bm.url });
                              showToast(
                                 zh ? '已移除快捷方式' : 'Removed shortcut',
                              );
                           }}
                        >
                           <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-muted)] hover:text-[#f87171]" />
                        </Button>
                     </div>
                  </div>
               ))
            )}
         </div>
      </div>
   );
};
