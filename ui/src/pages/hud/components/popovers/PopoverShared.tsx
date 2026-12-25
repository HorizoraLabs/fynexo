import React, {
   useCallback,
   useEffect,
   useLayoutEffect,
   useRef,
   useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Kbd } from '@/components/UiChips';
import { useHud } from '../../HudContext';
import { HUD_Z } from '../../ui/shellMetrics';

export function clampPopoverLeft(anchorLeft: number, width: number): number {
   const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
   return Math.max(8, Math.min(vw - width - 8, Math.round(anchorLeft)));
}

export function clampPopoverRight(
   anchorRight: number,
   width: number,
   fallbackRightOffset = 8,
): number {
   const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
   const targetLeft =
      anchorRight > 0 ? anchorRight - width : vw - width - fallbackRightOffset;
   return Math.max(8, Math.min(vw - width - 8, Math.round(targetLeft)));
}

export function useFlyoutGroup<T extends string>() {
   const [openId, setOpenId] = useState<T | null>(null);
   const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
   const openTimerRef = useRef<number | null>(null);
   const closeTimerRef = useRef<number | null>(null);

   const clearTimers = useCallback(() => {
      if (openTimerRef.current !== null) {
         window.clearTimeout(openTimerRef.current);
         openTimerRef.current = null;
      }
      if (closeTimerRef.current !== null) {
         window.clearTimeout(closeTimerRef.current);
         closeTimerRef.current = null;
      }
   }, []);

   useEffect(() => clearTimers, [clearTimers]);

   const cancelClose = useCallback(() => {
      if (closeTimerRef.current !== null) {
         window.clearTimeout(closeTimerRef.current);
         closeTimerRef.current = null;
      }
   }, []);

   const closeAll = useCallback(() => {
      clearTimers();
      setOpenId(null);
      setAnchorEl(null);
   }, [clearTimers]);

   const scheduleOpen = useCallback(
      (id: T, el: HTMLElement) => {
         clearTimers();
         if (openId === id) {
            setAnchorEl(el);
            return;
         }
         openTimerRef.current = window.setTimeout(() => {
            openTimerRef.current = null;
            setOpenId(id);
            setAnchorEl(el);
         }, 95);
      },
      [clearTimers, openId],
   );

   const scheduleClose = useCallback(() => {
      if (openTimerRef.current !== null) {
         window.clearTimeout(openTimerRef.current);
         openTimerRef.current = null;
      }
      if (closeTimerRef.current !== null) {
         window.clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = window.setTimeout(() => {
         closeTimerRef.current = null;
         setOpenId(null);
         setAnchorEl(null);
      }, 175);
   }, []);

   const toggle = useCallback(
      (id: T, el: HTMLElement) => {
         clearTimers();
         if (openId === id) {
            setOpenId(null);
            setAnchorEl(null);
         } else {
            setOpenId(id);
            setAnchorEl(el);
         }
      },
      [clearTimers, openId],
   );

   return {
      openId,
      anchorEl,
      cancelClose,
      closeAll,
      scheduleOpen,
      scheduleClose,
      toggle,
   };
}

export const FlyoutSubmenu: React.FC<{
   open: boolean;
   anchorEl: HTMLElement | null;
   width?: number;
   preferSide?: 'left' | 'right';
   className?: string;
   onMouseEnter?: () => void;
   onMouseLeave?: () => void;
   children: React.ReactNode;
}> = ({
   open,
   anchorEl,
   width = 256,
   preferSide = 'left',
   className = '',
   onMouseEnter,
   onMouseLeave,
   children,
}) => {
   const { requestLayoutSync } = useHud();
   const panelRef = useRef<HTMLDivElement | null>(null);
   const [pos, setPos] = useState<{
      left: number;
      top: number;
      side: 'left' | 'right';
   } | null>(null);

   useLayoutEffect(() => {
      if (!open || !anchorEl) {
         setPos(null);
         requestLayoutSync();
         return;
      }
      const compute = () => {
         const vw = window.innerWidth || 1280;
         const vh = window.innerHeight || 720;
         const anchorRect = anchorEl.getBoundingClientRect();
         const parentOverlay = anchorEl.closest(
            '[data-hud-region="overlay"]',
         ) as HTMLElement | null;
         const parentRect = parentOverlay
            ? parentOverlay.getBoundingClientRect()
            : anchorRect;

         const gap = 5;
         const leftSpace = parentRect.left - 8;
         const rightSpace = vw - parentRect.right - 8;

         let side: 'left' | 'right' = preferSide;
         if (preferSide === 'left') {
            if (leftSpace < width + gap && rightSpace > leftSpace) {
               side = 'right';
            }
         } else if (rightSpace < width + gap && leftSpace > rightSpace) {
            side = 'left';
         }

         const left =
            side === 'left'
               ? Math.max(8, Math.round(parentRect.left - width - gap))
               : Math.min(vw - width - 8, Math.round(parentRect.right + gap));

         const measuredH = panelRef.current?.offsetHeight || 220;
         const desiredTop = Math.round(anchorRect.top - 6);
         const top = Math.max(8, Math.min(vh - measuredH - 8, desiredTop));
         setPos({ left, top, side });
         requestLayoutSync();
      };

      compute();
      const raf = requestAnimationFrame(compute);
      window.addEventListener('resize', compute);
      return () => {
         cancelAnimationFrame(raf);
         window.removeEventListener('resize', compute);
         requestLayoutSync();
      };
   }, [open, anchorEl, width, preferSide, children, requestLayoutSync]);

   if (!open || !anchorEl || typeof document === 'undefined') return null;
   const portalHost = document.getElementById('root') || document.body;

   return createPortal(
      <div
         ref={panelRef}
         data-hud-region="overlay"
         onMouseDown={(e) => e.stopPropagation()}
         onMouseEnter={onMouseEnter}
         onMouseLeave={onMouseLeave}
         style={{
            left: pos ? pos.left : -9999,
            top: pos ? pos.top : 0,
            width,
            visibility: pos ? 'visible' : 'hidden',
            zIndex: HUD_Z.flyout,
         }}
         className={`fnx-anim-pop fixed rounded-[12px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_5%,transparent)] ${className}`}
      >
         {/* Invisible hover bridge across the 5px gap between parent menu and flyout */}
         {pos && (
            <div
               aria-hidden="true"
               className={`absolute top-0 bottom-0 w-2.5 ${
                  pos.side === 'left' ? '-right-2.5' : '-left-2.5'
               }`}
            />
         )}
         <div className="max-h-[calc(100vh-20px)] overflow-y-auto rounded-[11px] p-1.5">
            {children}
         </div>
      </div>,
      portalHost,
   );
};

export const PopoverShell: React.FC<{
   children: React.ReactNode;
   className?: string;
   style?: React.CSSProperties;
}> = ({ children, className = '', style }) => (
   <div
      data-hud-region="overlay"
      onMouseDown={(e) => e.stopPropagation()}
      style={{ zIndex: HUD_Z.popover, ...style }}
      className={`fixed rounded-[12px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_5%,transparent)] ${
         style?.bottom !== undefined ? 'fnx-anim-pop-up' : 'fnx-anim-pop'
      } ${className}`}
   >
      {children}
   </div>
);

export const PopoverKbd: React.FC<{
   children: React.ReactNode;
   className?: string;
}> = ({ children, className = '' }) => (
   <Kbd size="sm" className={className}>
      {children}
   </Kbd>
);

export const PopoverHeader: React.FC<{
   icon?: React.ReactNode;
   title: React.ReactNode;
   subtitle?: React.ReactNode;
   right?: React.ReactNode;
   className?: string;
}> = ({ icon, title, subtitle, right, className = '' }) => (
   <div className={`flex items-center justify-between gap-2 ${className}`}>
      <div className="flex min-w-0 items-center gap-2">
         {icon && (
            <span className="flex size-4 shrink-0 items-center justify-center text-(--fnx-fg)">
               {icon}
            </span>
         )}
         <div className="min-w-0">
            <div className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-(--fnx-fg)">
               {title}
            </div>
            {subtitle && (
               <div className="truncate text-[11px] text-(--fnx-muted)">
                  {subtitle}
               </div>
            )}
         </div>
      </div>
      {right && (
         <div className="flex shrink-0 items-center gap-1.5">{right}</div>
      )}
   </div>
);

export const PopoverFieldLabel: React.FC<{
   children: React.ReactNode;
   htmlFor?: string;
}> = ({ children, htmlFor }) => (
   <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[11.5px] font-medium text-(--fnx-muted)"
   >
      {children}
   </label>
);

export const MenuDivider: React.FC<{ className?: string }> = ({
   className = '',
}) => (
   <div className={`my-1.5 border-t border-(--fnx-hairline) ${className}`} />
);

export const MenuRow: React.FC<{
   icon?: React.ReactNode;
   label: string;
   shortcut?: string;
   rightSlot?: React.ReactNode;
   active?: boolean;
   danger?: boolean;
   disabled?: boolean;
   onMouseEnter?: (e: React.MouseEvent<HTMLButtonElement>) => void;
   onMouseLeave?: (e: React.MouseEvent<HTMLButtonElement>) => void;
   onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({
   icon,
   label,
   shortcut,
   rightSlot,
   active,
   danger,
   disabled,
   onMouseEnter,
   onMouseLeave,
   onClick,
}) => (
   <button
      type="button"
      disabled={disabled}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={(e) => {
         if (!disabled) onClick(e);
      }}
      className={`group/row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[12.5px] font-medium transition-colors ${
         disabled
            ? 'cursor-default text-(--fnx-muted)/50'
            : danger
              ? 'cursor-pointer text-(--fnx-fg) hover:bg-(--fnx-danger)/12 hover:text-(--fnx-danger)'
              : active
                ? 'cursor-pointer bg-(--fnx-elevated) text-(--fnx-fg)'
                : 'cursor-pointer text-(--fnx-fg) hover:bg-(--fnx-elevated)'
      }`}
   >
      {icon && (
         <span
            className={`flex size-4 shrink-0 items-center justify-center transition-colors ${
               disabled
                  ? 'text-(--fnx-muted)/45'
                  : danger
                    ? 'text-(--fnx-muted) group-hover/row:text-(--fnx-danger)'
                    : active
                      ? 'text-(--fnx-accent)'
                      : 'text-(--fnx-muted) group-hover/row:text-(--fnx-accent)'
            }`}
         >
            {icon}
         </span>
      )}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {shortcut && (
         <kbd
            className={`ml-2 shrink-0 font-mono text-[11px] font-normal leading-tight tracking-tight ${
               disabled
                  ? 'text-(--fnx-muted)/40'
                  : 'text-(--fnx-muted) group-hover/row:text-(--fnx-secondary)'
            }`}
         >
            {shortcut}
         </kbd>
      )}
      {rightSlot}
   </button>
);
