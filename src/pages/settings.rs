use std::sync::OnceLock;

use serde::Serialize;

use crate::config::RuntimePayload;

const PAGE_BUNDLE: &str = include_str!("../../ui/dist/settings.html");

#[derive(Serialize)]
struct BakedSupabaseConfig {
    url: &'static str,
    #[serde(rename = "anonKey")]
    anon_key: &'static str,
    schema: &'static str,
    table: &'static str,
}

fn baked_parts() -> &'static (String, &'static str) {
    static PARTS: OnceLock<(String, &'static str)> = OnceLock::new();
    PARTS.get_or_init(|| {
        let platform = if cfg!(any(target_os = "android", target_os = "ios")) {
            "mobile"
        } else {
            "desktop"
        };
        let raw_url = option_env!("DATABASE_URL").unwrap_or("").trim();
        let safe_url = if raw_url.to_ascii_lowercase().starts_with("postgres://")
            || raw_url.to_ascii_lowercase().starts_with("postgresql://")
        {
            ""
        } else {
            raw_url
        };
        let supa = BakedSupabaseConfig {
            url: safe_url,
            anon_key: option_env!("DATABASE_ANON_KEY").unwrap_or("").trim(),
            schema: option_env!("DATABASE_SCHEMA").unwrap_or("").trim(),
            table: match option_env!("DATABASE_TABLE") {
                Some(t) if !t.trim().is_empty() => t.trim(),
                _ => "extensions",
            },
        };
        let supa_json = crate::util::json_for_html_script(&supa);
        match PAGE_BUNDLE.split_once("__FNX_BOOT_JSON__") {
            Some((raw_prefix, suffix)) => {
                let prefix = raw_prefix
                    .replace("__FNX_PLATFORM_STR__", platform)
                    .replacen("__FNX_SUPABASE_JSON__", &supa_json, 1);
                (prefix, suffix)
            }
            None => (
                PAGE_BUNDLE
                    .replace("__FNX_PLATFORM_STR__", platform)
                    .replacen("__FNX_SUPABASE_JSON__", &supa_json, 1),
                "",
            ),
        }
    })
}

pub fn settings_html(payload: &RuntimePayload) -> String {
    let payload_json = crate::util::json_for_html_script(payload);
    let (prefix, suffix) = baked_parts();
    crate::util::join_split_template(prefix, &payload_json, suffix)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_template_replaces_placeholder_cleanly() {
        let (prefix, suffix) = baked_parts();
        let html = crate::util::join_split_template(prefix, "{}", suffix);
        assert!(!html.contains("__FNX_PLATFORM_STR__"));
        assert!(!html.contains("__FNX_SUPABASE_JSON__"));
        assert!(!html.contains("__FNX_BOOT_JSON__"));
        assert!(html.contains("window.__FNX_SUPABASE__ = "));
        assert!(html.contains("window.__FNX_BOOT__ = {}"));
    }
}
