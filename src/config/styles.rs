use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::SystemTime;

use super::base::{
    display_path_preferring_local, synced_json_mtime, synced_json_path, synced_json_save,
};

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
    "deck".to_string()
}

fn default_bookmarks_bar() -> String {
    "always".to_string()
}

fn default_titlebar_height() -> String {
    "42px".to_string()
}

fn default_true() -> bool {
    true
}

fn default_vertical_width() -> String {
    "216px".to_string()
}

fn default_nt_bg_dim() -> u8 {
    45
}

pub fn default_toolbar_items() -> Vec<String> {
    vec![
        "vault".to_string(),
        "downloads".to_string(),
        "extensions".to_string(),
        "shield".to_string(),
        "sidepanel".to_string(),
        "split".to_string(),
    ]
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
    pub height: String,
    #[serde(default = "default_titlebar_height")]
    pub titlebar_height: String,
    #[serde(default = "default_vertical_width")]
    pub vertical_width: String,
    #[serde(default = "default_true")]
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
        Self {
            visible_on_desktop: true,
            visible_on_mobile: false,
            layout: "deck".to_string(),
            bookmarks_bar: "always".to_string(),
            height: "36px".to_string(),
            titlebar_height: "38px".to_string(),
            vertical_width: "216px".to_string(),
            show_copy_btn: true,
            show_star_btn: true,
            show_shield_btn: true,
            show_downloads_btn: true,
            toolbar_items: default_toolbar_items(),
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
    pub height: String,
    pub width: String,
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
        Self {
            height: "28px".to_string(),
            width: "204px".to_string(),
            min_width: "88px".to_string(),
            gap: "4px".to_string(),
            border_radius: "8px".to_string(),
            font_size: "12.5px".to_string(),
            show_indicator_dot: true,
            close_on_hover_only: true,
            custom_css: String::new(),
        }
    }
}

fn default_addr_mode() -> String {
    "inline".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct AddressBarStyles {
    #[serde(default = "default_addr_mode")]
    pub mode: String,
    pub position: String,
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
        Self {
            mode: "inline".to_string(),
            position: "center".to_string(),
            height: "29px".to_string(),
            width: "100%".to_string(),
            border_radius: "8px".to_string(),
            font_size: "12.5px".to_string(),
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
            auto_hide_on_scroll: false,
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
    #[serde(default = "default_true")]
    pub show_greeting: bool,
    pub show_shortcuts: bool,
    /// `0` = responsive auto-fit grid; `2..=6` = fixed column count on desktop
    pub shortcuts_columns: u8,
    pub show_history: bool,
    #[serde(default)]
    pub background_image: String,
    #[serde(default = "default_nt_bg_dim")]
    pub background_dim: u8,
    #[serde(default)]
    pub background_blur: u8,
    pub custom_css: String,
}

impl Default for NewtabStyles {
    fn default() -> Self {
        Self {
            title: "Fynexo".to_string(),
            subtitle: "Modular studio browser · Deeply customizable UI & workflows".to_string(),
            show_clock: true,
            use_24h_clock: true,
            show_greeting: true,
            show_shortcuts: true,
            shortcuts_columns: 0,
            show_history: true,
            background_image: String::new(),
            background_dim: default_nt_bg_dim(),
            background_blur: 0,
            custom_css: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ComponentStyles {
    pub colors: ColorStyles,
    pub topbar: TopbarStyles,
    pub tabs: TabStyles,
    pub address_bar: AddressBarStyles,
    pub search_modal: SearchModalStyles,
    pub mobile_bar: MobileBarStyles,
    pub tab_drawer: TabDrawerStyles,
    pub settings_page: SettingsPageStyles,
    pub newtab: NewtabStyles,
}

impl ComponentStyles {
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
                    // Upgrade untouched legacy attached-tab defaults to floating Firefox+Arc pill geometry.
                    if styles.tabs.custom_css.is_empty()
                        && styles.tabs.height == "36px"
                        && styles.tabs.gap == "0px"
                    {
                        styles.tabs = TabStyles::default();
                        migrated = true;
                    }
                    if styles.topbar.custom_css.is_empty()
                        && styles.topbar.height == "38px"
                        && styles.topbar.titlebar_height == "40px"
                    {
                        let layout = styles.topbar.layout.clone();
                        let bm = styles.topbar.bookmarks_bar.clone();
                        styles.topbar = TopbarStyles::default();
                        styles.topbar.layout = layout;
                        styles.topbar.bookmarks_bar = bm;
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
                                && styles.colors.panel.eq_ignore_ascii_case("#141720")))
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
        assert_eq!(loaded.colors.bg, "#0c0e13");
        assert_eq!(loaded.colors.panel, "#1c212d");
        assert_eq!(loaded.colors.surface, "#151923");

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
}
