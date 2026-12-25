import React from 'react';
import { BookmarkContextMenus } from './BookmarkContextMenus';
import { BookmarkPopover } from './BookmarkPopover';
import { ContextMenus } from './ContextMenus';
import { FloatingPrompts } from './FloatingPrompts';
import { HubPopovers } from './HubPopovers';
import { MainMenuPopover } from './MainMenuPopover';
import { QuickPopovers } from './QuickPopovers';
import { SitePopovers } from './SitePopovers';
import { ToolPopovers } from './ToolPopovers';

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
         <HubPopovers vAnchor={vAnchor} />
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
