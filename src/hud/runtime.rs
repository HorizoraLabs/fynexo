use std::sync::OnceLock;

/// Legacy single-WebView HUD runtime (Android / non-Windows embedded mode).
/// Gated off Windows builds so the desktop binary does not embed ~1.2 MB of unused legacy JS/CSS.
#[cfg(not(target_os = "windows"))]
const HUD_RUNTIME_TEMPLATE: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_runtime.min.js"));
#[cfg(not(target_os = "windows"))]
const ICONS_SCRIPT: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_icons.min.js"));
#[cfg(not(target_os = "windows"))]
const BASE_TOKENS_CSS: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_tokens.min.css"));
#[cfg(not(target_os = "windows"))]
const BASE_STYLES_CSS: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_styles.min.css"));

const CONTENT_AGENT_TEMPLATE: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_content_agent.min.js"));
const I18N_SCRIPT: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_i18n.min.js"));
const SCRIPTFORGE_SCRIPT: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_scriptforge.min.js"));
const EXTENSIONS_SCRIPT: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_extensions.min.js"));
const FORCE_DARK_SCRIPT: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_force_dark.min.js"));
const CONTENT_STYLES_CSS: &str = include_str!(concat!(env!("OUT_DIR"), "/hud_content_styles.min.css"));
const INITIAL_JSON_PLACEHOLDER: &str = "__FNX_INITIAL_JSON__";

/// HUD runtime role determining whether this WebView hosts only external page content
/// (`ContentTab`, Windows Dual-WebView) or legacy single-WebView chrome+content (`Embedded`, Android/non-Windows).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HudRole {
    #[cfg(not(target_os = "windows"))]
    Embedded,
    ContentTab,
}

impl HudRole {
    pub const fn as_str(self) -> &'static str {
        match self {
            #[cfg(not(target_os = "windows"))]
            Self::Embedded => "embedded",
            Self::ContentTab => "content",
        }
    }
}

fn split_initial_json(filled: String) -> (String, String) {
    match filled.split_once(INITIAL_JSON_PLACEHOLDER) {
        Some((prefix, suffix)) => (prefix.to_string(), suffix.to_string()),
        None => (filled, String::new()),
    }
}

fn mobile_flag_str() -> &'static str {
    if cfg!(any(target_os = "android", target_os = "ios")) {
        "true"
    } else {
        "false"
    }
}

/// Pre-baked static HUD prefix and suffix for legacy single-WebView (`Embedded`) mode.
#[cfg(not(target_os = "windows"))]
pub fn baked_template_parts() -> &'static (String, String) {
    static BAKED: OnceLock<(String, String)> = OnceLock::new();
    BAKED.get_or_init(|| {
        let combined_css = format!("{}\n{}", BASE_TOKENS_CSS, BASE_STYLES_CSS);
        let base_css_json =
            serde_json::to_string(&combined_css).unwrap_or_else(|_| "\"\"".to_string());
        let defaults_js = super::defaults::defaults_script();
        let filled = HUD_RUNTIME_TEMPLATE
            .replacen("__FNX_MOBILE_HOST__", mobile_flag_str(), 1)
            .replacen("__FNX_ICONS__", ICONS_SCRIPT, 1)
            .replacen("__FNX_I18N__;", I18N_SCRIPT, 1)
            .replacen("__FNX_DEFAULTS__", &defaults_js, 1)
            .replacen("__FNX_BASE_CSS__", &base_css_json, 1)
            .replacen("__FNX_SCRIPTFORGE__;", SCRIPTFORGE_SCRIPT, 1)
            .replacen("__FNX_EXTENSIONS__;", EXTENSIONS_SCRIPT, 1)
            .replacen("__FNX_FORCE_DARK__;", FORCE_DARK_SCRIPT, 1);
        split_initial_json(filled)
    })
}

/// Pre-baked lightweight content-tab agent (`HudRole::ContentTab`): strips browser chrome UI,
/// icons, and topbar CSS so external web tabs stay fast and lean.
pub fn baked_content_agent_parts() -> &'static (String, String) {
    static BAKED_CONTENT: OnceLock<(String, String)> = OnceLock::new();
    BAKED_CONTENT.get_or_init(|| {
        let content_css_json =
            serde_json::to_string(CONTENT_STYLES_CSS).unwrap_or_else(|_| "\"\"".to_string());
        let defaults_js = super::defaults::content_defaults_script();
        let filled = CONTENT_AGENT_TEMPLATE
            .replacen("__FNX_MOBILE_HOST__", mobile_flag_str(), 1)
            .replacen("__FNX_I18N__;", I18N_SCRIPT, 1)
            .replacen("__FNX_DEFAULTS__", &defaults_js, 1)
            .replacen("__FNX_CONTENT_CSS__", &content_css_json, 1)
            .replacen("__FNX_SCRIPTFORGE__;", SCRIPTFORGE_SCRIPT, 1)
            .replacen("__FNX_EXTENSIONS__;", EXTENSIONS_SCRIPT, 1)
            .replacen("__FNX_FORCE_DARK__;", FORCE_DARK_SCRIPT, 1);
        split_initial_json(filled)
    })
}

pub fn join_baked_parts((prefix, suffix): &(String, String), initial_json: &str) -> String {
    crate::util::join_split_template(prefix, initial_json, suffix)
}

#[cfg(not(target_os = "windows"))]
pub fn assemble_hud_script(initial_json: &str) -> String {
    join_baked_parts(baked_template_parts(), initial_json)
}
