use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

pub const DESKTOP_CHROME_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";
pub const MOBILE_CHROME_UA: &str = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36";

static ROOT_DATA_DIR_CACHE: OnceLock<PathBuf> = OnceLock::new();
static DATA_DIR_CACHE: OnceLock<PathBuf> = OnceLock::new();

/// Root Fynexo application data directory (shared across profiles, holds `profiles.json`).
pub fn root_data_dir() -> &'static Path {
    ROOT_DATA_DIR_CACHE.get_or_init(|| {
        #[cfg(test)]
        crate::util::isolate_data_dir();
        if let Some(override_dir) = std::env::var_os("FYNEXO_DATA_DIR") {
            let p = PathBuf::from(override_dir);
            if fs::create_dir_all(&p).is_ok() {
                return p;
            }
        }

        #[cfg(target_os = "android")]
        {
            let pkg_files = PathBuf::from("/data/data/com.horizoralabs.fynexo/files");
            if pkg_files.exists() || fs::create_dir_all(&pkg_files).is_ok() {
                return pkg_files;
            }
            let fallback = std::env::temp_dir().join("fynexo");
            let _ = fs::create_dir_all(&fallback);
            fallback
        }

        #[cfg(target_os = "ios")]
        {
            if let Some(home) = std::env::var_os("HOME") {
                let docs = PathBuf::from(home)
                    .join("Library")
                    .join("Application Support")
                    .join("Fynexo");
                if fs::create_dir_all(&docs).is_ok() {
                    return docs;
                }
            }
            return std::env::temp_dir();
        }

        #[cfg(not(any(target_os = "android", target_os = "ios")))]
        {
            let base = std::env::var_os("APPDATA")
                .map(PathBuf::from)
                .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))
                .unwrap_or_else(|| PathBuf::from("."));
            let dir = base.join("Fynexo");
            let _ = fs::create_dir_all(&dir);
            dir
        }
    })
}

pub fn data_dir() -> &'static Path {
    DATA_DIR_CACHE.get_or_init(|| {
        let root = root_data_dir().to_path_buf();
        let prof = super::profiles::active_profile_id();
        let dir = if prof == "default" {
            root
        } else {
            let sub = root.join("profiles").join(prof);
            let _ = fs::create_dir_all(&sub);
            sub
        };

        #[cfg(not(any(target_os = "android", target_os = "ios")))]
        if prof == "default" {
            for name in [
                "config.json",
                "styles.json",
                "shortcuts.json",
                "rules.json",
                "adblock.json",
                "keybinds.json",
            ] {
                let (clean, legacy) = candidate_names(name);
                let target_clean = dir.join(&clean);
                let target_legacy = dir.join(&legacy);
                if !target_clean.exists() && !target_legacy.exists() {
                    if let Some(local) = resolve_local_config(name) {
                        let _ = fs::copy(&local, &target_clean);
                    }
                }
            }
        }
        dir
    })
}

pub fn data_dir_display() -> String {
    static DISPLAY_CACHE: OnceLock<String> = OnceLock::new();
    DISPLAY_CACHE
        .get_or_init(|| {
            let p = data_dir().to_path_buf();
            fs::canonicalize(&p)
                .unwrap_or(p)
                .to_string_lossy()
                .replace("\\\\?\\", "")
        })
        .clone()
}

pub fn downloads_dir() -> PathBuf {
    #[cfg(target_os = "android")]
    {
        let pub_dl = PathBuf::from("/storage/emulated/0/Download");
        if pub_dl.is_dir() {
            return pub_dl;
        }
    }
    let dir = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(|p| PathBuf::from(p).join("Downloads"))
        .unwrap_or_else(|| data_dir().join("Downloads"));
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn resolved_downloads_dir(custom: &str) -> PathBuf {
    let trimmed = custom.trim();
    if !trimmed.is_empty() {
        let p = PathBuf::from(trimmed);
        if p.is_absolute() && (p.is_dir() || fs::create_dir_all(&p).is_ok()) {
            return p;
        }
    }
    downloads_dir()
}

pub fn unique_download_path(suggested_filename: &str) -> PathBuf {
    unique_download_path_in(&downloads_dir(), suggested_filename)
}

pub fn unique_download_path_in(base_dir: &Path, suggested_filename: &str) -> PathBuf {
    let _ = fs::create_dir_all(base_dir);
    let raw_name = Path::new(suggested_filename)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("download.bin");

    let sanitized: String = raw_name
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();

    let trimmed = sanitized.trim().trim_matches('.');
    let mut clean_name = if trimmed.is_empty() {
        "download.bin".to_string()
    } else {
        trimmed.to_string()
    };

    // Guard against Windows reserved DOS device names (CON, PRN, AUX, NUL, COM1-9, LPT1-9)
    let first_part = clean_name.split('.').next().unwrap_or("");
    let is_win_reserved = matches!(
        first_part.to_ascii_uppercase().as_str(),
        "CON" | "PRN" | "AUX" | "NUL"
            | "COM1" | "COM2" | "COM3" | "COM4" | "COM5" | "COM6" | "COM7" | "COM8" | "COM9"
            | "LPT1" | "LPT2" | "LPT3" | "LPT4" | "LPT5" | "LPT6" | "LPT7" | "LPT8" | "LPT9"
    );
    if is_win_reserved {
        clean_name = format!("_{}", clean_name);
    }

    let path_is_free = |p: &Path| -> bool {
        if p.exists() {
            return false;
        }
        let mut part = p.as_os_str().to_os_string();
        part.push(".fnxpart");
        !Path::new(&part).exists()
    };

    let candidate = base_dir.join(&clean_name);
    if path_is_free(&candidate) {
        return candidate;
    }

    let path_obj = Path::new(&clean_name);
    let stem = path_obj
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("download");
    let ext = path_obj.extension().and_then(|e| e.to_str()).unwrap_or("");

    for i in 1..1000 {
        let numbered = if ext.is_empty() {
            format!("{} ({})", stem, i)
        } else {
            format!("{} ({}).{}", stem, i, ext)
        };
        let next = base_dir.join(numbered);
        if path_is_free(&next) {
            return next;
        }
    }
    candidate
}

pub fn export_json_to_downloads(filename: &str, json_content: &str) -> Result<PathBuf, String> {
    #[cfg(target_os = "android")]
    {
        let export_dir = data_dir().join("exports");
        let _ = fs::create_dir_all(&export_dir);
        let clean_name = unique_download_path(filename)
            .file_name()
            .map(|n| n.to_os_string())
            .unwrap_or_else(|| std::ffi::OsString::from("export.json"));
        let staged_path = export_dir.join(clean_name);
        crate::util::atomic_write(&staged_path, json_content).map_err(|e| e.to_string())?;
        Ok(staged_path)
    }
    #[cfg(not(target_os = "android"))]
    {
        let target = unique_download_path(filename);
        if crate::util::atomic_write(&target, json_content).is_ok() {
            return Ok(target);
        }
        let fallback = data_dir().join(filename);
        crate::util::atomic_write(&fallback, json_content).map_err(|e| e.to_string())?;
        Ok(fallback)
    }
}

#[inline]
pub fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

#[inline]
pub fn normalize_url_key(url: &str) -> &str {
    let trimmed = url.trim();
    if trimmed.len() > 8 && trimmed.ends_with('/') && trimmed.matches('/').count() == 3 {
        &trimmed[..trimmed.len() - 1]
    } else {
        trimmed
    }
}

pub(crate) fn candidate_names(file_name: &str) -> (String, String) {
    if let Some(stripped) = file_name.strip_prefix("fynexo_") {
        (stripped.to_string(), file_name.to_string())
    } else {
        (file_name.to_string(), format!("fynexo_{}", file_name))
    }
}

/// Directories that may hold project-local preset JSON files (desktop only):
/// `<cwd>/config` (dev: `cargo run` from the repo) and `<exe dir>/config`
/// (portable distribution). Resolved once so launching from another working
/// directory still finds the presets next to the executable.
#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn local_config_dirs() -> &'static [PathBuf] {
    static DIRS: OnceLock<Vec<PathBuf>> = OnceLock::new();
    DIRS.get_or_init(|| {
        let mut dirs = vec![PathBuf::from("config")];
        if let Some(exe_cfg) = std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(|d| d.join("config")))
        {
            let same_as_cwd = fs::canonicalize(&exe_cfg).ok() == fs::canonicalize("config").ok();
            if !same_as_cwd {
                dirs.push(exe_cfg);
            }
        }
        dirs
    })
}

#[cfg_attr(any(target_os = "android", target_os = "ios"), allow(dead_code))]
pub(crate) fn resolve_local_config(file_name: &str) -> Option<PathBuf> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let (clean, legacy) = candidate_names(file_name);
        for dir in local_config_dirs() {
            for name in [&clean, &legacy] {
                let p = dir.join(name);
                if p.is_file() {
                    return Some(p);
                }
            }
        }
        // Legacy layout: `fynexo_*.json` directly in the working directory.
        let legacy_root = PathBuf::from(&legacy);
        if legacy_root.is_file() {
            return Some(legacy_root);
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let _ = file_name;
    None
}

/// Existing local `config/` directory to write fresh files into (desktop only).
#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn writable_local_config_dir() -> Option<&'static PathBuf> {
    local_config_dirs().iter().find(|d| d.is_dir())
}

pub(crate) fn resolve_formal_path(file_name: &str) -> PathBuf {
    let (clean, legacy) = candidate_names(file_name);
    let formal_clean = data_dir().join(&clean);
    if formal_clean.exists() {
        return formal_clean;
    }
    let formal_legacy = data_dir().join(&legacy);
    if formal_legacy.exists() {
        return formal_legacy;
    }
    data_dir().join(&clean)
}

pub(crate) fn synced_json_path(file_name: &str) -> PathBuf {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let formal = resolve_formal_path(file_name);
        if crate::config::active_profile_id() == "default" {
            let local_opt = resolve_local_config(file_name);
            if let Some(ref local) = local_opt {
                let local_mt = fs::metadata(local).and_then(|m| m.modified()).ok();
                let formal_mt = fs::metadata(&formal).and_then(|m| m.modified()).ok();
                if formal_mt.is_none() || local_mt > formal_mt {
                    let _ = fs::copy(local, &formal);
                }
            }
        }
        formal
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        resolve_formal_path(file_name)
    }
}

pub(crate) fn synced_json_save(file_name: &str, content: &str) {
    let formal = resolve_formal_path(file_name);
    #[cfg(test)]
    let _ = crate::util::atomic_write(&formal, content);
    #[cfg(not(test))]
    crate::util::schedule_atomic_write(
        formal,
        content.as_bytes().to_vec(),
        std::time::Duration::from_millis(150),
    );
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if crate::config::active_profile_id() == "default" {
            let local_target = resolve_local_config(file_name).or_else(|| {
                writable_local_config_dir().map(|dir| {
                    let (clean, _) = candidate_names(file_name);
                    dir.join(clean)
                })
            });
            if let Some(local) = local_target {
                #[cfg(test)]
                let _ = crate::util::atomic_write(&local, content);
                #[cfg(not(test))]
                crate::util::schedule_atomic_write(
                    local,
                    content.as_bytes().to_vec(),
                    std::time::Duration::from_millis(150),
                );
            }
        }
    }
}

pub(crate) fn synced_json_mtime(file_name: &str) -> Option<SystemTime> {
    let formal_mt = fs::metadata(resolve_formal_path(file_name))
        .and_then(|m| m.modified())
        .ok();
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if crate::config::active_profile_id() == "default" {
            let local_mt = resolve_local_config(file_name)
                .and_then(|p| fs::metadata(p).and_then(|m| m.modified()).ok());
            formal_mt.max(local_mt)
        } else {
            formal_mt
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        formal_mt
    }
}

fn canonical_display_string(path: PathBuf) -> String {
    fs::canonicalize(&path)
        .unwrap_or(path)
        .to_string_lossy()
        .replace("\\\\?\\", "")
}

pub(crate) fn display_path_preferring_local(file_name: &str) -> String {
    static DISPLAY_PATHS: OnceLock<std::sync::Mutex<std::collections::HashMap<String, String>>> =
        OnceLock::new();
    let cache =
        DISPLAY_PATHS.get_or_init(|| std::sync::Mutex::new(std::collections::HashMap::new()));
    if let Some(existing) = cache
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(file_name)
        .cloned()
    {
        return existing;
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    let resolved = resolve_local_config(file_name)
        .map(canonical_display_string)
        .unwrap_or_else(|| canonical_display_string(resolve_formal_path(file_name)));
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let resolved = canonical_display_string(resolve_formal_path(file_name));
    cache
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(file_name.to_string(), resolved.clone());
    resolved
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn candidate_names_handle_both_naming_schemes() {
        assert_eq!(candidate_names("styles.json"), ("styles.json".into(), "fynexo_styles.json".into()));
        assert_eq!(candidate_names("fynexo_styles.json"), ("styles.json".into(), "fynexo_styles.json".into()));
    }

    #[test]
    fn normalize_url_key_strips_only_bare_trailing_slash() {
        assert_eq!(normalize_url_key("https://a.com/"), "https://a.com");
        assert_eq!(normalize_url_key("https://a.com/path/"), "https://a.com/path/");
        assert_eq!(normalize_url_key("  https://a.com  "), "https://a.com");
    }

    #[test]
    fn unique_download_path_sanitises_and_avoids_collisions() {
        let p = unique_download_path("..\\evil:<name>?.txt");
        let name = p.file_name().unwrap().to_string_lossy().to_string();
        assert!(!name.contains(['<', '>', ':', '?', '\\', '/']));
        assert!(unique_download_path("").file_name().is_some());
        assert_eq!(resolved_downloads_dir(""), downloads_dir());
        assert_eq!(
            resolved_downloads_dir("fynexo_rel_never_create/sub"),
            downloads_dir()
        );
        assert!(!Path::new("fynexo_rel_never_create").exists());
        let custom_root = std::env::temp_dir().join("fynexo_dl_test");
        let chosen = resolved_downloads_dir(&custom_root.to_string_lossy());
        assert_eq!(chosen, custom_root);
        let in_custom = unique_download_path_in(&chosen, "hello.zip");
        assert!(in_custom.starts_with(&chosen));
        let _ = fs::remove_dir_all(&custom_root);
    }
}
