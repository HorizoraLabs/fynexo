import React, { useEffect, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';

export interface InternalNavItem {
   id: string;
   label: string;
   icon: React.ReactNode;
   count?: number;
   dividerBefore?: boolean;
   onDropItem?: (e: React.DragEvent) => void;
   onDragOverItem?: (e: React.DragEvent) => void;
}

export const InternalPageShell: React.FC<{
   pageId: string;
   mobileTitle: string;
   searchPlaceholder: string;
   searchValue: string;
   onSearchChange: (val: string) => void;
   searchRef?: React.RefObject<HTMLInputElement | null>;
   navItems: InternalNavItem[];
   activeNavId: string;
   onSelectNav: (id: string) => void;
   sidebarFooter?: React.ReactNode;
   children: React.ReactNode;
}> = ({
   pageId,
   mobileTitle,
   searchPlaceholder,
   searchValue,
   onSearchChange,
   searchRef,
   navItems,
   activeNavId,
   onSelectNav,
   sidebarFooter,
   children,
}) => {
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

   useEffect(() => {
      if (!mobileMenuOpen) return;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const onKey = (e: KeyboardEvent) => {
         if (e.key === 'Escape') setMobileMenuOpen(false);
      };
      window.addEventListener('keydown', onKey);
      return () => {
         document.body.style.overflow = prevOverflow;
         window.removeEventListener('keydown', onKey);
      };
   }, [mobileMenuOpen]);

   return (
      <div
         data-fnx={pageId}
         className="flex min-h-[calc(100dvh-var(--fnx-host-top-offset,0px)-var(--fnx-host-bottom-offset,0px))] bg-(--fnx-surface) text-(--fnx-fg)"
      >
         {/* Mobile Top Bar */}
         <div className="fixed inset-x-0 top-[var(--fnx-host-top-offset,0px)] z-50 flex h-12 items-center justify-between border-b border-(--fnx-hairline) bg-(--fnx-panel) px-2 md:hidden">
            <button
               type="button"
               onClick={() => setMobileMenuOpen((v) => !v)}
               className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-(--fnx-fg) hover:bg-(--fnx-hover)"
               aria-label="Toggle navigation"
            >
               {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
               ) : (
                  <Menu className="h-4 w-4" />
               )}
            </button>
            <span className="text-sm font-semibold">{mobileTitle}</span>
            <span className="w-10" />
         </div>

         {/* Left Obsidian Sidebar */}
         <aside
            className={`fixed inset-x-auto top-[calc(var(--fnx-host-top-offset,0px)+3rem)] bottom-[var(--fnx-host-bottom-offset,0px)] left-0 z-40 flex w-[236px] shrink-0 flex-col border-r border-(--fnx-hairline) bg-(--fnx-bg) transition-transform md:sticky md:top-0 md:bottom-0 md:h-screen md:translate-x-0 ${
               mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
         >
            <div className="flex flex-1 flex-col overflow-y-auto px-3.5 pt-6 pb-4">
               {/* Filter Input */}
               <div className="relative mb-4">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-(--fnx-muted)" />
                  <input
                     ref={searchRef}
                     type="text"
                     value={searchValue}
                     onChange={(e) => onSearchChange(e.target.value)}
                     placeholder={searchPlaceholder}
                     className="h-8 w-full rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) pr-7 pl-8 text-xs text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none transition-colors focus:border-(--fnx-accent)/80 focus:ring-1 focus:ring-(--fnx-accent)/25"
                  />
                  {searchValue && (
                     <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        aria-label="Clear filter"
                        className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                     >
                        <X className="size-3.5" />
                     </button>
                  )}
               </div>

               {/* Navigation Items */}
               <nav className="flex-1 space-y-0.5">
                  {navItems.map((item) => {
                     const active = item.id === activeNavId;
                     return (
                        <React.Fragment key={item.id}>
                           {item.dividerBefore && (
                              <div className="my-2.5 border-t border-(--fnx-hairline)" />
                           )}
                           <button
                              type="button"
                              onClick={() => {
                                 onSelectNav(item.id);
                                 setMobileMenuOpen(false);
                              }}
                              onDragOver={item.onDragOverItem}
                              onDrop={item.onDropItem}
                              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
                                 active
                                    ? 'border-(--fnx-hairline-hover) bg-(--fnx-panel) font-medium text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_6%,transparent)]'
                                    : 'border-transparent font-normal text-(--fnx-muted) hover:bg-(--fnx-panel)/60 hover:text-(--fnx-fg)'
                              }`}
                           >
                              <span
                                 className={`flex size-4 shrink-0 items-center justify-center ${
                                    active
                                       ? 'text-(--fnx-accent)'
                                       : 'opacity-75'
                                 }`}
                              >
                                 {item.icon}
                              </span>
                              <span className="min-w-0 flex-1 truncate">
                                 {item.label}
                              </span>
                              {item.count !== undefined && (
                                 <span
                                    className={`shrink-0 font-mono text-[11px] tabular-nums ${
                                       active
                                          ? 'text-(--fnx-fg)'
                                          : 'text-(--fnx-muted)/80'
                                    }`}
                                 >
                                    {item.count}
                                 </span>
                              )}
                           </button>
                        </React.Fragment>
                     );
                  })}
               </nav>
            </div>
            {sidebarFooter && (
               <div className="border-t border-(--fnx-hairline) px-4 py-2.5">
                  {sidebarFooter}
               </div>
            )}
         </aside>

         {/* Mobile backdrop */}
         {mobileMenuOpen && (
            <div
               onClick={() => setMobileMenuOpen(false)}
               className="fixed inset-0 z-30 bg-black/50 md:hidden"
            />
         )}

         {/* Main Centered Workspace */}
         <main className="min-w-0 flex-1 overflow-y-auto bg-(--fnx-surface) px-4 pt-16 pb-20 sm:px-12 md:pt-9">
            <div className="fnx-anim-section mx-auto max-w-[780px]">
               {children}
            </div>
         </main>
      </div>
   );
};
