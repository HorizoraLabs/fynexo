//! Portable WebDAV & GitHub Gist Cloud Sync (Bookmarks, Preferences, Site Rules, Custom Themes).
//!
//! Uses native Windows WinInet HTTPS on desktop (zero extra runtime dependencies).
//! Secrets (`sync_token`) are never included inside the uploaded sync bundle.

use serde::{Deserialize, Serialize};
use tao::event_loop::EventLoopProxy;

use crate::adblock::AdblockConfig;
use crate::config::{
    AppConfig, BookmarkItem, EncryptedVaultBlob, HistoryItem, NoteItem, PasswordVault,
    ReadingListItem, SharedTabItem, SiteRule, ThemePreset,
};

use super::events::UserEvent;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct CloudSyncBundle {
    pub fynexo_sync_version: u32,
    pub updated_at: u64,
    pub bookmarks: Vec<BookmarkItem>,
    pub history: Vec<HistoryItem>,
    pub shared_tabs: Vec<SharedTabItem>,
    #[serde(default)]
    pub reading_list: Vec<ReadingListItem>,
    #[serde(default)]
    pub notes: Vec<NoteItem>,
    pub site_rules: Vec<SiteRule>,
    pub custom_themes: Vec<ThemePreset>,
    pub adblock_custom_blocked: Vec<String>,
    pub adblock_whitelisted: Vec<String>,
    pub adblock_cosmetic_rules: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub encrypted_vault: Option<EncryptedVaultBlob>,
    pub theme: String,
    pub language: String,
    pub search_engine: String,
    pub homepage: String,
    pub adblock: bool,
    pub force_dark: bool,
    pub https_first: bool,
}

impl Default for CloudSyncBundle {
    fn default() -> Self {
        Self {
            fynexo_sync_version: 2,
            updated_at: 0,
            bookmarks: Vec::new(),
            history: Vec::new(),
            shared_tabs: Vec::new(),
            reading_list: Vec::new(),
            notes: Vec::new(),
            site_rules: Vec::new(),
            custom_themes: Vec::new(),
            adblock_custom_blocked: Vec::new(),
            adblock_whitelisted: Vec::new(),
            adblock_cosmetic_rules: Vec::new(),
            encrypted_vault: None,
            theme: "dark".to_string(),
            language: "zh".to_string(),
            search_engine: "google".to_string(),
            homepage: "fynexo://newtab".to_string(),
            adblock: true,
            force_dark: false,
            https_first: true,
        }
    }
}

impl CloudSyncBundle {
    /// Builds a sync bundle without running PBKDF2 vault encryption on the caller thread.
    /// Pair with `spawn_cloud_sync_push_with_vault` so encryption runs on the background worker.
    #[allow(clippy::too_many_arguments)]
    pub fn build_plain(
        config: &AppConfig,
        bookmarks: &[BookmarkItem],
        history: &[HistoryItem],
        shared_tabs: &[SharedTabItem],
        reading_list: &[ReadingListItem],
        notes: &[NoteItem],
        site_rules: &[SiteRule],
        themes: &[ThemePreset],
        adblock: &AdblockConfig,
    ) -> Self {
        let hist_slice = if config.sync_history {
            history
                .iter()
                .filter(|h| !crate::config::privacy_filter::should_skip_history_url(&h.url, config))
                .take(300)
                .cloned()
                .collect()
        } else {
            Vec::new()
        };
        Self {
            fynexo_sync_version: 2,
            updated_at: crate::config::now_unix_secs(),
            bookmarks: bookmarks.to_vec(),
            history: hist_slice,
            shared_tabs: shared_tabs.iter().take(30).cloned().collect(),
            reading_list: reading_list.iter().take(300).cloned().collect(),
            notes: notes.iter().take(200).cloned().collect(),
            site_rules: site_rules.to_vec(),
            custom_themes: themes.iter().filter(|t| !t.builtin).cloned().collect(),
            adblock_custom_blocked: adblock.custom_blocked_domains.clone(),
            adblock_whitelisted: adblock.whitelisted_domains.clone(),
            adblock_cosmetic_rules: adblock.cosmetic_rules.clone(),
            encrypted_vault: None,
            theme: config.theme.clone(),
            language: config.language.clone(),
            search_engine: config.search_engine.clone(),
            homepage: config.homepage.clone(),
            adblock: config.adblock,
            force_dark: config.force_dark,
            https_first: config.https_first,
        }
    }

    #[cfg(test)]
    #[allow(clippy::too_many_arguments)]
    pub fn build(
        config: &AppConfig,
        bookmarks: &[BookmarkItem],
        history: &[HistoryItem],
        shared_tabs: &[SharedTabItem],
        reading_list: &[ReadingListItem],
        notes: &[NoteItem],
        site_rules: &[SiteRule],
        themes: &[ThemePreset],
        adblock: &AdblockConfig,
        vault: &PasswordVault,
    ) -> Self {
        let mut bundle = Self::build_plain(
            config,
            bookmarks,
            history,
            shared_tabs,
            reading_list,
            notes,
            site_rules,
            themes,
            adblock,
        );
        if config.sync_vault && config.sync_vault_passphrase.trim().chars().count() >= 6 {
            bundle.encrypted_vault = vault.encrypt_for_cloud(&config.sync_vault_passphrase).ok();
        }
        bundle
    }
}

/// Snapshot of `(vault, passphrase)` to encrypt on the background sync thread, if E2EE vault sync is enabled.
pub fn vault_encryption_snapshot(
    config: &AppConfig,
    vault: &PasswordVault,
) -> Option<(PasswordVault, String)> {
    if config.sync_vault && config.sync_vault_passphrase.trim().chars().count() >= 6 {
        Some((vault.clone(), config.sync_vault_passphrase.clone()))
    } else {
        None
    }
}

/// Passphrase snapshot for background vault decryption on pull, if E2EE vault sync is enabled.
pub fn vault_decryption_passphrase(config: &AppConfig) -> Option<String> {
    if config.sync_vault && !config.sync_vault_passphrase.trim().is_empty() {
        Some(config.sync_vault_passphrase.clone())
    } else {
        None
    }
}

#[derive(Clone, Debug)]
pub struct SyncTargetConfig {
    pub provider: String, // "webdav" | "gist"
    pub url: String,
    pub username: String,
    pub token: String,
}

pub fn base64_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((triple >> 6) & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(triple & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

#[cfg(target_os = "windows")]
fn parse_https_url(raw: &str) -> Result<(String, u16, String), String> {
    let trimmed = raw.trim();
    let rest = trimmed
        .strip_prefix("https://")
        .ok_or_else(|| "Cloud Sync requires an https:// URL".to_string())?;
    let (authority, path) = match rest.find('/') {
        Some(idx) => (&rest[..idx], &rest[idx..]),
        None => (rest, "/"),
    };
    let (host, port) = match authority.rsplit_once(':') {
        Some((h, p)) if p.chars().all(|c| c.is_ascii_digit()) => {
            let pn = p.parse::<u16>().map_err(|_| "Invalid port".to_string())?;
            (h.to_string(), pn)
        }
        _ => (authority.to_string(), 443u16),
    };
    if host.is_empty() || host.contains('@') {
        return Err("Invalid host in sync URL".to_string());
    }
    Ok((host, port, path.to_string()))
}

/// Returns true only when `host` is a publicly routable DNS/IP host (blocks loopback,
/// RFC1918 private networks, link-local / cloud metadata 169.254.x.x, CGNAT, and `.local`).
fn is_public_ipv4(v4: std::net::Ipv4Addr) -> bool {
    let [a, b, _, _] = v4.octets();
    !(v4.is_loopback()
        || v4.is_private()
        || v4.is_link_local()
        || v4.is_unspecified()
        || v4.is_broadcast()
        || v4.is_multicast()
        || (a == 100 && (64..=127).contains(&b)))
}

fn looks_like_nonstandard_numeric_ip(h: &str) -> bool {
    let labels: Vec<&str> = h.split('.').collect();
    if labels.is_empty() || labels.len() > 4 {
        return false;
    }
    labels.iter().all(|seg| {
        if seg.is_empty() {
            return false;
        }
        if let Some(hex) = seg.strip_prefix("0x") {
            !hex.is_empty() && hex.bytes().all(|b| b.is_ascii_hexdigit())
        } else {
            seg.bytes().all(|b| b.is_ascii_digit())
        }
    })
}

pub fn is_public_https_host(raw_host: &str) -> bool {
    let h = raw_host
        .trim()
        .trim_start_matches('[')
        .trim_end_matches(']')
        .trim_end_matches('.')
        .to_ascii_lowercase();
    if h.is_empty()
        || h == "localhost"
        || h.ends_with(".localhost")
        || h.ends_with(".local")
        || h.ends_with(".internal")
        || h.ends_with(".lan")
        || h.contains('@')
        || h.contains('\\')
        || h.bytes().any(|b| b <= 0x20 || b == 0x7f)
    {
        return false;
    }
    if let Ok(ip) = h.parse::<std::net::IpAddr>() {
        return match ip {
            std::net::IpAddr::V4(v4) => is_public_ipv4(v4),
            std::net::IpAddr::V6(v6) => {
                if let Some(mapped) = v6.to_ipv4_mapped() {
                    return is_public_ipv4(mapped);
                }
                let seg0 = v6.segments()[0];
                !(v6.is_loopback()
                    || v6.is_unspecified()
                    || v6.is_multicast()
                    || (seg0 & 0xfe00) == 0xfc00 // ULA fc00::/7
                    || (seg0 & 0xffc0) == 0xfe80) // Link-local fe80::/10
            }
        };
    }
    if looks_like_nonstandard_numeric_ip(&h) {
        return false;
    }
    h.contains('.')
}

#[cfg(target_os = "windows")]
pub(crate) fn https_get_bytes(url: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
    let mut current = url.trim().to_string();
    for _hop in 0..5 {
        let (host, _, _) = parse_https_url(&current)?;
        if !is_public_https_host(&host) {
            return Err("Blocked private/loopback host".to_string());
        }
        let (status, bytes, location_opt) = wininet_https_request_capped(
            "GET",
            &current,
            "Accept: text/plain, */*\r\n",
            None,
            max_bytes,
            true,
        )?;
        if matches!(status, 301 | 302 | 303 | 307 | 308) {
            let Some(loc) = location_opt else {
                return Err(format!("Redirect HTTP {} without Location", status));
            };
            let next_url = if loc.starts_with("https://") {
                loc
            } else if loc.starts_with('/') {
                let (h, p, _) = parse_https_url(&current)?;
                if p == 443 {
                    format!("https://{}{}", h, loc)
                } else {
                    format!("https://{}:{}{}", h, p, loc)
                }
            } else {
                return Err("Blocked non-HTTPS redirect downgrade".to_string());
            };
            current = next_url;
            continue;
        }
        if (200..300).contains(&status) {
            return Ok(bytes);
        }
        return Err(format!("HTTP {}", status));
    }
    Err("Too many redirects".to_string())
}

use std::sync::{LazyLock, RwLock};

static APP_PROXY_STATE: LazyLock<RwLock<(String, String)>> =
    LazyLock::new(|| RwLock::new(("system".to_string(), String::new())));

/// Updates the shared proxy configuration used by all Rust WinInet HTTP clients
/// (Translate, Search Suggestions, Cloud Sync, Turbo Downloads, Extension Store, Updater).
pub fn set_app_proxy(mode: &str, server: &str) {
    let norm_mode = crate::config::AppConfig::normalize_proxy_mode(mode).to_string();
    let norm_server = crate::config::AppConfig::sanitize_proxy_server(server);
    if let Ok(mut g) = APP_PROXY_STATE.write() {
        *g = (norm_mode, norm_server);
    }
}

#[cfg(target_os = "windows")]
fn format_wininet_proxy(raw: &str) -> String {
    let s = raw.trim();
    let low = s.to_ascii_lowercase();
    if let Some(rest) = low.strip_prefix("socks5://").or_else(|| low.strip_prefix("socks://")) {
        let host_port = &s[s.len() - rest.len()..];
        format!("socks={}", host_port.trim_end_matches('/'))
    } else if let Some(rest) = low.strip_prefix("http://").or_else(|| low.strip_prefix("https://")) {
        let host_port = &s[s.len() - rest.len()..].trim_end_matches('/');
        format!("http={};https={}", host_port, host_port)
    } else {
        s.to_string()
    }
}

/// Opens a WinInet session handle honoring Fynexo's configured `proxy_mode` / `proxy_server`.
#[cfg(target_os = "windows")]
pub fn open_wininet_handle(user_agent: &str) -> *mut core::ffi::c_void {
    use windows::core::{w, HSTRING};
    use windows::Win32::Networking::WinInet::{
        InternetOpenW, INTERNET_OPEN_TYPE_DIRECT, INTERNET_OPEN_TYPE_PRECONFIG,
        INTERNET_OPEN_TYPE_PROXY,
    };

    let (mode, server) = APP_PROXY_STATE
        .read()
        .ok()
        .map(|g| g.clone())
        .unwrap_or_else(|| ("system".to_string(), String::new()));

    let ua_hs = HSTRING::from(user_agent);
    unsafe {
        if mode == "direct" {
            InternetOpenW(&ua_hs, INTERNET_OPEN_TYPE_DIRECT.0, None, None, 0)
        } else if mode == "custom" && !server.is_empty() {
            let proxy_str = format_wininet_proxy(&server);
            let proxy_hs = HSTRING::from(proxy_str.as_str());
            InternetOpenW(
                &ua_hs,
                INTERNET_OPEN_TYPE_PROXY.0,
                &proxy_hs,
                w!("<local>"),
                0,
            )
        } else {
            InternetOpenW(&ua_hs, INTERNET_OPEN_TYPE_PRECONFIG.0, None, None, 0)
        }
    }
}

#[cfg(target_os = "windows")]
fn wininet_https_request(
    method: &str,
    url: &str,
    headers: &str,
    body: Option<&[u8]>,
) -> Result<(u32, Vec<u8>), String> {
    let (host, _, _) = parse_https_url(url)?;
    if !is_public_https_host(&host) {
        return Err("Sync target must be a public HTTPS host".to_string());
    }
    // Disable auto-redirect so Authorization headers can never be forwarded to a different origin.
    let (status, bytes, _) =
        wininet_https_request_capped(method, url, headers, body, 6 * 1024 * 1024, true)?;
    Ok((status, bytes))
}

#[cfg(target_os = "windows")]
fn wininet_https_request_capped(
    method: &str,
    url: &str,
    headers: &str,
    body: Option<&[u8]>,
    max_bytes: usize,
    no_auto_redirect: bool,
) -> Result<(u32, Vec<u8>, Option<String>), String> {
    use std::ffi::c_void;
    use windows::core::HSTRING;
    use windows::Win32::Networking::WinInet::{
        HttpOpenRequestW, HttpQueryInfoW, HttpSendRequestW, InternetCloseHandle, InternetConnectW,
        InternetReadFile, InternetSetOptionW, HTTP_QUERY_FLAG_NUMBER, HTTP_QUERY_LOCATION,
        HTTP_QUERY_STATUS_CODE, INTERNET_FLAG_NO_AUTO_REDIRECT, INTERNET_FLAG_NO_CACHE_WRITE,
        INTERNET_FLAG_NO_COOKIES, INTERNET_FLAG_RELOAD, INTERNET_FLAG_SECURE,
        INTERNET_OPTION_CONNECT_TIMEOUT, INTERNET_OPTION_RECEIVE_TIMEOUT,
        INTERNET_OPTION_SEND_TIMEOUT, INTERNET_SERVICE_HTTP,
    };

    let (host, port, path) = parse_https_url(url)?;

    unsafe {
        let h_net = open_wininet_handle("FynexoSync/1.0");
        if h_net.is_null() {
            return Err("WinInet init failed".to_string());
        }
        let timeout_ms: u32 = 12_000;
        let opt_ptr = (&timeout_ms as *const u32).cast::<c_void>();
        let opt_len = std::mem::size_of::<u32>() as u32;
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_CONNECT_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_RECEIVE_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_SEND_TIMEOUT, Some(opt_ptr), opt_len);

        let host_hs = HSTRING::from(host.as_str());
        let h_conn = InternetConnectW(
            h_net,
            &host_hs,
            port,
            None,
            None,
            INTERNET_SERVICE_HTTP,
            0,
            Some(0),
        );
        if h_conn.is_null() {
            let _ = InternetCloseHandle(h_net);
            return Err("Unable to connect to sync host".to_string());
        }

        let verb_hs = HSTRING::from(method);
        let path_hs = HSTRING::from(path.as_str());
        let mut req_flags = INTERNET_FLAG_SECURE
            | INTERNET_FLAG_RELOAD
            | INTERNET_FLAG_NO_CACHE_WRITE
            | INTERNET_FLAG_NO_COOKIES;
        if no_auto_redirect {
            req_flags |= INTERNET_FLAG_NO_AUTO_REDIRECT;
        }
        let h_req = HttpOpenRequestW(
            h_conn,
            &verb_hs,
            &path_hs,
            None,
            None,
            None,
            req_flags,
            Some(0),
        );
        if h_req.is_null() {
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
            return Err("Failed to open HTTPS request".to_string());
        }

        let hdr_u16: Vec<u16> = headers.encode_utf16().collect();
        let hdr_slice = if hdr_u16.is_empty() {
            None
        } else {
            Some(hdr_u16.as_slice())
        };
        let (body_ptr, body_len) = match body {
            Some(b) if !b.is_empty() => (Some(b.as_ptr().cast::<c_void>()), b.len() as u32),
            _ => (None, 0),
        };
        if HttpSendRequestW(h_req, hdr_slice, body_ptr, body_len).is_err() {
            let _ = InternetCloseHandle(h_req);
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
            return Err("HTTPS request failed".to_string());
        }

        let mut status: u32 = 0;
        let mut status_len = std::mem::size_of::<u32>() as u32;
        let _ = HttpQueryInfoW(
            h_req,
            HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
            Some((&mut status as *mut u32).cast::<c_void>()),
            &mut status_len,
            None,
        );

        let mut location_opt: Option<String> = None;
        if no_auto_redirect && matches!(status, 301 | 302 | 303 | 307 | 308) {
            let mut loc_buf = [0u16; 1024];
            let mut loc_bytes = (loc_buf.len() * 2) as u32;
            if HttpQueryInfoW(
                h_req,
                HTTP_QUERY_LOCATION,
                Some(loc_buf.as_mut_ptr().cast::<c_void>()),
                &mut loc_bytes,
                None,
            )
            .is_ok()
                && loc_bytes > 0
            {
                let u16_len = (loc_bytes as usize / 2).min(loc_buf.len());
                let s = String::from_utf16_lossy(&loc_buf[..u16_len])
                    .trim_matches('\0')
                    .trim()
                    .to_string();
                if !s.is_empty() {
                    location_opt = Some(s);
                }
            }
        }

        let mut out = Vec::with_capacity(8192);
        let mut buf = [0u8; 8192];
        loop {
            let mut read: u32 = 0;
            if InternetReadFile(
                h_req,
                buf.as_mut_ptr().cast::<c_void>(),
                buf.len() as u32,
                &mut read,
            )
            .is_err()
            {
                break;
            }
            if read == 0 {
                break;
            }
            if out.len().saturating_add(read as usize) > max_bytes {
                break;
            }
            out.extend_from_slice(&buf[..read as usize]);
        }

        let _ = InternetCloseHandle(h_req);
        let _ = InternetCloseHandle(h_conn);
        let _ = InternetCloseHandle(h_net);
        Ok((status, out, location_opt))
    }
}

#[cfg(target_os = "windows")]
fn perform_sync_push(cfg: &SyncTargetConfig, bundle: &CloudSyncBundle) -> Result<String, String> {
    let json = serde_json::to_string_pretty(bundle).map_err(|e| e.to_string())?;
    match cfg.provider.as_str() {
        "gist" => {
            let gist_id = cfg.url.trim().trim_matches('/');
            let gist_id = gist_id.rsplit('/').next().unwrap_or(gist_id);
            let clean_token: String = cfg
                .token
                .trim()
                .chars()
                .filter(|c| *c != '\r' && *c != '\n')
                .collect();
            if gist_id.is_empty()
                || !gist_id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
                || clean_token.is_empty()
            {
                return Err("Valid Gist ID and GitHub Token are required".to_string());
            }
            let api_url = format!("https://api.github.com/gists/{}", gist_id);
            let payload = serde_json::json!({
                "files": {
                    "fynexo_sync.json": {
                        "content": json
                    }
                }
            });
            let body_bytes = serde_json::to_vec(&payload).map_err(|e| e.to_string())?;
            let headers = format!(
                "Authorization: Bearer {}\r\nAccept: application/vnd.github+json\r\nContent-Type: application/json; charset=utf-8\r\n",
                clean_token
            );
            let (status, _) = wininet_https_request("PATCH", &api_url, &headers, Some(&body_bytes))?;
            if (200..300).contains(&status) {
                Ok("GitHub Gist synced".to_string())
            } else {
                Err(format!("GitHub Gist HTTP {}", status))
            }
        }
        _ => {
            if cfg.url.trim().is_empty() {
                return Err("WebDAV URL is required".to_string());
            }
            let mut headers = "Content-Type: application/json; charset=utf-8\r\n".to_string();
            if !cfg.username.trim().is_empty() || !cfg.token.trim().is_empty() {
                let auth = base64_encode(format!("{}:{}", cfg.username.trim(), cfg.token.trim()).as_bytes());
                headers.push_str(&format!("Authorization: Basic {}\r\n", auth));
            }
            let (status, _) = wininet_https_request("PUT", cfg.url.trim(), &headers, Some(json.as_bytes()))?;
            if (200..300).contains(&status) {
                Ok("WebDAV synced".to_string())
            } else {
                Err(format!("WebDAV HTTP {}", status))
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn perform_sync_pull(cfg: &SyncTargetConfig) -> Result<CloudSyncBundle, String> {
    match cfg.provider.as_str() {
        "gist" => {
            let gist_id = cfg.url.trim().trim_matches('/');
            let gist_id = gist_id.rsplit('/').next().unwrap_or(gist_id);
            if gist_id.is_empty()
                || !gist_id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
            {
                return Err("Valid Gist ID is required".to_string());
            }
            let api_url = format!("https://api.github.com/gists/{}", gist_id);
            let mut headers = "Accept: application/vnd.github+json\r\n".to_string();
            let clean_token: String = cfg
                .token
                .trim()
                .chars()
                .filter(|c| *c != '\r' && *c != '\n')
                .collect();
            if !clean_token.is_empty() {
                headers.push_str(&format!("Authorization: Bearer {}\r\n", clean_token));
            }
            let (status, body) = wininet_https_request("GET", &api_url, &headers, None)?;
            if !(200..300).contains(&status) {
                return Err(format!("GitHub Gist HTTP {}", status));
            }
            let root: serde_json::Value =
                serde_json::from_slice(&body).map_err(|e| format!("Invalid Gist JSON: {}", e))?;
            let file_obj = &root["files"]["fynexo_sync.json"];
            let truncated = file_obj["truncated"].as_bool().unwrap_or(false);
            let content_owned: String = if truncated {
                let raw_url = file_obj["raw_url"]
                    .as_str()
                    .ok_or_else(|| "Truncated Gist missing raw_url".to_string())?;
                let raw_bytes = https_get_bytes(raw_url, 8 * 1024 * 1024)?;
                String::from_utf8(raw_bytes).map_err(|_| "Invalid UTF-8 in Gist raw_url".to_string())?
            } else {
                file_obj["content"]
                    .as_str()
                    .ok_or_else(|| "fynexo_sync.json not found in Gist".to_string())?
                    .to_string()
            };
            serde_json::from_str::<CloudSyncBundle>(&content_owned)
                .map_err(|e| format!("Invalid sync bundle: {}", e))
        }
        _ => {
            if cfg.url.trim().is_empty() {
                return Err("WebDAV URL is required".to_string());
            }
            let mut headers = String::new();
            if !cfg.username.trim().is_empty() || !cfg.token.trim().is_empty() {
                let auth = base64_encode(format!("{}:{}", cfg.username.trim(), cfg.token.trim()).as_bytes());
                headers.push_str(&format!("Authorization: Basic {}\r\n", auth));
            }
            let (status, body) = wininet_https_request("GET", cfg.url.trim(), &headers, None)?;
            if status == 404 {
                // First-time sync to a fresh WebDAV URL: return an empty bundle so two-way sync proceeds to push cleanly.
                return Ok(CloudSyncBundle::default());
            }
            if !(200..300).contains(&status) {
                return Err(format!("WebDAV HTTP {}", status));
            }
            serde_json::from_slice::<CloudSyncBundle>(&body)
                .map_err(|e| format!("Invalid sync bundle: {}", e))
        }
    }
}

pub fn spawn_cloud_sync_push_with_vault(
    cfg: SyncTargetConfig,
    mut bundle: CloudSyncBundle,
    vault_enc: Option<(PasswordVault, String)>,
    proxy: EventLoopProxy<UserEvent>,
    zh: bool,
    silent: bool,
    action_tag: &str,
) {
    let action_owned = action_tag.to_string();
    #[cfg(target_os = "windows")]
    {
        std::thread::spawn(move || {
            if let Some((vault, pass)) = vault_enc {
                bundle.encrypted_vault = vault.encrypt_for_cloud(&pass).ok();
            }
            let res = perform_sync_push(&cfg, &bundle);
            match res {
                Ok(_) => {
                    let _ = proxy.send_event(UserEvent::CloudSyncResult {
                        action: action_owned,
                        ok: true,
                        silent,
                        message: if zh {
                            "云端同步上传成功".to_string()
                        } else {
                            "Cloud sync upload complete".to_string()
                        },
                        pulled_bundle: None,
                        decrypted_vault: None,
                    });
                }
                Err(e) => {
                    let _ = proxy.send_event(UserEvent::CloudSyncResult {
                        action: action_owned,
                        ok: false,
                        silent,
                        message: if zh {
                            format!("云端上传失败：{}", e)
                        } else {
                            format!("Cloud upload failed: {}", e)
                        },
                        pulled_bundle: None,
                        decrypted_vault: None,
                    });
                }
            }
        });
    }
    #[cfg(target_os = "android")]
    {
        std::thread::spawn(move || {
            if let Some((vault, pass)) = vault_enc {
                bundle.encrypted_vault = vault.encrypt_for_cloud(&pass).ok();
            }
            let json = match serde_json::to_string_pretty(&bundle) {
                Ok(j) => j,
                Err(e) => {
                    let _ = proxy.send_event(UserEvent::CloudSyncResult {
                        action: action_owned,
                        ok: false,
                        silent,
                        message: format!("Serialize error: {}", e),
                        pulled_bundle: None,
                        decrypted_vault: None,
                    });
                    return;
                }
            };
            let (method, url, headers, body) = match cfg.provider.as_str() {
                "gist" => {
                    let gist_id = cfg.url.trim().trim_matches('/');
                    let gist_id = gist_id.rsplit('/').next().unwrap_or(gist_id);
                    if cfg.token.trim().is_empty() {
                        let msg = if zh {
                            "请先填写 GitHub Token".to_string()
                        } else {
                            "GitHub Token is required".to_string()
                        };
                        let _ = proxy.send_event(UserEvent::CloudSyncResult {
                            action: action_owned,
                            ok: false,
                            silent,
                            message: msg,
                            pulled_bundle: None,
                            decrypted_vault: None,
                        });
                        return;
                    }
                    let payload = serde_json::json!({
                        "description": "Fynexo Browser Cloud Sync",
                        "public": false,
                        "files": { "fynexo_sync.json": { "content": json } }
                    });
                    let hdrs = serde_json::json!({
                        "Authorization": format!("Bearer {}", cfg.token.trim()),
                        "Accept": "application/vnd.github+json",
                        "Content-Type": "application/json; charset=utf-8"
                    });
                    if gist_id.is_empty() {
                        ("POST", "https://api.github.com/gists".to_string(), hdrs.to_string(), Some(payload.to_string()))
                    } else {
                        ("PATCH", format!("https://api.github.com/gists/{}", gist_id), hdrs.to_string(), Some(payload.to_string()))
                    }
                }
                _ => {
                    if !cfg.url.trim().starts_with("https://") {
                        let msg = if zh {
                            "请填写有效的 HTTPS WebDAV 地址".to_string()
                        } else {
                            "Valid HTTPS WebDAV URL is required".to_string()
                        };
                        let _ = proxy.send_event(UserEvent::CloudSyncResult {
                            action: action_owned,
                            ok: false,
                            silent,
                            message: msg,
                            pulled_bundle: None,
                            decrypted_vault: None,
                        });
                        return;
                    }
                    let mut hdr_map = serde_json::Map::new();
                    hdr_map.insert(
                        "Content-Type".to_string(),
                        serde_json::Value::String("application/json; charset=utf-8".to_string()),
                    );
                    if !cfg.username.trim().is_empty() || !cfg.token.trim().is_empty() {
                        let auth = base64_encode(
                            format!("{}:{}", cfg.username.trim(), cfg.token.trim()).as_bytes(),
                        );
                        hdr_map.insert(
                            "Authorization".to_string(),
                            serde_json::Value::String(format!("Basic {}", auth)),
                        );
                    }
                    (
                        "PUT",
                        cfg.url.trim().to_string(),
                        serde_json::Value::Object(hdr_map).to_string(),
                        Some(json),
                    )
                }
            };
            let _ = proxy.send_event(UserEvent::AndroidCloudSyncHttp {
                action: if silent { format!("silent_{}", action_owned) } else { action_owned },
                provider: cfg.provider,
                method: method.to_string(),
                url,
                headers_json: headers,
                body,
            });
        });
    }
    #[cfg(not(any(target_os = "windows", target_os = "android")))]
    {
        let _ = (cfg, bundle, vault_enc);
        let msg = if zh {
            "云端同步暂仅支持 Windows 与 Android".to_string()
        } else {
            "Cloud sync is supported on Windows and Android".to_string()
        };
        let _ = proxy.send_event(UserEvent::CloudSyncResult {
            action: action_owned,
            ok: false,
            silent,
            message: msg,
            pulled_bundle: None,
            decrypted_vault: None,
        });
    }
}

pub fn spawn_cloud_sync_pull_ex(
    cfg: SyncTargetConfig,
    vault_passphrase: Option<String>,
    proxy: EventLoopProxy<UserEvent>,
    zh: bool,
    silent: bool,
    action_tag: &str,
) {
    let action_owned = action_tag.to_string();
    #[cfg(target_os = "windows")]
    {
        std::thread::spawn(move || match perform_sync_pull(&cfg) {
            Ok(mut bundle) => {
                let decrypted_vault = match (bundle.encrypted_vault.take(), vault_passphrase.as_deref()) {
                    (Some(enc_blob), Some(pass)) if !pass.trim().is_empty() => {
                        Some(PasswordVault::decrypt_from_cloud(&enc_blob, pass))
                    }
                    _ => None,
                };
                let _ = proxy.send_event(UserEvent::CloudSyncResult {
                    action: action_owned,
                    ok: true,
                    silent,
                    message: if zh {
                        format!("已从云端拉取并合并 {} 条书签与配置", bundle.bookmarks.len())
                    } else {
                        format!("Pulled & merged {} bookmarks & settings from cloud", bundle.bookmarks.len())
                    },
                    pulled_bundle: Some(Box::new(bundle)),
                    decrypted_vault,
                });
            }
            Err(e) => {
                let _ = proxy.send_event(UserEvent::CloudSyncResult {
                    action: action_owned,
                    ok: false,
                    silent,
                    message: if zh {
                        format!("云端拉取失败：{}", e)
                    } else {
                        format!("Cloud pull failed: {}", e)
                    },
                    pulled_bundle: None,
                    decrypted_vault: None,
                });
            }
        });
    }
    #[cfg(target_os = "android")]
    {
        let _ = vault_passphrase;
        let (url, headers) = match cfg.provider.as_str() {
            "gist" => {
                let gist_id = cfg.url.trim().trim_matches('/');
                let gist_id = gist_id.rsplit('/').next().unwrap_or(gist_id);
                if gist_id.is_empty() {
                    let msg = if zh {
                        "请先填写 Gist ID".to_string()
                    } else {
                        "Gist ID is required".to_string()
                    };
                    let _ = proxy.send_event(UserEvent::CloudSyncResult {
                        action: action_owned,
                        ok: false,
                        silent,
                        message: msg,
                        pulled_bundle: None,
                        decrypted_vault: None,
                    });
                    return;
                }
                let mut hdr_map = serde_json::Map::new();
                hdr_map.insert(
                    "Accept".to_string(),
                    serde_json::Value::String("application/vnd.github+json".to_string()),
                );
                if !cfg.token.trim().is_empty() {
                    hdr_map.insert(
                        "Authorization".to_string(),
                        serde_json::Value::String(format!("Bearer {}", cfg.token.trim())),
                    );
                }
                (
                    format!("https://api.github.com/gists/{}", gist_id),
                    serde_json::Value::Object(hdr_map).to_string(),
                )
            }
            _ => {
                if !cfg.url.trim().starts_with("https://") {
                    let msg = if zh {
                        "请填写有效的 HTTPS WebDAV 地址".to_string()
                    } else {
                        "Valid HTTPS WebDAV URL is required".to_string()
                    };
                    let _ = proxy.send_event(UserEvent::CloudSyncResult {
                        action: action_owned,
                        ok: false,
                        silent,
                        message: msg,
                        pulled_bundle: None,
                        decrypted_vault: None,
                    });
                    return;
                }
                let mut hdr_map = serde_json::Map::new();
                if !cfg.username.trim().is_empty() || !cfg.token.trim().is_empty() {
                    let auth = base64_encode(
                        format!("{}:{}", cfg.username.trim(), cfg.token.trim()).as_bytes(),
                    );
                    hdr_map.insert(
                        "Authorization".to_string(),
                        serde_json::Value::String(format!("Basic {}", auth)),
                    );
                }
                (
                    cfg.url.trim().to_string(),
                    serde_json::Value::Object(hdr_map).to_string(),
                )
            }
        };
        let _ = proxy.send_event(UserEvent::AndroidCloudSyncHttp {
            action: if silent { format!("silent_{}", action_owned) } else { action_owned },
            provider: cfg.provider,
            method: "GET".to_string(),
            url,
            headers_json: headers,
            body: None,
        });
    }
    #[cfg(not(any(target_os = "windows", target_os = "android")))]
    {
        let _ = (cfg, vault_passphrase);
        let msg = if zh {
            "云端同步暂仅支持 Windows 与 Android".to_string()
        } else {
            "Cloud sync is supported on Windows and Android".to_string()
        };
        let _ = proxy.send_event(UserEvent::CloudSyncResult {
            action: action_owned,
            ok: false,
            silent,
            message: msg,
            pulled_bundle: None,
            decrypted_vault: None,
        });
    }
}

/// Parse an Android HTTP sync callback body into a `CloudSyncResult` event.
pub fn parse_pulled_bundle_response(provider: &str, body: &str) -> Result<CloudSyncBundle, String> {
    if provider == "gist" {
        let root: serde_json::Value =
            serde_json::from_str(body).map_err(|e| format!("Invalid Gist JSON: {}", e))?;
        let content = root["files"]["fynexo_sync.json"]["content"]
            .as_str()
            .ok_or_else(|| "fynexo_sync.json not found in Gist".to_string())?;
        serde_json::from_str::<CloudSyncBundle>(content)
            .map_err(|e| format!("Invalid sync bundle: {}", e))
    } else {
        serde_json::from_str::<CloudSyncBundle>(body)
            .map_err(|e| format!("Invalid sync bundle: {}", e))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_encode_matches_rfc_vectors() {
        assert_eq!(base64_encode(b""), "");
        assert_eq!(base64_encode(b"f"), "Zg==");
        assert_eq!(base64_encode(b"fo"), "Zm8=");
        assert_eq!(base64_encode(b"foo"), "Zm9v");
        assert_eq!(base64_encode(b"user:pass"), "dXNlcjpwYXNz");
    }

    #[test]
    fn sync_bundle_roundtrip_preserves_bookmarks_and_excludes_secrets() {
        let cfg = AppConfig::default();
        let adb = AdblockConfig::default();
        let vault = PasswordVault::default();
        let b = CloudSyncBundle::build(&cfg, &[], &[], &[], &[], &[], &[], &[], &adb, &vault);
        let json = serde_json::to_string(&b).unwrap();
        assert!(!json.contains("sync_token"));
        assert!(!json.contains("sync_vault_passphrase"));
        let parsed: CloudSyncBundle = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.fynexo_sync_version, 2);

        // V1 backward compatibility test
        let v1_json = r#"{"fynexo_sync_version":1,"updated_at":123,"bookmarks":[],"theme":"dark"}"#;
        let parsed_v1: CloudSyncBundle = serde_json::from_str(v1_json).unwrap();
        assert_eq!(parsed_v1.fynexo_sync_version, 1);
        assert!(parsed_v1.history.is_empty());
        assert!(parsed_v1.shared_tabs.is_empty());
    }

    #[test]
    fn public_host_check_blocks_ssrf_targets() {
        assert!(is_public_https_host("easylist.to"));
        assert!(is_public_https_host("pgl.yoyo.org"));
        assert!(!is_public_https_host("localhost"));
        assert!(!is_public_https_host("fynexo.localhost"));
        assert!(!is_public_https_host("127.0.0.1"));
        assert!(!is_public_https_host("169.254.169.254"));
        assert!(!is_public_https_host("10.0.0.1"));
        assert!(!is_public_https_host("192.168.1.1"));
        assert!(!is_public_https_host("172.16.0.5"));
        assert!(!is_public_https_host("[::1]"));
        assert!(!is_public_https_host("printer.local"));
    }
}
