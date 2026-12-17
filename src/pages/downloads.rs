use std::sync::OnceLock;

const PAGE_BUNDLE: &str = include_str!("../../ui/dist/downloads.html");

fn assemble_template() -> String {
    let platform = if cfg!(any(target_os = "android", target_os = "ios")) {
        "mobile"
    } else {
        "desktop"
    };
    PAGE_BUNDLE.replace("__FNX_PLATFORM_STR__", platform)
}

fn baked_parts() -> &'static (String, String) {
    static PARTS: OnceLock<(String, String)> = OnceLock::new();
    PARTS.get_or_init(|| {
        let assembled = assemble_template();
        match assembled.split_once("__FNX_BOOT_JSON__") {
            Some((prefix, suffix)) => (prefix.to_string(), suffix.to_string()),
            None => (assembled, String::new()),
        }
    })
}

pub fn downloads_html_from_json(payload_json: &str) -> String {
    let (prefix, suffix) = baked_parts();
    crate::util::join_split_template(prefix, payload_json, suffix)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn downloads_template_replaces_placeholder_cleanly() {
        let html = downloads_html_from_json("{}");
        assert!(!html.contains("__FNX_PLATFORM_STR__"));
        assert!(!html.contains("__FNX_BOOT_JSON__"));
        assert!(html.contains("window.__FNX_BOOT__ = {}"));
    }
}
