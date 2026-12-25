import React from 'react';
import { BookmarkContextMenus } from './popovers/BookmarkContextMenus';
import { BookmarkPopover } from './popovers/BookmarkPopover';
import { ContextMenus } from './popovers/ContextMenus';
import { FloatingPrompts } from './popovers/FloatingPrompts';
import { MainMenuPopover } from './popovers/MainMenuPopover';
import { QuickPopovers } from './popovers/QuickPopovers';
import { SitePopovers } from './popovers/SitePopovers';
import { ToolPopovers } from './popovers/ToolPopovers';

export const Popovers: React.FC<{
   anchorTop: number;
   navAnchorTop?: number;
   dockBottom?: boolean;
}> = ({ anchorTop, navAnchorTop, dockBottom = false }) => {
   const edgePx = Math.max(40, anchorTop + 4);
   const navEdgePx = Math.max(40, (navAnchorTop ?? anchorTop) + 0);
   const vAnchor: React.CSSProperties = dockBottom
      ? { bottom: edgePx }
      : { top: navEdgePx };
   const folderVAnchor: React.CSSProperties = dockBottom
      ? { bottom: edgePx }
      : { top: edgePx };

   return (
      <>
         <MainMenuPopover vAnchor={vAnchor} />
         <BookmarkPopover vAnchor={vAnchor} />
         <QuickPopovers vAnchor={vAnchor} />
         <SitePopovers vAnchor={vAnchor} />
         <ToolPopovers vAnchor={vAnchor} folderVAnchor={folderVAnchor} />
         <ContextMenus />
         <BookmarkContextMenus />
         <FloatingPrompts edgePx={edgePx} dockBottom={dockBottom} />
      </>
   );
};
