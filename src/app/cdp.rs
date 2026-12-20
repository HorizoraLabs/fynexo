//! Windows WebView2 Chromium DevTools Protocol (CDP) helpers:
//! - Responsive Design Mode viewport/touch/media/network emulation (with proper `Network.disable`)
//! - True Hard Reload & origin-scoped cache/Service Worker clearing
//! - Local-only self-signed HTTPS certificate trust & revocation (`ClearServerCertificateErrorActions`)

/// Applies true Chromium CDP viewport, touch, network throttling, and color-scheme
/// emulation for Responsive Design Mode.
#[cfg(target_os = "windows")]
#[allow(clippy::too_many_arguments)]
pub fn apply_windows_responsive_emulation(
    webview: &wry::WebView,
    width: u32,
    height: u32,
    dpr: f64,
    mobile: bool,
    scale: f64,
    network: &str,
    color_scheme: &str,
) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let w_clamped = width.clamp(240, 3840);
    let h_clamped = height.clamp(240, 2160);
    let dpr_clamped = if dpr.is_finite() { dpr.clamp(1.0, 3.0) } else { 1.0 };
    let scale_clamped = if scale.is_finite() { scale.clamp(0.15, 2.0) } else { 1.0 };

    let metrics_json = serde_json::json!({
        "width": w_clamped,
        "height": h_clamped,
        "deviceScaleFactor": dpr_clamped,
        "mobile": mobile,
        "scale": scale_clamped,
        "screenWidth": w_clamped,
        "screenHeight": h_clamped,
        "positionX": 0,
        "positionY": 0,
    })
    .to_string();

    let touch_json = serde_json::json!({
        "enabled": mobile,
        "maxTouchPoints": if mobile { 5 } else { 1 },
    })
    .to_string();

    let mouse_touch_json = serde_json::json!({
        "enabled": mobile,
        "configuration": if mobile { "mobile" } else { "desktop" },
    })
    .to_string();

    let media_json = match color_scheme {
        "light" => r#"{"features":[{"name":"prefers-color-scheme","value":"light"}]}"#.to_string(),
        "dark" => r#"{"features":[{"name":"prefers-color-scheme","value":"dark"}]}"#.to_string(),
        _ => r#"{"features":[]}"#.to_string(),
    };

    let throttle_active = matches!(network, "fast4g" | "slow3g" | "offline");
    let net_json = match network {
        "fast4g" => serde_json::json!({
            "offline": false,
            "latency": 40,
            "downloadThroughput": 1200000,
            "uploadThroughput": 400000,
            "connectionType": "cellular4g",
        })
        .to_string(),
        "slow3g" => serde_json::json!({
            "offline": false,
            "latency": 400,
            "downloadThroughput": 50000,
            "uploadThroughput": 25000,
            "connectionType": "cellular3g",
        })
        .to_string(),
        "offline" => serde_json::json!({
            "offline": true,
            "latency": 0,
            "downloadThroughput": 0,
            "uploadThroughput": 0,
            "connectionType": "none",
        })
        .to_string(),
        _ => serde_json::json!({
            "offline": false,
            "latency": 0,
            "downloadThroughput": -1,
            "uploadThroughput": -1,
        })
        .to_string(),
    };

    let core_wv = webview.webview();
    unsafe {
        let h1 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p1 = HSTRING::from(metrics_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setDeviceMetricsOverride"), &p1, &h1);

        let h2 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p2 = HSTRING::from(touch_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setTouchEmulationEnabled"), &p2, &h2);

        let h3 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p3 = HSTRING::from(mouse_touch_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmitTouchEventsForMouse"), &p3, &h3);

        let h4 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p4 = HSTRING::from(media_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmulatedMedia"), &p4, &h4);

        if throttle_active {
            let h5 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let p5 = HSTRING::from("{}");
            let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.enable"), &p5, &h5);

            let h6 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let p6 = HSTRING::from(net_json);
            let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.emulateNetworkConditions"), &p6, &h6);
        } else {
            let h6 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let p6 = HSTRING::from(net_json);
            let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.emulateNetworkConditions"), &p6, &h6);

            let h7 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let p7 = HSTRING::from("{}");
            let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.disable"), &p7, &h7);
        }
    }
}

/// Clears Chromium CDP viewport, touch, media, and network emulation when exiting Responsive Mode.
#[cfg(target_os = "windows")]
pub fn clear_windows_responsive_emulation(webview: &wry::WebView) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        let h1 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p1 = HSTRING::from("{}");
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.clearDeviceMetricsOverride"), &p1, &h1);

        let h2 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p2 = HSTRING::from(r#"{"enabled":false}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setTouchEmulationEnabled"), &p2, &h2);

        let h3 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p3 = HSTRING::from(r#"{"enabled":false,"configuration":"desktop"}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmitTouchEventsForMouse"), &p3, &h3);

        let h4 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p4 = HSTRING::from(r#"{"features":[]}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmulatedMedia"), &p4, &h4);

        let h5 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p5 = HSTRING::from(
            r#"{"offline":false,"latency":0,"downloadThroughput":-1,"uploadThroughput":-1}"#,
        );
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.emulateNetworkConditions"), &p5, &h5);

        let h6 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p6 = HSTRING::from("{}");
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.disable"), &p6, &h6);
    }
}

/// Extracts `http(s)://host[:port]` origin from a URL while stripping any `userinfo@` prefix.
#[cfg(any(target_os = "windows", test))]
fn extract_http_origin(page_url: &str) -> Option<String> {
    let trimmed = page_url.trim();
    let lower = trimmed.to_ascii_lowercase();
    let scheme_end = if lower.starts_with("https://") {
        8
    } else if lower.starts_with("http://") {
        7
    } else {
        return None;
    };
    let rest = &trimmed[scheme_end..];
    let auth_end = rest.find(['/', '?', '#', '\\']).unwrap_or(rest.len());
    let auth = &rest[..auth_end];
    let host_port = auth.rsplit('@').next().unwrap_or("");
    if host_port.is_empty() {
        return None;
    }
    Some(format!("{}{}", &lower[..scheme_end], host_port))
}

/// Performs a true Chromium CDP hard reload (`Page.reload({ ignoreCache: true })`),
/// optionally clearing site cache storage and Service Workers for the active origin first
/// without wiping user cookies or other tabs' cache.
#[cfg(target_os = "windows")]
pub fn hard_reload_windows_webview(
    webview: &wry::WebView,
    clear_site_data: bool,
    page_url: Option<&str>,
) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    let origin_opt = page_url.and_then(extract_http_origin);

    unsafe {
        if clear_site_data {
            if let Some(origin) = origin_opt {
                let clear_json = serde_json::json!({
                    "origin": origin,
                    "storageTypes": "appcache,cache_storage,service_workers",
                })
                .to_string();
                let core_cb = core_wv.clone();
                let h_clear = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |_, _| {
                    let h_rel = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
                    let p_rel = HSTRING::from(r#"{"ignoreCache":true}"#);
                    let _ = core_cb.CallDevToolsProtocolMethod(w!("Page.reload"), &p_rel, &h_rel);
                    Ok(())
                }));
                let p_clear = HSTRING::from(clear_json);
                if core_wv
                    .CallDevToolsProtocolMethod(w!("Storage.clearDataForOrigin"), &p_clear, &h_clear)
                    .is_ok()
                {
                    return;
                }
            }
        }

        let h_rel = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p_rel = HSTRING::from(r#"{"ignoreCache":true}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Page.reload"), &p_rel, &h_rel);
    }
}

/// Checks if a URI belongs strictly to a local/private development host
/// (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`, or RFC1918 LAN IPv4).
/// Rejects any authority containing `@` (userinfo confusion) or `\` (path trickery).
/// Public domains MUST NEVER match.
#[cfg(any(target_os = "windows", test))]
pub(crate) fn is_local_dev_cert_uri(uri: &str) -> bool {
    let trimmed = uri.trim();
    let lower = trimmed.to_ascii_lowercase();
    let scheme_end = if lower.starts_with("https://") {
        8
    } else if lower.starts_with("wss://") {
        6
    } else {
        return false;
    };
    let rest = &trimmed[scheme_end..];
    let auth_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let auth = &rest[..auth_end];
    if auth.is_empty() || auth.contains('@') || auth.contains('\\') {
        return false;
    }
    let host_part = if let Some(b) = auth.strip_prefix('[') {
        match b.find(']') {
            Some(end_idx) => {
                let after = &b[end_idx + 1..];
                if !after.is_empty() && !after.starts_with(':') {
                    return false;
                }
                &b[..end_idx]
            }
            None => return false,
        }
    } else {
        auth.split(':').next().unwrap_or("")
    };
    let h = host_part.to_ascii_lowercase();
    if h.is_empty() || h == "fynexo.localhost" {
        return false;
    }
    if h == "localhost" || h == "::1" || h.ends_with(".localhost") || h.ends_with(".local") {
        return true;
    }
    if let Ok(ip) = h.parse::<std::net::Ipv4Addr>() {
        return ip.is_loopback() || ip.is_private();
    }
    false
}

/// Attaches a Windows WebView2 `ServerCertificateErrorDetected` handler that ONLY allows
/// self-signed HTTPS certificates on local dev hosts (`localhost` / LAN IPv4) when the
/// user explicitly enables `allow_insecure_localhost`. Public sites always enforce strict TLS.
#[cfg(target_os = "windows")]
pub fn attach_windows_local_cert_handler(
    webview: &wry::WebView,
    app_state: std::sync::Arc<std::sync::Mutex<crate::app::AppState>>,
    proxy: tao::event_loop::EventLoopProxy<crate::app::UserEvent>,
) {
    use std::sync::atomic::{AtomicU64, Ordering};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_14, COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW,
        COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_DEFAULT,
    };
    use webview2_com::{take_pwstr, ServerCertificateErrorDetectedEventHandler};
    use windows::core::{Interface, PWSTR};
    use wry::WebViewExtWindows;

    static LAST_LOCAL_CERT_TOAST_SEC: AtomicU64 = AtomicU64::new(0);

    let core_wv = webview.webview();
    let Ok(wv14) = core_wv.cast::<ICoreWebView2_14>() else {
        return;
    };
    let handler = ServerCertificateErrorDetectedEventHandler::create(Box::new(move |_, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut uri_pw = PWSTR::null();
        let uri = unsafe {
            if args.RequestUri(&mut uri_pw).is_ok() {
                take_pwstr(uri_pw)
            } else {
                String::new()
            }
        };
        if is_local_dev_cert_uri(&uri) {
            let (allow, zh) = match app_state.lock() {
                Ok(st) => (
                    st.config.allow_insecure_localhost,
                    crate::util::is_zh_lang(&st.config.language),
                ),
                Err(_) => (false, false),
            };
            if allow {
                unsafe {
                    let _ = args.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW);
                }
                return Ok(());
            } else {
                let now = crate::config::now_unix_secs();
                let prev = LAST_LOCAL_CERT_TOAST_SEC.load(Ordering::Relaxed);
                if now.saturating_sub(prev) >= 5 {
                    LAST_LOCAL_CERT_TOAST_SEC.store(now, Ordering::Relaxed);
                    let _ = proxy.send_event(crate::app::UserEvent::Toast(if zh {
                        "检测到本地自签名 HTTPS 证书：可在地址栏站点信息中开启「信任本地自签名证书」"
                            .to_string()
                    } else {
                        "Local self-signed HTTPS blocked: enable 'Trust local self-signed HTTPS' in Site Info"
                            .to_string()
                    }));
                }
            }
        }
        unsafe {
            let _ = args.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_DEFAULT);
        }
        Ok(())
    }));

    let mut token = 0i64;
    unsafe {
        let _ = wv14.add_ServerCertificateErrorDetected(&handler, &mut token);
    }
}

/// Revokes cached `ALWAYS_ALLOW` server certificate error actions on a WebView2 instance
/// when the user turns off `allow_insecure_localhost`.
#[cfg(target_os = "windows")]
pub fn clear_windows_local_cert_exceptions(webview: &wry::WebView) {
    use webview2_com::ClearServerCertificateErrorActionsCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_14;
    use windows::core::Interface;
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    let Ok(wv14) = core_wv.cast::<ICoreWebView2_14>() else {
        return;
    };
    let handler = ClearServerCertificateErrorActionsCompletedHandler::create(Box::new(|_| Ok(())));
    unsafe {
        let _ = wv14.ClearServerCertificateErrorActions(&handler);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_dev_cert_uri_rejects_userinfo_and_public_hosts() {
        assert!(is_local_dev_cert_uri("https://localhost:5173/app"));
        assert!(is_local_dev_cert_uri("HTTPS://LOCALHOST/"));
        assert!(is_local_dev_cert_uri("https://127.0.0.1:8443/"));
        assert!(is_local_dev_cert_uri("https://[::1]:3000/api"));
        assert!(is_local_dev_cert_uri("https://192.168.1.42:8080/"));
        assert!(is_local_dev_cert_uri("wss://api.localhost:9000/ws"));

        // Must reject @ userinfo bypass, backslash confusion, internal host, and public domains
        assert!(!is_local_dev_cert_uri("https://127.0.0.1:443@evil.com/"));
        assert!(!is_local_dev_cert_uri("https://[::1]@evil.com/"));
        assert!(!is_local_dev_cert_uri("https://localhost\\@evil.com/"));
        assert!(!is_local_dev_cert_uri("https://fynexo.localhost/"));
        assert!(!is_local_dev_cert_uri("https://example.com/"));
        assert!(!is_local_dev_cert_uri("http://localhost:5173/"));
    }

    #[test]
    fn extract_origin_strips_userinfo() {
        assert_eq!(
            extract_http_origin("https://user:pass@localhost:5173/foo?a=1"),
            Some("https://localhost:5173".to_string())
        );
    }
}
