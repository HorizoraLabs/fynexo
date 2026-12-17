import React, { useState } from 'react';
import { Download, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { normalizeUrlInput, sendIpc } from '@/lib/ipc';
import type { ComponentStyles } from '@/lib/types';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

export const ShortcutsSection: React.FC = () => {
   const { payload, styles, zh, isMobile, showToast, updateStyles } =
      useSettings();
   const bookmarks = payload.bookmarks ?? [];
   const nt = styles.newtab ?? {};
   const [title, setTitle] = useState('');
   const [url, setUrl] = useState('');
   const [folder, setFolder] = useState('');

   const patchNewTab = (
      patch: Partial<NonNullable<ComponentStyles['newtab']>>,
   ) =>
      updateStyles((p) => ({
         ...p,
         newtab: { ...(p.newtab ?? {}), ...patch },
      }));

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
      showToast(translate(zh, 'settings.shortcuts.added_shortcut', { v0: label }));
      setTitle('');
      setUrl('');
      setFolder('');
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.shortcuts.start_page_title')}
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() =>
                        sendIpc({ type: 'NAVIGATE', url: 'fynexo://bookmarks' })
                     }
                  >
                     <ExternalLink className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.shortcuts.open_bookmarks')}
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
                              translate(zh, 'settings.shortcuts.imported_shortcuts'),
                           );
                        }, '.json,.html,text/html,application/json')
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.shortcuts.import')}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_SHORTCUTS' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.shortcuts.export')}
                  </Button>
                  <ConfirmButton
                     label={translate(zh, 'settings.shortcuts.reset')}
                     onConfirm={() => {
                        sendIpc({ type: 'RESET_SHORTCUTS' });
                        showToast(
                           translate(zh, 'settings.shortcuts.reset_shortcuts_to_defaults'),
                        );
                     }}
                  />
               </>
            }
         />

         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.studio.hero_title_grid_columns')}
               hint={translate(
                  zh,
                  'settings.studio.can_also_be_tweaked_live_in_the_start_page',
               )}
            >
               <div className="flex items-center gap-2">
                  <Input
                     value={nt.title ?? 'Fynexo'}
                     placeholder="Fynexo"
                     onChange={(e) => patchNewTab({ title: e.target.value })}
                     className="h-8 w-36 text-[12.5px]"
                  />
                  <Select
                     value={String(nt.shortcuts_columns ?? 0)}
                     onChange={(e) =>
                        patchNewTab({
                           shortcuts_columns: Number(e.target.value),
                        })
                     }
                     className="w-28"
                  >
                     <option value="0">
                        {translate(zh, 'settings.studio.auto')}
                     </option>
                     {(isMobile ? [3, 4] : [3, 4, 5, 6]).map((n) => (
                        <option key={n} value={String(n)}>
                           {n} {translate(zh, 'settings.studio.cols')}
                        </option>
                     ))}
                  </Select>
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.show_clock_module')}
            >
               <Switch
                  checked={nt.show_clock !== false}
                  onChange={(v) => patchNewTab({ show_clock: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.use_24h_clock_module')}
            >
               <Switch
                  checked={nt.use_24h_clock !== false}
                  onChange={(v) => patchNewTab({ use_24h_clock: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.show_shortcuts_module')}
            >
               <Switch
                  checked={nt.show_shortcuts !== false}
                  onChange={(v) => patchNewTab({ show_shortcuts: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.show_history_module')}
            >
               <Switch
                  checked={nt.show_history !== false}
                  onChange={(v) => patchNewTab({ show_history: v })}
               />
            </SettingRow>
         </SettingCard>

         <GroupLabel>
            {translate(zh, 'settings.shortcuts.pinned_shortcuts')}
         </GroupLabel>
         {/* Add form + Bookmarks list (single unified hairline container) */}
         <div className="divide-y divide-(--fnx-hairline) border-t border-b border-(--fnx-hairline)">
            <div className="space-y-2 py-3.5">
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
               <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_140px_auto]">
                  <Input
                     value={title}
                     onChange={(e) => setTitle(e.target.value)}
                     placeholder={translate(zh, 'settings.shortcuts.title_e_g_github')}
                     className="h-8 text-[12.5px]"
                  />
                  <Input
                     value={folder}
                     onChange={(e) => setFolder(e.target.value)}
                     placeholder={translate(zh, 'settings.shortcuts.folder_opt')}
                     className="h-8 text-[12px]"
                  />
                  <Button
                     variant="primary"
                     onClick={addShortcut}
                     disabled={!url.trim()}
                  >
                     <Plus className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.shortcuts.add')}
                  </Button>
               </div>
            </div>

            {bookmarks.length === 0 ? (
               <div className="py-8 text-center text-[13px] text-(--fnx-muted)">
                  {translate(zh, 'settings.shortcuts.no_shortcuts_yet_add_one_above')}
               </div>
            ) : (
               bookmarks.map((bm) => (
                  <div
                     key={`${bm.url}_${bm.title}`}
                     className="flex items-center justify-between gap-3 px-1.5 py-2.5 transition-colors hover:bg-(--fnx-surface)/55"
                  >
                     <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <SiteEmblem url={bm.url} title={bm.title} size="sm" />
                        <div className="min-w-0 flex-1">
                           <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                 {bm.title || bm.url}
                              </span>
                              {bm.folder && (
                                 <span className="max-w-[140px] shrink-0 truncate rounded bg-[var(--fnx-elevated)] px-1.5 py-0.5 text-[10.5px] text-(--fnx-secondary)">
                                    {bm.folder}
                                 </span>
                              )}
                           </div>
                           <div className="truncate font-mono text-[11.5px] text-(--fnx-muted)">
                              {bm.url}
                           </div>
                        </div>
                     </div>
                     <div className="flex shrink-0 items-center gap-1">
                        <Button
                           size="sm"
                           variant="ghost"
                           title={bm.url}
                           aria-label={bm.url}
                           onClick={() =>
                              sendIpc({ type: 'NEW_TAB', url: bm.url })
                           }
                        >
                           <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                           size="sm"
                           variant="ghost"
                           title={translate(zh, 'settings.shortcuts.removed_shortcut')}
                           aria-label={`Remove ${bm.title || bm.url}`}
                           onClick={() => {
                              sendIpc({ type: 'REMOVE_BOOKMARK', url: bm.url });
                              showToast(
                                 translate(zh, 'settings.shortcuts.removed_shortcut'),
                              );
                           }}
                        >
                           <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                        </Button>
                     </div>
                  </div>
               ))
            )}
         </div>
      </div>
   );
};
