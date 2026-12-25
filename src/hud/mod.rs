pub mod defaults;
pub mod runtime;

use std::sync::OnceLock;

#[cfg(not(target_os = "windows"))]
use crate::config::{HudBootPayload, RuntimePayload};

pub use runtime::HudRole;

#[cfg(any(target_os = "windows", test))]
const REACT_HUD_BUNDLE: &str = include_str!("../../ui/dist/hud.html");

#[cfg(any(target_os = "windows", test))]
fn baked_react_hud_parts() -> &'static (String, &'static str) {
    static PARTS: OnceLock<(String, &'static str)> = OnceLock::new();
    PARTS.get_or_init(|| {
        let ipc_json = crate::util::json_for_html_script(&crate::app::security::ipc_token());
        let bridge_json = crate::util::json_for_html_script(&crate::app::security::bridge_token());
        match REACT_HUD_BUNDLE.split_once("__FNX_BOOT_JSON__") {
            Some((raw_prefix, suffix)) => {
                let prefix = raw_prefix
                    .replacen("__FNX_IPC_TOKEN_JSON__", &ipc_json, 1)
                    .replacen("__FNX_BRIDGE_TOKEN_JSON__", &bridge_json, 1);
                (prefix, suffix)
            }
            None => (
                REACT_HUD_BUNDLE
                    .replacen("__FNX_IPC_TOKEN_JSON__", &ipc_json, 1)
                    .replacen("__FNX_BRIDGE_TOKEN_JSON__", &bridge_json, 1),
                "",
            ),
        }
    })
}

/// Renders the React + Tailwind Windows Desktop HUD (`http://fynexo.localhost/hud`)
/// with authenticated IPC/bridge tokens and live boot payload spliced once.
#[cfg(any(target_os = "windows", test))]
pub fn hud_react_html_from_json(boot_json: &str) -> String {
    let safe_json = boot_json
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('&', "\\u0026")
        .replace('\u{2028}', "\\u2028")
        .replace('\u{2029}', "\\u2029");
    let (prefix, suffix) = baked_react_hud_parts();
    crate::util::join_split_template(prefix, &safe_json, suffix)
}

#[cfg(any(target_os = "windows", test))]
pub fn hud_react_html(
    state: &crate::app::AppState,
    tabs: Option<&crate::tabs::TabState>,
) -> String {
    let raw_json = state
        .hud_json_with_tabs(tabs)
        .unwrap_or_else(|_| "{}".to_string());
    hud_react_html_from_json(&raw_json)
}

#[cfg(not(target_os = "windows"))]
pub fn generate_hud_script(payload: &RuntimePayload, tabs: Option<&crate::tabs::TabState>) -> String {
    let slim_boot = HudBootPayload::from_runtime(payload, tabs);
    let initial_json = serde_json::to_string(&slim_boot).unwrap_or_else(|_| "{}".to_string());
    build_script_for_role(&initial_json, HudRole::Embedded)
}

#[cfg(not(target_os = "windows"))]
pub fn generate_hud_script_from_state(
    state: &crate::app::AppState,
    tabs: Option<&crate::tabs::TabState>,
) -> String {
    generate_hud_script_for_role(state, tabs, HudRole::Embedded)
}

pub fn generate_hud_script_for_role(
    state: &crate::app::AppState,
    tabs: Option<&crate::tabs::TabState>,
    role: HudRole,
) -> String {
    let initial_json = match role {
        HudRole::ContentTab => state
            .content_json_with_tabs(tabs)
            .unwrap_or_else(|_| "{}".to_string()),
        #[cfg(not(target_os = "windows"))]
        HudRole::Embedded => state
            .hud_json_with_tabs(tabs)
            .unwrap_or_else(|_| "{}".to_string()),
    };
    build_script_for_role(&initial_json, role)
}

fn baked_role_parts(slot: &OnceLock<(String, String)>, role: HudRole) -> &(String, String) {
    slot.get_or_init(|| {
        let (raw_prefix, raw_suffix) = match role {
            #[cfg(not(target_os = "windows"))]
            HudRole::Embedded => runtime::baked_template_parts(),
            HudRole::ContentTab => runtime::baked_content_agent_parts(),
        };
        let ipc = crate::app::security::ipc_token();
        let bridge = crate::app::security::bridge_token();
        let inject = |part: &str| {
            part.replacen("__FNX_IPC_TOKEN__", ipc, 1)
                .replacen("__FNX_BRIDGE_TOKEN__", bridge, 1)
                .replacen("__FNX_ROLE__", role.as_str(), 1)
        };
        (inject(raw_prefix), inject(raw_suffix))
    })
}

fn build_script_for_role(initial_json: &str, role: HudRole) -> String {
    #[cfg(not(target_os = "windows"))]
    static BAKED_EMBEDDED: OnceLock<(String, String)> = OnceLock::new();
    static BAKED_CONTENT_TAB: OnceLock<(String, String)> = OnceLock::new();
    let slot = match role {
        #[cfg(not(target_os = "windows"))]
        HudRole::Embedded => &BAKED_EMBEDDED,
        HudRole::ContentTab => &BAKED_CONTENT_TAB,
    };
    let parts = baked_role_parts(slot, role);
    runtime::join_baked_parts(parts, initial_json)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hud_script_has_no_unresolved_placeholders_and_embeds_tokens() {
        let content_script = build_script_for_role("{}", HudRole::ContentTab);
        for ph in [
            "__FNX_MOBILE_HOST__",
            "__FNX_I18N__",
            "__FNX_DEFAULTS__",
            "__FNX_CONTENT_CSS__",
            "__FNX_SCRIPTFORGE__",
            "__FNX_EXTENSIONS__",
            "__FNX_FORCE_DARK__",
            "__FNX_INITIAL_JSON__",
            "__FNX_IPC_TOKEN__",
            "__FNX_BRIDGE_TOKEN__",
            "__FNX_ROLE__",
        ] {
            assert!(!content_script.contains(ph), "unresolved placeholder {ph} for ContentTab");
        }
        assert!(content_script.contains(crate::app::security::ipc_token()));
        assert!(content_script.contains(crate::app::security::bridge_token()));
        assert!(content_script.contains("const __FNX_ROLE = 'content';"));
        assert!(
            content_script.len() < 280_000,
            "ContentTab agent unexpectedly bloated: {} bytes",
            content_script.len()
        );
        assert!(!content_script.contains("#__fynexo_topbar__"));
        assert!(!content_script.contains("#__fynexo_omnibox_modal__"));
        assert!(content_script.contains("__fynexo_content_action__"));
        assert!(content_script.contains("TAB_PAINT_READY"));

        let react_hud = hud_react_html_from_json("{}");
        assert!(!react_hud.contains("__FNX_IPC_TOKEN_JSON__"));
        assert!(!react_hud.contains("__FNX_BRIDGE_TOKEN_JSON__"));
        assert!(!react_hud.contains("__FNX_BOOT_JSON__"));
        assert!(react_hud.contains(crate::app::security::ipc_token()));
        assert!(react_hud.contains(crate::app::security::bridge_token()));
        assert!(react_hud.contains("window.__FNX_BOOT__ = {}"));
    }

    #[test]
    fn user_data_is_never_rescanned_for_placeholders() {
        let evil = r#"{"x":"__FNX_ICONS__ __FNX_IPC_TOKEN__ __FNX_BRIDGE_TOKEN__"}"#;
        let out_content = build_script_for_role(evil, HudRole::ContentTab);
        assert!(out_content.contains(evil));
        let out_hud = hud_react_html_from_json(evil);
        assert!(out_hud.contains(evil));
    }
}
