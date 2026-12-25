//! IPC trust boundary, URL validation, and Rust -> JS bridge authentication.
//!
//! wry exposes `window.ipc.postMessage` to *every* page, including arbitrary
//! websites. We enforce defence-in-depth:
//!  1. Privileged settings/filesystem/rule commands are accepted **only** from
//!     internal pages (`fynexo://` or `fynexo.localhost`) — never from external
//!     origins even with a token.
//!  2. External-page HUD actions (tab switching, navigation, zoom, etc.) are
//!     additionally restricted to an explicit allowlist and require the
//!     per-process `ipc_token()`.
//!  3. Rust -> JS `evaluate_script` bridge calls pass `bridge_token()` so
//!     external page scripts cannot spoof HUD updates.

use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::sync::OnceLock;

static IPC_TOKEN: OnceLock<String> = OnceLock::new();
static BRIDGE_TOKEN: OnceLock<String> = OnceLock::new();

#[cfg(target_os = "windows")]
fn fill_os_random(buf: &mut [u8]) -> bool {
    const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 0x0000_0002;
    #[link(name = "bcrypt")]
    extern "system" {
        fn BCryptGenRandom(
            hAlgorithm: *mut core::ffi::c_void,
            pbBuffer: *mut u8,
            cbBuffer: u32,
            dwFlags: u32,
        ) -> i32;
    }
    let status = unsafe {
        BCryptGenRandom(
            core::ptr::null_mut(),
            buf.as_mut_ptr(),
            buf.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    status >= 0
}

#[cfg(unix)]
fn fill_os_random(buf: &mut [u8]) -> bool {
    use std::io::Read;
    let Ok(mut f) = std::fs::File::open("/dev/urandom") else {
        return false;
    };
    f.read_exact(buf).is_ok()
}

#[cfg(not(any(target_os = "windows", unix)))]
fn fill_os_random(_buf: &mut [u8]) -> bool {
    false
}

fn generate_process_secret() -> String {
    let mut bytes = [0u8; 16];
    if fill_os_random(&mut bytes) {
        let mut out = String::with_capacity(32);
        for b in bytes {
            out.push_str(&format!("{:02x}", b));
        }
        return out;
    }

    let mut out = String::with_capacity(32);
    for salt in 0u64..2 {
        let mut h = RandomState::new().build_hasher();
        h.write_u64(salt);
        h.write_u128(
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0),
        );
        h.write_u32(std::process::id());
        out.push_str(&format!("{:016x}", h.finish()));
    }
    out
}

/// Per-process secret embedded in the HUD initialization script for JS -> Rust IPC.
pub fn ipc_token() -> &'static str {
    IPC_TOKEN.get_or_init(generate_process_secret)
}

/// Independent per-process secret passed from Rust -> JS `evaluate_script` bridge calls.
/// On Android, adopts the SecureRandom token passed by `MainActivity` via env var (then removes
/// the env var immediately) so Kotlin `@JavascriptInterface` methods can cryptographically verify
/// every privileged bridge invocation.
pub fn bridge_token() -> &'static str {
    BRIDGE_TOKEN.get_or_init(|| {
        #[cfg(target_os = "android")]
        {
            if let Ok(tok) = std::env::var("FYNEXO_ANDROID_BRIDGE_TOKEN") {
                std::env::remove_var("FYNEXO_ANDROID_BRIDGE_TOKEN");
                let clean = tok.trim();
                if clean.len() >= 32 && clean.bytes().all(|b| b.is_ascii_hexdigit()) {
                    return clean.to_string();
                }
            }
        }
        generate_process_secret()
    })
}

/// Is `origin` (the URL of the page that sent the IPC message) an internal Fynexo page?
pub fn is_internal_origin(origin: &str) -> bool {
    let lower = origin.trim().to_ascii_lowercase();
    if let Some(rest) = lower.strip_prefix("fynexo://") {
        let authority = rest
            .split(['/', '?', '#'])
            .next()
            .unwrap_or("");
        return !authority.is_empty() && !authority.contains('@');
    }
    for scheme in ["http://", "https://"] {
        if let Some(rest) = lower.strip_prefix(scheme) {
            let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
            if authority.contains('@') {
                return false;
            }
            let host = authority.split(':').next().unwrap_or("");
            return host == "fynexo.localhost";
        }
    }
    false
}

/// Constant-time string comparison (avoids leaking token prefix via timing).
fn ct_eq(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

/// True when `origin` is a trusted HTTPS Chrome Web Store or Microsoft Edge Add-ons page.
pub fn is_trusted_webstore_origin(origin: &str) -> bool {
    let trimmed = origin.trim();
    if trimmed.is_empty() || has_control_chars(trimmed) {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    let Some(rest) = lower.strip_prefix("https://") else {
        return false;
    };
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    if host.is_empty() || host.contains('@') || host.contains(':') {
        return false;
    }
    let path_and_more = rest.strip_prefix(host).unwrap_or("");
    match host {
        "chromewebstore.google.com" => true,
        "chrome.google.com" => path_and_more.starts_with("/webstore"),
        "microsoftedge.microsoft.com" => path_and_more.starts_with("/addons"),
        _ => false,
    }
}

fn authorize_external_webstore_install(origin: &str, message: &serde_json::Value) -> bool {
    if !is_trusted_webstore_origin(origin) {
        return false;
    }
    let origin_id = crate::chrome_ext::crx::parse_store_input(origin).map(|(id, _)| id);
    let input_str = message
        .get("input")
        .and_then(|v| v.as_str())
        .or_else(|| message.get("url").and_then(|v| v.as_str()))
        .unwrap_or("");
    let input_id = crate::chrome_ext::crx::parse_store_input(input_str).map(|(id, _)| id);
    origin_id.is_some() && origin_id == input_id
}

/// Valid HUD action identifiers that a content tab may forward to the HUD shell.
pub fn is_allowed_hud_action(action: &str) -> bool {
    matches!(
        action,
        "open_omnibox"
            | "open_command_palette"
            | "open_history"
            | "open_bookmarks"
            | "open_downloads"
            | "open_tab_search"
            | "open_clear_data"
            | "toggle_downloads"
            | "toggle_side_panel"
            | "toggle_split_view"
            | "capture_screenshot"
            | "capture_full_screenshot"
            | "export_markdown"
            | "open_qr"
            | "toggle_translate"
            | "toggle_bookmark"
            | "toggle_bookmarks_bar"
            | "copy_url"
            | "toggle_preferences"
            | "toggle_force_dark"
            | "fullscreen_peek"
            | "dismiss_overlays"
            | "send_tab_to_cloud"
            | "start_element_picker"
            | "add_reading_list"
            | "boss_key"
    )
}

/// Minimal IPC command allowlist for external websites hosted in a dedicated
/// Windows Dual-WebView content tab (`source_tab_id > 0`).
/// High-impact chrome/OS commands (downloads opening, global preference patching,
/// workspace saving, window chrome buttons, extension management) belong exclusively
/// to the internal HUD WebView (`source_tab_id == 0`, `http://fynexo.localhost/hud`).
fn is_content_tab_allowed_command(cmd: &str) -> bool {
    matches!(
        cmd,
        "BOOT_SYNC"
            | "TAB_PAINT_READY"
            | "NAVIGATE"
            | "NEW_TAB"
            | "NEW_WINDOW"
            | "SWITCH_TAB"
            | "CLOSE_TAB"
            | "REOPEN_CLOSED_TAB"
            | "TOGGLE_PIN_TAB"
            | "TOGGLE_MUTE_TAB"
            | "UPDATE_TAB_TITLE"
            | "UPDATE_TAB_MEDIA_STATE"
            | "SAVE_SCROLL"
            | "TOGGLE_FULLSCREEN"
            | "SET_ZOOM"
            | "GO_BACK"
            | "GO_FORWARD"
            | "SYNC_NAV_STATE"
            | "RELOAD"
            | "OPEN_DEVTOOLS"
            | "HUD_ACTION"
            | "CONTENT_POINTER_DOWN"
            | "CONTENT_PAGE_META"
            | "HOVER_LINK_URL"
            | "HUD_FIND_RESULT"
            | "TRANSLATE_BATCH"
            | "SAVE_PAGE_PDF"
            | "SAVE_IMAGE_URL"
            | "SAVE_MARKDOWN_FILE"
            | "SAVE_OFFLINE_HTML"
            | "VAULT_CHECK_ORIGIN"
            | "VAULT_CAPTURE_SUBMIT"
            | "AUTOFILL_QUERY_PROFILES"
            | "ADBLOCK_ADD_COSMETIC_RULE"
            | "POPUP_BLOCKED"
            | "BOSS_KEY_TOGGLE"
            | "OPEN_LINK_PEEK"
            | "SET_SELECTION_TRANSLATE_LANG"
    )
}

/// Commands the HUD overlay may trigger while hosted on external websites in
/// legacy single-WebView (`Embedded`) mode.
/// Rule-writing, config import/export, theme deletion, data wiping, and internal
/// directory opening are deliberately excluded and require `is_internal_origin`.
fn is_hud_allowed_command(cmd: &str) -> bool {
    matches!(
        cmd,
        "BOOT_SYNC"
            | "TAB_PAINT_READY"
            | "NAVIGATE"
            | "NEW_TAB"
            | "NEW_WINDOW"
            | "DETACH_TAB"
            | "OPEN_CHROME_EXT_POPUP"
            | "OPEN_CHROME_EXT_OPTIONS"
            | "TOGGLE_CHROME_EXT"
            | "PIN_CHROME_EXT"
            | "SWITCH_TAB"
            | "REORDER_TAB"
            | "TOGGLE_PIN_TAB"
            | "TOGGLE_BACKGROUND_PLAY"
            | "TOGGLE_MUTE_TAB"
            | "GET_RESOURCE_USAGE"
            | "GET_TAB_PREVIEW"
            | "FORCE_TRIM_MEMORY"
            | "SAVE_WORKSPACE"
            | "CLOSE_TAB"
            | "DUPLICATE_TAB"
            | "CLOSE_OTHER_TABS"
            | "CLOSE_TABS_TO_RIGHT"
            | "CLOSE_ALL_TABS"
            | "CLOSE_PRIVATE_TABS"
            | "REOPEN_CLOSED_TAB"
            | "LIST_WINDOWS"
            | "MOVE_TAB_TO_WINDOW"
            | "SLEEP_TAB"
            | "UPDATE_TAB_TITLE"
            | "UPDATE_TAB_MEDIA_STATE"
            | "SAVE_SCROLL"
            | "TOGGLE_FULLSCREEN"
            | "SET_ZOOM"
            | "TOGGLE_BOOKMARK"
            | "ADD_BOOKMARK"
            | "REORDER_BOOKMARK"
            | "EDIT_BOOKMARK"
            | "SET_BOOKMARK_FOLDER"
            | "GROUP_BOOKMARKS"
            | "RENAME_BOOKMARK_FOLDER"
            | "DELETE_BOOKMARK_FOLDER"
            | "REMOVE_BOOKMARK"
            | "ADD_READING_LIST"
            | "TOGGLE_READING_LIST_READ"
            | "REMOVE_READING_LIST"
            | "CLEAR_READ_READING_LIST"
            | "UPSERT_NOTE"
            | "DELETE_NOTE"
            | "TOGGLE_PIN_NOTE"
            | "BOSS_KEY_TOGGLE"
            | "OPEN_LINK_PEEK"
            | "SET_SELECTION_TRANSLATE_LANG"
            | "SEND_TAB_TO_CLOUD"
            | "OPEN_SHARED_TAB"
            | "DISMISS_SHARED_TAB"
            | "RECORD_SEARCH"
            | "REMOVE_SEARCH"
            | "DELETE_HISTORY_ITEM"
            | "FETCH_SEARCH_SUGGESTIONS"
            | "OPEN_DOWNLOADS_DIR"
            | "OPEN_DOWNLOAD_FILE"
            | "REVEAL_DOWNLOAD_FILE"
            | "PAUSE_DOWNLOAD"
            | "RESUME_DOWNLOAD"
            | "CANCEL_DOWNLOAD"
            | "RETRY_DOWNLOAD"
            | "START_TURBO_DOWNLOAD"
            | "DELETE_DOWNLOAD_ENTRY"
            | "CLEAR_DOWNLOADS_HISTORY"
            | "CREATE_TAB_GROUP"
            | "SET_TAB_GROUP"
            | "UPDATE_TAB_GROUP"
            | "TOGGLE_TAB_GROUP_COLLAPSE"
            | "UNGROUP_TABS"
            | "CLOSE_TAB_GROUP"
            | "TOGGLE_SPLIT_VIEW"
            | "SET_SPLIT_TAB"
            | "SPLIT_DROP_TAB"
            | "REMOVE_SPLIT_TAB"
            | "SET_SPLIT_RATIO"
            | "SWAP_SPLIT_PANES"
            | "CLOSE_SPLIT_VIEW"
            | "CAPTURE_SCREENSHOT"
            | "CAPTURE_FULL_SCREENSHOT"
            | "SAVE_PAGE_PDF"
            | "SAVE_MARKDOWN_FILE"
            | "SAVE_IMAGE_URL"
            | "CLEAR_BROWSING_DATA"
            | "TRANSLATE_BATCH"
            | "GET_SITE_COOKIES"
            | "DELETE_SITE_COOKIE"
            | "CLEAR_ORIGIN_COOKIES"
            | "VAULT_CHECK_ORIGIN"
            | "VAULT_CAPTURE_SUBMIT"
            | "AUTOFILL_QUERY_PROFILES"
            | "VAULT_FILL_ENTRY"
            | "VAULT_SAVE_DECISION"
            | "AUTOFILL_FILL_PROFILE"
            | "ADBLOCK_ADD_COSMETIC_RULE"
            | "ADBLOCK_REMOVE_COSMETIC_RULE"
            | "POPUP_BLOCKED"
            | "SHIELD_ALLOW_POPUP_ONCE"
            | "SHIELD_TRUST_POPUP_SITE"
            | "SHIELD_TOGGLE_WHITELIST"
            | "SHIELD_ALLOW_THIRD_PARTY_HOST"
            | "GET_PAGE_BLOCKED_HOSTS"
            | "SHIELD_ADD_BLACKLIST"
            | "SHIELD_REMOVE_BLACKLIST"
            | "SHIELD_ADD_CONTENT_ALLOW"
            | "GET_TABS"
            | "PATCH_HUD_PREFS"
            | "GET_CONFIG"
            | "WINDOW_DRAG"
            | "WINDOW_MINIMIZE"
            | "WINDOW_MAXIMIZE"
            | "WINDOW_CLOSE"
            | "GO_BACK"
            | "GO_FORWARD"
            | "JUMP_TAB_HISTORY"
            | "MEDIA_CONTROL"
            | "GET_TLS_CERT"
            | "GET_LAN_IP"
            | "SYNC_NAV_STATE"
            | "RELOAD"
            | "STOP_LOADING"
            | "HARD_RELOAD"
            | "CAPTURE_VIEWPORT_SCREENSHOT"
            | "OPEN_DEVTOOLS"
            | "CLOSE_DEVTOOLS"
            | "SET_DEVTOOLS_DOCK"
            | "SET_DEVTOOLS_RATIO"
            | "DETACH_DEVTOOLS"
            | "TOGGLE_RESPONSIVE_MODE"
            | "SET_RESPONSIVE_MODE"
            | "INSTALL_WEB_APP"
            | "LAUNCH_WEB_APP"
            | "UNINSTALL_WEB_APP"
            | "RECREATE_WEB_APP_SHORTCUT"
            | "OPEN_APP_IN_BROWSER"
            | "SET_WINDOW_ALWAYS_ON_TOP"
            | "SET_WINDOW_OPACITY"
            | "MINIMIZE_TO_TRAY"
            | "CLOSE_LINK_PEEK"
            | "PROMOTE_LINK_PEEK"
            | "SET_TAB_AUTO_RELOAD"
            | "NEW_CONTAINER_TAB"
            | "HUD_ACTION"
            | "CONTENT_POINTER_DOWN"
            | "CONTENT_PAGE_META"
            | "SAVE_OFFLINE_HTML"
    )
}

/// Decide whether an IPC message may be processed (embedded/single-WebView policy).
pub fn authorize_ipc(origin: &str, message: &serde_json::Value) -> bool {
    authorize_ipc_with_policy(origin, false, message)
}

/// Decide whether an IPC message may be processed, enforcing strict content-tab
/// isolation on Windows Dual-WebView (`source_tab_id > 0`).
pub fn authorize_ipc_for_source(
    origin: &str,
    source_tab_id: usize,
    message: &serde_json::Value,
) -> bool {
    let restrict_content_tab = cfg!(target_os = "windows") && source_tab_id > 0;
    authorize_ipc_with_policy(origin, restrict_content_tab, message)
}

fn authorize_ipc_with_policy(
    origin: &str,
    restrict_content_tab: bool,
    message: &serde_json::Value,
) -> bool {
    let Some(cmd) = message.get("type").and_then(|v| v.as_str()) else {
        return false;
    };
    if is_internal_origin(origin) {
        return true;
    }
    let has_valid_token = message
        .get("__t")
        .and_then(|t| t.as_str())
        .map(|t| ct_eq(t, ipc_token()))
        .unwrap_or(false);
    if !has_valid_token {
        return false;
    }
    if cmd == "INSTALL_CHROME_EXT_STORE" {
        return authorize_external_webstore_install(origin, message);
    }
    if cmd == "HUD_ACTION" {
        let action = message
            .get("action")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();
        if !is_allowed_hud_action(action) {
            return false;
        }
    }
    if restrict_content_tab {
        is_content_tab_allowed_command(cmd)
    } else {
        is_hud_allowed_command(cmd)
    }
}

fn has_control_chars(s: &str) -> bool {
    s.bytes().any(|b| b < 0x20 || b == 0x7f)
}

/// True only for external `http://` or `https://` URLs (excluding `fynexo.localhost`).
pub fn is_safe_external_http_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || has_control_chars(trimmed) {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    let rest = if let Some(r) = lower.strip_prefix("http://") {
        r
    } else if let Some(r) = lower.strip_prefix("https://") {
        r
    } else {
        return false;
    };
    let authority = rest.split(['/', '\\', '?', '#']).next().unwrap_or("");
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host = host_port.split(':').next().unwrap_or("");
    !host.is_empty() && host != "fynexo.localhost"
}

fn is_exact_internal_target(lower: &str) -> bool {
    for prefix in [
        "fynexo://newtab",
        "fynexo://settings",
        "fynexo://history",
        "fynexo://bookmarks",
        "fynexo://downloads",
        "fynexo://notes",
        "fynexo://blocked",
    ] {
        if let Some(rest) = lower.strip_prefix(prefix) {
            if rest.is_empty()
                || rest.starts_with('/')
                || rest.starts_with('?')
                || rest.starts_with('#')
            {
                return true;
            }
        }
    }
    false
}

fn is_internal_hud_url(lower: &str) -> bool {
    for scheme in ["http://", "https://"] {
        if let Some(rest) = lower.strip_prefix(scheme) {
            let (authority, path_rest) = match rest.find(['/', '\\', '?', '#']) {
                Some(idx) => (&rest[..idx], &rest[idx..]),
                None => (rest, ""),
            };
            let host = authority
                .rsplit('@')
                .next()
                .unwrap_or(authority)
                .split(':')
                .next()
                .unwrap_or("");
            if host == "fynexo.localhost" {
                let path = path_rest.split(['?', '#']).next().unwrap_or("");
                let first_seg = path
                    .trim_matches(|c| c == '/' || c == '\\')
                    .split(['/', '\\'])
                    .next()
                    .unwrap_or("");
                if first_seg == "hud" {
                    return true;
                }
            }
        }
    }
    false
}

/// Allowed navigation targets from IPC (`http://`, `https://`, `fynexo://newtab`, `fynexo://settings`, `about:blank`).
/// Rejects `file://`, `javascript:`, `data:`, `vbscript:`, internal HUD shell routes, etc.
pub fn is_safe_navigation_target(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || has_control_chars(trimmed) {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    if is_internal_hud_url(&lower) {
        return false;
    }
    let is_view_source = lower
        .strip_prefix("view-source:")
        .is_some_and(is_safe_external_http_url);
    lower.starts_with("http://")
        || lower.starts_with("https://")
        || is_view_source
        || is_exact_internal_target(&lower)
        || lower == "about:blank"
}

/// Allowed URLs for Chrome/Edge extension pages (`chrome-extension://<32 a..=p>/...`).
pub fn is_safe_chrome_extension_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || has_control_chars(trimmed) {
        return false;
    }
    let Some(rest) = trimmed.strip_prefix("chrome-extension://") else {
        return false;
    };
    let (host, path) = rest.split_once('/').unwrap_or((rest, ""));
    if !crate::chrome_ext::crx::is_valid_chrome_ext_id(host) {
        return false;
    }
    let clean_path = path.split(['?', '#']).next().unwrap_or("");
    !clean_path.split('/').any(|seg| seg == "..")
}

/// Allowed URLs for bookmarks / shortcuts (`http://`, `https://`, internal newtab/settings).
pub fn is_safe_bookmark_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || has_control_chars(trimmed) {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    lower.starts_with("http://")
        || lower.starts_with("https://")
        || is_exact_internal_target(&lower)
}

/// Resolve which internal page a custom-protocol request targets.
/// Exact matching only: `fynexo://settings-x` or `/foo/settings` are NOT settings.
pub fn resolve_internal_route(host: &str, path: &str) -> Option<&'static str> {
    let host = host.trim().to_ascii_lowercase();
    let first_seg = path
        .trim_matches('/')
        .split('/')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();

    let key = if host.is_empty() || host == "localhost" || host.ends_with(".localhost") {
        first_seg
    } else {
        host
    };

    match key.as_str() {
        "settings" => Some("settings"),
        "history" => Some("history"),
        "bookmarks" => Some("bookmarks"),
        "downloads" => Some("downloads"),
        "notes" => Some("notes"),
        "blocked" => Some("blocked"),
        "" | "newtab" => Some("newtab"),
        "hud" => Some("hud"),
        _ => None,
    }
}

/// Resolve an internal bundled font asset requested over the `fynexo` custom protocol.
pub fn resolve_internal_font_route(host: &str, path: &str) -> Option<&'static str> {
    let host = host.trim().to_ascii_lowercase();
    let trimmed_path = path.trim_matches('/');
    if trimmed_path.is_empty() || trimmed_path.split('/').any(|seg| seg == "..") {
        return None;
    }
    let clean = trimmed_path.to_ascii_lowercase();
    let font_rel = if host.is_empty() || host == "localhost" || host.ends_with(".localhost") {
        clean.strip_prefix("fonts/")?
    } else if host == "fonts" {
        clean.as_str()
    } else {
        return None;
    };

    match font_rel {
        "inter-latin.woff2" => Some("inter-latin.woff2"),
        "jetbrains-mono-latin.woff2" => Some("jetbrains-mono-latin.woff2"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn internal_origins_are_recognised() {
        assert!(is_internal_origin("fynexo://settings"));
        assert!(is_internal_origin("http://fynexo.localhost/settings"));
        assert!(is_internal_origin("https://fynexo.localhost:8080/newtab"));
        assert!(!is_internal_origin("https://example.com/"));
        assert!(!is_internal_origin("https://fynexo.localhost.evil.com/"));
        assert!(!is_internal_origin("https://evil.com/?u=fynexo.localhost"));
        assert!(!is_internal_origin(""));
    }

    #[test]
    fn external_origin_cannot_call_privileged_commands_even_with_token() {
        let evil = "https://evil.example/";
        let tok = ipc_token();
        for cmd in [
            "SAVE_RULES",
            "IMPORT_RULES_JSON",
            "IMPORT_FULL_SETUP_JSON",
            "SAVE_ADBLOCK",
            "SAVE_KEYBINDS",
            "DELETE_THEME",
            "CLEAR_SITE_DATA",
            "CLEAR_HISTORY",
            "OPEN_DATA_DIR",
            "OPEN_THEMES_DIR",
            "EXPORT_SHORTCUTS",
            "RESET_STYLES",
            "SAVE_CONFIG",
            "SAVE_STYLES",
            "LOAD_WORKSPACE",
        ] {
            assert!(!authorize_ipc(evil, &json!({"type": cmd, "__t": tok})), "{cmd} leaked");
        }
        assert!(authorize_ipc("fynexo://settings", &json!({"type": "SAVE_RULES"})));
        assert!(authorize_ipc("fynexo://settings", &json!({"type": "SAVE_CONFIG"})));
    }

    #[test]
    fn external_origin_hud_commands_require_valid_token() {
        let evil = "https://evil.example/";
        assert!(!authorize_ipc(evil, &json!({"type": "NEW_TAB"})));
        assert!(!authorize_ipc(evil, &json!({"type": "NEW_TAB", "__t": "guess"})));
        assert!(authorize_ipc(evil, &json!({"type": "NEW_TAB", "__t": ipc_token()})));
        assert!(authorize_ipc(evil, &json!({"type": "PATCH_HUD_PREFS", "__t": ipc_token()})));
        assert!(authorize_ipc(
            evil,
            &json!({"type": "OPEN_DOWNLOAD_FILE", "filename": "notes.pdf", "__t": ipc_token()})
        ));
        assert!(!authorize_ipc(evil, &json!({"type": "UNKNOWN_CMD", "__t": ipc_token()})));
    }

    #[test]
    fn windows_content_tab_policy_blocks_chrome_and_os_commands() {
        let evil = "https://evil.example/";
        let tok = ipc_token();
        for blocked in [
            "OPEN_DOWNLOAD_FILE",
            "OPEN_DOWNLOADS_DIR",
            "REVEAL_DOWNLOAD_FILE",
            "PATCH_HUD_PREFS",
            "SAVE_WORKSPACE",
            "WINDOW_CLOSE",
            "WINDOW_MINIMIZE",
            "CLOSE_ALL_TABS",
            "OPEN_CHROME_EXT_POPUP",
            "TOGGLE_CHROME_EXT",
            "SYNC_HUD_LAYOUT",
            "CONTENT_ACTION",
        ] {
            assert!(
                !authorize_ipc_with_policy(evil, true, &json!({"type": blocked, "__t": tok})),
                "{blocked} should be blocked from external content tabs"
            );
        }
        assert!(authorize_ipc_with_policy(
            evil,
            true,
            &json!({"type": "CONTENT_PAGE_META", "__t": tok})
        ));
        assert!(authorize_ipc_with_policy(
            evil,
            true,
            &json!({"type": "HUD_ACTION", "action": "open_omnibox", "__t": tok})
        ));
        assert!(!authorize_ipc_with_policy(
            evil,
            true,
            &json!({"type": "HUD_ACTION", "action": "arbitrary_action", "__t": tok})
        ));
        assert!(authorize_ipc_for_source(
            "http://fynexo.localhost/hud",
            0,
            &json!({"type": "OPEN_DOWNLOAD_FILE", "filename": "a.pdf"})
        ));
    }

    #[test]
    fn install_chrome_ext_store_requires_matching_webstore_origin() {
        let tok = ipc_token();
        let id_a = "cjpalhdlnbpafiamejdnhcphjbkeiagm";
        let id_b = "ifoakfbpdcdoeenechcleahebpibofpc";
        let evil = "https://evil.example/cjpalhdlnbpafiamejdnhcphjbkeiagm";
        assert!(!authorize_ipc(
            evil,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_a, "__t": tok})
        ));

        let cws_a = format!("https://chromewebstore.google.com/detail/ublock/{id_a}?hl=zh-CN");
        assert!(authorize_ipc(
            &cws_a,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": cws_a, "__t": tok})
        ));
        assert!(authorize_ipc(
            &cws_a,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_a, "__t": tok})
        ));
        assert!(!authorize_ipc(
            &cws_a,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_b, "__t": tok})
        ));
        assert!(!authorize_ipc(
            &cws_a,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_a})
        ));

        let edge_b = format!("https://microsoftedge.microsoft.com/addons/detail/dark/{id_b}");
        assert!(authorize_ipc(
            &edge_b,
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": edge_b, "__t": tok})
        ));
        assert!(!authorize_ipc(
            "https://chromewebstore.google.com.evil.com/detail/ublock/cjpalhdlnbpafiamejdnhcphjbkeiagm",
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_a, "__t": tok})
        ));
        assert!(authorize_ipc(
            "fynexo://settings",
            &json!({"type": "INSTALL_CHROME_EXT_STORE", "input": id_b})
        ));
    }

    #[test]
    fn tokens_are_distinct_stable_and_long() {
        assert_eq!(ipc_token(), ipc_token());
        assert_eq!(bridge_token(), bridge_token());
        assert_ne!(ipc_token(), bridge_token());
        assert_eq!(ipc_token().len(), 32);
        assert_eq!(bridge_token().len(), 32);
    }

    #[test]
    fn url_validators_block_dangerous_schemes() {
        assert!(is_safe_external_http_url("https://example.com/a"));
        assert!(!is_safe_external_http_url("http://fynexo.localhost/settings"));
        assert!(!is_safe_external_http_url("fynexo://settings"));
        assert!(!is_safe_external_http_url("http://user@fynexo.localhost/settings"));
        assert!(!is_internal_origin("http://fynexo.localhost:80@evil.com/"));
        assert!(!is_safe_navigation_target("http://fynexo.localhost/hud"));
        assert!(!is_safe_navigation_target("view-source:http://fynexo.localhost/settings"));
        assert!(!is_safe_external_http_url("file:///C:/Windows/win.ini"));
        assert!(!is_safe_external_http_url("javascript:alert(1)"));
        assert!(!is_safe_external_http_url("data:text/html,<script>"));

        assert!(is_safe_navigation_target("fynexo://settings#sec-rules"));
        assert!(!is_safe_navigation_target("fynexo://settings-evil"));
        assert!(is_safe_navigation_target("https://rust-lang.org"));
        assert!(!is_safe_navigation_target("javascript:alert(1)"));
        assert!(!is_safe_navigation_target("file:///etc/passwd"));
        assert!(!is_safe_navigation_target("data:text/html,hi"));
        assert!(!is_safe_navigation_target("https://a\r\n.com"));
        assert!(!is_safe_navigation_target("https://a.com\0"));

        assert!(is_safe_bookmark_url("https://example.com"));
        assert!(!is_safe_bookmark_url("javascript:alert(1)"));
        assert!(!is_safe_bookmark_url("data:text/html,1"));

        assert!(is_safe_chrome_extension_url(
            "chrome-extension://cjpalhdlnbpafiamejdnhcphjbkeiagm/popup.html"
        ));
        assert!(!is_safe_chrome_extension_url(
            "chrome-extension://cjpalhdlnbpafiamejdnhcphjbkeiagm/../secret.html"
        ));
        assert!(!is_safe_chrome_extension_url(
            "chrome-extension://invalidshortid/popup.html"
        ));
        assert!(!is_internal_origin(
            "chrome-extension://cjpalhdlnbpafiamejdnhcphjbkeiagm/popup.html"
        ));
    }

    #[test]
    fn route_resolution_is_exact() {
        assert_eq!(resolve_internal_route("settings", "/"), Some("settings"));
        assert_eq!(resolve_internal_route("newtab", ""), Some("newtab"));
        assert_eq!(resolve_internal_route("fynexo.localhost", "/settings"), Some("settings"));
        assert_eq!(resolve_internal_route("localhost", "/newtab"), Some("newtab"));
        assert_eq!(resolve_internal_route("localhost", "/"), Some("newtab"));
        assert_eq!(resolve_internal_route("settings-x", "/"), None);
        assert_eq!(resolve_internal_route("localhost", "/a/settings"), None);
        assert_eq!(resolve_internal_route("fynexo.localhost", "/settingsfoo"), None);
        assert_eq!(resolve_internal_route("fynexo.localhost", "/hud"), Some("hud"));
        assert!(!is_safe_navigation_target("fynexo://hud"));

        assert_eq!(
            resolve_internal_font_route("fynexo.localhost", "/fonts/inter-latin.woff2"),
            Some("inter-latin.woff2")
        );
        assert_eq!(
            resolve_internal_font_route("localhost", "/fonts/jetbrains-mono-latin.woff2"),
            Some("jetbrains-mono-latin.woff2")
        );
        assert_eq!(
            resolve_internal_font_route("fonts", "/inter-latin.woff2"),
            Some("inter-latin.woff2")
        );
        assert_eq!(
            resolve_internal_font_route("fynexo.localhost", "/fonts/../inter-latin.woff2"),
            None
        );
        assert_eq!(
            resolve_internal_font_route("fynexo.localhost", "/fonts/unknown.woff2"),
            None
        );
    }
}
