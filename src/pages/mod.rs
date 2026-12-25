pub mod blocked;
pub mod bookmarks;
pub mod downloads;
pub mod history;
pub mod newtab;
pub mod notes;
pub mod settings;

pub use blocked::*;
pub use bookmarks::*;
pub use downloads::*;
pub use history::*;
pub use newtab::*;
pub use notes::*;
pub use settings::*;

/// Splits an embedded single-file page bundle at `__FNX_BOOT_JSON__`, replacing
/// `__FNX_PLATFORM_STR__` only in the tiny `<head>` prefix while borrowing the
/// static JS/CSS suffix directly from `.rodata` with zero heap duplication.
pub(super) fn split_platform_boot_template(bundle: &'static str) -> (String, &'static str) {
    let platform = if cfg!(any(target_os = "android", target_os = "ios")) {
        "mobile"
    } else {
        "desktop"
    };
    match bundle.split_once("__FNX_BOOT_JSON__") {
        Some((raw_prefix, suffix)) => (
            raw_prefix.replace("__FNX_PLATFORM_STR__", platform),
            suffix,
        ),
        None => (bundle.replace("__FNX_PLATFORM_STR__", platform), ""),
    }
}
