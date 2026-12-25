use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::SystemTime;

use super::base::{
    data_dir, display_path_preferring_local, normalize_url_key, now_unix_secs, synced_json_mtime,
    synced_json_path, synced_json_save,
};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BookmarkItem {
    pub title: String,
    pub url: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub folder: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,
}

pub fn sanitize_bookmark_tags(raw: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for t in raw {
        let cleaned: String = t
            .trim()
            .trim_start_matches('#')
            .trim()
            .chars()
            .filter(|c| !c.is_control() && !c.is_whitespace())
            .take(24)
            .collect();
        if cleaned.is_empty() {
            continue;
        }
        if !out.iter().any(|x| x.eq_ignore_ascii_case(&cleaned)) {
            out.push(cleaned);
            if out.len() >= 12 {
                break;
            }
        }
    }
    out
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct HistoryItem {
    pub title: String,
    pub url: String,
    pub visited_at: u64,
    pub visits: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SharedTabItem {
    pub id: String,
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub from_device: String,
    #[serde(default)]
    pub sent_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ReadingListItem {
    pub id: String,
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub added_at: u64,
    #[serde(default)]
    pub read: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(default)]
pub struct NoteItem {
    pub id: String,
    pub title: String,
    pub content: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub site_host: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub site_url: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub created_at: u64,
    #[serde(default)]
    pub updated_at: u64,
}

impl Default for NoteItem {
    fn default() -> Self {
        Self {
            id: String::new(),
            title: String::new(),
            content: String::new(),
            site_host: String::new(),
            site_url: String::new(),
            tags: Vec::new(),
            pinned: false,
            created_at: 0,
            updated_at: 0,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(default)]
pub struct WebAppItem {
    pub id: String,
    pub name: String,
    pub url: String,
    pub origin: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub icon_path: String,
    #[serde(default)]
    pub created_at: u64,
}

impl Default for WebAppItem {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            url: String::new(),
            origin: String::new(),
            icon_path: String::new(),
            created_at: 0,
        }
    }
}

pub fn default_shortcuts() -> Vec<BookmarkItem> {
    vec![
        BookmarkItem {
            title: "GitHub".to_string(),
            url: "https://github.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "YouTube".to_string(),
            url: "https://www.youtube.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "Google".to_string(),
            url: "https://www.google.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "Bilibili".to_string(),
            url: "https://www.bilibili.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "ChatGPT".to_string(),
            url: "https://chatgpt.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "Figma".to_string(),
            url: "https://www.figma.com".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "MDN Docs".to_string(),
            url: "https://developer.mozilla.org".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
        BookmarkItem {
            title: "Localhost:3000".to_string(),
            url: "http://localhost:3000".to_string(),
            folder: String::new(),
            tags: Vec::new(),
        },
    ]
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct UserData {
    pub bookmarks: Vec<BookmarkItem>,
    pub history: Vec<HistoryItem>,
    pub recent_searches: Vec<String>,
    #[serde(default)]
    pub shared_tabs: Vec<SharedTabItem>,
    #[serde(default)]
    pub reading_list: Vec<ReadingListItem>,
    #[serde(default)]
    pub notes: Vec<NoteItem>,
    #[serde(default)]
    pub web_apps: Vec<WebAppItem>,
}

impl Default for UserData {
    fn default() -> Self {
        Self {
            bookmarks: default_shortcuts(),
            history: Vec::new(),
            recent_searches: Vec::new(),
            shared_tabs: Vec::new(),
            reading_list: Vec::new(),
            notes: Vec::new(),
            web_apps: Vec::new(),
        }
    }
}

fn decode_basic_html_entities(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
}

fn sanitize_folder_name(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| !c.is_control())
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.len() <= 80 {
        trimmed.to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

fn is_generic_root_folder(name: &str) -> bool {
    matches!(
        name.trim().to_ascii_lowercase().as_str(),
        "bookmarks"
            | "bookmarks bar"
            | "bookmarks menu"
            | "other bookmarks"
            | "favorites"
            | "favorites bar"
            | "other favorites"
            | "书签栏"
            | "其他书签"
            | "收藏夹栏"
    )
}

/// Parses Netscape Bookmark HTML (`<!DOCTYPE NETSCAPE-Bookmark-file-1>` exported by Chrome/Edge/Firefox),
/// preserving nested `<H3>` / `<DL>` folder hierarchies.
fn parse_netscape_bookmarks_html(raw: &str) -> Vec<BookmarkItem> {
    let mut items = Vec::new();
    let lower = raw.to_ascii_lowercase();
    let mut folder_stack: Vec<String> = Vec::new();
    let mut pending_folder: Option<String> = None;
    let mut pos = 0;

    while pos < lower.len() {
        let slice = &lower[pos..];
        let next_a = slice.find("<a ");
        let next_h3 = slice.find("<h3");
        let next_dl = slice.find("<dl");
        let next_dl_end = slice.find("</dl");

        let next_token = [
            next_a.map(|i| (i, 0u8)),
            next_h3.map(|i| (i, 1u8)),
            next_dl.map(|i| (i, 2u8)),
            next_dl_end.map(|i| (i, 3u8)),
        ]
        .into_iter()
        .flatten()
        .min_by_key(|(i, _)| *i);

        let Some((rel, kind)) = next_token else {
            break;
        };
        let tag_start = pos + rel;

        match kind {
            1 => {
                // <H3 ...>Folder Name</H3>
                let Some(gt_rel) = raw[tag_start..].find('>') else {
                    break;
                };
                let after_tag = tag_start + gt_rel + 1;
                if let Some(close_rel) = lower[after_tag..].find("</h3>") {
                    let fname = sanitize_folder_name(&decode_basic_html_entities(
                        &raw[after_tag..after_tag + close_rel],
                    ));
                    if !fname.is_empty()
                        && !(folder_stack.iter().all(|s| s.is_empty())
                            && is_generic_root_folder(&fname))
                    {
                        pending_folder = Some(fname);
                    } else {
                        pending_folder = None;
                    }
                    pos = after_tag + close_rel + 5;
                } else {
                    pos = after_tag;
                }
            }
            2 => {
                // <DL ...>
                folder_stack.push(pending_folder.take().unwrap_or_default());
                pos = match raw[tag_start..].find('>') {
                    Some(gt_rel) => tag_start + gt_rel + 1,
                    None => break,
                };
            }
            3 => {
                // </DL>
                folder_stack.pop();
                pending_folder = None;
                pos = match raw[tag_start..].find('>') {
                    Some(gt_rel) => tag_start + gt_rel + 1,
                    None => break,
                };
            }
            _ => {
                // <A HREF="...">Title</A>
                let Some(gt_rel) = raw[tag_start..].find('>') else {
                    break;
                };
                let tag_end = tag_start + gt_rel;
                let attrs = &raw[tag_start..tag_end];
                let attrs_lower = &lower[tag_start..tag_end];
                let mut href_val = None;
                if let Some(h_rel) = attrs_lower.find("href=") {
                    let after = &attrs[h_rel + 5..];
                    let trimmed = after.trim_start();
                    if let Some(q) = trimmed.chars().next().filter(|c| *c == '"' || *c == '\'') {
                        if let Some(end_q) = trimmed[1..].find(q) {
                            href_val = Some(decode_basic_html_entities(&trimmed[1..1 + end_q]));
                        }
                    } else {
                        let end_ws = trimmed
                            .find(|c: char| c.is_ascii_whitespace())
                            .unwrap_or(trimmed.len());
                        href_val = Some(decode_basic_html_entities(&trimmed[..end_ws]));
                    }
                }

                let after_tag = tag_end + 1;
                let close_rel = lower[after_tag..].find("</a>");
                let title_raw = match close_rel {
                    Some(c_rel) => &raw[after_tag..after_tag + c_rel],
                    None => "",
                };
                let title = decode_basic_html_entities(title_raw).trim().to_string();

                let folder = folder_stack
                    .iter()
                    .filter(|s| !s.is_empty())
                    .cloned()
                    .collect::<Vec<_>>()
                    .join(" / ");

                if let Some(u) = href_val {
                    let u_trim = u.trim();
                    if u_trim.starts_with("http://")
                        || u_trim.starts_with("https://")
                        || u_trim.starts_with("fynexo://")
                    {
                        items.push(BookmarkItem {
                            title,
                            url: u_trim.to_string(),
                            folder: sanitize_folder_name(&folder),
                            tags: Vec::new(),
                        });
                    }
                }
                pos = match close_rel {
                    Some(c_rel) => after_tag + c_rel + 4,
                    None => after_tag,
                };
            }
        }
    }
    items
}

/// Parses JSON (`[...]`, `{ "shortcuts": [...] }`, `{ "bookmarks": [...] }`) or Chrome/Edge/Firefox `bookmarks.html`.
pub fn parse_shortcuts_flexible(raw: &str) -> Result<Vec<BookmarkItem>, String> {
    let trimmed_raw = raw.trim_start();
    let mut head_end = trimmed_raw.len().min(512);
    while head_end > 0 && !trimmed_raw.is_char_boundary(head_end) {
        head_end -= 1;
    }
    let lower_head = trimmed_raw[..head_end].to_ascii_lowercase();
    let items: Vec<BookmarkItem> = if trimmed_raw.starts_with('<')
        || lower_head.contains("netscape-bookmark-file")
    {
        let parsed = parse_netscape_bookmarks_html(raw);
        if parsed.is_empty() {
            return Err("No valid http/https bookmarks found in HTML file".to_string());
        }
        parsed
    } else {
        let val: serde_json::Value =
            serde_json::from_str(raw).map_err(|e| format!("Invalid shortcuts JSON: {}", e))?;
        let arr_val = if val.is_array() {
            val
        } else if let Some(s) = val.get("shortcuts") {
            s.clone()
        } else if let Some(b) = val.get("bookmarks") {
            b.clone()
        } else {
            return Err(
                "Shortcuts JSON must be an array or an object with \"shortcuts\"".to_string(),
            );
        };
        serde_json::from_value(arr_val).map_err(|e| format!("Invalid shortcut item: {}", e))?
    };

    let mut cleaned = Vec::with_capacity(items.len());
    for item in items {
        let trimmed_url = item.url.trim();
        if trimmed_url.is_empty() {
            continue;
        }
        let full_url = if !trimmed_url.starts_with("http://")
            && !trimmed_url.starts_with("https://")
            && !trimmed_url.starts_with("fynexo://")
        {
            format!("https://{}", trimmed_url)
        } else {
            trimmed_url.to_string()
        };
        let title = if item.title.trim().is_empty() {
            full_url.clone()
        } else {
            item.title.trim().to_string()
        };
        if !cleaned
            .iter()
            .any(|b: &BookmarkItem| normalize_url_key(&b.url).eq_ignore_ascii_case(normalize_url_key(&full_url)))
        {
            cleaned.push(BookmarkItem {
                title,
                url: full_url,
                folder: sanitize_folder_name(&item.folder),
                tags: sanitize_bookmark_tags(&item.tags),
            });
        }
    }
    Ok(cleaned)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BookmarkToggleResult {
    Added,
    Removed,
    Unsupported,
}

impl UserData {
    pub fn shortcuts_path() -> PathBuf {
        synced_json_path("shortcuts.json")
    }

    pub fn shortcuts_path_display() -> String {
        display_path_preferring_local("shortcuts.json")
    }

    pub fn shortcuts_mtime() -> Option<SystemTime> {
        synced_json_mtime("shortcuts.json")
    }

    pub fn history_path() -> PathBuf {
        data_dir().join("fynexo_history.json")
    }

    pub fn searches_path() -> PathBuf {
        data_dir().join("fynexo_searches.json")
    }

    pub fn downloads_path() -> PathBuf {
        data_dir().join("fynexo_downloads.json")
    }

    pub fn shared_tabs_path() -> PathBuf {
        data_dir().join("fynexo_shared_tabs.json")
    }

    pub fn reading_list_path() -> PathBuf {
        data_dir().join("fynexo_reading_list.json")
    }

    pub fn notes_path() -> PathBuf {
        data_dir().join("fynexo_notes.json")
    }

    pub fn web_apps_path() -> PathBuf {
        data_dir().join("fynexo_web_apps.json")
    }

    pub fn web_apps_icons_dir() -> PathBuf {
        data_dir().join("webapps_icons")
    }

    pub fn load_downloads() -> Vec<super::payloads::DownloadEntry> {
        let p = Self::downloads_path();
        if !p.exists() {
            return Vec::new();
        }
        let Ok(raw) = fs::read_to_string(&p) else {
            return Vec::new();
        };
        let mut list = serde_json::from_str::<Vec<super::payloads::DownloadEntry>>(&raw)
            .unwrap_or_default();
        for item in &mut list {
            if item.status == "downloading" || item.status == "paused" {
                item.status = "interrupted".to_string();
                item.speed_bps = 0;
            }
            item.id = 0;
        }
        if list.len() > 200 {
            list.truncate(200);
        }
        list
    }

    pub fn save_downloads(list: &[super::payloads::DownloadEntry]) {
        let slice = &list[..list.len().min(200)];
        if let Ok(json) = serde_json::to_string(slice) {
            crate::util::schedule_atomic_write(
                Self::downloads_path(),
                json.into_bytes(),
                std::time::Duration::from_millis(300),
            );
        }
    }

    pub fn load() -> Self {
        let legacy_path = data_dir().join("fynexo_userdata.json");
        let sc_path = Self::shortcuts_path();
        let hist_path = Self::history_path();
        let search_path = Self::searches_path();

        // Seamless migration from legacy combined fynexo_userdata.json if present
        if !sc_path.exists() && legacy_path.exists() {
            if let Ok(raw) = fs::read_to_string(&legacy_path) {
                if let Ok(legacy) = serde_json::from_str::<UserData>(&raw) {
                    legacy.save_shortcuts();
                    legacy.save_history();
                    legacy.save_searches();
                    return legacy;
                }
            }
        }

        let bookmarks = if sc_path.exists() {
            fs::read_to_string(&sc_path)
                .ok()
                .and_then(|raw| parse_shortcuts_flexible(&raw).ok())
                .unwrap_or_else(default_shortcuts)
        } else {
            let defs = default_shortcuts();
            if let Ok(json) = serde_json::to_string_pretty(&defs) {
                synced_json_save("shortcuts.json", &json);
            }
            defs
        };

        let history = if hist_path.exists() {
            fs::read_to_string(&hist_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<HistoryItem>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        let recent_searches = if search_path.exists() {
            fs::read_to_string(&search_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<String>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        let shared_path = Self::shared_tabs_path();
        let shared_tabs = if shared_path.exists() {
            fs::read_to_string(&shared_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<SharedTabItem>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        let rl_path = Self::reading_list_path();
        let reading_list = if rl_path.exists() {
            fs::read_to_string(&rl_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<ReadingListItem>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        let notes_path = Self::notes_path();
        let mut notes = if notes_path.exists() {
            fs::read_to_string(&notes_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<NoteItem>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };
        notes.sort_by(|a, b| b.pinned.cmp(&a.pinned).then_with(|| b.updated_at.cmp(&a.updated_at)));

        let wa_path = Self::web_apps_path();
        let web_apps = if wa_path.exists() {
            fs::read_to_string(&wa_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<WebAppItem>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        Self {
            bookmarks,
            history,
            recent_searches,
            shared_tabs,
            reading_list,
            notes,
            web_apps,
        }
    }

    pub fn reload_shortcuts(&mut self) {
        let sc_path = Self::shortcuts_path();
        if let Ok(raw) = fs::read_to_string(&sc_path) {
            if let Ok(items) = parse_shortcuts_flexible(&raw) {
                self.bookmarks = items;
            }
        }
    }

    pub fn save_shortcuts(&self) {
        if let Ok(json) = serde_json::to_string_pretty(&self.bookmarks) {
            synced_json_save("shortcuts.json", &json);
        }
    }

    pub fn save_history(&self) {
        if let Ok(json) = serde_json::to_string(&self.history) {
            crate::util::schedule_atomic_write(
                Self::history_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn save_history_debounced(&self) {
        if let Ok(json) = serde_json::to_string(&self.history) {
            crate::util::schedule_atomic_write(
                Self::history_path(),
                json.into_bytes(),
                std::time::Duration::from_millis(350),
            );
        }
    }

    pub fn save_searches(&self) {
        if let Ok(json) = serde_json::to_string(&self.recent_searches) {
            crate::util::schedule_atomic_write(
                Self::searches_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn save_searches_debounced(&self) {
        if let Ok(json) = serde_json::to_string(&self.recent_searches) {
            crate::util::schedule_atomic_write(
                Self::searches_path(),
                json.into_bytes(),
                std::time::Duration::from_millis(350),
            );
        }
    }

    pub fn shortcuts_json_pretty(&self) -> String {
        serde_json::to_string_pretty(&self.bookmarks).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn import_shortcuts(&mut self, raw_json: &str, merge: bool) -> Result<usize, String> {
        let incoming = parse_shortcuts_flexible(raw_json)?;
        let count = incoming.len();
        if !merge {
            self.bookmarks = incoming;
        } else {
            for item in incoming {
                if !self.is_bookmarked(&item.url) {
                    self.bookmarks.push(item);
                }
            }
        }
        self.save_shortcuts();
        Ok(count)
    }

    pub fn reset_shortcuts(&mut self) {
        self.bookmarks = default_shortcuts();
        self.save_shortcuts();
    }

    pub fn is_bookmarked(&self, url: &str) -> bool {
        let key = normalize_url_key(url);
        self.bookmarks
            .iter()
            .any(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(key))
    }

    pub fn toggle_bookmark(&mut self, title: &str, url: &str) -> BookmarkToggleResult {
        self.toggle_bookmark_in_folder(title, url, "")
    }

    pub fn toggle_bookmark_in_folder(
        &mut self,
        title: &str,
        url: &str,
        folder: &str,
    ) -> BookmarkToggleResult {
        let trimmed_url = url.trim();
        if trimmed_url.is_empty()
            || trimmed_url.starts_with("fynexo://")
            || trimmed_url.starts_with("http://fynexo.")
            || trimmed_url.starts_with("about:")
        {
            return BookmarkToggleResult::Unsupported;
        }
        let key = normalize_url_key(trimmed_url);
        if let Some(pos) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(key))
        {
            self.bookmarks.remove(pos);
            self.save_shortcuts();
            BookmarkToggleResult::Removed
        } else {
            let clean_title = if title.trim().is_empty() {
                trimmed_url
            } else {
                title.trim()
            };
            self.bookmarks.insert(
                0,
                BookmarkItem {
                    title: clean_title.to_string(),
                    url: trimmed_url.to_string(),
                    folder: sanitize_folder_name(folder),
                    tags: Vec::new(),
                },
            );
            self.save_shortcuts();
            BookmarkToggleResult::Added
        }
    }

    pub fn add_bookmark_in_folder(
        &mut self,
        title: &str,
        url: &str,
        folder: &str,
        tags: &[String],
    ) -> bool {
        let trimmed_url = url.trim();
        if trimmed_url.is_empty() {
            return false;
        }
        let full_url = if !trimmed_url.starts_with("http://")
            && !trimmed_url.starts_with("https://")
            && !trimmed_url.starts_with("fynexo://")
        {
            format!("https://{}", trimmed_url)
        } else {
            trimmed_url.to_string()
        };
        if self.is_bookmarked(&full_url) {
            return false;
        }
        let clean_title = if title.trim().is_empty() {
            full_url
                .trim_start_matches("https://")
                .trim_start_matches("http://")
                .trim_start_matches("www.")
                .split('/')
                .next()
                .unwrap_or(&full_url)
                .to_string()
        } else {
            title.trim().to_string()
        };
        self.bookmarks.insert(
            0,
            BookmarkItem {
                title: clean_title,
                url: full_url,
                folder: sanitize_folder_name(folder),
                tags: sanitize_bookmark_tags(tags),
            },
        );
        self.save_shortcuts();
        true
    }

    pub fn set_bookmark_folder(&mut self, url: &str, folder: &str) -> bool {
        let key = normalize_url_key(url);
        let clean = sanitize_folder_name(folder);
        if let Some(bm) = self
            .bookmarks
            .iter_mut()
            .find(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(key))
        {
            if bm.folder != clean {
                bm.folder = clean;
                self.save_shortcuts();
                return true;
            }
        }
        false
    }

    pub fn edit_bookmark(
        &mut self,
        orig_url: &str,
        title: &str,
        new_url: &str,
        folder: &str,
        tags: Option<&[String]>,
    ) -> bool {
        let trimmed_url = new_url.trim();
        if trimmed_url.is_empty() {
            return false;
        }
        let full_url = if !trimmed_url.starts_with("http://")
            && !trimmed_url.starts_with("https://")
            && !trimmed_url.starts_with("fynexo://")
        {
            format!("https://{}", trimmed_url)
        } else {
            trimmed_url.to_string()
        };
        let orig_key = normalize_url_key(orig_url);
        let Some(pos) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(orig_key))
        else {
            return false;
        };
        let clean_title = if title.trim().is_empty() {
            full_url.clone()
        } else {
            title.trim().to_string()
        };
        let clean_folder = sanitize_folder_name(folder);
        let bm = &mut self.bookmarks[pos];
        bm.title = clean_title;
        bm.url = full_url;
        bm.folder = clean_folder;
        if let Some(t) = tags {
            bm.tags = sanitize_bookmark_tags(t);
        }
        self.save_shortcuts();
        true
    }

    pub fn clear_history_since(&mut self, since_unix_secs: u64) -> usize {
        let before = self.history.len();
        if since_unix_secs == 0 {
            self.history.clear();
        } else {
            self.history.retain(|h| h.visited_at < since_unix_secs);
        }
        let removed = before.saturating_sub(self.history.len());
        if removed > 0 {
            self.save_history();
        }
        removed
    }

    pub fn remove_bookmark(&mut self, url: &str) -> bool {
        let key = normalize_url_key(url);
        let before = self.bookmarks.len();
        self.bookmarks
            .retain(|b| !normalize_url_key(&b.url).eq_ignore_ascii_case(key));
        let changed = self.bookmarks.len() != before;
        if changed {
            self.save_shortcuts();
        }
        changed
    }

    pub fn remove_bookmarks_batch(&mut self, urls: &[String]) -> usize {
        if urls.is_empty() {
            return 0;
        }
        let keys: std::collections::HashSet<String> = urls
            .iter()
            .map(|u| normalize_url_key(u).to_ascii_lowercase())
            .collect();
        let before = self.bookmarks.len();
        self.bookmarks
            .retain(|b| !keys.contains(&normalize_url_key(&b.url).to_ascii_lowercase()));
        let removed = before.saturating_sub(self.bookmarks.len());
        if removed > 0 {
            self.save_shortcuts();
        }
        removed
    }

    pub fn deduplicate_bookmarks(&mut self) -> usize {
        let mut seen = std::collections::HashSet::<String>::new();
        let before = self.bookmarks.len();
        self.bookmarks.retain(|b| {
            let k = normalize_url_key(&b.url).to_ascii_lowercase();
            seen.insert(k)
        });
        let removed = before.saturating_sub(self.bookmarks.len());
        if removed > 0 {
            self.save_shortcuts();
        }
        removed
    }

    pub fn deduplicate_history(&mut self) -> usize {
        let mut seen = std::collections::HashSet::<String>::new();
        let before = self.history.len();
        self.history.retain(|h| {
            let k = normalize_url_key(&h.url).to_ascii_lowercase();
            seen.insert(k)
        });
        let removed = before.saturating_sub(self.history.len());
        if removed > 0 {
            self.save_history();
        }
        removed
    }

    pub fn reorder_bookmark(&mut self, from_url: &str, to_url: &str) -> bool {
        let from_key = normalize_url_key(from_url);
        let to_key = normalize_url_key(to_url);
        if from_key.eq_ignore_ascii_case(to_key) {
            return false;
        }
        let Some(from_idx) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(from_key))
        else {
            return false;
        };
        let Some(to_idx) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(to_key))
        else {
            return false;
        };
        if from_idx == to_idx {
            return false;
        }
        let item = self.bookmarks.remove(from_idx);
        let insert_at = to_idx.min(self.bookmarks.len());
        self.bookmarks.insert(insert_at, item);
        self.save_shortcuts();
        true
    }

    pub fn reorder_bookmark_relative(
        &mut self,
        from_url: &str,
        to_url: &str,
        after: bool,
    ) -> bool {
        let from_key = normalize_url_key(from_url);
        let to_key = normalize_url_key(to_url);
        if from_key.eq_ignore_ascii_case(to_key) {
            return false;
        }
        let Some(from_idx) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(from_key))
        else {
            return false;
        };
        let item = self.bookmarks.remove(from_idx);
        let Some(to_idx) = self
            .bookmarks
            .iter()
            .position(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(to_key))
        else {
            self.bookmarks.insert(from_idx.min(self.bookmarks.len()), item);
            return false;
        };
        let insert_at = if after {
            (to_idx + 1).min(self.bookmarks.len())
        } else {
            to_idx.min(self.bookmarks.len())
        };
        self.bookmarks.insert(insert_at, item);
        self.save_shortcuts();
        true
    }

    pub fn group_bookmarks_into_folder(&mut self, urls: &[String], folder: &str) -> bool {
        let clean = sanitize_folder_name(folder);
        if clean.is_empty() || urls.is_empty() {
            return false;
        }
        let mut changed = false;
        for b in &mut self.bookmarks {
            let bk = normalize_url_key(&b.url);
            if urls
                .iter()
                .any(|u| normalize_url_key(u).eq_ignore_ascii_case(bk))
                && b.folder != clean
            {
                b.folder = clean.clone();
                changed = true;
            }
        }
        if changed {
            self.save_shortcuts();
        }
        changed
    }

    pub fn rename_bookmark_folder(&mut self, old_folder: &str, new_folder: &str) -> bool {
        let old_clean = sanitize_folder_name(old_folder);
        if old_clean.is_empty() {
            return false;
        }
        let new_clean = sanitize_folder_name(new_folder);
        if old_clean == new_clean {
            return false;
        }
        let mut changed = false;
        for b in &mut self.bookmarks {
            if b.folder.trim() == old_clean {
                b.folder = new_clean.clone();
                changed = true;
            }
        }
        if changed {
            self.save_shortcuts();
        }
        changed
    }

    pub fn delete_bookmark_folder(&mut self, folder: &str) -> usize {
        let clean = sanitize_folder_name(folder);
        if clean.is_empty() {
            return 0;
        }
        let before = self.bookmarks.len();
        self.bookmarks.retain(|b| b.folder.trim() != clean);
        let removed = before.saturating_sub(self.bookmarks.len());
        if removed > 0 {
            self.save_shortcuts();
        }
        removed
    }

    pub fn record_visit(&mut self, title: &str, url: &str) -> bool {
        let trimmed_url = url.trim();
        if trimmed_url.is_empty()
            || trimmed_url.starts_with("fynexo://")
            || trimmed_url.starts_with("http://fynexo.")
            || trimmed_url.starts_with("https://fynexo.")
            || trimmed_url.starts_with("about:")
            || trimmed_url.starts_with("data:")
            || trimmed_url.starts_with("blob:")
        {
            return false;
        }

        let clean_title = title.trim();
        if clean_title.is_empty() || clean_title == "New tab" || clean_title == "Start page" {
            return false;
        }

        let key = normalize_url_key(trimmed_url);
        let now = now_unix_secs();

        // Deduplicate noisy SPA title mutations on the active page:
        //  - Exact same URL & title within 30s -> skip disk write and visit inflation.
        //  - Same URL within 30s with a new title -> refresh title without incrementing visits.
        if let Some(head) = self.history.first_mut() {
            if normalize_url_key(&head.url).eq_ignore_ascii_case(key)
                && now.saturating_sub(head.visited_at) < 30
            {
                if head.title == clean_title {
                    return false;
                }
                head.title = clean_title.to_string();
                head.url = trimmed_url.to_string();
                self.save_history_debounced();
                return true;
            }
        }

        if let Some(pos) = self
            .history
            .iter()
            .position(|h| normalize_url_key(&h.url).eq_ignore_ascii_case(key))
        {
            let mut item = self.history.remove(pos);
            item.title = clean_title.to_string();
            item.url = trimmed_url.to_string();
            item.visited_at = now;
            item.visits = item.visits.saturating_add(1);
            self.history.insert(0, item);
        } else {
            self.history.insert(
                0,
                HistoryItem {
                    title: clean_title.to_string(),
                    url: trimmed_url.to_string(),
                    visited_at: now,
                    visits: 1,
                },
            );
            if self.history.len() > 500 {
                self.history.truncate(500);
            }
        }
        self.save_history_debounced();
        true
    }

    pub fn clear_history(&mut self) {
        self.history.clear();
        self.recent_searches.clear();
        self.save_history();
        self.save_searches();
    }

    /// Purge existing history entries and recent searches matching the active 18+ / private domain filter.
    pub fn purge_filtered_history(&mut self, cfg: &super::app::AppConfig) -> usize {
        let hist_before = self.history.len();
        self.history
            .retain(|h| !super::privacy_filter::should_skip_history_url(&h.url, cfg));
        let hist_removed = hist_before.saturating_sub(self.history.len());
        if hist_removed > 0 {
            self.save_history();
        }
        let search_removed = if cfg.filter_nsfw_history {
            let s_before = self.recent_searches.len();
            self.recent_searches
                .retain(|q| !super::privacy_filter::is_nsfw_search_query(q));
            let sr = s_before.saturating_sub(self.recent_searches.len());
            if sr > 0 {
                self.save_searches();
            }
            sr
        } else {
            0
        };
        hist_removed + search_removed
    }

    pub fn record_search(&mut self, raw_query: &str) -> bool {
        let cleaned: String = raw_query.chars().filter(|c| !c.is_control()).collect();
        let trimmed = cleaned.trim();
        if trimmed.is_empty()
            || trimmed.chars().count() > 160
            || trimmed.starts_with('>')
            || trimmed.starts_with('!')
        {
            return false;
        }
        let lower = trimmed.to_ascii_lowercase();
        if lower.starts_with("http://")
            || lower.starts_with("https://")
            || lower.starts_with("fynexo://")
            || lower.starts_with("about:")
        {
            return false;
        }
        if let Some(pos) = self
            .recent_searches
            .iter()
            .position(|q| q.eq_ignore_ascii_case(trimmed))
        {
            if pos == 0 && self.recent_searches[0] == trimmed {
                return false;
            }
            self.recent_searches.remove(pos);
        }
        self.recent_searches.insert(0, trimmed.to_string());
        if self.recent_searches.len() > 24 {
            self.recent_searches.truncate(24);
        }
        self.save_searches_debounced();
        true
    }

    pub fn remove_search(&mut self, query: &str) -> bool {
        let trimmed = query.trim();
        let prev = self.recent_searches.len();
        self.recent_searches
            .retain(|q| !q.eq_ignore_ascii_case(trimmed));
        if self.recent_searches.len() != prev {
            self.save_searches_debounced();
            true
        } else {
            false
        }
    }

    pub fn remove_history_item(&mut self, url: &str) -> bool {
        let key = normalize_url_key(url);
        let prev = self.history.len();
        self.history
            .retain(|h| !normalize_url_key(&h.url).eq_ignore_ascii_case(key));
        if self.history.len() != prev {
            self.save_history_debounced();
            true
        } else {
            false
        }
    }

    pub fn remove_history_items(&mut self, urls: &[String]) -> usize {
        if urls.is_empty() {
            return 0;
        }
        let keys: Vec<String> = urls
            .iter()
            .map(|u| normalize_url_key(u).to_ascii_lowercase())
            .collect();
        let prev = self.history.len();
        self.history.retain(|h| {
            let k = normalize_url_key(&h.url).to_ascii_lowercase();
            !keys.iter().any(|target| target == &k)
        });
        let removed = prev.saturating_sub(self.history.len());
        if removed > 0 {
            self.save_history();
        }
        removed
    }

    pub fn remove_searches(&mut self, queries: &[String]) -> usize {
        if queries.is_empty() {
            return 0;
        }
        let prev = self.recent_searches.len();
        self.recent_searches
            .retain(|q| !queries.iter().any(|t| q.eq_ignore_ascii_case(t.trim())));
        let removed = prev.saturating_sub(self.recent_searches.len());
        if removed > 0 {
            self.save_searches();
        }
        removed
    }

    pub fn clear_searches(&mut self) -> bool {
        if self.recent_searches.is_empty() {
            return false;
        }
        self.recent_searches.clear();
        self.save_searches();
        true
    }

    pub fn save_shared_tabs(&self) {
        let slice = &self.shared_tabs[..self.shared_tabs.len().min(30)];
        if let Ok(json) = serde_json::to_string(slice) {
            crate::util::schedule_atomic_write(
                Self::shared_tabs_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn add_shared_tab(
        &mut self,
        url: &str,
        title: &str,
        from_device: &str,
    ) -> Option<SharedTabItem> {
        let trimmed = url.trim();
        if trimmed.is_empty()
            || (!trimmed.starts_with("http://") && !trimmed.starts_with("https://"))
        {
            return None;
        }
        let now = now_unix_secs();
        let clean_title = if title.trim().is_empty() {
            trimmed
        } else {
            title.trim()
        };
        let key = normalize_url_key(trimmed);
        self.shared_tabs
            .retain(|t| !normalize_url_key(&t.url).eq_ignore_ascii_case(key));
        let id = format!("st-{}-{:x}", now, self.shared_tabs.len() + trimmed.len());
        let item = SharedTabItem {
            id,
            url: trimmed.to_string(),
            title: clean_title.chars().take(160).collect(),
            from_device: from_device.trim().chars().take(48).collect(),
            sent_at: now,
        };
        self.shared_tabs.insert(0, item.clone());
        if self.shared_tabs.len() > 30 {
            self.shared_tabs.truncate(30);
        }
        self.save_shared_tabs();
        Some(item)
    }

    pub fn dismiss_shared_tab(&mut self, id: &str) -> bool {
        let prev = self.shared_tabs.len();
        self.shared_tabs.retain(|t| t.id != id);
        if self.shared_tabs.len() != prev {
            self.save_shared_tabs();
            true
        } else {
            false
        }
    }

    /// Merge remote bookmarks into local without discarding local additions.
    /// Returns number of newly added or enriched bookmarks.
    pub fn merge_bookmarks(&mut self, remote: &[BookmarkItem]) -> usize {
        let mut added = 0usize;
        for item in remote {
            let trimmed = item.url.trim();
            if trimmed.is_empty() || !crate::app::security::is_safe_bookmark_url(trimmed) {
                continue;
            }
            let key = normalize_url_key(trimmed);
            if let Some(existing) = self
                .bookmarks
                .iter_mut()
                .find(|b| normalize_url_key(&b.url).eq_ignore_ascii_case(key))
            {
                if existing.folder.is_empty() && !item.folder.trim().is_empty() {
                    existing.folder = sanitize_folder_name(&item.folder);
                    added += 1;
                }
            } else {
                self.bookmarks.push(BookmarkItem {
                    title: if item.title.trim().is_empty() {
                        trimmed.to_string()
                    } else {
                        item.title.trim().to_string()
                    },
                    url: trimmed.to_string(),
                    folder: sanitize_folder_name(&item.folder),
                    tags: sanitize_bookmark_tags(&item.tags),
                });
                added += 1;
            }
        }
        if added > 0 {
            self.save_shortcuts();
        }
        added
    }

    /// Merge remote history items into local history, keeping newest visit timestamp and max visit count.
    pub fn merge_history(&mut self, remote: &[HistoryItem]) -> usize {
        let mut changed = 0usize;
        for item in remote {
            let trimmed = item.url.trim();
            if trimmed.is_empty()
                || (!trimmed.starts_with("http://") && !trimmed.starts_with("https://"))
            {
                continue;
            }
            let key = normalize_url_key(trimmed);
            if let Some(existing) = self
                .history
                .iter_mut()
                .find(|h| normalize_url_key(&h.url).eq_ignore_ascii_case(key))
            {
                if item.visited_at > existing.visited_at {
                    existing.visited_at = item.visited_at;
                    if !item.title.trim().is_empty() {
                        existing.title = item.title.trim().to_string();
                    }
                    changed += 1;
                }
                if item.visits > existing.visits {
                    existing.visits = item.visits;
                    changed += 1;
                }
            } else {
                self.history.push(HistoryItem {
                    title: if item.title.trim().is_empty() {
                        trimmed.to_string()
                    } else {
                        item.title.trim().to_string()
                    },
                    url: trimmed.to_string(),
                    visited_at: item.visited_at,
                    visits: item.visits.max(1),
                });
                changed += 1;
            }
        }
        if changed > 0 {
            self.history.sort_by_key(|a| std::cmp::Reverse(a.visited_at));
            if self.history.len() > 500 {
                self.history.truncate(500);
            }
            self.save_history();
        }
        changed
    }

    /// Merge remote shared tabs into local list. Returns newly discovered tabs from other devices.
    pub fn merge_shared_tabs(
        &mut self,
        remote: &[SharedTabItem],
        local_device: &str,
    ) -> Vec<SharedTabItem> {
        let mut newly_received = Vec::new();
        let mut changed = false;
        for item in remote {
            let trimmed = item.url.trim();
            if trimmed.is_empty()
                || (!trimmed.starts_with("http://") && !trimmed.starts_with("https://"))
            {
                continue;
            }
            let exists = self.shared_tabs.iter().any(|t| {
                t.id == item.id
                    || (normalize_url_key(&t.url).eq_ignore_ascii_case(normalize_url_key(trimmed))
                        && t.sent_at == item.sent_at)
            });
            if !exists {
                self.shared_tabs.push(item.clone());
                changed = true;
                if !item.from_device.eq_ignore_ascii_case(local_device) {
                    newly_received.push(item.clone());
                }
            }
        }
        if changed {
            self.shared_tabs.sort_by_key(|a| std::cmp::Reverse(a.sent_at));
            if self.shared_tabs.len() > 30 {
                self.shared_tabs.truncate(30);
            }
            self.save_shared_tabs();
        }
        newly_received
    }

    pub fn save_notes(&self) {
        let slice = &self.notes[..self.notes.len().min(500)];
        if let Ok(json) = serde_json::to_string(slice) {
            crate::util::schedule_atomic_write(
                Self::notes_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn upsert_note(
        &mut self,
        id: Option<&str>,
        title: &str,
        content: &str,
        site_host: &str,
        site_url: &str,
        tags: &[String],
        pinned: Option<bool>,
    ) -> NoteItem {
        use std::sync::atomic::{AtomicU64, Ordering};
        static NOTE_SEQ: AtomicU64 = AtomicU64::new(1);

        let now = now_unix_secs();
        let clean_title: String = title
            .chars()
            .filter(|c| !c.is_control())
            .collect::<String>()
            .trim()
            .chars()
            .take(160)
            .collect();
        let clean_content: String = content.chars().take(100_000).collect();
        let clean_host: String = site_host
            .trim()
            .to_ascii_lowercase()
            .chars()
            .filter(|c| !c.is_control() && !c.is_whitespace())
            .take(120)
            .collect();
        let clean_url: String = {
            let trimmed = site_url.trim();
            if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
                trimmed
                    .chars()
                    .filter(|c| !c.is_control())
                    .take(2048)
                    .collect()
            } else {
                String::new()
            }
        };
        let clean_tags = sanitize_bookmark_tags(tags);
        let req_id = id.map(str::trim).filter(|s| !s.is_empty());

        let result = if let Some(target_id) = req_id.and_then(|rid| {
            self.notes
                .iter_mut()
                .find(|n| n.id == rid)
        }) {
            target_id.title = clean_title;
            target_id.content = clean_content;
            target_id.site_host = clean_host;
            target_id.site_url = clean_url;
            target_id.tags = clean_tags;
            if let Some(p) = pinned {
                target_id.pinned = p;
            }
            target_id.updated_at = now;
            target_id.clone()
        } else {
            let seq = NOTE_SEQ.fetch_add(1, Ordering::Relaxed);
            let new_id = req_id
                .map(|s| s.chars().filter(|c| !c.is_control()).take(64).collect())
                .unwrap_or_else(|| format!("note-{}-{:x}", now, seq));
            let item = NoteItem {
                id: new_id,
                title: clean_title,
                content: clean_content,
                site_host: clean_host,
                site_url: clean_url,
                tags: clean_tags,
                pinned: pinned.unwrap_or(false),
                created_at: now,
                updated_at: now,
            };
            self.notes.insert(0, item.clone());
            item
        };

        self.notes.sort_by(|a, b| {
            b.pinned
                .cmp(&a.pinned)
                .then_with(|| b.updated_at.cmp(&a.updated_at))
        });
        if self.notes.len() > 500 {
            self.notes.truncate(500);
        }
        self.save_notes();
        result
    }

    pub fn delete_note(&mut self, id: &str) -> bool {
        let needle = id.trim();
        if needle.is_empty() {
            return false;
        }
        let before = self.notes.len();
        self.notes.retain(|n| n.id != needle);
        if self.notes.len() != before {
            self.save_notes();
            return true;
        }
        false
    }

    pub fn toggle_pin_note(&mut self, id: &str, explicit: Option<bool>) -> Option<bool> {
        let needle = id.trim();
        if needle.is_empty() {
            return None;
        }
        let item = self.notes.iter_mut().find(|n| n.id == needle)?;
        let next = explicit.unwrap_or(!item.pinned);
        item.pinned = next;
        item.updated_at = now_unix_secs();
        self.notes.sort_by(|a, b| {
            b.pinned
                .cmp(&a.pinned)
                .then_with(|| b.updated_at.cmp(&a.updated_at))
        });
        self.save_notes();
        Some(next)
    }

    pub fn save_reading_list(&self) {
        let slice = &self.reading_list[..self.reading_list.len().min(300)];
        if let Ok(json) = serde_json::to_string(slice) {
            crate::util::schedule_atomic_write(
                Self::reading_list_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn save_web_apps(&self) {
        let slice = &self.web_apps[..self.web_apps.len().min(120)];
        if let Ok(json) = serde_json::to_string_pretty(slice) {
            crate::util::schedule_atomic_write(
                Self::web_apps_path(),
                json.into_bytes(),
                std::time::Duration::ZERO,
            );
            #[cfg(test)]
            crate::util::flush_pending_writes();
        }
    }

    pub fn find_web_app(&self, id: &str) -> Option<WebAppItem> {
        self.web_apps.iter().find(|a| a.id == id).cloned()
    }

    pub fn upsert_web_app(
        &mut self,
        name: &str,
        url: &str,
        icon_path: String,
    ) -> Option<(WebAppItem, Option<String>)> {
        let trimmed = url.trim();
        let lower = trimmed.to_ascii_lowercase();
        let scheme_len = if lower.starts_with("https://") {
            8
        } else if lower.starts_with("http://") {
            7
        } else {
            return None;
        };
        let rest = &trimmed[scheme_len..];
        let auth_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
        let auth = &rest[..auth_end];
        if auth.is_empty() {
            return None;
        }
        let origin = format!("{}{}", &lower[..scheme_len], auth.to_ascii_lowercase());
        let clean_name: String = {
            let s: String = name
                .trim()
                .chars()
                .filter(|c| !c.is_control())
                .take(64)
                .collect();
            if s.is_empty() {
                auth.split(':').next().unwrap_or("Web App").to_string()
            } else {
                s
            }
        };
        let slug_base: String = auth
            .to_ascii_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
            .collect::<String>()
            .trim_matches('-')
            .chars()
            .take(48)
            .collect();
        let id = if slug_base.is_empty() {
            format!("app-{:x}", crate::util::fnv1a_hash64(origin.as_bytes()))
        } else {
            slug_base
        };

        let now = now_unix_secs();
        if let Some(pos) = self
            .web_apps
            .iter()
            .position(|a| a.id == id || a.origin.eq_ignore_ascii_case(&origin))
        {
            let mut existing = self.web_apps.remove(pos);
            let prev_name = if existing.name != clean_name {
                Some(existing.name.clone())
            } else {
                None
            };
            existing.name = clean_name;
            existing.url = trimmed.to_string();
            existing.origin = origin;
            if !icon_path.is_empty() {
                existing.icon_path = icon_path;
            }
            self.web_apps.insert(0, existing.clone());
            self.save_web_apps();
            return Some((existing, prev_name));
        }

        let item = WebAppItem {
            id,
            name: clean_name,
            url: trimmed.to_string(),
            origin,
            icon_path,
            created_at: now,
        };
        self.web_apps.insert(0, item.clone());
        if self.web_apps.len() > 120 {
            self.web_apps.truncate(120);
        }
        self.save_web_apps();
        Some((item, None))
    }

    pub fn remove_web_app(&mut self, id: &str) -> Option<WebAppItem> {
        let pos = self.web_apps.iter().position(|a| a.id == id)?;
        let removed = self.web_apps.remove(pos);
        self.save_web_apps();
        Some(removed)
    }

    pub fn add_reading_item(&mut self, title: &str, url: &str) -> Option<ReadingListItem> {
        let trimmed = url.trim();
        if trimmed.is_empty()
            || (!trimmed.starts_with("http://") && !trimmed.starts_with("https://"))
        {
            return None;
        }
        let now = now_unix_secs();
        let clean_title: String = if title.trim().is_empty() {
            trimmed.chars().take(160).collect()
        } else {
            title.trim().chars().take(160).collect()
        };
        let key = normalize_url_key(trimmed);
        if let Some(pos) = self
            .reading_list
            .iter()
            .position(|r| normalize_url_key(&r.url).eq_ignore_ascii_case(key))
        {
            let mut existing = self.reading_list.remove(pos);
            existing.title = clean_title;
            existing.url = trimmed.to_string();
            existing.added_at = now;
            existing.read = false;
            self.reading_list.insert(0, existing.clone());
            self.save_reading_list();
            return Some(existing);
        }
        let id = format!("rl-{}-{:x}", now, self.reading_list.len() + trimmed.len());
        let item = ReadingListItem {
            id,
            url: trimmed.to_string(),
            title: clean_title,
            added_at: now,
            read: false,
        };
        self.reading_list.insert(0, item.clone());
        if self.reading_list.len() > 300 {
            self.reading_list.truncate(300);
        }
        self.save_reading_list();
        Some(item)
    }

    pub fn toggle_reading_read(&mut self, id_or_url: &str, explicit_read: Option<bool>) -> Option<bool> {
        let trimmed = id_or_url.trim();
        let key = normalize_url_key(trimmed);
        let item = self.reading_list.iter_mut().find(|r| {
            r.id == trimmed || normalize_url_key(&r.url).eq_ignore_ascii_case(key)
        })?;
        item.read = explicit_read.unwrap_or(!item.read);
        let next = item.read;
        self.save_reading_list();
        Some(next)
    }

    pub fn remove_reading_item(&mut self, id_or_url: &str) -> bool {
        let trimmed = id_or_url.trim();
        let key = normalize_url_key(trimmed);
        let prev = self.reading_list.len();
        self.reading_list.retain(|r| {
            r.id != trimmed && !normalize_url_key(&r.url).eq_ignore_ascii_case(key)
        });
        if self.reading_list.len() != prev {
            self.save_reading_list();
            true
        } else {
            false
        }
    }

    pub fn clear_read_reading_items(&mut self) -> usize {
        let prev = self.reading_list.len();
        self.reading_list.retain(|r| !r.read);
        let removed = prev.saturating_sub(self.reading_list.len());
        if removed > 0 {
            self.save_reading_list();
        }
        removed
    }

    /// Merge remote reading list items into local list (newer timestamp wins on status/title).
    pub fn merge_reading_list(&mut self, remote: &[ReadingListItem]) -> usize {
        let mut changed = 0usize;
        for item in remote {
            let trimmed = item.url.trim();
            if trimmed.is_empty()
                || (!trimmed.starts_with("http://") && !trimmed.starts_with("https://"))
            {
                continue;
            }
            let key = normalize_url_key(trimmed);
            if let Some(existing) = self
                .reading_list
                .iter_mut()
                .find(|r| normalize_url_key(&r.url).eq_ignore_ascii_case(key))
            {
                if item.added_at > existing.added_at {
                    existing.added_at = item.added_at;
                    existing.read = item.read;
                    if !item.title.trim().is_empty() {
                        existing.title = item.title.trim().chars().take(160).collect();
                    }
                    changed += 1;
                } else if item.read && !existing.read {
                    existing.read = true;
                    changed += 1;
                }
            } else {
                self.reading_list.push(ReadingListItem {
                    id: if item.id.trim().is_empty() {
                        format!("rl-{}-{:x}", item.added_at, trimmed.len())
                    } else {
                        item.id.clone()
                    },
                    url: trimmed.to_string(),
                    title: if item.title.trim().is_empty() {
                        trimmed.chars().take(160).collect()
                    } else {
                        item.title.trim().chars().take(160).collect()
                    },
                    added_at: item.added_at,
                    read: item.read,
                });
                changed += 1;
            }
        }
        if changed > 0 {
            self.reading_list.sort_by_key(|a| std::cmp::Reverse(a.added_at));
            if self.reading_list.len() > 300 {
                self.reading_list.truncate(300);
            }
            self.save_reading_list();
        }
        changed
    }

    /// Merge remote notes into local list (newer `updated_at` wins per note ID).
    pub fn merge_notes(&mut self, remote: &[NoteItem]) -> usize {
        let mut changed = 0usize;
        for item in remote {
            let rid = item.id.trim();
            if rid.is_empty()
                || (item.title.trim().is_empty() && item.content.trim().is_empty())
            {
                continue;
            }
            let clean_title: String = item
                .title
                .chars()
                .filter(|c| !c.is_control())
                .collect::<String>()
                .trim()
                .chars()
                .take(160)
                .collect();
            let clean_content: String = item.content.chars().take(100_000).collect();
            let clean_host: String = item
                .site_host
                .trim()
                .to_ascii_lowercase()
                .chars()
                .filter(|c| !c.is_control() && !c.is_whitespace())
                .take(120)
                .collect();
            let clean_url: String = {
                let trimmed = item.site_url.trim();
                if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
                    trimmed
                        .chars()
                        .filter(|c| !c.is_control())
                        .take(2048)
                        .collect()
                } else {
                    String::new()
                }
            };
            let clean_tags = sanitize_bookmark_tags(&item.tags);
            if let Some(existing) = self.notes.iter_mut().find(|n| n.id == rid) {
                if item.updated_at > existing.updated_at {
                    existing.title = clean_title;
                    existing.content = clean_content;
                    existing.site_host = clean_host;
                    existing.site_url = clean_url;
                    existing.tags = clean_tags;
                    existing.pinned = item.pinned;
                    existing.updated_at = item.updated_at;
                    changed += 1;
                }
            } else {
                self.notes.push(NoteItem {
                    id: rid.chars().filter(|c| !c.is_control()).take(64).collect(),
                    title: clean_title,
                    content: clean_content,
                    site_host: clean_host,
                    site_url: clean_url,
                    tags: clean_tags,
                    pinned: item.pinned,
                    created_at: item.created_at,
                    updated_at: item.updated_at,
                });
                changed += 1;
            }
        }
        if changed > 0 {
            self.notes.sort_by(|a, b| {
                b.pinned
                    .cmp(&a.pinned)
                    .then_with(|| b.updated_at.cmp(&a.updated_at))
            });
            if self.notes.len() > 500 {
                self.notes.truncate(500);
            }
            self.save_notes();
        }
        changed
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn record_visit_deduplicates_rapid_spa_title_updates() {
        crate::util::isolate_data_dir();
        let mut ud = UserData {
            bookmarks: Vec::new(),
            history: Vec::new(),
            recent_searches: Vec::new(),
            shared_tabs: Vec::new(),
            reading_list: Vec::new(),
            notes: Vec::new(),
            web_apps: Vec::new(),
        };
        assert!(ud.record_visit("Video A", "https://example.com/watch?v=1"));
        assert_eq!(ud.history.len(), 1);
        assert_eq!(ud.history[0].visits, 1);

        // Identical rapid callback: skipped without disk write or visit inflation.
        assert!(!ud.record_visit("Video A", "https://example.com/watch?v=1"));
        assert_eq!(ud.history[0].visits, 1);

        // Dynamic title update on the same URL within 30s: updates title, keeps visits = 1.
        assert!(ud.record_visit("(1) Video A", "https://example.com/watch?v=1"));
        assert_eq!(ud.history[0].title, "(1) Video A");
        assert_eq!(ud.history[0].visits, 1);

        // Internal pages are never recorded.
        assert!(!ud.record_visit("Settings", "fynexo://settings"));
        assert_eq!(ud.history.len(), 1);

        // Single-item deletion respects URL normalization.
        assert!(ud.remove_history_item("https://example.com/watch?v=1"));
        assert!(ud.history.is_empty());
        assert!(!ud.remove_history_item("https://example.com/watch?v=1"));

        // Recent search deduplication, URL filtering, removal, and clearing.
        assert!(ud.record_search("azur promilia taiwan"));
        assert!(ud.record_search("rust async"));
        assert!(!ud.record_search("https://example.com"));
        assert!(!ud.record_search(">settings"));
        assert!(ud.record_search("Azur Promilia Taiwan"));
        assert_eq!(ud.recent_searches, vec!["Azur Promilia Taiwan", "rust async"]);
        assert!(ud.remove_search("azur promilia taiwan"));
        assert_eq!(ud.recent_searches, vec!["rust async"]);
        ud.clear_history();
        assert!(ud.recent_searches.is_empty());
    }

    #[test]
    fn parse_shortcuts_flexible_supports_chrome_bookmarks_html() {
        let html = r#"<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<DL><p>
    <DT><H3>Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://github.com/rust-lang/rust?a=1&amp;b=2" ADD_DATE="1700000000">Rust &amp; Friends</A>
        <DT><H3>Dev</H3>
        <DL><p>
            <DT><A HREF="https://docs.rs/">docs.rs</A>
            <DT><H3>Cloud</H3>
            <DL><p>
                <DT><A HREF="https://dash.cloudflare.com/">Cloudflare</A>
            </DL><p>
        </DL><p>
        <DT><A HREF="javascript:alert(1)">Bad XSS</A>
    </DL><p>
</DL><p>"#;
        let parsed = parse_shortcuts_flexible(html).expect("parse html bookmarks");
        assert_eq!(parsed.len(), 3);
        assert_eq!(parsed[0].title, "Rust & Friends");
        assert_eq!(parsed[0].url, "https://github.com/rust-lang/rust?a=1&b=2");
        assert_eq!(parsed[0].folder, "");
        assert_eq!(parsed[1].url, "https://docs.rs/");
        assert_eq!(parsed[1].folder, "Dev");
        assert_eq!(parsed[2].url, "https://dash.cloudflare.com/");
        assert_eq!(parsed[2].folder, "Dev / Cloud");
    }

    #[test]
    fn reading_list_crud_and_merge_and_history_purge_work() {
        crate::util::isolate_data_dir();
        let mut ud = UserData::default();
        let added = ud
            .add_reading_item("Rust Book", "https://doc.rust-lang.org/book/")
            .expect("added");
        assert!(!added.read);
        assert_eq!(ud.reading_list.len(), 1);
        assert_eq!(ud.toggle_reading_read(&added.id, None), Some(true));
        assert!(ud.reading_list[0].read);

        let remote = vec![
            ReadingListItem {
                id: "rl-remote-1".to_string(),
                url: "https://tokio.rs/tokio/tutorial".to_string(),
                title: "Tokio Tutorial".to_string(),
                added_at: added.added_at + 10,
                read: false,
            },
            ReadingListItem {
                id: "rl-remote-dup".to_string(),
                url: "https://doc.rust-lang.org/book/".to_string(),
                title: "Rust Book".to_string(),
                added_at: added.added_at.saturating_sub(5),
                read: false,
            },
        ];
        assert_eq!(ud.merge_reading_list(&remote), 1);
        assert_eq!(ud.reading_list.len(), 2);
        assert_eq!(ud.clear_read_reading_items(), 1);
        assert_eq!(ud.reading_list.len(), 1);
        assert!(ud.remove_reading_item("https://tokio.rs/tokio/tutorial"));
        assert!(ud.reading_list.is_empty());

        // Verify purge_filtered_history cleans adult & private domains while preserving normal sites
        ud.record_visit("GitHub", "https://github.com/horizoralabs/fynexo");
        ud.record_visit("Adult Site", "https://www.pornhub.com/video");
        ud.record_visit("Private Forum", "https://secret.example.org/post");
        ud.record_search("rust serde");
        ud.record_search("pornhub hd");
        let cfg = super::super::app::AppConfig {
            private_history_domains: vec!["secret.example.org".to_string()],
            ..Default::default()
        };
        let purged = ud.purge_filtered_history(&cfg);
        assert_eq!(purged, 3);
        assert_eq!(ud.history.len(), 1);
        assert_eq!(ud.history[0].url, "https://github.com/horizoralabs/fynexo");
        assert_eq!(ud.recent_searches, vec!["rust serde"]);

        // Internal pages report Unsupported instead of Removed
        assert_eq!(
            ud.toggle_bookmark("Settings", "fynexo://settings"),
            BookmarkToggleResult::Unsupported
        );
        assert_eq!(
            ud.toggle_bookmark("Example", "https://example.org/docs"),
            BookmarkToggleResult::Added
        );
        assert_eq!(
            ud.toggle_bookmark("Example", "https://example.org/docs"),
            BookmarkToggleResult::Removed
        );
    }
}
