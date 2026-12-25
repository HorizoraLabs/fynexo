import React from 'react';

/**
 * Fynexo brand mark: a monoline geometric "F".
 * The stem + crown share one continuous rounded stroke; the short middle arm carries the brand accent.
 * Keep in sync with `render_app_icon_rgba` (src/app/os_integration.rs) and `scripts/gen_brand_icons.js`.
 */
export const BRAND_ACCENT = '#5e6ad2';

export const BrandMark: React.FC<{ size?: number; className?: string }> = ({
   size = 15,
   className,
}) => (
   <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
   >
      <path
         d="M10.9 3.6H5.1V12.4"
         stroke="var(--fnx-fg)"
         strokeWidth="2.2"
         strokeLinecap="round"
         strokeLinejoin="round"
      />
      <path
         d="M5.1 8H9.1"
         stroke={BRAND_ACCENT}
         strokeWidth="2.2"
         strokeLinecap="round"
      />
   </svg>
);
