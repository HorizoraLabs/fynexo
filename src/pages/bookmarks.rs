use std::sync::OnceLock;

const PAGE_BUNDLE: &str = include_str!("../../ui/dist/bookmarks.html");

fn baked_parts() -> &'static (String, &'static str) {
    static PARTS: OnceLock<(String, &'static str)> = OnceLock::new();
    PARTS.get_or_init(|| super::split_platform_boot_template(PAGE_BUNDLE))
}

pub fn bookmarks_html_from_json(payload_json: &str) -> String {
    let (prefix, suffix) = baked_parts();
    crate::util::join_split_template(prefix, payload_json, suffix)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bookmarks_template_replaces_placeholder_cleanly() {
        let html = bookmarks_html_from_json("{}");
        assert!(!html.contains("__FNX_PLATFORM_STR__"));
        assert!(!html.contains("__FNX_BOOT_JSON__"));
        assert!(html.contains("window.__FNX_BOOT__ = {}"));
    }
}
