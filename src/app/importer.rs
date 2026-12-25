//! One-click migration from locally installed Chrome, Edge, Brave, Vivaldi, and Firefox profiles.
//!
//! Zero external crates:
//! - Chromium `Bookmarks` & `Preferences` are parsed directly with `serde_json`.
//! - Locked SQLite databases (`History`, `places.sqlite`) are copied to a temporary file and read
//!   via Windows' built-in `winsqlite3.dll` (`LoadLibraryW` + `GetProcAddress`, graceful fallback).

use serde::{Deserialize, Serialize};
use std::fs;
#[cfg(target_os = "windows")]
use std::path::Path;
use std::path::PathBuf;

use crate::config::{BookmarkItem, HistoryItem, SearchEngineItem};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DetectedBrowserProfile {
    pub id: String,
    pub browser: String,
    pub profile_name: String,
    pub display_name: String,
    pub kind: String, // "chromium" | "firefox"
    pub profile_dir: String,
    pub has_bookmarks: bool,
    pub has_history: bool,
    pub has_search_engines: bool,
    pub bookmark_count_hint: usize,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct BrowserImportSummary {
    pub browser: String,
    pub bookmarks_imported: usize,
    pub history_imported: usize,
    pub search_engines_imported: usize,
}

#[derive(Default)]
pub struct BrowserImportData {
    pub bookmarks: Vec<BookmarkItem>,
    pub history: Vec<HistoryItem>,
    pub search_engines: Vec<SearchEngineItem>,
}

/// Convert Chromium WebKit timestamp (microseconds since 1601-01-01) to Unix seconds.
pub fn webkit_micros_to_unix_secs(webkit_us: i64) -> u64 {
    const EPOCH_DIFF_SECS: i64 = 11_644_473_600;
    let secs = webkit_us / 1_000_000;
    if secs > EPOCH_DIFF_SECS {
        (secs - EPOCH_DIFF_SECS) as u64
    } else {
        0
    }
}

/// Recursively parse Chromium `Bookmarks` JSON into `BookmarkItem`s preserving folder hierarchy.
pub fn parse_chromium_bookmarks_json(raw: &str) -> Vec<BookmarkItem> {
    let Ok(root_val) = serde_json::from_str::<serde_json::Value>(raw) else {
        return Vec::new();
    };
    let Some(roots) = root_val.get("roots").and_then(|v| v.as_object()) else {
        return Vec::new();
    };

    fn walk_node(node: &serde_json::Value, folder_path: &str, out: &mut Vec<BookmarkItem>) {
        if out.len() >= 4000 {
            return;
        }
        let kind = node.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if kind == "url" {
            let url = node
                .get("url")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            if url.starts_with("http://") || url.starts_with("https://") {
                let title = node
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or(url)
                    .trim();
                out.push(BookmarkItem {
                    title: if title.is_empty() {
                        url.to_string()
                    } else {
                        title.chars().take(160).collect()
                    },
                    url: url.to_string(),
                    folder: folder_path.to_string(),
                    tags: Vec::new(),
                });
            }
            return;
        }
        if let Some(children) = node.get("children").and_then(|v| v.as_array()) {
            let name = node
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            let lower = name.to_ascii_lowercase();
            let is_root_container = matches!(
                lower.as_str(),
                "" | "bookmarks bar"
                    | "other bookmarks"
                    | "mobile bookmarks"
                    | "favorites bar"
                    | "other favorites"
                    | "书签栏"
                    | "其他书签"
                    | "收藏夹栏"
            );
            let next_folder = if is_root_container {
                folder_path.to_string()
            } else if folder_path.is_empty() {
                name.chars().take(60).collect()
            } else {
                format!("{} / {}", folder_path, name)
                    .chars()
                    .take(80)
                    .collect()
            };
            for child in children {
                walk_node(child, &next_folder, out);
            }
        }
    }

    let mut out = Vec::new();
    for key in ["bookmark_bar", "other", "synced"] {
        if let Some(node) = roots.get(key) {
            walk_node(node, "", &mut out);
        }
    }
    out
}

/// Extract custom search engine definition from Chromium `Preferences` JSON (best-effort).
pub fn parse_chromium_search_engines_json(raw: &str) -> Vec<SearchEngineItem> {
    let Ok(root) = serde_json::from_str::<serde_json::Value>(raw) else {
        return Vec::new();
    };
    let mut engines = Vec::new();
    let push_entry = |obj: &serde_json::Value, out: &mut Vec<SearchEngineItem>| {
        let name = obj
            .get("short_name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();
        let tpl_raw = obj
            .get("url")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();
        if name.is_empty() || !tpl_raw.starts_with("https://") || !tpl_raw.contains("{searchTerms}")
        {
            return;
        }
        let template = tpl_raw.replace("{searchTerms}", "{query}");
        let id: String = name
            .to_ascii_lowercase()
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .take(24)
            .collect();
        if id.is_empty() || out.iter().any(|e| e.id == id || e.url == template) {
            return;
        }
        out.push(SearchEngineItem {
            id,
            name: name.chars().take(48).collect(),
            url: template,
        });
    };

    if let Some(def_data) = root
        .get("default_search_provider_data")
        .and_then(|v| v.get("template_url_data"))
    {
        push_entry(def_data, &mut engines);
    }
    if let Some(overrides) = root
        .get("search_provider_overrides")
        .and_then(|v| v.as_array())
    {
        for item in overrides {
            push_entry(item, &mut engines);
        }
    }
    engines
}

#[cfg(target_os = "windows")]
fn read_chromium_profile_display_name(profile_dir: &Path, fallback: &str) -> String {
    let pref = profile_dir.join("Preferences");
    if let Ok(raw) = fs::read_to_string(&pref) {
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(name) = val
                .get("profile")
                .and_then(|p| p.get("name"))
                .and_then(|n| n.as_str())
            {
                let trimmed = name.trim();
                if !trimmed.is_empty() {
                    return trimmed.chars().take(48).collect();
                }
            }
        }
    }
    fallback.to_string()
}

pub fn detect_installed_profiles() -> Vec<DetectedBrowserProfile> {
    #[allow(unused_mut)]
    let mut results = Vec::new();
    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let base = PathBuf::from(&local_app);
            let browsers = [
                ("Google Chrome", base.join("Google").join("Chrome").join("User Data")),
                ("Microsoft Edge", base.join("Microsoft").join("Edge").join("User Data")),
                (
                    "Brave",
                    base.join("BraveSoftware")
                        .join("Brave-Browser")
                        .join("User Data"),
                ),
                ("Vivaldi", base.join("Vivaldi").join("User Data")),
            ];
            for (browser_name, user_data) in browsers {
                if !user_data.is_dir() {
                    continue;
                }
                let candidates = [
                    "Default",
                    "Profile 1",
                    "Profile 2",
                    "Profile 3",
                    "Profile 4",
                    "Profile 5",
                ];
                for prof in candidates {
                    let pdir = user_data.join(prof);
                    if !pdir.is_dir() {
                        continue;
                    }
                    let bm_path = pdir.join("Bookmarks");
                    let hist_path = pdir.join("History");
                    let pref_path = pdir.join("Preferences");
                    let has_bm = bm_path.is_file();
                    let has_hist = hist_path.is_file();
                    if !has_bm && !has_hist {
                        continue;
                    }
                    let bm_hint = if has_bm {
                        fs::read_to_string(&bm_path)
                            .map(|s| parse_chromium_bookmarks_json(&s).len())
                            .unwrap_or(0)
                    } else {
                        0
                    };
                    let prof_label = read_chromium_profile_display_name(&pdir, prof);
                    let id = format!(
                        "{}::{}",
                        browser_name.to_ascii_lowercase().replace(' ', "_"),
                        prof.to_ascii_lowercase().replace(' ', "_")
                    );
                    results.push(DetectedBrowserProfile {
                        id,
                        browser: browser_name.to_string(),
                        profile_name: prof_label.clone(),
                        display_name: format!("{} · {}", browser_name, prof_label),
                        kind: "chromium".to_string(),
                        profile_dir: pdir.to_string_lossy().to_string(),
                        has_bookmarks: has_bm,
                        has_history: has_hist,
                        has_search_engines: pref_path.is_file(),
                        bookmark_count_hint: bm_hint,
                    });
                }
            }
        }

        if let Ok(roaming) = std::env::var("APPDATA") {
            let ff_root = PathBuf::from(roaming)
                .join("Mozilla")
                .join("Firefox")
                .join("Profiles");
            if let Ok(entries) = fs::read_dir(&ff_root) {
                for entry in entries.flatten() {
                    let pdir = entry.path();
                    if !pdir.is_dir() {
                        continue;
                    }
                    let places = pdir.join("places.sqlite");
                    if !places.is_file() {
                        continue;
                    }
                    let fname = entry.file_name().to_string_lossy().to_string();
                    let label = fname
                        .split_once('.')
                        .map(|(_, rest)| rest)
                        .unwrap_or(&fname)
                        .to_string();
                    results.push(DetectedBrowserProfile {
                        id: format!("firefox::{}", fname),
                        browser: "Mozilla Firefox".to_string(),
                        profile_name: label.clone(),
                        display_name: format!("Firefox · {}", label),
                        kind: "firefox".to_string(),
                        profile_dir: pdir.to_string_lossy().to_string(),
                        has_bookmarks: true,
                        has_history: true,
                        has_search_engines: false,
                        bookmark_count_hint: 0,
                    });
                }
            }
        }
    }
    results
}

#[cfg(target_os = "windows")]
mod winsqlite {
    use core::ffi::{c_char, c_int, c_void, CStr};
    use std::ffi::CString;
    use std::path::Path;

    use super::{webkit_micros_to_unix_secs, BookmarkItem, HistoryItem};

    type Sqlite3OpenV2 = unsafe extern "C" fn(
        filename: *const c_char,
        pp_db: *mut *mut c_void,
        flags: c_int,
        z_vfs: *const c_char,
    ) -> c_int;
    type Sqlite3PrepareV2 = unsafe extern "C" fn(
        db: *mut c_void,
        z_sql: *const c_char,
        n_byte: c_int,
        pp_stmt: *mut *mut c_void,
        pz_tail: *mut *const c_char,
    ) -> c_int;
    type Sqlite3Step = unsafe extern "C" fn(stmt: *mut c_void) -> c_int;
    type Sqlite3ColumnText = unsafe extern "C" fn(stmt: *mut c_void, i_col: c_int) -> *const u8;
    type Sqlite3ColumnInt64 = unsafe extern "C" fn(stmt: *mut c_void, i_col: c_int) -> i64;
    type Sqlite3Finalize = unsafe extern "C" fn(stmt: *mut c_void) -> c_int;
    type Sqlite3Close = unsafe extern "C" fn(db: *mut c_void) -> c_int;

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryA(lp_lib_file_name: *const c_char) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const c_char) -> *mut c_void;
        fn FreeLibrary(h_module: *mut c_void) -> i32;
    }

    const SQLITE_OK: c_int = 0;
    const SQLITE_ROW: c_int = 100;
    const SQLITE_OPEN_READONLY: c_int = 0x0000_0001;

    struct WinSqliteApi {
        h_mod: *mut c_void,
        open_v2: Sqlite3OpenV2,
        prepare_v2: Sqlite3PrepareV2,
        step: Sqlite3Step,
        column_text: Sqlite3ColumnText,
        column_int64: Sqlite3ColumnInt64,
        finalize: Sqlite3Finalize,
        close: Sqlite3Close,
    }

    impl Drop for WinSqliteApi {
        fn drop(&mut self) {
            if !self.h_mod.is_null() {
                unsafe {
                    let _ = FreeLibrary(self.h_mod);
                }
            }
        }
    }

    impl WinSqliteApi {
        fn load() -> Option<Self> {
            unsafe {
                let dll = CString::new("winsqlite3.dll").ok()?;
                let h_mod = LoadLibraryA(dll.as_ptr());
                if h_mod.is_null() {
                    return None;
                }
                let sym = |name: &str| -> Option<*mut c_void> {
                    let cs = CString::new(name).ok()?;
                    let p = GetProcAddress(h_mod, cs.as_ptr());
                    if p.is_null() { None } else { Some(p) }
                };
                let (Some(p_open), Some(p_prep), Some(p_step), Some(p_txt), Some(p_i64), Some(p_fin), Some(p_cls)) = (
                    sym("sqlite3_open_v2"),
                    sym("sqlite3_prepare_v2"),
                    sym("sqlite3_step"),
                    sym("sqlite3_column_text"),
                    sym("sqlite3_column_int64"),
                    sym("sqlite3_finalize"),
                    sym("sqlite3_close"),
                ) else {
                    let _ = FreeLibrary(h_mod);
                    return None;
                };
                Some(Self {
                    h_mod,
                    open_v2: core::mem::transmute::<*mut c_void, Sqlite3OpenV2>(p_open),
                    prepare_v2: core::mem::transmute::<*mut c_void, Sqlite3PrepareV2>(p_prep),
                    step: core::mem::transmute::<*mut c_void, Sqlite3Step>(p_step),
                    column_text: core::mem::transmute::<*mut c_void, Sqlite3ColumnText>(p_txt),
                    column_int64: core::mem::transmute::<*mut c_void, Sqlite3ColumnInt64>(p_i64),
                    finalize: core::mem::transmute::<*mut c_void, Sqlite3Finalize>(p_fin),
                    close: core::mem::transmute::<*mut c_void, Sqlite3Close>(p_cls),
                })
            }
        }

        unsafe fn col_string(&self, stmt: *mut c_void, col: c_int) -> String {
            let ptr = (self.column_text)(stmt, col);
            if ptr.is_null() {
                return String::new();
            }
            CStr::from_ptr(ptr.cast::<c_char>())
                .to_string_lossy()
                .to_string()
        }
    }

    fn copy_db_snapshot(src: &Path, tag: &str) -> Option<std::path::PathBuf> {
        let tmp = std::env::temp_dir().join(format!(
            "fynexo_imp_{}_{}_{}.sqlite",
            tag,
            std::process::id(),
            crate::config::now_unix_secs()
        ));
        std::fs::copy(src, &tmp).ok()?;
        // Also snapshot SQLite WAL/SHM companion files when present (active Chromium/Firefox sessions).
        let src_str = src.to_string_lossy();
        let tmp_str = tmp.to_string_lossy();
        for ext in ["-wal", "-shm"] {
            let wal_src = std::path::PathBuf::from(format!("{}{}", src_str, ext));
            if wal_src.exists() {
                let wal_dst = std::path::PathBuf::from(format!("{}{}", tmp_str, ext));
                let _ = std::fs::copy(&wal_src, &wal_dst);
            }
        }
        Some(tmp)
    }

    fn remove_db_snapshot(tmp: &Path) {
        let _ = std::fs::remove_file(tmp);
        let s = tmp.to_string_lossy();
        let _ = std::fs::remove_file(format!("{}-wal", s));
        let _ = std::fs::remove_file(format!("{}-shm", s));
    }

    pub fn read_chromium_history(history_path: &Path) -> Vec<HistoryItem> {
        let Some(api) = WinSqliteApi::load() else {
            return Vec::new();
        };
        let Some(tmp) = copy_db_snapshot(history_path, "chr") else {
            return Vec::new();
        };
        let mut out = Vec::new();
        if let Ok(path_c) = CString::new(tmp.to_string_lossy().as_bytes()) {
            let sql_c = c"SELECT url, COALESCE(title, ''), COALESCE(visit_count, 1), COALESCE(last_visit_time, 0) FROM urls WHERE hidden = 0 AND (url LIKE 'https://%' OR url LIKE 'http://%') ORDER BY last_visit_time DESC LIMIT 1000";
            unsafe {
                let mut db: *mut c_void = core::ptr::null_mut();
                if (api.open_v2)(path_c.as_ptr(), &mut db, SQLITE_OPEN_READONLY, core::ptr::null())
                    == SQLITE_OK
                    && !db.is_null()
                {
                    let mut stmt: *mut c_void = core::ptr::null_mut();
                    if (api.prepare_v2)(db, sql_c.as_ptr(), -1, &mut stmt, core::ptr::null_mut())
                        == SQLITE_OK
                        && !stmt.is_null()
                    {
                        while (api.step)(stmt) == SQLITE_ROW {
                            let url = api.col_string(stmt, 0);
                            let title = api.col_string(stmt, 1);
                            let visits = ((api.column_int64)(stmt, 2).max(1)) as u32;
                            let visited_at = webkit_micros_to_unix_secs((api.column_int64)(stmt, 3));
                            if !url.is_empty() {
                                out.push(HistoryItem {
                                    title: if title.trim().is_empty() {
                                        url.clone()
                                    } else {
                                        title.trim().chars().take(160).collect()
                                    },
                                    url,
                                    visited_at,
                                    visits,
                                });
                            }
                        }
                        let _ = (api.finalize)(stmt);
                    }
                    let _ = (api.close)(db);
                }
            }
        }
        remove_db_snapshot(&tmp);
        out
    }

    pub fn read_firefox_places(
        places_path: &Path,
        want_bookmarks: bool,
        want_history: bool,
    ) -> (Vec<BookmarkItem>, Vec<HistoryItem>) {
        let Some(api) = WinSqliteApi::load() else {
            return (Vec::new(), Vec::new());
        };
        let Some(tmp) = copy_db_snapshot(places_path, "ff") else {
            return (Vec::new(), Vec::new());
        };
        let mut bms = Vec::new();
        let mut hist = Vec::new();
        if let Ok(path_c) = CString::new(tmp.to_string_lossy().as_bytes()) {
            unsafe {
                let mut db: *mut c_void = core::ptr::null_mut();
                if (api.open_v2)(path_c.as_ptr(), &mut db, SQLITE_OPEN_READONLY, core::ptr::null())
                    == SQLITE_OK
                    && !db.is_null()
                {
                    if want_bookmarks {
                        let sql_bm = c"SELECT COALESCE(b.title, p.title, p.url), p.url, COALESCE(parent.title, '') FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id LEFT JOIN moz_bookmarks parent ON b.parent = parent.id WHERE b.type = 1 AND (p.url LIKE 'https://%' OR p.url LIKE 'http://%') LIMIT 2000";
                        let mut stmt: *mut c_void = core::ptr::null_mut();
                        if (api.prepare_v2)(db, sql_bm.as_ptr(), -1, &mut stmt, core::ptr::null_mut())
                            == SQLITE_OK
                            && !stmt.is_null()
                        {
                            while (api.step)(stmt) == SQLITE_ROW {
                                let title = api.col_string(stmt, 0);
                                let url = api.col_string(stmt, 1);
                                let folder_raw = api.col_string(stmt, 2);
                                let fl = folder_raw.trim().to_ascii_lowercase();
                                let folder = if matches!(
                                    fl.as_str(),
                                    "" | "toolbar" | "menu" | "unfiled" | "mobile" | "bookmarks toolbar" | "bookmarks menu" | "other bookmarks"
                                ) {
                                    String::new()
                                } else {
                                    folder_raw.trim().chars().take(60).collect()
                                };
                                if !url.is_empty() {
                                    bms.push(BookmarkItem {
                                        title: if title.trim().is_empty() {
                                            url.clone()
                                        } else {
                                            title.trim().chars().take(160).collect()
                                        },
                                        url,
                                        folder,
                                        tags: Vec::new(),
                                    });
                                }
                            }
                            let _ = (api.finalize)(stmt);
                        }
                    }
                    if want_history {
                        let sql_h = c"SELECT p.url, COALESCE(p.title, ''), COALESCE(p.visit_count, 1), COALESCE(p.last_visit_date, 0) FROM moz_places p WHERE p.hidden = 0 AND p.last_visit_date IS NOT NULL AND (p.url LIKE 'https://%' OR p.url LIKE 'http://%') ORDER BY p.last_visit_date DESC LIMIT 400";
                        let mut stmt: *mut c_void = core::ptr::null_mut();
                        if (api.prepare_v2)(db, sql_h.as_ptr(), -1, &mut stmt, core::ptr::null_mut())
                            == SQLITE_OK
                            && !stmt.is_null()
                        {
                            while (api.step)(stmt) == SQLITE_ROW {
                                let url = api.col_string(stmt, 0);
                                let title = api.col_string(stmt, 1);
                                let visits = ((api.column_int64)(stmt, 2).max(1)) as u32;
                                let visited_at =
                                    ((api.column_int64)(stmt, 3).max(0) / 1_000_000) as u64;
                                if !url.is_empty() {
                                    hist.push(HistoryItem {
                                        title: if title.trim().is_empty() {
                                            url.clone()
                                        } else {
                                            title.trim().chars().take(160).collect()
                                        },
                                        url,
                                        visited_at,
                                        visits,
                                    });
                                }
                            }
                            let _ = (api.finalize)(stmt);
                        }
                    }
                    let _ = (api.close)(db);
                }
            }
        }
        remove_db_snapshot(&tmp);
        (bms, hist)
    }
}

pub fn load_browser_profile_data(
    profile: &DetectedBrowserProfile,
    import_bookmarks: bool,
    import_history: bool,
    import_search_engines: bool,
) -> BrowserImportData {
    let mut data = BrowserImportData::default();
    let pdir = PathBuf::from(&profile.profile_dir);
    if !pdir.is_dir() {
        return data;
    }

    if profile.kind == "chromium" {
        if import_bookmarks {
            let bm_path = pdir.join("Bookmarks");
            if let Ok(raw) = fs::read_to_string(&bm_path) {
                data.bookmarks = parse_chromium_bookmarks_json(&raw);
            }
        }
        if import_search_engines {
            let pref_path = pdir.join("Preferences");
            if let Ok(raw) = fs::read_to_string(&pref_path) {
                data.search_engines = parse_chromium_search_engines_json(&raw);
            }
        }
        #[cfg(target_os = "windows")]
        if import_history {
            let hist_path = pdir.join("History");
            if hist_path.is_file() {
                data.history = winsqlite::read_chromium_history(&hist_path);
            }
        }
    } else if profile.kind == "firefox" {
        #[cfg(target_os = "windows")]
        {
            let places = pdir.join("places.sqlite");
            if places.is_file() {
                let (bms, hist) =
                    winsqlite::read_firefox_places(&places, import_bookmarks, import_history);
                data.bookmarks = bms;
                data.history = hist;
            }
        }
        #[cfg(not(target_os = "windows"))]
        let _ = (import_bookmarks, import_history, import_search_engines);
    }

    data
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chromium_bookmarks_json_parses_nested_folders() {
        let sample = r#"{
            "roots": {
                "bookmark_bar": {
                    "type": "folder",
                    "name": "Bookmarks bar",
                    "children": [
                        { "type": "url", "name": "GitHub", "url": "https://github.com" },
                        {
                            "type": "folder",
                            "name": "Dev",
                            "children": [
                                { "type": "url", "name": "Rust", "url": "https://www.rust-lang.org" }
                            ]
                        }
                    ]
                }
            }
        }"#;
        let items = parse_chromium_bookmarks_json(sample);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].title, "GitHub");
        assert_eq!(items[0].folder, "");
        assert_eq!(items[1].title, "Rust");
        assert_eq!(items[1].folder, "Dev");
    }

    #[test]
    fn webkit_timestamp_converts_accurately() {
        // 2024-01-01 00:00:00 UTC = Unix 1704067200
        let wk = (1_704_067_200i64 + 11_644_473_600i64) * 1_000_000;
        assert_eq!(webkit_micros_to_unix_secs(wk), 1_704_067_200);
        assert_eq!(webkit_micros_to_unix_secs(0), 0);
    }
}
