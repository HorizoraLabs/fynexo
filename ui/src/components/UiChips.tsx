import React from 'react';
import { X } from 'lucide-react';

/**
 * Unified keyboard shortcut badge across HUD and internal pages.
 */
export const Kbd: React.FC<{
   children: React.ReactNode;
   size?: 'xs' | 'sm';
   bare?: boolean;
   className?: string;
}> = ({ children, size = 'sm', bare = false, className = '' }) => {
   if (bare) {
      return (
         <kbd
            className={`shrink-0 font-mono text-[10.5px] font-normal leading-none tracking-tight text-(--fnx-muted) ${className}`}
         >
            {children}
         </kbd>
      );
   }
   const sizing =
      size === 'xs'
         ? 'h-[19px] rounded-[5px] px-1.5 text-[10px]'
         : 'h-[21px] rounded-[6px] px-1.5 text-[10.5px]';
   return (
      <kbd
         className={`inline-flex shrink-0 items-center border border-(--fnx-hairline) bg-(--fnx-bg)/75 font-mono font-medium leading-none tracking-tight text-(--fnx-muted) ${sizing} ${className}`}
      >
         {children}
      </kbd>
   );
};

/**
 * Unified `#tag` chip across Bookmarks, Notes, SidePanel, and Command Palette.
 */
export const TagChip: React.FC<{
   tag: string;
   size?: 'xs' | 'sm';
   onClick?: (e: React.MouseEvent) => void;
   onRemove?: () => void;
   className?: string;
}> = ({ tag, size = 'sm', onClick, onRemove, className = '' }) => {
   const sizing =
      size === 'xs'
         ? 'rounded-[4px] px-1 py-0.5 text-[9.5px] leading-none'
         : 'h-6 rounded-md px-2 text-[11px] font-medium';
   return (
      <span
         onClick={onClick}
         className={`inline-flex shrink-0 items-center gap-1 bg-(--fnx-accent-bg) font-mono text-(--fnx-accent-text) ${sizing} ${
            onClick ? 'cursor-pointer hover:opacity-90' : ''
         } ${className}`}
      >
         <span>#{tag}</span>
         {onRemove && (
            <button
               type="button"
               onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
               }}
               className="cursor-pointer opacity-75 transition-opacity hover:opacity-100"
            >
               <X className="size-2.5" />
            </button>
         )}
      </span>
   );
};
