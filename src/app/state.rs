use std::time::{Duration, Instant, SystemTime};

use crate::adblock::{self, AdblockConfig};
use crate::chrome_ext::{self, ChromeExtensionEntry, HudChromeExtension};
use crate::config::{
    active_profile_id, data_dir_display, load_all_themes, load_profiles, now_unix_secs,
    themes_dir_display, themes_stamp, AppConfig, ComponentStyles, DownloadEntry, KeybindsConfig,
    PasswordVault, ProfileEntry, RuntimePayload, SitePermissionsStore, SiteRule, SiteRulesStore,
    ThemeColors, ThemePreset, UserData,
};

pub struct AppState {
    pub config: AppConfig,
    pub styles: ComponentStyles,
    pub themes: Vec<ThemePreset>,
    pub userdata: UserData,
    pub vault: PasswordVault,
    pub site_rules: Vec<SiteRule>,
    pub adblock: AdblockConfig,
    pub keybinds: KeybindsConfig,
    pub site_permissions: SitePermissionsStore,
    pub profiles: Vec<ProfileEntry>,
    pub active_profile_id: String,
    pub chrome_extensions: Vec<ChromeExtensionEntry>,
    pub boot_hw_accel: bool,
    pub boot_disable_bfcache: bool,
    pub boot_chrome_ext_enabled: bool,
    pub boot_proxy_mode: String,
    pub boot_proxy_server: String,
    pub boot_proxy_rules_mode: String,
    pub boot_proxy_rules_domains: Vec<String>,
    pub boot_enable_quic: bool,
    pub boot_parallel_downloads: bool,
    pub boot_cdp_port: u16,
    pub boot_doh_mode: String,
    pub boot_doh_custom_url: String,
    pub boot_webrtc_ip_policy: String,
    pub recent_downloads: Vec<DownloadEntry>,
    pub config_mtime: Option<SystemTime>,
    pub styles_mtime: Option<SystemTime>,
    pub shortcuts_mtime: Option<SystemTime>,
    pub rules_mtime: Option<SystemTime>,
    pub adblock_mtime: Option<SystemTime>,
    pub keybinds_mtime: Option<SystemTime>,
    pub permissions_mtime: Option<SystemTime>,
    pub themes_stamp: (usize, Option<SystemTime>),
    last_reload_check: Instant,
    pub auto_sync_boot_done: bool,
    pub last_auto_sync_at: Instant,
    pub sync_dirty_since: Option<Instant>,
    pub sync_in_flight: bool,
    pub adblock_sub_boot_checked: bool,
    pub shield_pin_unlocked_until: Option<Instant>,
}

impl AppState {
    pub fn load() -> Self {
        let config = AppConfig::load();
        adblock::sync_policy_from_config(&config);
        let styles = ComponentStyles::load();
        let themes = load_all_themes();
        let userdata = UserData::load();
        let vault = PasswordVault::load();
        let site_rules = SiteRulesStore::load();
        let adblock_cfg = AdblockConfig::load();
        adblock::sync_dynamic_lists(&adblock_cfg);
        let keybinds = KeybindsConfig::load();
        let site_permissions = SitePermissionsStore::load();
        let profiles = load_profiles();
        let active_profile = active_profile_id().to_string();
        let chrome_extensions = chrome_ext::load_registry();
        let boot_hw_accel = config.hw_accel;
        let boot_disable_bfcache = matches!(
            AppConfig::normalize_tab_cache_mode(&config.tab_cache_mode),
            "minimal" | "eco"
        );
        let boot_chrome_ext_enabled =
            cfg!(target_os = "windows") && config.chrome_extensions_enabled;
        let boot_proxy_mode = AppConfig::normalize_proxy_mode(&config.proxy_mode).to_string();
        let boot_proxy_server = AppConfig::sanitize_proxy_server(&config.proxy_server);
        let boot_proxy_rules_mode =
            AppConfig::normalize_proxy_rules_mode(&config.proxy_rules_mode).to_string();
        let boot_proxy_rules_domains =
            AppConfig::sanitize_proxy_domains(&config.proxy_rules_domains);
        let boot_enable_quic = config.enable_quic;
        let boot_parallel_downloads = config.parallel_downloads;
        let boot_doh_mode = AppConfig::normalize_doh_mode(&config.doh_mode).to_string();
        let boot_doh_custom_url = AppConfig::sanitize_doh_custom_url(&config.doh_custom_url);
        let boot_webrtc_ip_policy =
            AppConfig::normalize_webrtc_ip_policy(&config.webrtc_ip_policy).to_string();
        let boot_cdp_port = if cfg!(target_os = "windows") && config.devtools_mode == "docked" {
            super::devtools::allocate_local_cdp_port()
        } else {
            0
        };
        let recent_downloads = UserData::load_downloads();

        Self {
            config,
            styles,
            themes,
            userdata,
            vault,
            site_rules,
            adblock: adblock_cfg,
            keybinds,
            site_permissions,
            profiles,
            active_profile_id: active_profile,
            chrome_extensions,
            boot_hw_accel,
            boot_disable_bfcache,
            boot_chrome_ext_enabled,
            boot_proxy_mode,
            boot_proxy_server,
            boot_proxy_rules_mode,
            boot_proxy_rules_domains,
            boot_enable_quic,
            boot_parallel_downloads,
            boot_cdp_port,
            boot_doh_mode,
            boot_doh_custom_url,
            boot_webrtc_ip_policy,
            recent_downloads,
            config_mtime: AppConfig::mtime(),
            styles_mtime: ComponentStyles::mtime(),
            shortcuts_mtime: UserData::shortcuts_mtime(),
            rules_mtime: SiteRulesStore::mtime(),
            adblock_mtime: AdblockConfig::mtime(),
            keybinds_mtime: KeybindsConfig::mtime(),
            permissions_mtime: SitePermissionsStore::mtime(),
            themes_stamp: themes_stamp(),
            last_reload_check: Instant::now(),
            auto_sync_boot_done: false,
            last_auto_sync_at: Instant::now(),
            sync_dirty_since: None,
            sync_in_flight: false,
            adblock_sub_boot_checked: false,
            shield_pin_unlocked_until: None,
        }
    }

    pub fn is_shield_pin_set(&self) -> bool {
        !self.config.shield_pin_hash.trim().is_empty()
    }

    pub fn is_shield_pin_unlocked(&self) -> bool {
        self.shield_pin_unlocked_until
            .is_some_and(|until| Instant::now() < until)
    }

    /// True when a Shield PIN is configured and the 5-minute unlock session is NOT active.
    pub fn is_shield_pin_locked(&self) -> bool {
        self.is_shield_pin_set() && !self.is_shield_pin_unlocked()
    }

    pub fn unlock_shield_pin_for(&mut self, dur: Duration) {
        self.shield_pin_unlocked_until = Some(Instant::now() + dur);
    }

    pub fn lock_shield_pin_now(&mut self) {
        self.shield_pin_unlocked_until = None;
    }

    /// Upsert a download item with live progress metrics.
    /// Returns `Some(status)` only when a download starts or transitions to a terminal state,
    /// so progress ticks never spam toasts.
    #[allow(clippy::too_many_arguments)]
    pub fn record_download(
        &mut self,
        id: u64,
        name: String,
        status: String,
        bytes_received: u64,
        total_bytes: u64,
        speed_bps: u64,
        saved_path: Option<String>,
        url: Option<String>,
    ) -> Option<String> {
        let now = now_unix_secs();
        let pos_opt = if id != 0 {
            self.recent_downloads.iter().position(|d| d.id == id)
        } else {
            self.recent_downloads
                .iter()
                .position(|d| d.id == 0 && d.name == name && d.updated_at.abs_diff(now) <= 3)
        };
        let transition = if let Some(pos) = pos_opt {
            let status_changed = self.recent_downloads[pos].status != status;
            self.recent_downloads[pos].name = name;
            self.recent_downloads[pos].status = status.clone();
            self.recent_downloads[pos].updated_at = now;
            self.recent_downloads[pos].bytes_received = bytes_received;
            self.recent_downloads[pos].total_bytes = total_bytes;
            self.recent_downloads[pos].speed_bps = speed_bps;
            if let Some(p) = saved_path {
                if !p.is_empty() {
                    self.recent_downloads[pos].saved_path = p;
                }
            }
            if let Some(u) = url {
                if !u.is_empty() {
                    self.recent_downloads[pos].url = u;
                }
            }
            if status_changed && pos > 0 {
                let item = self.recent_downloads.remove(pos);
                self.recent_downloads.insert(0, item);
            }
            if status_changed {
                Some(status)
            } else {
                None
            }
        } else {
            self.recent_downloads.insert(
                0,
                DownloadEntry {
                    id,
                    name,
                    status: status.clone(),
                    updated_at: now,
                    bytes_received,
                    total_bytes,
                    speed_bps,
                    url: url.unwrap_or_default(),
                    saved_path: saved_path.unwrap_or_default(),
                },
            );
            if self.recent_downloads.len() > 200 {
                self.recent_downloads.truncate(200);
            }
            Some(status)
        };
        if transition.is_some() && !self.config.incognito {
            UserData::save_downloads(&self.recent_downloads);
        }
        transition
    }

    #[allow(clippy::too_many_arguments)]
    pub fn record_download_ephemeral(
        &mut self,
        id: u64,
        name: String,
        status: String,
        bytes_received: u64,
        total_bytes: u64,
        speed_bps: u64,
        saved_path: Option<String>,
        url: Option<String>,
        persist: bool,
    ) -> Option<String> {
        let prev_incog = self.config.incognito;
        if !persist {
            self.config.incognito = true;
        }
        let res = self.record_download(
            id,
            name,
            status,
            bytes_received,
            total_bytes,
            speed_bps,
            saved_path,
            url,
        );
        self.config.incognito = prev_incog;
        res
    }

    pub fn delete_download_entry(&mut self, id: u64, name: &str, updated_at: u64) -> bool {
        let before = self.recent_downloads.len();
        if id != 0 {
            self.recent_downloads.retain(|d| d.id != id);
        } else {
            let mut removed = false;
            self.recent_downloads.retain(|d| {
                if !removed && d.name == name && (updated_at == 0 || d.updated_at == updated_at) {
                    removed = true;
                    false
                } else {
                    true
                }
            });
        }
        let changed = self.recent_downloads.len() != before;
        if changed {
            UserData::save_downloads(&self.recent_downloads);
        }
        changed
    }

    pub fn clear_finished_downloads(&mut self) -> bool {
        let before = self.recent_downloads.len();
        self.recent_downloads
            .retain(|d| d.status == "downloading" || d.status == "paused");
        let changed = self.recent_downloads.len() != before;
        if changed {
            UserData::save_downloads(&self.recent_downloads);
        }
        changed
    }

    pub fn downloads_for_ui(&self) -> Vec<DownloadEntry> {
        self.recent_downloads
            .iter()
            .map(|d| {
                let mut cloned = d.clone();
                cloned.saved_path.clear();
                cloned
            })
            .collect()
    }

    pub fn resolve_download_path(&self, id: u64, filename: &str) -> Option<std::path::PathBuf> {
        let found = if id != 0 {
            self.recent_downloads.iter().find(|d| d.id == id)
        } else {
            None
        }
        .or_else(|| self.recent_downloads.iter().find(|d| d.name == filename));
        found.and_then(|d| {
            let p = d.saved_path.trim();
            if p.is_empty() {
                None
            } else {
                Some(std::path::PathBuf::from(p))
            }
        })
    }

    /// Current local hour (`0..24`) for scheduled day/night theme switching.
    fn local_hour_24() -> u8 {
        #[cfg(target_os = "windows")]
        {
            #[repr(C)]
            struct SystemTimeWin {
                w_year: u16,
                w_month: u16,
                w_day_of_week: u16,
                w_day: u16,
                w_hour: u16,
                w_minute: u16,
                w_second: u16,
                w_milliseconds: u16,
            }
            #[link(name = "kernel32")]
            extern "system" {
                fn GetLocalTime(lp_system_time: *mut SystemTimeWin);
            }
            let mut st = SystemTimeWin {
                w_year: 0,
                w_month: 0,
                w_day_of_week: 0,
                w_day: 0,
                w_hour: 12,
                w_minute: 0,
                w_second: 0,
                w_milliseconds: 0,
            };
            unsafe {
                GetLocalTime(&mut st);
            }
            (st.w_hour as u8).min(23)
        }
        #[cfg(not(target_os = "windows"))]
        {
            #[repr(C)]
            struct PosixTm {
                tm_sec: std::ffi::c_int,
                tm_min: std::ffi::c_int,
                tm_hour: std::ffi::c_int,
                tm_mday: std::ffi::c_int,
                tm_mon: std::ffi::c_int,
                tm_year: std::ffi::c_int,
                tm_wday: std::ffi::c_int,
                tm_yday: std::ffi::c_int,
                tm_isdst: std::ffi::c_int,
                tm_gmtoff: std::ffi::c_long,
                tm_zone: *const std::ffi::c_char,
            }
            extern "C" {
                fn localtime_r(timep: *const std::ffi::c_long, result: *mut PosixTm)
                    -> *mut PosixTm;
            }
            let secs = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs() as std::ffi::c_long)
                .unwrap_or(0);
            let mut tm = PosixTm {
                tm_sec: 0,
                tm_min: 0,
                tm_hour: ((secs / 3600) % 24) as std::ffi::c_int,
                tm_mday: 0,
                tm_mon: 0,
                tm_year: 0,
                tm_wday: 0,
                tm_yday: 0,
                tm_isdst: 0,
                tm_gmtoff: 0,
                tm_zone: std::ptr::null(),
            };
            unsafe {
                let _ = localtime_r(&secs, &mut tm);
            }
            (tm.tm_hour.clamp(0, 23)) as u8
        }
    }

    pub fn effective_theme_id_for_hour(&self, hour: u8) -> &str {
        match self.config.theme_schedule_mode.trim().to_ascii_lowercase().as_str() {
            "system" => {
                if super::os_integration::system_prefers_dark_mode() {
                    if self.config.theme_dark_id.trim().is_empty() {
                        "dark"
                    } else {
                        self.config.theme_dark_id.as_str()
                    }
                } else if self.config.theme_light_id.trim().is_empty() {
                    "light"
                } else {
                    self.config.theme_light_id.as_str()
                }
            }
            "schedule" => {
                let day_start = self.config.theme_day_start.min(23);
                let night_start = self.config.theme_night_start.min(23);
                let is_day = if day_start < night_start {
                    hour >= day_start && hour < night_start
                } else if day_start > night_start {
                    hour >= day_start || hour < night_start
                } else {
                    false
                };
                if is_day {
                    if self.config.theme_light_id.trim().is_empty() {
                        "light"
                    } else {
                        self.config.theme_light_id.as_str()
                    }
                } else if self.config.theme_dark_id.trim().is_empty() {
                    "dark"
                } else {
                    self.config.theme_dark_id.as_str()
                }
            }
            _ => &self.config.theme,
        }
    }

    pub fn resolve_active_theme_ref(&self) -> Option<&ThemeColors> {
        let target_id = self.effective_theme_id_for_hour(Self::local_hour_24());
        self.themes
            .iter()
            .find(|t| t.id.eq_ignore_ascii_case(target_id))
            .or_else(|| self.themes.iter().find(|t| t.id == "dark"))
            .or_else(|| self.themes.first())
            .map(|t| &t.colors)
    }

    pub fn resolve_active_theme(&self) -> ThemeColors {
        self.resolve_active_theme_ref().cloned().unwrap_or_default()
    }

    /// True if the effective UI background (respecting custom palette overrides) is dark.
    pub fn prefers_dark_color_scheme(&self) -> bool {
        if self.styles.colors.use_custom_colors {
            let custom_bg = self.styles.colors.bg.trim();
            if !custom_bg.is_empty() {
                return ThemeColors::is_dark_hex(custom_bg);
            }
        }
        self.resolve_active_theme_ref()
            .map(ThemeColors::is_dark)
            .unwrap_or(true)
    }

    fn default_theme_colors() -> &'static ThemeColors {
        static DEFAULT: std::sync::OnceLock<ThemeColors> = std::sync::OnceLock::new();
        DEFAULT.get_or_init(ThemeColors::default)
    }

    pub fn reload_if_changed(&mut self) -> bool {
        const RELOAD_THROTTLE: Duration = Duration::from_millis(1500);
        if self.last_reload_check.elapsed() < RELOAD_THROTTLE {
            return false;
        }
        self.last_reload_check = Instant::now();
        let cur_cfg_mtime = AppConfig::mtime();
        let cur_sty_mtime = ComponentStyles::mtime();
        let cur_sc_mtime = UserData::shortcuts_mtime();
        let cur_rules_mtime = SiteRulesStore::mtime();
        let cur_adb_mtime = AdblockConfig::mtime();
        let cur_kb_mtime = KeybindsConfig::mtime();
        let cur_perm_mtime = SitePermissionsStore::mtime();
        let cur_th_stamp = themes_stamp();
        let mut changed = false;

        if cur_cfg_mtime != self.config_mtime {
            self.config = AppConfig::load();
            adblock::sync_policy_from_config(&self.config);
            self.config_mtime = cur_cfg_mtime;
            changed = true;
        }
        if cur_sty_mtime != self.styles_mtime {
            self.styles = ComponentStyles::load();
            self.styles_mtime = cur_sty_mtime;
            changed = true;
        }
        if cur_sc_mtime != self.shortcuts_mtime {
            self.userdata.reload_shortcuts();
            self.shortcuts_mtime = cur_sc_mtime;
            changed = true;
        }
        if cur_rules_mtime != self.rules_mtime {
            self.site_rules = SiteRulesStore::load();
            self.rules_mtime = cur_rules_mtime;
            changed = true;
        }
        if cur_adb_mtime != self.adblock_mtime {
            self.adblock = AdblockConfig::load();
            adblock::sync_dynamic_lists(&self.adblock);
            self.adblock_mtime = cur_adb_mtime;
            changed = true;
        }
        if cur_kb_mtime != self.keybinds_mtime {
            self.keybinds = KeybindsConfig::load();
            self.keybinds_mtime = cur_kb_mtime;
            changed = true;
        }
        if cur_perm_mtime != self.permissions_mtime {
            self.site_permissions = SitePermissionsStore::load();
            self.permissions_mtime = cur_perm_mtime;
            changed = true;
        }
        if cur_th_stamp != self.themes_stamp {
            self.themes = load_all_themes();
            self.themes_stamp = cur_th_stamp;
            changed = true;
        }
        changed
    }

    pub fn force_reload(&mut self) {
        self.config = AppConfig::load();
        adblock::sync_policy_from_config(&self.config);
        self.styles = ComponentStyles::load();
        self.themes = load_all_themes();
        self.userdata = UserData::load();
        self.vault = PasswordVault::load();
        self.site_rules = SiteRulesStore::load();
        self.adblock = AdblockConfig::load();
        adblock::sync_dynamic_lists(&self.adblock);
        self.keybinds = KeybindsConfig::load();
        self.site_permissions = SitePermissionsStore::load();
        self.profiles = load_profiles();

        self.config_mtime = AppConfig::mtime();
        self.styles_mtime = ComponentStyles::mtime();
        self.shortcuts_mtime = UserData::shortcuts_mtime();
        self.rules_mtime = SiteRulesStore::mtime();
        self.adblock_mtime = AdblockConfig::mtime();
        self.keybinds_mtime = KeybindsConfig::mtime();
        self.permissions_mtime = SitePermissionsStore::mtime();
        self.themes_stamp = themes_stamp();
        self.last_reload_check = Instant::now();
    }

    pub fn payload(&self) -> RuntimePayload {
        let mut cfg = self.config.clone();
        cfg.shield_pin_hash.clear();
        RuntimePayload {
            config: cfg,
            styles: self.styles.clone(),
            active_theme: self.resolve_active_theme(),
            themes: self.themes.clone(),
            themes_dir: themes_dir_display(),
            styles_path: ComponentStyles::styles_path_display(),
            shortcuts_path: UserData::shortcuts_path_display(),
            rules_path: SiteRulesStore::path_display(),
            adblock_path: AdblockConfig::path_display(),
            keybinds_path: KeybindsConfig::path_display(),
            data_dir: data_dir_display(),
            bookmarks: self.userdata.bookmarks.clone(),
            history: self.userdata.history.clone(),
            recent_searches: self.userdata.recent_searches.clone(),
            shared_tabs: self.userdata.shared_tabs.clone(),
            reading_list: self.userdata.reading_list.clone(),
            notes: self.userdata.notes.clone(),
            web_apps: self.userdata.web_apps.clone(),
            site_rules: self.site_rules.clone(),
            adblock: self.adblock.clone(),
            keybinds: self.keybinds.clone(),
            blocked_ads: adblock::blocked_count(),
            workspaces: crate::tabs::TabManager::list_workspaces(),
            chrome_extensions: self.chrome_extensions.clone(),
            chrome_ext_engine_active: self.boot_chrome_ext_enabled,
            site_permissions: self.site_permissions.origins.clone(),
            profiles: self.profiles.clone(),
            active_profile_id: self.active_profile_id.clone(),
            app_version: env!("CARGO_PKG_VERSION").to_string(),
            vault_count: self.vault.entries.len(),
            shield_pin_set: self.is_shield_pin_set(),
            shield_pin_unlocked: self.is_shield_pin_unlocked(),
        }
    }

    /// Serialize the lightweight external-safe HUD payload directly from `&self`
    /// without cloning `themes`, `adblock`, or calling filesystem `canonicalize` paths.
    pub fn hud_json_with_overrides(
        &self,
        tabs: Option<&crate::tabs::TabState>,
        force_incognito: bool,
    ) -> Result<String, serde_json::Error> {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let enabled_rules: Vec<&SiteRule> = self.site_rules.iter().filter(|r| r.enabled).collect();
        let history_slice = &self.userdata.history[..self.userdata.history.len().min(25)];
        let searches_slice =
            &self.userdata.recent_searches[..self.userdata.recent_searches.len().min(20)];
        let chrome_extensions: Vec<HudChromeExtension> = self
            .chrome_extensions
            .iter()
            .map(HudChromeExtension::from)
            .collect();
        let mut safe_cfg = self.config.redacted_for_external();
        if force_incognito {
            safe_cfg.incognito = true;
        }
        let safe_dls = self.downloads_for_ui();
        let slim = crate::config::HudBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            keybinds: &self.keybinds,
            enabled_rules,
            bookmarks: &self.userdata.bookmarks,
            history: history_slice,
            recent_searches: searches_slice,
            tabs,
            mode_themes: crate::config::collect_mode_themes(&safe_cfg, &self.themes),
            downloads: &safe_dls[..safe_dls.len().min(30)],
            chrome_extensions,
            chrome_ext_engine_active: self.boot_chrome_ext_enabled,
            site_permissions: &self.site_permissions.origins,
            profiles: &self.profiles,
            active_profile_id: &self.active_profile_id,
            shared_tabs: &self.userdata.shared_tabs,
            reading_list: &self.userdata.reading_list,
            notes: &self.userdata.notes,
            web_apps: &self.userdata.web_apps,
            adblock_whitelist: &self.adblock.whitelisted_domains,
            site_blacklist: &self.adblock.site_blacklist,
        };
        serde_json::to_string(&slim)
    }

    pub fn hud_json_with_tabs(
        &self,
        tabs: Option<&crate::tabs::TabState>,
    ) -> Result<String, serde_json::Error> {
        self.hud_json_with_overrides(tabs, false)
    }

    pub fn hud_json(&self) -> Result<String, serde_json::Error> {
        self.hud_json_with_tabs(None)
    }

    /// Serialize minimal privacy-preserving boot JSON for Windows Dual-WebView content tabs
    /// (omits bookmarks, browsing history, downloads, and Chrome extension inventory).
    pub fn content_json_with_tabs(
        &self,
        tabs: Option<&crate::tabs::TabState>,
    ) -> Result<String, serde_json::Error> {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let enabled_rules: Vec<&SiteRule> = self.site_rules.iter().filter(|r| r.enabled).collect();
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::ContentBootPayload {
            config: &safe_cfg,
            active_theme,
            keybinds: &self.keybinds,
            enabled_rules,
            reader: &self.styles.reader,
            scrollbar_style: &self.styles.tokens.scrollbar_style,
            animation_speed: self.styles.tokens.animation_speed,
            adblock_whitelist: &self.adblock.whitelisted_domains,
            popup_allowed: &self.adblock.popup_allowed_domains,
            tabs,
        };
        serde_json::to_string(&slim)
    }

    /// Serialize only the fields consumed by `fynexo://newtab` (`config`, `styles`,
    /// `active_theme`, `bookmarks`, `history[..40]`, `blocked_ads`) safely for inline `<script>`.
    pub fn newtab_boot_json(&self) -> String {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let history_slice = &self.userdata.history[..self.userdata.history.len().min(40)];
        let searches_slice =
            &self.userdata.recent_searches[..self.userdata.recent_searches.len().min(20)];
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::NewTabBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            bookmarks: &self.userdata.bookmarks,
            history: history_slice,
            recent_searches: searches_slice,
            blocked_ads: adblock::blocked_count(),
        };
        crate::util::json_for_html_script(&slim)
    }

    /// Serialize full history & search logs for `fynexo://history`.
    pub fn history_boot_json(&self) -> String {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::HistoryBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            bookmarks: &self.userdata.bookmarks,
            history: &self.userdata.history,
            recent_searches: &self.userdata.recent_searches,
        };
        crate::util::json_for_html_script(&slim)
    }

    /// Serialize bookmarks manager boot JSON for `fynexo://bookmarks`.
    pub fn bookmarks_boot_json(&self) -> String {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::BookmarksBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            bookmarks: &self.userdata.bookmarks,
            reading_list: &self.userdata.reading_list,
        };
        crate::util::json_for_html_script(&slim)
    }

    /// Serialize downloads manager boot JSON for `fynexo://downloads`.
    pub fn downloads_boot_json(&self) -> String {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let safe_dls = self.downloads_for_ui();
        let dir = crate::config::resolved_downloads_dir(&self.config.downloads_dir)
            .to_string_lossy()
            .to_string();
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::DownloadsBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            downloads: &safe_dls,
            downloads_dir: dir,
        };
        crate::util::json_for_html_script(&slim)
    }

    /// Serialize notes manager boot JSON for `fynexo://notes`.
    pub fn notes_boot_json(&self) -> String {
        let active_theme = self
            .resolve_active_theme_ref()
            .unwrap_or_else(|| Self::default_theme_colors());
        let safe_cfg = self.config.redacted_for_external();
        let slim = crate::config::NotesBootPayload {
            config: &safe_cfg,
            styles: &self.styles,
            active_theme,
            notes: &self.userdata.notes,
        };
        crate::util::json_for_html_script(&slim)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reload_if_changed_throttles_rapid_consecutive_calls() {
        crate::util::isolate_data_dir();
        let mut st = AppState::load();
        assert!(!st.reload_if_changed());
        st.last_reload_check = Instant::now() - Duration::from_secs(5);
        assert!(!st.reload_if_changed());
        assert!(st.last_reload_check.elapsed() < Duration::from_millis(500));
    }

    #[test]
    fn record_download_tracks_transitions_without_progress_toast_spam() {
        crate::util::isolate_data_dir();
        let mut st = AppState::load();
        st.recent_downloads.clear();
        assert_eq!(
            st.record_download(1, "a.zip".into(), "downloading".into(), 0, 1000, 0, None, Some("https://example.com/a.zip".into())),
            Some("downloading".to_string())
        );
        assert_eq!(
            st.record_download(1, "a.zip".into(), "downloading".into(), 500, 1000, 250, None, None),
            None
        );
        assert_eq!(
            st.record_download(1, "a.zip".into(), "completed".into(), 1000, 1000, 0, Some("C:/a.zip".into()), None),
            Some("completed".to_string())
        );
        assert_eq!(st.recent_downloads.len(), 1);
        assert_eq!(st.recent_downloads[0].saved_path, "C:/a.zip");
        assert_eq!(st.recent_downloads[0].url, "https://example.com/a.zip");
    }

    #[test]
    fn effective_theme_id_respects_manual_and_day_night_schedule() {
        crate::util::isolate_data_dir();
        let mut st = AppState::load();
        st.config.theme = "nord".to_string();
        st.config.theme_light_id = "light".to_string();
        st.config.theme_dark_id = "oled".to_string();
        st.config.theme_day_start = 7;
        st.config.theme_night_start = 19;

        st.config.theme_schedule_mode = "manual".to_string();
        assert_eq!(st.effective_theme_id_for_hour(12), "nord");

        st.config.theme_schedule_mode = "schedule".to_string();
        assert_eq!(st.effective_theme_id_for_hour(12), "light");
        assert_eq!(st.effective_theme_id_for_hour(7), "light");
        assert_eq!(st.effective_theme_id_for_hour(19), "oled");
        assert_eq!(st.effective_theme_id_for_hour(3), "oled");
    }
}
