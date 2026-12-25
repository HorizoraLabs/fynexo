use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::SystemTime;

use super::base::{
    synced_json_mtime, synced_json_path, synced_json_save, DESKTOP_CHROME_UA, MOBILE_CHROME_UA,
};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct SearchEngineItem {
    pub id: String,
    pub name: String,
    /// Query template using `{query}` (or `%s`), e.g. `https://www.google.com/search?q={query}`
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BangItem {
    pub trigger: String,
    pub name: String,
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SelectionActionItem {
    pub id: String,
    pub label: String,
    /// HTTP(S) URL template containing `{selection}`, e.g. `https://www.deepl.com/translator#auto/zh/{selection}`
    pub url_template: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct CommandChainItem {
    pub id: String,
    pub name: String,
    /// Ordered list of action keys executed sequentially by Command Palette / shortcuts.
    pub steps: Vec<String>,
    /// When true, renders a one-click button for this chain in the desktop topbar.
    #[serde(default)]
    pub pinned_to_topbar: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct WebPanelItem {
    pub id: String,
    pub label: String,
    pub url: String,
}

pub fn default_search_engines() -> Vec<SearchEngineItem> {
    vec![
        SearchEngineItem {
            id: "google".to_string(),
            name: "Google".to_string(),
            url: "https://www.google.com/search?q={query}".to_string(),
        },
        SearchEngineItem {
            id: "duckduckgo".to_string(),
            name: "DuckDuckGo".to_string(),
            url: "https://duckduckgo.com/?q={query}".to_string(),
        },
        SearchEngineItem {
            id: "bing".to_string(),
            name: "Bing".to_string(),
            url: "https://www.bing.com/search?q={query}".to_string(),
        },
        SearchEngineItem {
            id: "baidu".to_string(),
            name: "Baidu".to_string(),
            url: "https://www.baidu.com/s?wd={query}".to_string(),
        },
    ]
}

pub fn default_bangs() -> Vec<BangItem> {
    vec![
        BangItem {
            trigger: "!gh".to_string(),
            name: "GitHub".to_string(),
            url: "https://github.com/search?q={query}".to_string(),
        },
        BangItem {
            trigger: "!yt".to_string(),
            name: "YouTube".to_string(),
            url: "https://www.youtube.com/results?search_query={query}".to_string(),
        },
        BangItem {
            trigger: "!b".to_string(),
            name: "Bilibili".to_string(),
            url: "https://search.bilibili.com/all?keyword={query}".to_string(),
        },
        BangItem {
            trigger: "!w".to_string(),
            name: "Wikipedia".to_string(),
            url: "https://en.wikipedia.org/w/index.php?search={query}".to_string(),
        },
        BangItem {
            trigger: "!rd".to_string(),
            name: "Reddit".to_string(),
            url: "https://www.reddit.com/search/?q={query}".to_string(),
        },
        BangItem {
            trigger: "!tr".to_string(),
            name: "Translate".to_string(),
            url: "https://translate.google.com/?sl=auto&tl=zh-CN&text={query}&op=translate"
                .to_string(),
        },
    ]
}

fn default_zoom_one() -> f64 {
    1.0
}

fn default_true() -> bool {
    true
}

fn default_ua_mode() -> String {
    "default".to_string()
}

fn default_tab_cache_mode() -> String {
    "balanced".to_string()
}

fn default_language() -> String {
    "zh".to_string()
}

fn default_active_mode() -> String {
    "auto".to_string()
}

fn default_window_mode() -> String {
    "multi".to_string()
}

fn default_doh_mode() -> String {
    "auto".to_string()
}

fn default_webrtc_ip_policy() -> String {
    "default".to_string()
}

fn default_devtools_mode() -> String {
    "docked".to_string()
}

fn default_devtools_dock_side() -> String {
    "right".to_string()
}

fn default_devtools_ratio() -> f64 {
    0.38
}

fn default_perf_preset() -> String {
    "low".to_string()
}

fn default_sleep_minutes() -> u32 {
    15
}

fn default_translate_provider() -> String {
    "google".to_string()
}

fn default_selection_translate_lang() -> String {
    "auto".to_string()
}

fn default_proxy_mode() -> String {
    "system".to_string()
}

fn default_proxy_rules_mode() -> String {
    "all".to_string()
}

fn default_download_threads() -> u8 {
    8
}

fn default_theme_schedule_mode() -> String {
    "system".to_string()
}

fn default_theme_light_id() -> String {
    "light".to_string()
}

fn default_theme_dark_id() -> String {
    "dark".to_string()
}

fn default_theme_day_start() -> u8 {
    7
}

fn default_theme_night_start() -> u8 {
    19
}

fn default_gesture_trail_width() -> u8 {
    3
}

fn default_new_tab_position() -> String {
    "end".to_string()
}

fn default_close_tab_focus() -> String {
    "right".to_string()
}

fn default_tab_dblclick_action() -> String {
    "none".to_string()
}

fn default_side_panel_side() -> String {
    "left".to_string()
}

fn default_side_panel_mode() -> String {
    "on".to_string()
}

fn default_side_panel_items() -> Vec<String> {
    vec![
        "notes".to_string(),
        "reading".to_string(),
        "bookmarks".to_string(),
        "history".to_string(),
    ]
}

fn default_startup_mode() -> String {
    "restore".to_string()
}

fn default_content_filter_mode() -> String {
    "moderate".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct BrowserModeProfile {
    pub id: String,
    pub name_zh: String,
    pub name_en: String,
    pub icon: String,
    pub auto_domains: Vec<String>,
    pub adblock: bool,
    pub force_dark: bool,
    pub ext_side_panel: bool,
    pub ext_reader_mode: bool,
    pub ext_yt_ad_skipper: bool,
    pub ext_gh_harmonizer: bool,
    pub ext_media_booster: bool,
    pub ext_userscript_engine: bool,
    pub ext_mouse_gestures: bool,
    #[serde(default = "default_true")]
    pub dev_drawer_access: bool,
    #[serde(default)]
    pub fps_hud: bool,
    #[serde(default)]
    pub theme: String,
    #[serde(default)]
    pub layout: String,
}

impl Default for BrowserModeProfile {
    fn default() -> Self {
        Self {
            id: "custom".to_string(),
            name_zh: "自定义模式".to_string(),
            name_en: "Custom Mode".to_string(),
            icon: "spark".to_string(),
            auto_domains: Vec::new(),
            adblock: true,
            force_dark: false,
            ext_side_panel: false,
            ext_reader_mode: false,
            ext_yt_ad_skipper: false,
            ext_gh_harmonizer: false,
            ext_media_booster: false,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            dev_drawer_access: true,
            fps_hud: false,
            theme: String::new(),
            layout: String::new(),
        }
    }
}

pub fn normalize_mode_icon_key(raw: &str, mode_id: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "developer" | "code" => "code".to_string(),
        "study" | "reader" => "reader".to_string(),
        "media" => "media".to_string(),
        "bolt" => "bolt".to_string(),
        "shield" => "shield".to_string(),
        "cpu" => "cpu".to_string(),
        "globe" => "globe".to_string(),
        "spark" => "spark".to_string(),
        _ => match mode_id.trim().to_ascii_lowercase().as_str() {
            "developer" => "code".to_string(),
            "study" => "reader".to_string(),
            "media" => "media".to_string(),
            _ => "spark".to_string(),
        },
    }
}

pub fn default_mode_profiles() -> Vec<BrowserModeProfile> {
    let s = |v: &str| v.to_string();
    vec![
        BrowserModeProfile {
            id: s("developer"),
            name_zh: s("开发者模式"),
            name_en: s("Developer Mode"),
            icon: s("code"),
            auto_domains: vec![
                s("localhost"),
                s("127.0.0.1"),
                s("0.0.0.0"),
                s("*.local"),
                s("*.test"),
                s("github.com"),
                s("gitlab.com"),
                s("stackoverflow.com"),
                s("crates.io"),
                s("docs.rs"),
                s("npmjs.com"),
                s("developer.mozilla.org"),
            ],
            adblock: false,
            force_dark: false,
            ext_side_panel: true,
            ext_reader_mode: false,
            ext_yt_ad_skipper: false,
            ext_gh_harmonizer: true,
            ext_media_booster: false,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            dev_drawer_access: true,
            fps_hud: false,
            theme: String::new(),
            layout: String::new(),
        },
        BrowserModeProfile {
            id: s("study"),
            name_zh: s("学习与阅读模式"),
            name_en: s("Study & Focus Mode"),
            icon: s("reader"),
            auto_domains: vec![
                s("*.wikipedia.org"),
                s("zhihu.com"),
                s("*.zhihu.com"),
                s("arxiv.org"),
                s("leetcode.com"),
                s("leetcode.cn"),
                s("scholar.google.com"),
                s("notion.so"),
                s("coursera.org"),
                s("edx.org"),
            ],
            adblock: true,
            force_dark: false,
            ext_side_panel: true,
            ext_reader_mode: true,
            ext_yt_ad_skipper: false,
            ext_gh_harmonizer: false,
            ext_media_booster: false,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            dev_drawer_access: false,
            fps_hud: false,
            theme: String::new(),
            layout: String::new(),
        },
        BrowserModeProfile {
            id: s("media"),
            name_zh: s("影音娱乐模式"),
            name_en: s("Media & Cinema Mode"),
            icon: s("media"),
            auto_domains: vec![
                s("youtube.com"),
                s("*.youtube.com"),
                s("bilibili.com"),
                s("*.bilibili.com"),
                s("netflix.com"),
                s("twitch.tv"),
                s("spotify.com"),
                s("v.qq.com"),
                s("iqiyi.com"),
            ],
            adblock: true,
            force_dark: false,
            ext_side_panel: false,
            ext_reader_mode: false,
            ext_yt_ad_skipper: true,
            ext_gh_harmonizer: false,
            ext_media_booster: true,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            dev_drawer_access: false,
            fps_hud: false,
            theme: String::new(),
            layout: String::new(),
        },
    ]
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct SiteOverride {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zoom: Option<f64>,
    #[serde(default)]
    pub dark_mode: String,
    #[serde(default)]
    pub super_copy: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_rate: Option<f64>,
}

fn default_sync_interval_minutes() -> u32 {
    15
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TabCacheLimits {
    pub max_cached_normal: usize,
    pub hot_normal_count: usize,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct AppConfig {
    pub theme: String,
    pub enforce_perf: bool,
    pub adblock: bool,
    pub restore_session: bool,
    pub force_dark: bool,
    pub incognito: bool,
    #[serde(default = "default_true")]
    pub https_first: bool,
    #[serde(default = "default_doh_mode")]
    pub doh_mode: String,
    #[serde(default)]
    pub doh_custom_url: String,
    #[serde(default = "default_webrtc_ip_policy")]
    pub webrtc_ip_policy: String,
    #[serde(default)]
    pub allow_page_eval: bool,
    #[serde(default)]
    pub allow_insecure_localhost: bool,
    #[serde(default = "default_devtools_mode")]
    pub devtools_mode: String,
    #[serde(default = "default_devtools_dock_side")]
    pub devtools_dock_side: String,
    #[serde(default = "default_devtools_ratio")]
    pub devtools_size_ratio: f64,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default = "default_zoom_one")]
    pub default_zoom: f64,
    #[serde(default = "default_ua_mode")]
    pub user_agent_mode: String,
    #[serde(default)]
    pub custom_user_agent: String,
    #[serde(default = "default_tab_cache_mode")]
    pub tab_cache_mode: String,
    #[serde(default = "default_perf_preset")]
    pub perf_preset: String,
    #[serde(default = "default_true")]
    pub efficiency_mode: bool,
    #[serde(default = "default_true")]
    pub auto_trim_ram: bool,
    #[serde(default = "default_sleep_minutes")]
    pub tab_sleep_minutes: u32,
    #[serde(default = "default_true")]
    pub hw_accel: bool,
    #[serde(default)]
    pub reduce_animations: bool,
    #[serde(default)]
    pub ext_side_panel: bool,
    #[serde(default)]
    pub ext_reader_mode: bool,
    #[serde(default)]
    pub ext_yt_ad_skipper: bool,
    #[serde(default)]
    pub ext_gh_harmonizer: bool,
    #[serde(default)]
    pub ext_media_booster: bool,
    #[serde(default = "default_true")]
    pub ext_userscript_engine: bool,
    #[serde(default = "default_true")]
    pub ext_mouse_gestures: bool,
    #[serde(default = "default_true")]
    pub chrome_extensions_enabled: bool,
    #[serde(default = "default_active_mode")]
    pub active_mode: String,
    #[serde(default = "default_mode_profiles")]
    pub mode_profiles: Vec<BrowserModeProfile>,
    #[serde(default)]
    pub site_overrides: std::collections::BTreeMap<String, SiteOverride>,
    pub search_engine: String,
    pub homepage: String,
    #[serde(default = "default_window_mode")]
    pub window_mode: String,
    #[serde(default = "default_true")]
    pub confirm_window_close: bool,
    #[serde(default)]
    pub downloads_dir: String,
    #[serde(default)]
    pub ask_download_location: bool,
    #[serde(default = "default_true")]
    pub parallel_downloads: bool,
    #[serde(default = "default_download_threads")]
    pub download_threads: u8,
    #[serde(default = "default_translate_provider")]
    pub translate_provider: String,
    #[serde(default = "default_selection_translate_lang")]
    pub selection_translate_lang: String,
    #[serde(default)]
    pub sync_provider: String,
    #[serde(default)]
    pub sync_url: String,
    #[serde(default)]
    pub sync_username: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub sync_token: String,
    #[serde(default)]
    pub sync_auto: bool,
    #[serde(default = "default_sync_interval_minutes")]
    pub sync_interval_minutes: u32,
    #[serde(default)]
    pub sync_device_name: String,
    #[serde(default = "default_true")]
    pub sync_history: bool,
    #[serde(default)]
    pub sync_vault: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub sync_vault_passphrase: String,
    #[serde(default)]
    pub sync_last_at: u64,
    #[serde(default = "default_true")]
    pub password_autosave: bool,
    #[serde(default = "default_true")]
    pub general_autofill: bool,
    #[serde(default = "default_true")]
    pub clean_urls: bool,
    #[serde(default = "default_true")]
    pub filter_nsfw_history: bool,
    #[serde(default = "default_true")]
    pub filter_nsfw_session: bool,
    #[serde(default)]
    pub private_history_domains: Vec<String>,
    #[serde(default = "default_true")]
    pub selection_popup: bool,
    #[serde(default = "default_proxy_mode")]
    pub proxy_mode: String,
    #[serde(default)]
    pub proxy_server: String,
    #[serde(default = "default_proxy_rules_mode")]
    pub proxy_rules_mode: String,
    #[serde(default)]
    pub proxy_rules_domains: Vec<String>,
    #[serde(default = "default_true")]
    pub enable_quic: bool,
    #[serde(default)]
    pub page_font_family: String,
    #[serde(default)]
    pub min_font_size: u32,
    #[serde(default = "default_search_engines")]
    pub search_engines: Vec<SearchEngineItem>,
    #[serde(default = "default_bangs")]
    pub bangs: Vec<BangItem>,
    /// Existing installs without this field deserialize as `true`; fresh `Default` starts `false` to show the welcome wizard once.
    #[serde(default = "default_true")]
    pub onboarding_completed: bool,
    /// Automatic day/night theme switching: `"manual"` | `"system"` | `"schedule"`.
    #[serde(default = "default_theme_schedule_mode")]
    pub theme_schedule_mode: String,
    #[serde(default = "default_theme_light_id")]
    pub theme_light_id: String,
    #[serde(default = "default_theme_dark_id")]
    pub theme_dark_id: String,
    #[serde(default = "default_theme_day_start")]
    pub theme_day_start: u8,
    #[serde(default = "default_theme_night_start")]
    pub theme_night_start: u8,
    /// Custom mouse gesture direction -> action map (empty = built-in defaults).
    #[serde(default)]
    pub gesture_bindings: std::collections::BTreeMap<String, String>,
    #[serde(default)]
    pub gesture_trail_color: String,
    #[serde(default = "default_gesture_trail_width")]
    pub gesture_trail_width: u8,
    /// Custom `{selection}` quick buttons rendered in the text selection floating toolbar.
    #[serde(default)]
    pub selection_actions: Vec<SelectionActionItem>,
    /// Context menu action keys hidden by the user.
    #[serde(default)]
    pub hidden_context_menu_items: Vec<String>,
    /// User-authored multi-step Command Chains surfaced in `Ctrl+K` Command Palette.
    #[serde(default)]
    pub command_chains: Vec<CommandChainItem>,
    /// Tab behavior: `"end"` (default) | `"after_active"`.
    #[serde(default = "default_new_tab_position")]
    pub new_tab_position: String,
    /// Tab focus after closing active tab: `"right"` (default) | `"left"` | `"mru"`.
    #[serde(default = "default_close_tab_focus")]
    pub close_tab_focus: String,
    /// Double-click tab action: `"none"` | `"close"` | `"reload"` | `"duplicate"` | `"pin"` | `"mute"`.
    #[serde(default = "default_tab_dblclick_action")]
    pub tab_dblclick_action: String,
    #[serde(default)]
    pub wheel_switch_tabs: bool,
    #[serde(default = "default_true")]
    pub tab_hover_preview: bool,
    /// Address bar display preferences.
    #[serde(default)]
    pub show_full_url: bool,
    #[serde(default = "default_true")]
    pub search_suggestions_enabled: bool,
    #[serde(default = "default_true")]
    pub show_addr_lock: bool,
    #[serde(default = "default_true")]
    pub show_addr_hint: bool,
    /// Side Panel custom web panels, system button order, dock side (`"left"` | `"right"`), and enabled mode (`"on"` | `"off"`).
    #[serde(default)]
    pub web_panels: Vec<WebPanelItem>,
    #[serde(default = "default_side_panel_items")]
    pub side_panel_items: Vec<String>,
    #[serde(default = "default_side_panel_side")]
    pub side_panel_side: String,
    #[serde(default = "default_side_panel_mode")]
    pub side_panel_mode: String,
    /// Startup behavior: `"restore"` (default) | `"newtab"` | `"urls"`.
    #[serde(default = "default_startup_mode")]
    pub startup_mode: String,
    #[serde(default)]
    pub startup_urls: Vec<String>,
    /// Smart popup & popunder blocker (blocks click-hijack/about:blank/burst popups).
    #[serde(default = "default_true")]
    pub popup_blocker: bool,
    /// Allowlist-first adblock shield: blocks unknown 3rd-party scripts/XHR/fetch/pings
    /// unless same-site, verified CDN/infrastructure, or explicitly whitelisted.
    #[serde(default = "default_true")]
    pub adblock_strict_third_party: bool,
    /// Content safety filter for 18+ & gambling websites:
    /// `"off"` (unrestricted) | `"moderate"` (default: safe + verified 18+ + allowlist, blocks gambling & unverified 18+) | `"strict"` (safe sites only).
    #[serde(default = "default_content_filter_mode")]
    pub content_filter_mode: String,
    /// Optional salted PBKDF2-HMAC-SHA256 hash (`v1:<salt>:<dk>`) locking Content Filter & Blacklist changes.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub shield_pin_hash: String,
    /// Require biometric / device credential verification to view/export passwords or enter private tabs.
    #[serde(default)]
    pub biometric_lock: bool,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            enforce_perf: false,
            adblock: true,
            restore_session: true,
            force_dark: false,
            incognito: false,
            https_first: true,
            doh_mode: default_doh_mode(),
            doh_custom_url: String::new(),
            webrtc_ip_policy: default_webrtc_ip_policy(),
            allow_page_eval: false,
            allow_insecure_localhost: false,
            devtools_mode: default_devtools_mode(),
            devtools_dock_side: default_devtools_dock_side(),
            devtools_size_ratio: default_devtools_ratio(),
            language: default_language(),
            default_zoom: 1.0,
            user_agent_mode: "default".to_string(),
            custom_user_agent: String::new(),
            tab_cache_mode: "balanced".to_string(),
            perf_preset: default_perf_preset(),
            efficiency_mode: true,
            auto_trim_ram: true,
            tab_sleep_minutes: default_sleep_minutes(),
            hw_accel: true,
            reduce_animations: false,
            ext_side_panel: false,
            ext_reader_mode: false,
            ext_yt_ad_skipper: false,
            ext_gh_harmonizer: false,
            ext_media_booster: false,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            chrome_extensions_enabled: true,
            active_mode: default_active_mode(),
            mode_profiles: default_mode_profiles(),
            site_overrides: std::collections::BTreeMap::new(),
            search_engine: "google".to_string(),
            homepage: "fynexo://newtab".to_string(),
            window_mode: default_window_mode(),
            confirm_window_close: true,
            downloads_dir: String::new(),
            ask_download_location: false,
            parallel_downloads: true,
            download_threads: default_download_threads(),
            translate_provider: default_translate_provider(),
            selection_translate_lang: default_selection_translate_lang(),
            sync_provider: String::new(),
            sync_url: String::new(),
            sync_username: String::new(),
            sync_token: String::new(),
            sync_auto: false,
            sync_interval_minutes: default_sync_interval_minutes(),
            sync_device_name: String::new(),
            sync_history: true,
            sync_vault: false,
            sync_vault_passphrase: String::new(),
            sync_last_at: 0,
            password_autosave: true,
            general_autofill: true,
            clean_urls: true,
            filter_nsfw_history: true,
            filter_nsfw_session: true,
            private_history_domains: Vec::new(),
            selection_popup: true,
            proxy_mode: default_proxy_mode(),
            proxy_server: String::new(),
            proxy_rules_mode: default_proxy_rules_mode(),
            proxy_rules_domains: Vec::new(),
            enable_quic: true,
            page_font_family: String::new(),
            min_font_size: 0,
            search_engines: default_search_engines(),
            bangs: default_bangs(),
            onboarding_completed: false,
            theme_schedule_mode: default_theme_schedule_mode(),
            theme_light_id: default_theme_light_id(),
            theme_dark_id: default_theme_dark_id(),
            theme_day_start: default_theme_day_start(),
            theme_night_start: default_theme_night_start(),
            gesture_bindings: std::collections::BTreeMap::new(),
            gesture_trail_color: String::new(),
            gesture_trail_width: default_gesture_trail_width(),
            selection_actions: Vec::new(),
            hidden_context_menu_items: Vec::new(),
            command_chains: Vec::new(),
            new_tab_position: default_new_tab_position(),
            close_tab_focus: default_close_tab_focus(),
            tab_dblclick_action: default_tab_dblclick_action(),
            wheel_switch_tabs: false,
            tab_hover_preview: true,
            show_full_url: false,
            search_suggestions_enabled: true,
            show_addr_lock: true,
            show_addr_hint: true,
            web_panels: Vec::new(),
            side_panel_items: default_side_panel_items(),
            side_panel_side: default_side_panel_side(),
            side_panel_mode: default_side_panel_mode(),
            startup_mode: default_startup_mode(),
            startup_urls: Vec::new(),
            popup_blocker: true,
            adblock_strict_third_party: true,
            content_filter_mode: default_content_filter_mode(),
            shield_pin_hash: String::new(),
            biometric_lock: false,
        }
    }
}

impl AppConfig {
    /// Clone config with sensitive sync/proxy credentials stripped for external-origin payloads.
    pub fn redacted_for_external(&self) -> Self {
        let mut c = self.clone();
        c.sync_token.clear();
        c.sync_vault_passphrase.clear();
        c.sync_username.clear();
        c.sync_url.clear();
        c.proxy_server.clear();
        c.proxy_rules_domains.clear();
        c.doh_custom_url.clear();
        c.private_history_domains.clear();
        c.shield_pin_hash.clear();
        c
    }

    pub fn normalize_proxy_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "direct" | "none" => "direct",
            "custom" | "manual" => "custom",
            _ => "system",
        }
    }

    pub fn normalize_proxy_rules_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "proxy_only" | "include" | "only" => "proxy_only",
            "proxy_except" | "bypass" | "except" => "proxy_except",
            _ => "all",
        }
    }

    pub fn sanitize_proxy_domains(domains: &[String]) -> Vec<String> {
        let mut seen = std::collections::HashSet::new();
        let mut out = Vec::new();
        for raw in domains {
            let mut s = raw.trim().to_ascii_lowercase();
            if let Some(rest) = s.strip_prefix("https://").or_else(|| s.strip_prefix("http://")) {
                s = rest.to_string();
            }
            s = s.split(['/', '?', '#']).next().unwrap_or("").to_string();
            s = s.rsplit('@').next().unwrap_or("").to_string();
            if let Some((h, _)) = s.rsplit_once(':') {
                s = h.to_string();
            }
            while let Some(rest) = s.strip_prefix("*.").or_else(|| s.strip_prefix('.')) {
                s = rest.to_string();
            }
            let s = s.trim_end_matches('.').to_string();
            if s.is_empty()
                || s.len() > 253
                || !s.contains('.')
                || !s
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'.')
            {
                continue;
            }
            if seen.insert(s.clone()) {
                out.push(s);
                if out.len() >= 128 {
                    break;
                }
            }
        }
        out
    }

    /// Sanitise a Chromium `--proxy-server` value (rejects whitespace, quotes, or switch injection).
    pub fn sanitize_proxy_server(raw: &str) -> String {
        let s = raw.trim();
        if s.is_empty()
            || s.len() > 256
            || s.starts_with('-')
            || s.bytes().any(|b| b <= 0x20 || b == 0x7f || b == b'"' || b == b'\'' || b == b'\\')
        {
            return String::new();
        }
        s.to_string()
    }

    pub fn sanitize_page_font_family(raw: &str) -> String {
        let cleaned: String = raw
            .trim()
            .chars()
            .filter(|c| !c.is_control() && !matches!(c, '<' | '>' | '{' | '}' | ';'))
            .take(120)
            .collect();
        cleaned.trim().to_string()
    }
    pub fn is_multi_window(&self) -> bool {
        !self.window_mode.trim().eq_ignore_ascii_case("single")
    }

    pub fn normalize_tab_cache_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "minimal" | "ultra" => "minimal",
            "eco" => "eco",
            "medium" => "medium",
            "smooth" => "smooth",
            _ => "balanced",
        }
    }

    pub fn normalize_perf_preset(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "ultra_low" | "ultra" | "minimal" => "ultra_low",
            "low" | "eco" => "low",
            "medium" | "normal" => "medium",
            "high" | "smooth" | "max" => "high",
            "custom" => "custom",
            _ => "low",
        }
    }

    pub fn normalize_translate_provider(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "bing" => "bing",
            "youdao" => "youdao",
            _ => "google",
        }
    }

    pub fn normalize_selection_translate_lang(raw: &str) -> &'static str {
        match raw.trim() {
            "zh-CN" | "zh-cn" => "zh-CN",
            "zh-TW" | "zh-tw" => "zh-TW",
            "en" | "EN" => "en",
            "ja" | "JA" => "ja",
            "ko" | "KO" => "ko",
            _ => "auto",
        }
    }

    pub fn normalize_doh_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "off" | "disabled" => "off",
            "cloudflare" | "cf" => "cloudflare",
            "google" => "google",
            "quad9" => "quad9",
            "custom" => "custom",
            _ => "auto",
        }
    }

    pub fn sanitize_doh_custom_url(raw: &str) -> String {
        let s = raw.trim();
        let Some(rest) = s.strip_prefix("https://") else {
            return String::new();
        };
        if s.len() > 256
            || s.bytes()
                .any(|b| b <= 0x20 || b == 0x7f || b == b'"' || b == b'\'' || b == b'\\')
        {
            return String::new();
        }
        let host_port = rest.split(['/', '?', '#']).next().unwrap_or("");
        let host = host_port
            .rsplit('@')
            .next()
            .unwrap_or("")
            .split(':')
            .next()
            .unwrap_or("");
        if host.is_empty() || !host.contains('.') {
            return String::new();
        }
        s.to_string()
    }

    pub fn normalize_webrtc_ip_policy(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "disable_non_proxied_udp" => "disable_non_proxied_udp",
            "default_public_interface_only" | "public_interface_only" => {
                "default_public_interface_only"
            }
            _ => "default",
        }
    }

    pub fn normalize_devtools_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "window" | "separate" | "native" => "window",
            "drawer" | "inline" | "lite" => "drawer",
            _ => "docked",
        }
    }

    pub fn normalize_devtools_dock_side(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "bottom" | "down" => "bottom",
            _ => "right",
        }
    }

    pub fn normalize_content_filter_mode(raw: &str) -> &'static str {
        match raw.trim().to_ascii_lowercase().as_str() {
            "off" | "none" | "unrestricted" => "off",
            "strict" | "block_all" | "disabled" => "strict",
            _ => "moderate",
        }
    }

    pub fn sanitize_perf_fields(&mut self) {
        self.tab_cache_mode = Self::normalize_tab_cache_mode(&self.tab_cache_mode).to_string();
        self.perf_preset = Self::normalize_perf_preset(&self.perf_preset).to_string();
        self.translate_provider =
            Self::normalize_translate_provider(&self.translate_provider).to_string();
        self.selection_translate_lang =
            Self::normalize_selection_translate_lang(&self.selection_translate_lang).to_string();
        self.devtools_mode = Self::normalize_devtools_mode(&self.devtools_mode).to_string();
        self.doh_mode = Self::normalize_doh_mode(&self.doh_mode).to_string();
        self.doh_custom_url = Self::sanitize_doh_custom_url(&self.doh_custom_url);
        self.webrtc_ip_policy =
            Self::normalize_webrtc_ip_policy(&self.webrtc_ip_policy).to_string();
        self.proxy_rules_mode =
            Self::normalize_proxy_rules_mode(&self.proxy_rules_mode).to_string();
        self.proxy_rules_domains = Self::sanitize_proxy_domains(&self.proxy_rules_domains);
        self.devtools_dock_side =
            Self::normalize_devtools_dock_side(&self.devtools_dock_side).to_string();
        if !self.devtools_size_ratio.is_finite() {
            self.devtools_size_ratio = default_devtools_ratio();
        } else {
            self.devtools_size_ratio = self.devtools_size_ratio.clamp(0.20, 0.72);
        }
        self.content_filter_mode =
            Self::normalize_content_filter_mode(&self.content_filter_mode).to_string();
        if self.tab_sleep_minutes > 240 {
            self.tab_sleep_minutes = 240;
        }
        self.sync_interval_minutes = self.sync_interval_minutes.clamp(5, 1440);
        self.private_history_domains =
            super::privacy_filter::sanitize_private_domains(&self.private_history_domains);
        for prof in &mut self.mode_profiles {
            prof.icon = normalize_mode_icon_key(&prof.icon, &prof.id);
        }
    }

    pub fn resolved_device_name(&self) -> String {
        let trimmed = self.sync_device_name.trim();
        if !trimmed.is_empty() {
            return trimmed.chars().take(48).collect();
        }
        if let Ok(name) = std::env::var("COMPUTERNAME").or_else(|_| std::env::var("HOSTNAME")) {
            let clean = name.trim();
            if !clean.is_empty() {
                return clean.chars().take(48).collect();
            }
        }
        if cfg!(target_os = "android") {
            "Android".to_string()
        } else {
            "Windows Desktop".to_string()
        }
    }

    pub fn apply_perf_preset(&mut self, raw_preset: &str) {
        match Self::normalize_perf_preset(raw_preset) {
            "ultra_low" => {
                self.perf_preset = "ultra_low".to_string();
                self.tab_cache_mode = "minimal".to_string();
                self.efficiency_mode = true;
                self.auto_trim_ram = true;
                self.tab_sleep_minutes = 5;
                self.enforce_perf = true;
                self.reduce_animations = true;
                self.ext_side_panel = false;
                self.ext_reader_mode = false;
                self.ext_yt_ad_skipper = false;
                self.ext_gh_harmonizer = false;
                self.ext_media_booster = false;
                self.chrome_extensions_enabled = false;
            }
            "low" => {
                self.perf_preset = "low".to_string();
                self.tab_cache_mode = "balanced".to_string();
                self.efficiency_mode = true;
                self.auto_trim_ram = true;
                self.tab_sleep_minutes = 15;
                self.enforce_perf = false;
                self.reduce_animations = false;
                self.chrome_extensions_enabled = true;
            }
            "medium" => {
                self.perf_preset = "medium".to_string();
                self.tab_cache_mode = "medium".to_string();
                self.efficiency_mode = true;
                self.auto_trim_ram = false;
                self.tab_sleep_minutes = 30;
                self.enforce_perf = false;
                self.reduce_animations = false;
                self.chrome_extensions_enabled = true;
            }
            "high" => {
                self.perf_preset = "high".to_string();
                self.tab_cache_mode = "smooth".to_string();
                self.efficiency_mode = false;
                self.auto_trim_ram = false;
                self.tab_sleep_minutes = 0;
                self.enforce_perf = false;
                self.reduce_animations = false;
                self.chrome_extensions_enabled = true;
            }
            _ => {
                self.perf_preset = "custom".to_string();
            }
        }
    }

    pub fn tab_cache_limits(&self) -> TabCacheLimits {
        let is_mobile = cfg!(any(target_os = "android", target_os = "ios"));
        match Self::normalize_tab_cache_mode(&self.tab_cache_mode) {
            "minimal" => TabCacheLimits {
                max_cached_normal: 1,
                hot_normal_count: 1,
            },
            "eco" => TabCacheLimits {
                max_cached_normal: 2,
                hot_normal_count: 1,
            },
            "medium" => TabCacheLimits {
                max_cached_normal: if is_mobile { 3 } else { 5 },
                hot_normal_count: 2,
            },
            "smooth" => TabCacheLimits {
                max_cached_normal: if is_mobile { 4 } else { 8 },
                hot_normal_count: 3,
            },
            _ => TabCacheLimits {
                max_cached_normal: if is_mobile { 2 } else { 3 },
                hot_normal_count: 1,
            },
        }
    }

    /// Returns an estimated `(min_mb, max_mb)` multi-process RAM footprint matching the UI calculator.
    pub fn estimate_ram_mb(&self) -> (u32, u32) {
        self.estimate_ram_mb_with_chrome_ext(0)
    }

    pub fn estimate_ram_mb_with_chrome_ext(&self, enabled_chrome_ext_count: usize) -> (u32, u32) {
        let limits = self.tab_cache_limits();
        let bg_slots = limits.max_cached_normal.saturating_sub(1) as f64;
        let base_min = if self.hw_accel { 105.0 } else { 90.0 };
        let base_max = if self.hw_accel { 145.0 } else { 125.0 };

        let per_tab_min = if self.efficiency_mode { 22.0 } else { 42.0 };
        let per_tab_max = if self.efficiency_mode { 36.0 } else { 68.0 };

        let mut ext_count = 0usize;
        for flag in [
            self.ext_side_panel,
            self.ext_reader_mode,
            self.ext_yt_ad_skipper,
            self.ext_gh_harmonizer,
            self.ext_media_booster,
        ] {
            if flag {
                ext_count += 1;
            }
        }
        let chrome_n = if self.chrome_extensions_enabled {
            enabled_chrome_ext_count as f64
        } else {
            0.0
        };
        let ext_overhead = (ext_count as f64) * 14.0;
        let ad_penalty = if self.adblock { 0.0 } else { 35.0 };
        let trim_bonus = if self.auto_trim_ram { 0.90 } else { 1.0 };
        let fx_bonus = if self.enforce_perf { 0.92 } else { 1.0 };

        let min_mb = ((base_min + bg_slots * per_tab_min + ext_overhead + ad_penalty)
            * trim_bonus
            * fx_bonus
            + chrome_n * 18.0)
            .round() as u32;
        let max_mb = ((base_max + bg_slots * per_tab_max + ext_overhead * 1.6 + ad_penalty * 1.8)
            * trim_bonus
            * fx_bonus
            + chrome_n * 32.0)
            .round() as u32;
        (min_mb, max_mb.max(min_mb + 20))
    }
    pub fn resolved_user_agent(&self) -> Option<String> {
        match self.user_agent_mode.as_str() {
            "desktop" => Some(DESKTOP_CHROME_UA.to_string()),
            "mobile" => Some(MOBILE_CHROME_UA.to_string()),
            "custom" => {
                let trimmed = self.custom_user_agent.trim();
                if trimmed.is_empty() {
                    None
                } else {
                    Some(trimmed.to_string())
                }
            }
            _ => None,
        }
    }

    pub fn config_path() -> PathBuf {
        synced_json_path("config.json")
    }

    pub fn load() -> Self {
        let path = Self::config_path();
        if path.exists() {
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(mut config) = serde_json::from_str::<AppConfig>(&content) {
                    config.sync_token =
                        super::vault::unprotect_secret_from_disk(&config.sync_token);
                    config.sync_vault_passphrase =
                        super::vault::unprotect_secret_from_disk(&config.sync_vault_passphrase);
                    if config.search_engines.is_empty() {
                        config.search_engines = default_search_engines();
                    }
                    if config.mode_profiles.is_empty() {
                        config.mode_profiles = default_mode_profiles();
                    }
                    if !config.default_zoom.is_finite() || config.default_zoom < 0.3 {
                        config.default_zoom = 1.0;
                    } else {
                        config.default_zoom = config.default_zoom.clamp(0.5, 2.5);
                    }
                    config.sanitize_perf_fields();
                    return config;
                }
            }
        }
        let default_config = Self::default();
        default_config.save();
        default_config
    }

    pub fn save(&self) {
        let mut on_disk = self.clone();
        on_disk.sync_token = super::vault::protect_secret_for_disk(&on_disk.sync_token);
        on_disk.sync_vault_passphrase =
            super::vault::protect_secret_for_disk(&on_disk.sync_vault_passphrase);
        if let Ok(json) = serde_json::to_string_pretty(&on_disk) {
            synced_json_save("config.json", &json);
        }
    }

    pub fn mtime() -> Option<SystemTime> {
        synced_json_mtime("config.json")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_mode_profiles_are_sane() {
        let p = default_mode_profiles();
        let ids: Vec<&str> = p.iter().map(|m| m.id.as_str()).collect();
        assert_eq!(ids, vec!["developer", "study", "media"]);
        assert!(p[0].auto_domains.iter().any(|d| d == "localhost"));
        assert!(p.iter().all(|m| !m.force_dark));
        assert!(p.iter().all(|m| m.theme.is_empty() && m.layout.is_empty()));
    }

    #[test]
    fn mode_profile_roundtrip_keeps_theme_and_layout() {
        let m = BrowserModeProfile {
            theme: "nord".to_string(),
            layout: "vertical".to_string(),
            ..BrowserModeProfile::default()
        };
        let json = serde_json::to_string(&m).unwrap();
        let back: BrowserModeProfile = serde_json::from_str(&json).unwrap();
        assert_eq!(back, m);
    }

    #[test]
    fn legacy_mode_profile_without_theme_layout_still_loads() {
        let back: BrowserModeProfile =
            serde_json::from_str(r#"{"id":"x","name_zh":"x","name_en":"x"}"#).unwrap();
        assert_eq!(back.id, "x");
        assert!(back.theme.is_empty() && back.layout.is_empty());
        assert!(back.dev_drawer_access);
    }

    #[test]
    fn app_config_mainstream_defaults_are_safe() {
        let mut cfg = AppConfig::default();
        assert!(!cfg.enforce_perf);
        assert!(cfg.https_first);
        assert!(cfg.confirm_window_close);
        assert_eq!(cfg.devtools_mode, "docked");
        assert_eq!(cfg.window_mode, "multi");
        assert_eq!(cfg.perf_preset, "low");
        assert!(cfg.efficiency_mode);
        assert!(cfg.auto_trim_ram);
        assert_eq!(cfg.tab_sleep_minutes, 15);
        assert!(cfg.hw_accel);
        assert!(cfg.chrome_extensions_enabled);
        assert!(cfg.is_multi_window());
        cfg.window_mode = "single".to_string();
        assert!(!cfg.is_multi_window());
        let (base_min, base_max) = cfg.estimate_ram_mb();
        let (with_ext_min, with_ext_max) = cfg.estimate_ram_mb_with_chrome_ext(2);
        assert!(with_ext_min > base_min && with_ext_max > base_max);
    }
    #[test]
    fn tab_cache_mode_normalization_and_limits() {
        let mut cfg = AppConfig::default();
        assert_eq!(cfg.tab_cache_mode, "balanced");
        let bal = cfg.tab_cache_limits();
        cfg.tab_cache_mode = "minimal".to_string();
        let min = cfg.tab_cache_limits();
        cfg.tab_cache_mode = "ECO".to_string();
        let eco = cfg.tab_cache_limits();
        cfg.tab_cache_mode = "medium".to_string();
        let med = cfg.tab_cache_limits();
        cfg.tab_cache_mode = "smooth".to_string();
        let smooth = cfg.tab_cache_limits();
        cfg.tab_cache_mode = "unknown".to_string();
        assert_eq!(cfg.tab_cache_limits(), bal);
        assert!(min.max_cached_normal <= eco.max_cached_normal);
        assert!(eco.max_cached_normal <= bal.max_cached_normal);
        assert!(bal.max_cached_normal <= med.max_cached_normal);
        assert!(med.max_cached_normal <= smooth.max_cached_normal);
    }

    #[test]
    fn perf_presets_scale_memory_cleanly() {
        let mut cfg = AppConfig::default();
        cfg.apply_perf_preset("ultra_low");
        let (u_min, u_max) = cfg.estimate_ram_mb();
        assert!(cfg.enforce_perf);
        assert_eq!(cfg.tab_cache_mode, "minimal");

        cfg.apply_perf_preset("low");
        let (l_min, l_max) = cfg.estimate_ram_mb();
        assert!(!cfg.enforce_perf);
        assert!(cfg.efficiency_mode);

        cfg.apply_perf_preset("medium");
        let (m_min, m_max) = cfg.estimate_ram_mb();

        cfg.apply_perf_preset("high");
        let (h_min, h_max) = cfg.estimate_ram_mb();
        assert!(!cfg.efficiency_mode);

        assert!(u_min < l_min && l_min < m_min && m_min < h_min);
        assert!(u_max < l_max && l_max < m_max && m_max < h_max);
    }

    #[test]
    fn sanitize_perf_fields_migrates_legacy_emoji_mode_icons() {
        let mut cfg = AppConfig::default();
        cfg.mode_profiles[0].icon = "\u{1F6E0}\u{FE0F}".to_string();
        cfg.mode_profiles[1].icon = "\u{1F4DA}".to_string();
        cfg.mode_profiles[2].icon = "\u{1F3AC}".to_string();
        cfg.mode_profiles.push(BrowserModeProfile {
            id: "custom_reading".to_string(),
            icon: "\u{2728}".to_string(),
            ..BrowserModeProfile::default()
        });
        cfg.sanitize_perf_fields();
        assert_eq!(cfg.mode_profiles[0].icon, "code");
        assert_eq!(cfg.mode_profiles[1].icon, "reader");
        assert_eq!(cfg.mode_profiles[2].icon, "media");
        assert_eq!(cfg.mode_profiles[3].icon, "spark");
    }

    #[test]
    fn devtools_mode_normalization_handles_variants() {
        assert_eq!(AppConfig::normalize_devtools_mode("window"), "window");
        assert_eq!(AppConfig::normalize_devtools_mode("WINDOW"), "window");
        assert_eq!(AppConfig::normalize_devtools_mode("docked"), "docked");
        assert_eq!(AppConfig::normalize_devtools_mode("drawer"), "drawer");
        assert_eq!(AppConfig::normalize_devtools_mode("unknown"), "docked");
    }

    #[test]
    fn onboarding_defaults_false_on_fresh_install_and_true_for_legacy_json() {
        let fresh = AppConfig::default();
        assert!(!fresh.onboarding_completed);

        let legacy: AppConfig = serde_json::from_str(r#"{"theme":"dark"}"#).unwrap();
        assert!(legacy.onboarding_completed);

        let explicit_false: AppConfig =
            serde_json::from_str(r#"{"onboarding_completed":false}"#).unwrap();
        assert!(!explicit_false.onboarding_completed);
    }

    #[test]
    fn custom_gestures_selection_actions_and_command_chains_roundtrip() {
        let mut cfg = AppConfig {
            theme_schedule_mode: "schedule".to_string(),
            theme_day_start: 8,
            theme_night_start: 20,
            ..Default::default()
        };
        cfg.gesture_bindings
            .insert("DR".to_string(), "boss_key".to_string());
        cfg.selection_actions.push(SelectionActionItem {
            id: "deepl".to_string(),
            label: "DeepL".to_string(),
            url_template: "https://www.deepl.com/translator#auto/zh/{selection}".to_string(),
        });
        cfg.hidden_context_menu_items.push("block_element".to_string());
        cfg.command_chains.push(CommandChainItem {
            id: "zen".to_string(),
            name: "Zen".to_string(),
            steps: vec!["toggle_reader".to_string(), "toggle_force_dark".to_string()],
            pinned_to_topbar: true,
        });
        cfg.web_panels.push(WebPanelItem {
            id: "wp1".to_string(),
            label: "DeepL".to_string(),
            url: "https://www.deepl.com".to_string(),
        });
        cfg.startup_mode = "urls".to_string();
        cfg.startup_urls = vec!["https://github.com".to_string()];
        let raw = serde_json::to_string(&cfg).unwrap();
        let parsed: AppConfig = serde_json::from_str(&raw).unwrap();
        assert_eq!(parsed.theme_schedule_mode, "schedule");
        assert_eq!(
            parsed.gesture_bindings.get("DR").map(String::as_str),
            Some("boss_key")
        );
        assert_eq!(parsed.selection_actions.len(), 1);
        assert_eq!(parsed.hidden_context_menu_items, vec!["block_element"]);
        assert_eq!(parsed.command_chains.len(), 1);
        assert_eq!(parsed.command_chains[0].steps.len(), 2);
        assert!(parsed.command_chains[0].pinned_to_topbar);
        assert_eq!(parsed.web_panels.len(), 1);
        assert_eq!(parsed.startup_mode, "urls");
        assert_eq!(parsed.startup_urls, vec!["https://github.com"]);
    }
}
