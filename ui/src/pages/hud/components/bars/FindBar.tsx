import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { hudIpc, useHud } from '../../HudContext';
import { HUD_Z, SHELL_METRICS } from '../../ui/shellMetrics';
import { IconButton } from '../../ui/Button';

/**
 * Unified HUD Find-in-Page Bar (Ctrl+F).
 * Works across both external webpages (via content_agent.js) and internal
 * fynexo:// pages with live match counts and Case-Sensitive toggle.
 */
export const FindBar: React.FC = () => {
   const { findOpen, findResult, closeFindBar, zh, requestLayoutSync } =
      useHud();
   const [query, setQuery] = useState('');
   const [caseSensitive, setCaseSensitive] = useState(false);
   const inputRef = useRef<HTMLInputElement | null>(null);
   const timerRef = useRef<number | null>(null);

   useEffect(() => {
      requestLayoutSync();
      if (findOpen) {
         requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
         });
         if (query.trim()) {
            hudIpc({
               type: 'HUD_FIND_IN_PAGE',
               query,
               step: 0,
               case_sensitive: caseSensitive,
               close: false,
            });
         }
      }
      return () => {
         if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
         }
      };
   }, [findOpen, requestLayoutSync]);

   const runFind = (q: string, step: number, cs: boolean) => {
      hudIpc({
         type: 'HUD_FIND_IN_PAGE',
         query: q,
         step,
         case_sensitive: cs,
         close: false,
      });
   };

   const onChangeQuery = (next: string) => {
      setQuery(next);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
         timerRef.current = null;
         runFind(next, 0, caseSensitive);
      }, 90);
   };

   const onToggleCase = () => {
      const next = !caseSensitive;
      setCaseSensitive(next);
      runFind(query, 0, next);
   };

   if (!findOpen) return null;

   const hasQuery = query.length > 0;
   const notFound = hasQuery && findResult.total === 0;

   return (
      <div
         data-hud-region="overlay"
         onMouseDown={(e) => e.stopPropagation()}
         style={{
            top: 'calc(var(--fnx-frame-top, 40px) + 10px)',
            right: `calc(var(--fnx-frame-right, ${SHELL_METRICS.frameInset}px) + 14px)`,
            zIndex: HUD_Z.popover,
         }}
         className="fnx-anim-pop fixed flex items-center gap-1 rounded-[8px] border border-(--fnx-border-hover) bg-(--fnx-panel) py-1.5 pr-1.5 pl-2.5 text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_5%,transparent)]"
      >
         <Search className="size-3.5 shrink-0 text-(--fnx-muted)" />
         <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
            onKeyDown={(e) => {
               if (e.key === 'Escape') {
                  e.preventDefault();
                  closeFindBar();
               } else if (e.key === 'Enter') {
                  e.preventDefault();
                  runFind(query, e.shiftKey ? -1 : 1, caseSensitive);
               }
            }}
            placeholder={zh ? '在页面中查找…' : 'Find in page...'}
            spellCheck={false}
            className="w-[180px] bg-transparent text-[12.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
         />
         <span
            className={`min-w-9 text-right font-mono text-[11px] tabular-nums ${
               notFound ? 'text-[#f87171]' : 'text-(--fnx-muted)'
            }`}
         >
            {hasQuery ? `${findResult.current}/${findResult.total}` : ''}
         </span>
         <button
            type="button"
            onClick={onToggleCase}
            title={zh ? '区分大小写' : 'Match case'}
            aria-pressed={caseSensitive}
            className={`inline-flex h-6 cursor-pointer items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-semibold transition-colors ${
               caseSensitive
                  ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                  : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
            }`}
         >
            Aa
         </button>
         <span className="mx-0.5 h-3.5 w-px bg-(--fnx-hairline)" />
         <IconButton
            size="sm"
            muted
            disabled={!hasQuery}
            onClick={() => runFind(query, -1, caseSensitive)}
            title={zh ? '上一个 (Shift+Enter)' : 'Previous (Shift+Enter)'}
         >
            <ChevronUp className="size-3.5" />
         </IconButton>
         <IconButton
            size="sm"
            muted
            disabled={!hasQuery}
            onClick={() => runFind(query, 1, caseSensitive)}
            title={zh ? '下一个 (Enter)' : 'Next (Enter)'}
         >
            <ChevronDown className="size-3.5" />
         </IconButton>
         <IconButton
            size="sm"
            muted
            onClick={closeFindBar}
            title={zh ? '关闭 (Esc)' : 'Close (Esc)'}
         >
            <X className="size-3.5" />
         </IconButton>
      </div>
   );
};
