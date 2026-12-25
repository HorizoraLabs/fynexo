import React, { useEffect, useRef, useState } from 'react';
import {
   Download,
   ExternalLink,
   ImagePlus,
   Plus,
   Trash2,
   Upload,
   X,
} from 'lucide-react';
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
   SectionFooterActions,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const WALLPAPER_PRESETS = [
   { zh: '默认纯色', en: 'Minimal', val: '' },
   {
      zh: '深空极光',
      en: 'Aurora',
      val: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 45%, #311042 100%)',
   },
   {
      zh: '静谧深海',
      en: 'Ocean',
      val: 'linear-gradient(135deg, #082f49 0%, #0f172a 55%, #022c22 100%)',
   },
   {
      zh: '暮光紫霞',
      en: 'Twilight',
      val: 'linear-gradient(135deg, #2e1065 0%, #4c1d95 45%, #831843 100%)',
   },
   {
      zh: '森系暗绿',
      en: 'Forest',
      val: 'linear-gradient(135deg, #052e16 0%, #14532d 50%, #0f172a 100%)',
   },
   {
      zh: '暖阳落日',
      en: 'Sunset',
      val: 'linear-gradient(135deg, #431407 0%, #7c2d12 48%, #3b0764 100%)',
   },
];

export const ShortcutsSection: React.FC = () => {
   const { payload, styles, zh, isMobile, showToast, updateStyles } =
      useSettings();
   const bookmarks = payload.bookmarks ?? [];
   const nt = styles.newtab ?? {};
   const [title, setTitle] = useState('');
   const [url, setUrl] = useState('');
   const [folder, setFolder] = useState('');
   const fileInputRef = useRef<HTMLInputElement | null>(null);

   const curWp = String(nt.background_image || '').trim();
   const isPresetWp = WALLPAPER_PRESETS.some((p) => p.val === curWp);
   const isDataImg = /^data:image\//i.test(curWp);
   const [wpUrlDraft, setWpUrlDraft] = useState(
      !isPresetWp && !isDataImg ? curWp : '',
   );
   useEffect(() => {
      const next = String(nt.background_image || '').trim();
      const preset = WALLPAPER_PRESETS.some((p) => p.val === next);
      const dataUrl = /^data:image\//i.test(next);
      setWpUrlDraft(!preset && !dataUrl ? next : '');
   }, [nt.background_image]);

   const curAlign = (String(nt.content_align || 'center').toLowerCase() ||
      'center') as 'top' | 'center' | 'bottom';
   const curIconStyle = (String(
      nt.shortcut_icon_style || 'favicon',
   ).toLowerCase() || 'favicon') as 'favicon' | 'monogram' | 'minimal';
   const bgDim = nt.background_dim ?? 45;
   const bgBlur = nt.background_blur ?? 0;

   const patchNewTab = (
      patch: Partial<NonNullable<ComponentStyles['newtab']>>,
   ) =>
      updateStyles((p) => ({
         ...p,
         newtab: { ...(p.newtab ?? {}), ...patch },
      }));

   const handlePickWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
         const raw = typeof reader.result === 'string' ? reader.result : '';
         if (!raw) return;
         const img = new Image();
         img.onload = () => {
            const maxW = 1920;
            const maxH = 1080;
            let { width: w, height: h } = img;
            const ratio = Math.min(1, maxW / Math.max(1, w), maxH / Math.max(1, h));
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
               patchNewTab({ background_image: raw });
               return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            let encoded = canvas.toDataURL('image/webp', 0.86);
            if (!encoded.startsWith('data:image/webp')) {
               encoded = canvas.toDataURL('image/jpeg', 0.86);
            }
            patchNewTab({ background_image: encoded });
            showToast(translate(zh, 'settings.shortcuts.wallpaper_updated'));
         };
         img.onerror = () => {
            showToast(translate(zh, 'settings.shortcuts.wallpaper_load_failed'));
         };
         img.src = raw;
      };
      reader.readAsDataURL(file);
   };

   const chipCls = (active: boolean) =>
      `inline-flex items-center gap-1.5 rounded-[var(--r-md)] border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
         active
            ? 'border-(--fnx-accent) bg-(--fnx-accent-soft) text-(--fnx-fg)'
            : 'border-(--fnx-hairline) bg-(--fnx-surface) text-(--fnx-secondary) hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)'
      }`;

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
               <Button
                  size="sm"
                  onClick={() =>
                     sendIpc({ type: 'NAVIGATE', url: 'fynexo://bookmarks' })
                  }
               >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {translate(zh, 'settings.shortcuts.open_bookmarks')}
               </Button>
            }
         />

         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.studio.hero_title_grid_columns')}
            >
               <div className="flex flex-wrap items-center gap-2">
                  <Input
                     value={nt.title ?? 'Fynexo'}
                     placeholder="Fynexo"
                     onChange={(e) => patchNewTab({ title: e.target.value })}
                     className="h-8 min-w-0 flex-1 text-[12.5px] sm:w-36 sm:flex-none"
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
               label={translate(zh, 'newtab.customizerpanel.alignment')}
            >
               <SegmentedControl
                  value={curAlign}
                  options={[
                     {
                        value: 'top',
                        label: translate(zh, 'newtab.customizerpanel.top'),
                     },
                     {
                        value: 'center',
                        label: translate(zh, 'newtab.customizerpanel.center'),
                     },
                     {
                        value: 'bottom',
                        label: translate(zh, 'newtab.customizerpanel.bottom'),
                     },
                  ]}
                  onChange={(v) => patchNewTab({ content_align: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'newtab.customizerpanel.tile_icons')}
            >
               <SegmentedControl
                  value={curIconStyle}
                  options={[
                     {
                        value: 'favicon',
                        label: translate(zh, 'newtab.customizerpanel.favicon'),
                     },
                     {
                        value: 'monogram',
                        label: translate(zh, 'newtab.customizerpanel.monogram'),
                     },
                     {
                        value: 'minimal',
                        label: translate(zh, 'newtab.customizerpanel.minimal'),
                     },
                  ]}
                  onChange={(v) => patchNewTab({ shortcut_icon_style: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.studio.show_clock_module')}
            >
               <Switch
                  checked={nt.show_clock === true}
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
               label={translate(zh, 'settings.shortcuts.show_greeting_module')}
            >
               <Switch
                  checked={nt.show_greeting === true}
                  onChange={(v) => patchNewTab({ show_greeting: v })}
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
                  checked={nt.show_history === true}
                  onChange={(v) => patchNewTab({ show_history: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.shortcuts.show_bangs_module')}
            >
               <Switch
                  checked={nt.show_bangs === true}
                  onChange={(v) => patchNewTab({ show_bangs: v })}
               />
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.shortcuts.optional_widgets')}
               hint={translate(zh, 'settings.shortcuts.optional_widgets_hint')}
            >
               <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <button
                     type="button"
                     onClick={() =>
                        patchNewTab({
                           show_notes_widget: !nt.show_notes_widget,
                        })
                     }
                     className={chipCls(!!nt.show_notes_widget)}
                  >
                     {translate(zh, 'newtab.customizerpanel.notes')}
                  </button>
                  <button
                     type="button"
                     onClick={() =>
                        patchNewTab({
                           show_pomodoro_widget: !nt.show_pomodoro_widget,
                        })
                     }
                     className={chipCls(!!nt.show_pomodoro_widget)}
                  >
                     {translate(zh, 'newtab.customizerpanel.timer')}
                  </button>
                  <button
                     type="button"
                     onClick={() =>
                        patchNewTab({
                           show_stats_widget: !nt.show_stats_widget,
                        })
                     }
                     className={chipCls(!!nt.show_stats_widget)}
                  >
                     {translate(zh, 'newtab.customizerpanel.shield')}
                  </button>
               </div>
            </SettingRow>
         </SettingCard>

         <GroupLabel>
            {translate(zh, 'newtab.customizerpanel.wallpaper_ambience')}
         </GroupLabel>
         <SettingCard>
            <SettingRow
               label={translate(zh, 'settings.shortcuts.ambience_presets')}
               alignTop
            >
               <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {WALLPAPER_PRESETS.map((wp) => (
                     <button
                        key={wp.en}
                        type="button"
                        onClick={() =>
                           patchNewTab({ background_image: wp.val })
                        }
                        className={chipCls(curWp === wp.val)}
                     >
                        <span
                           className="h-3 w-3 shrink-0 rounded-full border border-white/15"
                           style={{
                              background: wp.val || 'var(--fnx-bg)',
                           }}
                        />
                        {zh ? wp.zh : wp.en}
                     </button>
                  ))}
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'settings.shortcuts.custom_wallpaper')}
               hint={translate(zh, 'settings.shortcuts.custom_wallpaper_hint')}
               stacked
            >
               <div className="flex flex-wrap items-center gap-2">
                  <input
                     ref={fileInputRef}
                     type="file"
                     accept="image/*"
                     onChange={handlePickWallpaperFile}
                     className="hidden"
                  />
                  <Input
                     value={wpUrlDraft}
                     onChange={(e) => setWpUrlDraft(e.target.value)}
                     onBlur={() => {
                        const v = wpUrlDraft.trim();
                        if (v && v !== curWp) {
                           patchNewTab({ background_image: v });
                        }
                     }}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                           const v = wpUrlDraft.trim();
                           patchNewTab({ background_image: v });
                        }
                     }}
                     placeholder={
                        isDataImg
                           ? translate(
                                zh,
                                'settings.shortcuts.local_image_selected',
                             )
                           : 'https://example.com/wallpaper.jpg'
                     }
                     className="h-8 min-w-[200px] flex-1 font-mono text-[12px]"
                  />
                  <Button
                     size="sm"
                     onClick={() => fileInputRef.current?.click()}
                  >
                     <ImagePlus className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.shortcuts.upload_image')}
                  </Button>
                  {curWp && (
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           setWpUrlDraft('');
                           patchNewTab({ background_image: '' });
                        }}
                     >
                        <X className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.shortcuts.clear_wallpaper')}
                     </Button>
                  )}
               </div>
            </SettingRow>

            <SettingRow
               label={translate(zh, 'newtab.customizerpanel.dim_blur')}
            >
               <div className="flex flex-wrap items-center justify-end gap-4">
                  <label className="flex items-center gap-2 text-[12px] text-(--fnx-secondary)">
                     <span>
                        {translate(zh, 'settings.shortcuts.dim_label')}
                     </span>
                     <input
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        value={bgDim}
                        onChange={(e) =>
                           patchNewTab({
                              background_dim: Number(e.target.value),
                           })
                        }
                        className="w-24 cursor-pointer accent-(--fnx-accent)"
                     />
                     <span className="w-8 text-right font-mono text-[11.5px] text-(--fnx-muted) tabular-nums">
                        {bgDim}%
                     </span>
                  </label>
                  <label className="flex items-center gap-2 text-[12px] text-(--fnx-secondary)">
                     <span>
                        {translate(zh, 'settings.shortcuts.blur_label')}
                     </span>
                     <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={bgBlur}
                        onChange={(e) =>
                           patchNewTab({
                              background_blur: Number(e.target.value),
                           })
                        }
                        className="w-24 cursor-pointer accent-(--fnx-accent)"
                     />
                     <span className="w-9 text-right font-mono text-[11.5px] text-(--fnx-muted) tabular-nums">
                        {bgBlur}px
                     </span>
                  </label>
               </div>
            </SettingRow>
         </SettingCard>

         <GroupLabel>
            {translate(zh, 'settings.shortcuts.pinned_shortcuts')}
         </GroupLabel>
         {/* Add form + Bookmarks list (unified Obsidian card) */}
         <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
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

         <SectionFooterActions
            rows={[
               {
                  id: 'import_export',
                  label: translate(zh, 'settings.footer.import_export_data'),
                  hint: translate(zh, 'settings.footer.shortcuts_io_hint'),
                  actions: (
                     <>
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
                                    translate(
                                       zh,
                                       'settings.shortcuts.imported_shortcuts',
                                    ),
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
                     </>
                  ),
               },
               {
                  id: 'reset',
                  label: translate(zh, 'settings.footer.reset_to_defaults'),
                  hint: translate(zh, 'settings.footer.shortcuts_reset_hint'),
                  danger: true,
                  actions: (
                     <ConfirmButton
                        label={translate(zh, 'settings.shortcuts.reset')}
                        onConfirm={() => {
                           sendIpc({ type: 'RESET_SHORTCUTS' });
                           showToast(
                              translate(
                                 zh,
                                 'settings.shortcuts.reset_shortcuts_to_defaults',
                              ),
                           );
                        }}
                     />
                  ),
               },
            ]}
         />
      </div>
   );
};
