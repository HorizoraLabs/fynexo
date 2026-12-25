import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { getBangs, getEngines } from '@/lib/ipc';
import type { BangItem, SearchEngineItem } from '@/lib/types';
import { GroupLabel, SectionHeader, useSettings } from '../SettingsContext';
import { translate } from '@/lib/i18n';

export const SearchSection: React.FC = () => {
   const { config, zh, updateConfig } = useSettings();
   const engines = getEngines(config);
   const bangs = getBangs(config);
   const activeEngineId = config.search_engine || engines[0]?.id || 'google';

   const [engName, setEngName] = useState('');
   const [engUrl, setEngUrl] = useState('');
   const [bangTrigger, setBangTrigger] = useState('');
   const [bangName, setBangName] = useState('');
   const [bangUrl, setBangUrl] = useState('');

   const addEngine = () => {
      const name = engName.trim();
      const url = engUrl.trim();
      if (!name || !url) return;
      const id =
         name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '') || `eng_${Date.now().toString(36)}`;
      const next: SearchEngineItem[] = [
         ...engines.filter((e) => e.id !== id),
         { id, name, url },
      ];
      updateConfig(
         { search_engines: next },
         translate(zh, 'settings.search.added_search_engine', { v0: name }),
      );
      setEngName('');
      setEngUrl('');
   };

   const removeEngine = (id: string) => {
      if (engines.length <= 1) return;
      const next = engines.filter((e) => e.id !== id);
      const nextDefault = activeEngineId === id ? next[0].id : activeEngineId;
      updateConfig(
         { search_engines: next, search_engine: nextDefault },
         translate(zh, 'settings.search.removed_search_engine'),
      );
   };

   const addBang = () => {
      let trig = bangTrigger.trim().toLowerCase();
      const name = bangName.trim();
      const url = bangUrl.trim();
      if (!trig || !url) return;
      if (!trig.startsWith('!')) trig = `!${trig}`;
      const next: BangItem[] = [
         ...bangs.filter((b) => b.trigger.toLowerCase() !== trig),
         { trigger: trig, name: name || trig.slice(1).toUpperCase(), url },
      ];
      updateConfig(
         { bangs: next },
         translate(zh, 'settings.search.added_bang', { v0: trig }),
      );
      setBangTrigger('');
      setBangName('');
      setBangUrl('');
   };

   const removeBang = (trigger: string) => {
      const next = bangs.filter((b) => b.trigger !== trigger);
      updateConfig(
         { bangs: next },
         translate(zh, 'settings.search.removed', { v0: trigger }),
      );
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.search.search_bangs')}
         />

         <GroupLabel>{translate(zh, 'settings.search.search_engines')}</GroupLabel>
         <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
            {engines.map((eng) => {
               const isDefault = eng.id === activeEngineId;
               return (
                  <div
                     key={eng.id}
                     className="flex items-center justify-between gap-3 py-3"
                  >
                     <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                           <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                              {eng.name}
                           </span>
                           {isDefault && (
                              <span className="shrink-0 rounded-full bg-(--fnx-accent-bg) px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-accent-text)">
                                 {translate(zh, 'settings.search.default')}
                              </span>
                           )}
                        </div>
                        <div className="truncate font-mono text-[11.5px] text-(--fnx-muted)">
                           {eng.url}
                        </div>
                     </div>
                     <div className="flex shrink-0 items-center gap-1.5">
                        {!isDefault && (
                           <Button
                              size="sm"
                              onClick={() =>
                                 updateConfig(
                                    { search_engine: eng.id },
                                    translate(zh, 'settings.search.default_engine', { v0: eng.name }),
                                 )
                              }
                           >
                              <Check className="h-3.5 w-3.5" />
                              {translate(zh, 'settings.search.set_default')}
                           </Button>
                        )}
                        {engines.length > 1 && (
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeEngine(eng.id)}
                           >
                              <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                           </Button>
                        )}
                     </div>
                  </div>
               );
            })}

            <div className="grid grid-cols-1 items-center gap-2 py-3 sm:grid-cols-[160px_1fr_auto]">
               <Input
                  value={engName}
                  onChange={(e) => setEngName(e.target.value)}
                  placeholder={translate(zh, 'settings.search.name_e_g_kagi')}
                  className="h-8 text-[12.5px]"
               />
               <Input
                  value={engUrl}
                  onChange={(e) => setEngUrl(e.target.value)}
                  placeholder="https://example.com/search?q={query}"
                  className="h-8 font-mono text-[12px]"
               />
               <Button
                  variant="primary"
                  onClick={addEngine}
                  disabled={!engName.trim() || !engUrl.trim()}
               >
                  <Plus className="h-3.5 w-3.5" />
                  {translate(zh, 'settings.search.add')}
               </Button>
            </div>
         </div>

         <GroupLabel>{translate(zh, 'settings.search.bang_triggers')}</GroupLabel>
         <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
            {bangs.map((b) => (
               <div
                  key={b.trigger}
                  className="flex items-center justify-between gap-3 py-2.5"
               >
                  <div className="min-w-0 flex-1">
                     <div className="flex items-center gap-2">
                        <span className="shrink-0 rounded bg-(--fnx-accent-bg) px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-(--fnx-accent-text)">
                           {b.trigger}
                        </span>
                        <span className="truncate text-[12.5px] font-medium text-(--fnx-fg)">
                           {b.name}
                        </span>
                     </div>
                     <div className="mt-0.5 truncate font-mono text-[11px] text-(--fnx-muted)">
                        {b.url}
                     </div>
                  </div>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => removeBang(b.trigger)}
                  >
                     <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
                  </Button>
               </div>
            ))}

            <div className="space-y-2 py-3">
               <Input
                  value={bangUrl}
                  onChange={(e) => setBangUrl(e.target.value)}
                  placeholder="https://www.npmjs.com/search?q={query}"
                  className="h-8 font-mono text-[12px]"
               />
               <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[110px_1fr_auto]">
                  <Input
                     value={bangTrigger}
                     onChange={(e) => setBangTrigger(e.target.value)}
                     placeholder="!npm"
                     className="h-8 font-mono text-[12px]"
                  />
                  <Input
                     value={bangName}
                     onChange={(e) => setBangName(e.target.value)}
                     placeholder={translate(zh, 'settings.search.label')}
                     className="h-8 text-[12.5px]"
                  />
                  <Button
                     variant="primary"
                     onClick={addBang}
                     disabled={!bangTrigger.trim() || !bangUrl.trim()}
                  >
                     <Plus className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.search.add')}
                  </Button>
               </div>
            </div>
         </div>
      </div>
   );
};
