import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import { getBangs, getEngines } from '@/lib/ipc';
import type { BangItem, SearchEngineItem } from '@/lib/types';
import { GroupLabel, SectionHeader, useSettings } from '../SettingsContext';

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
         zh ? `已添加搜索引擎：${name}` : `Added search engine: ${name}`,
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
         zh ? '已删除搜索引擎' : 'Removed search engine',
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
         zh ? `已添加快捷搜索：${trig}` : `Added bang: ${trig}`,
      );
      setBangTrigger('');
      setBangName('');
      setBangUrl('');
   };

   const removeBang = (trigger: string) => {
      const next = bangs.filter((b) => b.trigger !== trigger);
      updateConfig(
         { bangs: next },
         zh ? `已移除 ${trigger}` : `Removed ${trigger}`,
      );
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '搜索与 !Bang 快捷指令' : 'Search & !Bangs'}
            desc={
               zh
                  ? '设置默认搜索引擎，并自定义地址栏与起始页使用的 !gh、!yt 等快捷检索前缀。'
                  : 'Configure your default search engine and custom !bang triggers for omnibox & Start Page.'
            }
         />

         <GroupLabel>{zh ? '搜索引擎' : 'Search engines'}</GroupLabel>
         <div className="space-y-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
            {engines.map((eng) => {
               const isDefault = eng.id === activeEngineId;
               return (
                  <div
                     key={eng.id}
                     className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-3 py-2"
                  >
                     <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                           <span className="text-[13px] font-medium text-[var(--fnx-fg)]">
                              {eng.name}
                           </span>
                           {isDefault && (
                              <span className="rounded-full bg-[var(--fnx-accent-bg)] px-2 py-0.5 text-[10.5px] font-medium text-(--fnx-accent)">
                                 {zh ? '默认' : 'Default'}
                              </span>
                           )}
                        </div>
                        <div className="truncate font-mono text-[11.5px] text-[var(--fnx-muted)]">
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
                                    zh
                                       ? `默认搜索引擎：${eng.name}`
                                       : `Default engine: ${eng.name}`,
                                 )
                              }
                           >
                              <Check className="h-3.5 w-3.5" />
                              {zh ? '设为默认' : 'Set default'}
                           </Button>
                        )}
                        {engines.length > 1 && (
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeEngine(eng.id)}
                           >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-muted)] hover:text-[#f87171]" />
                           </Button>
                        )}
                     </div>
                  </div>
               );
            })}

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--fnx-border)] pt-3 sm:grid-cols-[160px_1fr_auto]">
               <Input
                  value={engName}
                  onChange={(e) => setEngName(e.target.value)}
                  placeholder={zh ? '名称（如 Kagi）' : 'Name (e.g. Kagi)'}
                  className="h-8 text-[12.5px]"
               />
               <Input
                  value={engUrl}
                  onChange={(e) => setEngUrl(e.target.value)}
                  placeholder="https://example.com/search?q={query}"
                  className="h-8 font-mono text-[12px]"
               />
               <Button
                  size="sm"
                  variant="primary"
                  onClick={addEngine}
                  disabled={!engName.trim() || !engUrl.trim()}
               >
                  <Plus className="h-3.5 w-3.5" />
                  {zh ? '添加' : 'Add'}
               </Button>
            </div>
         </div>

         <GroupLabel>{zh ? '!Bang 快捷触发词' : '!Bang triggers'}</GroupLabel>
         <div className="space-y-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
               {bangs.map((b) => (
                  <div
                     key={b.trigger}
                     className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-3 py-2"
                  >
                     <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                           <span className="rounded bg-[var(--fnx-accent-bg)] px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-(--fnx-accent)">
                              {b.trigger}
                           </span>
                           <span className="truncate text-[12.5px] font-medium text-[var(--fnx-fg)]">
                              {b.name}
                           </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--fnx-muted)]">
                           {b.url}
                        </div>
                     </div>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeBang(b.trigger)}
                     >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-muted)] hover:text-[#f87171]" />
                     </Button>
                  </div>
               ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--fnx-border)] pt-3 sm:grid-cols-[96px_130px_1fr_auto]">
               <Input
                  value={bangTrigger}
                  onChange={(e) => setBangTrigger(e.target.value)}
                  placeholder="!npm"
                  className="h-8 font-mono text-[12px]"
               />
               <Input
                  value={bangName}
                  onChange={(e) => setBangName(e.target.value)}
                  placeholder={zh ? '站点名' : 'Label'}
                  className="h-8 text-[12.5px]"
               />
               <Input
                  value={bangUrl}
                  onChange={(e) => setBangUrl(e.target.value)}
                  placeholder="https://www.npmjs.com/search?q={query}"
                  className="h-8 font-mono text-[12px]"
               />
               <Button
                  size="sm"
                  variant="primary"
                  onClick={addBang}
                  disabled={!bangTrigger.trim() || !bangUrl.trim()}
               >
                  <Plus className="h-3.5 w-3.5" />
                  {zh ? '添加' : 'Add'}
               </Button>
            </div>
         </div>
      </div>
   );
};
