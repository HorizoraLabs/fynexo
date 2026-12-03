use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::SystemTime;

use super::base::{
    display_path_preferring_local, synced_json_mtime, synced_json_path, synced_json_save,
};

fn default_kb_prev_tab() -> String {
    "Ctrl+Shift+Tab".to_string()
}
fn default_kb_reload() -> String {
    "Ctrl+R".to_string()
}
fn default_kb_go_back() -> String {
    "Alt+ArrowLeft".to_string()
}
fn default_kb_go_forward() -> String {
    "Alt+ArrowRight".to_string()
}
fn default_kb_toggle_side_panel() -> String {
    "Alt+S".to_string()
}
fn default_kb_pin_tab() -> String {
    "Alt+P".to_string()
}
fn default_kb_mute_tab() -> String {
    "Alt+M".to_string()
}
fn default_kb_devtools() -> String {
    "F12".to_string()
}
fn default_kb_dev_drawer() -> String {
    "Ctrl+Shift+J".to_string()
}
fn default_kb_new_window() -> String {
    "Ctrl+N".to_string()
}
fn default_kb_new_incognito_window() -> String {
    "Ctrl+Shift+N".to_string()
}
fn default_kb_boss_key() -> String {
    "Alt+Shift+H".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct KeybindsConfig {
    pub omnibox: String,
    pub new_tab: String,
    pub close_tab: String,
    pub reopen_closed_tab: String,
    pub next_tab: String,
    #[serde(default = "default_kb_prev_tab")]
    pub prev_tab: String,
    #[serde(default = "default_kb_reload")]
    pub reload: String,
    #[serde(default = "default_kb_go_back")]
    pub go_back: String,
    #[serde(default = "default_kb_go_forward")]
    pub go_forward: String,
    #[serde(default = "default_kb_toggle_side_panel")]
    pub toggle_side_panel: String,
    #[serde(default = "default_kb_pin_tab")]
    pub pin_tab: String,
    #[serde(default = "default_kb_mute_tab")]
    pub mute_tab: String,
    #[serde(default = "default_kb_devtools")]
    pub devtools: String,
    #[serde(default = "default_kb_dev_drawer")]
    pub dev_drawer: String,
    #[serde(default = "default_kb_new_window")]
    pub new_window: String,
    #[serde(default = "default_kb_new_incognito_window")]
    pub new_incognito_window: String,
    #[serde(default = "default_kb_boss_key")]
    pub boss_key: String,
    pub bookmark_page: String,
    pub find_in_page: String,
    pub reader_mode: String,
    pub force_dark: String,
    pub fullscreen: String,
    pub preferences: String,
    pub zoom_in: String,
    pub zoom_out: String,
    pub zoom_reset: String,
}

impl Default for KeybindsConfig {
    fn default() -> Self {
        Self {
            omnibox: "Ctrl+L".to_string(),
            new_tab: "Ctrl+T".to_string(),
            close_tab: "Ctrl+W".to_string(),
            reopen_closed_tab: "Ctrl+Shift+T".to_string(),
            next_tab: "Ctrl+Tab".to_string(),
            prev_tab: default_kb_prev_tab(),
            reload: default_kb_reload(),
            go_back: default_kb_go_back(),
            go_forward: default_kb_go_forward(),
            toggle_side_panel: default_kb_toggle_side_panel(),
            pin_tab: default_kb_pin_tab(),
            mute_tab: default_kb_mute_tab(),
            devtools: default_kb_devtools(),
            dev_drawer: default_kb_dev_drawer(),
            new_window: default_kb_new_window(),
            new_incognito_window: default_kb_new_incognito_window(),
            boss_key: default_kb_boss_key(),
            bookmark_page: "Ctrl+D".to_string(),
            find_in_page: "Ctrl+F".to_string(),
            reader_mode: "Alt+R".to_string(),
            force_dark: "Alt+Shift+D".to_string(),
            fullscreen: "F11".to_string(),
            preferences: "Ctrl+,".to_string(),
            zoom_in: "Ctrl+=".to_string(),
            zoom_out: "Ctrl+-".to_string(),
            zoom_reset: "Ctrl+0".to_string(),
        }
    }
}

impl KeybindsConfig {
    pub fn path() -> PathBuf {
        synced_json_path("keybinds.json")
    }

    pub fn path_display() -> String {
        display_path_preferring_local("keybinds.json")
    }

    pub fn mtime() -> Option<SystemTime> {
        synced_json_mtime("keybinds.json")
    }

    pub fn load() -> Self {
        let p = Self::path();
        if p.exists() {
            if let Ok(raw) = fs::read_to_string(&p) {
                if let Ok(kb) = serde_json::from_str::<KeybindsConfig>(&raw) {
                    return kb;
                }
            }
        }
        let def = Self::default();
        def.save();
        def
    }

    pub fn save(&self) {
        if let Ok(json) = serde_json::to_string_pretty(self) {
            synced_json_save("keybinds.json", &json);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keybinds_defaults_and_partial_deserialization_work() {
        let def = KeybindsConfig::default();
        assert_eq!(def.omnibox, "Ctrl+L");
        assert_eq!(def.new_incognito_window, "Ctrl+Shift+N");
        assert_eq!(def.preferences, "Ctrl+,");

        let partial: KeybindsConfig = serde_json::from_str(r#"{"omnibox":"Alt+Space"}"#).unwrap();
        assert_eq!(partial.omnibox, "Alt+Space");
        assert_eq!(partial.new_tab, "Ctrl+T");
        assert_eq!(partial.new_incognito_window, "Ctrl+Shift+N");
        assert_eq!(partial.boss_key, "Alt+Shift+H");
    }
}
