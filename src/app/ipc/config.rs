use crate::adblock;
#[cfg(target_os = "windows")]
use crate::config::data_dir;
use crate::config::{
    create_profile, delete_profile, delete_theme_preset, launch_profile_process, load_all_themes,
    load_profiles, save_theme_preset, themes_stamp, AppConfig, BookmarkToggleResult,
    ComponentStyles, KeybindsConfig, SetupBundle, SitePermissionsStore, SiteRule, SiteRulesStore,
    ThemePreset, UserData,
};
use crate::util::LockExt;

use super::super::events::UserEvent;
use super::super::security;
use super::super::url::normalize_logical_url;
use super::{export_json_with_toast, is_zh_cfg, is_zh_lang, IpcCtx};

pub(super) fn try_handle(cmd: &str, val: &serde_json::Value, ctx: &IpcCtx<'_>) -> bool {
    let IpcCtx {
        source_win_id,
        source_tab_id: _,
        origin: _,
        app_state,
        tab_manager,
        proxy,
    } = *ctx;
    match cmd {
        "TOGGLE_BOOKMARK" => {
            if let Some(raw_url) = val["url"].as_str() {
                let norm_url = normalize_logical_url(raw_url);
                if !security::is_safe_bookmark_url(&norm_url) {
                    return true;
                }
                let title = val["title"].as_str().unwrap_or(&norm_url);
                let folder = val["folder"].as_str().unwrap_or("");
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                let outcome = locked
                    .userdata
                    .toggle_bookmark_in_folder(title, &norm_url, folder);
                match outcome {
                    BookmarkToggleResult::Added => {
                        locked.shortcuts_mtime = UserData::shortcuts_mtime();
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已添加书签".to_string()
                        } else {
                            "Bookmark added".to_string()
                        }));
                    }
                    BookmarkToggleResult::Removed => {
                        locked.shortcuts_mtime = UserData::shortcuts_mtime();
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已移除书签".to_string()
                        } else {
                            "Bookmark removed".to_string()
                        }));
                    }
                    BookmarkToggleResult::Unsupported => {
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "无法收藏内部页面".to_string()
                        } else {
                            "Cannot bookmark internal pages".to_string()
                        }));
                    }
                }
            }
        }
        "ADD_BOOKMARK" => {
            if let Some(raw_url) = val["url"].as_str() {
                let norm_url = normalize_logical_url(raw_url);
                if !security::is_safe_bookmark_url(&norm_url) {
                    return true;
                }
                let title = val["title"].as_str().unwrap_or("");
                let folder = val["folder"].as_str().unwrap_or("");
                let silent = val["silent"].as_bool().unwrap_or(false);
                let tags: Vec<String> = val["tags"]
                    .as_array()
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|v| v.as_str().map(|s| s.to_string()))
                            .take(16)
                            .collect()
                    })
                    .unwrap_or_default();
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                if locked
                    .userdata
                    .add_bookmark_in_folder(title, &norm_url, folder, &tags)
                {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    if !silent {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已添加书签".to_string()
                        } else {
                            "Bookmark added".to_string()
                        }));
                    }
                }
            }
        }
        "SET_BOOKMARK_FOLDER" => {
            if let Some(raw_url) = val["url"].as_str() {
                let folder = val["folder"].as_str().unwrap_or("");
                let mut locked = app_state.lock_safe();
                if locked.userdata.set_bookmark_folder(raw_url, folder) {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "EDIT_BOOKMARK" => {
            if let (Some(orig_url), Some(new_url)) =
                (val["orig_url"].as_str(), val["url"].as_str())
            {
                let norm_new = normalize_logical_url(new_url);
                if !security::is_safe_bookmark_url(&norm_new) {
                    return true;
                }
                let title = val["title"].as_str().unwrap_or("");
                let folder = val["folder"].as_str().unwrap_or("");
                let silent = val["silent"].as_bool().unwrap_or(false);
                let tags_opt: Option<Vec<String>> = val.get("tags").and_then(|v| {
                    v.as_array().map(|arr| {
                        arr.iter()
                            .filter_map(|x| x.as_str().map(|s| s.to_string()))
                            .take(16)
                            .collect()
                    })
                });
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                if locked.userdata.edit_bookmark(
                    orig_url,
                    title,
                    &norm_new,
                    folder,
                    tags_opt.as_deref(),
                ) {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    if !silent {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已更新书签".to_string()
                        } else {
                            "Bookmark updated".to_string()
                        }));
                    }
                }
            }
        }
        "REMOVE_BOOKMARK" => {
            if let Some(raw_url) = val["url"].as_str() {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                if locked.userdata.remove_bookmark(raw_url) {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已移除书签".to_string()
                    } else {
                        "Bookmark removed".to_string()
                    }));
                }
            }
        }
        "REMOVE_BOOKMARKS_BATCH" => {
            if let Some(arr) = val["urls"].as_array() {
                let urls: Vec<String> = arr
                    .iter()
                    .filter_map(|v| v.as_str().map(|s| s.to_string()))
                    .take(500)
                    .collect();
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                let removed = locked.userdata.remove_bookmarks_batch(&urls);
                if removed > 0 {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已移除 {} 个失效书签", removed)
                    } else {
                        format!("Removed {} broken bookmarks", removed)
                    }));
                }
            }
        }
        "DEDUPLICATE_BOOKMARKS" => {
            let mut locked = app_state.lock_safe();
            let zh = is_zh_lang(&locked.config.language);
            let removed = locked.userdata.deduplicate_bookmarks();
            if removed > 0 {
                locked.shortcuts_mtime = UserData::shortcuts_mtime();
                drop(locked);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已清理 {} 个重复书签", removed)
                } else {
                    format!("Removed {} duplicate bookmarks", removed)
                }));
            } else {
                drop(locked);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "没有发现重复书签".to_string()
                } else {
                    "No duplicate bookmarks found".to_string()
                }));
            }
        }
        "DEDUPLICATE_HISTORY" => {
            let mut locked = app_state.lock_safe();
            let zh = is_zh_lang(&locked.config.language);
            let removed = locked.userdata.deduplicate_history();
            if removed > 0 {
                drop(locked);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已合并 {} 条重复历史记录", removed)
                } else {
                    format!("Merged {} duplicate history entries", removed)
                }));
            } else {
                drop(locked);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "没有发现重复历史记录".to_string()
                } else {
                    "No duplicate history entries found".to_string()
                }));
            }
        }
        "CHECK_BOOKMARKS_HEALTH" => {
            let _ = proxy.send_event(UserEvent::CheckBookmarksHealth {
                win_id: source_win_id,
            });
        }
        "REORDER_BOOKMARK" => {
            if let (Some(from_url), Some(to_url)) =
                (val["from_url"].as_str(), val["to_url"].as_str())
            {
                let pos = val["position"].as_str();
                let mut locked = app_state.lock_safe();
                let changed = match pos {
                    Some("before") => locked
                        .userdata
                        .reorder_bookmark_relative(from_url, to_url, false),
                    Some("after") => locked
                        .userdata
                        .reorder_bookmark_relative(from_url, to_url, true),
                    _ => locked.userdata.reorder_bookmark(from_url, to_url),
                };
                if changed {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "GROUP_BOOKMARKS" => {
            let folder = val["folder"].as_str().unwrap_or("").trim();
            let urls: Vec<String> = val["urls"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|v| v.as_str().map(|s| s.to_string()))
                        .collect()
                })
                .unwrap_or_default();
            if !folder.is_empty() && !urls.is_empty() {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                if locked.userdata.group_bookmarks_into_folder(&urls, folder) {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已创建分组「{}」", folder)
                    } else {
                        format!("Created folder \"{}\"", folder)
                    }));
                }
            }
        }
        "RENAME_BOOKMARK_FOLDER" => {
            let old_name = val["old_name"].as_str().unwrap_or("").trim();
            let new_name = val["new_name"].as_str().unwrap_or("").trim();
            if !old_name.is_empty() {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                if locked.userdata.rename_bookmark_folder(old_name, new_name) {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if new_name.is_empty() {
                        if zh {
                            format!("已解散分组「{}」", old_name)
                        } else {
                            format!("Ungrouped folder \"{}\"", old_name)
                        }
                    } else if zh {
                        format!("已重命名为「{}」", new_name)
                    } else {
                        format!("Renamed folder to \"{}\"", new_name)
                    }));
                }
            }
        }
        "DELETE_BOOKMARK_FOLDER" => {
            let folder = val["folder"].as_str().unwrap_or("").trim();
            if !folder.is_empty() {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                let removed = locked.userdata.delete_bookmark_folder(folder);
                if removed > 0 {
                    locked.shortcuts_mtime = UserData::shortcuts_mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已删除分组「{}」（{} 个书签）", folder, removed)
                    } else {
                        format!("Deleted folder \"{}\" ({} bookmarks)", folder, removed)
                    }));
                }
            }
        }
        "ADD_READING_LIST" => {
            let raw_url = val["url"].as_str().unwrap_or("").trim().to_string();
            let raw_title = val["title"].as_str().unwrap_or("").trim().to_string();
            let (target_url, target_title) = if !raw_url.is_empty() {
                (normalize_logical_url(&raw_url), raw_title)
            } else {
                let tm = tab_manager.lock_safe();
                tm.tabs
                    .iter()
                    .find(|t| t.id == tm.active_id)
                    .map(|t| (normalize_logical_url(&t.url), t.title.clone()))
                    .unwrap_or_default()
            };
            if !security::is_safe_external_http_url(&target_url) {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "仅支持将普通网页加入稍后阅读".to_string()
                } else {
                    "Only http/https pages can be saved to Reading List".to_string()
                }));
                return true;
            }
            let (added, zh) = {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                let ok = locked
                    .userdata
                    .add_reading_item(&target_title, &target_url)
                    .is_some();
                if ok {
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                }
                (ok, zh)
            };
            if added {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已加入稍后阅读".to_string()
                } else {
                    "Added to Reading List".to_string()
                }));
            }
        }
        "TOGGLE_READING_LIST_READ" => {
            let id_or_url = val["id"]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| val["url"].as_str())
                .unwrap_or("");
            if !id_or_url.trim().is_empty() {
                let explicit = val.get("read").and_then(|v| v.as_bool());
                let changed = {
                    let mut locked = app_state.lock_safe();
                    let r = locked.userdata.toggle_reading_read(id_or_url, explicit);
                    if r.is_some() {
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    r.is_some()
                };
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "REMOVE_READING_LIST" => {
            let id_or_url = val["id"]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| val["url"].as_str())
                .unwrap_or("");
            if !id_or_url.trim().is_empty() {
                let (removed, zh) = {
                    let mut locked = app_state.lock_safe();
                    let zh = is_zh_lang(&locked.config.language);
                    let r = locked.userdata.remove_reading_item(id_or_url);
                    if r {
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    (r, zh)
                };
                if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已从稍后阅读移除".to_string()
                    } else {
                        "Removed from Reading List".to_string()
                    }));
                }
            }
        }
        "UPSERT_NOTE" => {
            let id = val["id"].as_str().map(str::trim).filter(|s| !s.is_empty());
            let title = val["title"].as_str().unwrap_or("");
            let content = val["content"].as_str().unwrap_or("");
            let site_host = val["site_host"].as_str().unwrap_or("");
            let site_url = val["site_url"].as_str().unwrap_or("");
            let tags: Vec<String> = val
                .get("tags")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| x.as_str().map(str::to_string))
                        .collect()
                })
                .unwrap_or_default();
            let pinned = val.get("pinned").and_then(|v| v.as_bool());
            {
                let mut locked = app_state.lock_safe();
                locked.userdata.upsert_note(
                    id,
                    title,
                    content,
                    site_host,
                    site_url,
                    &tags,
                    pinned,
                );
                locked.sync_dirty_since = Some(std::time::Instant::now());
            }
            let _ = proxy.send_event(UserEvent::SyncConfig);
        }
        "DELETE_NOTE" => {
            let id = val["id"].as_str().unwrap_or("");
            if !id.trim().is_empty() {
                let (removed, zh) = {
                    let mut locked = app_state.lock_safe();
                    let zh = is_zh_lang(&locked.config.language);
                    let r = locked.userdata.delete_note(id);
                    if r {
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    (r, zh)
                };
                if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let silent = val["silent"].as_bool().unwrap_or(false);
                    if !silent {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已删除笔记".to_string()
                        } else {
                            "Note deleted".to_string()
                        }));
                    }
                }
            }
        }
        "TOGGLE_PIN_NOTE" => {
            let id = val["id"].as_str().unwrap_or("");
            if !id.trim().is_empty() {
                let explicit = val.get("pinned").and_then(|v| v.as_bool());
                let changed = {
                    let mut locked = app_state.lock_safe();
                    let c = locked.userdata.toggle_pin_note(id, explicit).is_some();
                    if c {
                        locked.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    c
                };
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "SYNC_SYSTEM_THEME" => {
            #[cfg(not(target_os = "windows"))]
            if let Some(dark) = val["dark"].as_bool() {
                if super::super::os_integration::set_system_dark_mode(dark) {
                    let needs_sync = {
                        let locked = app_state.lock_safe();
                        locked
                            .config
                            .theme_schedule_mode
                            .eq_ignore_ascii_case("system")
                    };
                    if needs_sync {
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                    }
                }
            }
        }
        "CLEAR_READ_READING_LIST" => {
            let (removed, zh) = {
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                let n = locked.userdata.clear_read_reading_items();
                if n > 0 {
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                }
                (n, zh)
            };
            if removed > 0 {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已清理 {} 条已读文章", removed)
                } else {
                    format!("Cleared {} read item(s)", removed)
                }));
            }
        }
        "ANDROID_CLOUD_SYNC_CALLBACK" => {
            let raw_action = val["action"].as_str().unwrap_or("push");
            let (silent, action_str) = match raw_action.strip_prefix("silent_") {
                Some(rest) => (true, rest),
                None => (false, raw_action),
            };
            let action = action_str.to_string();
            let provider = val["provider"].as_str().unwrap_or("webdav").to_string();
            let status = val["status"].as_u64().unwrap_or(0);
            let body = val["body"].as_str().unwrap_or("");
            let err_str = val["error"].as_str().unwrap_or("");
            let zh = is_zh_cfg(app_state);
            let is_pull = action == "pull" || action == "two_way_pull";
            if !err_str.is_empty() || !(200..300).contains(&status) {
                let detail = if !err_str.is_empty() {
                    err_str.to_string()
                } else {
                    format!("HTTP {}", status)
                };
                let _ = proxy.send_event(UserEvent::CloudSyncResult {
                    action: action.clone(),
                    ok: false,
                    silent,
                    message: if zh {
                        format!(
                            "云端{}失败：{}",
                            if is_pull { "拉取" } else { "上传" },
                            detail
                        )
                    } else {
                        format!("Cloud {} failed: {}", action, detail)
                    },
                    pulled_bundle: None,
                    decrypted_vault: None,
                });
            } else if is_pull {
                match super::super::sync::parse_pulled_bundle_response(&provider, body) {
                    Ok(bundle) => {
                        let _ = proxy.send_event(UserEvent::CloudSyncResult {
                            action,
                            ok: true,
                            silent,
                            message: if zh {
                                format!("已从云端拉取并合并 {} 条书签与配置", bundle.bookmarks.len())
                            } else {
                                format!("Pulled & merged {} bookmarks & settings from cloud", bundle.bookmarks.len())
                            },
                            pulled_bundle: Some(Box::new(bundle)),
                            decrypted_vault: None,
                        });
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::CloudSyncResult {
                            action,
                            ok: false,
                            silent,
                            message: if zh {
                                format!("云端拉取解析失败：{}", e)
                            } else {
                                format!("Cloud pull parse failed: {}", e)
                            },
                            pulled_bundle: None,
                            decrypted_vault: None,
                        });
                    }
                }
            } else {
                if provider == "gist" && !body.is_empty() {
                    if let Ok(v) = serde_json::from_str::<serde_json::Value>(body) {
                        if let Some(gid) = v["id"].as_str() {
                            let mut locked = app_state.lock_safe();
                            if locked.config.sync_url.trim().is_empty() {
                                locked.config.sync_url = gid.to_string();
                                locked.config.save();
                                locked.config_mtime = AppConfig::mtime();
                            }
                        }
                    }
                }
                let _ = proxy.send_event(UserEvent::CloudSyncResult {
                    action,
                    ok: true,
                    silent,
                    message: if zh {
                        "云端同步上传成功".to_string()
                    } else {
                        "Cloud sync upload complete".to_string()
                    },
                    pulled_bundle: None,
                    decrypted_vault: None,
                });
            }
        }
        "IMPORT_SHORTCUTS_JSON" => {
            if let Some(raw_json) = val["json"].as_str() {
                let merge = val["merge"].as_bool().unwrap_or(true);
                let mut locked = app_state.lock_safe();
                let zh = is_zh_lang(&locked.config.language);
                match locked.userdata.import_shortcuts(raw_json, merge) {
                    Ok(count) => {
                        locked.shortcuts_mtime = UserData::shortcuts_mtime();
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("已导入 {} 个快捷方式", count)
                        } else {
                            format!("Imported {} shortcuts", count)
                        }));
                    }
                    Err(err) => {
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("导入失败：{}", err)
                        } else {
                            err
                        }));
                    }
                }
            }
        }
        "EXPORT_SHORTCUTS" => {
            let (json, zh) = {
                let st = app_state.lock_safe();
                (
                    st.userdata.shortcuts_json_pretty(),
                    is_zh_lang(&st.config.language),
                )
            };
            export_json_with_toast(
                proxy,
                "fynexo_shortcuts.json",
                &json,
                if zh { "已导出" } else { "Exported" },
                zh,
            );
        }
        "RESET_SHORTCUTS" => {
            let mut locked = app_state.lock_safe();
            let zh = is_zh_lang(&locked.config.language);
            locked.userdata.reset_shortcuts();
            locked.shortcuts_mtime = UserData::shortcuts_mtime();
            drop(locked);
            let _ = proxy.send_event(UserEvent::SyncConfig);
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "快捷方式已恢复默认".to_string()
            } else {
                "Shortcuts reset to defaults".to_string()
            }));
        }
        "IMPORT_THEME_JSON" => {
            if let Some(raw_json) = val["json"].as_str() {
                let zh = is_zh_cfg(app_state);
                let fname = val["filename"].as_str().unwrap_or("custom.json");
                let stem = std::path::Path::new(fname)
                    .file_stem()
                    .and_then(|s| s.to_str());
                match ThemePreset::parse_flexible(raw_json, stem) {
                    Ok(mut preset) => {
                        preset.builtin = false;
                        match save_theme_preset(&preset) {
                            Ok(saved_id) => {
                                let theme_name = preset.name.clone();
                                let mut locked = app_state.lock_safe();
                                locked.config.theme = saved_id;
                                locked.config.theme_schedule_mode = "manual".to_string();
                                locked.config.save();
                                locked.config_mtime = AppConfig::mtime();
                                let mut styles_changed = false;
                                if locked.styles.colors.use_custom_colors {
                                    locked.styles.colors.use_custom_colors = false;
                                    styles_changed = true;
                                }
                                if let Some(ref bundle) = preset.styles {
                                    bundle.apply_to(&mut locked.styles);
                                    styles_changed = true;
                                }
                                if styles_changed {
                                    locked.styles.save();
                                    locked.styles_mtime = ComponentStyles::mtime();
                                }
                                locked.themes = load_all_themes();
                                locked.themes_stamp = themes_stamp();
                                drop(locked);
                                let _ = proxy.send_event(UserEvent::SyncConfig);
                                let _ = proxy.send_event(UserEvent::Toast(if zh {
                                    format!("已导入主题「{}」", theme_name)
                                } else {
                                    format!("Imported theme '{}'", theme_name)
                                }));
                            }
                            Err(err) => {
                                let _ = proxy.send_event(UserEvent::Toast(if zh {
                                    format!("保存主题失败：{}", err)
                                } else {
                                    format!("Failed to save theme: {}", err)
                                }));
                            }
                        }
                    }
                    Err(err) => {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("导入主题失败：{}", err)
                        } else {
                            err
                        }));
                    }
                }
            }
        }
        "DELETE_THEME" => {
            if let Some(id) = val["id"].as_str() {
                if delete_theme_preset(id) {
                    let mut locked = app_state.lock_safe();
                    let zh = is_zh_lang(&locked.config.language);
                    if locked.config.theme.eq_ignore_ascii_case(id) {
                        locked.config.theme = "dark".to_string();
                        locked.config.save();
                        locked.config_mtime = AppConfig::mtime();
                    }
                    locked.themes = load_all_themes();
                    locked.themes_stamp = themes_stamp();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已删除 {}.json", id)
                    } else {
                        format!("Deleted {}.json", id)
                    }));
                }
            }
        }
        "EXPORT_THEME" => {
            let req_id = val["id"].as_str().unwrap_or("");
            let (preset, zh) = {
                let locked = app_state.lock_safe();
                let target = if req_id.is_empty() {
                    locked.config.theme.as_str()
                } else {
                    req_id
                };
                let mut preset = locked
                    .themes
                    .iter()
                    .find(|t| t.id.eq_ignore_ascii_case(target))
                    .cloned()
                    .unwrap_or_default();
                if val["include_styles"].as_bool().unwrap_or(false) {
                    if locked.styles.colors.use_custom_colors {
                        preset.colors = crate::config::ThemeColors {
                            bg: locked.styles.colors.bg.clone(),
                            panel: locked.styles.colors.panel.clone(),
                            surface: locked.styles.colors.surface.clone(),
                            elevated: locked.styles.colors.elevated.clone(),
                            border: locked.styles.colors.border.clone(),
                            border_hover: locked.styles.colors.border_hover.clone(),
                            fg: locked.styles.colors.fg.clone(),
                            secondary: locked.styles.colors.secondary.clone(),
                            muted: locked.styles.colors.muted.clone(),
                            accent: locked.styles.colors.accent.clone(),
                            accent_bg: locked.styles.colors.accent_bg.clone(),
                            hover: locked.styles.colors.hover.clone(),
                            tab_active: locked.styles.colors.tab_active.clone(),
                            tab_inactive: locked.styles.colors.tab_inactive.clone(),
                        };
                    }
                    preset.styles = Some(crate::config::ThemeStyleBundle {
                        tokens: Some(locked.styles.tokens.clone()),
                        topbar: serde_json::to_value(&locked.styles.topbar).ok(),
                        tabs: serde_json::to_value(&locked.styles.tabs).ok(),
                        address_bar: serde_json::to_value(&locked.styles.address_bar).ok(),
                        newtab: serde_json::to_value(&locked.styles.newtab).ok(),
                    });
                }
                (preset, is_zh_lang(&locked.config.language))
            };
            if let Ok(json) = serde_json::to_string_pretty(&preset) {
                let fname = format!("{}.json", preset.id);
                export_json_with_toast(
                    proxy,
                    &fname,
                    &json,
                    if zh { "已导出" } else { "Exported" },
                    zh,
                );
            }
        }
        "OPEN_THEMES_DIR" => {
            #[cfg(target_os = "windows")]
            {
                let local = std::path::PathBuf::from("themes");
                if local.is_dir() {
                    adblock::open_folder_in_explorer(&local);
                } else {
                    adblock::open_folder_in_explorer(&crate::config::themes_dir());
                }
            }
            #[cfg(not(target_os = "windows"))]
            {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "手机端请使用「导入 / 导出主题 .json」管理主题文件".to_string()
                } else {
                    "On mobile, use Import / Export Theme .json to manage themes".to_string()
                }));
            }
        }
        "OPEN_FONTS_DIR" => {
            #[cfg(target_os = "windows")]
            {
                adblock::open_folder_in_explorer(&crate::config::user_fonts_dir());
            }
            #[cfg(not(target_os = "windows"))]
            {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "本地字体目录仅支持桌面端".to_string()
                } else {
                    "Local fonts directory is supported on desktop".to_string()
                }));
            }
        }
        "SAVE_KEYBINDS" => {
            if let Some(kb_val) = val.get("keybinds") {
                if let Ok(new_kb) =
                    serde_json::from_value::<KeybindsConfig>(kb_val.clone())
                {
                    new_kb.save();
                    let mut locked = app_state.lock_safe();
                    locked.keybinds = new_kb;
                    locked.keybinds_mtime = KeybindsConfig::mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "IMPORT_KEYBINDS_JSON" => {
            if let Some(raw_json) = val["json"].as_str() {
                let zh = is_zh_cfg(app_state);
                match serde_json::from_str::<KeybindsConfig>(raw_json) {
                    Ok(new_kb) => {
                        new_kb.save();
                        let mut locked = app_state.lock_safe();
                        locked.keybinds = new_kb;
                        locked.keybinds_mtime = KeybindsConfig::mtime();
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已导入快捷键配置".to_string()
                        } else {
                            "Imported keybinds".to_string()
                        }));
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("快捷键 JSON 无效：{}", e)
                        } else {
                            format!("Invalid keybinds JSON: {}", e)
                        }));
                    }
                }
            }
        }
        "EXPORT_KEYBINDS" => {
            let (kb, zh) = {
                let st = app_state.lock_safe();
                (st.keybinds.clone(), is_zh_lang(&st.config.language))
            };
            if let Ok(json) = serde_json::to_string_pretty(&kb) {
                export_json_with_toast(
                    proxy,
                    "fynexo_keybinds.json",
                    &json,
                    if zh { "已导出" } else { "Exported" },
                    zh,
                );
            }
        }
        "RESET_KEYBINDS" => {
            let def = KeybindsConfig::default();
            def.save();
            let mut locked = app_state.lock_safe();
            let zh = is_zh_lang(&locked.config.language);
            locked.keybinds = def;
            locked.keybinds_mtime = KeybindsConfig::mtime();
            drop(locked);
            let _ = proxy.send_event(UserEvent::SyncConfig);
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "快捷键已恢复默认".to_string()
            } else {
                "Keybinds reset to defaults".to_string()
            }));
        }
        "EXPORT_FULL_SETUP" => {
            let (bundle, zh) = {
                let locked = app_state.lock_safe();
                let mut export_cfg = locked.config.clone();
                export_cfg.sync_token.clear();
                export_cfg.sync_vault_passphrase.clear();
                export_cfg.shield_pin_hash.clear();
                (
                    SetupBundle {
                        fynexo_bundle_version: 1,
                        config: export_cfg,
                        styles: locked.styles.clone(),
                        custom_themes: locked
                            .themes
                            .iter()
                            .filter(|t| !t.builtin)
                            .cloned()
                            .collect(),
                        shortcuts: locked.userdata.bookmarks.clone(),
                        site_rules: locked.site_rules.clone(),
                        adblock: locked.adblock.clone(),
                        keybinds: locked.keybinds.clone(),
                    },
                    is_zh_lang(&locked.config.language),
                )
            };
            if let Ok(json) = serde_json::to_string_pretty(&bundle) {
                export_json_with_toast(
                    proxy,
                    "fynexo-setup-bundle.json",
                    &json,
                    if zh { "已导出完整配置" } else { "Exported full setup" },
                    zh,
                );
            }
        }
        "IMPORT_FULL_SETUP_JSON" => {
            if let Some(raw_json) = val["json"].as_str() {
                let zh = is_zh_cfg(app_state);
                match serde_json::from_str::<SetupBundle>(raw_json) {
                    Ok(mut bundle) => {
                        for mut th in bundle.custom_themes {
                            th.builtin = false;
                            let _ = save_theme_preset(&th);
                        }
                        {
                            let locked = app_state.lock_safe();
                            if locked.config.biometric_lock {
                                bundle.config.biometric_lock = true;
                            }
                            if locked.is_shield_pin_locked() {
                                // Preserve PIN-locked safety & content-filter policies against bundle overwrite.
                                bundle.config.shield_pin_hash = locked.config.shield_pin_hash.clone();
                                bundle.config.content_filter_mode = locked.config.content_filter_mode.clone();
                                bundle.adblock.site_blacklist = locked.adblock.site_blacklist.clone();
                                bundle.adblock.content_filter_allowlist = locked.adblock.content_filter_allowlist.clone();
                                bundle.adblock.subscriptions = locked.adblock.subscriptions.clone();
                            }
                        }
                        bundle.adblock.sanitize();
                        bundle.adblock.save();
                        adblock::sync_dynamic_lists(&bundle.adblock);
                        adblock::set_enabled(bundle.config.adblock);
                        bundle.config.allow_page_eval = false;
                        bundle.config.allow_insecure_localhost = false;
                        sanitize_saved_config(&mut bundle.config);
                        bundle.config.save();
                        bundle.styles.sanitize();
                        bundle.styles.save();
                        bundle.keybinds.save();
                        SiteRulesStore::save(&bundle.site_rules);
                        bundle
                            .shortcuts
                            .retain(|b| security::is_safe_bookmark_url(&b.url));

                        let zoom = bundle.config.default_zoom.clamp(0.5, 2.5);
                        let ua = bundle.config.resolved_user_agent();
                        let incog = bundle.config.incognito;

                        let next_zh = {
                            let mut locked = app_state.lock_safe();
                            locked.config = bundle.config;
                            adblock::sync_policy_from_config(&locked.config);
                            locked.styles = bundle.styles;
                            locked.themes = crate::config::load_all_themes();
                            locked.themes_stamp = crate::config::themes_stamp();
                            locked.keybinds = bundle.keybinds;
                            locked.site_rules = bundle.site_rules;
                            locked.adblock = bundle.adblock;
                            locked.userdata.bookmarks = bundle.shortcuts;
                            locked.userdata.save_shortcuts();
                            is_zh_lang(&locked.config.language)
                        };
                        tab_manager.lock_safe().set_incognito(incog);
                        let _ = proxy.send_event(UserEvent::SyncAutofill(!incog));
                        let _ = proxy.send_event(UserEvent::SyncDevTools(false));

                        let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                        let _ = proxy.send_event(UserEvent::ApplyZoom(zoom));
                        let _ = proxy.send_event(UserEvent::UpdateUserAgent(ua));
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if next_zh {
                            "已导入 Fynexo 完整配置！".to_string()
                        } else {
                            "Full Fynexo setup imported!".to_string()
                        }));
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("完整配置 JSON 无效：{}", e)
                        } else {
                            format!("Invalid setup bundle JSON: {}", e)
                        }));
                    }
                }
            }
        }
        "CLEAR_HISTORY" => {
            let mut locked = app_state.lock_safe();
            let zh = is_zh_lang(&locked.config.language);
            locked.userdata.clear_history();
            drop(locked);
            let _ = proxy.send_event(UserEvent::SyncConfig);
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "已清除浏览历史记录".to_string()
            } else {
                "Browsing history cleared".to_string()
            }));
        }
        "PURGE_NSFW_HISTORY" => {
            let (removed, zh) = {
                let mut locked = app_state.lock_safe();
                let cfg_clone = locked.config.clone();
                let zh = is_zh_lang(&cfg_clone.language);
                let n = locked.userdata.purge_filtered_history(&cfg_clone);
                (n, zh)
            };
            if removed > 0 {
                let _ = proxy.send_event(UserEvent::SyncConfig);
            }
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                if removed > 0 {
                    format!("已从历史与搜索记录中清理 {} 条敏感项", removed)
                } else {
                    "当前历史记录中未发现匹配的敏感条目".to_string()
                }
            } else if removed > 0 {
                format!("Purged {} filtered item(s) from history", removed)
            } else {
                "No matching filtered items found in history".to_string()
            }));
        }
        "DELETE_HISTORY_ITEM" => {
            if let Some(u) = val["url"].as_str() {
                let removed = app_state.lock_safe().userdata.remove_history_item(u);
                if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "DELETE_HISTORY_BATCH" => {
            let urls: Vec<String> = val["urls"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|v| v.as_str().map(|s| s.to_string()))
                        .collect()
                })
                .unwrap_or_default();
            let searches: Vec<String> = val["searches"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|v| v.as_str().map(|s| s.to_string()))
                        .collect()
                })
                .unwrap_or_default();
            let (removed_total, zh) = {
                let mut locked = app_state.lock_safe();
                let n1 = locked.userdata.remove_history_items(&urls);
                let n2 = locked.userdata.remove_searches(&searches);
                (n1 + n2, is_zh_lang(&locked.config.language))
            };
            if removed_total > 0 {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已删除 {} 条历史记录", removed_total)
                } else {
                    format!("Removed {} history items", removed_total)
                }));
            }
        }
        "CLEAR_SEARCHES" => {
            let (cleared, zh) = {
                let mut locked = app_state.lock_safe();
                let c = locked.userdata.clear_searches();
                (c, is_zh_lang(&locked.config.language))
            };
            if cleared {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已清空搜索记录".to_string()
                } else {
                    "Search history cleared".to_string()
                }));
            }
        }
        "RECORD_SEARCH" => {
            if let Some(q) = val["query"].as_str() {
                let req_incognito = val["incognito"].as_bool().unwrap_or(false)
                    || {
                        let tm = tab_manager.lock_safe();
                        let tid = if ctx.source_tab_id == 0 {
                            tm.active_id
                        } else {
                            ctx.source_tab_id
                        };
                        tm.is_incognito() || tm.is_tab_private_ephemeral(tid)
                    };
                let mut locked = app_state.lock_safe();
                let skip_nsfw = locked.config.filter_nsfw_history
                    && crate::config::privacy_filter::is_nsfw_search_query(q);
                if !locked.config.incognito
                    && !req_incognito
                    && !skip_nsfw
                    && locked.userdata.record_search(q)
                {
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "REMOVE_SEARCH" => {
            if let Some(q) = val["query"].as_str() {
                let removed = app_state.lock_safe().userdata.remove_search(q);
                if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "FETCH_SEARCH_SUGGESTIONS" => {
            let query = val["query"].as_str().unwrap_or("").trim().to_string();
            let req_id = val["req_id"].as_u64().unwrap_or(0);
            let req_incognito = val["incognito"].as_bool().unwrap_or(false)
                || {
                    let tm = tab_manager.lock_safe();
                    let tid = if ctx.source_tab_id == 0 {
                        tm.active_id
                    } else {
                        ctx.source_tab_id
                    };
                    tm.is_incognito() || tm.is_tab_private_ephemeral(tid)
                };
            if query.is_empty() || req_incognito {
                return true;
            }
            let (incognito, skip_nsfw_suggest, engine_id, engine_url_hint, zh) = {
                let locked = app_state.lock_safe();
                if !locked.config.search_suggestions_enabled {
                    return true;
                }
                let eng = val["engine"]
                    .as_str()
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or(&locked.config.search_engine)
                    .to_string();
                let hint = locked
                    .config
                    .search_engines
                    .iter()
                    .find(|e| e.id.eq_ignore_ascii_case(&eng))
                    .map(|e| e.url.clone());
                let skip_nsfw = locked.config.filter_nsfw_history
                    && crate::config::privacy_filter::is_nsfw_search_query(&query);
                (
                    locked.config.incognito,
                    skip_nsfw,
                    eng,
                    hint,
                    is_zh_lang(&locked.config.language),
                )
            };
            if !incognito && !skip_nsfw_suggest {
                super::super::suggest::spawn_fetch_suggestions(
                    source_win_id,
                    req_id,
                    query,
                    engine_id,
                    engine_url_hint,
                    zh,
                    proxy.clone(),
                );
            }
        }
        "OPEN_DATA_DIR" => {
            #[cfg(target_os = "windows")]
            adblock::open_folder_in_explorer(data_dir());
            #[cfg(not(target_os = "windows"))]
            {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "应用配置目录位于手机内部沙盒存储，请使用「导出全量备份」".to_string()
                } else {
                    "App data lives in private sandbox storage; use Export Full Backup".to_string()
                }));
            }
        }
        "OPEN_DOWNLOADS_DIR" => {
            #[cfg(target_os = "windows")]
            {
                let custom = app_state.lock_safe().config.downloads_dir.clone();
                let dir = crate::config::resolved_downloads_dir(&custom);
                adblock::open_folder_in_explorer(&dir);
            }
            #[cfg(target_os = "android")]
            {
                let tok = serde_json::to_string(super::super::security::bridge_token())
                    .unwrap_or_else(|_| "\"\"".to_string());
                let _ = proxy.send_event(UserEvent::EvalScript {
                    win_id: 1,
                    script: format!(
                        "if(typeof window.__fynexo_android_call__==='function'){{window.__fynexo_android_call__('openDownloads',null,null,{0});}}else if(window.__fynexo_android__&&typeof window.__fynexo_android__.openDownloads==='function'){{window.__fynexo_android__.openDownloads({0});}}",
                        tok
                    ),
                });
            }
            #[cfg(not(any(target_os = "windows", target_os = "android")))]
            {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "请在系统文件管理器中查看下载目录".to_string()
                } else {
                    "Open Downloads in your system file manager".to_string()
                }));
            }
        }
        "OPEN_DOWNLOAD_FILE" => {
            if let Some(fname) = val["filename"].as_str() {
                #[cfg(target_os = "windows")]
                {
                    let dl_id = val["id"].as_u64().unwrap_or(0);
                    let (custom, zh, exact_path) = {
                        let st = app_state.lock_safe();
                        (
                            st.config.downloads_dir.clone(),
                            is_zh_lang(&st.config.language),
                            st.resolve_download_path(dl_id, fname),
                        )
                    };
                    let dir = crate::config::resolved_downloads_dir(&custom);
                    let opened = exact_path
                        .as_deref()
                        .map(adblock::open_download_path)
                        .unwrap_or(false)
                        || adblock::open_download_file(&dir, fname);
                    if !opened {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "找不到已下载的文件（可能已被移动或删除）".to_string()
                        } else {
                            "Downloaded file not found (may have been moved or deleted)".to_string()
                        }));
                    }
                }
                #[cfg(target_os = "android")]
                {
                    let dl_id = val["id"].as_u64().unwrap_or(0);
                    let fname_js = serde_json::to_string(fname)
                        .unwrap_or_else(|_| "\"\"".to_string());
                    let tok = serde_json::to_string(super::super::security::bridge_token())
                        .unwrap_or_else(|_| "\"\"".to_string());
                    let _ = proxy.send_event(UserEvent::EvalScript {
                        win_id: 1,
                        script: format!(
                            "if(typeof window.__fynexo_android_call__==='function'){{window.__fynexo_android_call__('openDownloadFile',{0},{1},{2});}}else if(window.__fynexo_android__&&typeof window.__fynexo_android__.openDownloadFile==='function'){{window.__fynexo_android__.openDownloadFile({0},{1},{2});}}else if(window.__fynexo_android__&&typeof window.__fynexo_android__.openDownloads==='function'){{window.__fynexo_android__.openDownloads({2});}}",
                            dl_id, fname_js, tok
                        ),
                    });
                }
                #[cfg(not(any(target_os = "windows", target_os = "android")))]
                let _ = fname;
            }
        }
        "REVEAL_DOWNLOAD_FILE" => {
            if let Some(fname) = val["filename"].as_str() {
                #[cfg(target_os = "windows")]
                {
                    let dl_id = val["id"].as_u64().unwrap_or(0);
                    let (custom, exact_path) = {
                        let st = app_state.lock_safe();
                        (
                            st.config.downloads_dir.clone(),
                            st.resolve_download_path(dl_id, fname),
                        )
                    };
                    let dir = crate::config::resolved_downloads_dir(&custom);
                    if let Some(p) = exact_path {
                        let _ = adblock::reveal_download_path(&p, &dir);
                    } else {
                        let _ = adblock::reveal_download_in_explorer(&dir, fname);
                    }
                }
                #[cfg(target_os = "android")]
                {
                    let _ = fname;
                    let tok = serde_json::to_string(super::super::security::bridge_token())
                        .unwrap_or_else(|_| "\"\"".to_string());
                    let _ = proxy.send_event(UserEvent::EvalScript {
                        win_id: 1,
                        script: format!(
                            "if(typeof window.__fynexo_android_call__==='function'){{window.__fynexo_android_call__('openDownloads',null,null,{0});}}else if(window.__fynexo_android__&&typeof window.__fynexo_android__.openDownloads==='function'){{window.__fynexo_android__.openDownloads({0});}}",
                            tok
                        ),
                    });
                }
                #[cfg(not(any(target_os = "windows", target_os = "android")))]
                let _ = fname;
            }
        }
        "PAUSE_DOWNLOAD" => {
            if let Some(id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::PauseDownload(id));
            }
        }
        "RESUME_DOWNLOAD" => {
            if let Some(id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::ResumeDownload(id));
            }
        }
        "CANCEL_DOWNLOAD" => {
            if let Some(id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::CancelDownload(id));
            }
        }
        "RETRY_DOWNLOAD" => {
            if let Some(url) = val["url"].as_str() {
                if super::super::security::is_safe_external_http_url(url) {
                    let _ = proxy.send_event(UserEvent::RetryDownload {
                        win_id: source_win_id,
                        url: url.trim().to_string(),
                    });
                }
            }
        }
        "START_TURBO_DOWNLOAD" => {
            if let Some(url) = val["url"].as_str() {
                if super::super::security::is_safe_external_http_url(url) {
                    let _ = proxy.send_event(UserEvent::StartTurboDownload {
                        url: url.trim().to_string(),
                    });
                }
            }
        }
        "DELETE_DOWNLOAD_ENTRY" => {
            let id = val["id"].as_u64().unwrap_or(0);
            let name = val["name"].as_str().unwrap_or("");
            let updated_at = val["updated_at"].as_u64().unwrap_or(0);
            if app_state
                .lock_safe()
                .delete_download_entry(id, name, updated_at)
            {
                let _ = proxy.send_event(UserEvent::SyncDownloads);
            }
        }
        "CLEAR_DOWNLOADS_HISTORY" => {
            let zh = is_zh_cfg(app_state);
            if app_state.lock_safe().clear_finished_downloads() {
                let _ = proxy.send_event(UserEvent::SyncDownloads);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已清空已完成的下载记录".to_string()
                } else {
                    "Cleared finished downloads history".to_string()
                }));
            }
        }
        "CLOUD_SYNC_PUSH" => {
            let push_job = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                if st.sync_in_flight {
                    Err(zh)
                } else {
                    st.sync_in_flight = true;
                    let sc = super::super::sync::SyncTargetConfig {
                        provider: st.config.sync_provider.clone(),
                        url: st.config.sync_url.clone(),
                        username: st.config.sync_username.clone(),
                        token: st.config.sync_token.clone(),
                    };
                    let b = super::super::sync::CloudSyncBundle::build_plain(
                        &st.config,
                        &st.userdata.bookmarks,
                        &st.userdata.history,
                        &st.userdata.shared_tabs,
                        &st.userdata.reading_list,
                        &st.userdata.notes,
                        &st.site_rules,
                        &st.themes,
                        &st.adblock,
                    );
                    let vault_enc =
                        super::super::sync::vault_encryption_snapshot(&st.config, &st.vault);
                    Ok((sc, b, vault_enc, zh))
                }
            };
            match push_job {
                Ok((sync_cfg, bundle, vault_enc, zh)) => {
                    super::super::sync::spawn_cloud_sync_push_with_vault(
                        sync_cfg,
                        bundle,
                        vault_enc,
                        proxy.clone(),
                        zh,
                        false,
                        "push",
                    );
                }
                Err(zh) => {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "云同步正在进行中，请稍候".to_string()
                    } else {
                        "Cloud sync already in progress".to_string()
                    }));
                }
            }
        }
        "CLOUD_SYNC_PULL" | "CLOUD_SYNC_NOW" => {
            let is_two_way = cmd == "CLOUD_SYNC_NOW";
            let pull_job = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                if st.sync_in_flight {
                    Err(zh)
                } else {
                    st.sync_in_flight = true;
                    let sc = super::super::sync::SyncTargetConfig {
                        provider: st.config.sync_provider.clone(),
                        url: st.config.sync_url.clone(),
                        username: st.config.sync_username.clone(),
                        token: st.config.sync_token.clone(),
                    };
                    let vault_pass = super::super::sync::vault_decryption_passphrase(&st.config);
                    Ok((sc, vault_pass, zh))
                }
            };
            match pull_job {
                Ok((sync_cfg, vault_pass, zh)) => {
                    let tag = if is_two_way { "two_way_pull" } else { "pull" };
                    super::super::sync::spawn_cloud_sync_pull_ex(
                        sync_cfg,
                        vault_pass,
                        proxy.clone(),
                        zh,
                        false,
                        tag,
                    );
                }
                Err(zh) => {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "云同步正在进行中，请稍候".to_string()
                    } else {
                        "Cloud sync already in progress".to_string()
                    }));
                }
            }
        }
        "SEND_TAB_TO_CLOUD" => {
            let req_url = val["url"].as_str().unwrap_or("").trim().to_string();
            let req_title = val["title"].as_str().unwrap_or("").trim().to_string();
            let (target_url, target_title) = if !req_url.is_empty() {
                (req_url, req_title)
            } else {
                let tm = ctx.tab_manager.lock_safe();
                tm.tabs
                    .iter()
                    .find(|t| t.id == tm.active_id)
                    .map(|t| (t.url.clone(), t.title.clone()))
                    .unwrap_or_default()
            };
            let (added, sync_opt, zh) = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                let device = st.config.resolved_device_name();
                let item = st
                    .userdata
                    .add_shared_tab(&target_url, &target_title, &device);
                let sync_ready = if item.is_some() && !st.config.sync_url.trim().is_empty() {
                    st.sync_in_flight = true;
                    let sc = super::super::sync::SyncTargetConfig {
                        provider: st.config.sync_provider.clone(),
                        url: st.config.sync_url.clone(),
                        username: st.config.sync_username.clone(),
                        token: st.config.sync_token.clone(),
                    };
                    let b = super::super::sync::CloudSyncBundle::build_plain(
                        &st.config,
                        &st.userdata.bookmarks,
                        &st.userdata.history,
                        &st.userdata.shared_tabs,
                        &st.userdata.reading_list,
                        &st.userdata.notes,
                        &st.site_rules,
                        &st.themes,
                        &st.adblock,
                    );
                    let vault_enc =
                        super::super::sync::vault_encryption_snapshot(&st.config, &st.vault);
                    Some((sc, b, vault_enc))
                } else {
                    None
                };
                (item.is_some(), sync_ready, zh)
            };
            if !added {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "仅支持发送普通网页（http/https）到跨端云同步".to_string()
                } else {
                    "Only http/https pages can be sent to cloud devices".to_string()
                }));
            } else {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                if let Some((sc, b, vault_enc)) = sync_opt {
                    super::super::sync::spawn_cloud_sync_push_with_vault(
                        sc,
                        b,
                        vault_enc,
                        proxy.clone(),
                        zh,
                        false,
                        "send_tab_push",
                    );
                } else {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已暂存到共享标签列表（请先在设置中配置云同步以推送到其他设备）"
                            .to_string()
                    } else {
                        "Queued in shared tabs (configure Cloud Sync in Settings to push across devices)"
                            .to_string()
                    }));
                }
            }
        }
        "OPEN_SHARED_TAB" => {
            if let Some(url) = val["url"].as_str() {
                if super::super::security::is_safe_navigation_target(url) {
                    let dismiss_id = val["id"].as_str().unwrap_or("");
                    if !dismiss_id.is_empty() && val["dismiss"].as_bool().unwrap_or(false) {
                        let mut st = app_state.lock_safe();
                        if st.userdata.dismiss_shared_tab(dismiss_id) {
                            st.sync_dirty_since = Some(std::time::Instant::now());
                        }
                    }
                    let _ = proxy.send_event(UserEvent::OpenUrlInWindow {
                        win_id: ctx.source_win_id,
                        url: url.to_string(),
                    });
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "DISMISS_SHARED_TAB" => {
            if let Some(id) = val["id"].as_str() {
                let changed = {
                    let mut st = app_state.lock_safe();
                    let c = st.userdata.dismiss_shared_tab(id);
                    if c {
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    c
                };
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "VAULT_LIST" => {
            let (entries_json, never_json, profiles_json) = {
                let st = app_state.lock_safe();
                (
                    serde_json::to_string(&st.vault.entries).unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&st.vault.never_save_hosts)
                        .unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&st.vault.profiles)
                        .unwrap_or_else(|_| "[]".to_string()),
                )
            };
            let _ = proxy.send_event(UserEvent::EvalInternalScript {
                win_id: ctx.source_win_id,
                script: format!(
                    "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {}, {});",
                    entries_json, never_json, profiles_json
                ),
            });
        }
        "VAULT_UPSERT" => {
            let id_opt = val["id"].as_str();
            let origin = val["origin"].as_str().unwrap_or("");
            let title = val["title"].as_str().unwrap_or("");
            let username = val["username"].as_str().unwrap_or("");
            let password = val["password"].as_str().unwrap_or("");
            let note = val["note"].as_str().unwrap_or("");
            let (res, entries_json, never_json, zh) = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                let r = st
                    .vault
                    .upsert(id_opt, origin, title, username, password, note);
                if r.is_ok() && st.config.sync_vault {
                    st.sync_dirty_since = Some(std::time::Instant::now());
                }
                (
                    r,
                    serde_json::to_string(&st.vault.entries).unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&st.vault.never_save_hosts)
                        .unwrap_or_else(|_| "[]".to_string()),
                    zh,
                )
            };
            match res {
                Ok(_) => {
                    let _ = proxy.send_event(UserEvent::EvalInternalScript {
                        win_id: ctx.source_win_id,
                        script: format!(
                            "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {});",
                            entries_json, never_json
                        ),
                    });
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已加密保存到密码库".to_string()
                    } else {
                        "Saved to encrypted password vault".to_string()
                    }));
                }
                Err(e) => {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("保存失败：{}", e)
                    } else {
                        format!("Save failed: {}", e)
                    }));
                }
            }
        }
        "VAULT_DELETE" => {
            if let Some(id) = val["id"].as_str() {
                let (deleted, entries_json, never_json, zh) = {
                    let mut st = app_state.lock_safe();
                    let zh = is_zh_lang(&st.config.language);
                    let d = st.vault.delete(id);
                    if d {
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    (
                        d,
                        serde_json::to_string(&st.vault.entries)
                            .unwrap_or_else(|_| "[]".to_string()),
                        serde_json::to_string(&st.vault.never_save_hosts)
                            .unwrap_or_else(|_| "[]".to_string()),
                        zh,
                    )
                };
                if deleted {
                    let _ = proxy.send_event(UserEvent::EvalInternalScript {
                        win_id: ctx.source_win_id,
                        script: format!(
                            "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {});",
                            entries_json, never_json
                        ),
                    });
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已删除该密码记录".to_string()
                    } else {
                        "Password entry deleted".to_string()
                    }));
                }
            }
        }
        "VAULT_REMOVE_NEVER_HOST" => {
            if let Some(host) = val["host"].as_str() {
                let (removed, entries_json, never_json) = {
                    let mut st = app_state.lock_safe();
                    let r = st.vault.remove_never_save_host(host);
                    (
                        r,
                        serde_json::to_string(&st.vault.entries)
                            .unwrap_or_else(|_| "[]".to_string()),
                        serde_json::to_string(&st.vault.never_save_hosts)
                            .unwrap_or_else(|_| "[]".to_string()),
                    )
                };
                if removed {
                    let _ = proxy.send_event(UserEvent::EvalInternalScript {
                        win_id: ctx.source_win_id,
                        script: format!(
                            "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {});",
                            entries_json, never_json
                        ),
                    });
                }
            }
        }
        "VAULT_IMPORT_CSV" => {
            if let Some(csv_raw) = val["csv"].as_str() {
                let (res, entries_json, never_json, zh) = {
                    let mut st = app_state.lock_safe();
                    let zh = is_zh_lang(&st.config.language);
                    let r = st.vault.import_csv(csv_raw);
                    if matches!(r, Ok(c) if c > 0) {
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    (
                        r,
                        serde_json::to_string(&st.vault.entries)
                            .unwrap_or_else(|_| "[]".to_string()),
                        serde_json::to_string(&st.vault.never_save_hosts)
                            .unwrap_or_else(|_| "[]".to_string()),
                        zh,
                    )
                };
                match res {
                    Ok(count) => {
                        let _ = proxy.send_event(UserEvent::EvalInternalScript {
                            win_id: ctx.source_win_id,
                            script: format!(
                                "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {});",
                                entries_json, never_json
                            ),
                        });
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("已从 CSV 导入 {} 条加密密码", count)
                        } else {
                            format!("Imported {} encrypted password(s) from CSV", count)
                        }));
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("CSV 导入失败：{}", e)
                        } else {
                            format!("CSV import failed: {}", e)
                        }));
                    }
                }
            }
        }
        "VAULT_EXPORT_CSV" => {
            let (csv_data, zh) = {
                let st = app_state.lock_safe();
                (st.vault.export_csv(), is_zh_lang(&st.config.language))
            };
            super::export_json_with_toast(
                proxy,
                "fynexo-passwords.csv",
                &csv_data,
                if zh { "已导出密码 CSV" } else { "Exported passwords CSV" },
                zh,
            );
        }
        "VAULT_GENERATE_PASSWORD" => {
            let len = val["length"].as_u64().unwrap_or(18) as usize;
            let symbols = val["symbols"].as_bool().unwrap_or(true);
            let pw = crate::config::generate_strong_password(len, symbols);
            let pw_js = serde_json::to_string(&pw).unwrap_or_else(|_| "\"\"".to_string());
            let _ = proxy.send_event(UserEvent::EvalInternalScript {
                win_id: ctx.source_win_id,
                script: format!(
                    "window.__fynexo_on_vault_generated__ && window.__fynexo_on_vault_generated__({});",
                    pw_js
                ),
            });
        }
        "VAULT_CHECK_ORIGIN" => {
            // Strictly trust the wry-verified origin (or active tab URL when invoked from HUD).
            let target_url = if super::super::security::is_internal_origin(ctx.origin) {
                let tm = ctx.tab_manager.lock_safe();
                tm.tabs
                    .iter()
                    .find(|t| t.id == tm.active_id)
                    .map(|t| t.url.clone())
                    .unwrap_or_default()
            } else {
                ctx.origin.to_string()
            };
            let (host, matches) = {
                let st = app_state.lock_safe();
                let h = crate::config::normalize_vault_origin_and_host(&target_url)
                    .map(|(_, h)| h)
                    .unwrap_or_default();
                let m = st.vault.match_summaries_for_url(&target_url);
                (h, m)
            };
            let _ = proxy.send_event(UserEvent::VaultMatches {
                win_id: ctx.source_win_id,
                host,
                matches,
            });
        }
        "AUTOFILL_PROFILE_UPSERT" => {
            let profile = crate::config::AutofillProfile {
                id: val["id"].as_str().unwrap_or("").to_string(),
                label: val["label"].as_str().unwrap_or("").to_string(),
                full_name: val["full_name"].as_str().unwrap_or("").to_string(),
                email: val["email"].as_str().unwrap_or("").to_string(),
                phone: val["phone"].as_str().unwrap_or("").to_string(),
                address: val["address"].as_str().unwrap_or("").to_string(),
                city: val["city"].as_str().unwrap_or("").to_string(),
                postal_code: val["postal_code"].as_str().unwrap_or("").to_string(),
                country: val["country"].as_str().unwrap_or("").to_string(),
                updated_at: 0,
            };
            let (res, entries_json, never_json, profiles_json, zh) = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                let r = st.vault.upsert_profile(profile);
                if r.is_ok() && st.config.sync_vault {
                    st.sync_dirty_since = Some(std::time::Instant::now());
                }
                (
                    r,
                    serde_json::to_string(&st.vault.entries).unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&st.vault.never_save_hosts)
                        .unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&st.vault.profiles).unwrap_or_else(|_| "[]".to_string()),
                    zh,
                )
            };
            match res {
                Ok(_) => {
                    let _ = proxy.send_event(UserEvent::EvalInternalScript {
                        win_id: ctx.source_win_id,
                        script: format!(
                            "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {}, {});",
                            entries_json, never_json, profiles_json
                        ),
                    });
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已加密保存个人资料".to_string()
                    } else {
                        "Saved encrypted autofill profile".to_string()
                    }));
                }
                Err(e) => {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("保存失败：{}", e)
                    } else {
                        format!("Save failed: {}", e)
                    }));
                }
            }
        }
        "AUTOFILL_PROFILE_DELETE" => {
            if let Some(id) = val["id"].as_str() {
                let (deleted, entries_json, never_json, profiles_json, zh) = {
                    let mut st = app_state.lock_safe();
                    let zh = is_zh_lang(&st.config.language);
                    let d = st.vault.delete_profile(id);
                    if d && st.config.sync_vault {
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    (
                        d,
                        serde_json::to_string(&st.vault.entries)
                            .unwrap_or_else(|_| "[]".to_string()),
                        serde_json::to_string(&st.vault.never_save_hosts)
                            .unwrap_or_else(|_| "[]".to_string()),
                        serde_json::to_string(&st.vault.profiles)
                            .unwrap_or_else(|_| "[]".to_string()),
                        zh,
                    )
                };
                if deleted {
                    let _ = proxy.send_event(UserEvent::EvalInternalScript {
                        win_id: ctx.source_win_id,
                        script: format!(
                            "window.__fynexo_on_vault_list__ && window.__fynexo_on_vault_list__({}, {}, {});",
                            entries_json, never_json, profiles_json
                        ),
                    });
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已删除个人资料".to_string()
                    } else {
                        "Autofill profile deleted".to_string()
                    }));
                }
            }
        }
        "AUTOFILL_QUERY_PROFILES" => {
            let (is_active_tab, is_private, active_url) = {
                let tm = ctx.tab_manager.lock_safe();
                let active_ok = ctx.source_tab_id == 0 || ctx.source_tab_id == tm.active_id;
                let tid = if ctx.source_tab_id == 0 {
                    tm.active_id
                } else {
                    ctx.source_tab_id
                };
                let priv_ctx = tm.is_incognito() || tm.is_tab_private_ephemeral(tid);
                let u = tm
                    .tabs
                    .iter()
                    .find(|t| t.id == tm.active_id)
                    .map(|t| t.url.clone())
                    .unwrap_or_default();
                (active_ok, priv_ctx, u)
            };
            if !is_active_tab || is_private || !crate::config::is_safe_autofill_url(&active_url) {
                return true;
            }
            let profiles = {
                let st = app_state.lock_safe();
                if st.config.general_autofill && !st.config.incognito {
                    st.vault.profile_summaries()
                } else {
                    Vec::new()
                }
            };
            if !profiles.is_empty() {
                let _ = proxy.send_event(UserEvent::AutofillProfileMatches {
                    win_id: ctx.source_win_id,
                    profiles,
                });
            }
        }
        "AUTOFILL_FILL_PROFILE" => {
            if let Some(id) = val["id"].as_str() {
                let (is_private, active_url) = {
                    let tm = ctx.tab_manager.lock_safe();
                    let priv_ctx = tm.is_incognito() || tm.is_tab_private_ephemeral(tm.active_id);
                    let u = tm
                        .tabs
                        .iter()
                        .find(|t| t.id == tm.active_id)
                        .map(|t| t.url.clone())
                        .unwrap_or_default();
                    (priv_ctx, u)
                };
                if is_private || !crate::config::is_safe_autofill_url(&active_url) {
                    return true;
                }
                let prof_opt = {
                    let st = app_state.lock_safe();
                    if st.config.general_autofill && !st.config.incognito {
                        st.vault.get_profile(id).cloned()
                    } else {
                        None
                    }
                };
                if let Some(profile) = prof_opt {
                    let _ = proxy.send_event(UserEvent::AutofillProfileActiveTab {
                        win_id: ctx.source_win_id,
                        profile,
                    });
                }
            }
        }
        "VAULT_FILL_ENTRY" => {
            if let Some(id) = val["id"].as_str() {
                let active_url = {
                    let tm = ctx.tab_manager.lock_safe();
                    tm.tabs
                        .iter()
                        .find(|t| t.id == tm.active_id)
                        .map(|t| t.url.clone())
                        .unwrap_or_default()
                };
                let cred_opt = {
                    let st = app_state.lock_safe();
                    st.vault
                        .get_verified_for_fill(id, &active_url)
                        .map(|e| (e.username.clone(), e.password.clone()))
                };
                if let Some((username, password)) = cred_opt {
                    let _ = proxy.send_event(UserEvent::VaultFillActiveTab {
                        win_id: ctx.source_win_id,
                        username,
                        password,
                    });
                }
            }
        }
        "VAULT_CAPTURE_SUBMIT" => {
            let username = val["username"].as_str().unwrap_or("").trim().to_string();
            let password = val["password"].as_str().unwrap_or("").to_string();
            let title = val["title"].as_str().unwrap_or("").trim().to_string();
            let target_url = if super::super::security::is_internal_origin(ctx.origin) {
                let tm = ctx.tab_manager.lock_safe();
                tm.tabs
                    .iter()
                    .find(|t| t.id == tm.active_id)
                    .map(|t| t.url.clone())
                    .unwrap_or_default()
            } else {
                ctx.origin.to_string()
            };
            let win_incognito = {
                let tm = ctx.tab_manager.lock_safe();
                let tid = if ctx.source_tab_id == 0 {
                    tm.active_id
                } else {
                    ctx.source_tab_id
                };
                tm.is_incognito() || tm.is_tab_private_ephemeral(tid)
            };
            let prompt_opt = {
                let st = app_state.lock_safe();
                if st.config.incognito || win_incognito || !st.config.password_autosave {
                    None
                } else {
                    st.vault
                        .classify_capture(&target_url, &username, &password)
                }
            };
            if let Some((origin, host, is_update)) = prompt_opt {
                let _ = proxy.send_event(UserEvent::VaultPromptSave {
                    win_id: ctx.source_win_id,
                    origin,
                    host,
                    title,
                    username,
                    password,
                    is_update,
                });
            }
        }
        "VAULT_SAVE_DECISION" => {
            let decision = val["decision"].as_str().unwrap_or("dismiss");
            let origin = val["origin"].as_str().unwrap_or("");
            let title = val["title"].as_str().unwrap_or("");
            let username = val["username"].as_str().unwrap_or("");
            let password = val["password"].as_str().unwrap_or("");
            let zh = is_zh_cfg(app_state);
            match decision {
                "save" => {
                    let ok = {
                        let mut st = app_state.lock_safe();
                        let saved = st
                            .vault
                            .upsert(None, origin, title, username, password, "")
                            .is_ok();
                        if saved {
                            st.sync_dirty_since = Some(std::time::Instant::now());
                        }
                        saved
                    };
                    if ok {
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "密码已加密保存".to_string()
                        } else {
                            "Password saved to encrypted vault".to_string()
                        }));
                    }
                }
                "never" => {
                    let added = {
                        let mut st = app_state.lock_safe();
                        st.vault.add_never_save_host(origin)
                    };
                    if added {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "已将此站点加入「永不保存密码」列表".to_string()
                        } else {
                            "Site added to never-save passwords list".to_string()
                        }));
                    }
                }
                _ => {}
            }
        }
        "DETECT_BROWSER_PROFILES" => {
            let proxy_bg = proxy.clone();
            let win_id = ctx.source_win_id;
            std::thread::spawn(move || {
                let profiles = super::super::importer::detect_installed_profiles();
                let json = serde_json::to_string(&profiles).unwrap_or_else(|_| "[]".to_string());
                let _ = proxy_bg.send_event(UserEvent::EvalInternalScript {
                    win_id,
                    script: format!(
                        "window.__fynexo_on_detected_browsers__ && window.__fynexo_on_detected_browsers__({});",
                        json
                    ),
                });
            });
        }
        "IMPORT_BROWSER_PROFILE" => {
            let profile_id = val["profile_id"].as_str().unwrap_or("").trim().to_string();
            let imp_bm = val["bookmarks"].as_bool().unwrap_or(true);
            let imp_hist = val["history"].as_bool().unwrap_or(true);
            let imp_eng = val["search_engines"].as_bool().unwrap_or(true);
            let zh = is_zh_cfg(app_state);
            let app_state_bg = std::sync::Arc::clone(app_state);
            let proxy_bg = proxy.clone();
            let win_id = ctx.source_win_id;
            std::thread::spawn(move || {
                let detected = super::super::importer::detect_installed_profiles();
                let targets: Vec<&super::super::importer::DetectedBrowserProfile> =
                    if profile_id == "__all__" {
                        detected.iter().collect()
                    } else {
                        detected.iter().filter(|p| p.id == profile_id).collect()
                    };
                if !targets.is_empty() {
                    let mut total_bm = 0usize;
                    let mut total_hist = 0usize;
                    let mut total_eng = 0usize;
                    for prof in &targets {
                        let data = super::super::importer::load_browser_profile_data(
                            prof, imp_bm, imp_hist, imp_eng,
                        );
                        let mut st = app_state_bg.lock_safe();
                        if imp_bm && !data.bookmarks.is_empty() {
                            total_bm += st.userdata.merge_bookmarks(&data.bookmarks);
                            st.shortcuts_mtime = UserData::shortcuts_mtime();
                        }
                        if imp_hist && !data.history.is_empty() {
                            let cfg_snap = st.config.clone();
                            let safe_hist: Vec<_> = data
                                .history
                                .iter()
                                .filter(|h| {
                                    !crate::config::privacy_filter::should_skip_history_url(
                                        &h.url, &cfg_snap,
                                    )
                                })
                                .cloned()
                                .collect();
                            if !safe_hist.is_empty() {
                                total_hist += st.userdata.merge_history(&safe_hist);
                            }
                        }
                        if imp_eng && !data.search_engines.is_empty() {
                            let mut added_here = 0usize;
                            for eng in data.search_engines {
                                if !st
                                    .config
                                    .search_engines
                                    .iter()
                                    .any(|e| e.id == eng.id || e.url == eng.url)
                                {
                                    st.config.search_engines.push(eng);
                                    added_here += 1;
                                }
                            }
                            if added_here > 0 {
                                total_eng += added_here;
                                st.config.save();
                                st.config_mtime = AppConfig::mtime();
                            }
                        }
                    }
                    if total_bm > 0 || total_hist > 0 || total_eng > 0 {
                        app_state_bg.lock_safe().sync_dirty_since = Some(std::time::Instant::now());
                    }
                    let browser_label = if profile_id == "__all__" {
                        if zh {
                            format!("全部 {} 个浏览器", targets.len())
                        } else {
                            format!("all {} browsers", targets.len())
                        }
                    } else {
                        targets[0].display_name.clone()
                    };
                    let summary = super::super::importer::BrowserImportSummary {
                        browser: browser_label,
                        bookmarks_imported: total_bm,
                        history_imported: total_hist,
                        search_engines_imported: total_eng,
                    };
                    let sum_json =
                        serde_json::to_string(&summary).unwrap_or_else(|_| "{}".to_string());
                    let _ = proxy_bg.send_event(UserEvent::SyncConfig);
                    let _ = proxy_bg.send_event(UserEvent::EvalInternalScript {
                        win_id,
                        script: format!(
                            "window.__fynexo_on_browser_import_done__ && window.__fynexo_on_browser_import_done__({});",
                            sum_json
                        ),
                    });
                    let msg = if zh {
                        format!(
                            "已从 {} 导入：{} 条书签、{} 条历史、{} 个搜索引擎",
                            summary.browser,
                            summary.bookmarks_imported,
                            summary.history_imported,
                            summary.search_engines_imported
                        )
                    } else {
                        format!(
                            "Imported from {}: {} bookmarks, {} history, {} search engines",
                            summary.browser,
                            summary.bookmarks_imported,
                            summary.history_imported,
                            summary.search_engines_imported
                        )
                    };
                    let _ = proxy_bg.send_event(UserEvent::Toast(msg));
                } else {
                    let _ = proxy_bg.send_event(UserEvent::Toast(if zh {
                        "未找到所选浏览器配置文件".to_string()
                    } else {
                        "Selected browser profile not found".to_string()
                    }));
                }
            });
        }
        "ADBLOCK_TOGGLE_SUBSCRIPTION" => {
            if let (Some(id), Some(enabled)) = (val["id"].as_str(), val["enabled"].as_bool()) {
                let zh = is_zh_cfg(app_state);
                let (changed, needs_fetch, pin_blocked) = {
                    let mut st = app_state.lock_safe();
                    let mut ch = false;
                    let mut fetch = false;
                    let mut blocked_by_pin = false;
                    let pin_locked = st.is_shield_pin_locked();
                    if let Some(sub) = st.adblock.subscriptions.iter_mut().find(|s| s.id == id) {
                        let is_safety_list = matches!(
                            adblock::normalize_subscription_kind(&sub.kind),
                            "gambling" | "adult"
                        );
                        if pin_locked && is_safety_list && !enabled && sub.enabled {
                            blocked_by_pin = true;
                        } else if sub.enabled != enabled {
                            sub.enabled = enabled;
                            ch = true;
                            if enabled
                                && (sub.last_updated == 0
                                    || !adblock::AdblockConfig::subscription_cache_path(&sub.id)
                                        .exists())
                            {
                                fetch = true;
                            }
                        }
                    }
                    if ch {
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                    }
                    (ch, fetch, blocked_by_pin)
                };
                if pin_blocked {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已启用安全过滤 PIN 锁，请先解锁后再关闭赌博/18+ 拦截库".to_string()
                    } else {
                        "Shield PIN is locked — unlock first to disable safety blocklists".to_string()
                    }));
                } else if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                    if needs_fetch {
                        adblock::spawn_update_subscriptions(
                            std::sync::Arc::clone(app_state),
                            proxy.clone(),
                            true,
                            false,
                        );
                    }
                }
            }
        }
        "ADBLOCK_ADD_SUBSCRIPTION" => {
            let url = val["url"].as_str().unwrap_or("").trim();
            let name = val["name"].as_str().unwrap_or("").trim();
            let kind = adblock::normalize_subscription_kind(val["kind"].as_str().unwrap_or("adblock"));
            let zh = is_zh_cfg(app_state);
            let url_host = adblock::extract_host(url).unwrap_or("");
            if !url.starts_with("https://")
                || url.len() > 512
                || !super::super::sync::is_public_https_host(url_host)
            {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "请输入有效的公网 HTTPS 规则订阅地址（禁止内网/本机地址）".to_string()
                } else {
                    "Please enter a valid public https:// filter list URL".to_string()
                }));
            } else {
                let added = {
                    let mut st = app_state.lock_safe();
                    if st.adblock.subscriptions.iter().any(|s| s.url == url) {
                        false
                    } else {
                        let id = format!("custom_{}", crate::config::now_unix_secs());
                        let display_name = if name.is_empty() {
                            url.trim_start_matches("https://")
                                .split('/')
                                .next()
                                .unwrap_or("Custom List")
                                .to_string()
                        } else {
                            name.chars().take(64).collect()
                        };
                        st.adblock.subscriptions.push(adblock::AdblockSubscription {
                            id,
                            name: display_name,
                            url: url.to_string(),
                            enabled: true,
                            rule_count: 0,
                            cosmetic_count: 0,
                            last_updated: 0,
                            last_error: String::new(),
                            builtin: false,
                            kind: kind.to_string(),
                        });
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        true
                    }
                };
                if added {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    adblock::spawn_update_subscriptions(
                        std::sync::Arc::clone(app_state),
                        proxy.clone(),
                        true,
                        false,
                    );
                }
            }
        }
        "ADBLOCK_REMOVE_SUBSCRIPTION" => {
            if let Some(id) = val["id"].as_str() {
                let zh = is_zh_cfg(app_state);
                let (removed, pin_blocked) = {
                    let mut st = app_state.lock_safe();
                    let pin_locked = st.is_shield_pin_locked();
                    let target_is_safety = st
                        .adblock
                        .subscriptions
                        .iter()
                        .find(|s| s.id == id)
                        .is_some_and(|s| {
                            matches!(
                                adblock::normalize_subscription_kind(&s.kind),
                                "gambling" | "adult"
                            )
                        });
                    if pin_locked && target_is_safety {
                        (false, true)
                    } else {
                        let prev = st.adblock.subscriptions.len();
                        st.adblock
                            .subscriptions
                            .retain(|s| s.builtin || s.id != id);
                        if st.adblock.subscriptions.len() != prev {
                            let _ = std::fs::remove_file(
                                adblock::AdblockConfig::subscription_cache_path(id),
                            );
                            st.adblock.save();
                            st.adblock_mtime = adblock::AdblockConfig::mtime();
                            adblock::sync_dynamic_lists(&st.adblock);
                            (true, false)
                        } else {
                            (false, false)
                        }
                    }
                };
                if pin_blocked {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已启用安全过滤 PIN 锁，请先解锁后再移除安全规则订阅".to_string()
                    } else {
                        "Shield PIN is locked — unlock first to remove safety lists".to_string()
                    }));
                } else if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                }
            }
        }
        "ADBLOCK_UPDATE_SUBSCRIPTIONS" => {
            let zh = is_zh_cfg(app_state);
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "正在后台更新广告拦截订阅规则...".to_string()
            } else {
                "Updating adblock filter subscriptions in background...".to_string()
            }));
            adblock::spawn_update_subscriptions(
                std::sync::Arc::clone(app_state),
                proxy.clone(),
                false,
                false,
            );
        }
        "ADBLOCK_ADD_COSMETIC_RULE" => {
            let selector = val["selector"].as_str().unwrap_or("").trim();
            let raw_host = if super::super::security::is_internal_origin(ctx.origin) {
                val["host"].as_str().unwrap_or("").trim().to_string()
            } else {
                adblock::extract_host(ctx.origin)
                    .unwrap_or("")
                    .to_string()
            };
            let (saved, zh) = {
                let mut st = app_state.lock_safe();
                let zh = is_zh_lang(&st.config.language);
                let r = st.adblock.add_cosmetic_rule(&raw_host, selector);
                if r.is_some() {
                    st.adblock_mtime = adblock::AdblockConfig::mtime();
                    adblock::sync_dynamic_lists(&st.adblock);
                    st.sync_dirty_since = Some(std::time::Instant::now());
                }
                (r, zh)
            };
            if let Some(rule) = saved {
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已屏蔽元素规则：{}", rule)
                } else {
                    format!("Blocked element rule: {}", rule)
                }));
            } else {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "选择器格式无效或含不安全字符".to_string()
                } else {
                    "Invalid or unsafe CSS selector".to_string()
                }));
            }
        }
        "ADBLOCK_REMOVE_COSMETIC_RULE" => {
            if let Some(rule) = val["rule"].as_str() {
                let removed = {
                    let mut st = app_state.lock_safe();
                    let r = st.adblock.remove_cosmetic_rule(rule);
                    if r {
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                    r
                };
                if removed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                }
            }
        }
        "POPUP_BLOCKED" => {
            if !adblock::is_popup_blocker_enabled() {
                return true;
            }
            let src_host = val["source_host"]
                .as_str()
                .and_then(adblock::normalize_domain_entry)
                .or_else(|| {
                    adblock::extract_host(ctx.origin).and_then(adblock::normalize_domain_entry)
                })
                .unwrap_or_default();
            if src_host.is_empty() || adblock::is_popup_allowed_for_host(&src_host) {
                return true;
            }
            let raw_target = val["target_url"].as_str().unwrap_or("").trim();
            let target_url = if raw_target.is_empty()
                || raw_target.eq_ignore_ascii_case("about:blank")
                || security::is_safe_external_http_url(raw_target)
            {
                raw_target.chars().take(1024).collect::<String>()
            } else {
                String::new()
            };
            adblock::record_block();
            let _ = proxy.send_event(UserEvent::PopupBlocked {
                win_id: source_win_id,
                source_host: src_host,
                target_url,
            });
        }
        "SHIELD_ALLOW_POPUP_ONCE" => {
            let target_url = val["url"].as_str().unwrap_or("").trim();
            if security::is_safe_external_http_url(target_url) {
                let clean_urls = app_state.lock_safe().config.clean_urls;
                let logical = super::super::url::sanitize_and_clean_url(
                    &super::super::url::normalize_logical_url(target_url),
                    clean_urls,
                );
                let (new_id, nav_url) = tab_manager.lock_safe().new_tab(&logical);
                let _ = proxy.send_event(UserEvent::SwitchTab {
                    win_id: source_win_id,
                    id: new_id,
                    url: nav_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "SHIELD_TRUST_POPUP_SITE" => {
            let zh = is_zh_cfg(app_state);
            if let Some(host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                {
                    let mut st = app_state.lock_safe();
                    if !st.adblock.popup_allowed_domains.contains(&host) {
                        st.adblock.popup_allowed_domains.push(host.clone());
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                }
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let target_url = val["url"].as_str().unwrap_or("").trim();
                if security::is_safe_external_http_url(target_url) {
                    let clean_urls = app_state.lock_safe().config.clean_urls;
                    let logical = super::super::url::sanitize_and_clean_url(
                        &super::super::url::normalize_logical_url(target_url),
                        clean_urls,
                    );
                    let (new_id, nav_url) = tab_manager.lock_safe().new_tab(&logical);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: new_id,
                        url: nav_url,
                    });
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已信任 {} 的弹窗权限", host)
                } else {
                    format!("Popups allowed for {}", host)
                }));
            }
        }
        "SHIELD_TOGGLE_WHITELIST" => {
            let zh = is_zh_cfg(app_state);
            if let Some(host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                let added = {
                    let mut st = app_state.lock_safe();
                    let was_present = st.adblock.whitelisted_domains.contains(&host);
                    if was_present {
                        st.adblock.whitelisted_domains.retain(|d| d != &host);
                    } else {
                        st.adblock.whitelisted_domains.push(host.clone());
                    }
                    st.adblock.save();
                    st.adblock_mtime = adblock::AdblockConfig::mtime();
                    adblock::sync_dynamic_lists(&st.adblock);
                    st.sync_dirty_since = Some(std::time::Instant::now());
                    !was_present
                };
                adblock::clear_blocked_hosts_for_page(&host);
                let _ = proxy.send_event(UserEvent::PageBlockedHostsResult {
                    win_id: source_win_id,
                    host: host.clone(),
                    items: Vec::new(),
                });
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::HardReload {
                    win_id: source_win_id,
                    clear_site_data: false,
                });
                let _ = proxy.send_event(UserEvent::Toast(if added {
                    if zh {
                        format!("已将 {} 加入广告白名单（不再拦截）", host)
                    } else {
                        format!("Added {} to Adblock Allowlist", host)
                    }
                } else if zh {
                    format!("已从广告白名单移除 {}（恢复拦截）", host)
                } else {
                    format!("Removed {} from Adblock Allowlist", host)
                }));
            }
        }
        "SHIELD_ADD_BLACKLIST" => {
            let zh = is_zh_cfg(app_state);
            if let Some(host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                {
                    let mut st = app_state.lock_safe();
                    if !st.adblock.site_blacklist.contains(&host) {
                        st.adblock.site_blacklist.push(host.clone());
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                }
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let cur_url = val["url"]
                    .as_str()
                    .filter(|u| security::is_safe_external_http_url(u))
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("https://{}", host));
                let blocked_url = crate::pages::build_blocked_url("blacklist", &host, &cur_url);
                {
                    let mut tm = tab_manager.lock_safe();
                    let tid = if ctx.source_tab_id == 0 {
                        tm.active_id
                    } else {
                        ctx.source_tab_id
                    };
                    tm.update_tab_info(tid, None, Some(&blocked_url));
                    let other_ids: Vec<(usize, String)> = tm
                        .tabs
                        .iter()
                        .filter(|t| {
                            t.id != tid
                                && adblock::extract_host(&t.url).is_some_and(|h| {
                                    crate::config::privacy_filter::host_matches_domain(
                                        &h.to_ascii_lowercase(),
                                        &host,
                                    )
                                })
                        })
                        .map(|t| (t.id, crate::pages::build_blocked_url("blacklist", &host, &t.url)))
                        .collect();
                    for (oid, bu) in other_ids {
                        tm.update_tab_info(oid, None, Some(&bu));
                    }
                }
                let _ = proxy.send_event(UserEvent::Navigate {
                    win_id: source_win_id,
                    url: blocked_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已将 {} 加入黑名单（彻底禁止访问）", host)
                } else {
                    format!("Added {} to Site Blacklist", host)
                }));
            }
        }
        "SHIELD_REMOVE_BLACKLIST" => {
            let zh = is_zh_cfg(app_state);
            if app_state.lock_safe().is_shield_pin_locked() {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已启用安全过滤 PIN 锁，请前往设置解锁后再移除黑名单".to_string()
                } else {
                    "Shield PIN is locked — unlock in Settings to modify blacklist".to_string()
                }));
                return true;
            }
            if let Some(host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                {
                    let mut st = app_state.lock_safe();
                    let prev = st.adblock.site_blacklist.len();
                    st.adblock.site_blacklist.retain(|d| {
                        d != &host
                            && !crate::config::privacy_filter::host_matches_domain(&host, d)
                    });
                    if st.adblock.site_blacklist.len() != prev {
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                }
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let target_url = val["url"]
                    .as_str()
                    .filter(|u| security::is_safe_external_http_url(u))
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("https://{}", host));
                {
                    let mut tm = tab_manager.lock_safe();
                    let tid = if ctx.source_tab_id == 0 {
                        tm.active_id
                    } else {
                        ctx.source_tab_id
                    };
                    tm.update_tab_info(tid, None, Some(&target_url));
                }
                let _ = proxy.send_event(UserEvent::Navigate {
                    win_id: source_win_id,
                    url: target_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已将 {} 从黑名单移除", host)
                } else {
                    format!("Removed {} from Site Blacklist", host)
                }));
            }
        }
        "SHIELD_ADD_CONTENT_ALLOW" => {
            let zh = is_zh_cfg(app_state);
            if app_state.lock_safe().is_shield_pin_locked() {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已启用安全过滤 PIN 锁，请前往设置解锁后再添加过滤白名单".to_string()
                } else {
                    "Shield PIN is locked — unlock in Settings to modify content allowlist".to_string()
                }));
                return true;
            }
            if let Some(host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                {
                    let mut st = app_state.lock_safe();
                    if !st.adblock.content_filter_allowlist.contains(&host) {
                        st.adblock.content_filter_allowlist.push(host.clone());
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                }
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let target_url = val["url"]
                    .as_str()
                    .filter(|u| security::is_safe_external_http_url(u))
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("https://{}", host));
                {
                    let mut tm = tab_manager.lock_safe();
                    let tid = if ctx.source_tab_id == 0 {
                        tm.active_id
                    } else {
                        ctx.source_tab_id
                    };
                    tm.update_tab_info(tid, None, Some(&target_url));
                }
                let _ = proxy.send_event(UserEvent::Navigate {
                    win_id: source_win_id,
                    url: target_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已将 {} 加入内容过滤白名单", host)
                } else {
                    format!("Added {} to Content Filter Allowlist", host)
                }));
            }
        }
        "GET_PAGE_BLOCKED_HOSTS" => {
            let page_host = val["host"]
                .as_str()
                .and_then(adblock::normalize_domain_entry)
                .unwrap_or_default();
            let items = if page_host.is_empty() {
                Vec::new()
            } else {
                adblock::get_blocked_hosts_for_page(&page_host)
            };
            let _ = proxy.send_event(UserEvent::PageBlockedHostsResult {
                win_id: source_win_id,
                host: page_host,
                items,
            });
        }
        "SHIELD_ALLOW_THIRD_PARTY_HOST" => {
            let zh = is_zh_cfg(app_state);
            if let Some(target_host) = val["host"].as_str().and_then(adblock::normalize_domain_entry) {
                let page_host = val["page_host"]
                    .as_str()
                    .and_then(adblock::normalize_domain_entry)
                    .unwrap_or_default();
                {
                    let mut st = app_state.lock_safe();
                    if !st.adblock.whitelisted_domains.contains(&target_host) {
                        st.adblock.whitelisted_domains.push(target_host.clone());
                        st.adblock.save();
                        st.adblock_mtime = adblock::AdblockConfig::mtime();
                        adblock::sync_dynamic_lists(&st.adblock);
                        st.sync_dirty_since = Some(std::time::Instant::now());
                    }
                }
                if !page_host.is_empty() {
                    adblock::clear_blocked_hosts_for_page(&page_host);
                    let _ = proxy.send_event(UserEvent::PageBlockedHostsResult {
                        win_id: source_win_id,
                        host: page_host.clone(),
                        items: Vec::new(),
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::HardReload {
                    win_id: source_win_id,
                    clear_site_data: false,
                });
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已单独放行第三方域名：{}", target_host)
                } else {
                    format!("Allowed third-party domain: {}", target_host)
                }));
            }
        }
        "SHIELD_SET_PIN" => {
            let zh = is_zh_cfg(app_state);
            let pin = val["pin"].as_str().unwrap_or("").trim().to_string();
            if app_state.lock_safe().is_shield_pin_locked() {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "请先输入当前 PIN 解锁后再修改密码".to_string()
                } else {
                    "Unlock your current Shield PIN first".to_string()
                }));
                return true;
            }
            if pin.len() < 4
                || pin.len() > 12
                || !pin.bytes().all(|b| b.is_ascii_alphanumeric())
            {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "PIN 需为 4–12 位数字或字母".to_string()
                } else {
                    "PIN must be 4–12 alphanumeric characters".to_string()
                }));
                return true;
            }
            let app_state_bg = std::sync::Arc::clone(app_state);
            let proxy_bg = proxy.clone();
            std::thread::spawn(move || {
                match crate::config::hash_shield_pin(&pin) {
                    Some(hashed) => {
                        let mut st = app_state_bg.lock_safe();
                        if st.is_shield_pin_locked() {
                            drop(st);
                            let _ = proxy_bg.send_event(UserEvent::Toast(if zh {
                                "请先输入当前 PIN 解锁后再修改密码".to_string()
                            } else {
                                "Unlock your current Shield PIN first".to_string()
                            }));
                            return;
                        }
                        st.config.shield_pin_hash = hashed;
                        st.config.save();
                        st.config_mtime = AppConfig::mtime();
                        st.lock_shield_pin_now();
                        drop(st);
                        let _ = proxy_bg.send_event(UserEvent::SyncConfig);
                        let _ = proxy_bg.send_event(UserEvent::Toast(if zh {
                            "安全过滤 PIN 锁已启用并立即锁定".to_string()
                        } else {
                            "Shield PIN lock enabled and locked".to_string()
                        }));
                    }
                    None => {
                        let _ = proxy_bg.send_event(UserEvent::Toast(if zh {
                            "PIN 需为 4–12 位数字或字母".to_string()
                        } else {
                            "PIN must be 4–12 alphanumeric characters".to_string()
                        }));
                    }
                }
            });
        }
        "SHIELD_VERIFY_PIN" => {
            use std::sync::{Mutex, OnceLock};
            use std::time::{Duration, Instant};
            static PIN_GUARD: OnceLock<Mutex<(u32, Option<Instant>)>> = OnceLock::new();
            let guard = PIN_GUARD.get_or_init(|| Mutex::new((0, None)));
            let zh = is_zh_cfg(app_state);
            let wait_secs = {
                let g = guard.lock().unwrap_or_else(|e| e.into_inner());
                g.1.and_then(|until| until.checked_duration_since(Instant::now()))
                    .map(|d| d.as_secs().max(1))
            };
            if let Some(secs) = wait_secs {
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("PIN 尝试过于频繁，请 {} 秒后再试", secs)
                } else {
                    format!("Too many PIN attempts — retry in {}s", secs)
                }));
                return true;
            }
            let pin = val["pin"].as_str().unwrap_or("").trim().to_string();
            let stored_hash = app_state.lock_safe().config.shield_pin_hash.clone();
            let app_state_bg = std::sync::Arc::clone(app_state);
            let proxy_bg = proxy.clone();
            std::thread::spawn(move || {
                let ok = crate::config::verify_shield_pin(&pin, &stored_hash);
                if ok {
                    app_state_bg
                        .lock_safe()
                        .unlock_shield_pin_for(Duration::from_secs(300));
                }
                {
                    let mut g = guard.lock().unwrap_or_else(|e| e.into_inner());
                    if ok {
                        g.0 = 0;
                        g.1 = None;
                    } else {
                        g.0 = g.0.saturating_add(1);
                        if g.0 >= 5 {
                            let shift = (g.0 - 5).min(4);
                            let cooldown = (15u64 << shift).min(300);
                            g.1 = Some(Instant::now() + Duration::from_secs(cooldown));
                        }
                    }
                }
                let _ = proxy_bg.send_event(UserEvent::SyncConfig);
                let _ = proxy_bg.send_event(UserEvent::Toast(if ok {
                    if zh {
                        "PIN 验证通过，已临时解锁 5 分钟".to_string()
                    } else {
                        "PIN verified — unlocked for 5 minutes".to_string()
                    }
                } else if zh {
                    "PIN 不正确，请重试".to_string()
                } else {
                    "Incorrect Shield PIN".to_string()
                }));
            });
        }
        "SHIELD_LOCK_PIN" => {
            let zh = is_zh_cfg(app_state);
            {
                let mut st = app_state.lock_safe();
                st.lock_shield_pin_now();
            }
            let _ = proxy.send_event(UserEvent::SyncConfig);
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "安全过滤 PIN 锁已立即锁定".to_string()
            } else {
                "Shield PIN locked".to_string()
            }));
        }
        "SHIELD_REMOVE_PIN" => {
            let zh = is_zh_cfg(app_state);
            let removed = {
                let mut st = app_state.lock_safe();
                if st.is_shield_pin_locked() {
                    false
                } else {
                    st.config.shield_pin_hash.clear();
                    st.config.save();
                    st.config_mtime = AppConfig::mtime();
                    st.lock_shield_pin_now();
                    true
                }
            };
            let _ = proxy.send_event(UserEvent::SyncConfig);
            let _ = proxy.send_event(UserEvent::Toast(if removed {
                if zh {
                    "已移除安全过滤 PIN 锁".to_string()
                } else {
                    "Shield PIN lock removed".to_string()
                }
            } else if zh {
                "请先输入当前 PIN 解锁后再移除".to_string()
            } else {
                "Unlock Shield PIN first before removing it".to_string()
            }));
        }
        "SET_SITE_PERMISSION" => {
            if let (Some(origin), Some(kind), Some(state)) = (
                val["origin"].as_str(),
                val["kind"].as_str(),
                val["state"].as_str(),
            ) {
                let changed = {
                    let mut locked = app_state.lock_safe();
                    let c = locked.site_permissions.set(origin, kind, state);
                    if c {
                        locked.permissions_mtime = SitePermissionsStore::mtime();
                    }
                    c
                };
                if changed {
                    #[cfg(target_os = "android")]
                    {
                        crate::util::flush_pending_writes();
                        let tok_js = serde_json::to_string(security::bridge_token())
                            .unwrap_or_else(|_| "\"\"".to_string());
                        let _ = proxy.send_event(UserEvent::EvalScript {
                            win_id: source_win_id,
                            script: format!(
                                "window.__fynexo_android_sync_settings__ && window.__fynexo_android_sync_settings__({});",
                                tok_js
                            ),
                        });
                    }
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "CLEAR_SITE_PERMISSIONS" => {
            let origin_opt = val["origin"].as_str().filter(|s| !s.trim().is_empty());
            let (changed, zh) = {
                let mut locked = app_state.lock_safe();
                let c = match origin_opt {
                    Some(orig) => locked.site_permissions.clear_origin(orig),
                    None => locked.site_permissions.clear_all(),
                };
                if c {
                    locked.permissions_mtime = SitePermissionsStore::mtime();
                }
                (c, is_zh_lang(&locked.config.language))
            };
            if changed {
                #[cfg(target_os = "android")]
                {
                    crate::util::flush_pending_writes();
                    let tok_js = serde_json::to_string(security::bridge_token())
                        .unwrap_or_else(|_| "\"\"".to_string());
                    let _ = proxy.send_event(UserEvent::EvalScript {
                        win_id: source_win_id,
                        script: format!(
                            "window.__fynexo_android_sync_settings__ && window.__fynexo_android_sync_settings__({});",
                            tok_js
                        ),
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已重置网站权限".to_string()
                } else {
                    "Site permissions reset".to_string()
                }));
            }
        }
        "CREATE_PROFILE" => {
            if let Some(name) = val["name"].as_str() {
                let zh = is_zh_cfg(app_state);
                let color = val["color"].as_str();
                match create_profile(name, color) {
                    Ok(entry) => {
                        let display = entry.name.clone();
                        let mut locked = app_state.lock_safe();
                        locked.profiles = load_profiles();
                        drop(locked);
                        let _ = proxy.send_event(UserEvent::SyncConfig);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            format!("已创建配置文件「{}」", display)
                        } else {
                            format!("Created profile '{}'", display)
                        }));
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::Toast(e));
                    }
                }
            }
        }
        "DELETE_PROFILE" => {
            if let Some(id) = val["id"].as_str() {
                let (active_id, zh) = {
                    let st = app_state.lock_safe();
                    (st.active_profile_id.clone(), is_zh_lang(&st.config.language))
                };
                if id == active_id {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "无法删除当前正在使用的配置文件".to_string()
                    } else {
                        "Cannot delete the active profile".to_string()
                    }));
                } else {
                    match delete_profile(id) {
                        Ok(true) => {
                            let mut locked = app_state.lock_safe();
                            locked.profiles = load_profiles();
                            drop(locked);
                            let _ = proxy.send_event(UserEvent::SyncConfig);
                            let _ = proxy.send_event(UserEvent::Toast(if zh {
                                "已删除配置文件".to_string()
                            } else {
                                "Profile deleted".to_string()
                            }));
                        }
                        Ok(false) => {}
                        Err(e) => {
                            let _ = proxy.send_event(UserEvent::Toast(e));
                        }
                    }
                }
            }
        }
        "LAUNCH_PROFILE" => {
            if let Some(id) = val["id"].as_str() {
                let zh = is_zh_cfg(app_state);
                match launch_profile_process(id) {
                    Ok(()) => {
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "正在独立窗口中启动配置文件...".to_string()
                        } else {
                            "Launching profile window...".to_string()
                        }));
                    }
                    Err(e) => {
                        let _ = proxy.send_event(UserEvent::Toast(e));
                    }
                }
            }
        }
        "REGISTER_DEFAULT_BROWSER" => {
            let zh = is_zh_cfg(app_state);
            match super::super::os_integration::register_default_browser_and_open_settings() {
                Ok(()) => {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "已注册 Fynexo，请在系统默认应用中选择设为默认".to_string()
                    } else {
                        "Fynexo registered — select it in Windows Default Apps".to_string()
                    }));
                }
                Err(e) => {
                    let _ = proxy.send_event(UserEvent::Toast(e));
                }
            }
        }
        "CHECK_APP_UPDATE" => {
            spawn_app_update_check(source_win_id, proxy.clone());
        }
        "PATCH_HUD_PREFS" => {
            let mut config_dirty = false;
            let mut styles_dirty = false;
            let mut rules_dirty = false;
            let mut adblock_filters_dirty = false;
            let mut clear_local_certs = false;
            let mut next_incognito: Option<bool> = None;
            let mut next_ua: Option<Option<String>> = None;

            {
                let mut locked = app_state.lock_safe();
                if let Some(v) = val["force_dark"].as_bool() {
                    if locked.config.force_dark != v {
                        locked.config.force_dark = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["adblock"].as_bool() {
                    if locked.config.adblock != v {
                        locked.config.adblock = v;
                        adblock::set_enabled(v);
                        adblock_filters_dirty = true;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["popup_blocker"].as_bool() {
                    if locked.config.popup_blocker != v {
                        locked.config.popup_blocker = v;
                        adblock::set_popup_blocker_enabled(v);
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["allow_insecure_localhost"].as_bool() {
                    if locked.config.allow_insecure_localhost != v {
                        if locked.config.allow_insecure_localhost && !v {
                            clear_local_certs = true;
                        }
                        locked.config.allow_insecure_localhost = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["adblock_strict_third_party"].as_bool() {
                    if locked.config.adblock_strict_third_party != v {
                        locked.config.adblock_strict_third_party = v;
                        adblock::set_strict_third_party_enabled(v);
                        adblock_filters_dirty = true;
                        config_dirty = true;
                    }
                }
                if let Some(raw_cf) = val["content_filter_mode"].as_str() {
                    if !locked.is_shield_pin_locked() {
                        let norm_cf = AppConfig::normalize_content_filter_mode(raw_cf);
                        if locked.config.content_filter_mode != norm_cf {
                            locked.config.content_filter_mode = norm_cf.to_string();
                            adblock::set_content_filter_mode(norm_cf);
                            config_dirty = true;
                        }
                    }
                }
                if let Some(v) = val["https_first"].as_bool() {
                    if locked.config.https_first != v {
                        locked.config.https_first = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["clean_urls"].as_bool() {
                    if locked.config.clean_urls != v {
                        locked.config.clean_urls = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["selection_popup"].as_bool() {
                    if locked.config.selection_popup != v {
                        locked.config.selection_popup = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["ask_download_location"].as_bool() {
                    if locked.config.ask_download_location != v {
                        locked.config.ask_download_location = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["confirm_window_close"].as_bool() {
                    if locked.config.confirm_window_close != v {
                        locked.config.confirm_window_close = v;
                        config_dirty = true;
                    }
                }
                if let Some(raw_tp) = val["translate_provider"].as_str() {
                    let norm_tp = AppConfig::normalize_translate_provider(raw_tp);
                    if locked.config.translate_provider != norm_tp {
                        locked.config.translate_provider = norm_tp.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["incognito"].as_bool() {
                    if locked.config.incognito != v {
                        locked.config.incognito = v;
                        next_incognito = Some(v);
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["onboarding_completed"].as_bool() {
                    if locked.config.onboarding_completed != v {
                        locked.config.onboarding_completed = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["filter_nsfw_history"].as_bool() {
                    if locked.config.filter_nsfw_history != v {
                        locked.config.filter_nsfw_history = v;
                        config_dirty = true;
                    }
                }
                if let Some(v) = val["filter_nsfw_session"].as_bool() {
                    if locked.config.filter_nsfw_session != v {
                        locked.config.filter_nsfw_session = v;
                        config_dirty = true;
                    }
                }
                if let Some(raw_lang) = val["language"].as_str() {
                    let norm_lang = if raw_lang.trim().eq_ignore_ascii_case("en") {
                        "en"
                    } else {
                        "zh"
                    };
                    if locked.config.language != norm_lang {
                        locked.config.language = norm_lang.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(raw_mode) = val["active_mode"].as_str() {
                    let norm_mode = raw_mode.trim().to_ascii_lowercase();
                    if !norm_mode.is_empty() && locked.config.active_mode != norm_mode {
                        locked.config.active_mode = norm_mode;
                        config_dirty = true;
                    }
                }
                if let Some(raw_ua_mode) = val["user_agent_mode"].as_str() {
                    let norm_ua = match raw_ua_mode.trim().to_ascii_lowercase().as_str() {
                        "desktop" => "desktop",
                        "mobile" => "mobile",
                        "custom" => "custom",
                        _ => "default",
                    };
                    if locked.config.user_agent_mode != norm_ua {
                        locked.config.user_agent_mode = norm_ua.to_string();
                        next_ua = Some(locked.config.resolved_user_agent());
                        config_dirty = true;
                    }
                }
                if let Some(raw_wmode) = val["window_mode"].as_str() {
                    let norm_wm = if raw_wmode.trim().eq_ignore_ascii_case("single") {
                        "single"
                    } else {
                        "multi"
                    };
                    if locked.config.window_mode != norm_wm {
                        locked.config.window_mode = norm_wm.to_string();
                        config_dirty = true;
                    }
                }
                type ConfigBoolSlot = (&'static str, fn(&mut AppConfig) -> &mut bool);
                let ext_fields: [ConfigBoolSlot; 7] = [
                    ("ext_side_panel", |c| &mut c.ext_side_panel),
                    ("ext_reader_mode", |c| &mut c.ext_reader_mode),
                    ("ext_yt_ad_skipper", |c| &mut c.ext_yt_ad_skipper),
                    ("ext_gh_harmonizer", |c| &mut c.ext_gh_harmonizer),
                    ("ext_media_booster", |c| &mut c.ext_media_booster),
                    ("ext_userscript_engine", |c| &mut c.ext_userscript_engine),
                    ("ext_mouse_gestures", |c| &mut c.ext_mouse_gestures),
                ];
                for (key, slot) in ext_fields {
                    if let Some(v) = val[key].as_bool() {
                        let target = slot(&mut locked.config);
                        if *target != v {
                            *target = v;
                            config_dirty = true;
                        }
                    }
                }
                if let Some(ov_obj) = val.get("site_override").and_then(|v| v.as_object()) {
                    if let Some(raw_dom) = ov_obj.get("domain").and_then(|v| v.as_str()) {
                        let domain = raw_dom.trim().to_ascii_lowercase();
                        if !domain.is_empty() {
                            let mut entry = locked
                                .config
                                .site_overrides
                                .get(&domain)
                                .cloned()
                                .unwrap_or_default();
                            if let Some(zoom_val) = ov_obj.get("zoom") {
                                if zoom_val.is_null() {
                                    entry.zoom = None;
                                } else if let Some(z) = zoom_val.as_f64() {
                                    if z <= 0.0 || !z.is_finite() {
                                        entry.zoom = None;
                                    } else {
                                        entry.zoom =
                                            Some((z.clamp(0.5, 2.5) * 100.0).round() / 100.0);
                                    }
                                }
                            }
                            if let Some(dm) = ov_obj.get("dark_mode").and_then(|v| v.as_str()) {
                                let norm_dm = match dm.trim().to_ascii_lowercase().as_str() {
                                    "on" => "on",
                                    "off" => "off",
                                    _ => "auto",
                                };
                                entry.dark_mode = if norm_dm == "auto" {
                                    String::new()
                                } else {
                                    norm_dm.to_string()
                                };
                            }
                            if let Some(sc) = ov_obj.get("super_copy").and_then(|v| v.as_bool()) {
                                entry.super_copy = sc;
                            }
                            if let Some(rate_val) = ov_obj.get("media_rate") {
                                if rate_val.is_null() {
                                    entry.media_rate = None;
                                } else if let Some(r) = rate_val.as_f64() {
                                    if !r.is_finite() || (r - 1.0).abs() < 0.01 {
                                        entry.media_rate = None;
                                    } else {
                                        entry.media_rate =
                                            Some((r.clamp(0.25, 4.0) * 100.0).round() / 100.0);
                                    }
                                }
                            }
                            let empty_dark =
                                entry.dark_mode.is_empty() || entry.dark_mode == "auto";
                            if entry.zoom.is_none()
                                && empty_dark
                                && !entry.super_copy
                                && entry.media_rate.is_none()
                            {
                                if locked.config.site_overrides.remove(&domain).is_some() {
                                    config_dirty = true;
                                }
                            } else if locked.config.site_overrides.get(&domain) != Some(&entry) {
                                locked.config.site_overrides.insert(domain, entry);
                                config_dirty = true;
                            }
                        }
                    }
                }
                if let Some(preset_raw) = val["perf_preset"].as_str() {
                    let norm_p = AppConfig::normalize_perf_preset(preset_raw);
                    if norm_p != "custom" {
                        locked.config.apply_perf_preset(norm_p);
                        config_dirty = true;
                    } else if locked.config.perf_preset != "custom" {
                        locked.config.perf_preset = "custom".to_string();
                        config_dirty = true;
                    }
                }
                let perf_bools: [ConfigBoolSlot; 6] = [
                    ("efficiency_mode", |c| &mut c.efficiency_mode),
                    ("auto_trim_ram", |c| &mut c.auto_trim_ram),
                    ("enforce_perf", |c| &mut c.enforce_perf),
                    ("reduce_animations", |c| &mut c.reduce_animations),
                    ("hw_accel", |c| &mut c.hw_accel),
                    ("chrome_extensions_enabled", |c| &mut c.chrome_extensions_enabled),
                ];
                for (key, slot) in perf_bools {
                    if let Some(v) = val[key].as_bool() {
                        let target = slot(&mut locked.config);
                        if *target != v {
                            *target = v;
                            config_dirty = true;
                        }
                    }
                }
                if let Some(mins) = val["tab_sleep_minutes"].as_u64() {
                    let clamped = (mins as u32).min(240);
                    if locked.config.tab_sleep_minutes != clamped {
                        locked.config.tab_sleep_minutes = clamped;
                        config_dirty = true;
                    }
                }
                if let Some(mode_raw) = val["tab_cache_mode"].as_str() {
                    let norm = AppConfig::normalize_tab_cache_mode(mode_raw);
                    if locked.config.tab_cache_mode != norm {
                        locked.config.tab_cache_mode = norm.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(engine_id) = val["search_engine"].as_str() {
                    if locked.config.search_engines.iter().any(|e| e.id == engine_id)
                        && locked.config.search_engine != engine_id
                    {
                        locked.config.search_engine = engine_id.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(bb_raw) = val["bookmarks_bar"].as_str() {
                    let norm_bb = match bb_raw.trim().to_ascii_lowercase().as_str() {
                        "always" => Some("always"),
                        "hidden" => Some("hidden"),
                        "newtab" => Some("newtab"),
                        _ => None,
                    };
                    if let Some(bb) = norm_bb {
                        if locked.styles.topbar.bookmarks_bar != bb {
                            locked.styles.topbar.bookmarks_bar = bb.to_string();
                            styles_dirty = true;
                        }
                    }
                }
                if let Some(arr) = val.get("toolbar_items").and_then(|v| v.as_array()) {
                    let mut cleaned: Vec<String> = Vec::new();
                    for item in arr {
                        if let Some(raw_k) = item.as_str() {
                            let k = raw_k.trim().to_ascii_lowercase();
                            if matches!(
                                k.as_str(),
                                "shield" | "vault" | "downloads" | "extensions" | "split"
                            ) && !cleaned.contains(&k)
                            {
                                cleaned.push(k);
                            }
                        }
                    }
                    if locked.styles.topbar.toolbar_items != cleaned {
                        locked.styles.topbar.toolbar_items = cleaned;
                        styles_dirty = true;
                    }
                }
                if let Some(arr) = val.get("side_panel_items").and_then(|v| v.as_array()) {
                    let mut cleaned: Vec<String> = Vec::new();
                    for item in arr {
                        if let Some(raw_k) = item.as_str() {
                            let k = raw_k.trim().to_ascii_lowercase();
                            if matches!(
                                k.as_str(),
                                "notes" | "reading" | "bookmarks" | "history"
                            ) && !cleaned.contains(&k)
                            {
                                cleaned.push(k);
                            }
                        }
                    }
                    if locked.config.side_panel_items != cleaned {
                        locked.config.side_panel_items = cleaned;
                        config_dirty = true;
                    }
                }
                if let Some(arr) = val.get("web_panels").and_then(|v| v.as_array()) {
                    let mut cleaned: Vec<crate::config::WebPanelItem> = Vec::new();
                    for (idx, item) in arr.iter().enumerate() {
                        if cleaned.len() >= 20 {
                            break;
                        }
                        let raw_url = item
                            .get("url")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim();
                        if !security::is_safe_external_http_url(raw_url) {
                            continue;
                        }
                        let raw_label = item
                            .get("label")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim();
                        let label: String = raw_label
                            .chars()
                            .filter(|c| !c.is_control())
                            .take(60)
                            .collect();
                        let raw_id = item
                            .get("id")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim();
                        let id: String = if raw_id.is_empty() {
                            format!("wp-{}-{}", crate::config::now_unix_secs(), idx)
                        } else {
                            raw_id
                                .chars()
                                .filter(|c| !c.is_control())
                                .take(64)
                                .collect()
                        };
                        let url: String = raw_url
                            .chars()
                            .filter(|c| !c.is_control())
                            .take(2048)
                            .collect();
                        let final_label = if label.is_empty() {
                            adblock::extract_host(&url)
                                .unwrap_or("Web Panel")
                                .to_string()
                        } else {
                            label
                        };
                        if !cleaned.iter().any(|x| x.id == id) {
                            cleaned.push(crate::config::WebPanelItem {
                                id,
                                label: final_label,
                                url,
                            });
                        }
                    }
                    if locked.config.web_panels != cleaned {
                        locked.config.web_panels = cleaned;
                        config_dirty = true;
                    }
                }
                if let Some(side_raw) = val["side_panel_side"].as_str() {
                    let norm_side = if side_raw.trim().eq_ignore_ascii_case("right") {
                        "right"
                    } else {
                        "left"
                    };
                    if locked.config.side_panel_side != norm_side {
                        locked.config.side_panel_side = norm_side.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(mode_raw) = val["side_panel_mode"].as_str() {
                    let norm_mode = if mode_raw.trim().eq_ignore_ascii_case("off") {
                        "off"
                    } else {
                        "on"
                    };
                    if locked.config.side_panel_mode != norm_mode {
                        locked.config.side_panel_mode = norm_mode.to_string();
                        config_dirty = true;
                    }
                }
                if let Some(layout_raw) = val["topbar_layout"]
                    .as_str()
                    .or_else(|| val["layout"].as_str())
                {
                    let norm_l = match layout_raw.trim().to_ascii_lowercase().as_str() {
                        "deck" => Some("deck"),
                        "single" | "compact" => Some("single"),
                        "vertical" => Some("vertical"),
                        _ => None,
                    };
                    if let Some(l) = norm_l {
                        if locked.styles.topbar.layout != l {
                            locked.styles.topbar.layout = l.to_string();
                            styles_dirty = true;
                        }
                    }
                }
                if let Some(v) = val["vertical_auto_expand"].as_bool() {
                    if locked.styles.topbar.vertical_auto_expand != v {
                        locked.styles.topbar.vertical_auto_expand = v;
                        styles_dirty = true;
                    }
                }
                if let Some(theme_raw) = val["theme"].as_str() {
                    let tid = theme_raw.trim();
                    if !tid.is_empty() {
                        if let Some(found_theme) = locked.themes.iter().find(|t| t.id == tid).cloned() {
                            if locked.config.theme != tid || locked.config.theme_schedule_mode != "manual" {
                                locked.config.theme = tid.to_string();
                                locked.config.theme_schedule_mode = "manual".to_string();
                                config_dirty = true;
                            }
                            if locked.styles.colors.use_custom_colors {
                                let preserved_accent = locked.styles.colors.accent.trim().to_string();
                                locked.styles.colors = Default::default();
                                if !preserved_accent.is_empty() {
                                    locked.styles.colors.use_custom_colors = true;
                                    locked.styles.colors.accent = preserved_accent;
                                }
                                styles_dirty = true;
                            }
                            if let Some(ref bundle) = found_theme.styles {
                                bundle.apply_to(&mut locked.styles);
                                styles_dirty = true;
                            }
                        }
                    }
                }
                if let Some(acc_raw) = val["accent_color"].as_str() {
                    let acc = acc_raw.trim();
                    let is_hex = acc.len() == 7
                        && acc.starts_with('#')
                        && acc[1..].chars().all(|c| c.is_ascii_hexdigit());
                    if is_hex {
                        locked.styles.colors.use_custom_colors = true;
                        locked.styles.colors.accent = acc.to_string();
                        locked.styles.colors.accent_bg.clear();
                        styles_dirty = true;
                    }
                }
                if let Some(preset_raw) = val["ui_preset"].as_str() {
                    match preset_raw.trim().to_ascii_lowercase().as_str() {
                        "compact" => {
                            locked.styles.topbar.layout = "compact".to_string();
                            locked.styles.topbar.height = "40px".to_string();
                            locked.styles.topbar.titlebar_height = "36px".to_string();
                            locked.styles.topbar.button_radius = "7px".to_string();
                            locked.styles.topbar.background = "var(--fnx-bg)".to_string();
                            locked.styles.topbar.custom_css.clear();
                            locked.styles.tabs.height = "30px".to_string();
                            locked.styles.tabs.border_radius = "7px".to_string();
                            locked.styles.tabs.gap = "4px".to_string();
                            locked.styles.address_bar.border_radius = "7px".to_string();
                            locked.styles.address_bar.height = "30px".to_string();
                            styles_dirty = true;
                        }
                        "deck" => {
                            locked.styles.topbar.layout = "deck".to_string();
                            locked.styles.topbar.height = "36px".to_string();
                            locked.styles.topbar.titlebar_height = "36px".to_string();
                            locked.styles.topbar.button_radius = "7px".to_string();
                            locked.styles.topbar.background = "var(--fnx-bg)".to_string();
                            locked.styles.topbar.custom_css.clear();
                            locked.styles.tabs.height = "28px".to_string();
                            locked.styles.tabs.border_radius = "7px".to_string();
                            locked.styles.tabs.gap = "4px".to_string();
                            locked.styles.address_bar.border_radius = "7px".to_string();
                            locked.styles.address_bar.height = "28px".to_string();
                            styles_dirty = true;
                        }
                        "pill" => {
                            locked.styles.topbar.layout = "deck".to_string();
                            locked.styles.topbar.height = "36px".to_string();
                            locked.styles.topbar.titlebar_height = "36px".to_string();
                            locked.styles.topbar.button_radius = "999px".to_string();
                            locked.styles.tabs.height = "28px".to_string();
                            locked.styles.tabs.border_radius = "999px".to_string();
                            locked.styles.tabs.gap = "6px".to_string();
                            locked.styles.address_bar.border_radius = "999px".to_string();
                            locked.styles.address_bar.height = "28px".to_string();
                            styles_dirty = true;
                        }
                        "vertical" => {
                            locked.styles.topbar.layout = "vertical".to_string();
                            locked.styles.topbar.vertical_width = "216px".to_string();
                            locked.styles.topbar.height = "40px".to_string();
                            locked.styles.topbar.titlebar_height = "36px".to_string();
                            locked.styles.tabs.height = "30px".to_string();
                            locked.styles.tabs.border_radius = "7px".to_string();
                            locked.styles.tabs.gap = "4px".to_string();
                            locked.styles.address_bar.border_radius = "7px".to_string();
                            locked.styles.address_bar.height = "30px".to_string();
                            styles_dirty = true;
                        }
                        "glass" => {
                            locked.styles.topbar.height = "40px".to_string();
                            locked.styles.topbar.titlebar_height = "36px".to_string();
                            locked.styles.topbar.background =
                                "color-mix(in srgb, var(--fnx-panel) 76%, transparent)".to_string();
                            locked.styles.topbar.custom_css =
                                "backdrop-filter: blur(16px) saturate(140%); -webkit-backdrop-filter: blur(16px) saturate(140%);".to_string();
                            locked.styles.tabs.height = "30px".to_string();
                            locked.styles.tabs.border_radius = "10px".to_string();
                            locked.styles.address_bar.border_radius = "10px".to_string();
                            locked.styles.address_bar.height = "30px".to_string();
                            styles_dirty = true;
                        }
                        _ => {}
                    }
                }
                if let Some(tb_obj) = val.get("toolbar_btn").and_then(|v| v.as_object()) {
                    let k = tb_obj.get("key").and_then(|v| v.as_str()).unwrap_or("");
                    if let Some(vis) = tb_obj.get("visible").and_then(|v| v.as_bool()) {
                        match k {
                            "copy" => {
                                locked.styles.topbar.show_copy_btn = vis;
                                styles_dirty = true;
                            }
                            "star" => {
                                locked.styles.topbar.show_star_btn = vis;
                                styles_dirty = true;
                            }
                            "shield" => {
                                locked.styles.topbar.show_shield_btn = vis;
                                styles_dirty = true;
                            }
                            "downloads" => {
                                locked.styles.topbar.show_downloads_btn = vis;
                                styles_dirty = true;
                            }
                            _ => {}
                        }
                    }
                }
                if let Some(v) = val["mobile_auto_hide_on_scroll"].as_bool() {
                    if locked.styles.mobile_bar.auto_hide_on_scroll != v {
                        locked.styles.mobile_bar.auto_hide_on_scroll = v;
                        styles_dirty = true;
                    }
                }
                if let Some(nt_obj) = val.get("newtab_prefs").and_then(|v| v.as_object()) {
                    if let Some(v) = nt_obj.get("show_clock").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_clock = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("use_24h_clock").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.use_24h_clock = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_greeting").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_greeting = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_shortcuts").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_shortcuts = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("shortcuts_columns").and_then(|v| v.as_u64()) {
                        let cols = (v as u8).min(6);
                        locked.styles.newtab.shortcuts_columns = if cols == 1 { 0 } else { cols };
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_history").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_history = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_bangs").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_bangs = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("background_image").and_then(|v| v.as_str()) {
                        let trimmed = v.trim();
                        if trimmed.len() <= 512 && !trimmed.contains('<') && !trimmed.contains('>') {
                            locked.styles.newtab.background_image = trimmed.to_string();
                            styles_dirty = true;
                        }
                    }
                    if let Some(v) = nt_obj.get("background_dim").and_then(|v| v.as_u64()) {
                        locked.styles.newtab.background_dim = (v as u8).min(90);
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_notes_widget").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_notes_widget = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_pomodoro_widget").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_pomodoro_widget = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("show_stats_widget").and_then(|v| v.as_bool()) {
                        locked.styles.newtab.show_stats_widget = v;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("notes_text").and_then(|v| v.as_str()) {
                        let mut s = v.to_string();
                        if s.len() > 8192 {
                            let mut end = 8192;
                            while end > 0 && !s.is_char_boundary(end) {
                                end -= 1;
                            }
                            s.truncate(end);
                        }
                        locked.styles.newtab.notes_text = s;
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("content_align").and_then(|v| v.as_str()) {
                        locked.styles.newtab.content_align = match v.trim().to_ascii_lowercase().as_str() {
                            "top" => "top".to_string(),
                            "bottom" => "bottom".to_string(),
                            _ => "center".to_string(),
                        };
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("background_blur").and_then(|v| v.as_u64()) {
                        locked.styles.newtab.background_blur = (v as u8).min(24);
                        styles_dirty = true;
                    }
                    if let Some(v) = nt_obj.get("shortcut_icon_style").and_then(|v| v.as_str()) {
                        locked.styles.newtab.shortcut_icon_style = match v.trim().to_ascii_lowercase().as_str() {
                            "monogram" => "monogram".to_string(),
                            "minimal" => "minimal".to_string(),
                            _ => "favicon".to_string(),
                        };
                        styles_dirty = true;
                    }
                }
                if let Some(rd_obj) = val.get("reader_prefs").and_then(|v| v.as_object()) {
                    if let Some(v) = rd_obj.get("theme").and_then(|v| v.as_str()) {
                        locked.styles.reader.theme = v.to_string();
                        styles_dirty = true;
                    }
                    if let Some(v) = rd_obj.get("font_family").and_then(|v| v.as_str()) {
                        locked.styles.reader.font_family = v.to_string();
                        styles_dirty = true;
                    }
                    if let Some(v) = rd_obj.get("font_size").and_then(|v| v.as_u64()) {
                        locked.styles.reader.font_size = (v as u8).clamp(14, 28);
                        styles_dirty = true;
                    }
                    if let Some(v) = rd_obj.get("line_height").and_then(|v| v.as_f64()) {
                        locked.styles.reader.line_height = v as f32;
                        styles_dirty = true;
                    }
                    if let Some(v) = rd_obj.get("max_width").and_then(|v| v.as_u64()) {
                        locked.styles.reader.max_width = (v as u16).clamp(520, 1040);
                        styles_dirty = true;
                    }
                    if styles_dirty {
                        locked.styles.reader.sanitize();
                    }
                }
                if let Some(boost_obj) = val.get("site_boost").and_then(|v| v.as_object()) {
                    let domain = boost_obj
                        .get("domain")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_ascii_lowercase()
                        .trim_start_matches("www.")
                        .to_string();
                    let css = boost_obj
                        .get("css")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim();
                    let valid_dom = !domain.is_empty()
                        && domain.len() <= 128
                        && !domain.contains('*')
                        && domain
                            .chars()
                            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | ':'));
                    let css_lower = css.to_ascii_lowercase();
                    let valid_css = css.len() <= 16384
                        && !css.contains('<')
                        && !css_lower.contains("@import")
                        && !css_lower.contains("javascript:")
                        && !css_lower.contains("expression(");
                    if valid_dom && valid_css {
                        let slug: String = domain
                            .chars()
                            .map(|c| if c.is_ascii_alphanumeric() || c == '-' { c } else { '-' })
                            .collect();
                        let rule_id = format!("boost-{}", slug);
                        if css.is_empty() {
                            let before = locked.site_rules.len();
                            locked.site_rules.retain(|r| r.id != rule_id);
                            if locked.site_rules.len() != before {
                                rules_dirty = true;
                            }
                        } else if let Some(existing) =
                            locked.site_rules.iter_mut().find(|r| r.id == rule_id)
                        {
                            existing.enabled = true;
                            existing.css = css.to_string();
                            existing.js.clear();
                            rules_dirty = true;
                        } else {
                            locked.site_rules.push(SiteRule {
                                id: rule_id,
                                name: format!("Site Boost ({})", domain),
                                domain,
                                enabled: true,
                                version: None,
                                css: css.to_string(),
                                js: String::new(),
                            });
                            rules_dirty = true;
                        }
                    }
                }
                let picked_rule_id = |dom: &str| -> String {
                    let slug: String = dom
                        .chars()
                        .map(|c| if c.is_ascii_alphanumeric() || c == '-' { c } else { '-' })
                        .collect();
                    format!("picked-{}", slug)
                };
                if let Some(rule_obj) = val.get("append_site_css_rule").and_then(|v| v.as_object()) {
                    let domain = rule_obj
                        .get("domain")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_ascii_lowercase()
                        .trim_start_matches("www.")
                        .to_string();
                    let selector = rule_obj
                        .get("selector")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim();
                    let sel_lower = selector.to_ascii_lowercase();
                    let domain_allowed = !domain.is_empty()
                        && (domain != "*" || super::super::security::is_internal_origin(ctx.origin));
                    let valid_selector = !selector.is_empty()
                        && selector.len() <= 512
                        && !selector.bytes().any(|b| b < 0x20 || b == 0x7f)
                        && !selector.contains('{')
                        && !selector.contains('}')
                        && !selector.contains(';')
                        && !selector.contains('<')
                        && !sel_lower.contains("@import")
                        && !sel_lower.contains("javascript:")
                        && !sel_lower.contains("expression(")
                        && !sel_lower.contains("url(");
                    if domain_allowed && valid_selector {
                        let css_line = format!("{} {{ display: none !important; }}", selector);
                        let rule_id = picked_rule_id(&domain);
                        if let Some(existing) =
                            locked.site_rules.iter_mut().find(|r| r.id == rule_id)
                        {
                            if !existing.enabled {
                                existing.enabled = true;
                                rules_dirty = true;
                            }
                            if !existing.css.contains(&css_line) {
                                existing.css = if existing.css.trim().is_empty() {
                                    css_line
                                } else {
                                    format!("{}\n{}", existing.css.trim_end(), css_line)
                                };
                                rules_dirty = true;
                            }
                        } else {
                            locked.site_rules.push(SiteRule {
                                id: rule_id,
                                name: format!("Picked hidden elements ({})", domain),
                                domain,
                                enabled: true,
                                version: None,
                                css: css_line,
                                js: String::new(),
                            });
                            rules_dirty = true;
                        }
                    }
                }
                if let Some(raw_dom) = val["clear_picked_site_rules"].as_str() {
                    let domain = raw_dom
                        .trim()
                        .to_ascii_lowercase()
                        .trim_start_matches("www.")
                        .to_string();
                    if !domain.is_empty() {
                        let rule_id = picked_rule_id(&domain);
                        let before_len = locked.site_rules.len();
                        locked.site_rules.retain(|r| r.id != rule_id);
                        if locked.site_rules.len() != before_len {
                            rules_dirty = true;
                        }
                        let prefix = format!("{}##", domain);
                        let before_cos = locked.adblock.cosmetic_rules.len();
                        locked.adblock.cosmetic_rules.retain(|r| !r.starts_with(&prefix));
                        if locked.adblock.cosmetic_rules.len() != before_cos {
                            locked.adblock.save();
                            locked.adblock_mtime = adblock::AdblockConfig::mtime();
                            adblock::sync_dynamic_lists(&locked.adblock);
                            adblock_filters_dirty = true;
                        }
                    }
                }
                if config_dirty {
                    locked.config.save();
                    locked.config_mtime = AppConfig::mtime();
                    locked.sync_dirty_since = Some(std::time::Instant::now());
                }
                if styles_dirty {
                    locked.styles.save();
                    locked.styles_mtime = ComponentStyles::mtime();
                }
                if rules_dirty {
                    SiteRulesStore::save(&locked.site_rules);
                    locked.rules_mtime = SiteRulesStore::mtime();
                }
            }

            if adblock_filters_dirty {
                let active_url = tab_manager.lock_safe().active_url();
                if let Some(h) = adblock::extract_host(&active_url) {
                    let norm_h = h.to_ascii_lowercase();
                    adblock::clear_blocked_hosts_for_page(&norm_h);
                    let _ = proxy.send_event(UserEvent::PageBlockedHostsResult {
                        win_id: source_win_id,
                        host: norm_h,
                        items: Vec::new(),
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
            }
            if clear_local_certs {
                let _ = proxy.send_event(UserEvent::ClearLocalCertExceptions);
            }
            if let Some(incog) = next_incognito {
                // SyncAutofill updates every window's tab_manager with `global_incog || bw.incognito_window`.
                let _ = proxy.send_event(UserEvent::SyncAutofill(!incog));
            } else if val["exit_incognito_window"].as_bool().unwrap_or(false)
                && tab_manager.lock_safe().is_incognito()
            {
                let _ = proxy.send_event(UserEvent::WindowClose(source_win_id));
                return true;
            }
            if let Some(ua_val) = next_ua {
                let _ = proxy.send_event(UserEvent::UpdateUserAgent(ua_val));
            }
            if config_dirty || styles_dirty || rules_dirty {
                let _ = proxy.send_event(UserEvent::SyncConfig);
            }
        }
        "SAVE_CONFIG" => {
            if let Some(cfg_val) = val.get("config") {
                if let Ok(mut new_cfg) =
                    serde_json::from_value::<AppConfig>(cfg_val.clone())
                {
                    sanitize_saved_config(&mut new_cfg);
                    let next_adblock = new_cfg.adblock;
                    let next_zoom = new_cfg.default_zoom;
                    let next_overrides = new_cfg.site_overrides.clone();
                    let next_ua = new_cfg.resolved_user_agent();
                    let next_incog = new_cfg.incognito;
                    let next_pw_save = new_cfg.password_autosave;
                    let next_autofill = new_cfg.general_autofill;
                    let next_allow_eval = new_cfg.allow_page_eval;
                    let next_filter_nsfw_session = new_cfg.filter_nsfw_session;

                    let (
                        adblock_changed,
                        zoom_changed,
                        ua_changed,
                        autofill_changed,
                        eval_changed,
                        pin_blocked_cf,
                        clear_local_certs,
                    ) = {
                        let mut locked = app_state.lock_safe();
                        // Always preserve server-side Shield PIN hash (never modifiable via SAVE_ALL_CONFIG)
                        new_cfg.shield_pin_hash = locked.config.shield_pin_hash.clone();
                        let mut cf_blocked = false;
                        if locked.is_shield_pin_locked()
                            && locked.config.content_filter_mode != new_cfg.content_filter_mode
                        {
                            new_cfg.content_filter_mode = locked.config.content_filter_mode.clone();
                            cf_blocked = true;
                        }
                        let clear_certs = locked.config.allow_insecure_localhost
                            && !new_cfg.allow_insecure_localhost;
                        let adblock_ch = locked.config.adblock != next_adblock
                            || locked.config.adblock_strict_third_party
                                != new_cfg.adblock_strict_third_party;
                        let zoom_ch = (locked.config.default_zoom - next_zoom).abs() > 0.001
                            || locked.config.site_overrides != next_overrides;
                        let ua_ch = locked.config.resolved_user_agent() != next_ua;
                        let autofill_ch = locked.config.incognito != next_incog
                            || locked.config.password_autosave != next_pw_save
                            || locked.config.general_autofill != next_autofill;
                        let eval_ch = locked.config.allow_page_eval != next_allow_eval;
                        let theme_ch = locked.config.theme != new_cfg.theme;

                        locked.config = new_cfg;
                        adblock::sync_policy_from_config(&locked.config);
                        locked.config.save();
                        locked.config_mtime = AppConfig::mtime();
                        if theme_ch {
                            let active_tid = locked.config.theme.clone();
                            if let Some(bundle) = locked
                                .themes
                                .iter()
                                .find(|t| t.id.eq_ignore_ascii_case(&active_tid))
                                .and_then(|t| t.styles.clone())
                            {
                                bundle.apply_to(&mut locked.styles);
                                locked.styles.save();
                                locked.styles_mtime = ComponentStyles::mtime();
                            }
                        }
                        (
                            adblock_ch,
                            zoom_ch,
                            ua_ch,
                            autofill_ch,
                            eval_ch,
                            cf_blocked,
                            clear_certs,
                        )
                    };

                    if clear_local_certs {
                        let _ = proxy.send_event(UserEvent::ClearLocalCertExceptions);
                    }

                    if pin_blocked_cf {
                        let zh = is_zh_cfg(app_state);
                        let _ = proxy.send_event(UserEvent::Toast(if zh {
                            "安全过滤 PIN 已锁定，请先验证 PIN 再调整 18+/赌博过滤模式".to_string()
                        } else {
                            "Shield PIN is locked — unlock first to change content filter mode".to_string()
                        }));
                    }

                    if adblock_changed {
                        let _ = proxy.send_event(UserEvent::SyncAdblockFilters);
                    }
                    if autofill_changed {
                        // SyncAutofill preserves per-window InPrivate mode (`global_incog || bw.incognito_window`).
                        let _ = proxy.send_event(UserEvent::SyncAutofill(!next_incog));
                    }
                    tab_manager
                        .lock_safe()
                        .set_filter_nsfw_session(next_filter_nsfw_session);
                    if eval_changed {
                        let _ = proxy.send_event(UserEvent::SyncDevTools(next_allow_eval));
                    }
                    if zoom_changed {
                        let _ = proxy.send_event(UserEvent::ApplyZoom(next_zoom));
                    }
                    if ua_changed {
                        let _ = proxy.send_event(UserEvent::UpdateUserAgent(next_ua));
                    }
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "SAVE_STYLES" => {
            if let Some(sty_val) = val.get("styles") {
                if let Ok(mut new_styles) =
                    serde_json::from_value::<ComponentStyles>(sty_val.clone())
                {
                    new_styles.sanitize();
                    let mut locked = app_state.lock_safe();
                    locked.styles = new_styles;
                    locked.styles.save();
                    locked.styles_mtime = ComponentStyles::mtime();
                    drop(locked);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "RESET_STYLES" => {
            let mut locked = app_state.lock_safe();
            locked.styles = ComponentStyles::default();
            locked.styles.save();
            locked.styles_mtime = ComponentStyles::mtime();
            drop(locked);
            let _ = proxy.send_event(UserEvent::SyncConfig);
        }
        "RELOAD_STYLES" => {
            let mut locked = app_state.lock_safe();
            locked.force_reload();
            drop(locked);
            let _ = proxy.send_event(UserEvent::SyncConfig);
        }
        "GET_CONFIG" => {
            let _ = proxy.send_event(UserEvent::SyncConfig);
        }
        "SET_SELECTION_TRANSLATE_LANG" => {
            if let Some(raw_lang) = val["lang"].as_str() {
                let norm = AppConfig::normalize_selection_translate_lang(raw_lang).to_string();
                let changed = {
                    let mut locked = app_state.lock_safe();
                    if locked.config.selection_translate_lang != norm {
                        locked.config.selection_translate_lang = norm;
                        locked.config.save();
                        locked.config_mtime = AppConfig::mtime();
                        true
                    } else {
                        false
                    }
                };
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
        }
        "BROWSE_DOWNLOADS_DIR" => {
            #[cfg(target_os = "windows")]
            {
                let p = proxy.clone();
                let st_arc = std::sync::Arc::clone(app_state);
                let wid = ctx.source_win_id;
                std::thread::spawn(move || {
                    if let Some(dir) = pick_windows_folder_dialog() {
                        let zh = {
                            let mut locked = st_arc.lock_safe();
                            locked.config.downloads_dir = dir.clone();
                            locked.config.save();
                            locked.config_mtime = AppConfig::mtime();
                            is_zh_lang(&locked.config.language)
                        };
                        let _ = p.send_event(UserEvent::SyncConfig);
                        let _ = p.send_event(UserEvent::Toast(if zh {
                            format!("下载目录已更新：{}", dir)
                        } else {
                            format!("Downloads folder set to {}", dir)
                        }));
                        let _ = wid;
                    }
                });
            }
        }
        _ => return false,
    }
    true
}

#[cfg(any(target_os = "windows", test))]
fn parse_semver_triplet(raw: &str) -> Option<(u64, u64, u64)> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let core = trimmed.split(['-', '+']).next().unwrap_or("");
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    let patch = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    Some((major, minor, patch))
}

/// Returns `true` when `latest` represents a strictly newer version than `current`
/// (including graduating from a prerelease like `0.2.0-rc1` to stable `0.2.0`).
#[cfg(any(target_os = "windows", test))]
pub fn is_newer_semver(current: &str, latest: &str) -> bool {
    match (parse_semver_triplet(current), parse_semver_triplet(latest)) {
        (Some(cur), Some(lat)) => {
            if lat != cur {
                lat > cur
            } else {
                let cur_pre = current.trim().split_once('-').map(|(_, p)| p);
                let lat_pre = latest.trim().split_once('-').map(|(_, p)| p);
                match (cur_pre, lat_pre) {
                    (Some(_), None) => true,
                    (Some(cp), Some(lp)) => lp > cp,
                    _ => false,
                }
            }
        }
        _ => false,
    }
}

#[cfg(target_os = "windows")]
fn pick_windows_folder_dialog() -> Option<String> {
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::{
        FileOpenDialog, IFileOpenDialog, FOS_FORCEFILESYSTEM, FOS_PICKFOLDERS, SIGDN_FILESYSPATH,
    };
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let res = (|| -> Option<String> {
            let dlg: IFileOpenDialog =
                CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).ok()?;
            let opts = dlg.GetOptions().ok()?;
            dlg.SetOptions(opts | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM)
                .ok()?;
            dlg.Show(None).ok()?;
            let item = dlg.GetResult().ok()?;
            let pwstr = item.GetDisplayName(SIGDN_FILESYSPATH).ok()?;
            let path = pwstr.to_string().ok();
            CoTaskMemFree(Some(pwstr.0 as *const core::ffi::c_void));
            path
        })();
        CoUninitialize();
        res
    }
}

#[cfg(target_os = "windows")]
fn wininet_fetch_latest_release_json() -> Result<(u32, Vec<u8>), String> {
    use core::ffi::c_void;
    use windows::core::HSTRING;
    use windows::Win32::Networking::WinInet::{
        HttpQueryInfoW, InternetCloseHandle, InternetOpenUrlW, InternetReadFile,
        InternetSetOptionW, HTTP_QUERY_FLAG_NUMBER, HTTP_QUERY_STATUS_CODE,
        INTERNET_FLAG_NO_CACHE_WRITE, INTERNET_FLAG_NO_COOKIES, INTERNET_FLAG_RELOAD,
        INTERNET_FLAG_SECURE, INTERNET_OPTION_CONNECT_TIMEOUT, INTERNET_OPTION_RECEIVE_TIMEOUT,
        INTERNET_OPTION_SEND_TIMEOUT,
    };

    unsafe {
        let h_net = super::super::sync::open_wininet_handle("Fynexo-Browser-Updater/1.0");
        if h_net.is_null() {
            return Err("WinInet initialization failed".to_string());
        }

        let timeout_ms: u32 = 4500;
        let opt_ptr = (&timeout_ms as *const u32).cast::<c_void>();
        let opt_len = std::mem::size_of::<u32>() as u32;
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_CONNECT_TIMEOUT,
            Some(opt_ptr),
            opt_len,
        );
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_RECEIVE_TIMEOUT,
            Some(opt_ptr),
            opt_len,
        );
        let _ = InternetSetOptionW(
            Some(h_net),
            INTERNET_OPTION_SEND_TIMEOUT,
            Some(opt_ptr),
            opt_len,
        );

        let url_hs = HSTRING::from("https://api.github.com/repos/HorizoraLabs/fynexo/releases/latest");
        let hdrs: Vec<u16> = "Accept: application/vnd.github+json\r\n"
            .encode_utf16()
            .collect();
        let h_url = InternetOpenUrlW(
            h_net,
            &url_hs,
            Some(hdrs.as_slice()),
            INTERNET_FLAG_RELOAD
                | INTERNET_FLAG_SECURE
                | INTERNET_FLAG_NO_COOKIES
                | INTERNET_FLAG_NO_CACHE_WRITE,
            None,
        );
        if h_url.is_null() {
            let _ = InternetCloseHandle(h_net);
            return Err("Unable to reach GitHub Releases API".to_string());
        }

        let mut status_code: u32 = 0;
        let mut status_len: u32 = std::mem::size_of::<u32>() as u32;
        let _ = HttpQueryInfoW(
            h_url,
            HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
            Some((&mut status_code as *mut u32).cast::<c_void>()),
            &mut status_len,
            None,
        );

        let mut body = Vec::new();
        if status_code == 200 {
            let mut chunk = [0u8; 4096];
            while body.len() < 512 * 1024 {
                let mut read: u32 = 0;
                let ok = InternetReadFile(
                    h_url,
                    chunk.as_mut_ptr().cast::<c_void>(),
                    chunk.len() as u32,
                    &mut read,
                )
                .is_ok();
                if !ok || read == 0 {
                    break;
                }
                body.extend_from_slice(&chunk[..read as usize]);
            }
        }

        let _ = InternetCloseHandle(h_url);
        let _ = InternetCloseHandle(h_net);
        Ok((status_code, body))
    }
}

fn spawn_app_update_check(
    win_id: usize,
    proxy: tao::event_loop::EventLoopProxy<UserEvent>,
) {
    static UPDATE_CHECK_IN_FLIGHT: std::sync::atomic::AtomicBool =
        std::sync::atomic::AtomicBool::new(false);
    if UPDATE_CHECK_IN_FLIGHT
        .compare_exchange(
            false,
            true,
            std::sync::atomic::Ordering::AcqRel,
            std::sync::atomic::Ordering::Acquire,
        )
        .is_err()
    {
        return;
    }
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let releases_fallback = "https://github.com/HorizoraLabs/fynexo/releases".to_string();
    std::thread::spawn(move || {
        struct ResetFlag<'a>(&'a std::sync::atomic::AtomicBool);
        impl Drop for ResetFlag<'_> {
            fn drop(&mut self) {
                self.0.store(false, std::sync::atomic::Ordering::Release);
            }
        }
        let _guard = ResetFlag(&UPDATE_CHECK_IN_FLIGHT);
        #[cfg(target_os = "windows")]
        let payload = match wininet_fetch_latest_release_json() {
            Ok((200, bytes)) => {
                if let Ok(json) = serde_json::from_slice::<serde_json::Value>(&bytes) {
                    let tag = json["tag_name"].as_str().unwrap_or("").trim().to_string();
                    let raw_url = json["html_url"].as_str().unwrap_or("").trim();
                    let safe_url = if raw_url.starts_with("https://github.com/HorizoraLabs/fynexo/")
                    {
                        raw_url.to_string()
                    } else {
                        releases_fallback.clone()
                    };
                    if tag.is_empty() {
                        serde_json::json!({
                            "status": "no_release",
                            "current_version": current_version,
                            "release_url": releases_fallback,
                        })
                    } else if is_newer_semver(&current_version, &tag) {
                        serde_json::json!({
                            "status": "update_available",
                            "current_version": current_version,
                            "latest_version": tag.trim_start_matches(['v', 'V']),
                            "release_url": safe_url,
                        })
                    } else {
                        serde_json::json!({
                            "status": "up_to_date",
                            "current_version": current_version,
                            "latest_version": tag.trim_start_matches(['v', 'V']),
                            "release_url": safe_url,
                        })
                    }
                } else {
                    serde_json::json!({
                        "status": "error",
                        "current_version": current_version,
                        "error": "Invalid release metadata",
                        "release_url": releases_fallback,
                    })
                }
            }
            Ok((404, _)) => serde_json::json!({
                "status": "no_release",
                "current_version": current_version,
                "release_url": releases_fallback,
            }),
            Ok((code, _)) => serde_json::json!({
                "status": "error",
                "current_version": current_version,
                "error": format!("HTTP {}", code),
                "release_url": releases_fallback,
            }),
            Err(err) => serde_json::json!({
                "status": "error",
                "current_version": current_version,
                "error": err,
                "release_url": releases_fallback,
            }),
        };

        #[cfg(not(target_os = "windows"))]
        let payload = serde_json::json!({
            "status": "manual",
            "current_version": current_version,
            "release_url": releases_fallback,
        });

        let payload_json = serde_json::to_string(&payload).unwrap_or_else(|_| "{}".to_string());
        let script = format!(
            "if(window.__fynexo_on_update_check__){{window.__fynexo_on_update_check__({});}}",
            payload_json
        );
        let _ = proxy.send_event(UserEvent::EvalInternalScript { win_id, script });
    });
}

#[cfg(test)]
mod update_tests {
    use super::is_newer_semver;

    #[test]
    fn semver_comparison_handles_v_prefix_and_prerelease_suffix() {
        assert!(is_newer_semver("0.1.0", "v0.1.1"));
        assert!(is_newer_semver("0.1.0", "0.2.0"));
        assert!(is_newer_semver("0.9.9", "1.0.0"));
        assert!(!is_newer_semver("0.1.0", "v0.1.0"));
        assert!(!is_newer_semver("0.2.0", "v0.1.9"));
        assert!(is_newer_semver("0.1.0", "v0.2.0-rc1"));
        assert!(!is_newer_semver("0.1.0", "not-a-version"));
    }
}

fn sanitize_saved_config(cfg: &mut AppConfig) {
    if !cfg.default_zoom.is_finite() || cfg.default_zoom < 0.3 {
        cfg.default_zoom = 1.0;
    } else {
        cfg.default_zoom = ((cfg.default_zoom * 100.0).round() / 100.0).clamp(0.5, 2.5);
    }
    cfg.sanitize_perf_fields();

    let raw_hp = cfg.homepage.trim();
    let hp = if raw_hp.is_empty() {
        "fynexo://newtab".to_string()
    } else {
        let norm = normalize_logical_url(raw_hp);
        if security::is_safe_navigation_target(&norm) {
            norm
        } else {
            "fynexo://newtab".to_string()
        }
    };
    cfg.homepage = hp;

    cfg.user_agent_mode = match cfg.user_agent_mode.trim().to_ascii_lowercase().as_str() {
        "desktop" => "desktop",
        "mobile" => "mobile",
        "custom" => "custom",
        _ => "default",
    }
    .to_string();
    cfg.custom_user_agent = cfg.custom_user_agent.trim().to_string();
    cfg.window_mode = if cfg.window_mode.trim().eq_ignore_ascii_case("single") {
        "single".to_string()
    } else {
        "multi".to_string()
    };
    cfg.language = if cfg.language.trim().eq_ignore_ascii_case("en") {
        "en".to_string()
    } else {
        "zh".to_string()
    };
    let norm_mode = cfg.active_mode.trim().to_ascii_lowercase();
    cfg.active_mode = if norm_mode.is_empty() {
        "auto".to_string()
    } else {
        norm_mode
    };
    cfg.downloads_dir = cfg.downloads_dir.trim().to_string();
    cfg.sync_provider = match cfg.sync_provider.trim().to_ascii_lowercase().as_str() {
        "webdav" => "webdav".to_string(),
        "gist" => "gist".to_string(),
        _ => String::new(),
    };
    cfg.sync_url = cfg.sync_url.trim().to_string();
    cfg.sync_username = cfg.sync_username.trim().to_string();
    cfg.sync_token = cfg.sync_token.trim().to_string();
    cfg.proxy_mode = AppConfig::normalize_proxy_mode(&cfg.proxy_mode).to_string();
    cfg.proxy_server = AppConfig::sanitize_proxy_server(&cfg.proxy_server);
    cfg.page_font_family = AppConfig::sanitize_page_font_family(&cfg.page_font_family);
    cfg.min_font_size = if cfg.min_font_size == 0 {
        0
    } else {
        cfg.min_font_size.clamp(10, 24)
    };
    cfg.download_threads = cfg.download_threads.clamp(1, 16);
    cfg.startup_mode = match cfg.startup_mode.trim().to_ascii_lowercase().as_str() {
        "newtab" => "newtab",
        "urls" => "urls",
        _ => "restore",
    }
    .to_string();
    cfg.startup_urls = cfg
        .startup_urls
        .iter()
        .map(|u| normalize_logical_url(u.trim()))
        .filter(|u| !u.is_empty() && security::is_safe_navigation_target(u))
        .take(10)
        .collect();
    cfg.new_tab_position = if cfg.new_tab_position.trim().eq_ignore_ascii_case("after_active") {
        "after_active".to_string()
    } else {
        "end".to_string()
    };
    cfg.close_tab_focus = match cfg.close_tab_focus.trim().to_ascii_lowercase().as_str() {
        "left" => "left",
        "mru" => "mru",
        _ => "right",
    }
    .to_string();
    cfg.tab_dblclick_action = match cfg.tab_dblclick_action.trim().to_ascii_lowercase().as_str() {
        "close" => "close",
        "reload" => "reload",
        "duplicate" => "duplicate",
        "pin" => "pin",
        "mute" => "mute",
        _ => "none",
    }
    .to_string();
    cfg.side_panel_side = if cfg.side_panel_side.trim().eq_ignore_ascii_case("right") {
        "right".to_string()
    } else {
        "left".to_string()
    };
    cfg.theme_schedule_mode = match cfg.theme_schedule_mode.trim().to_ascii_lowercase().as_str() {
        "system" => "system",
        "schedule" => "schedule",
        _ => "manual",
    }
    .to_string();
    cfg.theme_day_start = cfg.theme_day_start.min(23);
    cfg.theme_night_start = cfg.theme_night_start.min(23);
    cfg.gesture_trail_width = cfg.gesture_trail_width.clamp(1, 8);
    cfg.web_panels.retain(|p| {
        !p.label.trim().is_empty() && security::is_safe_external_http_url(p.url.trim())
    });
    cfg.web_panels.truncate(20);
    for p in &mut cfg.web_panels {
        p.label = p.label.trim().chars().take(60).collect();
        p.url = p.url.trim().to_string();
    }
    cfg.selection_actions.retain(|a| {
        !a.label.trim().is_empty() && security::is_safe_external_http_url(a.url_template.trim())
    });
    cfg.selection_actions.truncate(12);
    cfg.command_chains
        .retain(|c| !c.name.trim().is_empty() && !c.steps.is_empty());
    cfg.command_chains.truncate(24);
    for c in &mut cfg.command_chains {
        c.name = c.name.trim().chars().take(40).collect();
        c.steps.truncate(8);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_saved_config_normalizes_and_rejects_unsafe_homepage() {
        let mut cfg = AppConfig {
            homepage: "javascript:alert(1)".to_string(),
            default_zoom: f64::NAN,
            user_agent_mode: "MOBILE".to_string(),
            window_mode: "SINGLE".to_string(),
            language: "EN".to_string(),
            active_mode: "  ".to_string(),
            ..AppConfig::default()
        };
        sanitize_saved_config(&mut cfg);
        assert_eq!(cfg.homepage, "fynexo://newtab");
        assert_eq!(cfg.default_zoom, 1.0);
        assert_eq!(cfg.user_agent_mode, "mobile");
        assert_eq!(cfg.window_mode, "single");
        assert_eq!(cfg.language, "en");
        assert_eq!(cfg.active_mode, "auto");

        let mut power = AppConfig {
            startup_mode: "URLS".to_string(),
            startup_urls: vec![
                "https://example.com".to_string(),
                "javascript:alert(1)".to_string(),
            ],
            side_panel_side: "LEFT".to_string(),
            gesture_trail_width: 99,
            theme_day_start: 40,
            web_panels: vec![
                crate::config::WebPanelItem {
                    id: "ok".to_string(),
                    label: "Docs".to_string(),
                    url: "https://docs.rs".to_string(),
                },
                crate::config::WebPanelItem {
                    id: "bad".to_string(),
                    label: "Bad".to_string(),
                    url: "javascript:void(0)".to_string(),
                },
            ],
            ..AppConfig::default()
        };
        sanitize_saved_config(&mut power);
        assert_eq!(power.startup_mode, "urls");
        assert_eq!(power.startup_urls, vec!["https://example.com".to_string()]);
        assert_eq!(power.side_panel_side, "left");
        assert_eq!(power.gesture_trail_width, 8);
        assert_eq!(power.theme_day_start, 23);
        assert_eq!(power.web_panels.len(), 1);
        assert_eq!(power.web_panels[0].url, "https://docs.rs");
    }

    #[test]
    fn is_newer_semver_handles_prerelease_graduation() {
        assert!(is_newer_semver("0.2.0-rc1", "0.2.0"));
        assert!(!is_newer_semver("0.2.0", "0.2.0-rc1"));
        assert!(is_newer_semver("0.2.0-rc1", "0.2.0-rc2"));
        assert!(is_newer_semver("0.9.9", "v1.0.0"));
        assert!(!is_newer_semver("0.1.0", "0.1.0"));
    }
}
