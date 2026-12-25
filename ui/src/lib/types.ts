export interface ThemeColors {
  bg?: string;
  panel?: string;
  surface?: string;
  elevated?: string;
  border?: string;
  border_hover?: string;
  fg?: string;
  secondary?: string;
  muted?: string;
  accent?: string;
  accent_bg?: string;
  hover?: string;
  tab_active?: string;
  tab_inactive?: string;
  use_custom_colors?: boolean;
}

export interface ThemePreset {
  id: string;
  name: string;
  author?: string;
  description?: string;
  builtin?: boolean;
  colors: ThemeColors;
}

export interface SearchEngineItem {
  id: string;
  name: string;
  url: string;
}

export interface BangItem {
  trigger: string;
  name: string;
  url: string;
}

export interface BookmarkItem {
  title: string;
  url: string;
  folder?: string;
  tags?: string[];
}

export interface HistoryItem {
  title: string;
  url: string;
  visited_at: number;
}

export interface ReadingListItem {
  id: string;
  title: string;
  url: string;
  added_at?: number;
  read?: boolean;
  excerpt?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  site_host?: string;
  site_url?: string;
  tags?: string[];
  pinned?: boolean;
  created_at?: number;
  updated_at?: number;
}

export interface DownloadItem {
  id?: number;
  name: string;
  status: 'downloading' | 'paused' | 'completed' | 'cancelled' | 'failed' | 'interrupted' | string;
  bytes_received?: number;
  total_bytes?: number;
  speed_bps?: number;
  saved_path?: string;
  url?: string;
  updated_at?: number;
}

export interface SiteRule {
  id: string;
  name: string;
  domain: string;
  enabled: boolean;
  css?: string;
  js?: string;
  run_at?: string;
  grant?: string[];
  version?: string;
  author?: string;
  description?: string;
  source_url?: string;
}

export interface FilterSubscription {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  rule_count?: number;
  cosmetic_count?: number;
  last_updated?: number;
  last_error?: string;
  builtin?: boolean;
  kind?: string;
}

export interface AdblockConfig {
  custom_blocked_domains?: string[];
  whitelisted_domains?: string[];
  cosmetic_rules?: string[];
  subscriptions?: FilterSubscription[];
  popup_allowed_domains?: string[];
  site_blacklist?: string[];
  content_filter_allowlist?: string[];
}

export interface ModeProfile {
  id: string;
  name_zh?: string;
  name_en?: string;
  icon?: string;
  auto_domains?: string[];
  adblock?: boolean;
  force_dark?: boolean;
  ext_side_panel?: boolean;
  ext_reader_mode?: boolean;
  ext_yt_ad_skipper?: boolean;
  ext_gh_harmonizer?: boolean;
  ext_media_booster?: boolean;
  ext_userscript_engine?: boolean;
  ext_mouse_gestures?: boolean;
  dev_drawer_access?: boolean;
  fps_hud?: boolean;
  theme?: string;
  layout?: string;
}

export interface NewTabPrefs {
  title?: string;
  subtitle?: string;
  show_clock?: boolean;
  use_24h_clock?: boolean;
  show_greeting?: boolean;
  show_shortcuts?: boolean;
  shortcuts_columns?: number;
  show_history?: boolean;
  show_bangs?: boolean;
  background_image?: string;
  background_dim?: number;
  background_blur?: number;
  show_notes_widget?: boolean;
  show_pomodoro_widget?: boolean;
  show_stats_widget?: boolean;
  notes_text?: string;
  content_align?: 'top' | 'center' | 'bottom' | string;
  shortcut_icon_style?: 'favicon' | 'monogram' | 'minimal' | string;
  custom_css?: string;
}

export interface ComponentStyles {
  tokens?: {
    font_sans?: string;
    font_mono?: string;
    font_size_scale?: number;
    radius_scale?: number;
    glass_blur?: number;
    surface_opacity?: number;
    window_controls_style?: string;
    window_controls_position?: string;
    icon_style?: string;
    window_backdrop?: string;
    brand_name?: string;
    incognito_accent?: string;
    scrollbar_style?: string;
    animation_speed?: number;
    chrome_css?: string;
    pages_css?: string;
  };
  colors?: ThemeColors;
  topbar?: Record<string, unknown>;
  tabs?: Record<string, unknown>;
  address_bar?: Record<string, unknown>;
  search_modal?: Record<string, unknown>;
  mobile_bar?: Record<string, unknown>;
  tab_drawer?: Record<string, unknown>;
  settings_page?: {
    full_width?: boolean;
    sidebar_width?: string;
    content_padding?: string;
    card_radius?: string;
    custom_css?: string;
  };
  newtab?: NewTabPrefs;
  reader?: Record<string, unknown>;
}

export interface SharedTabItem {
  id: string;
  title?: string;
  url: string;
  device?: string;
  shared_at?: number;
}

export interface WorkspaceSnapshot {
  name: string;
  urls?: string[];
  tabs?: Array<{ title?: string; url: string }>;
  saved_at?: number;
}

export interface VaultEntry {
  id: string;
  origin: string;
  title?: string;
  username?: string;
  password?: string;
  note?: string;
  updated_at?: number;
}

export interface AutofillProfile {
  id: string;
  label: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string;
  country: string;
  updated_at?: number;
}

export interface ProcessMemoryItem {
  pid: number;
  kind: string;
  mb: number;
}

export interface ChromeExtensionItem {
  id: string;
  name: string;
  version?: string;
  enabled: boolean;
  pinned?: boolean;
  description?: string;
  popup_path?: string;
  options_path?: string;
  dir_path?: string;
  popup?: string;
  options_page?: string;
  path?: string;
  icon_data_url?: string;
}

export interface DetectedBrowserProfile {
  id: string;
  browser: string;
  display_name?: string;
  has_bookmarks?: boolean;
  bookmark_count_hint?: number;
  has_history?: boolean;
  has_search_engines?: boolean;
}

export interface PerfTelemetry {
  total_mb?: number;
  host_mb?: number;
  webview_mb?: number;
  commit_mb?: number;
  browser_mb?: number;
  renderer_mb?: number;
  gpu_mb?: number;
  utility_mb?: number;
  processes?: ProcessMemoryItem[];
  host_ram_mb?: number;
  webview_ram_mb?: number;
  total_ram_mb?: number;
  process_count?: number;
  live_tabs?: number;
  total_tabs?: number;
  window_count?: number;
  open_tabs?: number;
  sleeping_tabs?: number;
  cached_webviews?: number;
  [key: string]: unknown;
}

export interface AppConfig {
  theme?: string;
  theme_schedule_mode?: 'manual' | 'system' | 'schedule' | string;
  theme_light_id?: string;
  theme_dark_id?: string;
  theme_day_start?: number;
  theme_night_start?: number;
  enforce_perf?: boolean;
  adblock?: boolean;
  adblock_strict_third_party?: boolean;
  popup_blocker?: boolean;
  content_filter_mode?: 'off' | 'moderate' | 'strict' | string;
  shield_pin_hash?: string;
  biometric_lock?: boolean;
  restore_session?: boolean;
  startup_mode?: 'restore' | 'newtab' | 'urls' | string;
  startup_urls?: string[];
  force_dark?: boolean;
  incognito?: boolean;
  https_first?: boolean;
  doh_mode?: string;
  doh_custom_url?: string;
  webrtc_ip_policy?: string;
  enable_quic?: boolean;
  proxy_rules_mode?: 'all' | 'proxy_only' | 'proxy_except' | string;
  proxy_rules_domains?: string[];
  allow_page_eval?: boolean;
  allow_insecure_localhost?: boolean;
  devtools_mode?: string;
  devtools_dock_side?: string;
  devtools_size_ratio?: number;
  language?: string;
  default_zoom?: number;
  user_agent_mode?: string;
  custom_user_agent?: string;
  tab_cache_mode?: string;
  perf_preset?: string;
  efficiency_mode?: boolean;
  auto_trim_ram?: boolean;
  tab_sleep_minutes?: number;
  hw_accel?: boolean;
  reduce_animations?: boolean;
  ext_side_panel?: boolean;
  ext_reader_mode?: boolean;
  ext_yt_ad_skipper?: boolean;
  ext_gh_harmonizer?: boolean;
  ext_media_booster?: boolean;
  ext_userscript_engine?: boolean;
  ext_mouse_gestures?: boolean;
  chrome_extensions_enabled?: boolean;
  active_mode?: string;
  mode_profiles?: ModeProfile[];
  site_overrides?: Record<string, Record<string, unknown>>;
  search_engine?: string;
  homepage?: string;
  window_mode?: string;
  confirm_window_close?: boolean;
  downloads_dir?: string;
  ask_download_location?: boolean;
  parallel_downloads?: boolean;
  download_threads?: number;
  translate_provider?: string;
  selection_translate_lang?: string;
  sync_provider?: string;
  sync_url?: string;
  sync_username?: string;
  sync_token?: string;
  sync_auto?: boolean;
  sync_interval_minutes?: number;
  sync_device_name?: string;
  sync_history?: boolean;
  sync_vault?: boolean;
  sync_vault_passphrase?: string;
  sync_last_at?: number;
  password_autosave?: boolean;
  general_autofill?: boolean;
  clean_urls?: boolean;
  filter_nsfw_history?: boolean;
  filter_nsfw_session?: boolean;
  private_history_domains?: string[];
  selection_popup?: boolean;
  proxy_mode?: string;
  proxy_server?: string;
  page_font_family?: string;
  min_font_size?: number;
  search_engines?: SearchEngineItem[];
  bangs?: BangItem[];
  onboarding_completed?: boolean;
  new_tab_position?: string;
  close_tab_focus?: string;
  tab_dblclick_action?: string;
  wheel_switch_tabs?: boolean;
  tab_hover_preview?: boolean;
  show_full_url?: boolean;
  search_suggestions_enabled?: boolean;
  show_addr_lock?: boolean;
  show_addr_hint?: boolean;
  side_panel_side?: string;
  side_panel_mode?: 'on' | 'off' | 'always' | 'toggle' | string;
  side_panel_items?: string[];
  web_panels?: Array<{ id: string; label: string; url: string }>;
  gesture_bindings?: Record<string, string>;
  gesture_trail_color?: string;
  gesture_trail_width?: number;
  selection_actions?: Array<{ id: string; label: string; url_template: string }>;
  hidden_context_menu_items?: string[];
  command_chains?: Array<{ id: string; name: string; pinned_to_topbar?: boolean; steps: string[] }>;
  [key: string]: unknown;
}

export interface BootPayload {
  config?: AppConfig;
  styles?: ComponentStyles;
  active_theme?: ThemeColors;
  themes?: ThemePreset[];
  themes_dir?: string;
  styles_path?: string;
  shortcuts_path?: string;
  rules_path?: string;
  adblock_path?: string;
  keybinds_path?: string;
  data_dir?: string;
  bookmarks?: BookmarkItem[];
  reading_list?: ReadingListItem[];
  notes?: NoteItem[];
  shared_tabs?: SharedTabItem[];
  history?: HistoryItem[];
  recent_searches?: string[];
  downloads?: DownloadItem[];
  site_rules?: SiteRule[];
  adblock?: AdblockConfig;
  keybinds?: Record<string, string>;
  blocked_ads?: number;
  workspaces?: WorkspaceSnapshot[];
  app_version?: string;
  profiles?: Array<{ id: string; name: string; avatar_color?: string; created_at?: number }>;
  active_profile_id?: string;
  vault_count?: number;
  shield_pin_set?: boolean;
  shield_pin_unlocked?: boolean;
  user_fonts?: Array<{ filename: string; family: string; size?: number }>;
  site_permissions?: Record<string, Record<string, string>>;
  chrome_extensions?: ChromeExtensionItem[];
  chrome_ext_engine_active?: boolean;
  [key: string]: unknown;
}

declare global {
  interface Window {
    __FNX_BOOT__?: BootPayload;
    __FNX_PLATFORM__?: string;
    __FNX_SUPABASE__?: { url?: string; anonKey?: string; schema?: string; table?: string };
    ipc?: { postMessage: (msg: string) => void };
    __TAURI_INTERNALS__?: { ipc?: { postMessage: (msg: string) => void } };
    __fynexo_brand_name__?: string;
    __fynexo_recording_keybind__?: boolean;
    __fynexo_android__?: { getSessionBlockedAds?: () => number; [key: string]: unknown };
    __fynexo_request_biometric__?: (purpose: string, onSuccess: () => void) => void;
    __fynexo_on_settings_runtime__?: (payload: BootPayload) => void;
    __fynexo_on_settings_perf__?: (data: PerfTelemetry) => void;
    __fynexo_on_vault_list__?: (entries: VaultEntry[], neverHosts?: string[], profiles?: AutofillProfile[]) => void;
    __fynexo_on_vault_generated__?: (password: string) => void;
    __fynexo_on_update_check__?: (res: {
      status?: string;
      current_version?: string;
      latest_version?: string;
      release_url?: string;
      error?: string;
      message?: string;
    }) => void;
    __fynexo_on_downloads_update__?: (list: DownloadItem[]) => void;
    __fynexo_on_suggestions__?: (data: { req_id?: number; suggestions?: string[]; items?: string[] }) => void;
    __fynexo_on_detected_browsers__?: (list: DetectedBrowserProfile[]) => void;
    __fynexo_on_browser_import_done__?: (summary?: {
      browser?: string;
      bookmarks_imported?: number;
      history_imported?: number;
      search_engines_imported?: number;
    }) => void;
    __fynexo_toast__?: (msg: string) => void;
    [key: string]: unknown;
  }
}
