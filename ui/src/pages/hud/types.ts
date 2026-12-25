import type {
  AppConfig,
  BookmarkItem,
  ChromeExtensionItem,
  ComponentStyles,
  DownloadItem,
  HistoryItem,
  NoteItem,
  PerfTelemetry,
  ReadingListItem,
  SharedTabItem,
  ThemeColors,
} from '@/lib/types';

export interface TabGroup {
  id: string;
  title: string;
  color: string;
  collapsed?: boolean;
}

export interface TabNavEntry {
  url: string;
  title: string;
}

export interface TabItem {
  id: number;
  title: string;
  url: string;
  is_active: boolean;
  scroll_y?: number;
  pinned?: boolean;
  background_play?: boolean;
  muted?: boolean;
  playing_audio?: boolean;
  suspended?: boolean;
  group_id?: string;
  private_ephemeral?: boolean;
  container?: string;
  nav_history?: TabNavEntry[];
  nav_index?: number;
}

export interface TlsCertInfo {
  url: string;
  host: string;
  ok: boolean;
  is_https: boolean;
  subject: string;
  issuer: string;
  valid_from: string;
  valid_to: string;
  protocol: string;
  key_bits: number;
  raw_summary: string;
  error?: string | null;
}

export interface ClosedTabEntry {
  title: string;
  url: string;
}

export interface TabState {
  tabs: TabItem[];
  active_id: number;
  closed_count?: number;
  closed_tabs?: ClosedTabEntry[];
  groups?: TabGroup[];
}

export interface WebAppItem {
  id: string;
  name: string;
  url: string;
  origin: string;
  icon_path?: string;
  created_at?: number;
}

export interface HudBootPayload {
  config?: AppConfig;
  styles?: ComponentStyles;
  active_theme?: ThemeColors;
  keybinds?: Record<string, string>;
  bookmarks?: BookmarkItem[];
  history?: HistoryItem[];
  recent_searches?: string[];
  tabs?: TabState;
  mode_themes?: Record<string, ThemeColors>;
  downloads?: DownloadItem[];
  chrome_extensions?: ChromeExtensionItem[];
  chrome_ext_engine_active?: boolean;
  site_permissions?: Record<string, Record<string, string>>;
  profiles?: Array<{ id: string; name: string; avatar_color?: string }>;
  active_profile_id?: string;
  shared_tabs?: SharedTabItem[];
  reading_list?: ReadingListItem[];
  notes?: NoteItem[];
  web_apps?: WebAppItem[];
  adblock_whitelist?: string[];
  site_blacklist?: string[];
}

export interface BlockedHostItem {
  host: string;
  count?: number;
  reason?: string;
}

export interface PageBlockedHostsData {
  host?: string;
  items?: BlockedHostItem[];
  blocked_hosts?: string[];
  total_blocked?: number;
}

export interface PageMetaData {
  url?: string;
  title?: string;
  page_is_dark?: boolean;
  readerable?: boolean;
}

export interface SiteCookieItem {
  name: string;
  value?: string;
  domain?: string;
  path?: string;
  http_only?: boolean;
  secure?: boolean;
}

export interface VaultMatchItem {
  id: string;
  host?: string;
  origin?: string;
  username?: string;
  title?: string;
}

export interface VaultMatchPayload {
  host?: string;
  origin?: string;
  matches?: VaultMatchItem[];
  entries?: VaultMatchItem[];
}

export interface VaultSavePromptPayload {
  origin: string;
  username: string;
  password?: string;
  title?: string;
  is_update?: boolean;
}

export interface PopupBlockedPayload {
  source_host?: string;
  target_url?: string;
}

export type ActivePopover =
  | null
  | 'main_menu'
  | 'tabs_overflow'
  | 'bookmark'
  | 'shield'
  | 'site_info'
  | 'downloads'
  | 'history_hub'
  | 'bookmarks_hub'
  | 'notes_hub'
  | 'extensions'
  | 'mode'
  | 'taskmgr'
  | 'folder'
  | 'zoom'
  | 'media'
  | 'nav_back'
  | 'nav_forward'
  | 'reload_menu';

export type ActiveModal =
  | null
  | 'command_palette'
  | 'tab_search'
  | 'clear_data'
  | 'confirm_close'
  | 'save_workspace'
  | 'qr_code'
  | 'install_app'
  | 'web_apps';

export interface TabContextMenuState {
  tab: TabItem;
  x: number;
  y: number;
}

export interface BookmarkContextMenuState {
  bookmark: BookmarkItem;
  x: number;
  y: number;
}

export interface BookmarkFolderContextMenuState {
  folder: string;
  count: number;
  x: number;
  y: number;
}

export interface BookmarkBarContextMenuState {
  x: number;
  y: number;
}

export type BookmarkModalState =
  | { kind: 'edit'; bookmark: BookmarkItem }
  | { kind: 'add'; initialFolder?: string }
  | { kind: 'group'; bookmarks: BookmarkItem[] }
  | { kind: 'new_folder' }
  | { kind: 'rename_folder'; folder: string };

export type SplitSide = 'left' | 'right' | 'top' | 'bottom';

export type SplitNode =
  | {
      kind: 'leaf';
      tab_id: number;
    }
  | {
      kind: 'split';
      id: number;
      axis: 'horizontal' | 'vertical';
      ratio: number;
      first: SplitNode;
      second: SplitNode;
    };

export interface PageContextMenuState {
  tab_id: number;
  x: number;
  y: number;
  kind: 'page' | 'image' | 'selected_text' | 'audio' | 'video' | string;
  is_editable: boolean;
  link_uri: string;
  link_text: string;
  source_uri: string;
  selection_text: string;
  page_uri: string;
}

export interface HoverTabCardState {
  tab: TabItem;
  x: number;
  y: number;
  placement: 'right' | 'left' | 'bottom' | 'top';
}

export interface TabPreviewInfo {
  tab_id: number;
  image_data_url?: string | null;
  ram_mb?: number | null;
  total_ram_mb?: number | null;
  live_tabs?: number;
  tier?: 'active' | 'hot' | 'low' | 'sleeping' | string;
  suspended?: boolean;
}

export interface HudRegionRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface OtherWindowItem {
  id: number;
  tab_count: number;
  active_title: string;
  incognito?: boolean;
}

export interface AutofillProfileSummary {
  id: string;
  label: string;
  full_name: string;
  email: string;
}

export interface HudPerfStats extends PerfTelemetry {
  ram_mb?: number;
}
