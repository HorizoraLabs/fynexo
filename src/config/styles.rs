use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::SystemTime;

use super::base::{
    display_path_preferring_local, synced_json_mtime, synced_json_path, synced_json_save,
};

const UI_DEFAULTS_JSON: &str = include_str!("../../ui/src/lib/defaults.json");
const CURRENT_STYLES_SCHEMA_VERSION: u32 = 5;

#[derive(Deserialize, Clone, Debug)]
pub struct UiTopbarDefaults {
    pub layout: String,
    pub bookmarks_bar: String,
    pub height: String,
    pub titlebar_height: String,
    pub vertical_width: String,
    pub vertical_side: String,
    pub dock_position: String,
    pub show_copy_btn: bool,
    pub show_star_btn: bool,
    pub show_shield_btn: bool,
    pub show_downloads_btn: bool,
    pub toolbar_items: Vec<String>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct UiTabDefaults {
    pub height: String,
    pub width: String,
    pub min_width: String,
    pub gap: String,
    pub border_radius: String,
    pub font_size: String,
    pub close_on_hover_only: bool,
}

#[derive(Deserialize, Clone, Debug)]
pub struct UiAddressBarDefaults {
    pub mode: String,
    pub position: String,
    pub height: String,
    pub border_radius: String,
    pub font_size: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct UiTokenDefaults {
    pub font_size_scale: f32,
    pub radius_scale: f32,
    pub window_controls_style: String,
    pub window_controls_position: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct UiDefaults {
    pub topbar: UiTopbarDefaults,
    pub tabs: UiTabDefaults,
    pub address_bar: UiAddressBarDefaults,
    pub tokens: UiTokenDefaults,
}

pub fn ui_defaults() -> &'static UiDefaults {
    static CACHE: OnceLock<UiDefaults> = OnceLock::new();
    CACHE.get_or_init(|| {
        serde_json::from_str(UI_DEFAULTS_JSON)
            .expect("ui/src/lib/defaults.json must be valid UiDefaults JSON")
    })
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct ColorStyles {
    pub use_custom_colors: bool,
    pub bg: String,
    pub panel: String,
    pub surface: String,
    pub elevated: String,
    pub border: String,
    pub border_hover: String,
    pub fg: String,
    pub secondary: String,
    pub muted: String,
    pub accent: String,
    pub accent_bg: String,
    pub hover: String,
    pub tab_active: String,
    pub tab_inactive: String,
}

impl Default for ColorStyles {
    fn default() -> Self {
        let c = super::themes::ThemeColors::default();
        Self {
            use_custom_colors: false,
            bg: c.bg,
            panel: c.panel,
            surface: c.surface,
            elevated: c.elevated,
            border: c.border,
            border_hover: c.border_hover,
            fg: c.fg,
            secondary: c.secondary,
            muted: c.muted,
            accent: c.accent,
            accent_bg: c.accent_bg,
            hover: c.hover,
            tab_active: c.tab_active,
            tab_inactive: c.tab_inactive,
        }
    }
}

fn default_topbar_layout() -> String {
    ui_defaults().topbar.layout.clone()
}

fn default_bookmarks_bar() -> String {
    ui_defaults().topbar.bookmarks_bar.clone()
}

fn default_true() -> bool {
    true
}

fn default_nt_bg_dim() -> u8 {
    45
}

fn default_scale_one() -> f32 {
    1.0
}

fn default_surface_opacity() -> u8 {
    100
}

fn default_win_controls_style() -> String {
    ui_defaults().tokens.window_controls_style.clone()
}

fn default_win_controls_pos() -> String {
    ui_defaults().tokens.window_controls_position.clone()
}

fn default_icon_style() -> String {
    "regular".to_string()
}

fn default_window_backdrop() -> String {
    "none".to_string()
}

fn default_vertical_side() -> String {
    ui_defaults().topbar.vertical_side.clone()
}

fn default_dock_position() -> String {
    ui_defaults().topbar.dock_position.clone()
}

fn default_nt_align() -> String {
    "center".to_string()
}

fn default_shortcut_icon_style() -> String {
    "favicon".to_string()
}

fn default_scrollbar_style() -> String {
    "default".to_string()
}

fn default_reader_theme() -> String {
    "auto".to_string()
}

fn default_reader_font_family() -> String {
    "sans".to_string()
}

fn default_reader_font_size() -> u8 {
    18
}

fn default_reader_line_height() -> f32 {
    1.75
}

fn default_reader_max_width() -> u16 {
    720
}

fn default_incognito_accent() -> String {
    "#8b5cf6".to_string()
}

/// Sanitize a CSS font-family string (strips control characters and CSS injection punctuation).
pub fn sanitize_ui_font_family(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '<' | '>' | '{' | '}' | ';'))
        .take(160)
        .collect();
    cleaned.trim().to_string()
}

/// Sanitize user CSS injected inside a `<style>` tag so it cannot break out of `<style>` or exceed 64 KB.
pub fn sanitize_user_css_block(raw: &str) -> String {
    let mut s = raw.replace('\0', "");
    // Prevent `</style` breakout in HTML templates (case-insensitive) in O(N)
    let lower = s.to_ascii_lowercase();
    if lower.contains("</style") {
        let mut out = String::with_capacity(s.len() + 32);
        let mut cursor = 0usize;
        while let Some(rel) = lower[cursor..].find("</style") {
            let idx = cursor + rel;
            out.push_str(&s[cursor..idx]);
            out.push_str("/* blocked */");
            cursor = idx + 7;
        }
        out.push_str(&s[cursor..]);
        s = out;
    }
    if s.len() > 65_536 {
        let mut end = 65_536;
        while end > 0 && !s.is_char_boundary(end) {
            end -= 1;
        }
        s.truncate(end);
    }
    s
}

/// Global user-customizable design tokens: typography, corner radii, glass translucency,
/// window controls appearance, InPrivate accent, and unrestricted `userChrome.css` / `userPages.css`.
/// Defaults remain neutral so built-in styles focus on clean layout structure.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct GlobalDesignTokens {
    pub font_sans: String,
    pub font_mono: String,
    #[serde(default = "default_scale_one")]
    pub font_size_scale: f32,
    #[serde(default = "default_scale_one")]
    pub radius_scale: f32,
    pub glass_blur: u8,
    #[serde(default = "default_surface_opacity")]
    pub surface_opacity: u8,
    #[serde(default = "default_win_controls_style")]
    pub window_controls_style: String,
    #[serde(default = "default_win_controls_pos")]
    pub window_controls_position: String,
    #[serde(default = "default_icon_style")]
    pub icon_style: String,
    #[serde(default = "default_window_backdrop")]
    pub window_backdrop: String,
    #[serde(default)]
    pub brand_name: String,
    #[serde(default = "default_incognito_accent")]
    pub incognito_accent: String,
    /// Global scrollbar style: `"default"` | `"thin"` | `"hidden"`.
    #[serde(default = "default_scrollbar_style")]
    pub scrollbar_style: String,
    /// UI animation speed multiplier (`0.0` instant .. `2.0` slow, `1.0` default).
    #[serde(default = "default_scale_one")]
    pub animation_speed: f32,
    /// Full unrestricted CSS injected at the end of the HUD Shadow DOM (equivalent to Firefox `userChrome.css`).
    pub chrome_css: String,
    /// Full unrestricted CSS injected into all `fynexo://` internal pages (Start Page, Settings, Bookmarks, History, Downloads).
    pub pages_css: String,
}

impl Default for GlobalDesignTokens {
    fn default() -> Self {
        Self {
            font_sans: String::new(),
            font_mono: String::new(),
            font_size_scale: 1.0,
            radius_scale: 1.0,
            glass_blur: 0,
            surface_opacity: 100,
            window_controls_style: default_win_controls_style(),
            window_controls_position: default_win_controls_pos(),
            icon_style: default_icon_style(),
            window_backdrop: default_window_backdrop(),
            brand_name: String::new(),
            incognito_accent: default_incognito_accent(),
            scrollbar_style: default_scrollbar_style(),
            animation_speed: 1.0,
            chrome_css: String::new(),
            pages_css: String::new(),
        }
    }
}

impl GlobalDesignTokens {
    pub fn sanitize(&mut self) {
        self.font_sans = sanitize_ui_font_family(&self.font_sans);
        self.font_mono = sanitize_ui_font_family(&self.font_mono);
        if !self.font_size_scale.is_finite() {
            self.font_size_scale = 1.0;
        }
        self.font_size_scale = (self.font_size_scale.clamp(0.85, 1.25) * 100.0).round() / 100.0;
        if !self.radius_scale.is_finite() {
            self.radius_scale = 1.0;
        }
        self.radius_scale = (self.radius_scale.clamp(0.0, 2.0) * 100.0).round() / 100.0;
        self.glass_blur = self.glass_blur.min(28);
        self.surface_opacity = self.surface_opacity.clamp(55, 100);
        self.window_controls_style = match self.window_controls_style.trim().to_ascii_lowercase().as_str() {
            "macos" | "mac" | "traffic" => "macos".to_string(),
            "minimal" | "clean" => "minimal".to_string(),
            _ => "windows".to_string(),
        };
        self.window_controls_position = match self.window_controls_position.trim().to_ascii_lowercase().as_str() {
            "left" => "left".to_string(),
            _ => "right".to_string(),
        };
        self.icon_style = match self.icon_style.trim().to_ascii_lowercase().as_str() {
            "thin" | "light" => "thin".to_string(),
            "bold" | "heavy" => "bold".to_string(),
            "rounded" | "soft" => "rounded".to_string(),
            _ => "regular".to_string(),
        };
        self.window_backdrop = match self.window_backdrop.trim().to_ascii_lowercase().as_str() {
            "mica" => "mica".to_string(),
            "acrylic" => "acrylic".to_string(),
            "tabbed" | "mica_alt" => "tabbed".to_string(),
            _ => "none".to_string(),
        };
        self.brand_name = self
            .brand_name
            .trim()
            .chars()
            .filter(|c| !c.is_control() && !matches!(c, '<' | '>'))
            .take(32)
            .collect();
        let acc = self.incognito_accent.trim();
        let valid_hex = acc.len() == 7
            && acc.starts_with('#')
            && acc[1..].chars().all(|c| c.is_ascii_hexdigit());
        if !valid_hex {
            self.incognito_accent = default_incognito_accent();
        } else {
            self.incognito_accent = acc.to_ascii_lowercase();
        }
        self.chrome_css = sanitize_user_css_block(&self.chrome_css);
        self.pages_css = sanitize_user_css_block(&self.pages_css);
        self.scrollbar_style = match self.scrollbar_style.trim().to_ascii_lowercase().as_str() {
            "thin" => "thin".to_string(),
            "hidden" | "none" => "hidden".to_string(),
            _ => "default".to_string(),
        };
        if !self.animation_speed.is_finite() {
            self.animation_speed = 1.0;
        }
        self.animation_speed = (self.animation_speed.clamp(0.0, 2.0) * 100.0).round() / 100.0;
    }
}

pub fn default_toolbar_items() -> Vec<String> {
    ui_defaults().topbar.toolbar_items.clone()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct TopbarStyles {
    pub visible_on_desktop: bool,
    pub visible_on_mobile: bool,
    #[serde(default = "default_topbar_layout")]
    pub layout: String,
    #[serde(default = "default_bookmarks_bar")]
    pub bookmarks_bar: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub height: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub titlebar_height: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub vertical_width: String,
    #[serde(default = "default_vertical_side")]
    pub vertical_side: String,
    #[serde(default)]
    pub vertical_auto_expand: bool,
    #[serde(default)]
    pub auto_hide: bool,
    #[serde(default = "default_dock_position")]
    pub dock_position: String,
    #[serde(default)]
    pub show_copy_btn: bool,
    #[serde(default = "default_true")]
    pub show_star_btn: bool,
    #[serde(default = "default_true")]
    pub show_shield_btn: bool,
    #[serde(default = "default_true")]
    pub show_downloads_btn: bool,
    #[serde(default = "default_toolbar_items")]
    pub toolbar_items: Vec<String>,
    pub padding_x: String,
    pub background: String,
    pub border_bottom: String,
    pub button_size: String,
    pub button_radius: String,
    pub custom_css: String,
}

impl Default for TopbarStyles {
    fn default() -> Self {
        let d = &ui_defaults().topbar;
        Self {
            visible_on_desktop: true,
            visible_on_mobile: false,
            layout: d.layout.clone(),
            bookmarks_bar: d.bookmarks_bar.clone(),
            height: String::new(),
            titlebar_height: String::new(),
            vertical_width: String::new(),
            vertical_side: d.vertical_side.clone(),
            vertical_auto_expand: false,
            auto_hide: false,
            dock_position: d.dock_position.clone(),
            show_copy_btn: d.show_copy_btn,
            show_star_btn: d.show_star_btn,
            show_shield_btn: d.show_shield_btn,
            show_downloads_btn: d.show_downloads_btn,
            toolbar_items: d.toolbar_items.clone(),
            padding_x: "8px".to_string(),
            background: "var(--fnx-panel)".to_string(),
            border_bottom: "1px solid var(--fnx-border)".to_string(),
            button_size: "28px".to_string(),
            button_radius: "7px".to_string(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct TabStyles {
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub height: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub width: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub min_width: String,
    pub gap: String,
    pub border_radius: String,
    pub font_size: String,
    pub show_indicator_dot: bool,
    pub close_on_hover_only: bool,
    pub custom_css: String,
}

impl Default for TabStyles {
    fn default() -> Self {
        let d = &ui_defaults().tabs;
        Self {
            height: String::new(),
            width: String::new(),
            min_width: String::new(),
            gap: d.gap.clone(),
            border_radius: d.border_radius.clone(),
            font_size: d.font_size.clone(),
            show_indicator_dot: true,
            close_on_hover_only: d.close_on_hover_only,
            custom_css: String::new(),
        }
    }
}

fn default_addr_mode() -> String {
    ui_defaults().address_bar.mode.clone()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct AddressBarStyles {
    #[serde(default = "default_addr_mode")]
    pub mode: String,
    pub position: String,
    /// Empty string = automatically follow `ui/src/lib/defaults.json`.
    pub height: String,
    pub width: String,
    pub border_radius: String,
    pub font_size: String,
    pub background: String,
    pub border: String,
    pub custom_css: String,
}

impl Default for AddressBarStyles {
    fn default() -> Self {
        let d = &ui_defaults().address_bar;
        Self {
            mode: d.mode.clone(),
            position: d.position.clone(),
            height: String::new(),
            width: "100%".to_string(),
            border_radius: d.border_radius.clone(),
            font_size: d.font_size.clone(),
            background: "var(--fnx-surface)".to_string(),
            border: "1px solid var(--fnx-border)".to_string(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct SearchModalStyles {
    pub width: String,
    pub top_offset: String,
    pub border_radius: String,
    pub input_font_size: String,
    pub backdrop_color: String,
    pub background: String,
    pub border: String,
    pub custom_css: String,
}

impl Default for SearchModalStyles {
    fn default() -> Self {
        Self {
            width: "580px".to_string(),
            top_offset: "58px".to_string(),
            border_radius: "12px".to_string(),
            input_font_size: "14.5px".to_string(),
            backdrop_color: "rgba(0, 0, 0, 0.56)".to_string(),
            background: "var(--fnx-panel)".to_string(),
            border: "1px solid var(--fnx-border-hover)".to_string(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct MobileBarStyles {
    pub visible: bool,
    pub position: String,
    pub height: String,
    pub padding_x: String,
    pub background: String,
    pub border: String,
    pub pill_height: String,
    pub pill_radius: String,
    pub button_size: String,
    pub auto_hide_on_keyboard: bool,
    pub auto_hide_on_scroll: bool,
    pub custom_css: String,
}

impl Default for MobileBarStyles {
    fn default() -> Self {
        Self {
            visible: true,
            position: "bottom".to_string(),
            height: "54px".to_string(),
            padding_x: "8px".to_string(),
            background: "var(--fnx-panel)".to_string(),
            border: "1px solid var(--fnx-border)".to_string(),
            pill_height: "38px".to_string(),
            pill_radius: "11px".to_string(),
            button_size: "38px".to_string(),
            auto_hide_on_keyboard: true,
            auto_hide_on_scroll: true,
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct TabDrawerStyles {
    pub max_height: String,
    pub border_radius: String,
    pub card_radius: String,
    pub card_padding: String,
    pub custom_css: String,
}

impl Default for TabDrawerStyles {
    fn default() -> Self {
        Self {
            max_height: "80vh".to_string(),
            border_radius: "16px".to_string(),
            card_radius: "10px".to_string(),
            card_padding: "11px 13px".to_string(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct SettingsPageStyles {
    pub full_width: bool,
    pub sidebar_width: String,
    pub content_padding: String,
    pub card_radius: String,
    pub custom_css: String,
}

impl Default for SettingsPageStyles {
    fn default() -> Self {
        Self {
            full_width: true,
            sidebar_width: "244px".to_string(),
            content_padding: "32px 40px".to_string(),
            card_radius: "10px".to_string(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct NewtabStyles {
    pub title: String,
    pub subtitle: String,
    pub show_clock: bool,
    pub use_24h_clock: bool,
    #[serde(default)]
    pub show_greeting: bool,
    pub show_shortcuts: bool,
    /// `0` = responsive auto-fit grid; `2..=6` = fixed column count on desktop
    pub shortcuts_columns: u8,
    pub show_history: bool,
    #[serde(default)]
    pub show_bangs: bool,
    #[serde(default)]
    pub background_image: String,
    #[serde(default = "default_nt_bg_dim")]
    pub background_dim: u8,
    #[serde(default)]
    pub background_blur: u8,
    #[serde(default)]
    pub show_notes_widget: bool,
    #[serde(default)]
    pub show_pomodoro_widget: bool,
    #[serde(default)]
    pub show_stats_widget: bool,
    #[serde(default)]
    pub notes_text: String,
    #[serde(default = "default_nt_align")]
    pub content_align: String,
    #[serde(default = "default_shortcut_icon_style")]
    pub shortcut_icon_style: String,
    pub custom_css: String,
}

impl Default for NewtabStyles {
    fn default() -> Self {
        Self {
            title: "Fynexo".to_string(),
            subtitle: "Modular studio browser · Deeply customizable UI & workflows".to_string(),
            show_clock: false,
            use_24h_clock: true,
            show_greeting: false,
            show_shortcuts: true,
            shortcuts_columns: 0,
            show_history: false,
            show_bangs: false,
            background_image: String::new(),
            background_dim: default_nt_bg_dim(),
            background_blur: 0,
            show_notes_widget: false,
            show_pomodoro_widget: false,
            show_stats_widget: false,
            notes_text: String::new(),
            content_align: default_nt_align(),
            shortcut_icon_style: default_shortcut_icon_style(),
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct ReaderStyles {
    #[serde(default = "default_reader_theme")]
    pub theme: String,
    #[serde(default = "default_reader_font_family")]
    pub font_family: String,
    #[serde(default = "default_reader_font_size")]
    pub font_size: u8,
    #[serde(default = "default_reader_line_height")]
    pub line_height: f32,
    #[serde(default = "default_reader_max_width")]
    pub max_width: u16,
}

impl Default for ReaderStyles {
    fn default() -> Self {
        Self {
            theme: default_reader_theme(),
            font_family: default_reader_font_family(),
            font_size: default_reader_font_size(),
            line_height: default_reader_line_height(),
            max_width: default_reader_max_width(),
        }
    }
}

impl ReaderStyles {
    pub fn sanitize(&mut self) {
        self.theme = match self.theme.trim().to_ascii_lowercase().as_str() {
            "paper" | "light" => "paper".to_string(),
            "sepia" | "warm" => "sepia".to_string(),
            "dark" | "slate" => "dark".to_string(),
            _ => "auto".to_string(),
        };
        self.font_family = sanitize_ui_font_family(&self.font_family);
        if self.font_family.is_empty() {
            self.font_family = default_reader_font_family();
        }
        self.font_size = self.font_size.clamp(14, 28);
        if !self.line_height.is_finite() {
            self.line_height = default_reader_line_height();
        }
        self.line_height = (self.line_height.clamp(1.35, 2.3) * 100.0).round() / 100.0;
        self.max_width = self.max_width.clamp(520, 1040);
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct ComponentStyles {
    #[serde(default)]
    pub schema_version: u32,
    pub tokens: GlobalDesignTokens,
    pub colors: ColorStyles,
    pub topbar: TopbarStyles,
    pub tabs: TabStyles,
    pub address_bar: AddressBarStyles,
    pub search_modal: SearchModalStyles,
    pub mobile_bar: MobileBarStyles,
    pub tab_drawer: TabDrawerStyles,
    pub settings_page: SettingsPageStyles,
    pub newtab: NewtabStyles,
    pub reader: ReaderStyles,
}

impl Default for ComponentStyles {
    fn default() -> Self {
        Self {
            schema_version: CURRENT_STYLES_SCHEMA_VERSION,
            tokens: GlobalDesignTokens::default(),
            colors: ColorStyles::default(),
            topbar: TopbarStyles::default(),
            tabs: TabStyles::default(),
            address_bar: AddressBarStyles::default(),
            search_modal: SearchModalStyles::default(),
            mobile_bar: MobileBarStyles::default(),
            tab_drawer: TabDrawerStyles::default(),
            settings_page: SettingsPageStyles::default(),
            newtab: NewtabStyles::default(),
            reader: ReaderStyles::default(),
        }
    }
}

impl ComponentStyles {
    pub fn sanitize(&mut self) {
        self.tokens.sanitize();
        self.topbar.vertical_side = if self.topbar.vertical_side.trim().eq_ignore_ascii_case("right") {
            "right".to_string()
        } else {
            "left".to_string()
        };
        self.topbar.dock_position = if self.topbar.dock_position.trim().eq_ignore_ascii_case("bottom") {
            "bottom".to_string()
        } else {
            "top".to_string()
        };
        self.newtab.content_align = match self.newtab.content_align.trim().to_ascii_lowercase().as_str() {
            "top" => "top".to_string(),
            "bottom" => "bottom".to_string(),
            _ => "center".to_string(),
        };
        self.newtab.shortcut_icon_style = match self.newtab.shortcut_icon_style.trim().to_ascii_lowercase().as_str() {
            "monogram" => "monogram".to_string(),
            "minimal" => "minimal".to_string(),
            _ => "favicon".to_string(),
        };
        self.reader.sanitize();
        if self.newtab.notes_text.len() > 8192 {
            let mut end = 8192;
            while end > 0 && !self.newtab.notes_text.is_char_boundary(end) {
                end -= 1;
            }
            self.newtab.notes_text.truncate(end);
        }
        self.topbar.custom_css = sanitize_user_css_block(&self.topbar.custom_css);
        self.tabs.custom_css = sanitize_user_css_block(&self.tabs.custom_css);
        self.address_bar.custom_css = sanitize_user_css_block(&self.address_bar.custom_css);
        self.search_modal.custom_css = sanitize_user_css_block(&self.search_modal.custom_css);
        self.mobile_bar.custom_css = sanitize_user_css_block(&self.mobile_bar.custom_css);
        self.tab_drawer.custom_css = sanitize_user_css_block(&self.tab_drawer.custom_css);
        self.settings_page.custom_css = sanitize_user_css_block(&self.settings_page.custom_css);
        self.newtab.custom_css = sanitize_user_css_block(&self.newtab.custom_css);
    }
    pub fn styles_path() -> PathBuf {
        synced_json_path("styles.json")
    }

    pub fn styles_path_display() -> String {
        display_path_preferring_local("styles.json")
    }

    pub fn load() -> Self {
        let path = Self::styles_path();
        if path.exists() {
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(mut styles) = serde_json::from_str::<ComponentStyles>(&content) {
                    let mut migrated = false;
                    // One-time v2 migration: convert untouched legacy default dimension strings to ""
                    // so they automatically track `ui/src/lib/defaults.json` on future edits.
                    if styles.schema_version < 2 {
                        if styles.topbar.custom_css.is_empty() {
                            if matches!(
                                styles.topbar.titlebar_height.as_str(),
                                "44px" | "42px" | "40px" | "38px" | "36px"
                            ) {
                                styles.topbar.titlebar_height.clear();
                            }
                            if matches!(
                                styles.topbar.height.as_str(),
                                "44px" | "42px" | "40px" | "38px"
                            ) {
                                styles.topbar.height.clear();
                            }
                            if matches!(styles.topbar.vertical_width.as_str(), "216px" | "220px") {
                                styles.topbar.vertical_width.clear();
                            }
                        }
                        if styles.tabs.custom_css.is_empty() {
                            if styles.tabs.height == "36px" && styles.tabs.gap == "0px" {
                                styles.tabs = TabStyles::default();
                            } else {
                                if matches!(styles.tabs.height.as_str(), "30px" | "32px") {
                                    styles.tabs.height.clear();
                                }
                                if matches!(styles.tabs.width.as_str(), "200px" | "204px") {
                                    styles.tabs.width.clear();
                                }
                                if matches!(styles.tabs.min_width.as_str(), "84px" | "88px") {
                                    styles.tabs.min_width.clear();
                                }
                            }
                        }
                        if styles.address_bar.custom_css.is_empty()
                            && matches!(
                                styles.address_bar.height.as_str(),
                                "28px" | "29px" | "30px"
                            )
                        {
                            styles.address_bar.height.clear();
                        }
                        migrated = true;
                    }
                    // One-time v3 migration: adopt minimalist Start Page defaults for untouched v2 configs.
                    if styles.schema_version < 3 {
                        if styles.newtab.custom_css.is_empty()
                            && styles.newtab.show_clock
                            && styles.newtab.show_greeting
                            && styles.newtab.show_history
                        {
                            styles.newtab.show_clock = false;
                            styles.newtab.show_greeting = false;
                            styles.newtab.show_history = false;
                        }
                        migrated = true;
                    }
                    // One-time v4 migration: adopt single-row minimal chrome default.
                    if styles.schema_version < 4 {
                        if styles.topbar.custom_css.is_empty() && styles.topbar.layout == "deck" {
                            styles.topbar.layout = "single".to_string();
                        }
                        migrated = true;
                    }
                    // One-time v5 migration: bookmarks moved into the top-left Fynexo dropdown,
                    // so hide the legacy horizontal bookmarks bar once on upgrade (re-enable anytime).
                    if styles.schema_version < CURRENT_STYLES_SCHEMA_VERSION {
                        if styles.topbar.custom_css.is_empty()
                            && matches!(styles.topbar.bookmarks_bar.as_str(), "always" | "newtab")
                        {
                            styles.topbar.bookmarks_bar = "hidden".to_string();
                        }
                        styles.schema_version = CURRENT_STYLES_SCHEMA_VERSION;
                        migrated = true;
                    }
                    if styles.address_bar.custom_css.is_empty()
                        && (styles.address_bar.background == "var(--fnx-bg)"
                            || styles.address_bar.width == "340px")
                    {
                        styles.address_bar = AddressBarStyles::default();
                        migrated = true;
                    }
                    if !styles.colors.use_custom_colors
                        && ((styles.colors.bg.eq_ignore_ascii_case("#19191c")
                            && styles.colors.panel.eq_ignore_ascii_case("#29292e"))
                            || (styles.colors.bg.eq_ignore_ascii_case("#0b0c10")
                                && styles.colors.panel.eq_ignore_ascii_case("#12141c"))
                            || (styles.colors.bg.eq_ignore_ascii_case("#0d0f14")
                                && styles.colors.panel.eq_ignore_ascii_case("#141720"))
                            || (styles.colors.bg.eq_ignore_ascii_case("#0c0e13")
                                && styles.colors.panel.eq_ignore_ascii_case("#1c212d"))
                            || (styles.colors.bg.eq_ignore_ascii_case("#111318")
                                && styles.colors.panel.eq_ignore_ascii_case("#1f232d")))
                    {
                        styles.colors = ColorStyles::default();
                        migrated = true;
                    }
                    if styles.newtab.subtitle == "Single-WebView studio browser · Zero-FX compositing" {
                        styles.newtab.subtitle = NewtabStyles::default().subtitle;
                        migrated = true;
                    }
                    if migrated {
                        styles.save();
                    }
                    styles.sanitize();
                    return styles;
                }
            }
        }
        let default_styles = Self::default();
        default_styles.save();
        default_styles
    }

    pub fn save(&self) {
        if let Ok(json) = serde_json::to_string_pretty(self) {
            synced_json_save("styles.json", &json);
        }
    }

    pub fn mtime() -> Option<SystemTime> {
        synced_json_mtime("styles.json")
    }
}

/// Directory storing user-supplied local font files (`*.woff2`, `*.ttf`, `*.otf`).
pub fn user_fonts_dir() -> PathBuf {
    let dir = super::base::data_dir().join("fonts");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn is_safe_font_filename(name: &str) -> bool {
    if name.is_empty() || name.len() > 96 || name.contains("..") || name.contains('/') || name.contains('\\') {
        return false;
    }
    let lower = name.to_ascii_lowercase();
    let valid_ext = lower.ends_with(".woff2") || lower.ends_with(".ttf") || lower.ends_with(".otf");
    valid_ext
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | ' '))
}

/// Lists `(font_family_name, filename)` pairs from `<data_dir>/fonts/` (and dev `./fonts/`).
pub fn list_user_fonts() -> Vec<(String, String)> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    let mut scan_dir = |dir: &std::path::Path| {
        if out.len() >= 32 {
            return;
        }
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if !p.is_file() {
                    continue;
                }
                let Some(fname) = p.file_name().and_then(|s| s.to_str()) else {
                    continue;
                };
                if !is_safe_font_filename(fname) {
                    continue;
                }
                if let Ok(meta) = p.metadata() {
                    if meta.len() == 0 || meta.len() > 16 * 1024 * 1024 {
                        continue;
                    }
                }
                let key = fname.to_ascii_lowercase();
                if seen.insert(key) {
                    let family = p
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("CustomFont")
                        .replace(['_', '-'], " ")
                        .trim()
                        .to_string();
                    if !family.is_empty() {
                        out.push((family, fname.to_string()));
                    }
                }
                if out.len() >= 32 {
                    break;
                }
            }
        }
    };
    scan_dir(&user_fonts_dir());
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let local = PathBuf::from("fonts");
        if local.is_dir() {
            scan_dir(&local);
        }
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

pub fn read_user_font_bytes(filename: &str) -> Option<(Vec<u8>, &'static str)> {
    if !is_safe_font_filename(filename) {
        return None;
    }
    let lower = filename.to_ascii_lowercase();
    let mime = if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".ttf") {
        "font/ttf"
    } else if lower.ends_with(".otf") {
        "font/otf"
    } else {
        return None;
    };
    const MAX_FONT_BYTES: u64 = 16 * 1024 * 1024;
    let try_read_bounded = |p: &PathBuf| -> Option<Vec<u8>> {
        let meta = fs::metadata(p).ok()?;
        if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_FONT_BYTES {
            return None;
        }
        let bytes = fs::read(p).ok()?;
        if !bytes.is_empty() && (bytes.len() as u64) <= MAX_FONT_BYTES {
            Some(bytes)
        } else {
            None
        }
    };
    let primary = user_fonts_dir().join(filename);
    if let Some(bytes) = try_read_bounded(&primary) {
        return Some((bytes, mime));
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let local = PathBuf::from("fonts").join(filename);
        if let Some(bytes) = try_read_bounded(&local) {
            return Some((bytes, mime));
        }
    }
    None
}

pub fn build_user_fonts_css() -> String {
    let fonts = list_user_fonts();
    if fonts.is_empty() {
        return String::new();
    }
    let mut css = String::new();
    for (family, fname) in fonts {
        let lower = fname.to_ascii_lowercase();
        let fmt = if lower.ends_with(".woff2") {
            "woff2"
        } else if lower.ends_with(".ttf") {
            "truetype"
        } else {
            "opentype"
        };
        let encoded_name = fname.replace(' ', "%20");
        let safe_family = family.replace(['"', '\\'], "");
        css.push_str(&format!(
            "@font-face{{font-family:\"{}\";src:url(\"/user-fonts/{}\") format(\"{}\");font-display:swap;}}\n",
            safe_family, encoded_name, fmt
        ));
    }
    css
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_styles_migrate_recessed_colors_while_preserving_custom_palette() {
        crate::util::isolate_data_dir();
        let legacy = serde_json::json!({
            "colors": {
                "use_custom_colors": false,
                "bg": "#0d0f14",
                "panel": "#141720",
                "surface": "#1b1f2b"
            }
        });
        fs::write(ComponentStyles::styles_path(), serde_json::to_string_pretty(&legacy).unwrap())
            .unwrap();
        let loaded = ComponentStyles::load();
        assert_eq!(loaded.colors.bg, "#0d0e12");
        assert_eq!(loaded.colors.panel, "#16181e");
        assert_eq!(loaded.colors.surface, "#12141a");

        let custom = serde_json::json!({
            "colors": {
                "use_custom_colors": true,
                "bg": "#0d0f14",
                "panel": "#141720",
                "surface": "#1b1f2b"
            }
        });
        fs::write(ComponentStyles::styles_path(), serde_json::to_string_pretty(&custom).unwrap())
            .unwrap();
        let loaded_custom = ComponentStyles::load();
        assert!(loaded_custom.colors.use_custom_colors);
        assert_eq!(loaded_custom.colors.bg, "#0d0f14");
    }

    #[test]
    fn global_design_tokens_sanitize_clamps_values_and_blocks_style_breakout() {
        let mut t = GlobalDesignTokens {
            font_sans: "'Inter', sans-serif; }</style><script>".to_string(),
            font_mono: "JetBrains Mono\n\r".to_string(),
            font_size_scale: 3.5,
            radius_scale: -1.0,
            glass_blur: 99,
            surface_opacity: 10,
            window_controls_style: "MACOS".to_string(),
            incognito_accent: "not-a-hex".to_string(),
            chrome_css: "body{color:red}</StYlE><script>alert(1)</script>".to_string(),
            pages_css: ".x{opacity:1}</style>".to_string(),
            ..GlobalDesignTokens::default()
        };
        t.sanitize();
        assert!(!t.font_sans.contains('<'));
        assert!(!t.font_sans.contains(';'));
        assert_eq!(t.font_mono, "JetBrains Mono");
        assert_eq!(t.font_size_scale, 1.25);
        assert_eq!(t.radius_scale, 0.0);
        assert_eq!(t.glass_blur, 28);
        assert_eq!(t.surface_opacity, 55);
        assert_eq!(t.window_controls_style, "macos");
        assert_eq!(t.incognito_accent, "#8b5cf6");
        assert!(!t.chrome_css.to_ascii_lowercase().contains("</style"));
        assert!(!t.pages_css.to_ascii_lowercase().contains("</style"));
    }

    #[test]
    fn user_font_filename_validator_blocks_traversal_and_unsafe_extensions() {
        assert!(is_safe_font_filename("LXGW-WenKai.woff2"));
        assert!(is_safe_font_filename("MiSans Regular.ttf"));
        assert!(is_safe_font_filename("Fira_Code.otf"));
        assert!(!is_safe_font_filename("../evil.woff2"));
        assert!(!is_safe_font_filename("sub/font.ttf"));
        assert!(!is_safe_font_filename("script.js"));
        assert!(!is_safe_font_filename(""));
    }

    #[test]
    fn reader_and_scrollbar_animation_tokens_sanitize_cleanly() {
        let mut st = ComponentStyles::default();
        st.tokens.scrollbar_style = "HIDDEN".to_string();
        st.tokens.animation_speed = 9.0;
        st.reader.theme = "SEPIA".to_string();
        st.reader.font_size = 99;
        st.reader.line_height = 0.2;
        st.reader.max_width = 9999;
        st.newtab.shortcut_icon_style = "MONOGRAM".to_string();
        st.sanitize();
        assert_eq!(st.tokens.scrollbar_style, "hidden");
        assert_eq!(st.tokens.animation_speed, 2.0);
        assert_eq!(st.reader.theme, "sepia");
        assert_eq!(st.reader.font_size, 28);
        assert_eq!(st.reader.line_height, 1.35);
        assert_eq!(st.reader.max_width, 1040);
        assert_eq!(st.newtab.shortcut_icon_style, "monogram");
    }
}
