import React, { useState } from 'react';
import {
   Bookmark,
   BookOpen,
   Globe,
   History,
   NotebookPen,
   Plus,
   Trash2,
   X,
} from 'lucide-react';
import { Button } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { hudIpc, useHud } from '../HudContext';
import { translate } from '@/lib/i18n';

export const SidePanel: React.FC<{
   topOffset: number;
   bottomOffset?: number;
   sideOffset?: number;
}> = ({ topOffset, bottomOffset = 0, sideOffset = 0 }) => {
   const {
      boot,
      config,
      activeTab,
      zh,
      sidePanelOpen,
      setSidePanelOpen,
      sidePanelTab,
      setSidePanelTab,
      showToast,
   } = useHud();

   const [notes, setNotes] = useState<string>(() => {
      try {
         return localStorage.getItem('fynexo_side_notes') || '';
      } catch {
         return '';
      }
   });
   const [activeWebPanelUrl, setActiveWebPanelUrl] = useState<string>(
      () => config.web_panels?.[0]?.url || '',
   );

   if (!sidePanelOpen) return null;

   const isLeft =
      String(config.side_panel_side || 'right').toLowerCase() === 'left';
   const readingList = boot.reading_list ?? [];
   const bookmarks = boot.bookmarks ?? [];
   const history = boot.history ?? [];
   const webPanels = config.web_panels ?? [];

   const tabs: Array<{
      id: typeof sidePanelTab;
      icon: React.ReactNode;
      label: string;
   }> = [
      {
         id: 'notes',
         icon: <NotebookPen className="h-3.5 w-3.5" />,
         label: translate(zh, 'hud.side.notes'),
      },
      {
         id: 'reading',
         icon: <BookOpen className="h-3.5 w-3.5" />,
         label: translate(zh, 'hud.side.reading'),
      },
      {
         id: 'bookmarks',
         icon: <Bookmark className="h-3.5 w-3.5" />,
         label: translate(zh, 'hud.side.bookmarks'),
      },
      {
         id: 'history',
         icon: <History className="h-3.5 w-3.5" />,
         label: translate(zh, 'hud.side.history'),
      },
   ];
   if (webPanels.length > 0) {
      tabs.push({
         id: 'web',
         icon: <Globe className="h-3.5 w-3.5" />,
         label: translate(zh, 'hud.side.web'),
      });
   }

   return (
      <aside
         data-hud-chrome="sidepanel"
         data-fnx="side-panel"
         style={{
            top: topOffset,
            height: `calc(100vh - ${topOffset + bottomOffset}px)`,
            [isLeft ? 'left' : 'right']: sideOffset,
         }}
         className={`fixed z-30 flex w-[320px] flex-col bg-(--fnx-panel) text-(--fnx-fg) ${
            isLeft
               ? 'fnx-anim-slide-left border-r border-(--fnx-border)'
               : 'fnx-anim-slide-right border-l border-(--fnx-border)'
         }`}
      >
         {/* Header tabs */}
         <div className="flex items-center justify-between gap-1 border-b border-(--fnx-border) px-2 py-1.5">
            <div className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
               {tabs.map((t) => (
                  <button
                     key={t.id}
                     type="button"
                     onClick={() => setSidePanelTab(t.id)}
                     className={`inline-flex cursor-pointer items-center gap-1 rounded-(--r-md) px-2 py-1 text-[11.5px] font-medium transition-colors ${
                        sidePanelTab === t.id
                           ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                           : 'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                     }`}
                  >
                     {t.icon}
                     <span>{t.label}</span>
                  </button>
               ))}
            </div>
            <button
               type="button"
               onClick={() => setSidePanelOpen(false)}
               className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <X className="h-3.5 w-3.5" />
            </button>
         </div>

         {/* Body */}
         <div className="flex flex-1 flex-col overflow-hidden">
            {sidePanelTab === 'notes' && (
               <textarea
                  value={notes}
                  onChange={(e) => {
                     setNotes(e.target.value);
                     try {
                        localStorage.setItem(
                           'fynexo_side_notes',
                           e.target.value,
                        );
                     } catch {
                        // ignore
                     }
                  }}
                  placeholder={
                     translate(zh, 'hud.side.jot_down_quick_notes_saved_locally')
                  }
                  className="flex-1 resize-none bg-transparent p-3 text-[13px] leading-relaxed text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none select-text"
               />
            )}

            {sidePanelTab === 'reading' && (
               <div className="flex flex-1 flex-col overflow-y-auto p-2.5 space-y-2">
                  {activeTab?.url && !activeTab.url.startsWith('fynexo://') && (
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                           hudIpc({
                              type: 'ADD_READING_LIST',
                              title: activeTab.title || activeTab.url,
                              url: activeTab.url,
                           });
                           showToast(
                              translate(zh, 'hud.side.added_to_reading_list'),
                           );
                        }}
                     >
                        <Plus className="h-3.5 w-3.5" />
                        {translate(zh, 'hud.side.add_current_page')}
                     </Button>
                  )}
                  {readingList.length === 0 ? (
                     <div className="py-8 text-center text-[12px] text-(--fnx-muted)">
                        {translate(zh, 'hud.side.reading_list_is_empty')}
                     </div>
                  ) : (
                     readingList.map((item) => (
                        <div
                           key={item.id}
                           className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-2"
                        >
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'NAVIGATE', url: item.url })
                              }
                              className="min-w-0 flex-1 cursor-pointer text-left"
                           >
                              <div
                                 className={`truncate text-[12px] font-medium ${item.read ? 'line-through opacity-60' : ''}`}
                              >
                                 {item.title || item.url}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                 {item.url}
                              </div>
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({
                                    type: 'REMOVE_READING_LIST',
                                    id: item.id,
                                 })
                              }
                              className="cursor-pointer p-1 text-(--fnx-muted) hover:text-[#f87171]"
                           >
                              <Trash2 className="h-3.5 w-3.5" />
                           </button>
                        </div>
                     ))
                  )}
               </div>
            )}

            {sidePanelTab === 'bookmarks' && (
               <div className="flex-1 space-y-1 overflow-y-auto p-2">
                  {bookmarks.map((bm) => (
                     <button
                        key={`${bm.url}_${bm.title}`}
                        type="button"
                        onClick={() =>
                           hudIpc({ type: 'NAVIGATE', url: bm.url })
                        }
                        className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) px-2 py-1.5 text-left hover:bg-(--fnx-hover)"
                     >
                        <SiteEmblem url={bm.url} title={bm.title} size="sm" />
                        <div className="min-w-0 flex-1">
                           <div className="truncate text-[12px] font-medium">
                              {bm.title || bm.url}
                           </div>
                           <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                              {bm.url}
                           </div>
                        </div>
                     </button>
                  ))}
               </div>
            )}

            {sidePanelTab === 'history' && (
               <div className="flex-1 space-y-1 overflow-y-auto p-2">
                  {history.slice(0, 30).map((h) => (
                     <button
                        key={`${h.url}_${h.visited_at}`}
                        type="button"
                        onClick={() => hudIpc({ type: 'NAVIGATE', url: h.url })}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) px-2 py-1.5 text-left hover:bg-(--fnx-hover)"
                     >
                        <SiteEmblem url={h.url} title={h.title} size="sm" />
                        <div className="min-w-0 flex-1">
                           <div className="truncate text-[12px] font-medium">
                              {h.title || h.url}
                           </div>
                           <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                              {h.url}
                           </div>
                        </div>
                     </button>
                  ))}
               </div>
            )}

            {sidePanelTab === 'web' && webPanels.length > 0 && (
               <div className="flex flex-1 flex-col overflow-hidden">
                  <div className="flex gap-1 overflow-x-auto border-b border-(--fnx-border) px-2 py-1.5">
                     {webPanels.map((wp) => (
                        <button
                           key={wp.id}
                           type="button"
                           onClick={() => setActiveWebPanelUrl(wp.url)}
                           className={`shrink-0 cursor-pointer rounded px-2 py-0.5 text-[11.5px] ${
                              (activeWebPanelUrl || webPanels[0].url) === wp.url
                                 ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
                                 : 'text-(--fnx-secondary) hover:bg-(--fnx-hover)'
                           }`}
                        >
                           {wp.label}
                        </button>
                     ))}
                  </div>
                  <iframe
                     src={activeWebPanelUrl || webPanels[0].url}
                     title="Web Panel"
                     className="w-full flex-1 border-0 bg-(--fnx-bg)"
                  />
               </div>
            )}
         </div>
      </aside>
   );
};
