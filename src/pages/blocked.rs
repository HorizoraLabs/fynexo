use std::sync::OnceLock;

use serde::Serialize;

use crate::config::ThemeColors;

const PAGE_BUNDLE: &str = include_str!("../../ui/dist/blocked.html");

fn percent_encode(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len() + 16);
    for b in raw.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

fn percent_decode(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let h1 = (bytes[i + 1] as char).to_digit(16);
            let h2 = (bytes[i + 2] as char).to_digit(16);
            if let (Some(a), Some(b)) = (h1, h2) {
                out.push(((a << 4) | b) as u8);
                i += 3;
                continue;
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn build_blocked_url(reason: &str, host: &str, target_url: &str) -> String {
    let safe_reason = match reason {
        "blacklist" | "gambling" | "adult_unverified" | "adult_strict" => reason,
        _ => "blacklist",
    };
    let clean_host = host.trim().chars().take(253).collect::<String>();
    let clean_target = target_url.trim().chars().take(1024).collect::<String>();
    format!(
        "fynexo://blocked?reason={}&host={}&target={}",
        safe_reason,
        percent_encode(&clean_host),
        percent_encode(&clean_target)
    )
}

pub fn parse_blocked_query(query: &str) -> (String, String, String) {
    let mut reason = "blacklist".to_string();
    let mut host = String::new();
    let mut target = String::new();
    for pair in query.trim_start_matches('?').split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            match k {
                "reason" => reason = percent_decode(v),
                "host" => host = percent_decode(v),
                "target" => target = percent_decode(v),
                _ => {}
            }
        }
    }
    let clean_reason = match reason.as_str() {
        "blacklist" | "gambling" | "adult_unverified" | "adult_strict" => reason,
        _ => "blacklist".to_string(),
    };
    (clean_reason, host, target)
}

fn baked_parts() -> &'static (String, String) {
    static PARTS: OnceLock<(String, String)> = OnceLock::new();
    PARTS.get_or_init(|| {
        let platform = if cfg!(any(target_os = "android", target_os = "ios")) {
            "mobile"
        } else {
            "desktop"
        };
        let assembled = PAGE_BUNDLE.replace("__FNX_PLATFORM_STR__", platform);
        match assembled.split_once("__FNX_BOOT_JSON__") {
            Some((p, s)) => (p.to_string(), s.to_string()),
            None => (assembled, String::new()),
        }
    })
}

#[derive(Serialize)]
struct BlockedBoot<'a> {
    reason: &'a str,
    host: &'a str,
    target_url: &'a str,
    zh: bool,
    pin_locked: bool,
    active_theme: &'a ThemeColors,
}

pub fn blocked_html(
    reason: &str,
    host: &str,
    target_url: &str,
    theme: &ThemeColors,
    zh: bool,
    pin_locked: bool,
) -> String {
    let safe_target = if crate::app::security::is_safe_external_http_url(target_url) {
        target_url
    } else {
        ""
    };
    let boot = BlockedBoot {
        reason,
        host: host.trim(),
        target_url: safe_target,
        zh,
        pin_locked,
        active_theme: theme,
    };
    let payload_json = crate::util::json_for_html_script(&boot);
    let (prefix, suffix) = baked_parts();
    crate::util::join_split_template(prefix, &payload_json, suffix)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocked_template_replaces_placeholder_cleanly() {
        let theme = ThemeColors::default();
        let html = blocked_html(
            "gambling",
            "casino.example",
            "https://casino.example/",
            &theme,
            false,
            false,
        );
        assert!(!html.contains("__FNX_PLATFORM_STR__"));
        assert!(!html.contains("__FNX_BOOT_JSON__"));
        assert!(html.contains("\"reason\":\"gambling\""));
        assert!(html.contains("\"host\":\"casino.example\""));
    }
}
