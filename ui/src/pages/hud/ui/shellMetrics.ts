import UI_DEFAULTS from '@/lib/defaults.json';

/**
 * Single source of truth for Fynexo HUD outer-frame geometry, SidePanel sizing,
 * and z-index layering across HudApp, HudContext, SidePanel, Popovers, and Modals.
 */
const shellDefaults = (
   UI_DEFAULTS as {
      shell?: {
         frame_inset?: number;
         frame_radius?: number;
         side_panel_rail_width?: number;
         side_panel_gutter?: number;
         side_panel_default_width?: number;
         side_panel_min_width?: number;
         side_panel_max_width?: number;
      };
   }
).shell;

export const SHELL_METRICS = {
   frameInset: shellDefaults?.frame_inset ?? 6,
   frameRadius: shellDefaults?.frame_radius ?? 10,
   sidePanelRailWidth: shellDefaults?.side_panel_rail_width ?? 44,
   sidePanelGutter: shellDefaults?.side_panel_gutter ?? 6,
   sidePanelDefaultWidth: shellDefaults?.side_panel_default_width ?? 304,
   sidePanelMinWidth: shellDefaults?.side_panel_min_width ?? 240,
   sidePanelMaxWidth: shellDefaults?.side_panel_max_width ?? 620,
} as const;

/**
 * Centralized z-index layer stack for HUD overlays so popovers, modals,
 * sidebars, context menus, and toasts never collide.
 */
export const HUD_Z = {
   progressFramed: 9,
   viewportFrame: 10,
   backdropDismiss: 20,
   shellRail: 30,
   progressFlat: 35,
   hoverTrigger: 40,
   modalBackdrop: 45,
   popover: 50,
   modal: 50,
   toast: 52,
   contextBackdrop: 54,
   contextMenu: 55,
   flyout: 55,
} as const;
