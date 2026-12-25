use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use super::base::data_dir;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct ThemeColors {
    pub bg: String,
    pub panel: String,
    pub surface: String,
    pub elevated: String,
    #[serde(alias = "borderColor")]
    pub border: String,
    #[serde(alias = "borderHover")]
    pub border_hover: String,
    pub fg: String,
    pub secondary: String,
    pub muted: String,
    pub accent: String,
    #[serde(alias = "accentBg")]
    pub accent_bg: String,
    pub hover: String,
    #[serde(alias = "tabActive")]
    pub tab_active: String,
    #[serde(alias = "tabInactive")]
    pub tab_inactive: String,
}

impl ThemeColors {
    /// Returns true if the given hex color string is dark (luminance <= 145).
    pub fn is_dark_hex(hex: &str) -> bool {
        let s = hex.trim().trim_start_matches('#');
        if !s.is_ascii() {
            return true;
        }
        let (r, g, b) = if s.len() == 6 {
            let r = u8::from_str_radix(&s[0..2], 16).unwrap_or(12);
            let g = u8::from_str_radix(&s[2..4], 16).unwrap_or(14);
            let b = u8::from_str_radix(&s[4..6], 16).unwrap_or(19);
            (r as f32, g as f32, b as f32)
        } else if s.len() == 3 {
            let r = u8::from_str_radix(&s[0..1], 16).unwrap_or(1) * 17;
            let g = u8::from_str_radix(&s[1..2], 16).unwrap_or(1) * 17;
            let b = u8::from_str_radix(&s[2..3], 16).unwrap_or(1) * 17;
            (r as f32, g as f32, b as f32)
        } else {
            return true;
        };
        (0.299 * r + 0.587 * g + 0.114 * b) <= 145.0
    }

    /// Returns true if this theme's background color is dark (luminance <= 145).
    pub fn is_dark(&self) -> bool {
        Self::is_dark_hex(&self.bg)
    }
}

impl Default for ThemeColors {
    fn default() -> Self {
        Self {
            bg: "#0d0e12".to_string(),
            panel: "#16181e".to_string(),
            surface: "#12141a".to_string(),
            elevated: "#1e2129".to_string(),
            border: "#242731".to_string(),
            border_hover: "#444651".to_string(),
            fg: "#eaecef".to_string(),
            secondary: "#b4b8c4".to_string(),
            muted: "#8a8f9e".to_string(),
            accent: "#5e6ad2".to_string(),
            accent_bg: "#1e234e".to_string(),
            hover: "#1b1e26".to_string(),
            tab_active: "#16181e".to_string(),
            tab_inactive: "transparent".to_string(),
        }
    }
}

/// Optional full-skin overrides bundled inside a `themes/*.json` pack.
/// Color-only themes leave `styles: None` so user layout and typography stay untouched.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ThemeStyleBundle {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tokens: Option<super::styles::GlobalDesignTokens>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub topbar: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tabs: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub address_bar: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub newtab: Option<serde_json::Value>,
}

fn merge_json_object(base: &mut serde_json::Value, patch: &serde_json::Value) {
    if let (Some(b), Some(p)) = (base.as_object_mut(), patch.as_object()) {
        for (k, v) in p {
            if let Some(existing) = b.get_mut(k) {
                if existing.is_object() && v.is_object() {
                    merge_json_object(existing, v);
                    continue;
                }
            }
            b.insert(k.clone(), v.clone());
        }
    }
}

impl ThemeStyleBundle {
    pub fn apply_to(&self, target: &mut super::styles::ComponentStyles) {
        if let Some(ref t) = self.tokens {
            target.tokens = t.clone();
        }
        if let Ok(mut target_val) = serde_json::to_value(&*target) {
            if let Some(obj) = target_val.as_object_mut() {
                for (key, patch_opt) in [
                    ("topbar", &self.topbar),
                    ("tabs", &self.tabs),
                    ("address_bar", &self.address_bar),
                    ("newtab", &self.newtab),
                ] {
                    if let Some(patch) = patch_opt {
                        if let Some(base_entry) = obj.get_mut(key) {
                            merge_json_object(base_entry, patch);
                        }
                    }
                }
            }
            if let Ok(merged) = serde_json::from_value::<super::styles::ComponentStyles>(target_val) {
                *target = merged;
            }
        }
        target.sanitize();
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct ThemePreset {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub author: String,
    #[serde(alias = "desc")]
    pub description: String,
    #[serde(default)]
    pub builtin: bool,
    pub colors: ThemeColors,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub styles: Option<ThemeStyleBundle>,
}

impl Default for ThemePreset {
    fn default() -> Self {
        Self {
            id: "dark".to_string(),
            name: "Obsidian".to_string(),
            author: "Fynexo".to_string(),
            description: "Graphite studio deck & luminous iris".to_string(),
            builtin: true,
            colors: ThemeColors::default(),
            styles: None,
        }
    }
}

pub fn builtin_theme_presets() -> Vec<ThemePreset> {
    vec![
        ThemePreset::default(),
        ThemePreset {
            id: "oled".to_string(),
            name: "Carbon".to_string(),
            author: "Fynexo".to_string(),
            description: "Deep pitch tray & matte carbon deck".to_string(),
            builtin: true,
            colors: ThemeColors {
                bg: "#09090b".to_string(),
                panel: "#1c1c20".to_string(),
                surface: "#141417".to_string(),
                elevated: "#28282e".to_string(),
                border: "#2e2e36".to_string(),
                border_hover: "#42424d".to_string(),
                fg: "#ededf0".to_string(),
                secondary: "#b8b8c2".to_string(),
                muted: "#898996".to_string(),
                accent: "#38bdf8".to_string(),
                accent_bg: "#142a38".to_string(),
                hover: "#25252b".to_string(),
                tab_active: "#1c1c20".to_string(),
                tab_inactive: "transparent".to_string(),
            },
            styles: None,
        },
        ThemePreset {
            id: "nord".to_string(),
            name: "Fjord".to_string(),
            author: "Fynexo".to_string(),
            description: "Arctic slate tray & soft nordic deck".to_string(),
            builtin: true,
            colors: ThemeColors {
                bg: "#1b1f27".to_string(),
                panel: "#2b303c".to_string(),
                surface: "#232832".to_string(),
                elevated: "#373e4d".to_string(),
                border: "#3b4252".to_string(),
                border_hover: "#4c566a".to_string(),
                fg: "#eceff4".to_string(),
                secondary: "#c8d0e0".to_string(),
                muted: "#96a0b4".to_string(),
                accent: "#88c0d0".to_string(),
                accent_bg: "#263642".to_string(),
                hover: "#343b49".to_string(),
                tab_active: "#2b303c".to_string(),
                tab_inactive: "transparent".to_string(),
            },
            styles: None,
        },
        ThemePreset {
            id: "light".to_string(),
            name: "Alabaster".to_string(),
            author: "Fynexo".to_string(),
            description: "Crisp cool stone tray & daylight paper".to_string(),
            builtin: true,
            colors: ThemeColors {
                bg: "#e4e6eb".to_string(),
                panel: "#f7f8fa".to_string(),
                surface: "#eef0f4".to_string(),
                elevated: "#ffffff".to_string(),
                border: "#d4d7df".to_string(),
                border_hover: "#b7bcc8".to_string(),
                fg: "#18181b".to_string(),
                secondary: "#444652".to_string(),
                muted: "#595c69".to_string(),
                accent: "#4f46e5".to_string(),
                accent_bg: "#e6e8ff".to_string(),
                hover: "#e9ebf0".to_string(),
                tab_active: "#f7f8fa".to_string(),
                tab_inactive: "transparent".to_string(),
            },
            styles: None,
        },
        ThemePreset {
            id: "sand".to_string(),
            name: "Sand".to_string(),
            author: "Fynexo".to_string(),
            description: "Warm parchment tray & low-glare cream deck".to_string(),
            builtin: true,
            colors: ThemeColors {
                bg: "#e4dfd5".to_string(),
                panel: "#f9f6f0".to_string(),
                surface: "#efeae1".to_string(),
                elevated: "#ffffff".to_string(),
                border: "#d5cec1".to_string(),
                border_hover: "#bdb4a3".to_string(),
                fg: "#1f1b16".to_string(),
                secondary: "#4b4338".to_string(),
                muted: "#5f5649".to_string(),
                accent: "#b45309".to_string(),
                accent_bg: "#f5e6d3".to_string(),
                hover: "#ece6db".to_string(),
                tab_active: "#f9f6f0".to_string(),
                tab_inactive: "transparent".to_string(),
            },
            styles: None,
        },
    ]
}

pub fn sanitize_theme_id(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for c in raw.trim().chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
        } else if (c == '-' || c == '_' || c == ' ') && !out.ends_with('-') {
            out.push('-');
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "custom-theme".to_string()
    } else {
        trimmed
    }
}

impl ThemePreset {
    /// Parses either standard nested `{ id, name, colors: { ... } }` OR flat `{ name, bg, panel, accent, ... }`.
    pub fn parse_flexible(raw_json: &str, fallback_stem: Option<&str>) -> Result<Self, String> {
        let val: serde_json::Value =
            serde_json::from_str(raw_json).map_err(|e| format!("Invalid theme JSON: {}", e))?;
        let obj = val
            .as_object()
            .ok_or_else(|| "Theme JSON must be a JSON object".to_string())?;

        let colors: ThemeColors = if let Some(colors_val) = obj.get("colors") {
            serde_json::from_value(colors_val.clone())
                .map_err(|e| format!("Invalid colors field: {}", e))?
        } else {
            serde_json::from_value(val.clone())
                .map_err(|e| format!("Invalid flat theme colors: {}", e))?
        };

        let raw_name = obj
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();
        let raw_id = obj
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();

        let id = if !raw_id.is_empty() {
            sanitize_theme_id(raw_id)
        } else if let Some(stem) = fallback_stem {
            sanitize_theme_id(stem)
        } else if !raw_name.is_empty() {
            sanitize_theme_id(raw_name)
        } else {
            "custom-theme".to_string()
        };

        let name = if !raw_name.is_empty() {
            raw_name.to_string()
        } else {
            let mut chars = id.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                None => "Custom Theme".to_string(),
            }
        };

        let author = obj
            .get("author")
            .and_then(|v| v.as_str())
            .unwrap_or("Custom")
            .trim()
            .to_string();

        let description = obj
            .get("description")
            .or_else(|| obj.get("desc"))
            .and_then(|v| v.as_str())
            .unwrap_or("Custom JSON palette")
            .trim()
            .to_string();

        let builtin = matches!(id.as_str(), "dark" | "light" | "oled" | "nord" | "matrix")
            && obj.get("builtin").and_then(|v| v.as_bool()).unwrap_or(false);

        let mut styles_bundle: Option<ThemeStyleBundle> = obj
            .get("styles")
            .and_then(|v| serde_json::from_value::<ThemeStyleBundle>(v.clone()).ok());
        if let Some(ref mut sb) = styles_bundle {
            if let Some(ref mut tok) = sb.tokens {
                tok.sanitize();
            }
        }

        Ok(ThemePreset {
            id,
            name,
            author,
            description,
            builtin,
            colors,
            styles: styles_bundle,
        })
    }
}

pub fn themes_dir() -> PathBuf {
    static THEMES_DIR: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    THEMES_DIR
        .get_or_init(|| {
            let dir = data_dir().join("themes");
            let _ = fs::create_dir_all(&dir);
            dir
        })
        .clone()
}

pub fn themes_dir_display() -> String {
    static DISPLAY_CACHE: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    DISPLAY_CACHE
        .get_or_init(|| {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                let local = PathBuf::from("themes");
                if local.is_dir() {
                    return fs::canonicalize(&local)
                        .unwrap_or(local)
                        .to_string_lossy()
                        .replace("\\\\?\\", "");
                }
            }
            let p = themes_dir();
            fs::canonicalize(&p)
                .unwrap_or(p)
                .to_string_lossy()
                .replace("\\\\?\\", "")
        })
        .clone()
}

fn sync_local_themes_to_formal(formal_dir: &Path) {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if crate::config::active_profile_id() != "default" {
            return;
        }
        let local_dir = PathBuf::from("themes");
        if local_dir.is_dir() {
            if let Ok(entries) = fs::read_dir(&local_dir) {
                for entry in entries.flatten() {
                    let p = entry.path();
                    if p.extension().and_then(|e| e.to_str()) == Some("json") {
                        if let Some(fname) = p.file_name() {
                            let dest = formal_dir.join(fname);
                            let local_mt = fs::metadata(&p).and_then(|m| m.modified()).ok();
                            let dest_mt = fs::metadata(&dest).and_then(|m| m.modified()).ok();
                            if dest_mt.is_none() || local_mt > dest_mt {
                                let _ = fs::copy(&p, &dest);
                            }
                        }
                    }
                }
            }
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = formal_dir;
    }
}

pub fn load_all_themes() -> Vec<ThemePreset> {
    let dir = themes_dir();
    sync_local_themes_to_formal(&dir);

    let has_any_json = fs::read_dir(&dir)
        .ok()
        .map(|it| {
            it.flatten()
                .any(|e| e.path().extension().and_then(|x| x.to_str()) == Some("json"))
        })
        .unwrap_or(false);

    if !has_any_json {
        for preset in builtin_theme_presets() {
            let _ = save_theme_preset(&preset);
        }
    } else {
        // Ensure newly added built-in themes (e.g. `sand`) exist on upgrades
        for preset in builtin_theme_presets() {
            let dest = dir.join(format!("{}.json", preset.id));
            if !dest.exists() {
                let _ = save_theme_preset(&preset);
            }
        }
        // Retire legacy untouched built-in `matrix.json` when upgrading to 3-dark + 2-light set
        let legacy_matrix = dir.join("matrix.json");
        if legacy_matrix.exists() {
            if let Ok(raw) = fs::read_to_string(&legacy_matrix) {
                if let Ok(p) = ThemePreset::parse_flexible(&raw, Some("matrix")) {
                    if p.builtin && p.colors.bg.eq_ignore_ascii_case("#111714") {
                        let _ = fs::remove_file(&legacy_matrix);
                    }
                }
            }
        }
    }

    let mut list: Vec<ThemePreset> = Vec::new();
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let stem = p.file_stem().and_then(|s| s.to_str());
            if let Ok(raw) = fs::read_to_string(&p) {
                if let Ok(mut preset) = ThemePreset::parse_flexible(&raw, stem) {
                    if let Some(s) = stem {
                        let clean_stem = sanitize_theme_id(s);
                        if preset.id.is_empty() {
                            preset.id = clean_stem;
                        }
                    }
                    if preset.id == "dark"
                        && (preset.builtin
                            || (preset.colors.bg.eq_ignore_ascii_case("#19191c")
                                && preset.colors.panel.eq_ignore_ascii_case("#29292e"))
                            || (preset.colors.bg.eq_ignore_ascii_case("#0b0c10")
                                && preset.colors.panel.eq_ignore_ascii_case("#12141c"))
                            || (preset.colors.bg.eq_ignore_ascii_case("#0d0f14")
                                && preset.colors.panel.eq_ignore_ascii_case("#141720"))
                            || (preset.colors.bg.eq_ignore_ascii_case("#0c0e13")
                                && preset.colors.panel.eq_ignore_ascii_case("#1c212d"))
                            || (preset.colors.bg.eq_ignore_ascii_case("#111318")
                                && preset.colors.panel.eq_ignore_ascii_case("#1f232d")))
                        && (!preset.colors.bg.eq_ignore_ascii_case("#0d0e12")
                            || !preset.colors.panel.eq_ignore_ascii_case("#16181e")
                            || !preset.colors.accent.eq_ignore_ascii_case("#5e6ad2"))
                    {
                        preset = ThemePreset::default();
                        let _ = save_theme_preset(&preset);
                    } else if preset.builtin && preset.id == "light"
                        && (preset.colors.muted.eq_ignore_ascii_case("#767682")
                            || preset.colors.muted.eq_ignore_ascii_case("#666673"))
                    {
                        if let Some(fresh) = builtin_theme_presets().into_iter().find(|t| t.id == "light") {
                            preset = fresh;
                            let _ = save_theme_preset(&preset);
                        }
                    } else if preset.builtin && preset.id == "oled"
                        && preset.colors.muted.eq_ignore_ascii_case("#82828d")
                    {
                        preset.colors.muted = "#898996".to_string();
                        let _ = save_theme_preset(&preset);
                    } else if preset.builtin && preset.id == "nord"
                        && preset.colors.muted.eq_ignore_ascii_case("#8c96aa")
                    {
                        preset.colors.muted = "#96a0b4".to_string();
                        let _ = save_theme_preset(&preset);
                    }
                    if !list.iter().any(|existing| existing.id == preset.id) {
                        list.push(preset);
                    }
                }
            }
        }
    }

    if list.is_empty() {
        return builtin_theme_presets();
    }

    let builtin_order = ["dark", "oled", "nord", "light", "sand"];
    list.sort_by(|a, b| {
        let pos_a = builtin_order.iter().position(|&k| k == a.id);
        let pos_b = builtin_order.iter().position(|&k| k == b.id);
        match (pos_a, pos_b) {
            (Some(ia), Some(ib)) => ia.cmp(&ib),
            (Some(_), None) => std::cmp::Ordering::Less,
            (None, Some(_)) => std::cmp::Ordering::Greater,
            (None, None) => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        }
    });

    list
}

pub fn save_theme_preset(preset: &ThemePreset) -> Result<String, String> {
    let clean_id = sanitize_theme_id(&preset.id);
    let mut normalized = preset.clone();
    normalized.id = clean_id.clone();
    let json = serde_json::to_string_pretty(&normalized).map_err(|e| e.to_string())?;
    let fname = format!("{}.json", clean_id);

    let formal_path = themes_dir().join(&fname);
    crate::util::atomic_write(&formal_path, &json).map_err(|e| e.to_string())?;

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if crate::config::active_profile_id() == "default" {
            let local_dir = PathBuf::from("themes");
            if local_dir.is_dir() {
                let _ = crate::util::atomic_write(local_dir.join(&fname), &json);
            }
        }
    }

    Ok(clean_id)
}

pub fn delete_theme_preset(theme_id: &str) -> bool {
    let clean_id = sanitize_theme_id(theme_id);
    if matches!(
        clean_id.as_str(),
        "dark" | "oled" | "nord" | "light" | "sand"
    ) {
        return false;
    }
    let fname = format!("{}.json", clean_id);
    #[allow(unused_mut)]
    let mut removed = fs::remove_file(themes_dir().join(&fname)).is_ok();

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if crate::config::active_profile_id() == "default" {
            let local_file = PathBuf::from("themes").join(&fname);
            if local_file.exists() && fs::remove_file(local_file).is_ok() {
                removed = true;
            }
        }
    }
    removed
}

/// Lightweight fingerprint `(file_count, latest_mtime)` across `themes/*.json` (zero polling threads).
pub fn themes_stamp() -> (usize, Option<SystemTime>) {
    let mut count = 0usize;
    let mut latest: Option<SystemTime> = None;

    let mut scan = |dir: &Path| {
        if let Ok(entries) = fs::read_dir(dir) {
            for e in entries.flatten() {
                let p = e.path();
                if p.extension().and_then(|x| x.to_str()) == Some("json") {
                    count += 1;
                    if let Ok(mt) = e.metadata().and_then(|m| m.modified()) {
                        latest = Some(latest.map_or(mt, |cur| cur.max(mt)));
                    }
                }
            }
        }
    };

    scan(&themes_dir());
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let local = PathBuf::from("themes");
        if local.is_dir() {
            scan(&local);
        }
    }
    (count, latest)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hex_relative_luminance(hex: &str) -> f64 {
        let s = hex.trim().trim_start_matches('#');
        assert_eq!(s.len(), 6, "expected #rrggbb color, got {hex}");
        let r = u8::from_str_radix(&s[0..2], 16).expect("red channel") as f64 / 255.0;
        let g = u8::from_str_radix(&s[2..4], 16).expect("green channel") as f64 / 255.0;
        let b = u8::from_str_radix(&s[4..6], 16).expect("blue channel") as f64 / 255.0;
        let lin = |c: f64| {
            if c <= 0.04045 {
                c / 12.92
            } else {
                ((c + 0.055) / 1.055).powf(2.4)
            }
        };
        0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    }

    fn contrast_ratio(a: &str, b: &str) -> f64 {
        let la = hex_relative_luminance(a);
        let lb = hex_relative_luminance(b);
        let (hi, lo) = if la >= lb { (la, lb) } else { (lb, la) };
        (hi + 0.05) / (lo + 0.05)
    }

    #[test]
    fn theme_ids_are_safe_filenames() {
        assert_eq!(sanitize_theme_id("Catppuccin Mocha"), "catppuccin-mocha");
        assert_eq!(sanitize_theme_id("../../etc/passwd"), "etcpasswd");
        assert_eq!(sanitize_theme_id("a__b  c"), "a-b-c");
        assert_eq!(sanitize_theme_id("---"), "custom-theme");
        assert_eq!(sanitize_theme_id(""), "custom-theme");
        assert!(sanitize_theme_id("..\\..\\x").chars().all(|c| c.is_ascii_alphanumeric() || c == '-'));
    }

    #[test]
    fn builtin_themes_are_protected_from_deletion() {
        crate::util::isolate_data_dir();
        assert!(!delete_theme_preset("dark"));
        assert!(!delete_theme_preset("oled"));
        let presets = load_all_themes();
        assert!(presets.iter().any(|t| t.id == "dark"));
    }

    #[test]
    fn builtin_themes_follow_depth_model() {
        let presets = builtin_theme_presets();
        assert_eq!(presets.len(), 5);
        for p in &presets {
            let c = &p.colors;
            let l_bg = hex_relative_luminance(&c.bg);
            let l_surf = hex_relative_luminance(&c.surface);
            let l_panel = hex_relative_luminance(&c.panel);
            let l_elev = hex_relative_luminance(&c.elevated);
            assert!(
                l_bg < l_surf && l_surf < l_panel && l_panel < l_elev,
                "theme {} breaks recessed depth model: bg={l_bg:.4} surf={l_surf:.4} panel={l_panel:.4} elev={l_elev:.4}",
                p.id
            );
            let ratio = contrast_ratio(&c.panel, &c.bg);
            assert!(
                ratio >= 1.08,
                "theme {} panel/bg contrast too weak: {ratio:.3}",
                p.id
            );
        }
    }

    #[test]
    fn builtin_themes_muted_text_meets_aa() {
        for p in builtin_theme_presets() {
            let c = &p.colors;
            for (name, bg_hex) in [("bg", &c.bg), ("surface", &c.surface), ("panel", &c.panel)] {
                let ratio = contrast_ratio(&c.muted, bg_hex);
                assert!(
                    ratio >= 4.5,
                    "theme {} muted/{name} contrast {ratio:.2} < 4.5 ({} on {bg_hex})",
                    p.id,
                    c.muted
                );
            }
        }
    }

    #[test]
    fn default_theme_matches_builtin_dark_preset() {
        let def_colors = ThemeColors::default();
        let def_preset = ThemePreset::default();
        let presets = builtin_theme_presets();
        let dark = &presets[0];
        let def_styles = crate::config::ColorStyles::default();

        assert_eq!(dark.id, "dark");
        assert_eq!(def_preset.description, dark.description);
        assert_eq!(def_colors.bg, dark.colors.bg);
        assert_eq!(def_colors.panel, dark.colors.panel);
        assert_eq!(def_colors.surface, dark.colors.surface);
        assert_eq!(def_colors.elevated, dark.colors.elevated);
        assert_eq!(def_colors.border, dark.colors.border);
        assert_eq!(def_colors.border_hover, dark.colors.border_hover);
        assert_eq!(def_colors.fg, dark.colors.fg);
        assert_eq!(def_colors.secondary, dark.colors.secondary);
        assert_eq!(def_colors.muted, dark.colors.muted);
        assert_eq!(def_colors.accent, dark.colors.accent);
        assert_eq!(def_colors.accent_bg, dark.colors.accent_bg);
        assert_eq!(def_colors.hover, dark.colors.hover);
        assert_eq!(def_colors.tab_active, dark.colors.tab_active);
        assert_eq!(def_colors.tab_inactive, dark.colors.tab_inactive);

        assert_eq!(def_styles.bg, def_colors.bg);
        assert_eq!(def_styles.panel, def_colors.panel);
        assert_eq!(def_styles.surface, def_colors.surface);
        assert_eq!(def_styles.elevated, def_colors.elevated);
        assert_eq!(def_styles.muted, def_colors.muted);
    }

    #[test]
    fn legacy_dark_preset_migrates_on_load() {
        crate::util::isolate_data_dir();
        let legacy = serde_json::json!({
            "id": "dark",
            "name": "Obsidian",
            "builtin": true,
            "colors": {
                "bg": "#0d0f14",
                "panel": "#141720",
                "surface": "#1b1f2b",
                "elevated": "#242938"
            }
        });
        let path = themes_dir().join("dark.json");
        fs::write(&path, serde_json::to_string_pretty(&legacy).unwrap()).unwrap();
        let loaded = load_all_themes();
        let dark = loaded.into_iter().find(|t| t.id == "dark").expect("dark preset");
        assert_eq!(dark.colors.bg, "#0d0e12");
        assert_eq!(dark.colors.panel, "#16181e");
        assert_eq!(dark.colors.surface, "#12141a");
    }

    #[test]
    fn theme_colors_is_dark_classifies_builtin_presets() {
        let presets = builtin_theme_presets();
        let dark = presets.iter().find(|t| t.id == "dark").expect("dark preset");
        let light = presets.iter().find(|t| t.id == "light").expect("light preset");
        assert!(dark.colors.is_dark());
        assert!(!light.colors.is_dark());
        let mut cjk = dark.colors.clone();
        cjk.bg = "深色".to_string(); // 6 UTF-8 bytes, non-ASCII — must never panic
        assert!(cjk.is_dark());
    }

    #[test]
    fn full_theme_pack_parses_and_merges_tokens_without_clobbering_layout_defaults() {
        let raw = r##"{
            "id": "zen-glass",
            "name": "Zen Glass",
            "colors": { "bg": "#10141c", "accent": "#38bdf8" },
            "styles": {
                "tokens": {
                    "font_sans": "'LXGW WenKai', sans-serif",
                    "radius_scale": 1.6,
                    "glass_blur": 14,
                    "surface_opacity": 80,
                    "window_controls_style": "macos",
                    "incognito_accent": "#ec4899",
                    "chrome_css": ".fnx-tab-item.active { font-weight: 700; }",
                    "pages_css": "body { letter-spacing: 0.02em; }"
                },
                "newtab": {
                    "background_image": "linear-gradient(135deg, #0f172a, #1e1b4b)"
                }
            }
        }"##;
        let preset = ThemePreset::parse_flexible(raw, None).expect("parse pack");
        let bundle = preset.styles.expect("styles bundle present");
        let mut st = super::super::styles::ComponentStyles::default();
        let orig_layout = st.topbar.layout.clone();
        bundle.apply_to(&mut st);
        assert_eq!(st.topbar.layout, orig_layout);
        assert_eq!(st.tokens.font_sans, "'LXGW WenKai', sans-serif");
        assert_eq!(st.tokens.radius_scale, 1.6);
        assert_eq!(st.tokens.glass_blur, 14);
        assert_eq!(st.tokens.surface_opacity, 80);
        assert_eq!(st.tokens.window_controls_style, "macos");
        assert_eq!(st.tokens.incognito_accent, "#ec4899");
        assert!(st.tokens.chrome_css.contains(".fnx-tab-item.active"));
        assert!(st.tokens.pages_css.contains("letter-spacing"));
        assert!(st.newtab.background_image.starts_with("linear-gradient"));
    }
}
