import React from 'react';

export interface PopoverAnchorProps {
   vAnchor: React.CSSProperties;
   folderVAnchor: React.CSSProperties;
   edgePx: number;
   dockBottom: boolean;
}

export const PopoverShell: React.FC<{
   children: React.ReactNode;
   className?: string;
   style?: React.CSSProperties;
}> = ({ children, className = '', style }) => (
   <div
      data-hud-region="overlay"
      data-hud-radius="12"
      onMouseDown={(e) => e.stopPropagation()}
      style={style}
      className={`fixed z-50 rounded-(--r-md) border border-(--fnx-hairline-hover) bg-(--fnx-panel) text-(--fnx-fg) shadow-[0_14px_38px_rgba(0,0,0,0.4)] ${
         style?.bottom !== undefined ? 'fnx-anim-pop-up' : 'fnx-anim-pop'
      } ${className}`}
   >
      {children}
   </div>
);

export const MenuRow: React.FC<{
   icon?: React.ReactNode;
   label: string;
   shortcut?: string;
   active?: boolean;
   danger?: boolean;
   onClick: () => void;
}> = ({ icon, label, shortcut, active, danger, onClick }) => (
   <button
      type="button"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-sm) px-2.5 py-1.5 text-left text-xs transition-colors ${
         danger
            ? 'text-[#f87171] hover:bg-[#ef4444]/15'
            : active
              ? 'bg-(--fnx-accent-bg) text-(--fnx-accent)'
              : 'text-(--fnx-fg) hover:bg-(--fnx-hover)'
      }`}
   >
      {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {shortcut && (
         <kbd className="shrink-0 font-mono text-[10px] leading-tight text-(--fnx-muted)">
            {shortcut}
         </kbd>
      )}
   </button>
);
