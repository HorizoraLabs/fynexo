//! Native HTTPS/TLS certificate inspector and concurrent bookmark link health checker.
//!
//! Uses Windows WinInet (`Win32_Networking_WinInet`, already linked with zero extra crates)
//! and automatically respects Fynexo's configured proxy settings via `sync::open_wininet_handle`.

use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use tao::event_loop::EventLoopProxy;

use super::events::UserEvent;

static BOOKMARK_HEALTH_IN_FLIGHT: AtomicBool = AtomicBool::new(false);

struct ResetAtomicGuard<'a>(&'a AtomicBool);
impl Drop for ResetAtomicGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TlsCertInfo {
    pub url: String,
    pub host: String,
    pub ok: bool,
    pub is_https: bool,
    pub subject: String,
    pub issuer: String,
    pub valid_from: String,
    pub valid_to: String,
    pub protocol: String,
    pub key_bits: u32,
    pub raw_summary: String,
    pub error: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BookmarkHealthItem {
    pub url: String,
    pub status: u32,
    pub ok: bool,
    pub reason: String,
}

fn parse_http_or_https_url(raw: &str) -> Result<(bool, String, u16, String), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || trimmed.bytes().any(|b| b <= 0x20 || b == 0x7f)
        || trimmed.contains('\\')
    {
        return Err("Invalid URL characters".to_string());
    }
    let without_fragment = trimmed.split('#').next().unwrap_or(trimmed);
    let (is_https, rest) = if without_fragment.len() >= 8
        && without_fragment[..8].eq_ignore_ascii_case("https://")
    {
        (true, &without_fragment[8..])
    } else if without_fragment.len() >= 7 && without_fragment[..7].eq_ignore_ascii_case("http://") {
        (false, &without_fragment[7..])
    } else {
        return Err("Unsupported URL scheme".to_string());
    };

    let (authority, path) = match rest.find(['/', '?']) {
        Some(idx) => {
            let auth = &rest[..idx];
            let tail = &rest[idx..];
            if tail.starts_with('?') {
                (auth, format!("/{}", tail))
            } else {
                (auth, tail.to_string())
            }
        }
        None => (rest, "/".to_string()),
    };

    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let default_port = if is_https { 443 } else { 80 };
    let (host, port) = if let Some(after_b) = host_port.strip_prefix('[') {
        let Some((ip6, tail)) = after_b.split_once(']') else {
            return Err("Invalid IPv6 host".to_string());
        };
        let port = if tail.is_empty() {
            default_port
        } else if let Some(p_str) = tail.strip_prefix(':') {
            p_str
                .parse::<u16>()
                .ok()
                .filter(|&p| p > 0)
                .ok_or_else(|| "Invalid port".to_string())?
        } else {
            return Err("Invalid IPv6 host suffix".to_string());
        };
        (ip6.to_string(), port)
    } else if let Some((h, p_str)) = host_port.rsplit_once(':') {
        let port = p_str
            .parse::<u16>()
            .ok()
            .filter(|&p| p > 0)
            .ok_or_else(|| "Invalid port".to_string())?;
        (h.to_string(), port)
    } else {
        (host_port.to_string(), default_port)
    };

    if host.is_empty() {
        return Err("Missing host".to_string());
    }
    Ok((is_https, host, port, path))
}

#[cfg(target_os = "windows")]
fn filetime_to_ymd(low: u32, high: u32) -> String {
    let ticks = ((high as u64) << 32) | (low as u64);
    if ticks == 0 {
        return String::new();
    }
    // Windows FILETIME epoch: 1601-01-01; Unix epoch: 1970-01-01 (diff = 11644473600s)
    const EPOCH_DIFF_SECS: u64 = 11_644_473_600;
    let total_secs = ticks / 10_000_000;
    let unix_secs = total_secs as i64 - EPOCH_DIFF_SECS as i64;
    let z = unix_secs.div_euclid(86_400) + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{:04}-{:02}-{:02}", year, m, d)
}

#[cfg(target_os = "windows")]
fn clean_cert_dn(raw: &str) -> String {
    raw.lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join(", ")
}

#[cfg(target_os = "windows")]
unsafe fn read_and_free_ansi_ptr(ptr: *mut i8) -> String {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    if ptr.is_null() {
        return String::new();
    }
    let s = std::ffi::CStr::from_ptr(ptr.cast())
        .to_string_lossy()
        .into_owned();
    let _ = LocalFree(Some(HLOCAL(ptr.cast())));
    s
}

#[cfg(target_os = "windows")]
fn configure_wininet_timeouts(h_net: *mut core::ffi::c_void, timeout_ms: u32) {
    use windows::Win32::Networking::WinInet::{
        InternetSetOptionW, INTERNET_OPTION_CONNECT_TIMEOUT, INTERNET_OPTION_RECEIVE_TIMEOUT,
        INTERNET_OPTION_SEND_TIMEOUT,
    };
    unsafe {
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_CONNECT_TIMEOUT,
            Some((&timeout_ms as *const u32).cast()),
            std::mem::size_of::<u32>() as u32,
        );
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_SEND_TIMEOUT,
            Some((&timeout_ms as *const u32).cast()),
            std::mem::size_of::<u32>() as u32,
        );
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_RECEIVE_TIMEOUT,
            Some((&timeout_ms as *const u32).cast()),
            std::mem::size_of::<u32>() as u32,
        );
    }
}

#[cfg(target_os = "windows")]
fn query_tls_cert_windows(url: &str) -> TlsCertInfo {
    use windows::core::{w, HSTRING};
    use windows::Win32::Networking::WinInet::{
        HttpOpenRequestW, HttpSendRequestW, InternetCloseHandle, InternetConnectW,
        InternetQueryOptionA, InternetQueryOptionW, INTERNET_CERTIFICATE_INFO,
        INTERNET_FLAG_NO_AUTO_REDIRECT, INTERNET_FLAG_NO_CACHE_WRITE, INTERNET_FLAG_NO_COOKIES,
        INTERNET_FLAG_NO_UI, INTERNET_FLAG_RELOAD, INTERNET_FLAG_SECURE,
        INTERNET_OPTION_SECURITY_CERTIFICATE_STRUCT, INTERNET_OPTION_SECURITY_KEY_BITNESS,
        INTERNET_SERVICE_HTTP,
    };

    let (is_https, host, port, _path) = match parse_http_or_https_url(url) {
        Ok(v) => v,
        Err(e) => {
            return TlsCertInfo {
                url: url.to_string(),
                host: String::new(),
                ok: false,
                is_https: false,
                subject: String::new(),
                issuer: String::new(),
                valid_from: String::new(),
                valid_to: String::new(),
                protocol: String::new(),
                key_bits: 0,
                raw_summary: String::new(),
                error: Some(e),
            };
        }
    };

    if !is_https {
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: false,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: "HTTP (Unencrypted)".to_string(),
            key_bits: 0,
            raw_summary: String::new(),
            error: Some("Connection is not using HTTPS".to_string()),
        };
    }

    let h_net = super::sync::open_wininet_handle("Fynexo-TLS/1.0");
    if h_net.is_null() {
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: true,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: String::new(),
            key_bits: 0,
            raw_summary: String::new(),
            error: Some("WinInet initialization failed".to_string()),
        };
    }
    configure_wininet_timeouts(h_net, 5000);

    let host_hs = HSTRING::from(host.as_str());
    let h_conn = unsafe {
        InternetConnectW(
            h_net,
            &host_hs,
            port,
            None,
            None,
            INTERNET_SERVICE_HTTP,
            0,
            Some(0),
        )
    };
    if h_conn.is_null() {
        unsafe {
            let _ = InternetCloseHandle(h_net);
        }
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: true,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: String::new(),
            key_bits: 0,
            raw_summary: String::new(),
            error: Some("Failed to connect to host".to_string()),
        };
    }

    let flags = INTERNET_FLAG_SECURE
        | INTERNET_FLAG_NO_AUTO_REDIRECT
        | INTERNET_FLAG_RELOAD
        | INTERNET_FLAG_NO_CACHE_WRITE
        | INTERNET_FLAG_NO_COOKIES
        | INTERNET_FLAG_NO_UI;
    let h_req = unsafe {
        HttpOpenRequestW(h_conn, w!("HEAD"), w!("/"), None, None, None, flags, Some(0))
    };
    if h_req.is_null() {
        unsafe {
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
        }
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: true,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: String::new(),
            key_bits: 0,
            raw_summary: String::new(),
            error: Some("Failed to open HTTPS request".to_string()),
        };
    }

    let sent = unsafe { HttpSendRequestW(h_req, None, None, 0) };
    if sent.is_err() {
        let err_str = sent
            .err()
            .map(|e| format!("TLS handshake failed ({})", e.code()))
            .unwrap_or_else(|| "TLS handshake failed".to_string());
        unsafe {
            let _ = InternetCloseHandle(h_req);
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
        }
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: true,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: String::new(),
            key_bits: 0,
            raw_summary: String::new(),
            error: Some(err_str),
        };
    }

    let mut cert_info = INTERNET_CERTIFICATE_INFO::default();
    let mut cert_sz = std::mem::size_of::<INTERNET_CERTIFICATE_INFO>() as u32;
    let struct_ok = unsafe {
        InternetQueryOptionA(
            Some(h_req),
            INTERNET_OPTION_SECURITY_CERTIFICATE_STRUCT,
            Some((&mut cert_info as *mut INTERNET_CERTIFICATE_INFO).cast()),
            &mut cert_sz,
        )
        .is_ok()
    };

    let mut key_bits_opt: u32 = 0;
    let mut key_bits_len: u32 = std::mem::size_of::<u32>() as u32;
    let _ = unsafe {
        InternetQueryOptionW(
            Some(h_req),
            INTERNET_OPTION_SECURITY_KEY_BITNESS,
            Some((&mut key_bits_opt as *mut u32).cast()),
            &mut key_bits_len,
        )
    };

    unsafe {
        let _ = InternetCloseHandle(h_req);
        let _ = InternetCloseHandle(h_conn);
        let _ = InternetCloseHandle(h_net);
    }

    if !struct_ok {
        return TlsCertInfo {
            url: url.to_string(),
            host,
            ok: false,
            is_https: true,
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            protocol: String::new(),
            key_bits: key_bits_opt,
            raw_summary: String::new(),
            error: Some("Unable to read TLS certificate details".to_string()),
        };
    }

    let subject_raw = unsafe { read_and_free_ansi_ptr(cert_info.lpszSubjectInfo) };
    let issuer_raw = unsafe { read_and_free_ansi_ptr(cert_info.lpszIssuerInfo) };
    let proto_raw = unsafe { read_and_free_ansi_ptr(cert_info.lpszProtocolName) };
    let _sig_alg = unsafe { read_and_free_ansi_ptr(cert_info.lpszSignatureAlgName) };
    let _enc_alg = unsafe { read_and_free_ansi_ptr(cert_info.lpszEncryptionAlgName) };

    let subject = {
        let c = clean_cert_dn(&subject_raw);
        if c.is_empty() {
            host.clone()
        } else {
            c
        }
    };
    let issuer = clean_cert_dn(&issuer_raw);
    let protocol = {
        let p = proto_raw.trim().to_string();
        if p.is_empty() {
            "TLS (HTTPS)".to_string()
        } else {
            p
        }
    };
    let valid_from = filetime_to_ymd(cert_info.ftStart.dwLowDateTime, cert_info.ftStart.dwHighDateTime);
    let valid_to = filetime_to_ymd(cert_info.ftExpiry.dwLowDateTime, cert_info.ftExpiry.dwHighDateTime);
    let final_bits = if key_bits_opt > 0 {
        key_bits_opt
    } else {
        cert_info.dwKeySize
    };

    TlsCertInfo {
        url: url.to_string(),
        host,
        ok: true,
        is_https: true,
        subject,
        issuer,
        valid_from,
        valid_to,
        protocol,
        key_bits: final_bits,
        raw_summary: String::new(),
        error: None,
    }
}

pub fn spawn_query_tls_cert(win_id: usize, url: String, proxy: EventLoopProxy<UserEvent>) {
    std::thread::spawn(move || {
        #[cfg(target_os = "windows")]
        let info = query_tls_cert_windows(&url);
        #[cfg(not(target_os = "windows"))]
        let info = {
            let (is_https, host, _, _) =
                parse_http_or_https_url(&url).unwrap_or((false, String::new(), 443, "/".to_string()));
            TlsCertInfo {
                url: url.clone(),
                host,
                ok: false,
                is_https,
                subject: String::new(),
                issuer: String::new(),
                valid_from: String::new(),
                valid_to: String::new(),
                protocol: if is_https { "TLS (HTTPS)".to_string() } else { "HTTP".to_string() },
                key_bits: 0,
                raw_summary: String::new(),
                error: Some(if is_https {
                    "Certificate inspection is currently Windows-only".to_string()
                } else {
                    "Connection is not using HTTPS".to_string()
                }),
            }
        };
        let _ = proxy.send_event(UserEvent::TlsCertReady { win_id, info });
    });
}

#[cfg(target_os = "windows")]
fn probe_single_url_windows(
    h_net: *mut core::ffi::c_void,
    url: &str,
    method: &str,
) -> Result<u32, String> {
    use windows::core::HSTRING;
    use windows::Win32::Networking::WinInet::{
        HttpOpenRequestW, HttpQueryInfoW, HttpSendRequestW, InternetCloseHandle, InternetConnectW,
        HTTP_QUERY_FLAG_NUMBER, HTTP_QUERY_STATUS_CODE, INTERNET_FLAG_NO_AUTO_REDIRECT,
        INTERNET_FLAG_NO_CACHE_WRITE, INTERNET_FLAG_NO_COOKIES, INTERNET_FLAG_NO_UI,
        INTERNET_FLAG_RELOAD, INTERNET_FLAG_SECURE, INTERNET_SERVICE_HTTP,
    };

    let (is_https, host, port, path) = parse_http_or_https_url(url)?;
    if !super::sync::is_public_https_host(&host) {
        return Err("Local/private host skipped".to_string());
    }

    let host_hs = HSTRING::from(host.as_str());
    let h_conn = unsafe {
        InternetConnectW(h_net, &host_hs, port, None, None, INTERNET_SERVICE_HTTP, 0, Some(0))
    };
    if h_conn.is_null() {
        return Err("Connect failed".to_string());
    }

    let mut flags = INTERNET_FLAG_NO_AUTO_REDIRECT
        | INTERNET_FLAG_RELOAD
        | INTERNET_FLAG_NO_CACHE_WRITE
        | INTERNET_FLAG_NO_COOKIES
        | INTERNET_FLAG_NO_UI;
    if is_https {
        flags |= INTERNET_FLAG_SECURE;
    }

    let method_hs = HSTRING::from(method);
    let path_hs = HSTRING::from(path.as_str());
    let h_req = unsafe {
        HttpOpenRequestW(h_conn, &method_hs, &path_hs, None, None, None, flags, Some(0))
    };
    if h_req.is_null() {
        unsafe {
            let _ = InternetCloseHandle(h_conn);
        }
        return Err("Request open failed".to_string());
    }

    let res = unsafe { HttpSendRequestW(h_req, None, None, 0) };
    let status_out = if res.is_ok() {
        let mut status: u32 = 0;
        let mut sz: u32 = std::mem::size_of::<u32>() as u32;
        let q = unsafe {
            HttpQueryInfoW(
                h_req,
                HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
                Some((&mut status as *mut u32).cast()),
                &mut sz,
                None,
            )
        };
        if q.is_ok() {
            Ok(status)
        } else {
            Err("Status read failed".to_string())
        }
    } else {
        Err("Unreachable or timeout".to_string())
    };

    unsafe {
        let _ = InternetCloseHandle(h_req);
        let _ = InternetCloseHandle(h_conn);
    }
    status_out
}

#[cfg(target_os = "windows")]
fn check_single_bookmark_windows(h_net: *mut core::ffi::c_void, url: &str) -> BookmarkHealthItem {
    let first = probe_single_url_windows(h_net, url, "HEAD");
    let final_res = match first {
        Ok(code) if code == 405 || code == 501 || code == 400 => {
            probe_single_url_windows(h_net, url, "GET")
        }
        other => other,
    };
    match final_res {
        Ok(code) => {
            // Treat 2xx/3xx and 401/403/429 (anti-bot/auth walls) as alive; flag 404/410/5xx as broken.
            let ok = (200..400).contains(&code) || code == 401 || code == 403 || code == 429;
            BookmarkHealthItem {
                url: url.to_string(),
                status: code,
                ok,
                reason: format!("HTTP {}", code),
            }
        }
        Err(reason) => {
            let skipped = reason.contains("skipped");
            BookmarkHealthItem {
                url: url.to_string(),
                status: 0,
                ok: skipped,
                reason,
            }
        }
    }
}

pub fn spawn_check_bookmarks_health(
    win_id: usize,
    urls: Vec<String>,
    proxy: EventLoopProxy<UserEvent>,
) {
    if BOOKMARK_HEALTH_IN_FLIGHT
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return;
    }

    std::thread::spawn(move || {
        use std::collections::HashSet;
        use std::sync::{Arc, Mutex};

        let _guard = ResetAtomicGuard(&BOOKMARK_HEALTH_IN_FLIGHT);

        let mut seen = HashSet::new();
        let queue: Vec<String> = urls
            .into_iter()
            .map(|u| u.trim().to_string())
            .filter(|u| {
                let lower = u.to_ascii_lowercase();
                (lower.starts_with("https://") || lower.starts_with("http://"))
                    && seen.insert(u.clone())
            })
            .take(250)
            .collect();

        if queue.is_empty() {
            let _ = proxy.send_event(UserEvent::BookmarksHealthResult {
                win_id,
                results: Vec::new(),
            });
            return;
        }

        let work = Arc::new(Mutex::new(queue));
        let out = Arc::new(Mutex::new(Vec::<BookmarkHealthItem>::new()));
        let workers = 6usize;
        let mut handles = Vec::with_capacity(workers);

        for _ in 0..workers {
            let w_ref = Arc::clone(&work);
            let o_ref = Arc::clone(&out);
            handles.push(std::thread::spawn(move || {
                #[cfg(target_os = "windows")]
                let h_net = {
                    let h = super::sync::open_wininet_handle(
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36",
                    );
                    if !h.is_null() {
                        configure_wininet_timeouts(h, 4500);
                    }
                    h
                };

                loop {
                    let next_url = {
                        let Ok(mut guard) = w_ref.lock() else {
                            break;
                        };
                        guard.pop()
                    };
                    let Some(url) = next_url else {
                        break;
                    };
                    #[cfg(target_os = "windows")]
                    let item = if h_net.is_null() {
                        BookmarkHealthItem {
                            url,
                            status: 0,
                            ok: false,
                            reason: "WinInet error".to_string(),
                        }
                    } else {
                        check_single_bookmark_windows(h_net, &url)
                    };
                    #[cfg(not(target_os = "windows"))]
                    let item = BookmarkHealthItem {
                        url,
                        status: 0,
                        ok: true,
                        reason: "Desktop check only".to_string(),
                    };
                    if let Ok(mut og) = o_ref.lock() {
                        og.push(item);
                    }
                }

                #[cfg(target_os = "windows")]
                if !h_net.is_null() {
                    unsafe {
                        let _ = windows::Win32::Networking::WinInet::InternetCloseHandle(h_net);
                    }
                }
            }));
        }

        for h in handles {
            let _ = h.join();
        }

        let results = out.lock().map(|g| g.clone()).unwrap_or_default();
        let _ = proxy.send_event(UserEvent::BookmarksHealthResult { win_id, results });
    });
}
