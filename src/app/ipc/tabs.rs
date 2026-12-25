use crate::adblock;
use crate::config::AppConfig;
use crate::tabs::TabManager;
use crate::util::LockExt;

use super::super::events::{HudInsetLogical, HudRegionRectLogical, UserEvent};
use super::super::security;
use super::super::url::normalize_logical_url;
use super::{is_zh_cfg, is_zh_lang, IpcCtx};

pub(super) fn try_handle(cmd: &str, val: &serde_json::Value, ctx: &IpcCtx<'_>) -> bool {
    let IpcCtx {
        source_win_id,
        source_tab_id,
        origin,
        app_state,
        tab_manager,
        proxy,
    } = *ctx;
    match cmd {
        "BOOT_SYNC" => {
            let _ = proxy.send_event(UserEvent::BootSync {
                win_id: source_win_id,
                tab_id: source_tab_id,
            });
        }
        "TAB_PAINT_READY" => {
            if source_tab_id == 0 {
                return true;
            }
            let _ = proxy.send_event(UserEvent::TabPaintReady {
                win_id: source_win_id,
                tab_id: source_tab_id,
            });
        }
        "NAVIGATE" => {
            if let Some(raw_url) = val["url"].as_str() {
                let target_url = raw_url.trim();
                if target_url.is_empty() {
                    return true;
                }
                let formatted_url = if target_url.starts_with("fynexo://") {
                    normalize_logical_url(target_url)
                } else if target_url.eq_ignore_ascii_case("fynexo:settings")
                    || target_url.eq_ignore_ascii_case("settings")
                    || target_url.eq_ignore_ascii_case("about:settings")
                {
                    "fynexo://settings".to_string()
                } else if target_url.eq_ignore_ascii_case("fynexo:newtab")
                    || target_url.eq_ignore_ascii_case("newtab")
                    || target_url.eq_ignore_ascii_case("about:newtab")
                {
                    "fynexo://newtab".to_string()
                } else if target_url.eq_ignore_ascii_case("fynexo:history")
                    || target_url.eq_ignore_ascii_case("history")
                    || target_url.eq_ignore_ascii_case("about:history")
                {
                    "fynexo://history".to_string()
                } else if target_url.eq_ignore_ascii_case("fynexo:bookmarks")
                    || target_url.eq_ignore_ascii_case("bookmarks")
                    || target_url.eq_ignore_ascii_case("about:bookmarks")
                {
                    "fynexo://bookmarks".to_string()
                } else if target_url.eq_ignore_ascii_case("fynexo:downloads")
                    || target_url.eq_ignore_ascii_case("downloads")
                    || target_url.eq_ignore_ascii_case("about:downloads")
                {
                    "fynexo://downloads".to_string()
                } else if target_url.eq_ignore_ascii_case("fynexo:notes")
                    || target_url.eq_ignore_ascii_case("notes")
                    || target_url.eq_ignore_ascii_case("about:notes")
                {
                    "fynexo://notes".to_string()
                } else if !target_url.starts_with("http://")
                    && !target_url.starts_with("https://")
                {
                    let lower_raw = target_url.to_ascii_lowercase();
                    if lower_raw.starts_with("javascript:")
                        || lower_raw.starts_with("data:")
                        || lower_raw.starts_with("vbscript:")
                        || lower_raw.starts_with("file:")
                    {
                        return true;
                    }
                    format!("https://{}", target_url)
                } else {
                    let (https_first, clean_urls) = {
                        let st = app_state.lock_safe();
                        (st.config.https_first, st.config.clean_urls)
                    };
                    let norm = normalize_logical_url(target_url);
                    let cleaned = super::super::url::sanitize_and_clean_url(&norm, clean_urls);
                    apply_https_first_if_needed(&cleaned, https_first)
                };
                if !security::is_safe_navigation_target(&formatted_url) {
                    return true;
                }
                let formatted_url = if formatted_url.starts_with("http://")
                    || formatted_url.starts_with("https://")
                {
                    let access = adblock::check_navigation_access(&formatted_url, false);
                    if access.is_blocked() {
                        adblock::record_block();
                        let bhost = adblock::extract_host(&formatted_url)
                            .unwrap_or("")
                            .to_ascii_lowercase();
                        crate::pages::build_blocked_url(
                            access.reason_code(),
                            &bhost,
                            &formatted_url,
                        )
                    } else {
                        formatted_url
                    }
                } else {
                    formatted_url
                };
                let nav_url_with_frag = if formatted_url == "fynexo://settings"
                    || formatted_url == "fynexo://bookmarks"
                    || formatted_url == "fynexo://notes"
                {
                    if let Some(hash_idx) = target_url.find('#') {
                        format!("{}{}", formatted_url, &target_url[hash_idx..])
                    } else {
                        formatted_url.clone()
                    }
                } else {
                    formatted_url.clone()
                };
                let pre_ephemeral = {
                    let st = app_state.lock_safe();
                    crate::config::privacy_filter::should_skip_history_url(
                        &formatted_url,
                        &st.config,
                    )
                };
                let (is_active_source, reused_settings_id) = {
                    let mut tm = tab_manager.lock_safe();
                    let target_tid = if source_tab_id == 0 {
                        tm.active_id
                    } else {
                        source_tab_id
                    };
                    if formatted_url == "fynexo://settings"
                        || formatted_url == "fynexo://history"
                        || formatted_url == "fynexo://bookmarks"
                        || formatted_url == "fynexo://downloads"
                        || formatted_url == "fynexo://notes"
                    {
                        if let Some(existing_id) = tm.find_tab_by_logical_url(&formatted_url) {
                            if existing_id != target_tid {
                                tm.switch_tab(existing_id);
                                (true, Some(existing_id))
                            } else {
                                let was_priv = tm.is_tab_private_ephemeral(target_tid);
                                tm.update_tab_info_with_ephemeral(
                                    target_tid,
                                    None,
                                    Some(&formatted_url),
                                    was_priv,
                                );
                                (tm.active_id == target_tid, None)
                            }
                        } else {
                            let was_priv = tm.is_tab_private_ephemeral(target_tid);
                            tm.update_tab_info_with_ephemeral(
                                target_tid,
                                None,
                                Some(&formatted_url),
                                was_priv,
                            );
                            (tm.active_id == target_tid, None)
                        }
                    } else {
                        let already_private = tm.is_tab_private_ephemeral(target_tid);
                        tm.update_tab_info_with_ephemeral(
                            target_tid,
                            None,
                            Some(&formatted_url),
                            already_private || pre_ephemeral,
                        );
                        (tm.active_id == target_tid, None)
                    }
                };
                if let Some(existing_id) = reused_settings_id {
                    adblock::set_active_page_url(&formatted_url);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: existing_id,
                        url: nav_url_with_frag,
                    });
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    return true;
                }
                if is_active_source {
                    adblock::set_active_page_url(&formatted_url);
                    let _ = proxy.send_event(UserEvent::Navigate {
                        win_id: source_win_id,
                        url: nav_url_with_frag,
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "NEW_WINDOW" => {
            let (is_multi, homepage, zh) = {
                let st = app_state.lock_safe();
                (
                    st.config.is_multi_window(),
                    st.config.homepage.clone(),
                    is_zh_lang(&st.config.language),
                )
            };
            let want_incog = val["incognito"].as_bool().unwrap_or(false);
            let target_opt = val["url"]
                .as_str()
                .map(|s| normalize_logical_url(s.trim()))
                .filter(|u| !u.is_empty() && security::is_safe_navigation_target(u));

            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            if is_multi {
                let _ = proxy.send_event(UserEvent::NewWindow {
                    url: target_opt,
                    incognito: want_incog,
                    container: None,
                });
                return true;
            }
            let _ = is_multi;
            if want_incog {
                let changed = {
                    let mut st = app_state.lock_safe();
                    if !st.config.incognito {
                        st.config.incognito = true;
                        st.config.save();
                        st.config_mtime = AppConfig::mtime();
                        true
                    } else {
                        false
                    }
                };
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncAutofill(false));
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
            let fallback_url = target_opt.unwrap_or(homepage);
            let pre_ephemeral = {
                let st = app_state.lock_safe();
                crate::config::privacy_filter::should_skip_history_url(&fallback_url, &st.config)
            };
            adblock::set_active_page_url(&fallback_url);
            let (new_id, nav_url) = {
                let mut tm = tab_manager.lock_safe();
                let (id, u) = tm.new_tab(&fallback_url);
                if pre_ephemeral || want_incog {
                    tm.set_tab_private_ephemeral(id, true);
                }
                (id, u)
            };
            let _ = proxy.send_event(UserEvent::SwitchTab {
                win_id: source_win_id,
                id: new_id,
                url: nav_url,
            });
            let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            let _ = proxy.send_event(UserEvent::Toast(if want_incog {
                if zh {
                    "单窗口模式：已开启无痕模式并新建标签页".to_string()
                } else {
                    "Single-window mode: InPrivate enabled in new tab".to_string()
                }
            } else if zh {
                "单窗口模式：已在当前窗口打开".to_string()
            } else {
                "Single-window mode: opened in current window".to_string()
            }));
        }
        "DETACH_TAB" => {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                let (is_multi, zh) = {
                    let st = app_state.lock_safe();
                    (
                        st.config.is_multi_window(),
                        is_zh_lang(&st.config.language),
                    )
                };
                if !is_multi {
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        "请在设置中切换为多窗口模式后再分离标签页".to_string()
                    } else {
                        "Switch to Multi-Window mode in Settings to detach tabs".to_string()
                    }));
                    return true;
                }
                let target_tid = val["id"]
                    .as_u64()
                    .map(|n| n as usize)
                    .unwrap_or_else(|| {
                        if source_tab_id == 0 {
                            tab_manager.lock_safe().active_id
                        } else {
                            source_tab_id
                        }
                    });
                let allow_cross_window = val["from_drag"].as_bool().unwrap_or(false);
                let _ = proxy.send_event(UserEvent::DetachOrMoveTab {
                    from_win_id: source_win_id,
                    tab_id: target_tid,
                    allow_cross_window,
                });
            }
            #[cfg(any(target_os = "android", target_os = "ios"))]
            {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "多窗口分离标签页仅支持桌面端".to_string()
                } else {
                    "Multi-window tab detach is desktop-only".to_string()
                }));
            }
        }
        "NEW_TAB" => {
            let (homepage, https_first, clean_urls, zh) = {
                let st = app_state.lock_safe();
                (
                    st.config.homepage.clone(),
                    st.config.https_first,
                    st.config.clean_urls,
                    is_zh_lang(&st.config.language),
                )
            };
            let raw_target = val["url"].as_str().unwrap_or(&homepage);
            let cleaned_raw =
                super::super::url::sanitize_and_clean_url(&normalize_logical_url(raw_target), clean_urls);
            let target = apply_https_first_if_needed(&cleaned_raw, https_first);
            if !security::is_safe_navigation_target(&target) {
                return true;
            }
            let link_title: Option<String> = val["title"].as_str().and_then(|raw| {
                let collapsed: String = raw.split_whitespace().collect::<Vec<_>>().join(" ");
                let trimmed = collapsed.trim();
                if trimmed.is_empty() {
                    None
                } else if trimmed.chars().count() > 120 {
                    Some(trimmed.chars().take(120).collect())
                } else {
                    Some(trimmed.to_string())
                }
            });
            let in_bg = val["background"].as_bool().unwrap_or(false);
            let want_private = val["private"].as_bool().unwrap_or(false);
            let pre_ephemeral = want_private
                || {
                    let st = app_state.lock_safe();
                    crate::config::privacy_filter::should_skip_history_url(&target, &st.config)
                };
            if in_bg {
                {
                    let mut tm = tab_manager.lock_safe();
                    let (new_id, _) = tm.new_tab_with_options(&target, false, pre_ephemeral);
                    if let Some(ref t) = link_title {
                        tm.update_tab_info_with_ephemeral(new_id, Some(t), None, pre_ephemeral);
                    }
                }
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已在后台标签页打开".to_string()
                } else {
                    "Opened in background tab".to_string()
                }));
            } else {
                adblock::set_active_page_url(&target);
                let (target_id, nav_url) = {
                    let mut tm = tab_manager.lock_safe();
                    if (target == "fynexo://settings" || target == "fynexo://notes") && !want_private {
                        if let Some(existing_id) = tm.find_tab_by_logical_url(&target) {
                            let url = tm
                                .switch_tab(existing_id)
                                .unwrap_or_else(|| target.clone());
                            (existing_id, url)
                        } else {
                            let (id, url) = tm.new_tab_with_options(&target, true, pre_ephemeral);
                            if let Some(ref t) = link_title {
                                tm.update_tab_info_with_ephemeral(id, Some(t), None, pre_ephemeral);
                            }
                            (id, url)
                        }
                    } else {
                        let (id, url) = tm.new_tab_with_options(&target, true, pre_ephemeral);
                        if let Some(ref t) = link_title {
                            tm.update_tab_info_with_ephemeral(id, Some(t), None, pre_ephemeral);
                        }
                        (id, url)
                    }
                };
                let switch_url = if nav_url == "fynexo://settings"
                    || nav_url == "fynexo://bookmarks"
                    || nav_url == "fynexo://notes"
                {
                    if let Some(hash_idx) = raw_target.find('#') {
                        format!("{}{}", nav_url, &raw_target[hash_idx..])
                    } else {
                        nav_url
                    }
                } else {
                    nav_url
                };
                let _ = proxy.send_event(UserEvent::SwitchTab {
                    win_id: source_win_id,
                    id: target_id,
                    url: switch_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "REORDER_TAB" => {
            if let (Some(from_id), Some(to_id)) =
                (val["from_id"].as_u64(), val["to_id"].as_u64())
            {
                let edge = match val["edge"].as_str() {
                    Some("before") => Some("before"),
                    Some("after") => Some("after"),
                    _ => None,
                };
                if tab_manager
                    .lock_safe()
                    .reorder_tab_with_edge(from_id as usize, to_id as usize, edge)
                {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "SWITCH_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let target_url_opt = tab_manager.lock_safe().switch_tab(id as usize);
                if let Some(target_url) = target_url_opt {
                    adblock::set_active_page_url(&target_url);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: id as usize,
                        url: target_url,
                    });
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "TOGGLE_PIN_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let pinned_opt = tab_manager.lock_safe().toggle_pin_tab(id as usize);
                if let Some(pinned) = pinned_opt {
                    let zh = is_zh_cfg(app_state);
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    let _ = proxy.send_event(UserEvent::Toast(
                        if pinned {
                            if zh { "已固定标签页".to_string() } else { "Tab pinned".to_string() }
                        } else {
                            if zh { "已取消固定标签页".to_string() } else { "Tab unpinned".to_string() }
                        },
                    ));
                }
            }
        }
        "TOGGLE_BACKGROUND_PLAY" => {
            if let Some(id) = val["id"].as_u64() {
                let active_opt = tab_manager.lock_safe().toggle_background_play(id as usize);
                if let Some(active) = active_opt {
                    let zh = is_zh_cfg(app_state);
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    let _ = proxy.send_event(UserEvent::Toast(
                        if active {
                            if zh {
                                "后台保活已开启（永不休眠）".to_string()
                            } else {
                                "Background running active (Never resets)".to_string()
                            }
                        } else {
                            if zh {
                                "后台保活已关闭".to_string()
                            } else {
                                "Background running disabled".to_string()
                            }
                        },
                    ));
                    let _ = proxy.send_event(UserEvent::ToggleBackgroundPlay {
                        win_id: source_win_id,
                        id: id as usize,
                        active,
                    });
                }
            }
        }
        "TOGGLE_MUTE_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let muted_opt = tab_manager.lock_safe().toggle_mute_tab(id as usize);
                if let Some(muted) = muted_opt {
                    let zh = is_zh_cfg(app_state);
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    let _ = proxy.send_event(UserEvent::ToggleTabMute {
                        win_id: source_win_id,
                        id: id as usize,
                        muted,
                    });
                    let _ = proxy.send_event(UserEvent::Toast(
                        if muted {
                            if zh { "已静音此标签页".to_string() } else { "Tab audio muted".to_string() }
                        } else {
                            if zh { "已取消静音".to_string() } else { "Tab audio unmuted".to_string() }
                        },
                    ));
                }
            }
        }
        "GET_RESOURCE_USAGE" => {
            let _ = proxy.send_event(UserEvent::RequestResourceUsage(source_win_id));
        }
        "LIST_WINDOWS" => {
            let _ = proxy.send_event(UserEvent::ListOtherWindows {
                win_id: source_win_id,
            });
        }
        "MOVE_TAB_TO_WINDOW" => {
            if let (Some(tab_id), Some(to_win_id)) =
                (val["id"].as_u64(), val["target_win_id"].as_u64())
            {
                let _ = proxy.send_event(UserEvent::MoveTabToWindow {
                    from_win_id: source_win_id,
                    tab_id: tab_id as usize,
                    to_win_id: to_win_id as usize,
                    insert_frac: None,
                });
            }
        }
        "SLEEP_TAB" => {
            if let Some(tab_id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::SleepTab {
                    win_id: source_win_id,
                    tab_id: tab_id as usize,
                });
            }
        }
        "GET_TAB_PREVIEW" => {
            if let Some(id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::RequestTabPreview {
                    win_id: source_win_id,
                    tab_id: id as usize,
                });
            }
        }
        "FORCE_TRIM_MEMORY" => {
            let _ = proxy.send_event(UserEvent::TrimWorkingSet(source_win_id));
        }
        "SAVE_WORKSPACE" => {
            if let Some(name) = val["name"].as_str() {
                let clean_name: String = name.trim().chars().take(64).collect();
                if clean_name.is_empty() {
                    return true;
                }
                tab_manager.lock_safe().save_workspace(&clean_name);
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::SyncConfig);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已保存工作区「{}」", clean_name)
                } else {
                    format!("Workspace '{}' saved", clean_name)
                }));
            }
        }
        "LOAD_WORKSPACE" => {
            if let Some(name) = val["name"].as_str() {
                let loaded = {
                    let mut tm = tab_manager.lock_safe();
                    tm.load_workspace(name)
                        .map(|target_url| (tm.active_id, target_url))
                };
                if let Some((next_id, target_url)) = loaded {
                    let zh = is_zh_cfg(app_state);
                    adblock::set_active_page_url(&target_url);
                    let _ = proxy.send_event(UserEvent::ResetWorkspace {
                        win_id: source_win_id,
                        active_id: next_id,
                        active_url: target_url,
                    });
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已恢复工作区「{}」", name)
                    } else {
                        format!("Workspace '{}' restored", name)
                    }));
                }
            }
        }
        "DELETE_WORKSPACE" => {
            if let Some(name) = val["name"].as_str() {
                if TabManager::delete_workspace(name) {
                    let zh = is_zh_cfg(app_state);
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                    let _ = proxy.send_event(UserEvent::Toast(if zh {
                        format!("已删除工作区「{}」", name)
                    } else {
                        format!("Workspace '{}' deleted", name)
                    }));
                }
            }
        }
        "CLOSE_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let closed_id = id as usize;
                let force = val["force"].as_bool().unwrap_or(false);
                let (default_url, zh) = {
                    let st = app_state.lock_safe();
                    (st.config.homepage.clone(), is_zh_lang(&st.config.language))
                };
                let outcome = tab_manager.lock_safe().close_tab(
                    closed_id,
                    &default_url,
                    force,
                );
                match outcome {
                    Ok(Some(next_url)) => {
                        let next_id = tab_manager.lock_safe().active_id;
                        adblock::set_active_page_url(&next_url);
                        if next_id == closed_id {
                            let _ = proxy.send_event(UserEvent::Navigate {
                                win_id: source_win_id,
                                url: next_url,
                            });
                        } else {
                            let _ = proxy.send_event(UserEvent::SwitchTab {
                                win_id: source_win_id,
                                id: next_id,
                                url: next_url,
                            });
                        }
                        let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    }
                    Ok(None) => {
                        let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    }
                    Err(msg) => {
                        let out = if zh && msg.contains("pinned") {
                            "该标签页已固定 — 请右键点击或点击图钉取消固定后再关闭".to_string()
                        } else {
                            msg.to_string()
                        };
                        let _ = proxy.send_event(UserEvent::Toast(out));
                    }
                }
            }
        }
        "DUPLICATE_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let dup_opt = tab_manager.lock_safe().duplicate_tab(id as usize);
                if let Some((new_id, nav_url)) = dup_opt {
                    adblock::set_active_page_url(&nav_url);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: new_id,
                        url: nav_url,
                    });
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "CLOSE_OTHER_TABS" => {
            if let Some(id) = val["id"].as_u64() {
                let default_url = app_state.lock_safe().config.homepage.clone();
                let nav_opt = tab_manager
                    .lock_safe()
                    .close_other_tabs(id as usize, &default_url);
                if let Some(url) = nav_opt {
                    let next_id = tab_manager.lock_safe().active_id;
                    adblock::set_active_page_url(&url);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: next_id,
                        url,
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "CLOSE_TABS_TO_RIGHT" => {
            if let Some(id) = val["id"].as_u64() {
                let default_url = app_state.lock_safe().config.homepage.clone();
                let nav_opt = tab_manager
                    .lock_safe()
                    .close_tabs_to_right(id as usize, &default_url);
                if let Some(url) = nav_opt {
                    let next_id = tab_manager.lock_safe().active_id;
                    adblock::set_active_page_url(&url);
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: next_id,
                        url,
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "CLOSE_ALL_TABS" => {
            let default_url = app_state.lock_safe().config.homepage.clone();
            let nav_url = tab_manager.lock_safe().close_all_tabs(&default_url);
            let next_id = tab_manager.lock_safe().active_id;
            adblock::set_active_page_url(&nav_url);
            let _ = proxy.send_event(UserEvent::SwitchTab {
                win_id: source_win_id,
                id: next_id,
                url: nav_url,
            });
            let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
        }
        "CLOSE_PRIVATE_TABS" => {
            let (default_url, zh) = {
                let st = app_state.lock_safe();
                (st.config.homepage.clone(), is_zh_lang(&st.config.language))
            };
            let (next_id, nav_url, removed) = tab_manager
                .lock_safe()
                .close_private_tabs(&default_url);
            if removed > 0 {
                adblock::set_active_page_url(&nav_url);
                let _ = proxy.send_event(UserEvent::SwitchTab {
                    win_id: source_win_id,
                    id: next_id,
                    url: nav_url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    format!("已关闭 {} 个无痕标签页", removed)
                } else {
                    format!("Closed {} InPrivate tab(s)", removed)
                }));
            }
        }
        "REOPEN_CLOSED_TAB" => {
            let idx = val["index"].as_u64().unwrap_or(0) as usize;
            let reopened = {
                let mut tm = tab_manager.lock_safe();
                tm.reopen_closed_tab_at(idx)
                    .map(|(url, _scroll_y)| (tm.active_id, url))
            };
            if let Some((next_id, url)) = reopened {
                let zh = is_zh_cfg(app_state);
                adblock::set_active_page_url(&url);
                let _ = proxy.send_event(UserEvent::SwitchTab {
                    win_id: source_win_id,
                    id: next_id,
                    url,
                });
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "已恢复关闭的标签页".to_string()
                } else {
                    "Reopened closed tab".to_string()
                }));
            } else {
                let zh = is_zh_cfg(app_state);
                let _ = proxy.send_event(UserEvent::Toast(if zh {
                    "没有最近关闭的标签页".to_string()
                } else {
                    "No recently closed tabs".to_string()
                }));
            }
        }
        "UPDATE_TAB_TITLE" => {
            if source_tab_id == 0 {
                return true;
            }
            let title = val["title"].as_str();
            let raw_norm_url = val["url"].as_str().map(normalize_logical_url);
            // Prevent external content origins from spoofing an internal fynexo:// tab URL.
            let norm_url = match raw_norm_url {
                Some(ref u)
                    if !security::is_internal_origin(origin) && security::is_internal_origin(u) =>
                {
                    None
                }
                other => other,
            };
            let nsfw_meta = val["nsfw_meta"].as_bool().unwrap_or(false);
            if matches!(norm_url.as_deref(), Some("about:blank") | Some("")) {
                return true;
            }
            let effective_url_for_filter: Option<String> = norm_url.clone().or_else(|| {
                let tm = tab_manager.lock_safe();
                tm.tabs
                    .iter()
                    .find(|t| t.id == source_tab_id)
                    .map(|t| t.url.clone())
            });
            // Live RTA / 18+ meta-tag enforcement for unknown adult sites under Moderate/Strict Content Filter
            if nsfw_meta {
                if let Some(ref cur_u) = effective_url_for_filter {
                    if cur_u.starts_with("http://") || cur_u.starts_with("https://") {
                        let access = adblock::check_navigation_access(cur_u, true);
                        if access.is_blocked() {
                            adblock::record_block();
                            let bhost = adblock::extract_host(cur_u)
                                .unwrap_or("")
                                .to_ascii_lowercase();
                            let blocked_url = crate::pages::build_blocked_url(
                                access.reason_code(),
                                &bhost,
                                cur_u,
                            );
                            let mut tm = tab_manager.lock_safe();
                            let target_tid = if source_tab_id == 0 {
                                tm.active_id
                            } else {
                                source_tab_id
                            };
                            let was_priv = tm.is_tab_private_ephemeral(target_tid);
                            tm.update_tab_info_with_ephemeral(
                                target_tid,
                                None,
                                Some(&blocked_url),
                                was_priv,
                            );
                            drop(tm);
                            let _ = proxy.send_event(UserEvent::Navigate {
                                win_id: source_win_id,
                                url: blocked_url,
                            });
                            let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                            return true;
                        }
                    }
                }
            }
            let skip_private = {
                let st = app_state.lock_safe();
                effective_url_for_filter.as_deref().is_some_and(|u| {
                    crate::config::privacy_filter::should_skip_history(
                        u,
                        title.unwrap_or(""),
                        nsfw_meta,
                        &st.config,
                    )
                })
            };
            let (changed, is_active_source, tab_incog) = {
                let mut tm = tab_manager.lock_safe();
                let is_priv = tm.is_tab_private_ephemeral(source_tab_id) || skip_private;
                let ch = tm.update_tab_info_with_ephemeral(
                    source_tab_id,
                    title,
                    norm_url.as_deref(),
                    is_priv,
                );
                (
                    ch,
                    tm.active_id == source_tab_id,
                    tm.is_incognito() || is_priv,
                )
            };
            if is_active_source {
                if let Some(ref u) = norm_url {
                    adblock::set_active_page_url(u);
                }
            }
            if changed {
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                let _ = proxy.send_event(UserEvent::SyncNavState {
                    win_id: source_win_id,
                    tab_id: source_tab_id,
                });
            }
            if !tab_incog && !skip_private {
                if let (Some(t), Some(u)) = (title, norm_url.as_deref()) {
                    let mut st = app_state.lock_safe();
                    if !st.config.incognito {
                        st.userdata.record_visit(t, u);
                    }
                }
            }
        }
        "UPDATE_TAB_MEDIA_STATE" => {
            #[cfg(target_os = "windows")]
            {
                let _ = source_tab_id;
            }
            #[cfg(not(target_os = "windows"))]
            {
                if source_tab_id == 0 {
                    return true;
                }
                if let Some(playing) = val["playing"].as_bool() {
                    let mut tm = tab_manager.lock_safe();
                    let tab_url = tm.url_and_scroll_for(source_tab_id).0;
                    let effective_playing = playing && !security::is_internal_origin(&tab_url);
                    if tm.set_tab_playing_audio(source_tab_id, effective_playing) {
                        let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                    }
                }
            }
        }
        "SAVE_SCROLL" => {
            if source_tab_id == 0 {
                return true;
            }
            if let Some(scroll_y) = val["scroll_y"].as_f64() {
                let mut tm = tab_manager.lock_safe();
                if tm.update_tab_scroll(source_tab_id, scroll_y) {
                    tm.save();
                }
            }
        }
        "TOGGLE_FULLSCREEN" => {
            let explicit = val.get("force").and_then(|v| v.as_bool());
            let _ = proxy.send_event(UserEvent::ToggleFullscreen {
                win_id: source_win_id,
                explicit,
            });
        }
        "SET_ZOOM" => {
            let is_global = val["global"].as_bool().unwrap_or(false);
            let (active_url_opt, is_private_ctx) = {
                let tm = tab_manager.lock_safe();
                let u = tm.active_url();
                let priv_ctx = tm.is_incognito() || tm.is_tab_private_ephemeral(tm.active_id);
                (if u.is_empty() { None } else { Some(u) }, priv_ctx)
            };
            let (new_zoom, host_opt, persisted, zh) = {
                let mut locked = app_state.lock_safe();
                let priv_all = is_private_ctx || locked.config.incognito;
                let active_host: Option<String> = if is_global {
                    None
                } else {
                    active_url_opt
                        .as_deref()
                        .and_then(super::super::webview::site_override_key_for_url)
                };
                let matched_override_key: Option<String> = active_host.as_ref().and_then(|host| {
                    locked
                        .config
                        .site_overrides
                        .keys()
                        .find(|k| k.eq_ignore_ascii_case(host))
                        .cloned()
                });
                let base_zoom = matched_override_key
                    .as_ref()
                    .and_then(|k| locked.config.site_overrides.get(k))
                    .and_then(|ov| ov.zoom)
                    .unwrap_or(locked.config.default_zoom);
                let target = if let Some(abs_z) = val["zoom"].as_f64() {
                    abs_z
                } else if let Some(delta) = val["delta"].as_f64() {
                    base_zoom + delta
                } else {
                    locked.config.default_zoom
                };
                let clamped = ((target * 100.0).round() / 100.0).clamp(0.5, 2.5);
                let mut saved = false;
                if let Some(ref host) = active_host {
                    if !priv_all {
                        let key = matched_override_key.unwrap_or_else(|| host.clone());
                        if (clamped - locked.config.default_zoom).abs() < 0.005 {
                            if let Some(ov) = locked.config.site_overrides.get_mut(&key) {
                                ov.zoom = None;
                                if ov.dark_mode.is_empty()
                                    && !ov.super_copy
                                    && ov.media_rate.is_none()
                                {
                                    locked.config.site_overrides.remove(&key);
                                }
                            }
                        } else {
                            let ov = locked.config.site_overrides.entry(key).or_default();
                            ov.zoom = Some(clamped);
                        }
                        locked.config.save();
                        locked.config_mtime = AppConfig::mtime();
                        saved = true;
                    }
                } else {
                    locked.config.default_zoom = clamped;
                    locked.config.save();
                    locked.config_mtime = AppConfig::mtime();
                    saved = true;
                }
                (clamped, active_host, saved, is_zh_lang(&locked.config.language))
            };
            let _ = proxy.send_event(UserEvent::ApplyZoom(new_zoom));
            if persisted {
                let _ = proxy.send_event(UserEvent::SyncConfig);
            }
            let pct = (new_zoom * 100.0).round() as i32;
            let _ = proxy.send_event(UserEvent::Toast(match host_opt {
                Some(h) => {
                    if zh {
                        format!("{} 缩放：{}%", h, pct)
                    } else {
                        format!("{} zoom: {}%", h, pct)
                    }
                }
                None => {
                    if zh {
                        format!("默认缩放：{}%", pct)
                    } else {
                        format!("Default zoom: {}%", pct)
                    }
                }
            }));
        }
        "CLEAR_SITE_DATA" => {
            let zh = is_zh_cfg(app_state);
            let _ = proxy.send_event(UserEvent::ClearSiteData(source_win_id));
            let _ = proxy.send_event(UserEvent::Toast(if zh {
                "已清除网页缓存与站点数据".to_string()
            } else {
                "Cleared WebView cache & site data".to_string()
            }));
        }
        "GET_TABS" => {
            let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
        }
        "BOSS_KEY_TOGGLE" => {
            let _ = proxy.send_event(UserEvent::ToggleBossKey(source_win_id));
        }
        "WINDOW_DRAG" => {
            let _ = proxy.send_event(UserEvent::WindowDrag(source_win_id));
        }
        "WINDOW_MINIMIZE" => {
            let _ = proxy.send_event(UserEvent::WindowMinimize(source_win_id));
        }
        "WINDOW_MAXIMIZE" => {
            let _ = proxy.send_event(UserEvent::WindowMaximize(source_win_id));
        }
        "WINDOW_CLOSE" => {
            if val["disable_confirm"].as_bool().unwrap_or(false) {
                let changed = {
                    let mut locked = app_state.lock_safe();
                    if locked.config.confirm_window_close {
                        locked.config.confirm_window_close = false;
                        locked.config.save();
                        locked.config_mtime = AppConfig::mtime();
                        true
                    } else {
                        false
                    }
                };
                crate::util::flush_pending_writes();
                if changed {
                    let _ = proxy.send_event(UserEvent::SyncConfig);
                }
            }
            let _ = proxy.send_event(UserEvent::WindowClose(source_win_id));
        }
        "GO_BACK" => {
            let _ = proxy.send_event(UserEvent::GoBack(source_win_id));
        }
        "GO_FORWARD" => {
            let _ = proxy.send_event(UserEvent::GoForward(source_win_id));
        }
        "JUMP_TAB_HISTORY" => {
            if let Some(off) = val["offset"].as_i64() {
                if off != 0 && (-30..=30).contains(&off) {
                    let _ = proxy.send_event(UserEvent::JumpTabHistory {
                        win_id: source_win_id,
                        offset: off as i32,
                    });
                }
            }
        }
        "MEDIA_CONTROL" => {
            if let (Some(tid), Some(act)) = (val["tab_id"].as_u64(), val["action"].as_str()) {
                let action = act.trim().to_ascii_lowercase();
                if matches!(action.as_str(), "toggle_play" | "pip" | "mute") {
                    let _ = proxy.send_event(UserEvent::MediaControl {
                        win_id: source_win_id,
                        tab_id: tid as usize,
                        action,
                    });
                }
            }
        }
        "GET_TLS_CERT" => {
            let url = val["url"].as_str().unwrap_or("").trim().to_string();
            if url.starts_with("https://") || url.starts_with("http://") {
                let _ = proxy.send_event(UserEvent::QueryTlsCert {
                    win_id: source_win_id,
                    url,
                });
            }
        }
        "GET_LAN_IP" => {
            let _ = proxy.send_event(UserEvent::QueryLanIp(source_win_id));
        }
        "SYNC_NAV_STATE" => {
            let tid = if source_tab_id == 0 {
                tab_manager.lock_safe().active_id
            } else {
                source_tab_id
            };
            let _ = proxy.send_event(UserEvent::SyncNavState {
                win_id: source_win_id,
                tab_id: tid,
            });
        }
        "RELOAD" => {
            let _ = proxy.send_event(UserEvent::Reload(source_win_id));
        }
        "STOP_LOADING" => {
            let _ = proxy.send_event(UserEvent::StopLoading(source_win_id));
        }
        "HARD_RELOAD" => {
            let clear_site_data = val["clear_site_data"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(UserEvent::HardReload {
                win_id: source_win_id,
                clear_site_data,
            });
        }
        "CAPTURE_VIEWPORT_SCREENSHOT" => {
            let _ = proxy.send_event(UserEvent::CaptureViewportScreenshot(source_win_id));
        }
        "OPEN_DEVTOOLS" => {
            let force_open = val["force_open"].as_bool().unwrap_or(false);
            let force_window = val["force_window"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(UserEvent::OpenDevtools {
                win_id: source_win_id,
                force_open,
                force_window,
            });
        }
        "CLOSE_DEVTOOLS" => {
            let _ = proxy.send_event(UserEvent::CloseDevtools(source_win_id));
        }
        "SET_DEVTOOLS_DOCK" => {
            if let Some(side) = val["side"].as_str() {
                let norm = AppConfig::normalize_devtools_dock_side(side).to_string();
                {
                    let mut st = app_state.lock_safe();
                    st.config.devtools_dock_side = norm.clone();
                    st.config.save();
                }
                let _ = proxy.send_event(UserEvent::SetDevtoolsDock {
                    win_id: source_win_id,
                    side: norm,
                });
            }
        }
        "SET_DEVTOOLS_RATIO" => {
            if let Some(r) = val["ratio"].as_f64() {
                if r.is_finite() {
                    let clamped = r.clamp(0.20, 0.72);
                    let commit = val["commit"].as_bool().unwrap_or(false);
                    let _ = proxy.send_event(UserEvent::SetDevtoolsRatio {
                        win_id: source_win_id,
                        ratio: clamped,
                        commit,
                    });
                }
            }
        }
        "DETACH_DEVTOOLS" => {
            let _ = proxy.send_event(UserEvent::CloseDevtools(source_win_id));
            let _ = proxy.send_event(UserEvent::OpenDevtools {
                win_id: source_win_id,
                force_open: true,
                force_window: true,
            });
        }
        "TOGGLE_RESPONSIVE_MODE" => {
            let explicit = val["active"].as_bool();
            let _ = proxy.send_event(UserEvent::ToggleResponsiveMode {
                win_id: source_win_id,
                explicit,
            });
        }
        "SET_RESPONSIVE_MODE" => {
            let active = val["active"].as_bool().unwrap_or(true);
            let width = val["width"].as_u64().unwrap_or(390).clamp(240, 3840) as u32;
            let height = val["height"].as_u64().unwrap_or(844).clamp(240, 2160) as u32;
            let dpr_raw = val["dpr"].as_f64().unwrap_or(2.0);
            let dpr = if dpr_raw.is_finite() { dpr_raw.clamp(1.0, 3.0) } else { 2.0 };
            let mobile = val["mobile"].as_bool().unwrap_or(true);
            let zoom_raw = val["zoom"].as_f64().unwrap_or(0.0);
            let zoom = if zoom_raw.is_finite() { zoom_raw.clamp(0.0, 2.0) } else { 0.0 };
            let preset = val["preset"]
                .as_str()
                .unwrap_or("responsive")
                .chars()
                .take(40)
                .collect::<String>();
            let network = match val["network"].as_str().unwrap_or("none") {
                "fast4g" => "fast4g",
                "slow3g" => "slow3g",
                "offline" => "offline",
                _ => "none",
            }
            .to_string();
            let color_scheme = match val["color_scheme"].as_str().unwrap_or("auto") {
                "light" => "light",
                "dark" => "dark",
                _ => "auto",
            }
            .to_string();
            let dual_view = val["dual_view"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(UserEvent::SetResponsiveMode {
                win_id: source_win_id,
                active,
                width,
                height,
                dpr,
                mobile,
                zoom,
                preset,
                network,
                color_scheme,
                dual_view,
            });
        }
        "INSTALL_WEB_APP" => {
            let name = val["name"].as_str().unwrap_or("").to_string();
            let url = val["url"].as_str().unwrap_or("").to_string();
            let create_desktop = val["create_desktop"].as_bool().unwrap_or(true);
            let create_start_menu = val["create_start_menu"].as_bool().unwrap_or(true);
            let launch_now = val["launch_now"].as_bool().unwrap_or(true);
            let icon_png_b64 = val["icon_png_b64"]
                .as_str()
                .filter(|s| !s.is_empty() && s.len() <= 512_000)
                .map(|s| s.to_string());
            let _ = proxy.send_event(UserEvent::InstallWebApp {
                win_id: source_win_id,
                name,
                url,
                create_desktop,
                create_start_menu,
                icon_png_b64,
                launch_now,
            });
        }
        "LAUNCH_WEB_APP" => {
            if let Some(id) = val["id"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
                let _ = proxy.send_event(UserEvent::LaunchWebApp {
                    id: id.to_string(),
                });
            }
        }
        "UNINSTALL_WEB_APP" => {
            if let Some(id) = val["id"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
                let _ = proxy.send_event(UserEvent::UninstallWebApp {
                    id: id.to_string(),
                });
            }
        }
        "RECREATE_WEB_APP_SHORTCUT" => {
            if let Some(id) = val["id"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
                let _ = proxy.send_event(UserEvent::RecreateWebAppShortcut {
                    id: id.to_string(),
                });
            }
        }
        "OPEN_APP_IN_BROWSER" => {
            let url = val["url"].as_str().unwrap_or("").to_string();
            let _ = proxy.send_event(UserEvent::OpenAppInBrowser {
                win_id: source_win_id,
                url,
            });
        }
        "SET_WINDOW_ALWAYS_ON_TOP" => {
            let enabled = val["enabled"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(UserEvent::SetWindowAlwaysOnTop {
                win_id: source_win_id,
                enabled,
            });
        }
        "SET_WINDOW_OPACITY" => {
            let opacity = val["opacity"].as_f64().unwrap_or(1.0);
            let _ = proxy.send_event(UserEvent::SetWindowOpacity {
                win_id: source_win_id,
                opacity: if opacity.is_finite() { opacity.clamp(0.45, 1.0) } else { 1.0 },
            });
        }
        "MINIMIZE_TO_TRAY" => {
            let _ = proxy.send_event(UserEvent::MinimizeToTray(source_win_id));
        }
        "OPEN_LINK_PEEK" => {
            if let Some(u) = val["url"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
                if security::is_safe_external_http_url(u) {
                    let _ = proxy.send_event(UserEvent::OpenLinkPeek {
                        win_id: source_win_id,
                        url: u.to_string(),
                    });
                }
            }
        }
        "CLOSE_LINK_PEEK" => {
            let _ = proxy.send_event(UserEvent::CloseLinkPeek(source_win_id));
        }
        "PROMOTE_LINK_PEEK" => {
            let _ = proxy.send_event(UserEvent::PromoteLinkPeek(source_win_id));
        }
        "SET_TAB_AUTO_RELOAD" => {
            let tab_id = val["id"].as_u64().unwrap_or(0) as usize;
            let interval_secs = val["interval_secs"].as_u64().unwrap_or(0).min(3600);
            if tab_id > 0 {
                let _ = proxy.send_event(UserEvent::SetTabAutoReload {
                    win_id: source_win_id,
                    tab_id,
                    interval_secs,
                });
            }
        }
        "NEW_CONTAINER_TAB" => {
            let container = crate::tabs::normalize_container_id(
                val["container"].as_str().unwrap_or(""),
            );
            let url = val["url"]
                .as_str()
                .map(str::trim)
                .filter(|s| !s.is_empty() && security::is_safe_navigation_target(s))
                .map(|s| s.to_string());
            let _ = proxy.send_event(UserEvent::NewContainerTab {
                win_id: source_win_id,
                container,
                url,
            });
        }
        "RELOAD_TAB" => {
            if let Some(id) = val["id"].as_u64() {
                let _ = proxy.send_event(UserEvent::ReloadTab {
                    win_id: source_win_id,
                    id: id as usize,
                });
            }
        }
        "SYNC_HUD_LAYOUT" => {
            let ci = &val["content_inset"];
            let inset = HudInsetLogical {
                top: ci["top"].as_f64().unwrap_or(0.0).clamp(0.0, 2000.0),
                left: ci["left"].as_f64().unwrap_or(0.0).clamp(0.0, 2000.0),
                right: ci["right"].as_f64().unwrap_or(0.0).clamp(0.0, 2000.0),
                bottom: ci["bottom"].as_f64().unwrap_or(0.0).clamp(0.0, 2000.0),
            };
            let mut regions = Vec::new();
            if let Some(arr) = val["regions"].as_array() {
                for item in arr.iter().take(32) {
                    let w = item["w"].as_f64().unwrap_or(0.0);
                    let h = item["h"].as_f64().unwrap_or(0.0);
                    if w > 0.5 && h > 0.5 && w.is_finite() && h.is_finite() {
                        regions.push(HudRegionRectLogical {
                            x: item["x"].as_f64().unwrap_or(0.0),
                            y: item["y"].as_f64().unwrap_or(0.0),
                            w,
                            h,
                            r: item["r"].as_f64().unwrap_or(0.0).max(0.0),
                        });
                    }
                }
            }
            let chrome_count = val["chrome_count"]
                .as_u64()
                .map(|n| n as usize)
                .unwrap_or(regions.len());
            let has_overlay = val["has_overlay"].as_bool().unwrap_or(false);
            let frame_radius = val["frame_radius"]
                .as_f64()
                .filter(|v| v.is_finite())
                .unwrap_or(0.0)
                .clamp(0.0, 32.0);
            let _ = proxy.send_event(UserEvent::SyncHudLayout {
                win_id: source_win_id,
                inset,
                regions,
                chrome_count,
                has_overlay,
                frame_radius,
            });
        }
        "SYNC_SIDE_WEB_PANEL" => {
            let open = val["open"].as_bool().unwrap_or(false);
            let url = val["url"].as_str().unwrap_or("").trim().to_string();
            let rect = &val["rect"];
            let x = rect["x"].as_f64().filter(|v| v.is_finite()).unwrap_or(0.0).max(0.0);
            let y = rect["y"].as_f64().filter(|v| v.is_finite()).unwrap_or(0.0).max(0.0);
            let w = rect["w"].as_f64().filter(|v| v.is_finite()).unwrap_or(0.0).clamp(0.0, 2400.0);
            let h = rect["h"].as_f64().filter(|v| v.is_finite()).unwrap_or(0.0).clamp(0.0, 2400.0);
            let mobile_ua = val["mobile_ua"].as_bool().unwrap_or(true);
            let reload = val["reload"].as_bool().unwrap_or(false);
            let nav = val["nav"].as_str().unwrap_or("").trim().to_string();
            let _ = proxy.send_event(UserEvent::SyncSideWebPanel {
                win_id: source_win_id,
                open,
                url,
                x,
                y,
                w,
                h,
                mobile_ua,
                reload,
                nav,
            });
        }
        "HOVER_LINK_URL" => {
            let raw = val["url"].as_str().unwrap_or("").trim();
            let clean: String = raw
                .chars()
                .filter(|c| !c.is_control())
                .take(1024)
                .collect();
            let _ = proxy.send_event(UserEvent::HoverLinkUrl {
                win_id: source_win_id,
                url: clean,
            });
        }
        "HUD_FIND_IN_PAGE" => {
            let query = val["query"].as_str().unwrap_or("").chars().take(256).collect();
            let step = val["step"].as_i64().unwrap_or(0).clamp(-1, 1) as i32;
            let case_sensitive = val["case_sensitive"].as_bool().unwrap_or(false);
            let close = val["close"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(UserEvent::FindInPage {
                win_id: source_win_id,
                query,
                step,
                case_sensitive,
                close,
            });
        }
        "HUD_FIND_RESULT" => {
            let current = val["current"].as_u64().unwrap_or(0) as usize;
            let total = val["total"].as_u64().unwrap_or(0) as usize;
            let _ = proxy.send_event(UserEvent::FindInPageResult {
                win_id: source_win_id,
                current,
                total,
            });
        }
        "BATCH_TABS_ACTION" => {
            let action = val["action"].as_str().unwrap_or("").trim().to_string();
            let ids: Vec<usize> = val["ids"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|v| v.as_u64().map(|n| n as usize))
                        .take(256)
                        .collect()
                })
                .unwrap_or_default();
            if !action.is_empty() {
                let _ = proxy.send_event(UserEvent::BatchTabsAction {
                    win_id: source_win_id,
                    ids,
                    action,
                    group_name: val["group_name"].as_str().map(|s| s.to_string()),
                    group_color: val["group_color"].as_str().map(|s| s.to_string()),
                    group_id: val["group_id"].as_str().map(|s| s.to_string()),
                    folder: val["folder"].as_str().map(|s| s.to_string()),
                });
            }
        }
        "MOVE_TAB_TO_OTHER_WINDOW" => {
            let tab_id = val["id"]
                .as_u64()
                .map(|n| n as usize)
                .unwrap_or_else(|| tab_manager.lock_safe().active_id);
            let _ = proxy.send_event(UserEvent::MoveTabToOtherWindow {
                from_win_id: source_win_id,
                tab_id,
            });
        }
        "CONTENT_ACTION" => {
            if let Some(action) = val["action"].as_str() {
                let trimmed = action.trim();
                if !trimmed.is_empty() && trimmed.len() <= 64 {
                    let _ = proxy.send_event(UserEvent::ContentAction {
                        win_id: source_win_id,
                        action: trimmed.to_string(),
                        payload: val.get("payload").cloned().unwrap_or(serde_json::Value::Null),
                    });
                }
            }
        }
        "HUD_ACTION" => {
            if let Some(action) = val["action"].as_str() {
                let trimmed = action.trim();
                if !trimmed.is_empty() && trimmed.len() <= 64 {
                    let _ = proxy.send_event(UserEvent::HudAction {
                        win_id: source_win_id,
                        action: trimmed.to_string(),
                    });
                }
            }
        }
        "CONTENT_POINTER_DOWN" => {
            let _ = proxy.send_event(UserEvent::ContentPointerDown {
                win_id: source_win_id,
            });
        }
        "CONTENT_PAGE_META" => {
            if source_tab_id == 0 {
                return true;
            }
            let _ = proxy.send_event(UserEvent::ContentPageMeta {
                win_id: source_win_id,
                tab_id: source_tab_id,
                meta: val.get("meta").cloned().unwrap_or(serde_json::Value::Null),
            });
        }
        "CREATE_TAB_GROUP" => {
            if let Some(tid) = val["tab_id"].as_u64() {
                let title = val["title"].as_str().unwrap_or("Group");
                let color = val["color"].as_str().unwrap_or("blue");
                if tab_manager
                    .lock_safe()
                    .create_tab_group(tid as usize, title, color)
                    .is_some()
                {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "SET_TAB_GROUP" => {
            if let Some(tid) = val["tab_id"].as_u64() {
                let gid = val["group_id"].as_str();
                if tab_manager.lock_safe().set_tab_group(tid as usize, gid) {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "UPDATE_TAB_GROUP" => {
            if let Some(gid) = val["group_id"].as_str() {
                let title = val["title"].as_str();
                let color = val["color"].as_str();
                if tab_manager.lock_safe().update_tab_group(gid, title, color) {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "TOGGLE_TAB_GROUP_COLLAPSE" => {
            if let Some(gid) = val["group_id"].as_str() {
                if tab_manager.lock_safe().toggle_group_collapsed(gid) {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "UNGROUP_TABS" => {
            if let Some(gid) = val["group_id"].as_str() {
                if tab_manager.lock_safe().ungroup_tabs(gid) {
                    let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
                }
            }
        }
        "CLOSE_TAB_GROUP" => {
            if let Some(gid) = val["group_id"].as_str() {
                let hp = app_state.lock_safe().config.homepage.clone();
                let switch_opt = {
                    let mut tm = tab_manager.lock_safe();
                    let next_u = tm.close_group_tabs(gid, &hp);
                    next_u.map(|u| (tm.active_id, u))
                };
                if let Some((aid, next_url)) = switch_opt {
                    let _ = proxy.send_event(UserEvent::SwitchTab {
                        win_id: source_win_id,
                        id: aid,
                        url: next_url,
                    });
                }
                let _ = proxy.send_event(UserEvent::SyncTabs(source_win_id));
            }
        }
        "TOGGLE_SPLIT_VIEW" => {
            let tab_id = val["tab_id"].as_u64().map(|v| v as usize);
            let _ = proxy.send_event(UserEvent::ToggleSplitView {
                win_id: source_win_id,
                tab_id,
            });
        }
        "SET_SPLIT_TAB" => {
            let tab_id = val["tab_id"].as_u64().map(|v| v as usize);
            let _ = proxy.send_event(UserEvent::ToggleSplitView {
                win_id: source_win_id,
                tab_id,
            });
        }
        "SPLIT_DROP_TAB" => {
            let source_tab_id = val["source_tab_id"].as_u64().unwrap_or(0) as usize;
            let target_tab_id = val["target_tab_id"].as_u64().unwrap_or(0) as usize;
            let side = match val["side"].as_str().unwrap_or("right") {
                "left" => "left".to_string(),
                "top" => "top".to_string(),
                "bottom" => "bottom".to_string(),
                _ => "right".to_string(),
            };
            if source_tab_id != 0 && target_tab_id != 0 && source_tab_id != target_tab_id {
                let _ = proxy.send_event(UserEvent::SplitDropTab {
                    win_id: source_win_id,
                    source_tab_id,
                    target_tab_id,
                    side,
                });
            }
        }
        "REMOVE_SPLIT_TAB" => {
            if let Some(tab_id) = val["tab_id"].as_u64().map(|v| v as usize) {
                if tab_id != 0 {
                    let _ = proxy.send_event(UserEvent::RemoveSplitTab {
                        win_id: source_win_id,
                        tab_id,
                    });
                }
            }
        }
        "SET_SPLIT_RATIO" => {
            if let Some(ratio) = val["ratio"].as_f64() {
                if ratio.is_finite() {
                    let node_id = val["node_id"].as_u64().map(|v| v as u32);
                    let _ = proxy.send_event(UserEvent::SetSplitRatio {
                        win_id: source_win_id,
                        node_id,
                        ratio: ratio.clamp(0.15, 0.85),
                    });
                }
            }
        }
        "SWAP_SPLIT_PANES" => {
            let _ = proxy.send_event(UserEvent::SwapSplitPanes(source_win_id));
        }
        "CLOSE_SPLIT_VIEW" => {
            let _ = proxy.send_event(UserEvent::CloseSplitView(source_win_id));
        }
        "CAPTURE_SCREENSHOT" => {
            let _ = proxy.send_event(UserEvent::CaptureScreenshot(source_win_id));
        }
        "CAPTURE_FULL_SCREENSHOT" => {
            let _ = proxy.send_event(UserEvent::CaptureFullScreenshot(source_win_id));
        }
        "SAVE_MARKDOWN_FILE" => {
            let title = val["title"].as_str().unwrap_or("article").trim().to_string();
            let url = val["url"].as_str().unwrap_or("").trim().to_string();
            let markdown = val["markdown"].as_str().unwrap_or("").to_string();
            if !markdown.trim().is_empty() && markdown.len() <= 4 * 1024 * 1024 {
                let _ = proxy.send_event(UserEvent::SaveMarkdownFile {
                    title,
                    url,
                    markdown,
                });
            }
        }
        "SAVE_OFFLINE_HTML" => {
            let title = val["title"].as_str().unwrap_or("page").trim().to_string();
            let page_url = val["url"].as_str().unwrap_or("").trim().to_string();
            let html = val["html"].as_str().unwrap_or("").to_string();
            let (dl_dir, zh) = {
                let st = app_state.lock_safe();
                (
                    crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                    is_zh_lang(&st.config.language),
                )
            };
            super::super::site_data::save_offline_html(
                dl_dir,
                title,
                page_url,
                html,
                proxy.clone(),
                zh,
            );
        }
        "TRANSLATE_BATCH" => {
            let req_id = val["req_id"].as_u64().unwrap_or(0);
            let target_lang = val["target_lang"].as_str().unwrap_or("zh-CN");
            let mut items: Vec<(u32, String)> = Vec::new();
            if let Some(arr) = val["items"]
                .as_array()
                .or_else(|| val["segments"].as_array())
            {
                for it in arr.iter().take(36) {
                    if let (Some(id), Some(text)) = (it["id"].as_u64(), it["text"].as_str()) {
                        items.push((id as u32, text.to_string()));
                    }
                }
            }
            if !items.is_empty() {
                let tid = if source_tab_id == 0 {
                    tab_manager.lock_safe().active_id
                } else {
                    source_tab_id
                };
                let provider = app_state.lock_safe().config.translate_provider.clone();
                super::super::translate::spawn_translate_batch(
                    source_win_id,
                    tid,
                    req_id,
                    &provider,
                    target_lang,
                    items,
                    proxy.clone(),
                );
            }
        }
        "GET_SITE_COOKIES" => {
            let req_id = val["req_id"].as_u64().unwrap_or(0);
            let uri = val["uri"].as_str().unwrap_or("").trim().to_string();
            if uri.starts_with("http://") || uri.starts_with("https://") {
                let _ = proxy.send_event(UserEvent::QuerySiteCookies {
                    win_id: source_win_id,
                    req_id,
                    uri,
                });
            }
        }
        "DELETE_SITE_COOKIE" => {
            if let (Some(name), Some(domain)) = (val["name"].as_str(), val["domain"].as_str()) {
                let path = val["path"].as_str().unwrap_or("/").to_string();
                let uri = val["uri"].as_str().unwrap_or("").to_string();
                let _ = proxy.send_event(UserEvent::DeleteSiteCookie {
                    win_id: source_win_id,
                    name: name.to_string(),
                    domain: domain.to_string(),
                    path,
                    uri,
                });
            }
        }
        "CLEAR_ORIGIN_COOKIES" => {
            let uri = val["uri"].as_str().unwrap_or("").trim().to_string();
            if uri.starts_with("http://") || uri.starts_with("https://") {
                let _ = proxy.send_event(UserEvent::ClearOriginCookies {
                    win_id: source_win_id,
                    uri,
                });
            }
        }
        "SAVE_PAGE_PDF" => {
            let _ = proxy.send_event(UserEvent::SavePagePdf(source_win_id));
        }
        "RECORD_ANDROID_DOWNLOAD" => {
            let name = val["name"]
                .as_str()
                .unwrap_or("")
                .trim()
                .chars()
                .take(180)
                .collect::<String>();
            if !name.is_empty() {
                let status = match val["status"].as_str().unwrap_or("completed") {
                    "downloading" => "downloading",
                    "paused" => "paused",
                    "cancelled" => "cancelled",
                    "failed" => "failed",
                    "interrupted" => "interrupted",
                    _ => "completed",
                }
                .to_string();
                let id = val["id"].as_u64().unwrap_or(0);
                let bytes = val["bytes"].as_u64().unwrap_or(0);
                let url = val["url"]
                    .as_str()
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty());
                let _ = proxy.send_event(UserEvent::DownloadUpdate {
                    id,
                    name,
                    status,
                    bytes_received: bytes,
                    total_bytes: bytes,
                    speed_bps: 0,
                    saved_path: None,
                    url,
                });
            }
        }
        "SAVE_IMAGE_URL" => {
            let url = val["url"].as_str().unwrap_or("").trim().to_string();
            if url.starts_with("data:image/") || security::is_safe_external_http_url(&url) {
                let _ = proxy.send_event(UserEvent::SaveImageUrl {
                    win_id: source_win_id,
                    url,
                });
            }
        }
        "CLEAR_BROWSING_DATA" => {
            let range_str = val["range"].as_str().unwrap_or("all").trim().to_ascii_lowercase();
            let range_secs: u64 = match range_str.as_str() {
                "1h" | "hour" => 3600,
                "24h" | "day" => 86_400,
                "7d" | "week" => 7 * 86_400,
                "30d" | "month" => 30 * 86_400,
                _ => 0,
            };
            let clear_history = val["history"].as_bool().unwrap_or(false);
            let clear_cookies = val["cookies"].as_bool().unwrap_or(false);
            let clear_cache = val["cache"].as_bool().unwrap_or(false);
            if clear_history || clear_cookies || clear_cache {
                let _ = proxy.send_event(UserEvent::ClearBrowsingData {
                    win_id: source_win_id,
                    range_secs,
                    clear_history,
                    clear_cookies,
                    clear_cache,
                });
            }
        }
        _ => return false,
    }
    true
}

fn is_local_or_lan_host(host: &str) -> bool {
    let h = host.trim().to_ascii_lowercase();
    if h.is_empty()
        || h == "localhost"
        || h == "fynexo.localhost"
        || h == "0.0.0.0"
        || h == "::1"
        || h == "[::1]"
        || h.ends_with(".localhost")
        || h.ends_with(".local")
        || h.ends_with(".test")
        || h.starts_with("127.")
        || h.starts_with("10.")
        || h.starts_with("192.168.")
    {
        return true;
    }
    if let Some(rest) = h.strip_prefix("172.") {
        if let Some(oct2) = rest.split('.').next().and_then(|s| s.parse::<u8>().ok()) {
            if (16..=31).contains(&oct2) {
                return true;
            }
        }
    }
    false
}

fn apply_https_first_if_needed(url: &str, https_first: bool) -> String {
    if !https_first {
        return url.to_string();
    }
    let Some(rest) = url.strip_prefix("http://") else {
        return url.to_string();
    };
    let host = adblock::extract_host(url).unwrap_or("");
    if is_local_or_lan_host(host) {
        url.to_string()
    } else {
        format!("https://{}", rest)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn https_first_upgrades_public_http_and_keeps_local_dev_hosts() {
        assert_eq!(
            apply_https_first_if_needed("http://example.com/path?a=1", true),
            "https://example.com/path?a=1"
        );
        assert_eq!(
            apply_https_first_if_needed("http://example.com/path", false),
            "http://example.com/path"
        );
        assert_eq!(
            apply_https_first_if_needed("http://localhost:3000/api", true),
            "http://localhost:3000/api"
        );
        assert_eq!(
            apply_https_first_if_needed("http://127.0.0.1:8080/", true),
            "http://127.0.0.1:8080/"
        );
        assert_eq!(
            apply_https_first_if_needed("http://192.168.1.50/admin", true),
            "http://192.168.1.50/admin"
        );
        assert_eq!(
            apply_https_first_if_needed("http://172.20.0.2:5173/", true),
            "http://172.20.0.2:5173/"
        );
    }
}
