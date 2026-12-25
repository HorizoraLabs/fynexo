import React from 'react';

/**
 * Single source of truth for all HUD icon buttons
 * (top toolbar, navigation Back/Forward/Reload, SidePanel rail, and TabStrip actions).
 * Adjust size, radius, hover/active states, or icon scale here to update all buttons at once.
 */
export const BTN_SIZE = 'size-7';
export const BTN_SIZE_SM = 'size-6';
export const BTN_RADIUS = 'rounded-lg';
export const BTN_RADIUS_SM = 'rounded-md';
export const BTN_BASE = `relative inline-flex ${BTN_SIZE} shrink-0 cursor-pointer items-center justify-center ${BTN_RADIUS} transition-colors disabled:cursor-default disabled:opacity-40`;
export const BTN_BASE_SM = `relative inline-flex ${BTN_SIZE_SM} shrink-0 cursor-pointer items-center justify-center ${BTN_RADIUS_SM} transition-colors disabled:cursor-default disabled:opacity-40`;
export const BTN_IDLE =
   'text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)';
export const BTN_MUTED =
   'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)';
export const BTN_ACTIVE =
   'bg-(--fnx-elevated) text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_8%,transparent)]';
export const BTN_DANGER =
   'text-(--fnx-muted) hover:bg-[#ef4444]/12 hover:text-[#f87171]';

/** Standard icon sizing tokens inside IconButton */
export const ICON_CLASS = 'size-3';
export const ICON_NAV = 'size-3.5';
export function btnClass(
   active = false,
   opts?: {
      size?: 'md' | 'sm';
      muted?: boolean;
      accent?: boolean;
      danger?: boolean;
      extra?: string;
   },
): string {
   const base = opts?.size === 'sm' ? BTN_BASE_SM : BTN_BASE;
   const state = active
      ? BTN_ACTIVE
      : opts?.danger
        ? BTN_DANGER
        : opts?.accent
          ? 'text-(--fnx-accent) hover:bg-(--fnx-hover)'
          : opts?.muted
            ? BTN_MUTED
            : BTN_IDLE;
   return opts?.extra ? `${base} ${state} ${opts.extra}` : `${base} ${state}`;
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
   size?: 'md' | 'sm';
   active?: boolean;
   muted?: boolean;
   accent?: boolean;
   danger?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
   (
      {
         size = 'md',
         active = false,
         muted = false,
         accent = false,
         danger = false,
         className,
         type = 'button',
         ...rest
      },
      ref,
   ) => (
      <button
         ref={ref}
         type={type}
         className={btnClass(active, {
            size,
            muted,
            accent,
            danger,
            extra: className,
         })}
         {...rest}
      />
   ),
);
IconButton.displayName = 'IconButton';
