import React from 'react';
import { Search, X } from 'lucide-react';
import { HUD_Z } from './shellMetrics';

/**
 * Unified inline search input for SidePanel & HUD list filters.
 */
export const HudSearchInput: React.FC<{
   value: string;
   onChange: (val: string) => void;
   placeholder: string;
   className?: string;
   autoFocus?: boolean;
}> = ({ value, onChange, placeholder, className = '', autoFocus = false }) => (
   <div
      className={`flex h-8 items-center gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel)/75 px-2.5 focus-within:border-(--fnx-accent)/80 ${className}`}
   >
      <Search className="size-3.5 shrink-0 text-(--fnx-muted)" />
      <input
         type="text"
         autoFocus={autoFocus}
         value={value}
         onChange={(e) => onChange(e.target.value)}
         placeholder={placeholder}
         className="min-w-0 flex-1 bg-transparent text-[12px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
      />
      {value && (
         <button
            type="button"
            onClick={() => onChange('')}
            className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
         >
            <X className="size-3" />
         </button>
      )}
   </div>
);

/**
 * Unified 2px drag-and-drop insertion indicator for TabStrip, NavBar toolbar,
 * and SidePanel rail reordering.
 */
export const DropIndicator: React.FC<{
   axis: 'x' | 'y';
   edge: 'before' | 'after';
   inset?: 'normal' | 'tight';
}> = ({ axis, edge, inset = 'normal' }) => {
   if (axis === 'x') {
      const pos =
         inset === 'tight'
            ? edge === 'before'
               ? '-left-[1px]'
               : '-right-[1px]'
            : edge === 'before'
              ? '-left-[3px]'
              : '-right-[3px]';
      return (
         <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 z-20 w-[2px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${pos}`}
         />
      );
   }
   const pos =
      inset === 'tight'
         ? edge === 'before'
            ? '-top-[1px]'
            : '-bottom-[1px]'
         : edge === 'before'
           ? '-top-[3px]'
           : '-bottom-[3px]';
   return (
      <span
         aria-hidden="true"
         className={`pointer-events-none absolute right-1 left-1 z-20 h-[2px] rounded-full bg-(--fnx-accent) shadow-[0_0_6px_var(--fnx-accent)] ${pos}`}
      />
   );
};

/**
 * Unified Obsidian modal dialog container across HUD overlays (Clear Data,
 * Confirm Close, Save Workspace, QR Preview, Web App Install/Manage).
 */
export const ModalShell: React.FC<{
   children: React.ReactNode;
   width?: string;
   top?: number;
   className?: string;
}> = ({
   children,
   width = 'min(420px,calc(100vw-32px))',
   top = 96,
   className = '',
}) => (
   <div
      data-hud-region="overlay"
      data-hud-radius="12"
      onMouseDown={(e) => e.stopPropagation()}
      style={{ top, width, zIndex: HUD_Z.modal }}
      className={`fnx-anim-modal fixed left-1/2 -translate-x-1/2 rounded-(--r-xl) border border-(--fnx-hairline-hover) bg-(--fnx-panel) p-4 text-(--fnx-fg) shadow-[0_24px_64px_rgba(0,0,0,0.68),0_0_0_1px_rgba(255,255,255,0.04)] ${className}`}
   >
      {children}
   </div>
);
