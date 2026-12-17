//! Docked Native Chromium DevTools support (Windows WebView2).
//!
//! Spawns WebView2 with an ephemeral loopback-only `--remote-debugging-port=<port>`
//! when `devtools_mode == "docked"`, resolves the exact CDP target ID of the active tab
//! via `ICoreWebView2::CallDevToolsProtocolMethod("Target.getTargetInfo", "{}")`, and hosts
//! Chromium's official DevTools frontend inside an isolated child WebView docked right or bottom.

use std::error::Error;

#[cfg(target_os = "windows")]
use std::io::{Read, Write};
#[cfg(target_os = "windows")]
use std::net::{SocketAddr, TcpListener, TcpStream};
#[cfg(target_os = "windows")]
use std::time::Duration;

#[cfg(target_os = "windows")]
use tao::event_loop::EventLoopProxy;
#[cfg(target_os = "windows")]
use wry::{WebContext, WebViewBuilder, WebViewBuilderExtWindows};

#[cfg(target_os = "windows")]
use super::events::UserEvent;
#[cfg(target_os = "windows")]
use super::webview::{enable_clip_siblings, sync_webview_bounds_rect, ContentBounds};

/// Allocates a free ephemeral loopback TCP port on `127.0.0.1`.
/// Returns `0` on failure or non-Windows platforms.
pub fn allocate_local_cdp_port() -> u16 {
    #[cfg(target_os = "windows")]
    {
        TcpListener::bind("127.0.0.1:0")
            .ok()
            .and_then(|l| l.local_addr().ok())
            .map(|a| a.port())
            .unwrap_or(0)
    }
    #[cfg(not(target_os = "windows"))]
    {
        0
    }
}

#[cfg(target_os = "windows")]
fn decode_chunked_body(raw: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(raw.len());
    let mut pos = 0usize;
    while pos < raw.len() {
        let Some(rel_crlf) = raw[pos..].windows(2).position(|w| w == b"\r\n") else {
            break;
        };
        let size_line = std::str::from_utf8(&raw[pos..pos + rel_crlf]).unwrap_or("");
        let hex_part = size_line.split(';').next().unwrap_or("").trim();
        let Ok(chunk_len) = usize::from_str_radix(hex_part, 16) else {
            break;
        };
        pos += rel_crlf + 2;
        if chunk_len == 0 || pos + chunk_len > raw.len() {
            break;
        }
        out.extend_from_slice(&raw[pos..pos + chunk_len]);
        pos += chunk_len;
        if raw.get(pos..pos + 2) == Some(b"\r\n") {
            pos += 2;
        }
    }
    out
}

#[cfg(target_os = "windows")]
fn fetch_cdp_targets_json(cdp_port: u16) -> Option<Vec<serde_json::Value>> {
    if cdp_port == 0 {
        return None;
    }
    let addr: SocketAddr = format!("127.0.0.1:{}", cdp_port).parse().ok()?;
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_millis(900)).ok()?;
    let _ = stream.set_read_timeout(Some(Duration::from_millis(1200)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(800)));

    let req = format!(
        "GET /json/list HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nAccept: application/json\r\nConnection: close\r\n\r\n",
        cdp_port
    );
    stream.write_all(req.as_bytes()).ok()?;

    let mut buf = Vec::with_capacity(16 * 1024);
    let mut tmp = [0u8; 4096];
    loop {
        match stream.read(&mut tmp) {
            Ok(0) => break,
            Ok(n) => {
                if buf.len() + n > 512 * 1024 {
                    break;
                }
                buf.extend_from_slice(&tmp[..n]);
            }
            Err(_) => break,
        }
    }

    let hdr_end = buf.windows(4).position(|w| w == b"\r\n\r\n")?;
    let headers_str = std::str::from_utf8(&buf[..hdr_end])
        .unwrap_or("")
        .to_ascii_lowercase();
    let raw_body = &buf[hdr_end + 4..];
    let body = if headers_str.contains("transfer-encoding: chunked") {
        decode_chunked_body(raw_body)
    } else {
        raw_body.to_vec()
    };

    let parsed: serde_json::Value = serde_json::from_slice(&body).ok()?;
    parsed.as_array().cloned()
}

#[cfg(target_os = "windows")]
fn frontend_url_for_target(cdp_port: u16, target: &serde_json::Value) -> Option<String> {
    let tid = target.get("id").and_then(|v| v.as_str()).unwrap_or("").trim();
    if let Some(raw_fe) = target
        .get("devtoolsFrontendUrl")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        if raw_fe.starts_with('/') {
            return Some(format!("http://127.0.0.1:{}{}", cdp_port, raw_fe));
        }
        if raw_fe.starts_with("http://127.0.0.1:") {
            return Some(raw_fe.to_string());
        }
        if let Some(q_idx) = raw_fe.find("?ws=") {
            return Some(format!(
                "http://127.0.0.1:{}/devtools/inspector.html{}",
                cdp_port,
                &raw_fe[q_idx..]
            ));
        }
    }
    if !tid.is_empty() {
        return Some(format!(
            "http://127.0.0.1:{}/devtools/inspector.html?ws=127.0.0.1:{}/devtools/page/{}",
            cdp_port, cdp_port, tid
        ));
    }
    None
}

#[cfg(target_os = "windows")]
fn is_inspectable_page_target(t: &serde_json::Value) -> bool {
    if t.get("type").and_then(|v| v.as_str()) != Some("page") {
        return false;
    }
    let u = t
        .get("url")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    !u.starts_with("http://fynexo.localhost/hud") && !u.starts_with("fynexo://localhost/hud")
}

#[cfg(target_os = "windows")]
fn resolve_frontend_url(
    cdp_port: u16,
    target_id: Option<&str>,
    fallback_url: &str,
    targets: &[serde_json::Value],
) -> Option<String> {
    let pages: Vec<&serde_json::Value> = targets
        .iter()
        .filter(|t| is_inspectable_page_target(t))
        .collect();

    if let Some(want_id) = target_id.filter(|s| !s.is_empty()) {
        if let Some(hit) = pages
            .iter()
            .find(|t| t.get("id").and_then(|v| v.as_str()) == Some(want_id))
        {
            if let Some(url) = frontend_url_for_target(cdp_port, hit) {
                return Some(url);
            }
        }
        // Even if `/json/list` hasn't listed it yet, build the direct inspector URL for the exact targetId.
        return Some(format!(
            "http://127.0.0.1:{}/devtools/inspector.html?ws=127.0.0.1:{}/devtools/page/{}",
            cdp_port, cdp_port, want_id
        ));
    }

    let want_url = fallback_url.trim();
    if !want_url.is_empty() {
        if let Some(hit) = pages
            .iter()
            .find(|t| t.get("url").and_then(|v| v.as_str()) == Some(want_url))
        {
            if let Some(url) = frontend_url_for_target(cdp_port, hit) {
                return Some(url);
            }
        }
    }

    pages
        .first()
        .and_then(|hit| frontend_url_for_target(cdp_port, hit))
}

#[cfg(target_os = "windows")]
fn spawn_cdp_resolve_thread(
    cdp_port: u16,
    target_id: Option<String>,
    fallback_url: String,
    win_id: usize,
    tab_id: usize,
    proxy: EventLoopProxy<UserEvent>,
) {
    std::thread::spawn(move || {
        let mut frontend_url = None;
        for attempt in 0..2 {
            if let Some(targets) = fetch_cdp_targets_json(cdp_port) {
                frontend_url = resolve_frontend_url(
                    cdp_port,
                    target_id.as_deref(),
                    &fallback_url,
                    &targets,
                );
                if frontend_url.is_some() {
                    break;
                }
            }
            if attempt == 0 {
                std::thread::sleep(Duration::from_millis(120));
            }
        }
        let _ = proxy.send_event(UserEvent::DockedDevtoolsTargetReady {
            win_id,
            tab_id,
            frontend_url,
        });
    });
}

/// Resolves the exact CDP DevTools frontend URL for `webview` without blocking the UI thread.
/// Emits `UserEvent::DockedDevtoolsTargetReady` on completion.
#[cfg(target_os = "windows")]
pub fn query_cdp_target_for_webview(
    webview: &wry::WebView,
    cdp_port: u16,
    fallback_url: String,
    win_id: usize,
    tab_id: usize,
    proxy: EventLoopProxy<UserEvent>,
) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::w;
    use wry::WebViewExtWindows;

    if cdp_port == 0 {
        let _ = proxy.send_event(UserEvent::DockedDevtoolsTargetReady {
            win_id,
            tab_id,
            frontend_url: None,
        });
        return;
    }

    let core_wv = webview.webview();
    let proxy_cb = proxy.clone();
    let fallback_cb = fallback_url.clone();
    let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
        move |hr, json_str| {
            let tid = if hr.is_ok() {
                serde_json::from_str::<serde_json::Value>(&json_str)
                    .ok()
                    .and_then(|v| {
                        v.get("targetInfo")
                            .and_then(|ti| ti.get("targetId"))
                            .and_then(|id| id.as_str())
                            .map(|s| s.to_string())
                    })
            } else {
                None
            };
            spawn_cdp_resolve_thread(
                cdp_port,
                tid,
                fallback_cb.clone(),
                win_id,
                tab_id,
                proxy_cb.clone(),
            );
            Ok(())
        },
    ));

    let invoked = unsafe {
        core_wv.CallDevToolsProtocolMethod(w!("Target.getTargetInfo"), w!("{}"), &handler)
    };
    if invoked.is_err() {
        spawn_cdp_resolve_thread(cdp_port, None, fallback_url, win_id, tab_id, proxy);
    }
}

/// Builds an isolated child WebView that hosts Chromium's official DevTools frontend docked inside `window`.
/// Uses a dedicated `WebContext` (without `--remote-debugging-port`) so JS breakpoints in the inspected
/// tab never freeze the DevTools UI and the DevTools pane itself never appears in `/json/list`.
#[cfg(target_os = "windows")]
#[allow(clippy::too_many_arguments)]
pub fn build_docked_devtools_webview(
    window: &tao::window::Window,
    devtools_ctx: &mut WebContext,
    initial_url: &str,
    bounds: ContentBounds,
    cdp_port: u16,
    prefer_dark: bool,
    event_proxy: &EventLoopProxy<UserEvent>,
    win_id: usize,
) -> Result<wry::WebView, Box<dyn Error>> {
    let bg = if prefer_dark {
        (24, 24, 27, 255)
    } else {
        (255, 255, 255, 255)
    };
    let allowed_prefix = format!("http://127.0.0.1:{}/", cdp_port);
    let proxy_nw = event_proxy.clone();

    let wv = WebViewBuilder::new_with_web_context(devtools_ctx)
        .with_background_color(bg)
        .with_visible(true)
        .with_devtools(false)
        .with_theme(if prefer_dark {
            wry::Theme::Dark
        } else {
            wry::Theme::Light
        })
        .with_navigation_handler(move |url| {
            let lower = url.trim().to_ascii_lowercase();
            lower.starts_with(&allowed_prefix)
                || lower.starts_with("devtools://")
                || lower.starts_with("chrome-devtools://")
                || lower == "about:blank"
        })
        .with_new_window_req_handler(move |url, _| {
            if super::security::is_safe_external_http_url(&url) {
                let _ = proxy_nw.send_event(UserEvent::OpenUrlInWindow { win_id, url });
            }
            wry::NewWindowResponse::Deny
        })
        .with_bounds(wry::Rect {
            position: wry::dpi::Position::Physical(wry::dpi::PhysicalPosition::new(
                bounds.x, bounds.y,
            )),
            size: wry::dpi::Size::Physical(wry::dpi::PhysicalSize::new(
                bounds.width.max(1),
                bounds.height.max(1),
            )),
        })
        .with_url(initial_url)
        .build_as_child(window)?;

    enable_clip_siblings(&wv);
    sync_webview_bounds_rect(&wv, bounds);
    Ok(wv)
}

#[cfg(not(target_os = "windows"))]
#[allow(dead_code)]
pub fn _noop_non_windows() -> Result<(), Box<dyn Error>> {
    Ok(())
}
