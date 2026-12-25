use std::error::Error;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use tao::event_loop::EventLoopProxy;
use wry::{PageLoadEvent, WebContext, WebViewBuilder};

#[cfg(target_os = "windows")]
use wry::WebViewBuilderExtWindows;

use crate::adblock;
#[cfg(not(target_os = "windows"))]
use crate::config::{resolved_downloads_dir, unique_download_path_in};
use crate::hud;
use crate::pages;
use crate::tabs::TabManager;
use crate::util::LockExt;

use super::events::{HudInsetLogical, HudRegionRectLogical, UserEvent};
use super::ipc::handle_ipc_message;
use super::state::AppState;
use super::url::{normalize_logical_url, to_webview_url};

const FONT_INTER_LATIN: &[u8] = include_bytes!("../../assets/fonts/inter-latin.woff2");
const FONT_JETBRAINS_MONO_LATIN: &[u8] =
    include_bytes!("../../assets/fonts/jetbrains-mono-latin.woff2");

#[cfg(target_os = "windows")]
const CSP_HUD: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' https: http: data: blob:; frame-src https: http: about:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
const CSP_SETTINGS: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' https: http: data: blob:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
const CSP_NEWTAB: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' https: http: data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

fn maybe_font_response(
    host: &str,
    path: &str,
) -> Option<wry::http::Response<std::borrow::Cow<'static, [u8]>>> {
    if path == "/user-fonts.css" || path == "user-fonts.css" {
        let css = crate::config::build_user_fonts_css().into_bytes();
        return Some(
            wry::http::Response::builder()
                .header("Content-Type", "text/css; charset=utf-8")
                .header("X-Content-Type-Options", "nosniff")
                .header("Cache-Control", "no-store")
                .body(std::borrow::Cow::Owned(css))
                .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..]))),
        );
    }
    if let Some(raw_fname) = path.strip_prefix("/user-fonts/") {
        let decoded = raw_fname.replace("%20", " ");
        if let Some((bytes, mime)) = crate::config::read_user_font_bytes(&decoded) {
            return Some(
                wry::http::Response::builder()
                    .header("Content-Type", mime)
                    .header("X-Content-Type-Options", "nosniff")
                    .header("Cache-Control", "public, max-age=86400")
                    .body(std::borrow::Cow::Owned(bytes))
                    .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..]))),
            );
        }
    }
    let name = super::security::resolve_internal_font_route(host, path)?;
    let bytes: &'static [u8] = match name {
        "inter-latin.woff2" => FONT_INTER_LATIN,
        "jetbrains-mono-latin.woff2" => FONT_JETBRAINS_MONO_LATIN,
        _ => return None,
    };
    Some(
        wry::http::Response::builder()
            .header("Content-Type", "font/woff2")
            .header("X-Content-Type-Options", "nosniff")
            .header("Cache-Control", "public, max-age=31536000, immutable")
            .header("Access-Control-Allow-Origin", "*")
            .body(std::borrow::Cow::Borrowed(bytes))
            .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..]))),
    )
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ContentBounds {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct HudRegionRect {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    pub r: i32,
}

pub struct TabWebView {
    pub webview: wry::WebView,
    pub bound_tab_id: Arc<AtomicUsize>,
    pub page_host: Arc<std::sync::RwLock<String>>,
    pub is_incognito: bool,
    pub is_container: bool,
}

pub struct TabLaunch<'a> {
    pub win_id: usize,
    pub tab_id: usize,
    pub url: &'a str,
    pub visible: bool,
    pub init_bounds: ContentBounds,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NewWindowAction {
    Deny,
    BlockPopup,
    AllowPopup,
    OpenInTab,
}

fn is_auth_or_checkout_url(lower: &str, host: &str, same_site: bool) -> bool {
    let is_auth_host = host.starts_with("auth.")
        || host.starts_with("login.")
        || host.starts_with("signin.")
        || host.starts_with("sso.")
        || host.starts_with("oauth.")
        || host.starts_with("accounts.")
        || host.starts_with("account.")
        || host.starts_with("passport.")
        || host.starts_with("id.")
        || host.ends_with(".auth0.com")
        || host.ends_with(".clerk.accounts.dev")
        || host.ends_with(".firebaseapp.com")
        || matches!(
            host,
            "accounts.google.com"
                | "login.microsoftonline.com"
                | "login.live.com"
                | "appleid.apple.com"
                | "open.weixin.qq.com"
                | "auth.alipay.com"
                | "checkout.stripe.com"
                | "github.com"
                | "discord.com"
                | "www.paypal.com"
                | "paypal.com"
                | "x.com"
                | "twitter.com"
                | "api.twitter.com"
                | "steamcommunity.com"
        );
    let has_auth_path = lower.contains("/oauth")
        || lower.contains("/authorize")
        || lower.contains("/sso/")
        || lower.contains("/signin")
        || lower.contains("/sign-in")
        || lower.contains("/login")
        || lower.contains("/session")
        || lower.contains("/auth/")
        || lower.contains("/__/auth/")
        || lower.contains("/connect/")
        || lower.contains("/saml")
        || lower.contains("/oidc")
        || lower.contains("/idp/")
        || lower.contains("/openid")
        || lower.contains("/checkout");
    // Known OAuth/checkout host OR same-site auth path (prevents random ad domains like `spam.xyz/login` from bypassing popup blocker)
    (is_auth_host && (has_auth_path || !matches!(host, "github.com" | "discord.com" | "x.com" | "twitter.com" | "paypal.com" | "www.paypal.com" | "steamcommunity.com")))
        || (same_site && has_auth_path)
}

/// Decides how to handle a `window.open` / `target="_blank"` request (stateless helper).
pub fn classify_new_window_request(url: &str, has_popup_features: bool) -> NewWindowAction {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("about:blank") {
        return NewWindowAction::AllowPopup;
    }
    if adblock::should_block_url(trimmed) {
        return NewWindowAction::Deny;
    }
    let is_safe_http = super::security::is_safe_external_http_url(trimmed);
    let is_safe_ext = super::security::is_safe_chrome_extension_url(trimmed);
    if !is_safe_http && !is_safe_ext {
        return NewWindowAction::Deny;
    }
    if has_popup_features {
        return NewWindowAction::AllowPopup;
    }
    let lower = trimmed.to_ascii_lowercase();
    let host = adblock::extract_host(&lower).unwrap_or("");
    if is_auth_or_checkout_url(&lower, host, true) {
        NewWindowAction::AllowPopup
    } else {
        NewWindowAction::OpenInTab
    }
}

/// Context-aware popup & popunder classifier used by live content tabs.
/// Enforces Site Blacklist, Content Filter, Adblock, and Smart Popup/Popunder Blocking
/// (blocking `about:blank` popunder tricks, non-auth cross-origin sized popups, and rapid bursts)
/// while keeping legitimate OAuth/checkout popups, trusted sites, and normal `<a target="_blank">` links intact.
pub fn classify_new_window_request_with_context(
    url: &str,
    source_host: &str,
    has_popup_features: bool,
    is_burst: bool,
) -> NewWindowAction {
    let trimmed = url.trim();
    let src_clean = source_host.trim().to_ascii_lowercase();
    let popup_guard_active = adblock::is_popup_blocker_enabled()
        && !src_clean.is_empty()
        && !adblock::is_popup_allowed_for_host(&src_clean);

    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("about:blank") {
        return if popup_guard_active {
            NewWindowAction::BlockPopup
        } else {
            NewWindowAction::AllowPopup
        };
    }

    // 1. Site Blacklist & Content Safety Filter block forced ad/gambling/18+ popups immediately.
    if adblock::check_navigation_access(trimmed, false).is_blocked() {
        return NewWindowAction::Deny;
    }

    // 2. Known adblock / EasyList / custom blocked domains.
    if adblock::should_block_url_for_page(trimmed, Some(&src_clean)) {
        return NewWindowAction::Deny;
    }

    let is_safe_http = super::security::is_safe_external_http_url(trimmed);
    let is_safe_ext = super::security::is_safe_chrome_extension_url(trimmed);
    if !is_safe_http && !is_safe_ext {
        return NewWindowAction::Deny;
    }

    let lower = trimmed.to_ascii_lowercase();
    let target_host = adblock::extract_host(&lower).unwrap_or("");
    let same_site = !src_clean.is_empty() && adblock::is_same_site(&src_clean, target_host);
    let is_auth = is_auth_or_checkout_url(&lower, target_host, same_site);

    if is_auth {
        return NewWindowAction::AllowPopup;
    }

    if popup_guard_active {
        // Block cross-origin sized popups (`window.open(..., 'width=...,height=...')`)
        if has_popup_features && !same_site {
            return NewWindowAction::BlockPopup;
        }
        // Block burst multi-tab spam (>1 cross-origin popup within 2.5s)
        if is_burst && !same_site {
            return NewWindowAction::BlockPopup;
        }
    }

    if has_popup_features {
        NewWindowAction::AllowPopup
    } else {
        NewWindowAction::OpenInTab
    }
}

fn parse_px_f64(raw: &str, default_val: f64) -> f64 {
    let trimmed = raw.trim();
    let num_part = trimmed.strip_suffix("px").unwrap_or(trimmed).trim();
    num_part
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && *v >= 0.0)
        .unwrap_or(default_val)
}

pub const DEFAULT_FRAME_INSET: f64 = 6.0;
pub const DEFAULT_FRAME_RADIUS: f64 = 10.0;

pub fn estimate_initial_inset(
    state: &AppState,
    active_url: &str,
    is_fullscreen: bool,
) -> HudInsetLogical {
    if is_fullscreen || !state.styles.topbar.visible_on_desktop || state.styles.topbar.auto_hide {
        return HudInsetLogical::default();
    }
    let defaults = crate::config::styles::ui_defaults();
    let layout = state.styles.topbar.layout.trim().to_ascii_lowercase();
    let is_dual_row = layout != "vertical" && layout != "single" && layout != "compact";
    let nav_h = parse_px_f64(
        &state.styles.topbar.height,
        if is_dual_row {
            36.0
        } else {
            parse_px_f64(&defaults.topbar.height, 40.0)
        },
    );
    let titlebar_h = parse_px_f64(
        &state.styles.topbar.titlebar_height,
        parse_px_f64(&defaults.topbar.titlebar_height, 36.0),
    );
    let bb = state.styles.topbar.bookmarks_bar.trim().to_ascii_lowercase();
    let is_newtab = normalize_logical_url(active_url) == "fynexo://newtab";
    let bm_shown = bb == "always" || (bb == "newtab" && is_newtab);
    let bm_extra = if bm_shown { 29.0 } else { 0.0 };
    let f = DEFAULT_FRAME_INSET;

    if layout == "vertical" {
        let vw = parse_px_f64(
            &state.styles.topbar.vertical_width,
            parse_px_f64(&defaults.topbar.vertical_width, 216.0),
        );
        let right_side = state
            .styles
            .topbar
            .vertical_side
            .trim()
            .eq_ignore_ascii_case("right");
        HudInsetLogical {
            top: nav_h + bm_extra,
            left: if right_side { f } else { vw },
            right: if right_side { vw } else { f },
            bottom: f,
        }
    } else if layout == "single" || layout == "compact" {
        HudInsetLogical {
            top: nav_h + bm_extra,
            left: f,
            right: f,
            bottom: f,
        }
    } else {
        HudInsetLogical {
            top: titlebar_h + nav_h + bm_extra,
            left: f,
            right: f,
            bottom: f,
        }
    }
}

pub fn compute_frame_cutout(
    cb: ContentBounds,
    sf: f64,
    frame_radius_logical: f64,
) -> Option<HudRegionRect> {
    if !frame_radius_logical.is_finite() || frame_radius_logical <= 0.5 || cb.width < 8 || cb.height < 8 {
        return None;
    }
    let scale = if sf.is_finite() && sf > 0.1 { sf } else { 1.0 };
    // Floor so the cutout stays strictly inside the CSS 1px opaque border at fractional DPI (1.25x / 1.5x)
    // instead of exposing a sub-pixel transparent strip of the HUD HWND along the bottom/corners.
    let border_px = scale.floor().max(1.0) as i32;
    let w = (cb.width as i32 - border_px * 2).max(0);
    let h = (cb.height as i32 - border_px * 2).max(0);
    if w <= 2 || h <= 2 {
        return None;
    }
    let r = ((frame_radius_logical * scale).round() as i32 - border_px).max(1);
    Some(HudRegionRect {
        x: cb.x + border_px,
        y: cb.y + border_px,
        w,
        h,
        r,
    })
}

pub fn estimate_initial_regions(
    inset: HudInsetLogical,
    win_w_logical: f64,
    win_h_logical: f64,
) -> Vec<HudRegionRectLogical> {
    let mut regions = Vec::new();
    let lw = win_w_logical.max(1.0);
    let lh = win_h_logical.max(1.0);
    if inset.top > 0.5 {
        regions.push(HudRegionRectLogical {
            x: 0.0,
            y: 0.0,
            w: lw,
            h: inset.top,
            r: 0.0,
        });
    }
    if inset.left > 0.5 {
        regions.push(HudRegionRectLogical {
            x: 0.0,
            y: inset.top.max(0.0),
            w: inset.left,
            h: (lh - inset.top.max(0.0)).max(1.0),
            r: 0.0,
        });
    }
    regions
}

pub fn compute_content_bounds(
    win_w: u32,
    win_h: u32,
    sf: f64,
    inset: HudInsetLogical,
) -> ContentBounds {
    let scale = if sf.is_finite() && sf > 0.1 { sf } else { 1.0 };
    let w = win_w.max(1) as i32;
    let h = win_h.max(1) as i32;
    let x = ((inset.left.max(0.0) * scale).round() as i32).clamp(0, w.saturating_sub(1));
    let y = ((inset.top.max(0.0) * scale).round() as i32).clamp(0, h.saturating_sub(1));
    let r = (inset.right.max(0.0) * scale).round() as i32;
    let b = (inset.bottom.max(0.0) * scale).round() as i32;
    ContentBounds {
        x,
        y,
        width: (w - x - r).max(1) as u32,
        height: (h - y - b).max(1) as u32,
    }
}

pub fn logical_regions_to_physical(
    regions: &[HudRegionRectLogical],
    win_w: u32,
    win_h: u32,
    sf: f64,
    content_bounds: ContentBounds,
) -> Vec<HudRegionRect> {
    let scale = if sf.is_finite() && sf > 0.1 { sf } else { 1.0 };
    let max_w = win_w as i32;
    let max_h = win_h as i32;
    let mut out = Vec::with_capacity(regions.len());
    for reg in regions {
        let mut x = (reg.x * scale).round() as i32;
        let mut y = (reg.y * scale).round() as i32;
        let mut x2 = ((reg.x + reg.w) * scale).round() as i32;
        let mut y2 = ((reg.y + reg.h) * scale).round() as i32;

        // Snap contiguous HUD base bars directly to content_bounds to eliminate 1px DPI seams.
        if reg.r <= 0.1 {
            let right_edge = content_bounds.x + content_bounds.width as i32;
            if x <= 1
                && y <= 1
                && content_bounds.y > 0
                && (y2 - content_bounds.y).abs() <= 2
                && x2 >= max_w.saturating_sub(2)
            {
                x = 0;
                y = 0;
                x2 = max_w;
                y2 = content_bounds.y;
            } else if x <= 1
                && content_bounds.x > 0
                && (x2 - content_bounds.x).abs() <= 2
                && y2 >= max_h.saturating_sub(2)
            {
                x = 0;
                y = content_bounds.y;
                x2 = content_bounds.x;
                y2 = max_h;
            } else if right_edge < max_w
                && (x - right_edge).abs() <= 2
                && x2 >= max_w.saturating_sub(2)
                && y2 >= max_h.saturating_sub(2)
            {
                x = right_edge;
                y = content_bounds.y;
                x2 = max_w;
                y2 = max_h;
            }
        }

        x = x.clamp(0, max_w);
        y = y.clamp(0, max_h);
        x2 = x2.clamp(0, max_w);
        y2 = y2.clamp(0, max_h);
        let w = x2 - x;
        let h = y2 - y;
        if w > 0 && h > 0 {
            out.push(HudRegionRect {
                x,
                y,
                w,
                h,
                r: (reg.r.max(0.0) * scale).round() as i32,
            });
        }
    }
    out
}

fn is_local_dev_host(host: &str) -> bool {
    adblock::is_local_dev_host(host)
}

pub(crate) fn site_override_key_for_url(raw_url: &str) -> Option<String> {
    if super::security::is_internal_origin(raw_url) {
        return None;
    }
    let lower = raw_url.trim().to_ascii_lowercase();
    let rest = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))?;
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let (hostname, port) = if let Some(after_bracket) = host_port.strip_prefix('[') {
        if let Some((ip6, tail)) = after_bracket.split_once(']') {
            let p = tail.strip_prefix(':').unwrap_or("");
            (format!("[{}]", ip6), p)
        } else {
            (host_port.to_string(), "")
        }
    } else if let Some((h, p)) = host_port.rsplit_once(':') {
        (h.to_string(), p)
    } else {
        (host_port.to_string(), "")
    };
    if hostname.is_empty() {
        return None;
    }
    if !port.is_empty() && (is_local_dev_host(&hostname) || (port != "80" && port != "443")) {
        Some(format!("{}:{}", hostname, port))
    } else {
        Some(hostname)
    }
}

pub fn effective_zoom_for_url(state: &AppState, raw_url: &str) -> f64 {
    let base = state.config.default_zoom;
    let z = site_override_key_for_url(raw_url)
        .and_then(|key| state.config.site_overrides.get(&key))
        .and_then(|ov| ov.zoom)
        .unwrap_or(base);
    z.clamp(0.5, 2.5)
}

#[cfg(target_os = "windows")]
#[derive(Clone, Debug)]
pub struct BootBrowserArgs {
    pub hw_accel: bool,
    pub disable_bfcache: bool,
    pub proxy_mode: String,
    pub proxy_server: String,
    pub proxy_rules_mode: String,
    pub proxy_rules_domains: Vec<String>,
    pub enable_quic: bool,
    pub parallel_downloads: bool,
    pub cdp_port: u16,
    pub doh_mode: String,
    pub doh_custom_url: String,
    pub webrtc_ip_policy: String,
}

#[cfg(target_os = "windows")]
impl BootBrowserArgs {
    pub fn from_state(st: &AppState) -> Self {
        Self {
            hw_accel: st.boot_hw_accel,
            disable_bfcache: st.boot_disable_bfcache,
            proxy_mode: st.boot_proxy_mode.clone(),
            proxy_server: st.boot_proxy_server.clone(),
            proxy_rules_mode: st.boot_proxy_rules_mode.clone(),
            proxy_rules_domains: st.boot_proxy_rules_domains.clone(),
            enable_quic: st.boot_enable_quic,
            parallel_downloads: st.boot_parallel_downloads,
            cdp_port: st.boot_cdp_port,
            doh_mode: st.boot_doh_mode.clone(),
            doh_custom_url: st.boot_doh_custom_url.clone(),
            webrtc_ip_policy: st.boot_webrtc_ip_policy.clone(),
        }
    }
}

#[cfg(target_os = "windows")]
fn proxy_server_to_pac_directive(clean_server: &str) -> String {
    let low = clean_server.to_ascii_lowercase();
    if let Some(rest) = low.strip_prefix("socks5://").or_else(|| low.strip_prefix("socks://")) {
        let hp = &clean_server[clean_server.len() - rest.len()..].trim_end_matches('/');
        format!("SOCKS5 {}; SOCKS {}", hp, hp)
    } else if let Some(rest) = low.strip_prefix("https://") {
        let hp = &clean_server[clean_server.len() - rest.len()..].trim_end_matches('/');
        format!("HTTPS {}", hp)
    } else if let Some(rest) = low.strip_prefix("http://") {
        let hp = &clean_server[clean_server.len() - rest.len()..].trim_end_matches('/');
        format!("PROXY {}", hp)
    } else {
        format!("PROXY {}", clean_server.trim_end_matches('/'))
    }
}

/// Writes Chromium/WebView2 DNS-over-HTTPS preferences (`dns_over_https.mode` and
/// `dns_over_https.templates`) into `<profile_dir>/EBWebView/Local State` before WebView2 boots.
/// Chromium does not read DoH from CLI flags, so persisting Local State is the reliable native path.
#[cfg(target_os = "windows")]
pub fn sync_windows_doh_local_state(
    profile_dir: &std::path::Path,
    doh_mode: &str,
    doh_custom_url: &str,
) {
    let eb_dir = profile_dir.join("EBWebView");
    let local_state_path = eb_dir.join("Local State");
    let (mode_val, templates_val) = match doh_mode.trim().to_ascii_lowercase().as_str() {
        "off" => ("off", String::new()),
        "cloudflare" => (
            "secure",
            "https://cloudflare-dns.com/dns-query".to_string(),
        ),
        "google" => ("secure", "https://dns.google/dns-query".to_string()),
        "quad9" => ("secure", "https://dns.quad9.net/dns-query".to_string()),
        "custom" => {
            let clean = crate::config::AppConfig::sanitize_doh_custom_url(doh_custom_url);
            if clean.is_empty() {
                ("automatic", String::new())
            } else {
                ("secure", clean)
            }
        }
        _ => ("automatic", String::new()),
    };

    let mut root: serde_json::Value = std::fs::read_to_string(&local_state_path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .filter(|v: &serde_json::Value| v.is_object())
        .unwrap_or_else(|| serde_json::json!({}));

    let Some(obj) = root.as_object_mut() else {
        return;
    };
    let doh_obj = obj
        .entry("dns_over_https")
        .or_insert_with(|| serde_json::json!({}));
    if !doh_obj.is_object() {
        *doh_obj = serde_json::json!({});
    }
    if let Some(m) = doh_obj.as_object_mut() {
        let cur_mode = m.get("mode").and_then(|v| v.as_str()).unwrap_or("");
        let cur_tpl = m.get("templates").and_then(|v| v.as_str()).unwrap_or("");
        if cur_mode == mode_val && cur_tpl == templates_val {
            return;
        }
        m.insert(
            "mode".to_string(),
            serde_json::Value::String(mode_val.to_string()),
        );
        m.insert(
            "templates".to_string(),
            serde_json::Value::String(templates_val),
        );
    }

    let _ = std::fs::create_dir_all(&eb_dir);
    if let Ok(bytes) = serde_json::to_vec(&root) {
        let _ = std::fs::write(&local_state_path, bytes);
    }
}

#[cfg(target_os = "windows")]
pub fn windows_browser_args(cfg: &BootBrowserArgs) -> String {
    let gpu_args = if cfg.hw_accel {
        "--enable-gpu-rasterization --enable-zero-copy"
    } else {
        "--disable-gpu-rasterization --disable-gpu-compositing"
    };
    let proxy_arg = match cfg.proxy_mode.trim().to_ascii_lowercase().as_str() {
        "direct" => " --no-proxy-server".to_string(),
        "custom" => {
            let clean = crate::config::AppConfig::sanitize_proxy_server(&cfg.proxy_server);
            if clean.is_empty() {
                String::new()
            } else {
                let domains = crate::config::AppConfig::sanitize_proxy_domains(&cfg.proxy_rules_domains);
                let rules_mode = crate::config::AppConfig::normalize_proxy_rules_mode(&cfg.proxy_rules_mode);
                if rules_mode == "proxy_only" && !domains.is_empty() {
                    let pac_dir = proxy_server_to_pac_directive(&clean);
                    let domains_json = serde_json::to_string(&domains).unwrap_or_else(|_| "[]".to_string());
                    let pac = format!(
                        "function FindProxyForURL(u,h){{h=(h||\"\").toLowerCase();var d={};for(var i=0;i<d.length;i++){{if(h===d[i]||dnsDomainIs(h,\".\"+d[i]))return \"{}; DIRECT\";}}return \"DIRECT\";}}",
                        domains_json, pac_dir
                    );
                    let b64 = super::sync::base64_encode(pac.as_bytes());
                    format!(" --proxy-pac-url=data:application/x-ns-proxy-autoconfig;base64,{}", b64)
                } else if rules_mode == "proxy_except" && !domains.is_empty() {
                    let mut bypass = vec![
                        "<local>".to_string(),
                        "localhost".to_string(),
                        "127.0.0.1".to_string(),
                        "::1".to_string(),
                    ];
                    for d in domains {
                        bypass.push(d.clone());
                        bypass.push(format!("*.{}", d));
                    }
                    format!(
                        " --proxy-server={} --proxy-bypass-list={}",
                        clean,
                        bypass.join(";")
                    )
                } else {
                    format!(" --proxy-server={}", clean)
                }
            }
        }
        _ => String::new(),
    };
    let quic_arg = if cfg.enable_quic {
        "--enable-quic"
    } else {
        "--disable-quic"
    };
    let parallel_feat = if cfg.parallel_downloads {
        ",ParallelDownloading"
    } else {
        ""
    };
    let cdp_arg = if cfg.cdp_port > 0 {
        format!(
            " --remote-debugging-port={} --remote-allow-origins=http://127.0.0.1:{}",
            cfg.cdp_port, cfg.cdp_port
        )
    } else {
        String::new()
    };
    let webrtc_arg = match cfg.webrtc_ip_policy.as_str() {
        "disable_non_proxied_udp" => {
            " --force-webrtc-ip-handling-policy=disable_non_proxied_udp".to_string()
        }
        "default_public_interface_only" => {
            " --force-webrtc-ip-handling-policy=default_public_interface_only".to_string()
        }
        _ => String::new(),
    };
    let bfcache_disable = if cfg.disable_bfcache {
        ",BackForwardCache"
    } else {
        ""
    };
    format!(
        "{}{}{}{} {} \
        --enable-smooth-scrolling \
        --disable-background-networking \
        --disable-component-update \
        --disable-domain-reliability \
        --disable-breakpad \
        --no-default-browser-check \
        --no-first-run \
        --disable-features=msWebOOUI,msPdfOOUI,Prerender2,TopicsAPI,Translate,MediaRouter,OptimizationHints{} \
        --enable-features=OverlayScrollbar,OverlayScrollbarWinStyle,OverlayScrollbarWinStyleAnimation,FluentOverlayScrollbar{}",
        gpu_args, proxy_arg, cdp_arg, webrtc_arg, quic_arg, bfcache_disable, parallel_feat
    )
}

pub fn build_tab_webview(
    window: &tao::window::Window,
    web_context: &mut WebContext,
    launch: TabLaunch<'_>,
    app_state: &Arc<Mutex<AppState>>,
    tab_manager: &Arc<Mutex<TabManager>>,
    event_proxy: &EventLoopProxy<UserEvent>,
) -> Result<TabWebView, Box<dyn Error>> {
    let win_id = launch.win_id;
    let target_url = launch.url;
    let bound_tab_id = Arc::new(AtomicUsize::new(launch.tab_id));
    let (initial_tabs, tm_incog, tab_is_private) = {
        let tm = tab_manager.lock_safe();
        (
            tm.get_state(),
            tm.is_incognito(),
            tm.is_tab_private_ephemeral(launch.tab_id),
        )
    };
    #[cfg(target_os = "windows")]
    let (
        initial_script,
        boot_browser_args,
        boot_chrome_ext,
        adblock_cfg,
        incognito,
        password_autosave,
        general_autofill,
        resolved_ua,
        default_zoom,
        allow_devtools,
        prefer_dark,
    ) = {
        let mut st = app_state.lock_safe();
        let _ = st.reload_if_changed();
        let role = hud::HudRole::ContentTab;
        let script = hud::generate_hud_script_for_role(&st, Some(&initial_tabs), role);
        let zoom = effective_zoom_for_url(&st, target_url);
        let incog = st.config.incognito || tm_incog || tab_is_private;
        let dark = st.prefers_dark_color_scheme();
        (
            script,
            BootBrowserArgs::from_state(&st),
            st.boot_chrome_ext_enabled,
            st.adblock.clone(),
            incog,
            st.config.password_autosave && !incog,
            st.config.general_autofill && !incog,
            st.config.resolved_user_agent(),
            zoom,
            true,
            dark,
        )
    };
    #[cfg(not(target_os = "windows"))]
    let (incognito, resolved_ua, default_zoom, allow_devtools, initial_script) = {
        let mut st = app_state.lock_safe();
        let _ = st.reload_if_changed();
        let script = hud::generate_hud_script_from_state(&st, Some(&initial_tabs));
        let zoom = effective_zoom_for_url(&st, target_url);
        (
            st.config.incognito || tm_incog || tab_is_private,
            st.config.resolved_user_agent(),
            zoom,
            true,
            script,
        )
    };

    #[cfg(target_os = "windows")]
    let bg_rgba = if prefer_dark { (17, 19, 24, 255) } else { (247, 248, 251, 255) };
    #[cfg(not(target_os = "windows"))]
    let bg_rgba = (17, 19, 24, 255);

    let mut builder = WebViewBuilder::new_with_web_context(web_context)
        .with_background_color(bg_rgba)
        .with_visible(launch.visible)
        .with_incognito(incognito)
        .with_back_forward_navigation_gestures(true);

    if let Some(ref ua) = resolved_ua {
        builder = builder.with_user_agent(ua);
    }

    #[cfg(target_os = "windows")]
    {
        let args = windows_browser_args(&boot_browser_args);
        builder = builder
            .with_additional_browser_args(&args)
            .with_browser_extensions_enabled(boot_chrome_ext)
            .with_theme(if prefer_dark { wry::Theme::Dark } else { wry::Theme::Light });
    }

    // Intercept New Window Requests (target="_blank", window.open):
    // - Block ad popups & dangerous schemes
    // - Allow OAuth/SSO/sized popups natively to preserve `window.opener`
    // - Convert normal target="_blank" links into internal Fynexo tabs
    let proxy_for_new_window = event_proxy.clone();
    let page_host: Arc<std::sync::RwLock<String>> = Arc::new(std::sync::RwLock::new(
        adblock::extract_host(target_url)
            .map(|h| h.to_ascii_lowercase())
            .unwrap_or_default(),
    ));

    let tabs_for_new_window = Arc::clone(tab_manager);
    let tab_id_for_new_window = Arc::clone(&bound_tab_id);
    let state_for_new_window = Arc::clone(app_state);
    let page_host_for_new_window = Arc::clone(&page_host);
    let last_popup_at: Arc<Mutex<Option<std::time::Instant>>> = Arc::new(Mutex::new(None));
    builder = builder.with_new_window_req_handler(move |url, features| {
        #[cfg(target_os = "windows")]
        if adblock::launch_external_scheme_windows(&url) {
            return wry::NewWindowResponse::Deny;
        }
        let has_popup_features = features.size.is_some() || features.position.is_some();
        let src_host = page_host_for_new_window
            .read()
            .ok()
            .map(|g| g.clone())
            .unwrap_or_default();
        let now = std::time::Instant::now();
        // 650ms burst window catches single-click multi-tab spam without false-positiving on manual rapid link clicking.
        let is_burst = {
            let mut last = last_popup_at.lock_safe();
            let burst = last
                .map(|prev| now.duration_since(prev) < std::time::Duration::from_millis(650))
                .unwrap_or(false);
            *last = Some(now);
            burst
        };
        match classify_new_window_request_with_context(&url, &src_host, has_popup_features, is_burst)
        {
            NewWindowAction::Deny => {
                if adblock::should_block_url_for_page(&url, Some(&src_host))
                    || adblock::check_navigation_access(&url, false).is_blocked()
                {
                    adblock::record_block();
                }
                wry::NewWindowResponse::Deny
            }
            NewWindowAction::BlockPopup => {
                adblock::record_block();
                let _ = proxy_for_new_window.send_event(UserEvent::PopupBlocked {
                    win_id,
                    source_host: src_host,
                    target_url: url,
                });
                wry::NewWindowResponse::Deny
            }
            NewWindowAction::AllowPopup => wry::NewWindowResponse::Allow,
            NewWindowAction::OpenInTab => {
                let (clean_urls, https_first, pre_ephemeral) = {
                    let st = state_for_new_window.lock_safe();
                    (
                        st.config.clean_urls,
                        st.config.https_first,
                        crate::config::privacy_filter::should_skip_history_url(&url, &st.config),
                    )
                };
                let norm = normalize_logical_url(&url);
                let cleaned = super::url::sanitize_and_clean_url(&norm, clean_urls);
                let logical = if https_first && cleaned.starts_with("http://") {
                    let h = adblock::extract_host(&cleaned).unwrap_or("");
                    if !h.is_empty()
                        && !matches!(h, "localhost" | "127.0.0.1" | "0.0.0.0" | "fynexo.localhost")
                        && !h.ends_with(".local")
                        && !h.ends_with(".lan")
                    {
                        format!("https://{}", &cleaned["http://".len()..])
                    } else {
                        cleaned
                    }
                } else {
                    cleaned
                };
                adblock::set_active_page_url(&logical);
                let (new_id, nav_url) = {
                    let mut tm = tabs_for_new_window.lock_safe();
                    let src_tid = tab_id_for_new_window.load(Ordering::Acquire);
                    let src_private = tm.is_tab_private_ephemeral(src_tid);
                    let src_container = tm.tab_container(src_tid);
                    let (nid, nurl) =
                        tm.new_tab_with_options(&logical, true, pre_ephemeral || src_private);
                    if !src_container.is_empty() {
                        tm.set_tab_container(nid, &src_container);
                    }
                    (nid, nurl)
                };
                let _ = proxy_for_new_window.send_event(UserEvent::SwitchTab {
                    win_id,
                    id: new_id,
                    url: nav_url,
                });
                let _ = proxy_for_new_window.send_event(UserEvent::SyncTabs(win_id));
                wry::NewWindowResponse::Deny
            }
        }
    });

    // Main-Frame Navigation Guard: Block Site Blacklist, Content Filter, Ad Redirects, Data-URI Phishing, Skip Outbound Interstitials & Route External Schemes Safely
    #[allow(unused_variables)]
    let proxy_for_nav = event_proxy.clone();
    let page_host_for_nav = Arc::clone(&page_host);
    #[cfg(not(target_os = "android"))]
    let tab_id_for_nav = Arc::clone(&bound_tab_id);
    #[cfg(not(target_os = "android"))]
    let tabs_for_nav = Arc::clone(tab_manager);
    let last_cleaned_nav: Mutex<Option<(String, std::time::Instant)>> = Mutex::new(None);
    builder = builder.with_navigation_handler(move |url| {
        let lower = url.to_ascii_lowercase();
        let is_view_source = lower
            .strip_prefix("view-source:")
            .is_some_and(|r| r.starts_with("http://") || r.starts_with("https://"));
        let is_standard = lower.starts_with("http://")
            || lower.starts_with("https://")
            || is_view_source
            || lower.starts_with("fynexo://")
            || super::security::is_safe_chrome_extension_url(&url)
            || super::os_integration::is_safe_local_document_file_url(&url)
            || super::os_integration::is_allowed_dropped_file_url(&url)
            || lower.starts_with("about:")
            || lower.starts_with("blob:")
            || lower.starts_with("javascript:");

        if !is_standard {
            #[cfg(target_os = "windows")]
            if adblock::launch_external_scheme_windows(&url) {
                let _ =
                    proxy_for_nav.send_event(UserEvent::Toast("Opened in system app".to_string()));
            }
            return false;
        }

        let nav_host = adblock::extract_host(&url)
            .map(|h| h.to_ascii_lowercase())
            .unwrap_or_default();
        if lower.starts_with("http://") || lower.starts_with("https://") {
            let access = adblock::check_navigation_access(&url, false);
            if access.is_blocked() {
                adblock::record_block();
                let blocked_url = pages::build_blocked_url(access.reason_code(), &nav_host, &url);
                let _ = proxy_for_nav.send_event(UserEvent::Navigate {
                    win_id,
                    url: blocked_url,
                });
                return false;
            }
        }
        if adblock::should_block_url_for_page(&url, Some(&nav_host)) {
            adblock::record_block();
            return false;
        }

        if (lower.starts_with("http://") || lower.starts_with("https://"))
            && adblock::is_clean_urls_enabled()
        {
            #[cfg(target_os = "android")]
            let is_active_pane = true;
            #[cfg(not(target_os = "android"))]
            let is_active_pane = {
                let tid = tab_id_for_nav.load(Ordering::Acquire);
                tid == 0 || tabs_for_nav.lock_safe().active_id == tid
            };
            if is_active_pane {
                let base_target = super::url::unwrap_redirect_url(&url).unwrap_or_else(|| url.clone());
                let cleaned = super::url::sanitize_and_clean_url(&base_target, true);
                if cleaned != url && super::security::is_safe_navigation_target(&cleaned) {
                    let is_recent_loop = if let Ok(mut guard) = last_cleaned_nav.lock() {
                        let repeated = guard.as_ref().is_some_and(|(prev, at)| {
                            prev == &cleaned && at.elapsed() < std::time::Duration::from_secs(3)
                        });
                        if !repeated {
                            *guard = Some((cleaned.clone(), std::time::Instant::now()));
                        }
                        repeated
                    } else {
                        false
                    };
                    if !is_recent_loop {
                        let _ = proxy_for_nav.send_event(UserEvent::Navigate {
                            win_id,
                            url: cleaned,
                        });
                        return false;
                    }
                }
            }
        }

        if lower.starts_with("http://")
            || lower.starts_with("https://")
            || lower.starts_with("fynexo://")
        {
            if let Ok(mut guard) = page_host_for_nav.write() {
                *guard = nav_host;
            }
        }

        true
    });

    // Native File Download Handlers (macOS/Linux WebKit; Windows uses rich ICoreWebView2_4 below)
    #[cfg(not(target_os = "windows"))]
    {
        let proxy_for_dl_start = event_proxy.clone();
        let state_for_dl = Arc::clone(app_state);
        builder = builder.with_download_started_handler(move |_url, dest_path| {
            let suggested = dest_path
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("download.bin");
            let custom_dir = state_for_dl.lock_safe().config.downloads_dir.clone();
            let base_dir = resolved_downloads_dir(&custom_dir);
            let final_path = unique_download_path_in(&base_dir, suggested);
            let display_name = final_path
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("file")
                .to_string();
            let saved_str = final_path.to_string_lossy().to_string();
            *dest_path = final_path;
            let _ = proxy_for_dl_start.send_event(UserEvent::DownloadUpdate {
                id: 0,
                name: display_name,
                status: "downloading".to_string(),
                bytes_received: 0,
                total_bytes: 0,
                speed_bps: 0,
                saved_path: Some(saved_str),
                url: Some(_url.to_string()),
            });
            true
        });

        let proxy_for_dl_done = event_proxy.clone();
        builder = builder.with_download_completed_handler(move |_url, path_opt, success| {
            let name = path_opt
                .as_ref()
                .and_then(|p| p.file_name())
                .and_then(|s| s.to_str())
                .unwrap_or("file")
                .to_string();
            let saved_path = path_opt.map(|p| p.to_string_lossy().to_string());
            let _ = proxy_for_dl_done.send_event(UserEvent::DownloadUpdate {
                id: 0,
                name,
                status: if success {
                    "completed".to_string()
                } else {
                    "failed".to_string()
                },
                bytes_received: 0,
                total_bytes: 0,
                speed_bps: 0,
                saved_path,
                url: None,
            });
        });
    }

    // Restore per-tab reading scroll depth & reveal pending tabs after page load finishes
    let tab_id_for_load = Arc::clone(&bound_tab_id);
    let proxy_for_load = event_proxy.clone();
    let page_host_for_load = Arc::clone(&page_host);
    builder = builder.with_on_page_load_handler(move |event, page_url| {
        let norm = normalize_logical_url(&page_url);
        if matches!(norm.as_str(), "about:blank" | "") {
            return;
        }
        if let Ok(mut guard) = page_host_for_load.write() {
            *guard = adblock::extract_host(&norm)
                .map(|h| h.to_ascii_lowercase())
                .unwrap_or_default();
        }
        let tid = tab_id_for_load.load(Ordering::Acquire);
        if tid == 0 {
            return;
        }
        match event {
            PageLoadEvent::Started => {
                let _ = proxy_for_load.send_event(UserEvent::PageStarted {
                    win_id,
                    tab_id: tid,
                    url: norm,
                });
            }
            PageLoadEvent::Finished => {
                let _ = proxy_for_load.send_event(UserEvent::PageFinished {
                    win_id,
                    tab_id: tid,
                    url: norm,
                });
            }
        }
    });

    // Custom URI Scheme: fynexo://newtab, fynexo://settings, & bundled /fonts/*.woff2
    let state_for_proto = Arc::clone(app_state);
    builder = builder.with_custom_protocol("fynexo".to_string(), move |_id, req| {
        let host = req.uri().host().unwrap_or("");
        let path = req.uri().path();
        if let Some(font_resp) = maybe_font_response(host, path) {
            return font_resp;
        }
        let route = super::security::resolve_internal_route(host, path);
        let is_settings = route == Some("settings");
        let is_newtab = route == Some("newtab");
        let is_history = route == Some("history");
        let is_bookmarks = route == Some("bookmarks");
        let is_downloads = route == Some("downloads");
        let is_notes = route == Some("notes");
        let is_blocked = route == Some("blocked");

        if is_settings
            || is_newtab
            || is_history
            || is_bookmarks
            || is_downloads
            || is_notes
            || is_blocked
        {
            let html = {
                let mut st = state_for_proto.lock_safe();
                let _ = st.reload_if_changed();
                if is_settings {
                    let payload = st.payload();
                    drop(st);
                    pages::settings_html(&payload)
                } else if is_history {
                    let boot_json = st.history_boot_json();
                    drop(st);
                    pages::history_html_from_json(&boot_json)
                } else if is_bookmarks {
                    let boot_json = st.bookmarks_boot_json();
                    drop(st);
                    pages::bookmarks_html_from_json(&boot_json)
                } else if is_downloads {
                    let boot_json = st.downloads_boot_json();
                    drop(st);
                    pages::downloads_html_from_json(&boot_json)
                } else if is_notes {
                    let boot_json = st.notes_boot_json();
                    drop(st);
                    pages::notes_html_from_json(&boot_json)
                } else if is_blocked {
                    let theme = st.resolve_active_theme();
                    let zh = crate::i18n::is_zh_locale(&st.config.language);
                    let pin_locked = st.is_shield_pin_locked();
                    drop(st);
                    let query = req.uri().query().unwrap_or("");
                    let (reason, bhost, btarget) = pages::parse_blocked_query(query);
                    pages::blocked_html(&reason, &bhost, &btarget, &theme, zh, pin_locked)
                } else {
                    let boot_json = st.newtab_boot_json();
                    drop(st);
                    pages::newtab_html_from_json(&boot_json)
                }
            };
            wry::http::Response::builder()
                .header("Content-Type", "text/html; charset=utf-8")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", if is_settings { CSP_SETTINGS } else { CSP_NEWTAB })
                .header("Cache-Control", "no-store")
                .body(std::borrow::Cow::from(html.into_bytes()))
                .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..])))
        } else {
            let not_found = r##"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>404 — Page Not Found · Fynexo</title>
<style>
  *,*::before,*::after{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:#09090b;color:#f4f4f6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{width:100%;max-width:420px;background:#18181b;border:1px solid #27272a;border-top-color:#3f3f46;border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:14px}
  .badge{align-self:flex-start;font-family:"JetBrains Mono",ui-monospace,Consolas,monospace;font-size:11px;font-weight:600;color:#818cf8;background:rgba(99,102,241,0.14);border:1px solid rgba(99,102,241,0.3);border-radius:6px;padding:2px 8px;letter-spacing:.03em}
  h1{margin:0;font-size:18px;font-weight:600;letter-spacing:-.02em;color:#f4f4f6}
  p{margin:0;font-size:13px;line-height:1.55;color:#a1a1aa}
  .btn{margin-top:4px;align-self:flex-start;height:32px;padding:0 14px;border-radius:8px;border:1px solid #6366f1;background:#6366f1;color:#fff;font-size:12.5px;font-weight:500;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
  .btn:hover{background:#4f46e5;border-color:#4f46e5}
</style>
</head>
<body>
  <main class="card">
    <span class="badge">404</span>
    <h1>Internal page not found</h1>
    <p>This internal Studio route doesn't exist or has moved. Return to the Start Page to continue browsing.</p>
    <a class="btn" href="fynexo://newtab">Back to Start Page</a>
  </main>
</body>
</html>"##;
            wry::http::Response::builder()
                .status(404)
                .header("Content-Type", "text/html; charset=utf-8")
                .body(std::borrow::Cow::from(not_found.as_bytes()))
                .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..])))
        }
    });

    let initial_url = to_webview_url(target_url);

    let state_for_ipc = Arc::clone(app_state);
    let tabs_for_ipc = Arc::clone(tab_manager);
    let proxy_for_ipc = event_proxy.clone();
    let tab_id_for_ipc = Arc::clone(&bound_tab_id);

    let builder = builder
        .with_devtools(allow_devtools)
        .with_initialization_script_for_main_only(&initial_script, true)
        .with_ipc_handler(move |req| {
            let tid = tab_id_for_ipc.load(Ordering::Acquire);
            if tid == 0 {
                return;
            }
            let origin = req.uri().to_string();
            handle_ipc_message(
                win_id,
                tid,
                &origin,
                req.body(),
                &state_for_ipc,
                &tabs_for_ipc,
                &proxy_for_ipc,
            );
        });

    #[cfg(target_os = "windows")]
    let webview = {
        // Defer initial navigation on Windows until color scheme, adblock, UA, and
        // downloads/permissions handlers are attached so the very first HTTP request
        // inherits the active dark/light preference and adblock rules with zero flash.
        let wv = builder
            .with_bounds(physical_bounds_rect(launch.init_bounds))
            .build_as_child(window)?;
        enable_clip_siblings(&wv);
        sync_webview_bounds_rect(&wv, launch.init_bounds);
        wv
    };

    #[cfg(not(target_os = "windows"))]
    let webview = {
        let _ = launch.init_bounds;
        builder.with_url(&initial_url).build(window)?
    };

    let tab_id_for_win = Arc::clone(&bound_tab_id);
    let proxy_for_win = event_proxy.clone();

    #[cfg(not(target_os = "windows"))]
    let _ = (&tab_id_for_win, &proxy_for_win);

    #[cfg(target_os = "windows")]
    {
        adblock::apply_windows_color_scheme(&webview, prefer_dark);
        adblock::attach_windows_adblock(&webview, &adblock_cfg, Arc::clone(&page_host));
        if resolved_ua.is_some() {
            adblock::apply_windows_user_agent(&webview, resolved_ua.as_deref());
        }
        adblock::attach_windows_resilience(
            &webview,
            password_autosave,
            general_autofill,
            win_id,
            tab_id_for_win,
            proxy_for_win.clone(),
        );
        super::downloads::attach_windows_downloads(&webview, Arc::clone(app_state), proxy_for_win.clone());
        super::downloads::attach_windows_permissions(&webview, Arc::clone(app_state));
        super::downloads::attach_windows_fullscreen(&webview, win_id, proxy_for_win);
        super::downloads::attach_windows_audio_state(
            &webview,
            win_id,
            Arc::clone(&bound_tab_id),
            event_proxy.clone(),
        );
        super::downloads::attach_windows_context_menu(
            &webview,
            win_id,
            Arc::clone(&bound_tab_id),
            event_proxy.clone(),
        );
        adblock::attach_windows_accelerators(
            &webview,
            win_id,
            Arc::clone(app_state),
            Arc::clone(tab_manager),
            event_proxy.clone(),
        );
        super::cdp::attach_windows_local_cert_handler(
            &webview,
            Arc::clone(app_state),
            event_proxy.clone(),
        );
        if (default_zoom - 1.0).abs() > 0.01 {
            let _ = webview.zoom(default_zoom);
        }
        let _ = webview.load_url(&initial_url);
    }

    #[cfg(not(target_os = "windows"))]
    if (default_zoom - 1.0).abs() > 0.01 {
        let _ = webview.zoom(default_zoom);
    }

    let is_container = !tab_manager.lock_safe().tab_container(launch.tab_id).is_empty();
    Ok(TabWebView {
        webview,
        bound_tab_id,
        page_host,
        is_incognito: incognito,
        is_container,
    })
}

/// Builds a hardened secondary WebView for Responsive Dual-Viewport Mode or Link Peek.
/// Enforces incognito isolation, adblock, permissions, navigation guard, popup blocking,
/// and (for Link Peek) live URL tracking so "Open in New Tab" promotes the navigated page.
#[cfg(target_os = "windows")]
#[allow(clippy::too_many_arguments)]
pub fn build_responsive_companion_webview(
    window: &tao::window::Window,
    web_context: &mut WebContext,
    win_id: usize,
    url: &str,
    bounds: ContentBounds,
    incognito: bool,
    track_peek_url: bool,
    app_state: &Arc<Mutex<AppState>>,
    event_proxy: &EventLoopProxy<UserEvent>,
) -> Result<wry::WebView, Box<dyn Error>> {
    use wry::WebViewBuilderExtWindows;

    let (boot_browser_args, boot_chrome_ext, prefer_dark, initial_adblock) = {
        let st = app_state.lock_safe();
        (
            BootBrowserArgs::from_state(&st),
            st.boot_chrome_ext_enabled,
            st.prefers_dark_color_scheme(),
            st.adblock.clone(),
        )
    };
    let bg = if prefer_dark {
        (16, 17, 21, 255)
    } else {
        (248, 249, 251, 255)
    };

    let nav_proxy = event_proxy.clone();
    let nw_proxy = event_proxy.clone();
    let page_host: Arc<std::sync::RwLock<String>> = Arc::new(std::sync::RwLock::new(
        adblock::extract_host(url)
            .map(|h| h.to_ascii_lowercase())
            .unwrap_or_default(),
    ));
    let page_host_nav = Arc::clone(&page_host);
    let page_host_load = Arc::clone(&page_host);
    let load_proxy = event_proxy.clone();

    let args = windows_browser_args(&boot_browser_args);
    let builder = WebViewBuilder::new_with_web_context(web_context)
        .with_incognito(incognito)
        .with_background_color(bg)
        .with_visible(true)
        .with_bounds(physical_bounds_rect(bounds))
        .with_devtools(true)
        .with_additional_browser_args(&args)
        .with_browser_extensions_enabled(boot_chrome_ext)
        .with_theme(if prefer_dark {
            wry::Theme::Dark
        } else {
            wry::Theme::Light
        })
        .with_navigation_handler(move |target_url| {
            let lower = target_url.to_ascii_lowercase();
            let is_safe = lower.starts_with("http://")
                || lower.starts_with("https://")
                || lower.starts_with("about:blank")
                || lower.starts_with("blob:")
                || lower.starts_with("fynexo://")
                || super::security::is_internal_origin(&target_url);
            if !is_safe {
                return false;
            }
            if lower.starts_with("http://") || lower.starts_with("https://") {
                let host = adblock::extract_host(&target_url)
                    .map(|h| h.to_ascii_lowercase())
                    .unwrap_or_default();
                let access = adblock::check_navigation_access(&target_url, false);
                if access.is_blocked() || adblock::should_block_url_for_page(&target_url, Some(&host))
                {
                    adblock::record_block();
                    let _ = nav_proxy.send_event(UserEvent::Toast(
                        "Blocked by Fynexo Shield".to_string(),
                    ));
                    return false;
                }
                if let Ok(mut h) = page_host_nav.write() {
                    *h = host;
                }
            }
            true
        })
        .with_new_window_req_handler(move |target_url, _features| {
            if super::security::is_safe_external_http_url(&target_url) {
                if !adblock::is_popup_blocker_enabled() {
                    let _ = nw_proxy.send_event(UserEvent::ExternalLaunch {
                        url: Some(target_url),
                    });
                } else {
                    let _ = nw_proxy.send_event(UserEvent::Toast(
                        "Popup blocked in preview".to_string(),
                    ));
                }
            }
            wry::NewWindowResponse::Deny
        })
        .with_on_page_load_handler(move |_ev, loaded_url| {
            if loaded_url.starts_with("http://") || loaded_url.starts_with("https://") {
                if let Ok(mut h) = page_host_load.write() {
                    *h = adblock::extract_host(&loaded_url)
                        .map(|s| s.to_ascii_lowercase())
                        .unwrap_or_default();
                }
                if track_peek_url {
                    let _ = load_proxy.send_event(UserEvent::UpdatePeekUrl {
                        win_id,
                        url: loaded_url,
                    });
                }
            }
        })
        .with_url("about:blank");

    let wv = builder.build_as_child(window)?;
    enable_clip_siblings(&wv);
    adblock::apply_windows_color_scheme(&wv, prefer_dark);
    adblock::attach_windows_adblock(&wv, &initial_adblock, Arc::clone(&page_host));
    super::downloads::attach_windows_permissions(&wv, Arc::clone(app_state));
    super::downloads::attach_windows_downloads(&wv, Arc::clone(app_state), event_proxy.clone());
    super::cdp::attach_windows_local_cert_handler(&wv, Arc::clone(app_state), event_proxy.clone());
    if !url.is_empty() && url != "about:blank" {
        let _ = wv.load_url(url);
    }
    Ok(wv)
}

pub fn build_extension_popup_webview(
    window: &tao::window::Window,
    web_context: &mut WebContext,
    popup_url: &str,
    app_state: &Arc<Mutex<AppState>>,
    event_proxy: &EventLoopProxy<UserEvent>,
    target_win_id: usize,
) -> Result<wry::WebView, Box<dyn Error>> {
    if !super::security::is_safe_chrome_extension_url(popup_url) {
        return Err("Invalid chrome-extension popup URL".into());
    }

    #[cfg(target_os = "windows")]
    let (boot_browser_args, boot_chrome_ext);
    let (incognito, resolved_ua, allow_devtools) = {
        let st = app_state.lock_safe();
        #[cfg(target_os = "windows")]
        {
            boot_browser_args = BootBrowserArgs::from_state(&st);
            boot_chrome_ext = st.boot_chrome_ext_enabled;
        }
        (
            st.config.incognito,
            st.config.resolved_user_agent(),
            true,
        )
    };

    let ext_prefer_dark = app_state.lock_safe().prefers_dark_color_scheme();
    let ext_bg = if ext_prefer_dark {
        (24, 24, 27, 255)
    } else {
        (245, 245, 247, 255)
    };
    let mut builder = WebViewBuilder::new_with_web_context(web_context)
        .with_background_color(ext_bg)
        .with_visible(true)
        .with_incognito(incognito);

    if let Some(ref ua) = resolved_ua {
        builder = builder.with_user_agent(ua);
    }

    #[cfg(target_os = "windows")]
    {
        let args = windows_browser_args(&boot_browser_args);
        builder = builder
            .with_additional_browser_args(&args)
            .with_browser_extensions_enabled(boot_chrome_ext)
            .with_theme(if ext_prefer_dark {
                wry::Theme::Dark
            } else {
                wry::Theme::Light
            });
    }

    let proxy_for_nw = event_proxy.clone();
    builder = builder.with_new_window_req_handler(move |url, _| {
        if super::security::is_safe_external_http_url(&url)
            || super::security::is_safe_chrome_extension_url(&url)
        {
            let _ = proxy_for_nw.send_event(UserEvent::OpenUrlInWindow {
                win_id: target_win_id,
                url,
            });
        }
        wry::NewWindowResponse::Deny
    });

    builder = builder.with_navigation_handler(|url| {
        super::security::is_safe_chrome_extension_url(&url)
            || super::security::is_safe_external_http_url(&url)
            || url == "about:blank"
    });

    let proxy_for_ipc = event_proxy.clone();
    let esc_script = "window.addEventListener('keydown',function(e){if(e.key==='Escape'&&window.ipc){window.ipc.postMessage('{\"type\":\"CLOSE_CHROME_EXT_POPUP\"}');}},true);";
    let builder = builder
        .with_devtools(allow_devtools)
        .with_initialization_script(esc_script)
        .with_ipc_handler(move |req| {
            let origin = req.uri().to_string();
            if super::security::is_safe_chrome_extension_url(&origin) {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(req.body()) {
                    if v.get("type").and_then(|t| t.as_str()) == Some("CLOSE_CHROME_EXT_POPUP") {
                        let _ = proxy_for_ipc.send_event(UserEvent::CloseChromeExtPopup);
                    }
                }
            }
        })
        .with_url(popup_url);

    #[cfg(target_os = "windows")]
    let webview = {
        let sz = window.inner_size();
        let wv = builder
            .with_bounds(physical_bounds(sz.width, sz.height))
            .build_as_child(window)?;
        sync_webview_bounds(&wv, sz.width, sz.height);
        wv
    };

    #[cfg(not(target_os = "windows"))]
    let webview = builder.build(window)?;

    Ok(webview)
}

#[cfg(target_os = "windows")]
#[allow(clippy::too_many_arguments)]
pub fn build_hud_webview(
    window: &tao::window::Window,
    web_context: &mut WebContext,
    win_id: usize,
    incognito_window: bool,
    initial_inset: HudInsetLogical,
    app_state: &Arc<Mutex<AppState>>,
    tab_manager: &Arc<Mutex<TabManager>>,
    event_proxy: &EventLoopProxy<UserEvent>,
) -> Result<(wry::WebView, Vec<HudRegionRectLogical>), Box<dyn Error>> {
    let (incognito, boot_browser_args, boot_chrome_ext, allow_devtools, hud_prefer_dark) = {
        let mut st = app_state.lock_safe();
        let _ = st.reload_if_changed();
        (
            st.config.incognito || incognito_window,
            BootBrowserArgs::from_state(&st),
            st.boot_chrome_ext_enabled,
            cfg!(debug_assertions) || st.config.allow_page_eval,
            st.prefers_dark_color_scheme(),
        )
    };

    let mut builder = WebViewBuilder::new_with_web_context(web_context)
        .with_transparent(true)
        .with_background_color((0, 0, 0, 0))
        .with_visible(true)
        .with_incognito(incognito)
        .with_theme(if hud_prefer_dark { wry::Theme::Dark } else { wry::Theme::Light });

    let args = windows_browser_args(&boot_browser_args);
    let proxy_for_drop = event_proxy.clone();
    builder = builder
        .with_additional_browser_args(&args)
        .with_browser_extensions_enabled(boot_chrome_ext)
        .with_drag_drop_handler(move |ev| {
            if let wry::DragDropEvent::Drop { paths, .. } = ev {
                if !paths.is_empty() {
                    let _ = proxy_for_drop.send_event(UserEvent::OpenDroppedFiles {
                        win_id,
                        paths,
                    });
                    return true;
                }
            }
            false
        });

    builder = builder.with_navigation_handler(|url| {
        let lower = url.trim().to_ascii_lowercase();
        lower == "http://fynexo.localhost/hud"
            || lower == "http://fynexo.localhost/hud/"
            || lower.starts_with("http://fynexo.localhost/hud?")
            || lower == "fynexo://localhost/hud"
            || lower == "fynexo://localhost/hud/"
            || lower == "about:blank"
    });

    builder = builder.with_new_window_req_handler(|_, _| wry::NewWindowResponse::Deny);

    let state_for_hud_proto = Arc::clone(app_state);
    let tabs_for_hud_proto = Arc::clone(tab_manager);
    builder = builder.with_custom_protocol("fynexo".to_string(), move |_id, req| {
        let host = req.uri().host().unwrap_or("");
        let path = req.uri().path();
        if let Some(font_resp) = maybe_font_response(host, path) {
            return font_resp;
        }
        let route = super::security::resolve_internal_route(host, path);
        if route == Some("hud") {
            let cur_tabs = tabs_for_hud_proto.lock_safe().get_state();
            let html = {
                let mut st = state_for_hud_proto.lock_safe();
                let _ = st.reload_if_changed();
                hud::hud_react_html(&st, Some(&cur_tabs))
            };
            wry::http::Response::builder()
                .header("Content-Type", "text/html; charset=utf-8")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", CSP_HUD)
                .header("Cache-Control", "no-store")
                .body(std::borrow::Cow::Owned(html.into_bytes()))
                .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..])))
        } else {
            wry::http::Response::builder()
                .status(404)
                .header("Content-Type", "text/plain; charset=utf-8")
                .body(std::borrow::Cow::Borrowed(&b"Not Found"[..]))
                .unwrap_or_else(|_| wry::http::Response::new(std::borrow::Cow::Borrowed(&b""[..])))
        }
    });

    let state_for_ipc = Arc::clone(app_state);
    let tabs_for_ipc = Arc::clone(tab_manager);
    let proxy_for_ipc = event_proxy.clone();

    let builder = builder
        .with_devtools(allow_devtools)
        .with_ipc_handler(move |req| {
            let origin = req.uri().to_string();
            handle_ipc_message(
                win_id,
                0,
                &origin,
                req.body(),
                &state_for_ipc,
                &tabs_for_ipc,
                &proxy_for_ipc,
            );
        })
        .with_url("http://fynexo.localhost/hud");

    let win_size = window.inner_size();
    let sf = window.scale_factor().max(0.1);
    let wv = builder
        .with_bounds(physical_bounds(win_size.width, win_size.height))
        .build_as_child(window)?;
    let hud_prefer_dark = app_state.lock_safe().prefers_dark_color_scheme();
    adblock::apply_windows_color_scheme(&wv, hud_prefer_dark);
    adblock::capture_default_windows_ua(&wv);
    adblock::attach_windows_accelerators(
        &wv,
        win_id,
        Arc::clone(app_state),
        Arc::clone(tab_manager),
        event_proxy.clone(),
    );
    super::downloads::disable_default_context_menu(&wv);
    super::downloads::attach_windows_permissions(&wv, Arc::clone(app_state));
    enable_clip_siblings(&wv);
    sync_webview_bounds(&wv, win_size.width, win_size.height);
    bring_hud_to_top(&wv);

    let init_regions_logical = estimate_initial_regions(
        initial_inset,
        win_size.width as f64 / sf,
        win_size.height as f64 / sf,
    );
    let cbounds = compute_content_bounds(win_size.width, win_size.height, sf, initial_inset);
    let phys_regions = logical_regions_to_physical(
        &init_regions_logical,
        win_size.width,
        win_size.height,
        sf,
        cbounds,
    );
    let init_cutout = if initial_inset.bottom >= 2.0 {
        compute_frame_cutout(cbounds, sf, DEFAULT_FRAME_RADIUS)
    } else {
        None
    };
    apply_hud_window_region(
        &wv,
        &phys_regions,
        phys_regions.len(),
        win_size.width,
        win_size.height,
        init_cutout,
        None,
    );

    Ok((wv, init_regions_logical))
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn physical_bounds_rect(bounds: ContentBounds) -> wry::Rect {
    wry::Rect {
        position: wry::dpi::Position::Physical(wry::dpi::PhysicalPosition::new(bounds.x, bounds.y)),
        size: wry::dpi::Size::Physical(wry::dpi::PhysicalSize::new(
            bounds.width.max(1),
            bounds.height.max(1),
        )),
    }
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn physical_bounds(width: u32, height: u32) -> wry::Rect {
    physical_bounds_rect(ContentBounds {
        x: 0,
        y: 0,
        width: width.max(1),
        height: height.max(1),
    })
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn sync_webview_bounds_rect(webview: &wry::WebView, bounds: ContentBounds) {
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::Graphics::Gdi::ScreenToClient;
    use windows::Win32::UI::WindowsAndMessaging::{GetClientRect, GetParent, GetWindowRect};
    use wry::WebViewExtWindows;
    let w = bounds.width.max(1) as i32;
    let h = bounds.height.max(1) as i32;
    let mut rc = RECT::default();
    let mut wrc = RECT::default();
    let hwnd = webview.hwnd();
    if unsafe { GetClientRect(hwnd, &mut rc).is_ok() }
        && (rc.right - rc.left) == w
        && (rc.bottom - rc.top) == h
    {
        if let Ok(parent) = unsafe { GetParent(hwnd) } {
            if !parent.is_invalid() && unsafe { GetWindowRect(hwnd, &mut wrc).is_ok() } {
                let mut pt = POINT {
                    x: wrc.left,
                    y: wrc.top,
                };
                if unsafe { ScreenToClient(parent, &mut pt).as_bool() }
                    && pt.x == bounds.x
                    && pt.y == bounds.y
                {
                    return;
                }
            }
        }
    }
    let _ = webview.set_bounds(physical_bounds_rect(bounds));
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn sync_webview_bounds(webview: &wry::WebView, width: u32, height: u32) {
    sync_webview_bounds_rect(
        webview,
        ContentBounds {
            x: 0,
            y: 0,
            width: width.max(1),
            height: height.max(1),
        },
    );
}

#[cfg(target_os = "windows")]
pub(super) fn is_hud_taking_focus(hud_wv: &wry::WebView) -> bool {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::Input::KeyboardAndMouse::GetFocus;
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, IsChild, WindowFromPoint};
    use wry::WebViewExtWindows;

    let hud_hwnd = hud_wv.hwnd();
    unsafe {
        let focused = GetFocus();
        if !focused.is_invalid()
            && (focused == hud_hwnd || IsChild(hud_hwnd, focused).as_bool())
        {
            return true;
        }
        let mut pt = POINT::default();
        if GetCursorPos(&mut pt).is_ok() {
            let target = WindowFromPoint(pt);
            if !target.is_invalid()
                && (target == hud_hwnd || IsChild(hud_hwnd, target).as_bool())
            {
                return true;
            }
        }
    }
    false
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn bring_hud_to_top(webview: &wry::WebView) {
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    use wry::WebViewExtWindows;
    unsafe {
        let _ = SetWindowPos(
            webview.hwnd(),
            Some(HWND_TOP),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn place_behind_hud(webview: &wry::WebView, hud_wv: &wry::WebView) {
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    use wry::WebViewExtWindows;
    unsafe {
        let _ = SetWindowPos(
            webview.hwnd(),
            Some(hud_wv.hwnd()),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

#[cfg(target_os = "windows")]
pub(super) fn apply_hud_window_region(
    hud_wv: &wry::WebView,
    rects: &[HudRegionRect],
    chrome_count: usize,
    win_w: u32,
    win_h: u32,
    frame_cutout: Option<HudRegionRect>,
    side_web_cutout: Option<HudRegionRect>,
) {
    use windows::Win32::Graphics::Gdi::{
        CombineRgn, CreateRectRgn, CreateRoundRectRgn, DeleteObject, SetWindowRgn, HGDIOBJ, HRGN,
        RGN_DIFF, RGN_OR,
    };
    use wry::WebViewExtWindows;
    unsafe {
        let mut acc: Option<HRGN> = None;
        if let Some(hole) = frame_cutout {
            if win_w > 0 && win_h > 0 && hole.w > 0 && hole.h > 0 {
                let base = CreateRectRgn(0, 0, win_w as i32, win_h as i32);
                if !base.is_invalid() {
                    let diam = (hole.r * 2).min(hole.w).min(hole.h).max(2);
                    let hole_rgn = CreateRoundRectRgn(
                        hole.x,
                        hole.y,
                        hole.x + hole.w + 1,
                        hole.y + hole.h + 1,
                        diam,
                        diam,
                    );
                    if !hole_rgn.is_invalid() {
                        let _ = CombineRgn(Some(base), Some(base), Some(hole_rgn), RGN_DIFF);
                        let _ = DeleteObject(HGDIOBJ(hole_rgn.0));
                    }
                    acc = Some(base);
                }
            }
        }
        let split_at = chrome_count.min(rects.len());
        let union_slice = |acc: &mut Option<HRGN>, slice: &[HudRegionRect]| {
            for rect in slice {
                if rect.w <= 0 || rect.h <= 0 {
                    continue;
                }
                let rgn = if rect.r > 0 {
                    let diam = (rect.r * 2).min(rect.w).min(rect.h);
                    CreateRoundRectRgn(
                        rect.x,
                        rect.y,
                        rect.x + rect.w + 1,
                        rect.y + rect.h + 1,
                        diam,
                        diam,
                    )
                } else {
                    CreateRectRgn(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
                };
                if rgn.is_invalid() {
                    continue;
                }
                if let Some(prev) = *acc {
                    let _ = CombineRgn(Some(prev), Some(prev), Some(rgn), RGN_OR);
                    let _ = DeleteObject(HGDIOBJ(rgn.0));
                } else {
                    *acc = Some(rgn);
                }
            }
        };
        // 1. Union chrome regions (topbar, vertical rail, sidepanel frame)
        union_slice(&mut acc, &rects[..split_at]);
        // 2. Subtract Side Panel WebView2 viewport cutout so native web panel shows through cleanly
        if let Some(sp_hole) = side_web_cutout {
            if let Some(prev) = acc {
                if sp_hole.w > 0 && sp_hole.h > 0 {
                    let hole_rgn = if sp_hole.r > 0 {
                        let diam = (sp_hole.r * 2).min(sp_hole.w).min(sp_hole.h).max(2);
                        let rounded = CreateRoundRectRgn(
                            sp_hole.x,
                            sp_hole.y,
                            sp_hole.x + sp_hole.w + 1,
                            sp_hole.y + sp_hole.h + 1,
                            diam,
                            diam,
                        );
                        if !rounded.is_invalid() {
                            // Keep top corners sharp (flush under drawer header) while rounding only the bottom corners.
                            let top_h = (sp_hole.h - sp_hole.r).max(1);
                            let top_rect = CreateRectRgn(
                                sp_hole.x,
                                sp_hole.y,
                                sp_hole.x + sp_hole.w,
                                sp_hole.y + top_h,
                            );
                            if !top_rect.is_invalid() {
                                let _ = CombineRgn(Some(rounded), Some(rounded), Some(top_rect), RGN_OR);
                                let _ = DeleteObject(HGDIOBJ(top_rect.0));
                            }
                        }
                        rounded
                    } else {
                        CreateRectRgn(
                            sp_hole.x,
                            sp_hole.y,
                            sp_hole.x + sp_hole.w,
                            sp_hole.y + sp_hole.h,
                        )
                    };
                    if !hole_rgn.is_invalid() {
                        let _ = CombineRgn(Some(prev), Some(prev), Some(hole_rgn), RGN_DIFF);
                        let _ = DeleteObject(HGDIOBJ(hole_rgn.0));
                    }
                }
            }
        }
        // 3. Union floating overlays, popovers, context menus, modals, find bar & toasts ON TOP
        union_slice(&mut acc, &rects[split_at..]);
        let final_rgn = match acc {
            Some(r) => r,
            None => CreateRectRgn(0, 0, 0, 0),
        };
        if !final_rgn.is_invalid() {
            let ok = SetWindowRgn(hud_wv.hwnd(), Some(final_rgn), true);
            if ok == 0 {
                let _ = DeleteObject(HGDIOBJ(final_rgn.0));
            }
        }
    }
}

#[cfg(target_os = "windows")]
#[inline]
pub(super) fn enable_clip_siblings(webview: &wry::WebView) {
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongW, SetWindowLongW, GWL_STYLE, WS_CLIPSIBLINGS,
    };
    use wry::WebViewExtWindows;
    let hwnd = webview.hwnd();
    unsafe {
        let style = GetWindowLongW(hwnd, GWL_STYLE);
        if (style & WS_CLIPSIBLINGS.0 as i32) == 0 {
            let _ = SetWindowLongW(hwnd, GWL_STYLE, style | WS_CLIPSIBLINGS.0 as i32);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn content_bounds_respect_insets_and_dpi() {
        let b = compute_content_bounds(
            1920,
            1080,
            1.25,
            HudInsetLogical {
                top: 80.0,
                left: 200.0,
                right: 380.0,
                bottom: 0.0,
            },
        );
        assert_eq!(b.x, 250);
        assert_eq!(b.y, 100);
        assert_eq!(b.width, 1920 - 250 - 475);
        assert_eq!(b.height, 980);
    }

    #[test]
    fn compute_frame_cutout_insets_border_and_disables_when_zero() {
        let cb = ContentBounds { x: 9, y: 60, width: 1902, height: 1011 };
        assert_eq!(compute_frame_cutout(cb, 1.5, 0.0), None);
        let hole = compute_frame_cutout(cb, 1.5, 10.0).expect("cutout should be active");
        // At 1.5x DPI, 1 logical px border floors to 1 physical px (staying inside CSS 1px border), 10px radius -> 15px - 1px = 14px
        assert_eq!(hole.x, 10);
        assert_eq!(hole.y, 61);
        assert_eq!(hole.w, 1900);
        assert_eq!(hole.h, 1009);
        assert_eq!(hole.r, 14);
    }

    #[test]
    fn site_override_zoom_matches_host_and_port() {
        crate::util::isolate_data_dir();
        let mut st = AppState::load();
        st.config.default_zoom = 1.0;
        st.config.site_overrides.insert(
            "example.com".to_string(),
            crate::config::SiteOverride {
                zoom: Some(1.3),
                dark_mode: String::new(),
                ..Default::default()
            },
        );
        assert!((effective_zoom_for_url(&st, "https://example.com/path") - 1.3).abs() < 1e-6);
        assert!((effective_zoom_for_url(&st, "fynexo://newtab") - 1.0).abs() < 1e-6);
    }

    #[test]
    fn logical_regions_to_physical_snaps_chrome_without_clamping_modals() {
        let sf = 1.25;
        let inset = HudInsetLogical {
            top: 80.0,
            left: 200.0,
            right: 320.0,
            bottom: 0.0,
        };
        let bounds = compute_content_bounds(1920, 1080, sf, inset);
        let input = vec![
            // Topbar
            HudRegionRectLogical { x: 0.0, y: 0.0, w: 1536.0, h: 79.6, r: 0.0 },
            // Vertical sidebar
            HudRegionRectLogical { x: 0.0, y: 80.0, w: 199.4, h: 784.0, r: 0.0 },
            // Right side panel
            HudRegionRectLogical { x: 1216.2, y: 80.0, w: 319.8, h: 784.0, r: 0.0 },
            // Full-width / centered modal card (must NOT be squashed to topbar height)
            HudRegionRectLogical { x: 0.0, y: 0.0, w: 1536.0, h: 864.0, r: 0.0 },
            // Floating modal card
            HudRegionRectLogical { x: 400.0, y: 120.0, w: 736.0, h: 420.0, r: 12.0 },
        ];
        let out = logical_regions_to_physical(&input, 1920, 1080, sf, bounds);
        assert_eq!(out.len(), 5);
        assert_eq!(out[0], HudRegionRect { x: 0, y: 0, w: 1920, h: bounds.y, r: 0 });
        assert_eq!(
            out[1],
            HudRegionRect { x: 0, y: bounds.y, w: bounds.x, h: 1080 - bounds.y, r: 0 }
        );
        let right_x = bounds.x + bounds.width as i32;
        assert_eq!(
            out[2],
            HudRegionRect {
                x: right_x,
                y: bounds.y,
                w: 1920 - right_x,
                h: 1080 - bounds.y,
                r: 0,
            }
        );
        assert_eq!(out[3], HudRegionRect { x: 0, y: 0, w: 1920, h: 1080, r: 0 });
        assert_eq!(out[4], HudRegionRect { x: 500, y: 150, w: 920, h: 525, r: 15 });
    }

    #[test]
    fn classify_new_window_request_preserves_oauth_and_sized_popups() {
        assert_eq!(
            classify_new_window_request("about:blank", true),
            NewWindowAction::AllowPopup
        );
        assert_eq!(
            classify_new_window_request("", false),
            NewWindowAction::AllowPopup
        );
        assert_eq!(
            classify_new_window_request("javascript:alert(1)", true),
            NewWindowAction::Deny
        );
        assert_eq!(
            classify_new_window_request("file:///C:/Windows/win.ini", false),
            NewWindowAction::Deny
        );
        assert_eq!(
            classify_new_window_request("https://accounts.google.com/o/oauth2/v2/auth", false),
            NewWindowAction::AllowPopup
        );
        assert_eq!(
            classify_new_window_request("https://example.com/api/auth/github", false),
            NewWindowAction::AllowPopup
        );
        assert_eq!(
            classify_new_window_request("https://example.com/share-dialog", true),
            NewWindowAction::AllowPopup
        );
        assert_eq!(
            classify_new_window_request("https://example.com/article", false),
            NewWindowAction::OpenInTab
        );
    }

    #[test]
    fn context_popup_blocker_stops_popunders_and_bursts_while_keeping_oauth_and_trusted() {
        adblock::set_enabled(true);
        adblock::set_popup_blocker_enabled(true);
        adblock::set_content_filter_mode("moderate");
        let cfg = adblock::AdblockConfig {
            popup_allowed_domains: vec!["trusted-portal.example".to_string()],
            site_blacklist: vec!["evil-blacklisted.example".to_string()],
            ..Default::default()
        };
        adblock::sync_dynamic_lists(&cfg);

        // about:blank popunder trick from untrusted site -> BlockPopup
        assert_eq!(
            classify_new_window_request_with_context("about:blank", "free-mp3.example", false, false),
            NewWindowAction::BlockPopup
        );
        // Cross-origin sized popup from untrusted site -> BlockPopup
        assert_eq!(
            classify_new_window_request_with_context("https://promo-rotator.xyz/offer", "free-mp3.example", true, false),
            NewWindowAction::BlockPopup
        );
        // Cross-origin burst tab spam -> BlockPopup
        assert_eq!(
            classify_new_window_request_with_context("https://promo-rotator.xyz/tab2", "free-mp3.example", false, true),
            NewWindowAction::BlockPopup
        );
        // Gambling or blacklisted target -> Deny silently
        assert_eq!(
            classify_new_window_request_with_context("https://bet365.com/", "free-mp3.example", false, false),
            NewWindowAction::Deny
        );
        assert_eq!(
            classify_new_window_request_with_context("https://evil-blacklisted.example/", "free-mp3.example", false, false),
            NewWindowAction::Deny
        );
        // Legitimate OAuth popup -> AllowPopup
        assert_eq!(
            classify_new_window_request_with_context("https://accounts.google.com/o/oauth2/v2/auth", "free-mp3.example", true, false),
            NewWindowAction::AllowPopup
        );
        // Normal non-burst <a target="_blank"> link -> OpenInTab
        assert_eq!(
            classify_new_window_request_with_context("https://github.com/horizoralabs/fynexo", "google.com", false, false),
            NewWindowAction::OpenInTab
        );
        // Trusted popup site -> about:blank and sized popups allowed
        assert_eq!(
            classify_new_window_request_with_context("about:blank", "trusted-portal.example", true, false),
            NewWindowAction::AllowPopup
        );
        // Untrusted cross-origin ad spoofing /login path must NOT bypass popup blocker
        assert_eq!(
            classify_new_window_request_with_context("https://shady-ad.xyz/login?offer=1", "free-mp3.example", true, false),
            NewWindowAction::BlockPopup
        );

        adblock::sync_dynamic_lists(&adblock::AdblockConfig::default());
    }
}
