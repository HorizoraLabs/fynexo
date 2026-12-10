pub mod dl_accel;
pub mod downloads;
pub mod events;
pub mod importer;
pub mod ipc;
pub mod memory;
pub mod os_integration;
pub mod scheduler;
pub mod security;
pub mod site_data;
pub mod state;
pub mod suggest;
pub mod sync;
pub mod tab_pool;
pub mod translate;
pub mod url;
pub mod webview;

pub use events::UserEvent;
pub use state::AppState;

use std::collections::{HashMap, HashSet};
use std::error::Error;
use std::sync::{Arc, Mutex};
use tao::{
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget},
    window::{WindowBuilder, WindowId},
};
use wry::WebContext;

#[cfg(target_os = "windows")]
use wry::{MemoryUsageLevel, WebViewExtWindows};

use crate::adblock;
#[cfg(not(target_os = "windows"))]
use crate::chrome_ext::HudChromeExtension;
use crate::chrome_ext;
use crate::config::data_dir;
use crate::tabs::TabManager;
use crate::util::LockExt;

#[cfg(target_os = "windows")]
use self::events::{HudInsetLogical, HudRegionRectLogical};
#[cfg(target_os = "windows")]
use self::memory::{
    force_empty_working_set, force_empty_working_set_with_roots, get_process_tree_memory_with_roots,
};
#[cfg(not(target_os = "windows"))]
use self::memory::get_process_tree_memory_with_roots;
use self::scheduler::RevealScheduler;
use self::tab_pool::TabPool;
use self::url::{is_internal_url, to_webview_url};
#[cfg(target_os = "windows")]
use self::webview::{
    apply_hud_window_region, bring_hud_to_top, build_hud_webview, estimate_initial_regions,
    is_hud_taking_focus, logical_regions_to_physical, place_behind_hud, sync_webview_bounds,
    HudRegionRect,
};
use self::webview::{
    build_extension_popup_webview, build_tab_webview, compute_content_bounds,
    effective_zoom_for_url, estimate_initial_inset, ContentBounds, TabLaunch,
};

struct BossKeySnapshot {
    prev_active_tab_id: usize,
    #[allow(dead_code)]
    prev_split_tab_id: Option<usize>,
    decoy_tab_id: usize,
    created_decoy_tab: bool,
    muted_by_boss: Vec<usize>,
}

struct BrowserWindow {
    win_id: usize,
    window: tao::window::Window,
    #[cfg(target_os = "windows")]
    hud_webview: wry::WebView,
    #[cfg(target_os = "windows")]
    hud_inset: HudInsetLogical,
    #[cfg(target_os = "windows")]
    hud_regions_logical: Vec<HudRegionRectLogical>,
    #[cfg(target_os = "windows")]
    hud_has_overlay: bool,
    #[cfg(target_os = "windows")]
    hud_layout_synced: bool,
    #[cfg(target_os = "windows")]
    content_bounds: ContentBounds,
    #[cfg(target_os = "windows")]
    split_tab_id: Option<usize>,
    #[cfg(target_os = "windows")]
    split_ratio: f64,
    #[cfg(target_os = "windows")]
    last_hud_size: (u32, u32),
    #[cfg(target_os = "windows")]
    last_applied_phys_regions: Vec<HudRegionRect>,
    #[cfg(target_os = "windows")]
    last_applied_content_bounds: ContentBounds,
    #[cfg(target_os = "windows")]
    last_applied_split: (Option<usize>, u32),
    #[cfg(target_os = "windows")]
    last_backdrop_sig: Option<(String, bool)>,
    #[cfg(target_os = "windows")]
    last_hud_runtime_hash: u64,
    incognito_window: bool,
    tab_manager: Arc<Mutex<TabManager>>,
    pool: TabPool,
    active_tab_id: usize,
    loading_tabs: HashSet<usize>,
    was_minimized: bool,
    last_maximize_time: std::time::Instant,
    boss_key_state: Option<BossKeySnapshot>,
    #[cfg(target_os = "android")]
    last_android_tab_sync_at: Option<std::time::Instant>,
}

impl BrowserWindow {
    #[cfg(target_os = "windows")]
    fn split_pane_bounds(&self) -> (ContentBounds, ContentBounds) {
        let cb = self.content_bounds;
        let gap = 4u32;
        if cb.width <= 320 {
            return (cb, cb);
        }
        let ratio = self.split_ratio.clamp(0.25, 0.75);
        let left_w = ((cb.width as f64) * ratio)
            .round()
            .clamp(160.0, (cb.width.saturating_sub(160 + gap)) as f64) as u32;
        let right_w = cb.width.saturating_sub(left_w + gap);
        let left = ContentBounds {
            x: cb.x,
            y: cb.y,
            width: left_w,
            height: cb.height,
        };
        let right = ContentBounds {
            x: cb.x + (left_w + gap) as i32,
            y: cb.y,
            width: right_w,
            height: cb.height,
        };
        (left, right)
    }

    #[cfg(target_os = "windows")]
    fn primary_content_bounds(&self) -> ContentBounds {
        if self.split_tab_id.is_some_and(|sid| sid != self.active_tab_id) {
            self.split_pane_bounds().0
        } else {
            self.content_bounds
        }
    }

    #[cfg(target_os = "windows")]
    fn sync_split_hud_state(&self, bridge_tok_js: &str) {
        let active_split = self
            .split_tab_id
            .filter(|&sid| sid != self.active_tab_id)
            .unwrap_or(0);
        let ratio = self.split_ratio.clamp(0.25, 0.75);
        let script = format!(
            "window.__fynexo_set_split_state__ && window.__fynexo_set_split_state__({}, {:.4}, {});",
            active_split, ratio, bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    fn reveal_tab_safe(&mut self, id: usize, bridge_tok_js: &str) {
        #[cfg(target_os = "windows")]
        let cbounds = self.primary_content_bounds();
        #[cfg(not(target_os = "windows"))]
        let cbounds = self.content_bounds_val();
        let focus_tab = self.should_focus_content();
        #[cfg(target_os = "windows")]
        let hud = Some(&self.hud_webview);
        #[cfg(not(target_os = "windows"))]
        let hud: Option<&wry::WebView> = None;
        self.pool
            .reveal_tab(id, cbounds, hud, focus_tab, bridge_tok_js);
        #[cfg(target_os = "windows")]
        if let Some(sid) = self.split_tab_id {
            if sid != id && self.pool.contains(sid) {
                let (_, right_b) = self.split_pane_bounds();
                self.pool
                    .show_secondary_tab(sid, right_b, Some(&self.hud_webview));
            }
        }
    }

    #[inline]
    fn content_bounds_val(&self) -> ContentBounds {
        #[cfg(target_os = "windows")]
        {
            self.primary_content_bounds()
        }
        #[cfg(not(target_os = "windows"))]
        {
            ContentBounds::default()
        }
    }

    #[inline]
    fn should_focus_content(&self) -> bool {
        #[cfg(target_os = "windows")]
        {
            !self.hud_has_overlay
        }
        #[cfg(not(target_os = "windows"))]
        {
            true
        }
    }

    fn eval_hud(&self, script: &str) {
        #[cfg(target_os = "windows")]
        {
            let _ = self.hud_webview.evaluate_script(script);
        }
        #[cfg(not(target_os = "windows"))]
        {
            eval_on_active_and_visible(&self.pool, self.active_tab_id, self.pool.visible_id(), script);
        }
    }

    fn eval_hud_and_tabs(&self, script: &str) {
        #[cfg(target_os = "windows")]
        {
            let _ = self.hud_webview.evaluate_script(script);
        }
        eval_on_active_and_visible(&self.pool, self.active_tab_id, self.pool.visible_id(), script);
    }

    fn sync_hud_loading_state(&self, immediate: bool, bridge_tok_js: &str) {
        let script = if self.loading_tabs.contains(&self.active_tab_id) {
            format!(
                "window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                bridge_tok_js
            )
        } else {
            format!(
                "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__({}, {});",
                if immediate { "true" } else { "false" },
                bridge_tok_js
            )
        };
        self.eval_hud(&script);
    }

    #[cfg(target_os = "windows")]
    fn recompute_dual_layout(&mut self) {
        let sz = self.window.inner_size();
        if sz.width == 0 || sz.height == 0 {
            return;
        }
        let sf = self.window.scale_factor().max(0.1);
        self.content_bounds = compute_content_bounds(sz.width, sz.height, sf, self.hud_inset);
        if !self.hud_layout_synced {
            self.hud_regions_logical = estimate_initial_regions(
                self.hud_inset,
                sz.width as f64 / sf,
                sz.height as f64 / sf,
            );
        }
        let size_changed = (sz.width, sz.height) != self.last_hud_size;
        if size_changed {
            sync_webview_bounds(&self.hud_webview, sz.width, sz.height);
            self.last_hud_size = (sz.width, sz.height);
        }
        let phys = logical_regions_to_physical(
            &self.hud_regions_logical,
            sz.width,
            sz.height,
            sf,
            self.content_bounds,
        );
        if phys != self.last_applied_phys_regions {
            apply_hud_window_region(&self.hud_webview, &phys);
            self.last_applied_phys_regions = phys;
        }
        let effective_split_id = self
            .split_tab_id
            .filter(|&sid| sid != self.active_tab_id && self.pool.contains(sid));
        let split_key = (effective_split_id, (self.split_ratio * 1000.0).round() as u32);
        let bounds_changed = self.content_bounds != self.last_applied_content_bounds;
        let split_changed = split_key != self.last_applied_split
            || self.pool.secondary_visible_id() != effective_split_id;
        if size_changed || split_changed {
            bring_hud_to_top(&self.hud_webview);
            if let Some(vis) = self.pool.visible_webview() {
                place_behind_hud(vis, &self.hud_webview);
            }
        }
        if bounds_changed || split_changed {
            if let Some(sid) = effective_split_id {
                let (left_b, right_b) = self.split_pane_bounds();
                self.pool
                    .show_secondary_tab(sid, right_b, Some(&self.hud_webview));
                self.pool.resize_split(left_b, right_b);
            } else {
                self.pool.hide_secondary_tab();
                self.pool.resize_all(self.content_bounds);
            }
            self.last_applied_content_bounds = self.content_bounds;
            self.last_applied_split = split_key;
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn spawn_browser_window(
    win_id: usize,
    restore_primary: bool,
    start_url: Option<String>,
    incognito_window: bool,
    cascade_index: usize,
    event_loop_target: &EventLoopWindowTarget<UserEvent>,
    web_context: &mut WebContext,
    app_state: &Arc<Mutex<AppState>>,
    event_proxy: &EventLoopProxy<UserEvent>,
) -> Result<BrowserWindow, Box<dyn Error>> {
    let (homepage, restore_session, global_incog, filter_nsfw_session) = {
        let st = app_state.lock_safe();
        (
            st.config.homepage.clone(),
            st.config.restore_session,
            st.config.incognito,
            st.config.filter_nsfw_session,
        )
    };
    let effective_incog = global_incog || incognito_window;
    let init_target = start_url.unwrap_or_else(|| homepage.clone());

    let (startup_mode, startup_urls, new_tab_pos, close_tab_focus) = {
        let st = app_state.lock_safe();
        (
            st.config.startup_mode.clone(),
            st.config.startup_urls.clone(),
            st.config.new_tab_position.clone(),
            st.config.close_tab_focus.clone(),
        )
    };
    let mut tm = if restore_primary {
        let mode_lc = startup_mode.trim().to_ascii_lowercase();
        let valid_startup: Vec<String> = startup_urls
            .iter()
            .map(|u| u.trim())
            .filter(|u| !u.is_empty() && security::is_safe_navigation_target(u))
            .take(10)
            .map(url::normalize_logical_url)
            .collect();
        if mode_lc == "urls" && !valid_startup.is_empty() {
            TabManager::new_with_urls(&valid_startup, effective_incog)
        } else if mode_lc == "newtab" {
            TabManager::new(&init_target, effective_incog)
        } else {
            TabManager::load_or_new(&init_target, restore_session, effective_incog)
        }
    } else {
        TabManager::new(&init_target, effective_incog)
    };
    tm.set_tab_behavior(&new_tab_pos, &close_tab_focus);
    tm.set_filter_nsfw_session(filter_nsfw_session);
    tm.set_persist_session(restore_primary && !incognito_window);
    let tab_manager = Arc::new(Mutex::new(tm));

    let title = if incognito_window {
        "Fynexo · Private"
    } else {
        "Fynexo"
    };

    #[allow(unused_mut)]
    let mut win_builder = WindowBuilder::new()
        .with_title(title)
        .with_window_icon(os_integration::create_app_window_icon())
        .with_background_color((9, 9, 11, 255));
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        win_builder = win_builder
            .with_decorations(false)
            .with_resizable(true)
            .with_inner_size(tao::dpi::LogicalSize::new(1280.0, 840.0));
        if cascade_index == 0 {
            win_builder = win_builder.with_maximized(true);
        } else {
            let offset = 40.0 + ((cascade_index % 6) as f64) * 28.0;
            win_builder = win_builder.with_position(tao::dpi::LogicalPosition::new(offset, offset));
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let _ = cascade_index;

    let window = win_builder.build(event_loop_target)?;
    let (initial_active_id, active_logical, initial_muted) = {
        let tm_guard = tab_manager.lock_safe();
        let aid = tm_guard.active_id;
        let muted = tm_guard.tab_meta(aid).map(|(_, m)| m).unwrap_or(false);
        (aid, tm_guard.active_url(), muted)
    };
    adblock::set_active_page_url(&active_logical);

    let (init_inset, init_backdrop, init_dark) = {
        let mut st = app_state.lock_safe();
        let _ = st.reload_if_changed();
        (
            estimate_initial_inset(&st, &active_logical, false),
            st.styles.tokens.window_backdrop.clone(),
            st.prefers_dark_color_scheme(),
        )
    };
    os_integration::apply_window_backdrop(&window, &init_backdrop, init_dark);
    let win_size = window.inner_size();
    let sf = window.scale_factor().max(0.1);
    let init_content_bounds = compute_content_bounds(win_size.width, win_size.height, sf, init_inset);

    #[cfg(target_os = "windows")]
    let (hud_webview, hud_regions_logical) = build_hud_webview(
        &window,
        web_context,
        win_id,
        incognito_window,
        init_inset,
        app_state,
        &tab_manager,
        event_proxy,
    )?;

    let initial_webview = build_tab_webview(
        &window,
        web_context,
        TabLaunch {
            win_id,
            tab_id: initial_active_id,
            url: &active_logical,
            visible: true,
            init_bounds: init_content_bounds,
        },
        app_state,
        &tab_manager,
        event_proxy,
    )?;

    #[cfg(target_os = "windows")]
    {
        place_behind_hud(&initial_webview.webview, &hud_webview);
        bring_hud_to_top(&hud_webview);
    }

    let pool = TabPool::new(initial_active_id, initial_webview);
    if let Some(wv) = pool.get_webview(initial_active_id) {
        set_webview_os_muted(wv, initial_muted);
    }

    Ok(BrowserWindow {
        win_id,
        window,
        #[cfg(target_os = "windows")]
        hud_webview,
        #[cfg(target_os = "windows")]
        hud_inset: init_inset,
        #[cfg(target_os = "windows")]
        hud_regions_logical,
        #[cfg(target_os = "windows")]
        hud_has_overlay: false,
        #[cfg(target_os = "windows")]
        hud_layout_synced: false,
        #[cfg(target_os = "windows")]
        content_bounds: init_content_bounds,
        #[cfg(target_os = "windows")]
        split_tab_id: None,
        #[cfg(target_os = "windows")]
        split_ratio: 0.5,
        #[cfg(target_os = "windows")]
        last_hud_size: (0, 0),
        #[cfg(target_os = "windows")]
        last_applied_phys_regions: Vec::new(),
        #[cfg(target_os = "windows")]
        last_applied_content_bounds: ContentBounds::default(),
        #[cfg(target_os = "windows")]
        last_applied_split: (None, 500),
        #[cfg(target_os = "windows")]
        last_backdrop_sig: None,
        #[cfg(target_os = "windows")]
        last_hud_runtime_hash: 0,
        incognito_window,
        tab_manager,
        pool,
        active_tab_id: initial_active_id,
        loading_tabs: HashSet::new(),
        was_minimized: false,
        last_maximize_time: std::time::Instant::now(),
        boss_key_state: None,
        #[cfg(target_os = "android")]
        last_android_tab_sync_at: None,
    })
}

fn parse_cli_launch_url() -> Option<String> {
    let mut skip_next = false;
    for arg in std::env::args().skip(1) {
        if skip_next {
            skip_next = false;
            continue;
        }
        if arg == "--profile" {
            skip_next = true;
            continue;
        }
        if arg.starts_with("--") {
            continue;
        }
        if let Some(target) = os_integration::parse_launch_target(&arg) {
            return Some(target);
        }
    }
    None
}

pub fn run() -> Result<(), Box<dyn Error>> {
    let cli_launch_url = parse_cli_launch_url();
    let active_prof = crate::config::active_profile_id();
    if os_integration::try_forward_to_running_instance(active_prof, cli_launch_url.as_deref()) {
        return Ok(());
    }
    let app_state = Arc::new(Mutex::new(AppState::load()));
    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let event_proxy: EventLoopProxy<UserEvent> = event_loop.create_proxy();
    os_integration::start_single_instance_listener(active_prof, event_proxy.clone());
    let mut web_context = WebContext::new(Some(data_dir().join("webview_profile")));

    let primary_win = spawn_browser_window(
        1,
        cli_launch_url.is_none(),
        cli_launch_url,
        false,
        0,
        &event_loop,
        &mut web_context,
        &app_state,
        &event_proxy,
    )?;

    {
        let st = app_state.lock_safe();
        if st.boot_chrome_ext_enabled {
            if let Some(wv) = primary_win.pool.visible_webview() {
                chrome_ext::windows_bridge::sync_all_extensions(
                    wv,
                    st.chrome_extensions.clone(),
                    event_proxy.clone(),
                );
            }
        }
    }

    let mut windows: HashMap<usize, BrowserWindow> = HashMap::new();
    let mut win_by_tao_id: HashMap<WindowId, usize> = HashMap::new();
    win_by_tao_id.insert(primary_win.window.id(), primary_win.win_id);
    windows.insert(primary_win.win_id, primary_win);

    let mut next_win_id: usize = 2;
    let mut focused_win_id: usize = 1;
    #[allow(clippy::type_complexity)]
    let mut ext_popup: Option<(tao::window::Window, wry::WebView, String)> = None;

    let state_for_event = Arc::clone(&app_state);
    let event_proxy_for_run = event_proxy.clone();
    let reveal_scheduler = RevealScheduler::new(event_proxy.clone());
    let bridge_tok_js =
        serde_json::to_string(security::bridge_token()).unwrap_or_else(|_| "\"\"".to_string());

    event_loop.run(move |event, event_loop_target, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::NewEvents(StartCause::Init) => (),
            Event::UserEvent(UserEvent::SyncHudLayout {
                win_id,
                inset,
                regions,
                has_overlay,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.hud_inset = inset;
                    bw.hud_regions_logical = regions;
                    bw.hud_has_overlay = has_overlay;
                    bw.hud_layout_synced = true;
                    bw.recompute_dual_layout();
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, inset, regions, has_overlay);
            }
            Event::UserEvent(UserEvent::ContentAction {
                win_id,
                action,
                payload,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(wv) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        if action == "focus_content" {
                            let _ = wv.focus();
                        } else {
                            if matches!(
                                action.as_str(),
                                "open_find" | "start_element_picker" | "toggle_dev_drawer"
                            ) {
                                let _ = wv.focus();
                            }
                            if let (Ok(act_json), Ok(pay_json)) = (
                                serde_json::to_string(&action),
                                serde_json::to_string(&payload),
                            ) {
                                let script = format!(
                                    "window.__fynexo_content_action__ && window.__fynexo_content_action__({}, {}, {});",
                                    act_json, pay_json, bridge_tok_js
                                );
                                let _ = wv.evaluate_script(&script);
                            }
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::HudAction { win_id, action }) => {
                if let Some(bw) = windows.get(&win_id) {
                    #[cfg(target_os = "windows")]
                    if matches!(
                        action.as_str(),
                        "open_omnibox"
                            | "open_command_palette"
                            | "toggle_side_panel"
                            | "open_tab_search"
                            | "open_history"
                            | "open_clear_data"
                            | "open_qr"
                            | "save_workspace_prompt"
                            | "request_window_close"
                    ) {
                        let _ = bw.hud_webview.focus();
                    }
                    if let Ok(act_json) = serde_json::to_string(&action) {
                        let script = format!(
                            "window.__fynexo_hud_action__ && window.__fynexo_hud_action__({}, {});",
                            act_json, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::ContentPointerDown { win_id }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get(&win_id) {
                    if bw.hud_has_overlay {
                        let script = format!(
                            "window.__fynexo_hud_action__ && window.__fynexo_hud_action__(\"dismiss_overlays\", {});",
                            bridge_tok_js
                        );
                        let _ = bw.hud_webview.evaluate_script(&script);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::ContentPageMeta { win_id, tab_id, meta }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get(&win_id) {
                    if bw.active_tab_id == tab_id {
                        if let Ok(meta_json) = serde_json::to_string(&meta) {
                            let script = format!(
                                "window.__fynexo_set_page_meta__ && window.__fynexo_set_page_meta__({}, {});",
                                meta_json, bridge_tok_js
                            );
                            let _ = bw.hud_webview.evaluate_script(&script);
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id, meta);
            }
            Event::UserEvent(UserEvent::NewWindow { url, incognito }) => {
                #[cfg(not(any(target_os = "android", target_os = "ios")))]
                {
                    let is_multi = state_for_event.lock_safe().config.is_multi_window();
                    if is_multi {
                        let new_wid = next_win_id;
                        next_win_id = next_win_id.saturating_add(1);
                        let cascade = windows.len();
                        match spawn_browser_window(
                            new_wid,
                            false,
                            url,
                            incognito,
                            cascade,
                            event_loop_target,
                            &mut web_context,
                            &state_for_event,
                            &event_proxy_for_run,
                        ) {
                            Ok(bw) => {
                                win_by_tao_id.insert(bw.window.id(), new_wid);
                                bw.window.set_focus();
                                windows.insert(new_wid, bw);
                                focused_win_id = new_wid;
                            }
                            Err(e) => {
                                eprintln!("[Fynexo] Failed to spawn window: {:?}", e);
                            }
                        }
                    }
                }
                #[cfg(any(target_os = "android", target_os = "ios"))]
                let _ = (url, incognito, event_loop_target, &mut next_win_id);
            }
            Event::UserEvent(UserEvent::Navigate { win_id, url }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let active_id = bw.active_tab_id;
                    if !bw.pool.contains(active_id) {
                        perform_switch_tab(
                            bw,
                            active_id,
                            &url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                    } else {
                        bw.pool.clear_runtime_hash(active_id);
                        let target = to_webview_url(&url);
                        let zoom_factor = effective_zoom_for_url(&state_for_event.lock_safe(), &url);
                        #[cfg(debug_assertions)]
                        println!("[Navigation Request w{}]: {} -> {}", win_id, url, target);
                        if is_internal_url(&url) {
                            bw.loading_tabs.remove(&active_id);
                            #[cfg(not(target_os = "android"))]
                            bw.sync_hud_loading_state(true, &bridge_tok_js);
                        } else {
                            bw.loading_tabs.insert(active_id);
                            #[cfg(not(target_os = "android"))]
                            bw.sync_hud_loading_state(false, &bridge_tok_js);
                        }
                        if bw.pool.visible_id() != Some(active_id) {
                            bw.reveal_tab_safe(active_id, &bridge_tok_js);
                        }
                        bw.pool.set_zoom_if_changed(active_id, zoom_factor);
                        if let Some(fg) = bw.pool.get_webview(active_id) {
                            #[cfg(target_os = "windows")]
                            {
                                let _ = fg.set_memory_usage_level(MemoryUsageLevel::Normal);
                                bw.pool.mark_memory_normal(active_id);
                            }
                            let _ = fg.load_url(&target);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SwitchTab { win_id, id, url }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    perform_switch_tab(
                        bw,
                        id,
                        &url,
                        &mut web_context,
                        &state_for_event,
                        &reveal_scheduler,
                        &bridge_tok_js,
                    );
                }
            }
            Event::UserEvent(UserEvent::ResetWorkspace {
                win_id,
                active_id,
                active_url,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    #[cfg(not(target_os = "android"))]
                    bw.pool.reset_all();
                    #[cfg(target_os = "windows")]
                    {
                        bw.split_tab_id = None;
                        bw.sync_split_hud_state(&bridge_tok_js);
                        bw.recompute_dual_layout();
                    }
                    bw.loading_tabs.clear();
                    bw.active_tab_id = 0;
                    perform_switch_tab(
                        bw,
                        active_id,
                        &active_url,
                        &mut web_context,
                        &state_for_event,
                        &reveal_scheduler,
                        &bridge_tok_js,
                    );
                }
            }
            Event::UserEvent(UserEvent::TabPaintReady { win_id, tab_id }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.pool.pending_reveal_id() == Some(tab_id) && bw.active_tab_id == tab_id {
                        complete_pending_reveal(bw, tab_id, &state_for_event, &bridge_tok_js);
                    }
                }
            }
            Event::UserEvent(UserEvent::RevealPendingTab { win_id, id, gen }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.pool.is_pending_match(id, gen) && bw.active_tab_id == id {
                        complete_pending_reveal(bw, id, &state_for_event, &bridge_tok_js);
                    }
                }
            }
            Event::UserEvent(UserEvent::ToggleBackgroundPlay { win_id, id, active }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    #[cfg(target_os = "windows")]
                    let is_visible_split = bw.split_tab_id == Some(id);
                    #[cfg(not(target_os = "windows"))]
                    let is_visible_split = false;
                    if !active && id != bw.active_tab_id && !is_visible_split {
                        bw.pool.pause_media(id);
                        let changed = bw.tab_manager.lock_safe().set_tab_playing_audio(id, false);
                        apply_pool_policy(bw, &state_for_event);
                        if changed {
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::ToggleTabMute { win_id, id, muted }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let mute_script = format!(
                        "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__({}, {});",
                        if muted { "true" } else { "false" },
                        bridge_tok_js
                    );
                    if let Some(wv) = bw.pool.get_webview(id) {
                        set_webview_os_muted(wv, muted);
                        let _ = wv.evaluate_script(&mute_script);
                    }
                }
            }
            Event::UserEvent(UserEvent::ToggleBossKey(_trigger_win_id)) => {
                let any_active = windows.values().any(|bw| bw.boss_key_state.is_some());
                let win_ids: Vec<usize> = windows.keys().copied().collect();
                if any_active {
                    let unmute_script = format!(
                        "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__(false, {});",
                        bridge_tok_js
                    );
                    for wid in win_ids {
                        let Some(bw) = windows.get_mut(&wid) else {
                            continue;
                        };
                        let Some(snap) = bw.boss_key_state.take() else {
                            continue;
                        };
                        let (target_id, target_url, unmute_ids) = {
                            let mut tm = bw.tab_manager.lock_safe();
                            let mut unmuted = Vec::new();
                            for tid in &snap.muted_by_boss {
                                if tm.set_tab_muted(*tid, false).is_some() {
                                    unmuted.push(*tid);
                                }
                            }
                            if snap.created_decoy_tab
                                && tm.tabs.len() > 1
                                && tm.tabs.iter().any(|t| {
                                    t.id == snap.decoy_tab_id
                                        && t.url.starts_with("fynexo://newtab")
                                })
                            {
                                let _ = tm.close_tab(snap.decoy_tab_id, "fynexo://newtab", true);
                            }
                            if let Some(u) = tm.switch_tab(snap.prev_active_tab_id) {
                                (snap.prev_active_tab_id, u, unmuted)
                            } else {
                                (tm.active_id, tm.active_url(), unmuted)
                            }
                        };
                        for tid in unmute_ids {
                            if let Some(wv) = bw.pool.get_webview(tid) {
                                set_webview_os_muted(wv, false);
                                let _ = wv.evaluate_script(&unmute_script);
                            }
                        }
                        if snap.created_decoy_tab && snap.decoy_tab_id != target_id {
                            let live_tabs = bw.tab_manager.lock_safe().tabs.clone();
                            bw.pool.prune_closed_tabs(&live_tabs);
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SwitchTab {
                            win_id: wid,
                            id: target_id,
                            url: target_url,
                        });
                        #[cfg(target_os = "windows")]
                        if let Some(prev_split) = snap.prev_split_tab_id {
                            if prev_split != target_id
                                && bw.tab_manager.lock_safe().tabs.iter().any(|t| t.id == prev_split)
                            {
                                let _ = event_proxy_for_run.send_event(UserEvent::ToggleSplitView {
                                    win_id: wid,
                                    tab_id: Some(prev_split),
                                });
                            }
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(wid));
                    }
                    let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        "已恢复之前标签与音量".to_string()
                    } else {
                        "Restored previous tab & audio".to_string()
                    }));
                } else {
                    let mute_script = format!(
                        "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__(true, {});",
                        bridge_tok_js
                    );
                    for wid in win_ids {
                        let Some(bw) = windows.get_mut(&wid) else {
                            continue;
                        };
                        #[cfg(target_os = "windows")]
                        let prev_split_tab_id = bw.split_tab_id;
                        #[cfg(not(target_os = "windows"))]
                        let prev_split_tab_id: Option<usize> = None;
                        #[cfg(target_os = "windows")]
                        if bw.split_tab_id.is_some() {
                            bw.split_tab_id = None;
                            bw.sync_split_hud_state(&bridge_tok_js);
                            bw.recompute_dual_layout();
                        }
                        let (prev_active_tab_id, decoy_tab_id, created_decoy_tab, muted_by_boss) = {
                            let mut tm = bw.tab_manager.lock_safe();
                            let prev_id = tm.active_id;
                            let mut muted_ids = Vec::new();
                            let ids_to_mute: Vec<usize> = tm
                                .tabs
                                .iter()
                                .filter(|t| !t.muted)
                                .map(|t| t.id)
                                .collect();
                            for tid in ids_to_mute {
                                if tm.set_tab_muted(tid, true).is_some() {
                                    muted_ids.push(tid);
                                }
                            }
                            if let Some(existing_nt) = tm
                                .tabs
                                .iter()
                                .find(|t| t.url.starts_with("fynexo://newtab"))
                                .map(|t| t.id)
                            {
                                let _ = tm.switch_tab(existing_nt);
                                (prev_id, existing_nt, false, muted_ids)
                            } else {
                                let (new_id, _) = tm.new_tab("fynexo://newtab");
                                (prev_id, new_id, true, muted_ids)
                            }
                        };
                        for tid in &muted_by_boss {
                            if let Some(wv) = bw.pool.get_webview(*tid) {
                                set_webview_os_muted(wv, true);
                                let _ = wv.evaluate_script(&mute_script);
                            }
                        }
                        bw.boss_key_state = Some(BossKeySnapshot {
                            prev_active_tab_id,
                            prev_split_tab_id,
                            decoy_tab_id,
                            created_decoy_tab,
                            muted_by_boss,
                        });
                        let _ = event_proxy_for_run.send_event(UserEvent::SwitchTab {
                            win_id: wid,
                            id: decoy_tab_id,
                            url: "fynexo://newtab".to_string(),
                        });
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(wid));
                    }
                }
            }
            Event::UserEvent(UserEvent::BootSync { win_id, tab_id }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let target_tid = if tab_id == 0 { bw.active_tab_id } else { tab_id };
                    let (tab_state, tab_url, scroll_y, keep_bg, is_tab_muted) = {
                        let tm = bw.tab_manager.lock_safe();
                        let (u, sy) = tm.url_and_scroll_for(target_tid);
                        let (bg, muted) = tm.tab_meta(target_tid).unwrap_or((false, false));
                        (tm.get_state(), u, sy, bg, muted)
                    };
                    let is_full = bw.window.fullscreen().is_some();
                    let rt_json_res = {
                        let st = state_for_event.lock_safe();
                        if tab_id == 0 {
                            serialize_hud_for_win(&st, bw.incognito_window)
                        } else {
                            serialize_runtime_for_win(&st, tab_url.as_str(), bw.incognito_window)
                        }
                    };
                    let tabs_json_res = serde_json::to_string(&tab_state);
                    if let (Ok(rt_json), Ok(tabs_json)) = (rt_json_res, tabs_json_res) {
                        let full_str = if is_full { "true" } else { "false" };
                        let muted_str = if is_tab_muted { "true" } else { "false" };
                        let mut script = format!(
                            "window.__fynexo_boot_sync__ && window.__fynexo_boot_sync__({}, {}, {}); window.__fynexo_set_fullscreen__ && window.__fynexo_set_fullscreen__({}, {}); window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__({}, {});",
                            rt_json, tabs_json, bridge_tok_js, full_str, bridge_tok_js, muted_str, bridge_tok_js
                        );
                        if tab_id == 0 {
                            let is_active_loading = bw.loading_tabs.contains(&bw.active_tab_id);
                            script.push_str(&if is_active_loading {
                                format!(
                                    " window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                                    bridge_tok_js
                                )
                            } else {
                                format!(
                                    " window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                                    bridge_tok_js
                                )
                            });
                            #[cfg(target_os = "windows")]
                            {
                                if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                                    script.push(' ');
                                    script.push_str(&nav_state_js(fg, &bridge_tok_js));
                                }
                                let dl_json_opt = {
                                    let st = state_for_event.lock_safe();
                                    serde_json::to_string(&st.downloads_for_ui()).ok()
                                };
                                if let Some(dl_json) = dl_json_opt {
                                    script.push_str(&format!(
                                        " window.__fynexo_set_downloads__ && window.__fynexo_set_downloads__({}, {});",
                                        dl_json, bridge_tok_js
                                    ));
                                }
                                let _ = bw.hud_webview.evaluate_script(&script);
                                bw.sync_split_hud_state(&bridge_tok_js);
                            }
                        } else {
                            let rt_hash = crate::util::fnv1a_hash64(rt_json.as_bytes());
                            bw.pool.should_push_runtime(tab_id, rt_hash);
                            if scroll_y > 24.0 {
                                script.push_str(&format!(
                                    " window.__fynexo_restore_scroll__ && window.__fynexo_restore_scroll__({}, {});",
                                    scroll_y, bridge_tok_js
                                ));
                            }
                            if let Some(wv) = bw.pool.get_webview(tab_id) {
                                set_webview_os_muted(wv, is_tab_muted);
                                let nav_js = nav_state_js(wv, &bridge_tok_js);
                                script.push(' ');
                                script.push_str(&nav_js);
                                let _ = wv.evaluate_script(&script);
                                #[cfg(target_os = "windows")]
                                if tab_id == bw.active_tab_id {
                                    let _ = bw.hud_webview.evaluate_script(&nav_js);
                                }
                            }
                            if tab_id != bw.active_tab_id {
                                bw.pool.park_inactive(tab_id, keep_bg, &bridge_tok_js);
                            }
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SyncNavState { win_id, tab_id }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let target_tid = if tab_id == 0 { bw.active_tab_id } else { tab_id };
                    if let Some(wv) = bw.pool.get_webview(target_tid) {
                        let script = nav_state_js(wv, &bridge_tok_js);
                        if !script.is_empty() {
                            let _ = wv.evaluate_script(&script);
                            #[cfg(target_os = "windows")]
                            if target_tid == bw.active_tab_id {
                                let _ = bw.hud_webview.evaluate_script(&script);
                            }
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SyncConfig) => {
                let (sync_prefer_dark, filter_nsfw_session, sync_backdrop, sync_nt_pos, sync_close_focus) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.prefers_dark_color_scheme(),
                        st.config.filter_nsfw_session,
                        st.styles.tokens.window_backdrop.clone(),
                        st.config.new_tab_position.clone(),
                        st.config.close_tab_focus.clone(),
                    )
                };
                #[cfg(not(target_os = "windows"))]
                let _ = (sync_prefer_dark, &sync_backdrop);
                for bw in windows.values_mut() {
                    {
                        let mut tm = bw.tab_manager.lock_safe();
                        tm.set_filter_nsfw_session(filter_nsfw_session);
                        tm.set_tab_behavior(&sync_nt_pos, &sync_close_focus);
                    }
                    #[cfg(target_os = "android")]
                    {
                        use std::sync::atomic::{AtomicBool, Ordering};
                        static LAST_ANDROID_SYNC_CONFIG: Mutex<Option<std::time::Instant>> =
                            Mutex::new(None);
                        static PENDING_ANDROID_SYNC_CONFIG: AtomicBool = AtomicBool::new(false);
                        let throttled = if let Ok(mut guard) = LAST_ANDROID_SYNC_CONFIG.lock() {
                            if let Some(prev) = *guard {
                                if prev.elapsed() < std::time::Duration::from_millis(150) {
                                    true
                                } else {
                                    *guard = Some(std::time::Instant::now());
                                    false
                                }
                            } else {
                                *guard = Some(std::time::Instant::now());
                                false
                            }
                        } else {
                            false
                        };
                        if throttled {
                            if !PENDING_ANDROID_SYNC_CONFIG.swap(true, Ordering::AcqRel) {
                                let proxy_delayed = event_proxy_for_run.clone();
                                std::thread::spawn(move || {
                                    std::thread::sleep(std::time::Duration::from_millis(150));
                                    PENDING_ANDROID_SYNC_CONFIG.store(false, Ordering::Release);
                                    let _ = proxy_delayed.send_event(UserEvent::SyncConfig);
                                });
                            }
                            continue;
                        }
                        PENDING_ANDROID_SYNC_CONFIG.store(false, Ordering::Release);
                    }
                    #[cfg(target_os = "windows")]
                    {
                        let sig = (sync_backdrop.clone(), sync_prefer_dark);
                        if bw.last_backdrop_sig.as_ref() != Some(&sig) {
                            os_integration::apply_window_backdrop(
                                &bw.window,
                                &sync_backdrop,
                                sync_prefer_dark,
                            );
                            crate::adblock::apply_windows_color_scheme(
                                &bw.hud_webview,
                                sync_prefer_dark,
                            );
                            let tab_bg = if sync_prefer_dark {
                                (12, 13, 17, 255)
                            } else {
                                (245, 245, 247, 255)
                            };
                            for wv in bw.pool.all_webviews() {
                                crate::adblock::apply_windows_color_scheme(wv, sync_prefer_dark);
                                let _ = wv.set_background_color(tab_bg);
                            }
                            bw.last_backdrop_sig = Some(sig);
                        }
                    }
                    let live_ids = bw.pool.live_ids();
                    let tab_urls: Vec<(usize, String)> = {
                        let tm = bw.tab_manager.lock_safe();
                        live_ids
                            .into_iter()
                            .map(|tid| (tid, tm.url_and_scroll_for(tid).0))
                            .collect()
                    };
                    let (hud_script_opt, per_tab_updates) = {
                        let st = state_for_event.lock_safe();
                        let mut internal_payload: Option<(String, u64)> = None;
                        let mut external_payload: Option<(String, u64)> = None;
                        #[allow(unused_mut)]
                        let mut hud_script: Option<(String, u64)> = None;
                        #[cfg(target_os = "windows")]
                        if let Ok(hud_json) = serialize_hud_for_win(&st, bw.incognito_window) {
                            let h = crate::util::fnv1a_hash64(hud_json.as_bytes());
                            if h != bw.last_hud_runtime_hash {
                                hud_script = Some((
                                    format!(
                                        "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {});",
                                        hud_json, bridge_tok_js
                                    ),
                                    h,
                                ));
                            }
                        }
                        let mut updates = Vec::with_capacity(tab_urls.len());
                        for (tid, tab_url) in tab_urls {
                            let z = effective_zoom_for_url(&st, &tab_url);
                            let is_int = security::is_internal_origin(&tab_url);
                            let cached = if is_int {
                                if internal_payload.is_none() {
                                    if let Ok(json) = serialize_runtime_for_win(
                                        &st,
                                        "fynexo://settings",
                                        bw.incognito_window,
                                    ) {
                                        let h = crate::util::fnv1a_hash64(json.as_bytes());
                                        internal_payload = Some((json, h));
                                    }
                                }
                                internal_payload.clone()
                            } else {
                                if external_payload.is_none() {
                                    if let Ok(json) = serialize_runtime_for_win(
                                        &st,
                                        "https://external.invalid/",
                                        bw.incognito_window,
                                    ) {
                                        let h = crate::util::fnv1a_hash64(json.as_bytes());
                                        external_payload = Some((json, h));
                                    }
                                }
                                external_payload.clone()
                            };
                            updates.push((tid, z, cached));
                        }
                        (hud_script, updates)
                    };
                    #[cfg(target_os = "windows")]
                    if let Some((hud_script, hud_hash)) = hud_script_opt {
                        let _ = bw.hud_webview.evaluate_script(&hud_script);
                        bw.last_hud_runtime_hash = hud_hash;
                    }
                    #[cfg(not(target_os = "windows"))]
                    let _ = hud_script_opt;
                    for (tid, z, cached) in per_tab_updates {
                        bw.pool.set_zoom_if_changed(tid, z);
                        if let Some((json, hash)) = cached {
                            if bw.pool.should_push_runtime(tid, hash) {
                                if let Some(wv) = bw.pool.get_webview(tid) {
                                    let script = format!(
                                        "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {});",
                                        json, bridge_tok_js
                                    );
                                    let _ = wv.evaluate_script(&script);
                                }
                            }
                        }
                    }
                    apply_pool_policy(bw, &state_for_event);
                }
            }
            Event::UserEvent(UserEvent::SyncTabs(win_id)) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let (current_tabs, tm_active_id, tm_active_url) = {
                        let tm = bw.tab_manager.lock_safe();
                        (tm.tabs.clone(), tm.active_id, tm.active_url())
                    };
                    if tm_active_id != 0 && tm_active_id != bw.active_tab_id {
                        perform_switch_tab(
                            bw,
                            tm_active_id,
                            &tm_active_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                    }
                    bw.pool.prune_closed_tabs(&current_tabs);
                    #[cfg(target_os = "windows")]
                    if let Some(sid) = bw.split_tab_id {
                        if !current_tabs.iter().any(|t| t.id == sid) || sid == bw.active_tab_id {
                            bw.split_tab_id = None;
                            bw.pool.hide_secondary_tab();
                            bw.recompute_dual_layout();
                            bw.sync_split_hud_state(&bridge_tok_js);
                        }
                    }
                    if bw.pool.visible_id() != Some(bw.active_tab_id)
                        && bw.pool.contains(bw.active_tab_id)
                        && (bw.pool.visible_id().is_none()
                            || bw.pool.pending_reveal_id() != Some(bw.active_tab_id))
                    {
                        bw.reveal_tab_safe(bw.active_tab_id, &bridge_tok_js);
                    }
                    let live_ids = bw.pool.live_ids();
                    let tab_state = {
                        let mut tm = bw.tab_manager.lock_safe();
                        tm.sync_suspended_flags(&live_ids);
                        tm.get_state()
                    };
                    #[cfg(target_os = "android")]
                    {
                        use std::sync::atomic::{AtomicBool, Ordering};
                        static PENDING_ANDROID_SYNC_TABS: AtomicBool = AtomicBool::new(false);
                        if bw
                            .last_android_tab_sync_at
                            .is_some_and(|t| t.elapsed() < std::time::Duration::from_millis(120))
                        {
                            if !PENDING_ANDROID_SYNC_TABS.swap(true, Ordering::AcqRel) {
                                let proxy_delayed = event_proxy_for_run.clone();
                                std::thread::spawn(move || {
                                    std::thread::sleep(std::time::Duration::from_millis(130));
                                    PENDING_ANDROID_SYNC_TABS.store(false, Ordering::Release);
                                    let _ = proxy_delayed.send_event(UserEvent::SyncTabs(win_id));
                                });
                            }
                            return;
                        }
                        PENDING_ANDROID_SYNC_TABS.store(false, Ordering::Release);
                        bw.last_android_tab_sync_at = Some(std::time::Instant::now());
                    }
                    if let Ok(json) = serde_json::to_string(&tab_state) {
                        let script = format!(
                            "window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {});",
                            json, bridge_tok_js
                        );
                        bw.eval_hud_and_tabs(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::PageStarted { win_id, tab_id, url }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let is_ephemeral = {
                        let st = state_for_event.lock_safe();
                        crate::config::should_skip_history_url(&url, &st.config)
                    };
                    let tab_changed = {
                        let mut tm = bw.tab_manager.lock_safe();
                        let keep_priv = tm.is_tab_private_ephemeral(tab_id) || is_ephemeral;
                        let ch = tm.update_tab_info_with_ephemeral(
                            tab_id,
                            None,
                            Some(&url),
                            keep_priv,
                        );
                        if tm.active_id == tab_id {
                            adblock::set_active_page_url(&url);
                        }
                        ch
                    };
                    if tab_changed {
                        #[cfg(not(target_os = "android"))]
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                    if is_internal_url(&url) {
                        bw.loading_tabs.remove(&tab_id);
                        if bw.active_tab_id == tab_id {
                            bw.sync_hud_loading_state(true, &bridge_tok_js);
                        }
                    } else {
                        bw.loading_tabs.insert(tab_id);
                        if bw.active_tab_id == tab_id {
                            let script = format!(
                                "window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                                bridge_tok_js
                            );
                            bw.eval_hud_and_tabs(&script);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::PageFinished {
                win_id,
                tab_id,
                url,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.loading_tabs.remove(&tab_id);
                    let is_ephemeral = {
                        let st = state_for_event.lock_safe();
                        crate::config::should_skip_history_url(&url, &st.config)
                    };
                    let (expected_url, scroll_y, is_tab_muted, android_tabs_json) = {
                        let mut tm = bw.tab_manager.lock_safe();
                        let keep_priv = tm.is_tab_private_ephemeral(tab_id) || is_ephemeral;
                        let _ = tm.update_tab_info_with_ephemeral(
                            tab_id,
                            None,
                            Some(&url),
                            keep_priv,
                        );
                        if tm.active_id == tab_id {
                            adblock::set_active_page_url(&url);
                        }
                        let (u, sy) = tm.url_and_scroll_for(tab_id);
                        let muted = tm.tab_meta(tab_id).map(|(_, m)| m).unwrap_or(false);
                        #[cfg(target_os = "android")]
                        let tabs_json = serde_json::to_string(&tm.get_state()).ok();
                        #[cfg(not(target_os = "android"))]
                        let tabs_json: Option<String> = None;
                        (u, sy, muted, tabs_json)
                    };
                    let site_zoom = effective_zoom_for_url(&state_for_event.lock_safe(), &url);
                    bw.pool.set_zoom_if_changed(tab_id, site_zoom);
                    if let Some(wv) = bw.pool.get_webview(tab_id) {
                        set_webview_os_muted(wv, is_tab_muted);
                        let mut script = String::new();
                        if is_tab_muted {
                            script.push_str(&format!(
                                "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__(true, {}); ",
                                bridge_tok_js
                            ));
                        }
                        if tab_id == bw.active_tab_id && bw.pool.visible_id() == Some(tab_id) {
                            script.push_str(&format!(
                                "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(false, {}); ",
                                bridge_tok_js
                            ));
                        }
                        if scroll_y > 24.0 && url == expected_url {
                            script.push_str(&format!(
                                "window.__fynexo_restore_scroll__ && window.__fynexo_restore_scroll__({}, {}); ",
                                scroll_y, bridge_tok_js
                            ));
                        }
                        if let Some(page_host) = adblock::extract_host(&url) {
                            let css = adblock::cosmetic_css_for_host(page_host);
                            if !css.is_empty() {
                                if let Ok(css_js) = serde_json::to_string(&css) {
                                    script.push_str(&format!(
                                        "window.__fynexo_apply_cosmetic_css__ && window.__fynexo_apply_cosmetic_css__({}, {}); ",
                                        css_js, bridge_tok_js
                                    ));
                                }
                            }
                        }
                        let nav_js = nav_state_js(wv, &bridge_tok_js);
                        script.push_str(&nav_js);
                        let vault_script_opt = if tab_id == bw.active_tab_id {
                            let (v_host, v_matches) = {
                                let st = state_for_event.lock_safe();
                                let h = crate::config::normalize_vault_origin_and_host(&url)
                                    .map(|(_, h)| h)
                                    .unwrap_or_default();
                                let m = st.vault.match_summaries_for_url(&url);
                                (h, m)
                            };
                            if cfg!(target_os = "android") && v_matches.is_empty() {
                                None
                            } else {
                                let v_payload = serde_json::json!({
                                    "host": v_host,
                                    "matches": v_matches,
                                });
                                serde_json::to_string(&v_payload).ok().map(|vp_js| {
                                    format!(
                                        "window.__fynexo_vault_matches__ && window.__fynexo_vault_matches__({}, {});",
                                        vp_js, bridge_tok_js
                                    )
                                })
                            }
                        } else {
                            None
                        };
                        #[cfg(not(target_os = "windows"))]
                        {
                            if let Some(ref tj) = android_tabs_json {
                                script.push_str(&format!(
                                    " window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {});",
                                    tj, bridge_tok_js
                                ));
                            }
                            if let Some(ref vs) = vault_script_opt {
                                script.push(' ');
                                script.push_str(vs);
                            }
                            if !script.trim().is_empty() {
                                let _ = wv.evaluate_script(&script);
                            }
                        }
                        #[cfg(target_os = "windows")]
                        {
                            let _ = &android_tabs_json;
                            if !script.trim().is_empty() {
                                let _ = wv.evaluate_script(&script);
                            }
                            if tab_id == bw.active_tab_id {
                                let mut hud_script = format!(
                                    "{} window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(false, {});",
                                    nav_js, bridge_tok_js
                                );
                                if let Some(ref vs) = vault_script_opt {
                                    hud_script.push(' ');
                                    hud_script.push_str(vs);
                                }
                                let _ = bw.hud_webview.evaluate_script(&hud_script);
                            }
                        }
                    }
                    if bw.active_tab_id == tab_id {
                        if let Some(gen) = bw.pool.pending_reveal_gen(tab_id) {
                            reveal_scheduler.schedule(
                                win_id,
                                tab_id,
                                gen,
                                std::time::Duration::from_millis(120),
                            );
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::DownloadUpdate {
                id,
                name,
                status,
                bytes_received,
                total_bytes,
                speed_bps,
                saved_path,
                url,
            }) => {
                let focused_is_incog = windows
                    .get(&focused_win_id)
                    .map(|bw| {
                        bw.incognito_window
                            || bw.tab_manager.lock_safe().is_tab_private_ephemeral(bw.active_tab_id)
                    })
                    .unwrap_or(false);
                let (downloads_json, toast_msg) = {
                    let mut st = state_for_event.lock_safe();
                    let persist = !focused_is_incog && !st.config.incognito;
                    let transition = st.record_download_ephemeral(
                        id,
                        name.clone(),
                        status,
                        bytes_received,
                        total_bytes,
                        speed_bps,
                        saved_path,
                        url,
                        persist,
                    );
                    let zh = crate::i18n::is_zh_locale(&st.config.language);
                    let msg = transition.map(|st_str| match st_str.as_str() {
                        "downloading" => {
                            if zh {
                                format!("正在下载：{}", name)
                            } else {
                                format!("Downloading {}", name)
                            }
                        }
                        "paused" => {
                            if zh {
                                format!("已暂停下载：{}", name)
                            } else {
                                format!("Download paused: {}", name)
                            }
                        }
                        "completed" => {
                            if zh {
                                format!("下载完成：{}", name)
                            } else {
                                format!("Download complete: {}", name)
                            }
                        }
                        "cancelled" => {
                            if zh {
                                format!("已取消下载：{}", name)
                            } else {
                                format!("Download cancelled: {}", name)
                            }
                        }
                        _ => {
                            if zh {
                                format!("下载失败：{}", name)
                            } else {
                                format!("Download failed: {}", name)
                            }
                        }
                    });
                    (serde_json::to_string(&st.downloads_for_ui()), msg)
                };
                if let Ok(dl_json) = &downloads_json {
                    #[cfg(target_os = "windows")]
                    {
                        let hud_dl_script = format!(
                            "window.__fynexo_set_downloads__ && window.__fynexo_set_downloads__({}, {});",
                            dl_json, bridge_tok_js
                        );
                        let page_dl_script = format!(
                            "window.__fynexo_on_downloads_update__ && window.__fynexo_on_downloads_update__({});",
                            dl_json
                        );
                        for bw in windows.values() {
                            let _ = bw.hud_webview.evaluate_script(&hud_dl_script);
                            let active_is_dl = {
                                let tm = bw.tab_manager.lock_safe();
                                tm.url_and_scroll_for(bw.active_tab_id)
                                    .0
                                    .starts_with("fynexo://downloads")
                            };
                            if active_is_dl {
                                eval_on_active_and_visible(
                                    &bw.pool,
                                    bw.active_tab_id,
                                    bw.pool.visible_id(),
                                    &page_dl_script,
                                );
                            }
                        }
                    }
                    #[cfg(not(target_os = "windows"))]
                    {
                        let dl_script = format!(
                            "(function(d){{if(window.__fynexo_set_downloads__)window.__fynexo_set_downloads__(d,{});if(window.__fynexo_on_downloads_update__)window.__fynexo_on_downloads_update__(d);}})({});",
                            bridge_tok_js, dl_json
                        );
                        for bw in windows.values() {
                            bw.eval_hud_and_tabs(&dl_script);
                        }
                    }
                }
                if let Some(msg) = toast_msg {
                    if let Ok(json_msg) = serde_json::to_string(&msg) {
                        let t_script = format!(
                            "window.__fynexo_toast__ && window.__fynexo_toast__({}, {});",
                            json_msg, bridge_tok_js
                        );
                        if let Some(hud) = target_hud_webview(&windows, focused_win_id) {
                            let _ = hud.evaluate_script(&t_script);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::PauseDownload(id)) => {
                let _ = downloads::pause_download(id);
            }
            Event::UserEvent(UserEvent::ResumeDownload(id)) => {
                let _ = downloads::resume_download(id);
            }
            Event::UserEvent(UserEvent::CancelDownload(id)) => {
                let _ = downloads::cancel_download(id);
                #[cfg(target_os = "android")]
                if id > 0 {
                    if let Some(wv) = target_visible_webview(&windows, focused_win_id) {
                        let script = format!(
                            "window.__fynexo_android_cancel_download__ && window.__fynexo_android_cancel_download__({}, {});",
                            id, bridge_tok_js
                        );
                        let _ = wv.evaluate_script(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::RetryDownload { win_id, url }) => {
                #[cfg(target_os = "windows")]
                {
                    let _ = win_id;
                    let _ = event_proxy_for_run.send_event(UserEvent::StartTurboDownload { url });
                }
                #[cfg(not(target_os = "windows"))]
                if let Some(bw) = windows.get_mut(&win_id) {
                    let active_is_internal = {
                        let tm = bw.tab_manager.lock_safe();
                        is_internal_url(&tm.url_and_scroll_for(bw.active_tab_id).0)
                    };
                    if active_is_internal {
                        let (new_id, _) = {
                            let mut tm = bw.tab_manager.lock_safe();
                            tm.new_tab(&url)
                        };
                        perform_switch_tab(
                            bw,
                            new_id,
                            &url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    } else if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        let _ = fg.load_url(&url);
                    }
                }
            }
            Event::UserEvent(UserEvent::StartTurboDownload { url }) => {
                let (dl_dir, threads, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        if st.config.parallel_downloads {
                            st.config.download_threads.clamp(1, 16)
                        } else {
                            1
                        },
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                let dl_id = downloads::next_download_id();
                dl_accel::start_manual_turbo_download(
                    dl_id,
                    url,
                    dl_dir,
                    threads,
                    event_proxy_for_run.clone(),
                    zh,
                );
            }
            #[cfg(target_os = "windows")]
            Event::UserEvent(UserEvent::DownloadProbeFinished {
                probe_id,
                supports_range,
                total_bytes,
                cookie_header,
            }) => {
                let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                downloads::handle_download_probe_finished(
                    probe_id,
                    supports_range,
                    total_bytes,
                    cookie_header,
                    event_proxy_for_run.clone(),
                    zh,
                );
            }
            Event::UserEvent(UserEvent::SyncDownloads) => {
                let downloads_json = {
                    let st = state_for_event.lock_safe();
                    serde_json::to_string(&st.downloads_for_ui())
                };
                if let Ok(dl_json) = downloads_json {
                    let dl_script = format!(
                        "window.__fynexo_set_downloads__ && window.__fynexo_set_downloads__({}, {}); window.__fynexo_on_downloads_update__ && window.__fynexo_on_downloads_update__({});",
                        dl_json, bridge_tok_js, dl_json
                    );
                    for bw in windows.values() {
                        bw.eval_hud_and_tabs(&dl_script);
                    }
                }
            }
            Event::UserEvent(UserEvent::TranslateResult {
                win_id,
                tab_id,
                req_id,
                target_lang,
                items,
                error,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let payload = serde_json::json!({
                        "req_id": req_id,
                        "target_lang": target_lang,
                        "items": items.into_iter().map(|(id, text)| serde_json::json!({"id": id, "text": text})).collect::<Vec<_>>(),
                        "error": error,
                    });
                    let script = format!(
                        "window.__fynexo_on_translate_result__ && window.__fynexo_on_translate_result__({}, {});",
                        payload, bridge_tok_js
                    );
                    if let Some(wv) = bw.pool.get_webview(tab_id) {
                        let _ = wv.evaluate_script(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::QuerySiteCookies {
                win_id,
                req_id,
                uri,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        site_data::query_origin_cookies(
                            fg,
                            &uri,
                            win_id,
                            req_id,
                            event_proxy_for_run.clone(),
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::SiteCookiesResult {
                win_id,
                req_id,
                uri,
                cookies,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let payload = serde_json::json!({
                        "req_id": req_id,
                        "uri": uri,
                        "cookies": cookies,
                    });
                    let script = format!(
                        "window.__fynexo_on_site_cookies__ && window.__fynexo_on_site_cookies__({}, {});",
                        payload, bridge_tok_js
                    );
                    bw.eval_hud_and_tabs(&script);
                }
            }
            Event::UserEvent(UserEvent::DeleteSiteCookie {
                win_id,
                name,
                domain,
                path,
                uri,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        let _ = site_data::delete_site_cookie(fg, &name, &domain, &path);
                        if !uri.is_empty() {
                            site_data::query_origin_cookies(
                                fg,
                                &uri,
                                win_id,
                                0,
                                event_proxy_for_run.clone(),
                            );
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::ClearOriginCookies { win_id, uri }) => {
                let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        site_data::clear_origin_cookies(
                            fg,
                            &uri,
                            win_id,
                            event_proxy_for_run.clone(),
                            zh,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::CaptureScreenshot(win_id)) => {
                let (dl_dir, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                if let Some(bw) = windows.get(&win_id) {
                    let page_url = bw
                        .tab_manager
                        .lock_safe()
                        .url_and_scroll_for(bw.active_tab_id)
                        .0;
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        site_data::capture_page_screenshot(
                            fg,
                            dl_dir,
                            page_url,
                            event_proxy_for_run.clone(),
                            zh,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::CaptureFullScreenshot(win_id)) => {
                let (dl_dir, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                if let Some(bw) = windows.get(&win_id) {
                    let page_url = bw
                        .tab_manager
                        .lock_safe()
                        .url_and_scroll_for(bw.active_tab_id)
                        .0;
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        site_data::capture_full_page_screenshot(
                            fg,
                            dl_dir,
                            page_url,
                            event_proxy_for_run.clone(),
                            zh,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::SaveMarkdownFile {
                title,
                url,
                markdown,
            }) => {
                let (dl_dir, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                site_data::save_markdown_file(
                    dl_dir,
                    title,
                    url,
                    markdown,
                    event_proxy_for_run.clone(),
                    zh,
                );
            }
            Event::UserEvent(UserEvent::SavePagePdf(win_id)) => {
                let (dl_dir, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                if let Some(bw) = windows.get(&win_id) {
                    let (page_title, page_url) = {
                        let tm = bw.tab_manager.lock_safe();
                        let tab = tm.tabs.iter().find(|t| t.id == bw.active_tab_id);
                        (
                            tab.map(|t| t.title.clone()).unwrap_or_default(),
                            tab.map(|t| t.url.clone()).unwrap_or_default(),
                        )
                    };
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        site_data::print_page_to_pdf(
                            fg,
                            dl_dir,
                            page_title,
                            page_url,
                            event_proxy_for_run.clone(),
                            zh,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::SaveImageUrl { win_id: _, url }) => {
                let (dl_dir, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                        crate::i18n::is_zh_locale(&st.config.language),
                    )
                };
                site_data::save_image_url(url, dl_dir, event_proxy_for_run.clone(), zh);
            }
            Event::UserEvent(UserEvent::ClearBrowsingData {
                win_id,
                range_secs,
                clear_history,
                clear_cookies,
                clear_cache,
            }) => {
                let zh = {
                    let mut st = state_for_event.lock_safe();
                    let is_zh = crate::i18n::is_zh_locale(&st.config.language);
                    if clear_history {
                        let since = if range_secs == 0 {
                            0
                        } else {
                            crate::config::now_unix_secs().saturating_sub(range_secs)
                        };
                        st.userdata.clear_history_since(since);
                    }
                    is_zh
                };
                if clear_history {
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                }
                if clear_cookies || clear_cache {
                    if let Some(bw) = windows.get(&win_id) {
                        if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                            site_data::clear_browsing_data_in_range(
                                fg,
                                clear_cookies,
                                clear_cache,
                                range_secs,
                                event_proxy_for_run.clone(),
                                zh,
                            );
                        }
                    }
                } else if clear_history {
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        "已按选定范围清理浏览历史".to_string()
                    } else {
                        "Cleared browsing history for selected range".to_string()
                    }));
                }
            }
            Event::UserEvent(UserEvent::ToggleSplitView { win_id, tab_id }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    let desired_sid = match tab_id {
                        Some(explicit_id) if explicit_id != bw.active_tab_id => Some(explicit_id),
                        None if bw.split_tab_id.is_some() => None,
                        _ => {
                            let tm = bw.tab_manager.lock_safe();
                            tm.tabs
                                .iter()
                                .find(|t| t.id != bw.active_tab_id)
                                .map(|t| t.id)
                        }
                    };
                    let target_sid = if let Some(sid) = desired_sid {
                        Some(sid)
                    } else if tab_id.is_none() && bw.split_tab_id.is_some() {
                        None
                    } else {
                        let hp = state_for_event.lock_safe().config.homepage.clone();
                        let (new_id, _) = bw.tab_manager.lock_safe().new_tab_with_focus(&hp, false);
                        Some(new_id)
                    };

                    if let Some(sid) = target_sid {
                        if !bw.pool.contains(sid) {
                            let tab_url = bw.tab_manager.lock_safe().url_and_scroll_for(sid).0;
                            let phys = to_webview_url(&tab_url);
                            let (_, right_b) = bw.split_pane_bounds();
                            if let Ok(new_tv) = build_tab_webview(
                                &bw.window,
                                &mut web_context,
                                TabLaunch {
                                    win_id: bw.win_id,
                                    tab_id: sid,
                                    url: &phys,
                                    visible: true,
                                    init_bounds: right_b,
                                },
                                &state_for_event,
                                &bw.tab_manager,
                                reveal_scheduler.proxy(),
                            ) {
                                bw.pool.insert_live(sid, new_tv);
                            }
                        }
                        bw.split_tab_id = Some(sid);
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    } else {
                        bw.split_tab_id = None;
                        bw.pool.hide_secondary_tab();
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id);
            }
            Event::UserEvent(UserEvent::SetSplitRatio { win_id, ratio }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.split_tab_id.is_some() {
                        bw.split_ratio = ratio.clamp(0.25, 0.75);
                        let (left_b, right_b) = bw.split_pane_bounds();
                        bw.pool.resize_split(left_b, right_b);
                        bw.sync_split_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, ratio);
            }
            Event::UserEvent(UserEvent::SwapSplitPanes(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if let Some(sid) = bw.split_tab_id {
                        let old_active = bw.active_tab_id;
                        if sid != old_active {
                            bw.split_tab_id = Some(old_active);
                            let next_url = bw
                                .tab_manager
                                .lock_safe()
                                .switch_tab(sid)
                                .unwrap_or_else(|| "fynexo://newtab".to_string());
                            perform_switch_tab(
                                bw,
                                sid,
                                &next_url,
                                &mut web_context,
                                &state_for_event,
                                &reveal_scheduler,
                                &bridge_tok_js,
                            );
                            bw.recompute_dual_layout();
                            bw.sync_split_hud_state(&bridge_tok_js);
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::CloseSplitView(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.split_tab_id.is_some() {
                        bw.split_tab_id = None;
                        bw.pool.hide_secondary_tab();
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::CloudSyncResult {
                action,
                ok,
                silent,
                message,
                pulled_bundle,
            }) => {
                let mut follow_up_push: Option<(sync::SyncTargetConfig, sync::CloudSyncBundle, bool)> =
                    None;
                let mut incoming_tab_toast: Option<String> = None;
                {
                    let mut st = state_for_event.lock_safe();
                    st.sync_in_flight = false;
                    if ok {
                        st.config.sync_last_at = crate::config::now_unix_secs();
                        st.last_auto_sync_at = std::time::Instant::now();
                        let zh = crate::i18n::is_zh_locale(&st.config.language);
                        if let Some(bundle) = pulled_bundle {
                            let local_device = st.config.resolved_device_name();
                            if !bundle.bookmarks.is_empty() {
                                st.userdata.merge_bookmarks(&bundle.bookmarks);
                                st.shortcuts_mtime = crate::config::UserData::shortcuts_mtime();
                            }
                            if st.config.sync_history && !bundle.history.is_empty() {
                                let cfg_snap = st.config.clone();
                                let filtered_hist: Vec<_> = bundle
                                    .history
                                    .iter()
                                    .filter(|h| {
                                        !crate::config::privacy_filter::should_skip_history_url(
                                            &h.url, &cfg_snap,
                                        )
                                    })
                                    .cloned()
                                    .collect();
                                if !filtered_hist.is_empty() {
                                    st.userdata.merge_history(&filtered_hist);
                                }
                            }
                            if !bundle.reading_list.is_empty() {
                                st.userdata.merge_reading_list(&bundle.reading_list);
                            }
                            if !bundle.shared_tabs.is_empty() {
                                let received = st
                                    .userdata
                                    .merge_shared_tabs(&bundle.shared_tabs, &local_device);
                                if !received.is_empty() {
                                    let from = received[0].from_device.as_str();
                                    incoming_tab_toast = Some(if zh {
                                        format!(
                                            "收到来自 {} 的 {} 个跨端标签（可在设置 → 云同步中打开）",
                                            if from.is_empty() { "其他设备" } else { from },
                                            received.len()
                                        )
                                    } else {
                                        format!(
                                            "Received {} shared tab(s) from {} (open in Settings → Cloud Sync)",
                                            received.len(),
                                            if from.is_empty() { "another device" } else { from }
                                        )
                                    });
                                }
                            }
                            if !bundle.site_rules.is_empty() {
                                for rule in bundle.site_rules {
                                    if !st
                                        .site_rules
                                        .iter()
                                        .any(|r| r.id == rule.id || r.domain == rule.domain)
                                    {
                                        st.site_rules.push(rule);
                                    }
                                }
                                crate::config::SiteRulesStore::save(&st.site_rules);
                                st.rules_mtime = crate::config::SiteRulesStore::mtime();
                            }
                            let mut adblock_changed = false;
                            for d in bundle.adblock_custom_blocked {
                                if !st.adblock.custom_blocked_domains.contains(&d) {
                                    st.adblock.custom_blocked_domains.push(d);
                                    adblock_changed = true;
                                }
                            }
                            for d in bundle.adblock_whitelisted {
                                if !st.adblock.whitelisted_domains.contains(&d) {
                                    st.adblock.whitelisted_domains.push(d);
                                    adblock_changed = true;
                                }
                            }
                            for r in bundle.adblock_cosmetic_rules {
                                if !st.adblock.cosmetic_rules.contains(&r) {
                                    st.adblock.cosmetic_rules.push(r);
                                    adblock_changed = true;
                                }
                            }
                            if adblock_changed {
                                st.adblock.sanitize();
                                st.adblock.save();
                                crate::adblock::sync_dynamic_lists(&st.adblock);
                                st.adblock_mtime = crate::adblock::AdblockConfig::mtime();
                            }
                            for th in bundle.custom_themes {
                                if !th.builtin && !th.id.trim().is_empty() {
                                    let _ = crate::config::save_theme_preset(&th);
                                }
                            }
                            st.themes = crate::config::load_all_themes();
                            st.themes_stamp = crate::config::themes_stamp();
                            if !bundle.theme.trim().is_empty() {
                                st.config.theme = bundle.theme;
                            }
                            if !bundle.language.trim().is_empty() {
                                st.config.language = bundle.language;
                            }
                            if !bundle.search_engine.trim().is_empty() {
                                st.config.search_engine = bundle.search_engine;
                            }
                            if security::is_safe_navigation_target(&bundle.homepage) {
                                st.config.homepage = bundle.homepage;
                            }
                            st.config.adblock = bundle.adblock;
                            st.config.force_dark = bundle.force_dark;
                            st.config.https_first = bundle.https_first;
                            crate::adblock::sync_policy_from_config(&st.config);

                            // End-to-end encrypted cloud password vault merge (opt-in with user passphrase)
                            if let Some(enc_blob) = bundle.encrypted_vault {
                                if st.config.sync_vault
                                    && !st.config.sync_vault_passphrase.trim().is_empty()
                                {
                                    match crate::config::PasswordVault::decrypt_from_cloud(
                                        &enc_blob,
                                        &st.config.sync_vault_passphrase,
                                    ) {
                                        Ok(remote_vault) => {
                                            let _ = st.vault.merge_from(&remote_vault);
                                        }
                                        Err(_) => {
                                            incoming_tab_toast = Some(if zh {
                                                "云端密码库解密失败：请检查「密码库同步主密码」是否与其他设备一致".to_string()
                                            } else {
                                                "Cloud vault decrypt failed: check that your E2EE sync passphrase matches other devices".to_string()
                                            });
                                        }
                                    }
                                }
                            }

                            if action == "two_way_pull" && !st.config.sync_url.trim().is_empty() {
                                st.sync_in_flight = true;
                                st.sync_dirty_since = None;
                                let sc = sync::SyncTargetConfig {
                                    provider: st.config.sync_provider.clone(),
                                    url: st.config.sync_url.clone(),
                                    username: st.config.sync_username.clone(),
                                    token: st.config.sync_token.clone(),
                                };
                                let merged_bundle = sync::CloudSyncBundle::build(
                                    &st.config,
                                    &st.userdata.bookmarks,
                                    &st.userdata.history,
                                    &st.userdata.shared_tabs,
                                    &st.userdata.reading_list,
                                    &st.site_rules,
                                    &st.themes,
                                    &st.adblock,
                                    &st.vault,
                                );
                                follow_up_push = Some((sc, merged_bundle, zh));
                            }
                        } else {
                            st.sync_dirty_since = None;
                        }
                        st.config.save();
                        st.config_mtime = crate::config::AppConfig::mtime();
                    }
                }
                if ok {
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncAdblockFilters);
                }
                if let Some((sc, b, zh)) = follow_up_push {
                    sync::spawn_cloud_sync_push_ex(
                        sc,
                        b,
                        event_proxy_for_run.clone(),
                        zh,
                        silent,
                        "two_way_push",
                    );
                }
                if let Some(tab_msg) = incoming_tab_toast {
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(tab_msg));
                } else if !silent {
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(message));
                }
            }
            Event::UserEvent(UserEvent::VaultMatches {
                win_id,
                host,
                matches,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let payload = serde_json::json!({
                        "host": host,
                        "matches": matches,
                    });
                    if let Ok(p_json) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_vault_matches__ && window.__fynexo_vault_matches__({}, {});",
                            p_json, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::VaultPromptSave {
                win_id,
                origin,
                host,
                title,
                username,
                password,
                is_update,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let payload = serde_json::json!({
                        "origin": origin,
                        "host": host,
                        "title": title,
                        "username": username,
                        "password": password,
                        "is_update": is_update,
                    });
                    if let Ok(p_json) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_vault_prompt_save__ && window.__fynexo_vault_prompt_save__({}, {});",
                            p_json, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::VaultFillActiveTab {
                win_id,
                username,
                password,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let payload = serde_json::json!({
                        "username": username,
                        "password": password,
                    });
                    if let Ok(p_json) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_content_action__ && window.__fynexo_content_action__('vault_fill', {}, {});",
                            p_json, bridge_tok_js
                        );
                        eval_on_active_and_visible(
                            &bw.pool,
                            bw.active_tab_id,
                            bw.pool.visible_id(),
                            &script,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::AdblockListsUpdated {
                ok,
                silent,
                message,
            }) => {
                if ok {
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncAdblockFilters);
                }
                if !silent {
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(message));
                }
            }
            Event::UserEvent(UserEvent::PopupBlocked {
                win_id,
                source_host,
                target_url,
            }) => {
                let target_host = crate::adblock::extract_host(&target_url)
                    .unwrap_or("")
                    .to_ascii_lowercase();
                let payload = serde_json::json!({
                    "source_host": source_host,
                    "target_url": target_url,
                    "target_host": target_host,
                });
                if let Ok(p_json) = serde_json::to_string(&payload) {
                    let script = format!(
                        "window.__fynexo_popup_blocked__ && window.__fynexo_popup_blocked__({}, {});",
                        p_json, bridge_tok_js
                    );
                    if let Some(hud) = target_hud_webview(&windows, win_id) {
                        let _ = hud.evaluate_script(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::PageBlockedHostsResult {
                win_id,
                host,
                items,
            }) => {
                let payload = serde_json::json!({
                    "host": host,
                    "items": items,
                });
                if let Ok(p_json) = serde_json::to_string(&payload) {
                    let script = format!(
                        "window.__fynexo_set_page_blocked_hosts__ && window.__fynexo_set_page_blocked_hosts__({}, {});",
                        p_json, bridge_tok_js
                    );
                    if let Some(hud) = target_hud_webview(&windows, win_id) {
                        let _ = hud.evaluate_script(&script);
                    }
                }
            }
            #[cfg(target_os = "android")]
            Event::UserEvent(UserEvent::AndroidCloudSyncHttp {
                action,
                provider,
                method,
                url,
                headers_json,
                body,
            }) => {
                if let Some(bw) = windows.get(&focused_win_id).or_else(|| windows.values().next()) {
                    let payload = serde_json::json!({
                        "action": action,
                        "provider": provider,
                        "method": method,
                        "url": url,
                        "headers_json": headers_json,
                        "body": body.unwrap_or_default(),
                    });
                    if let Ok(p_json) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_android_cloud_sync__ && window.__fynexo_android_cloud_sync__({}, {});",
                            p_json, bridge_tok_js
                        );
                        bw.eval_hud_and_tabs(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::ExternalLaunch { url }) => {
                let target_wid = if windows.contains_key(&focused_win_id) {
                    Some(focused_win_id)
                } else {
                    windows.keys().next().copied()
                };
                if let Some(actual_wid) = target_wid {
                    if let Some(bw) = windows.get_mut(&actual_wid) {
                        bw.window.set_minimized(false);
                        bw.window.set_focus();
                        if let Some(open_url) = url {
                            let (new_id, nav_url) = bw.tab_manager.lock_safe().new_tab(&open_url);
                            perform_switch_tab(
                                bw,
                                new_id,
                                &nav_url,
                                &mut web_context,
                                &state_for_event,
                                &reveal_scheduler,
                                &bridge_tok_js,
                            );
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(actual_wid));
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::Toast(msg)) => {
                if let Ok(json_msg) = serde_json::to_string(&msg) {
                    let script = format!(
                        "window.__fynexo_toast__ && window.__fynexo_toast__({}, {});",
                        json_msg, bridge_tok_js
                    );
                    if let Some(hud) = target_hud_webview(&windows, focused_win_id) {
                        let _ = hud.evaluate_script(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::ToggleFullscreen { win_id, explicit }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let is_currently_full = bw.window.fullscreen().is_some();
                    let next_full = explicit.unwrap_or(!is_currently_full);
                    if next_full != is_currently_full {
                        if next_full {
                            bw.window
                                .set_fullscreen(Some(tao::window::Fullscreen::Borderless(None)));
                        } else {
                            bw.window.set_fullscreen(None);
                        }
                    }
                    #[cfg(target_os = "windows")]
                    {
                        if next_full {
                            bw.hud_inset = HudInsetLogical::default();
                            bw.hud_regions_logical.clear();
                            bw.hud_has_overlay = false;
                            bw.recompute_dual_layout();
                        } else {
                            let active_url = bw
                                .tab_manager
                                .lock_safe()
                                .url_and_scroll_for(bw.active_tab_id)
                                .0;
                            let st = state_for_event.lock_safe();
                            bw.hud_inset = estimate_initial_inset(&st, &active_url, false);
                            drop(st);
                            bw.hud_layout_synced = false;
                            bw.recompute_dual_layout();
                        }
                    }
                    let script = format!(
                        "window.__fynexo_set_fullscreen__ && window.__fynexo_set_fullscreen__({}, {});",
                        if next_full { "true" } else { "false" },
                        bridge_tok_js
                    );
                    bw.eval_hud_and_tabs(&script);
                }
            }
            Event::UserEvent(UserEvent::ApplyZoom(_factor)) => {
                for bw in windows.values() {
                    let live_ids = bw.pool.live_ids();
                    let tab_urls: Vec<(usize, String)> = {
                        let tm = bw.tab_manager.lock_safe();
                        live_ids
                            .into_iter()
                            .map(|tid| (tid, tm.url_and_scroll_for(tid).0))
                            .collect()
                    };
                    let tab_zooms: Vec<(usize, f64)> = {
                        let st = state_for_event.lock_safe();
                        tab_urls
                            .iter()
                            .map(|(tid, url)| (*tid, effective_zoom_for_url(&st, url)))
                            .collect()
                    };
                    for (tid, z) in tab_zooms {
                        if let Some(wv) = bw.pool.get_webview(tid) {
                            let _ = wv.zoom(z);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::ClearSiteData(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(fg) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        #[cfg(target_os = "android")]
                        {
                            let script = format!(
                                "window.__fynexo_android_clear_browsing_data__ && window.__fynexo_android_clear_browsing_data__(true, true, {});",
                                bridge_tok_js
                            );
                            let _ = fg.evaluate_script(&script);
                        }
                        #[cfg(not(target_os = "android"))]
                        let _ = fg.clear_all_browsing_data();
                    }
                }
            }
            Event::UserEvent(UserEvent::SyncAdblockFilters) => {
                #[cfg(target_os = "windows")]
                {
                    let adb = state_for_event.lock_safe().adblock.clone();
                    for bw in windows.values() {
                        for wv in bw.pool.all_webviews() {
                            adblock::sync_windows_custom_filters(wv, &adb);
                        }
                    }
                }
                for bw in windows.values() {
                    let active_url = {
                        let tm = bw.tab_manager.lock_safe();
                        tm.tabs
                            .iter()
                            .find(|t| t.id == bw.active_tab_id)
                            .map(|t| t.url.clone())
                            .unwrap_or_default()
                    };
                    let css = adblock::extract_host(&active_url)
                        .map(adblock::cosmetic_css_for_host)
                        .unwrap_or_default();
                    if let Ok(css_js) = serde_json::to_string(&css) {
                        let script = format!(
                            "window.__fynexo_apply_cosmetic_css__ && window.__fynexo_apply_cosmetic_css__({}, {});",
                            css_js, bridge_tok_js
                        );
                        eval_on_active_and_visible(
                            &bw.pool,
                            bw.active_tab_id,
                            bw.pool.visible_id(),
                            &script,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::SyncAutofill(enabled)) => {
                #[cfg(target_os = "windows")]
                let (pw_save, gen_autofill) = {
                    let st = state_for_event.lock_safe();
                    (st.config.password_autosave, st.config.general_autofill)
                };
                for bw in windows.values() {
                    let global_incog = !enabled;
                    bw.tab_manager
                        .lock_safe()
                        .set_incognito(global_incog || bw.incognito_window);
                    #[cfg(target_os = "windows")]
                    {
                        let allow = enabled && !bw.incognito_window;
                        for wv in bw.pool.all_webviews() {
                            adblock::apply_windows_autofill(
                                wv,
                                allow && pw_save,
                                allow && gen_autofill,
                            );
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SyncDevTools(enabled)) => {
                #[cfg(target_os = "windows")]
                {
                    let effective = cfg!(debug_assertions) || enabled;
                    for bw in windows.values() {
                        adblock::apply_windows_devtools(&bw.hud_webview, effective);
                        for wv in bw.pool.all_webviews() {
                            adblock::apply_windows_devtools(wv, effective);
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = enabled;
            }
            Event::UserEvent(UserEvent::RendererCrashed {
                win_id,
                tab_id,
                unresponsive,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.tab_manager.lock_safe().save();
                    crate::util::flush_pending_writes();
                    let zh = !state_for_event
                        .lock_safe()
                        .config
                        .language
                        .trim()
                        .eq_ignore_ascii_case("en");
                    if unresponsive {
                        let msg = if zh {
                            "当前页面响应缓慢，正在恢复..."
                        } else {
                            "Page became unresponsive, recovering..."
                        };
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg.to_string()));
                    } else {
                        bw.pool.drop_crashed(tab_id);
                        let msg = if zh {
                            "标签页渲染进程意外退出，已自动为你恢复"
                        } else {
                            "Tab renderer crashed — recovered automatically"
                        };
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg.to_string()));
                        if bw.active_tab_id == tab_id {
                            let url = bw.tab_manager.lock_safe().url_and_scroll_for(tab_id).0;
                            perform_switch_tab(
                                bw,
                                tab_id,
                                &url,
                                &mut web_context,
                                &state_for_event,
                                &reveal_scheduler,
                                &bridge_tok_js,
                            );
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
            }
            Event::UserEvent(UserEvent::UpdateUserAgent(ua_opt)) => {
                #[cfg(target_os = "windows")]
                {
                    for bw in windows.values() {
                        for tid in bw.pool.live_ids() {
                            if let Some(wv) = bw.pool.get_webview(tid) {
                                adblock::apply_windows_user_agent(wv, ua_opt.as_deref());
                            }
                        }
                    }
                }
                #[cfg(target_os = "android")]
                {
                    let _ = ua_opt;
                    for bw in windows.values() {
                        if let Some(wv) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                            let script = format!(
                                "window.__fynexo_android_sync_settings__ && window.__fynexo_android_sync_settings__({});",
                                bridge_tok_js
                            );
                            let _ = wv.evaluate_script(&script);
                        }
                    }
                }
                #[cfg(not(any(target_os = "windows", target_os = "android")))]
                let _ = ua_opt;
            }
            Event::UserEvent(UserEvent::WindowDrag(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    let _ = bw.window.drag_window();
                }
            }
            Event::UserEvent(UserEvent::WindowMinimize(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    bw.window.set_minimized(true);
                    #[cfg(target_os = "windows")]
                    {
                        let (eff, trim) = {
                            let st = state_for_event.lock_safe();
                            (st.config.efficiency_mode, st.config.auto_trim_ram)
                        };
                        if eff {
                            bw.pool.set_all_memory_low();
                        }
                        if trim {
                            spawn_debounced_working_set_trim();
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::WindowMaximize(win_id)) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let now = std::time::Instant::now();
                    if now.duration_since(bw.last_maximize_time)
                        >= std::time::Duration::from_millis(300)
                    {
                        bw.last_maximize_time = now;
                        let is_max = bw.window.is_maximized();
                        bw.window.set_maximized(!is_max);
                    }
                }
            }
            Event::UserEvent(UserEvent::WindowClose(win_id)) => {
                close_browser_window(
                    win_id,
                    &mut windows,
                    &mut win_by_tao_id,
                    &mut focused_win_id,
                    control_flow,
                );
            }
            #[cfg(target_os = "windows")]
            Event::UserEvent(UserEvent::NativeAccelerator { win_id, action }) => {
                let mut dispatch_ipc_json: Option<String> = None;
                match action.as_str() {
                    "open_omnibox" | "open_command_palette" | "toggle_downloads"
                    | "open_preferences" => {
                        let hud_act = match action.as_str() {
                            "open_preferences" => "toggle_preferences",
                            other => other,
                        };
                        if let Some(bw) = windows.get(&win_id) {
                            let _ = bw.hud_webview.focus();
                            let script = format!(
                                "window.__fynexo_hud_action__ && window.__fynexo_hud_action__({}, {});",
                                serde_json::to_string(hud_act).unwrap_or_else(|_| "\"\"".to_string()),
                                bridge_tok_js
                            );
                            let _ = bw.hud_webview.evaluate_script(&script);
                        }
                    }
                    "new_tab" => {
                        dispatch_ipc_json = Some(r#"{"type":"NEW_TAB"}"#.to_string());
                    }
                    "close_tab" => {
                        if let Some(bw) = windows.get(&win_id) {
                            let aid = bw.tab_manager.lock_safe().active_id;
                            if aid != 0 {
                                dispatch_ipc_json = Some(format!(r#"{{"type":"CLOSE_TAB","id":{}}}"#, aid));
                            }
                        }
                    }
                    "reopen_closed_tab" => {
                        dispatch_ipc_json = Some(r#"{"type":"REOPEN_CLOSED_TAB"}"#.to_string());
                    }
                    "new_window" => {
                        dispatch_ipc_json = Some(r#"{"type":"NEW_WINDOW","incognito":false}"#.to_string());
                    }
                    "new_incognito_window" => {
                        dispatch_ipc_json = Some(r#"{"type":"NEW_WINDOW","incognito":true}"#.to_string());
                    }
                    "close_window" => {
                        let need_confirm = state_for_event.lock_safe().config.confirm_window_close;
                        if need_confirm {
                            if let Some(bw) = windows.get(&win_id) {
                                if bw.hud_layout_synced {
                                    let _ = bw.hud_webview.focus();
                                    let script = format!(
                                        "window.__fynexo_request_window_close__ && window.__fynexo_request_window_close__({});",
                                        bridge_tok_js
                                    );
                                    let _ = bw.hud_webview.evaluate_script(&script);
                                } else {
                                    let _ = event_proxy_for_run.send_event(UserEvent::WindowClose(win_id));
                                }
                            }
                        } else {
                            let _ = event_proxy_for_run.send_event(UserEvent::WindowClose(win_id));
                        }
                    }
                    "next_tab" | "prev_tab" => {
                        if let Some(bw) = windows.get(&win_id) {
                            let tm = bw.tab_manager.lock_safe();
                            if tm.tabs.len() > 1 {
                                let cur_idx = tm.tabs.iter().position(|t| t.id == tm.active_id).unwrap_or(0);
                                let step: isize = if action == "next_tab" { 1 } else { -1 };
                                let next_idx = ((cur_idx as isize + step).rem_euclid(tm.tabs.len() as isize)) as usize;
                                let next_id = tm.tabs[next_idx].id;
                                dispatch_ipc_json = Some(format!(r#"{{"type":"SWITCH_TAB","id":{}}}"#, next_id));
                            }
                        }
                    }
                    "reload" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::Reload(win_id));
                    }
                    "go_back" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::GoBack(win_id));
                    }
                    "go_forward" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::GoForward(win_id));
                    }
                    "go_home" => {
                        let hp = state_for_event.lock_safe().config.homepage.clone();
                        dispatch_ipc_json = Some(
                            serde_json::json!({ "type": "NAVIGATE", "url": hp }).to_string(),
                        );
                    }
                    "fullscreen" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::ToggleFullscreen {
                            win_id,
                            explicit: None,
                        });
                    }
                    "boss_key" => {
                        dispatch_ipc_json = Some(r#"{"type":"BOSS_KEY_TOGGLE"}"#.to_string());
                    }
                    "devtools" => {
                        let dt_mode = state_for_event.lock_safe().config.devtools_mode.clone();
                        if dt_mode.eq_ignore_ascii_case("window") {
                            let _ = event_proxy_for_run.send_event(UserEvent::OpenDevtools(win_id));
                        } else {
                            let _ = event_proxy_for_run.send_event(UserEvent::ContentAction {
                                win_id,
                                action: "toggle_dev_drawer".to_string(),
                                payload: serde_json::json!({}),
                            });
                        }
                    }
                    "dev_drawer" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::ContentAction {
                            win_id,
                            action: "toggle_dev_drawer".to_string(),
                            payload: serde_json::json!({}),
                        });
                    }
                    "zoom_in" => {
                        dispatch_ipc_json = Some(r#"{"type":"SET_ZOOM","delta":0.1}"#.to_string());
                    }
                    "zoom_out" => {
                        dispatch_ipc_json = Some(r#"{"type":"SET_ZOOM","delta":-0.1}"#.to_string());
                    }
                    "zoom_reset" => {
                        dispatch_ipc_json = Some(r#"{"type":"SET_ZOOM","zoom":1.0}"#.to_string());
                    }
                    "open_history" => {
                        dispatch_ipc_json = Some(r#"{"type":"NEW_TAB","url":"fynexo://history"}"#.to_string());
                    }
                    "open_bookmarks" => {
                        dispatch_ipc_json = Some(r#"{"type":"NEW_TAB","url":"fynexo://bookmarks"}"#.to_string());
                    }
                    other if other.starts_with("tab_index:") => {
                        if let Ok(num) = other["tab_index:".len()..].parse::<usize>() {
                            if let Some(bw) = windows.get(&win_id) {
                                let tm = bw.tab_manager.lock_safe();
                                if !tm.tabs.is_empty() {
                                    let idx = if num == 9 {
                                        tm.tabs.len() - 1
                                    } else {
                                        (num.saturating_sub(1)).min(tm.tabs.len() - 1)
                                    };
                                    let tid = tm.tabs[idx].id;
                                    if tid != tm.active_id {
                                        dispatch_ipc_json = Some(format!(r#"{{"type":"SWITCH_TAB","id":{}}}"#, tid));
                                    }
                                }
                            }
                        }
                    }
                    _ => {}
                }
                if let Some(body) = dispatch_ipc_json {
                    if let Some(bw) = windows.get(&win_id) {
                        ipc::handle_ipc_message(
                            win_id,
                            0,
                            "fynexo://hud",
                            &body,
                            &state_for_event,
                            &bw.tab_manager,
                            &event_proxy_for_run,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::GoBack(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    navigate_webview_history(bw, false, &bridge_tok_js);
                }
            }
            Event::UserEvent(UserEvent::GoForward(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    navigate_webview_history(bw, true, &bridge_tok_js);
                }
            }
            Event::UserEvent(UserEvent::Reload(win_id)) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    #[cfg(target_os = "android")]
                    {
                        static LAST_ANDROID_RELOAD: Mutex<Option<std::time::Instant>> =
                            Mutex::new(None);
                        if let Ok(mut guard) = LAST_ANDROID_RELOAD.lock() {
                            if let Some(prev) = *guard {
                                if prev.elapsed() < std::time::Duration::from_millis(220) {
                                    return;
                                }
                            }
                            *guard = Some(std::time::Instant::now());
                        }
                    }
                    bw.pool.clear_runtime_hash(bw.active_tab_id);
                    let active_url = bw
                        .tab_manager
                        .lock_safe()
                        .url_and_scroll_for(bw.active_tab_id)
                        .0;
                    if is_internal_url(&active_url) {
                        bw.loading_tabs.remove(&bw.active_tab_id);
                        #[cfg(not(target_os = "android"))]
                        bw.sync_hud_loading_state(true, &bridge_tok_js);
                    } else {
                        bw.loading_tabs.insert(bw.active_tab_id);
                        #[cfg(not(target_os = "android"))]
                        bw.sync_hud_loading_state(false, &bridge_tok_js);
                    }
                    if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                        let _ = fg.reload();
                    }
                }
            }
            Event::UserEvent(UserEvent::OpenDevtools(win_id)) => {
                #[cfg(not(target_os = "android"))]
                {
                    let (allow_eval, zh) = {
                        let st = state_for_event.lock_safe();
                        (
                            cfg!(debug_assertions) || st.config.allow_page_eval,
                            crate::util::is_zh_lang(&st.config.language),
                        )
                    };
                    if !allow_eval {
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(
                            crate::util::i18n(
                                zh,
                                "安全保护：请先在「设置 -> 常规」开启「允许控制台 JS 执行与原生 DevTools」",
                                "Protected: enable 'Allow Console JS Eval & Native DevTools' in Settings -> General first",
                            )
                            .to_string(),
                        ));
                    } else if let Some(bw) = windows.get(&win_id) {
                        if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                            fg.open_devtools();
                        }
                    }
                }
                #[cfg(target_os = "android")]
                {
                    let _ = win_id;
                    let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(
                        crate::util::i18n(
                            zh,
                            "原生开发者工具仅支持桌面端",
                            "Native DevTools only supported on Desktop",
                        )
                        .to_string(),
                    ));
                }
            }
            Event::UserEvent(UserEvent::ReloadTab { win_id, id }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.pool.clear_runtime_hash(id);
                    if let Some(wv) = bw.pool.get_webview(id) {
                        let _ = wv.reload();
                    } else {
                        let target_url_opt = bw.tab_manager.lock_safe().switch_tab(id);
                        if let Some(target_url) = target_url_opt {
                            adblock::set_active_page_url(&target_url);
                            let _ = event_proxy_for_run.send_event(UserEvent::SwitchTab {
                                win_id,
                                id,
                                url: target_url,
                            });
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::EvalScript { win_id, script }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(vis) = bw.pool.visible_webview() {
                        let _ = vis.evaluate_script(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::EvalInternalScript { win_id, script }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let vis_id = bw.pool.visible_id().unwrap_or(bw.active_tab_id);
                    let vis_url = {
                        let tm = bw.tab_manager.lock_safe();
                        tm.tabs
                            .iter()
                            .find(|t| t.id == vis_id)
                            .map(|t| t.url.clone())
                            .unwrap_or_default()
                    };
                    if security::is_internal_origin(&vis_url) {
                        if let Some(vis) = bw.pool.visible_webview() {
                            let _ = vis.evaluate_script(&script);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SearchSuggestions {
                win_id,
                req_id,
                query,
                engine,
                suggestions,
            }) => {
                let target_bw = windows.get(&win_id).or_else(|| windows.get(&focused_win_id));
                if let Some(bw) = target_bw {
                    let payload = serde_json::json!({
                        "req_id": req_id,
                        "query": query,
                        "engine": engine,
                        "suggestions": suggestions,
                    });
                    if let Ok(json_str) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_on_search_suggestions__ && window.__fynexo_on_search_suggestions__({}, {});",
                            json_str, bridge_tok_js
                        );
                        bw.eval_hud_and_tabs(&script);
                    }
                }
            }
            #[cfg(target_os = "android")]
            Event::UserEvent(UserEvent::AndroidFetchSuggestions {
                win_id,
                req_id,
                url,
                engine,
                query,
            }) => {
                let target_bw = windows.get(&win_id).or_else(|| windows.get(&focused_win_id));
                if let Some(bw) = target_bw {
                    if let (Ok(url_js), Ok(eng_js), Ok(q_js)) = (
                        serde_json::to_string(&url),
                        serde_json::to_string(&engine),
                        serde_json::to_string(&query),
                    ) {
                        let script = format!(
                            "window.__fynexo_android_fetch_suggest__ && window.__fynexo_android_fetch_suggest__({}, {}, {}, {}, {});",
                            req_id, url_js, eng_js, q_js, bridge_tok_js
                        );
                        bw.eval_hud_and_tabs(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::RequestResourceUsage(win_id)) => {
                if windows.contains_key(&win_id) {
                    let (browser_pids, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            live_tabs,
                            total_tabs,
                            window_count,
                        );
                        let _ = proxy.send_event(UserEvent::ResourceUsageReady {
                            win_id,
                            stats_json,
                            toast_msg: None,
                        });
                    });
                }
            }
            Event::UserEvent(UserEvent::TrimWorkingSet(win_id)) => {
                #[cfg(target_os = "windows")]
                {
                    let (eff, zh) = {
                        let st = state_for_event.lock_safe();
                        (
                            st.config.efficiency_mode,
                            crate::i18n::is_zh_locale(&st.config.language),
                        )
                    };
                    if eff {
                        for bw in windows.values() {
                            bw.pool.set_all_memory_low();
                        }
                    }
                    if let Some(bw) = windows.get(&win_id) {
                        if let Some(vid) = bw.pool.visible_id() {
                            if let Some(vis) = bw.pool.visible_webview() {
                                let _ = vis.set_memory_usage_level(MemoryUsageLevel::Normal);
                                bw.pool.mark_memory_normal(vid);
                            }
                        }
                        if let Some(sid) = bw.pool.secondary_visible_id() {
                            if let Some(sec) = bw.pool.secondary_visible_webview() {
                                let _ = sec.set_memory_usage_level(MemoryUsageLevel::Normal);
                                bw.pool.mark_memory_normal(sid);
                            }
                        }
                    }
                    let (browser_pids, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let _ = force_empty_working_set_with_roots(&browser_pids);
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            live_tabs,
                            total_tabs,
                            window_count,
                        );
                        let total_mb = stats_json["total_mb"].as_f64().unwrap_or(0.0);
                        let toast_txt = if zh {
                            format!("内存已压缩清理（共 {:.0} MB）", total_mb)
                        } else {
                            format!("Working set trimmed ({:.0} MB total)", total_mb)
                        };
                        let _ = proxy.send_event(UserEvent::ResourceUsageReady {
                            win_id,
                            stats_json,
                            toast_msg: Some(toast_txt),
                        });
                    });
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                    let (browser_pids, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            live_tabs,
                            total_tabs,
                            window_count,
                        );
                        let total_mb = stats_json["total_mb"].as_f64().unwrap_or(0.0);
                        let toast_txt = if zh {
                            if total_mb > 0.5 {
                                format!("已刷新内存统计（当前约 {:.0} MB，系统自动回收中）", total_mb)
                            } else {
                                "移动端由系统自动管理内存回收".to_string()
                            }
                        } else if total_mb > 0.5 {
                            format!("Memory stats refreshed (~{:.0} MB, OS-managed)", total_mb)
                        } else {
                            "Memory trimming is managed automatically by the OS".to_string()
                        };
                        let _ = proxy.send_event(UserEvent::ResourceUsageReady {
                            win_id,
                            stats_json,
                            toast_msg: Some(toast_txt),
                        });
                    });
                }
            }
            Event::UserEvent(UserEvent::ResourceUsageReady {
                win_id,
                stats_json,
                toast_msg,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(toast_txt) = toast_msg {
                        #[cfg(target_os = "windows")]
                        {
                            if let Ok(json_msg) = serde_json::to_string(&toast_txt) {
                                let hud_script = format!(
                                    "window.__fynexo_on_resource_stats__ && window.__fynexo_on_resource_stats__({}, {}); window.__fynexo_toast__ && window.__fynexo_toast__({}, {});",
                                    stats_json, bridge_tok_js, json_msg, bridge_tok_js
                                );
                                let _ = bw.hud_webview.evaluate_script(&hud_script);
                            }
                            let perf_script = format!(
                                "window.__fynexo_on_resource_stats__ && window.__fynexo_on_resource_stats__({}, {});",
                                stats_json, bridge_tok_js
                            );
                            if let Some(vis) = bw.pool.visible_webview() {
                                let _ = vis.evaluate_script(&perf_script);
                            }
                        }
                        #[cfg(not(target_os = "windows"))]
                        {
                            if let Ok(json_msg) = serde_json::to_string(&toast_txt) {
                                let script = format!(
                                    "window.__fynexo_on_resource_stats__ && window.__fynexo_on_resource_stats__({}, {}); window.__fynexo_toast__ && window.__fynexo_toast__({}, {});",
                                    stats_json, bridge_tok_js, json_msg, bridge_tok_js
                                );
                                bw.eval_hud_and_tabs(&script);
                            }
                        }
                    } else {
                        let script = format!(
                            "window.__fynexo_on_resource_stats__ && window.__fynexo_on_resource_stats__({}, {});",
                            stats_json, bridge_tok_js
                        );
                        bw.eval_hud_and_tabs(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::SweepIdleTabs) => {
                let (sleep_mins, auto_trim) = {
                    let st = state_for_event.lock_safe();
                    (st.config.tab_sleep_minutes, st.config.auto_trim_ram)
                };
                if sleep_mins > 0 {
                    let timeout = std::time::Duration::from_secs((sleep_mins as u64) * 60);
                    let mut any_slept = false;
                    let win_ids: Vec<usize> = windows.keys().copied().collect();
                    for wid in win_ids {
                        if let Some(bw) = windows.get_mut(&wid) {
                            let tabs = bw.tab_manager.lock_safe().tabs.clone();
                            let slept = bw.pool.sleep_idle_tabs(&tabs, bw.active_tab_id, timeout);
                            if slept > 0 {
                                any_slept = true;
                                let live_ids = bw.pool.live_ids();
                                bw.loading_tabs.retain(|tid| live_ids.contains(tid));
                                bw.tab_manager.lock_safe().sync_suspended_flags(&live_ids);
                                let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(wid));
                            }
                        }
                    }
                    #[cfg(target_os = "windows")]
                    if any_slept && auto_trim {
                        std::thread::spawn(|| {
                            let _ = force_empty_working_set();
                        });
                    }
                    #[cfg(not(target_os = "windows"))]
                    let _ = (any_slept, auto_trim);
                }

                // Piggyback automatic background cloud sync onto the existing 30s idle sweep (zero extra threads)
                let auto_sync_job = {
                    let mut st = state_for_event.lock_safe();
                    if st.config.sync_auto
                        && !st.config.incognito
                        && !st.sync_in_flight
                        && !st.config.sync_url.trim().is_empty()
                    {
                        let interval = std::time::Duration::from_secs(
                            (st.config.sync_interval_minutes.clamp(5, 1440) as u64) * 60,
                        );
                        let dirty_ready = st
                            .sync_dirty_since
                            .map(|t| t.elapsed() >= std::time::Duration::from_secs(45))
                            .unwrap_or(false);
                        let should_run = !st.auto_sync_boot_done
                            || dirty_ready
                            || st.last_auto_sync_at.elapsed() >= interval;
                        if should_run {
                            st.auto_sync_boot_done = true;
                            st.sync_in_flight = true;
                            st.last_auto_sync_at = std::time::Instant::now();
                            let sc = sync::SyncTargetConfig {
                                provider: st.config.sync_provider.clone(),
                                url: st.config.sync_url.clone(),
                                username: st.config.sync_username.clone(),
                                token: st.config.sync_token.clone(),
                            };
                            let zh = crate::i18n::is_zh_locale(&st.config.language);
                            Some((sc, zh))
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                };
                if let Some((sc, zh)) = auto_sync_job {
                    sync::spawn_cloud_sync_pull_ex(
                        sc,
                        event_proxy_for_run.clone(),
                        zh,
                        true,
                        "two_way_pull",
                    );
                }

                // Refresh stale enabled adblock subscriptions (> 24h) once in background
                let check_adblock_subs = {
                    let mut st = state_for_event.lock_safe();
                    if st.config.adblock && !st.adblock_sub_boot_checked {
                        st.adblock_sub_boot_checked = true;
                        true
                    } else {
                        false
                    }
                };
                if check_adblock_subs {
                    adblock::spawn_update_subscriptions(
                        Arc::clone(&state_for_event),
                        event_proxy_for_run.clone(),
                        true,
                        true,
                    );
                }
            }
            Event::UserEvent(UserEvent::InstallChromeExtUnpacked { entry }) => {
                let entry = *entry;
                let (boot_en, is_zh, eid, dpath, des_en, name) = {
                    let mut st = state_for_event.lock_safe();
                    let en_boot = st.boot_chrome_ext_enabled;
                    let zh = crate::i18n::is_zh_locale(&st.config.language);
                    if let Some(pos) = st.chrome_extensions.iter().position(|e| e.id == entry.id) {
                        st.chrome_extensions[pos] = entry.clone();
                    } else {
                        st.chrome_extensions.insert(0, entry.clone());
                    }
                    chrome_ext::save_registry(&st.chrome_extensions);
                    (
                        en_boot,
                        zh,
                        entry.id.clone(),
                        entry.dir_path.clone(),
                        entry.enabled,
                        entry.name.clone(),
                    )
                };
                if boot_en {
                    if let Some(wv) = target_visible_webview(&windows, focused_win_id) {
                        chrome_ext::windows_bridge::add_extension(
                            wv,
                            eid,
                            dpath,
                            des_en,
                            event_proxy_for_run.clone(),
                        );
                    }
                } else {
                    let msg = if is_zh {
                        format!(
                            "扩展「{}」已解包；开启 Chrome 扩展引擎并重启即可生效",
                            name
                        )
                    } else {
                        format!(
                            "Unpacked '{}'; enable Chrome Extensions engine & restart to run",
                            name
                        )
                    };
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg));
                }
                let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
            }
            Event::UserEvent(UserEvent::ChromeExtRuntimeReady {
                entry_id,
                runtime_id,
                enabled,
                error,
            }) => {
                if let Some(err) = error {
                    let zh = !state_for_event
                        .lock_safe()
                        .config
                        .language
                        .trim()
                        .eq_ignore_ascii_case("en");
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        format!("扩展加载出错：{}", err)
                    } else {
                        format!("Extension load error: {}", err)
                    }));
                } else {
                    let (ext_name, zh) = {
                        let mut st = state_for_event.lock_safe();
                        let zh = crate::i18n::is_zh_locale(&st.config.language);
                        let mut nm = entry_id.clone();
                        if let Some(entry) =
                            st.chrome_extensions.iter_mut().find(|e| e.id == entry_id)
                        {
                            if !runtime_id.is_empty() {
                                entry.runtime_id = runtime_id;
                            }
                            entry.enabled = enabled;
                            nm = entry.name.clone();
                            chrome_ext::save_registry(&st.chrome_extensions);
                        }
                        (nm, zh)
                    };
                    if enabled {
                        let msg = if zh {
                            format!("已启用 Chrome 扩展：{}", ext_name)
                        } else {
                            format!("Chrome extension active: {}", ext_name)
                        };
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg));
                    }
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                }
            }
            Event::UserEvent(UserEvent::ChromeExtSynced(loaded)) => {
                let mut changed = false;
                {
                    let mut st = state_for_event.lock_safe();
                    for entry in st.chrome_extensions.iter_mut() {
                        if let Some((rid, _, _)) = loaded.iter().find(|(rid, nm, _)| {
                            (!entry.runtime_id.is_empty() && rid == &entry.runtime_id)
                                || rid == &entry.id
                                || nm.eq_ignore_ascii_case(&entry.name)
                        }) {
                            if entry.runtime_id != *rid {
                                entry.runtime_id = rid.clone();
                                changed = true;
                            }
                        }
                    }
                    if changed {
                        chrome_ext::save_registry(&st.chrome_extensions);
                    }
                }
                if changed {
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                }
            }
            Event::UserEvent(UserEvent::ToggleChromeExt { id, enabled }) => {
                let (boot_en, rid) = {
                    let st = state_for_event.lock_safe();
                    let rid = st
                        .chrome_extensions
                        .iter()
                        .find(|e| e.id == id)
                        .map(|e| e.runtime_id.clone())
                        .unwrap_or_default();
                    (st.boot_chrome_ext_enabled, rid)
                };
                if !enabled {
                    if let Some((_, _, pid)) = &ext_popup {
                        if pid == &id {
                            ext_popup = None;
                        }
                    }
                }
                if boot_en {
                    if let Some(wv) = target_visible_webview(&windows, focused_win_id) {
                        chrome_ext::windows_bridge::set_extension_enabled(
                            wv,
                            id,
                            rid,
                            enabled,
                            event_proxy_for_run.clone(),
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::RemoveChromeExt { id }) => {
                if let Some((_, _, pid)) = &ext_popup {
                    if pid == &id {
                        ext_popup = None;
                    }
                }
                let removed = {
                    let mut st = state_for_event.lock_safe();
                    let opt = st
                        .chrome_extensions
                        .iter()
                        .position(|e| e.id == id)
                        .map(|pos| st.chrome_extensions.remove(pos));
                    if opt.is_some() {
                        chrome_ext::save_registry(&st.chrome_extensions);
                    }
                    (st.boot_chrome_ext_enabled, opt)
                };
                if let (boot_en, Some(entry)) = removed {
                    chrome_ext::remove_extension_files(&entry);
                    if boot_en {
                        if let Some(wv) = target_visible_webview(&windows, focused_win_id) {
                            chrome_ext::windows_bridge::remove_extension(
                                wv,
                                entry.id,
                                entry.runtime_id,
                                event_proxy_for_run.clone(),
                            );
                            return;
                        }
                    }
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                }
            }
            Event::UserEvent(UserEvent::OpenChromeExtPopup { win_id, id }) => {
                if let Some((_, _, open_id)) = &ext_popup {
                    if open_id == &id {
                        ext_popup = None;
                        return;
                    }
                }
                ext_popup = None;
                let (boot_en, zh, found) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.boot_chrome_ext_enabled,
                        crate::i18n::is_zh_locale(&st.config.language),
                        st.chrome_extensions.iter().find(|e| e.id == id).cloned(),
                    )
                };
                if !boot_en {
                    let msg = if zh {
                        "Chrome 扩展引擎未启用，请先在设置 -> 性能中启用并重启"
                    } else {
                        "Chrome Extensions engine is off — enable in Performance Settings and restart"
                    };
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg.to_string()));
                    return;
                }
                if let Some(entry) = found {
                    if !entry.enabled {
                        let msg = if zh {
                            format!("扩展「{}」已停用，请先启用", entry.name)
                        } else {
                            format!("Extension '{}' is disabled", entry.name)
                        };
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg));
                        return;
                    }
                    let host_id = if !entry.runtime_id.is_empty() {
                        entry.runtime_id.clone()
                    } else {
                        entry.id.clone()
                    };
                    if entry.popup_path.is_empty() {
                        if !entry.options_path.is_empty() {
                            let _ = event_proxy_for_run.send_event(UserEvent::OpenChromeExtOptions {
                                win_id,
                                id: entry.id,
                            });
                        } else {
                            let msg = if zh {
                                format!("「{}」在网页内直接生效，无独立弹窗", entry.name)
                            } else {
                                format!("'{}' runs automatically on pages (no popup UI)", entry.name)
                            };
                            let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg));
                        }
                        return;
                    }
                    let popup_url = format!("chrome-extension://{}/{}", host_id, entry.popup_path);
                    #[allow(unused_mut)]
                    let mut p_builder = WindowBuilder::new()
                        .with_title(&entry.name)
                        .with_background_color((24, 24, 27, 255));
                    #[cfg(not(any(target_os = "android", target_os = "ios")))]
                    {
                        p_builder = p_builder
                            .with_decorations(true)
                            .with_resizable(true)
                            .with_always_on_top(true)
                            .with_inner_size(tao::dpi::LogicalSize::new(400.0, 560.0));
                        if let Some(bw) = windows.get(&win_id).or_else(|| windows.get(&focused_win_id)) {
                            if let Ok(pos) = bw.window.outer_position() {
                                let sf = bw.window.scale_factor().max(1.0);
                                let sz = bw.window.outer_size();
                                let lx = (pos.x as f64 + sz.width as f64) / sf - 430.0;
                                let ly = (pos.y as f64) / sf + 78.0;
                                p_builder = p_builder.with_position(
                                    tao::dpi::LogicalPosition::new(lx.max(20.0), ly.max(20.0)),
                                );
                            }
                        }
                    }
                    match p_builder.build(event_loop_target) {
                        Ok(p_win) => match build_extension_popup_webview(
                            &p_win,
                            &mut web_context,
                            &popup_url,
                            &state_for_event,
                            &event_proxy_for_run,
                            win_id,
                        ) {
                            Ok(p_wv) => {
                                p_win.set_focus();
                                ext_popup = Some((p_win, p_wv, entry.id));
                            }
                            Err(e) => {
                                let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                                    format!("打开扩展弹窗失败：{}", e)
                                } else {
                                    format!("Failed opening popup: {}", e)
                                }));
                            }
                        },
                        Err(e) => {
                            let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                                format!("创建扩展弹窗失败：{}", e)
                            } else {
                                format!("Popup window failed: {}", e)
                            }));
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::OpenChromeExtOptions { win_id, id }) => {
                let (boot_en, found) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.boot_chrome_ext_enabled,
                        st.chrome_extensions.iter().find(|e| e.id == id).cloned(),
                    )
                };
                if !boot_en {
                    return;
                }
                if let Some(entry) = found {
                    let host_id = if !entry.runtime_id.is_empty() {
                        entry.runtime_id
                    } else {
                        entry.id
                    };
                    let page = if !entry.options_path.is_empty() {
                        entry.options_path
                    } else {
                        entry.popup_path
                    };
                    if page.is_empty() {
                        return;
                    }
                    let target_url = format!("chrome-extension://{}/{}", host_id, page);
                    if security::is_safe_chrome_extension_url(&target_url) {
                        let _ = event_proxy_for_run.send_event(UserEvent::OpenUrlInWindow {
                            win_id,
                            url: target_url,
                        });
                    }
                }
            }
            Event::UserEvent(UserEvent::CloseChromeExtPopup) => {
                ext_popup = None;
            }
            Event::UserEvent(UserEvent::OpenUrlInWindow { win_id, url }) => {
                let target_wid = if windows.contains_key(&win_id) {
                    Some(win_id)
                } else {
                    windows.keys().next().copied()
                };
                if let Some(actual_wid) = target_wid {
                    if let Some(bw) = windows.get_mut(&actual_wid) {
                        let (new_id, nav_url) = bw.tab_manager.lock_safe().new_tab(&url);
                        perform_switch_tab(
                            bw,
                            new_id,
                            &nav_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(actual_wid));
                    }
                }
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::Resized(size),
                ..
            } => {
                if let Some((p_win, p_wv, _)) = &ext_popup {
                    if p_win.id() == window_id {
                        #[cfg(target_os = "windows")]
                        sync_webview_bounds(p_wv, size.width, size.height);
                        #[cfg(not(target_os = "windows"))]
                        let _ = (p_wv, size);
                        return;
                    }
                }
                if let Some(&wid) = win_by_tao_id.get(&window_id) {
                    if let Some(bw) = windows.get_mut(&wid) {
                        if size.width == 0 && size.height == 0 {
                            bw.was_minimized = true;
                            #[cfg(target_os = "windows")]
                            {
                                let (eff, trim) = {
                                    let st = state_for_event.lock_safe();
                                    (st.config.efficiency_mode, st.config.auto_trim_ram)
                                };
                                if eff {
                                    bw.pool.set_all_memory_low();
                                }
                                if trim {
                                    spawn_debounced_working_set_trim();
                                }
                            }
                        } else {
                            #[cfg(target_os = "windows")]
                            {
                                bw.recompute_dual_layout();
                            }
                            #[cfg(not(target_os = "windows"))]
                            {
                                bw.pool.resize_all(ContentBounds::default());
                            }
                            if bw.was_minimized {
                                bw.was_minimized = false;
                                #[cfg(target_os = "windows")]
                                if let Some(vid) = bw.pool.visible_id() {
                                    if let Some(vis) = bw.pool.visible_webview() {
                                        let _ = vis.set_memory_usage_level(MemoryUsageLevel::Normal);
                                        bw.pool.mark_memory_normal(vid);
                                    }
                                }
                            }
                        }
                    }
                }
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::ScaleFactorChanged { .. },
                ..
            } => {
                #[cfg(target_os = "windows")]
                if let Some(&wid) = win_by_tao_id.get(&window_id) {
                    if let Some(bw) = windows.get_mut(&wid) {
                        bw.recompute_dual_layout();
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = window_id;
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::Moved(_),
                ..
            } => {
                if let Some(&wid) = win_by_tao_id.get(&window_id) {
                    if let Some(bw) = windows.get(&wid) {
                        #[cfg(target_os = "windows")]
                        unsafe {
                            let _ = bw.hud_webview.controller().NotifyParentWindowPositionChanged();
                        }
                        bw.pool.notify_parent_moved();
                    }
                }
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::Focused(true),
                ..
            } => {
                if let Some(&wid) = win_by_tao_id.get(&window_id) {
                    focused_win_id = wid;
                    if let Some(bw) = windows.get(&wid) {
                        let active_url = bw.tab_manager.lock_safe().active_url();
                        adblock::set_active_page_url(&active_url);
                        if !bw.should_focus_content() {
                            #[cfg(target_os = "windows")]
                            let _ = bw.hud_webview.focus();
                        } else {
                            #[cfg(target_os = "windows")]
                            let hud_wants_focus = is_hud_taking_focus(&bw.hud_webview);
                            #[cfg(not(target_os = "windows"))]
                            let hud_wants_focus = false;
                            if !hud_wants_focus {
                                if let Some(vis) = bw.pool.visible_webview() {
                                    let _ = vis.focus();
                                    #[cfg(target_os = "windows")]
                                    {
                                        let _ = vis.set_memory_usage_level(MemoryUsageLevel::Normal);
                                        if let Some(vid) = bw.pool.visible_id() {
                                            bw.pool.mark_memory_normal(vid);
                                        }
                                    }
                                }
                            }
                        }
                    }
                    // Zero-polling instant hot-reload when user edits any *.json file externally
                    let changed = state_for_event.lock_safe().reload_if_changed();
                    if changed {
                        let (global_incog, focus_prefer_dark, filter_nsfw_session) = {
                            let st = state_for_event.lock_safe();
                            (
                                st.config.incognito,
                                st.prefers_dark_color_scheme(),
                                st.config.filter_nsfw_session,
                            )
                        };
                        #[cfg(not(target_os = "windows"))]
                        let _ = focus_prefer_dark;
                        for b in windows.values_mut() {
                            let aurl = b.tab_manager.lock_safe().active_url();
                            {
                                let mut tm = b.tab_manager.lock_safe();
                                tm.set_incognito(global_incog || b.incognito_window);
                                tm.set_filter_nsfw_session(filter_nsfw_session);
                            }
                            #[cfg(target_os = "windows")]
                            {
                                adblock::apply_windows_color_scheme(&b.hud_webview, focus_prefer_dark);
                                let tab_bg = if focus_prefer_dark {
                                    (12, 13, 17, 255)
                                } else {
                                    (245, 245, 247, 255)
                                };
                                for wv in b.pool.all_webviews() {
                                    adblock::apply_windows_color_scheme(wv, focus_prefer_dark);
                                    let _ = wv.set_background_color(tab_bg);
                                }
                            }
                            let (hud_json_res, page_json_res, zoom_f) = {
                                let st = state_for_event.lock_safe();
                                #[cfg(target_os = "windows")]
                                for wv in b.pool.all_webviews() {
                                    adblock::sync_windows_custom_filters(wv, &st.adblock);
                                }
                                (
                                    serialize_runtime_for_win(&st, "fynexo://settings", b.incognito_window),
                                    serialize_runtime_for_win(&st, &aurl, b.incognito_window),
                                    effective_zoom_for_url(&st, &aurl),
                                )
                            };
                            #[cfg(target_os = "windows")]
                            if let Ok(hjson) = hud_json_res {
                                let hscript = format!(
                                    "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {});",
                                    hjson, bridge_tok_js
                                );
                                let _ = b.hud_webview.evaluate_script(&hscript);
                            }
                            #[cfg(not(target_os = "windows"))]
                            let _ = hud_json_res;
                            if let Some(vis) = b.pool.visible_webview() {
                                let _ = vis.zoom(zoom_f);
                            }
                            if let Ok(json) = page_json_res {
                                let script = format!(
                                    "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {});",
                                    json, bridge_tok_js
                                );
                                eval_on_active_and_visible(
                                    &b.pool,
                                    b.active_tab_id,
                                    b.pool.visible_id(),
                                    &script,
                                );
                            }
                            apply_pool_policy(b, &state_for_event);
                        }
                    }
                }
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if let Some((p_win, _, _)) = &ext_popup {
                    if p_win.id() == window_id {
                        ext_popup = None;
                        return;
                    }
                }
                if let Some(&wid) = win_by_tao_id.get(&window_id) {
                    #[cfg(not(any(target_os = "android", target_os = "ios")))]
                    {
                        let need_confirm = state_for_event.lock_safe().config.confirm_window_close;
                        if need_confirm {
                            if let Some(bw) = windows.get(&wid) {
                                #[cfg(target_os = "windows")]
                                if bw.hud_layout_synced {
                                    if bw.window.is_minimized() {
                                        bw.window.set_minimized(false);
                                    }
                                    bw.window.set_focus();
                                    let _ = bw.hud_webview.focus();
                                    let script = format!(
                                        "window.__fynexo_request_window_close__ && window.__fynexo_request_window_close__({});",
                                        bridge_tok_js
                                    );
                                    let _ = bw.hud_webview.evaluate_script(&script);
                                    return;
                                }
                                #[cfg(not(target_os = "windows"))]
                                if let Some(wv) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                                    if bw.window.is_minimized() {
                                        bw.window.set_minimized(false);
                                    }
                                    bw.window.set_focus();
                                    let script = format!(
                                        "window.__fynexo_request_window_close__ && window.__fynexo_request_window_close__({});",
                                        bridge_tok_js
                                    );
                                    let _ = wv.evaluate_script(&script);
                                    return;
                                }
                            }
                        }
                    }
                    close_browser_window(
                        wid,
                        &mut windows,
                        &mut win_by_tao_id,
                        &mut focused_win_id,
                        control_flow,
                    );
                }
            }
            Event::WindowEvent {
                event: WindowEvent::Focused(false),
                ..
            }
            | Event::LoopDestroyed => {
                for bw in windows.values() {
                    bw.tab_manager.lock_safe().save();
                }
                crate::util::flush_pending_writes();
            }
            _ => (),
        }
    });

    #[allow(unreachable_code)]
    Ok(())
}

fn target_hud_webview(
    windows: &HashMap<usize, BrowserWindow>,
    focused_win_id: usize,
) -> Option<&wry::WebView> {
    let bw = windows
        .get(&focused_win_id)
        .or_else(|| windows.values().next())?;
    #[cfg(target_os = "windows")]
    {
        Some(&bw.hud_webview)
    }
    #[cfg(not(target_os = "windows"))]
    {
        bw.pool.visible_webview()
    }
}

fn target_visible_webview(
    windows: &HashMap<usize, BrowserWindow>,
    focused_win_id: usize,
) -> Option<&wry::WebView> {
    windows
        .get(&focused_win_id)
        .or_else(|| windows.values().next())
        .and_then(|bw| bw.pool.visible_webview())
}

fn close_browser_window(
    win_id: usize,
    windows: &mut HashMap<usize, BrowserWindow>,
    win_by_tao_id: &mut HashMap<WindowId, usize>,
    focused_win_id: &mut usize,
    control_flow: &mut ControlFlow,
) {
    if let Some(mut bw) = windows.remove(&win_id) {
        win_by_tao_id.remove(&bw.window.id());
        bw.pool.clear_all();
        bw.tab_manager.lock_safe().save();
    }
    crate::util::flush_pending_writes();
    if windows.is_empty() {
        *control_flow = ControlFlow::Exit;
    } else if *focused_win_id == win_id {
        if let Some(&next_id) = windows.keys().next() {
            *focused_win_id = next_id;
        }
    }
}

fn perform_switch_tab(
    bw: &mut BrowserWindow,
    id: usize,
    url: &str,
    web_context: &mut WebContext,
    app_state: &Arc<Mutex<AppState>>,
    reveal_scheduler: &RevealScheduler,
    bridge_tok_js: &str,
) {
    #[cfg(target_os = "android")]
    {
        let old_id = bw.active_tab_id;
        if id == old_id && bw.pool.contains(id) {
            return;
        }
        bw.active_tab_id = id;
        let target = to_webview_url(url);
        let is_internal = is_internal_url(url);
        if is_internal {
            bw.loading_tabs.remove(&id);
        } else {
            bw.loading_tabs.insert(id);
        }
        let tab_state = bw.tab_manager.lock_safe().get_state();
        if let Some(wv) = bw.pool.rebind_single_webview(id) {
            let mut script = String::new();
            if let Ok(tabs_json) = serde_json::to_string(&tab_state) {
                script.push_str(&format!(
                    "window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {}); ",
                    tabs_json, bridge_tok_js
                ));
            }
            if is_internal {
                script.push_str(&format!(
                    "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                    bridge_tok_js
                ));
            } else {
                script.push_str(&format!(
                    "window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                    bridge_tok_js
                ));
            }
            let target_js = serde_json::to_string(&target)
                .unwrap_or_else(|_| "\"about:blank\"".to_string());
            let old_tab_saveable = old_id > 0
                && tab_state
                    .tabs
                    .iter()
                    .any(|t| t.id == old_id && !t.private_ephemeral);
            let save_prev_id = if old_tab_saveable { old_id } else { 0 };
            if !old_tab_saveable && old_id > 0 {
                script.push_str(&format!(
                    "if(window.__fynexo_android__&&typeof window.__fynexo_android__.evictTabState==='function'){{window.__fynexo_android__.evictTabState({},{});}}",
                    old_id, bridge_tok_js
                ));
            }
            script.push_str(&format!(
                "if(window.__fynexo_android__&&typeof window.__fynexo_android__.switchTabState==='function'){{window.__fynexo_android__.switchTabState({},{},{},{});}}else{{location.replace({});}}",
                save_prev_id, id, target_js, bridge_tok_js, target_js
            ));
            if wv.evaluate_script(&script).is_err() {
                let _ = wv.load_url(&target);
            }
            bw.last_android_tab_sync_at = Some(std::time::Instant::now());
        } else {
            let cbounds = bw.content_bounds_val();
            if let Ok(new_tv) = build_tab_webview(
                &bw.window,
                web_context,
                TabLaunch {
                    win_id: bw.win_id,
                    tab_id: id,
                    url: &target,
                    visible: true,
                    init_bounds: cbounds,
                },
                app_state,
                &bw.tab_manager,
                reveal_scheduler.proxy(),
            ) {
                bw.pool.insert_live(id, new_tv);
                bw.reveal_tab_safe(id, bridge_tok_js);
            }
        }
        let live_ids = bw.pool.live_ids();
        bw.tab_manager.lock_safe().sync_suspended_flags(&live_ids);
    }

    #[cfg(not(target_os = "android"))]
    {
    let cbounds = bw.content_bounds_val();
    let old_id = bw.active_tab_id;
    if id == old_id && bw.pool.contains(id) {
        bw.pool.unpark_active(id, bridge_tok_js);
        if bw.pool.visible_id() != Some(id) && bw.pool.pending_reveal_id() != Some(id) {
            bw.reveal_tab_safe(id, bridge_tok_js);
        }
        return;
    }

    if bw.pool.pending_reveal_id().is_some_and(|pid| pid != id) {
        bw.pool.clear_pending();
    }

    if old_id != 0 && old_id != id {
        #[cfg(target_os = "windows")]
        let old_is_split_visible = bw.split_tab_id == Some(old_id);
        #[cfg(not(target_os = "windows"))]
        let old_is_split_visible = false;
        if !old_is_split_visible {
            let old_has_bg = tabs_for_bg(&bw.tab_manager, old_id);
            bw.pool.park_inactive(old_id, old_has_bg, bridge_tok_js);
            if !old_has_bg {
                bw.tab_manager.lock_safe().set_tab_playing_audio(old_id, false);
            }
        }
    }

    bw.active_tab_id = id;
    bw.pool.touch_lru(id);

    let (tab_state, is_tab_muted) = {
        let tm = bw.tab_manager.lock_safe();
        let muted = tm.tab_meta(id).map(|(_, m)| m).unwrap_or(false);
        (tm.get_state(), muted)
    };

    if bw.pool.contains(id) {
        bw.pool.unpark_active(id, bridge_tok_js);
        let (need_adblock, need_ua, rt_json_opt) = {
            let st = app_state.lock_safe();
            let need_ab = bw.pool.should_sync_adblock(id, adblock::filter_generation());
            let ua_opt = st.config.resolved_user_agent();
            let ua_hash = match ua_opt.as_deref() {
                Some(u) if !u.trim().is_empty() => crate::util::fnv1a_hash64(u.as_bytes()),
                _ => 0,
            };
            let need_u = bw.pool.should_sync_ua(id, ua_hash);
            let rt_opt = serialize_runtime_for_win(&st, url, bw.incognito_window)
                .ok()
                .filter(|json| {
                    let h = crate::util::fnv1a_hash64(json.as_bytes());
                    bw.pool.should_push_runtime(id, h)
                });
            (need_ab, need_u, rt_opt)
        };
        if let Some(wv) = bw.pool.get_webview(id) {
            {
                let st = app_state.lock_safe();
                let zoom_factor = effective_zoom_for_url(&st, url);
                let _ = wv.zoom(zoom_factor);
                #[cfg(target_os = "windows")]
                {
                    if need_adblock {
                        adblock::sync_windows_custom_filters(wv, &st.adblock);
                    }
                    if need_ua {
                        let ua = st.config.resolved_user_agent();
                        adblock::apply_windows_user_agent(wv, ua.as_deref());
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (need_adblock, need_ua);
                let mut scripts = String::new();
                if let Some(rt_json) = rt_json_opt {
                    scripts.push_str(&format!(
                        "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {}); ",
                        rt_json, bridge_tok_js
                    ));
                }
                scripts.push_str(&format!(
                    "window.__fynexo_set_fullscreen__ && window.__fynexo_set_fullscreen__({}, {});",
                    if bw.window.fullscreen().is_some() { "true" } else { "false" },
                    bridge_tok_js
                ));
                let _ = wv.evaluate_script(&scripts);
            }
            sync_tabs_and_mute(wv, &tab_state, is_tab_muted, bridge_tok_js);
            if self::url::normalize_logical_url(url) == "fynexo://settings" {
                if let Some((_, frag)) = url.split_once('#') {
                    if !frag.is_empty() {
                        if let Ok(hash_json) = serde_json::to_string(&format!("#{}", frag)) {
                            let _ = wv.evaluate_script(&format!(
                                "window.location.hash = {};",
                                hash_json
                            ));
                        }
                    }
                }
            }
            let nav_js = nav_state_js(wv, bridge_tok_js);
            let _ = wv.evaluate_script(&nav_js);
            #[cfg(target_os = "windows")]
            if let Ok(tabs_json) = serde_json::to_string(&tab_state) {
                let progress_js = if bw.loading_tabs.contains(&id) {
                    format!(
                        "window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                        bridge_tok_js
                    )
                } else {
                    format!(
                        "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                        bridge_tok_js
                    )
                };
                let hud_js = format!(
                    "window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {}); {} {}",
                    tabs_json, bridge_tok_js, nav_js, progress_js
                );
                let _ = bw.hud_webview.evaluate_script(&hud_js);
            }
        }
        // Cached WebViews already hold rendered content; reveal immediately so the active tab
        // and visible viewport can never desynchronize.
        bw.reveal_tab_safe(id, bridge_tok_js);
    } else {
        let has_visible_backing = bw.pool.visible_id().is_some();
        let target = to_webview_url(url);
        let is_internal = is_internal_url(url);
        if is_internal {
            bw.loading_tabs.remove(&id);
        } else {
            bw.loading_tabs.insert(id);
        }

        let want_incog = bw.incognito_window
            || bw.tab_manager.lock_safe().is_tab_private_ephemeral(id);
        if let Some(tv) = bw.pool.take_idle_for(id, want_incog) {
            #[cfg(target_os = "windows")]
            {
                let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
            }
            {
                let st = app_state.lock_safe();
                sync_foreground_env(
                    &tv.webview,
                    &st,
                    bw.window.fullscreen().is_some(),
                    bridge_tok_js,
                    None,
                    bw.incognito_window,
                );
                let z = effective_zoom_for_url(&st, url);
                let _ = tv.webview.zoom(z);
            }
            let _ = tv.webview.load_url(&target);
            bw.pool.insert_live(id, tv);
        } else {
            match build_tab_webview(
                &bw.window,
                web_context,
                TabLaunch {
                    win_id: bw.win_id,
                    tab_id: id,
                    url: &target,
                    visible: !has_visible_backing,
                    init_bounds: cbounds,
                },
                app_state,
                &bw.tab_manager,
                reveal_scheduler.proxy(),
            ) {
                Ok(new_tv) => {
                    bw.pool.insert_live(id, new_tv);
                }
                Err(e) => {
                    eprintln!("[Fynexo] Failed to create tab webview: {:?}", e);
                }
            }
        }

        if !has_visible_backing {
            bw.reveal_tab_safe(id, bridge_tok_js);
            bw.sync_hud_loading_state(is_internal, bridge_tok_js);
        } else {
            let progress_js = if is_internal {
                format!(
                    "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                    bridge_tok_js
                )
            } else {
                format!(
                    "window.__fynexo_trigger_progress__ && window.__fynexo_trigger_progress__({});",
                    bridge_tok_js
                )
            };
            if let Ok(tabs_json) = serde_json::to_string(&tab_state) {
                let hud_js = format!(
                    "window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {}); {}",
                    tabs_json, bridge_tok_js, progress_js
                );
                bw.eval_hud(&hud_js);
            }
            if let Some(vis_id) = bw.pool.visible_id() {
                let vis_muted = bw
                    .tab_manager
                    .lock_safe()
                    .tab_meta(vis_id)
                    .map(|(_, m)| m)
                    .unwrap_or(false);
                if let Some(vis) = bw.pool.visible_webview() {
                    sync_tabs_and_mute(vis, &tab_state, vis_muted, bridge_tok_js);
                    let _ = vis.evaluate_script(&progress_js);
                }
            }
            bw.pool.prepare_pending_behind(id, cbounds);
            let gen = bw.pool.set_pending_reveal(id);
            let fallback_ms = if is_internal { 220 } else { 1200 };
            reveal_scheduler.schedule(
                bw.win_id,
                id,
                gen,
                std::time::Duration::from_millis(fallback_ms),
            );
        }
    }

    apply_pool_policy(bw, app_state);
    }
}

fn apply_pool_policy(bw: &mut BrowserWindow, app_state: &Arc<Mutex<AppState>>) {
    let (limits, eff, auto_trim) = {
        let st = app_state.lock_safe();
        (
            st.config.tab_cache_limits(),
            st.config.efficiency_mode,
            st.config.auto_trim_ram,
        )
    };
    let tabs = bw.tab_manager.lock_safe().tabs.clone();
    let evicted =
        bw.pool
            .evict_excess_normal_tabs(&tabs, bw.active_tab_id, limits.max_cached_normal);
    bw.pool
        .apply_memory_tiers(bw.active_tab_id, limits.hot_normal_count, eff);
    let live_ids = bw.pool.live_ids();
    bw.loading_tabs.retain(|tid| live_ids.contains(tid));
    bw.tab_manager.lock_safe().sync_suspended_flags(&live_ids);
    let _ = (evicted, auto_trim);
}

#[cfg(target_os = "windows")]
fn spawn_debounced_working_set_trim() {
    static LAST_TRIM: Mutex<Option<std::time::Instant>> = Mutex::new(None);
    let should_run = if let Ok(mut guard) = LAST_TRIM.lock() {
        let ok = guard
            .map(|t| t.elapsed() >= std::time::Duration::from_secs(30))
            .unwrap_or(true);
        if ok {
            *guard = Some(std::time::Instant::now());
        }
        ok
    } else {
        false
    };
    if should_run {
        std::thread::spawn(|| {
            let _ = force_empty_working_set();
        });
    }
}

fn complete_pending_reveal(
    bw: &mut BrowserWindow,
    tab_id: usize,
    app_state: &Arc<Mutex<AppState>>,
    bridge_tok_js: &str,
) {
    let (tab_state, is_tab_muted) = {
        let tm = bw.tab_manager.lock_safe();
        let muted = tm.tab_meta(tab_id).map(|(_, m)| m).unwrap_or(false);
        (tm.get_state(), muted)
    };
    bw.pool.unpark_active(tab_id, bridge_tok_js);
    if let Some(wv) = bw.pool.get_webview(tab_id) {
        sync_tabs_and_mute(wv, &tab_state, is_tab_muted, bridge_tok_js);
        #[cfg(target_os = "windows")]
        {
            let nav_js = nav_state_js(wv, bridge_tok_js);
            let _ = bw.hud_webview.evaluate_script(&nav_js);
            if !bw.loading_tabs.contains(&tab_id) {
                bw.sync_hud_loading_state(false, bridge_tok_js);
            }
        }
    }
    bw.reveal_tab_safe(tab_id, bridge_tok_js);
    apply_pool_policy(bw, app_state);
}

#[cfg(not(target_os = "android"))]
fn tabs_for_bg(tab_manager: &Arc<Mutex<TabManager>>, id: usize) -> bool {
    tab_manager
        .lock_safe()
        .tab_meta(id)
        .map(|(bg, _)| bg)
        .unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn set_webview_os_muted(webview: &wry::WebView, muted: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_8;
    use windows::core::Interface;
    unsafe {
        if let Ok(core) = webview.controller().CoreWebView2() {
            if let Ok(wv8) = core.cast::<ICoreWebView2_8>() {
                let _ = wv8.SetIsMuted(muted);
            }
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn set_webview_os_muted(_webview: &wry::WebView, _muted: bool) {}

#[cfg(target_os = "windows")]
fn collect_webview_browser_pids(windows: &HashMap<usize, BrowserWindow>) -> Vec<u32> {
    let mut browser_pids: Vec<u32> = Vec::new();
    for bw in windows.values() {
        let mut hpid: u32 = 0;
        unsafe {
            if bw.hud_webview.webview().BrowserProcessId(&mut hpid).is_ok()
                && hpid != 0
                && !browser_pids.contains(&hpid)
            {
                browser_pids.push(hpid);
            }
        }
        for wv in bw.pool.all_webviews() {
            let mut pid: u32 = 0;
            unsafe {
                if wv.webview().BrowserProcessId(&mut pid).is_ok()
                    && pid != 0
                    && !browser_pids.contains(&pid)
                {
                    browser_pids.push(pid);
                }
            }
        }
    }
    browser_pids
}

fn collect_resource_snapshot_inputs(
    windows: &HashMap<usize, BrowserWindow>,
) -> (Vec<u32>, usize, usize, usize) {
    #[cfg(target_os = "windows")]
    let browser_pids = collect_webview_browser_pids(windows);
    #[cfg(not(target_os = "windows"))]
    let browser_pids: Vec<u32> = Vec::new();
    let mut live_tabs: usize = 0;
    let mut total_tabs: usize = 0;
    for bw in windows.values() {
        live_tabs += bw.pool.live_count();
        total_tabs += bw.tab_manager.lock_safe().tabs.len();
    }
    (browser_pids, live_tabs, total_tabs, windows.len())
}

fn compute_resource_stats_json(
    browser_pids: &[u32],
    live_tabs: usize,
    total_tabs: usize,
    window_count: usize,
) -> serde_json::Value {
    let snap = get_process_tree_memory_with_roots(browser_pids);
    serde_json::json!({
        "host_mb": (snap.host_mb * 10.0).round() / 10.0,
        "webview_mb": (snap.webview_mb * 10.0).round() / 10.0,
        "total_mb": (snap.total_mb * 10.0).round() / 10.0,
        "commit_mb": (snap.commit_mb * 10.0).round() / 10.0,
        "process_count": snap.process_count,
        "live_tabs": live_tabs,
        "total_tabs": total_tabs,
        "window_count": window_count,
    })
}

fn sync_tabs_and_mute(
    webview: &wry::WebView,
    tab_state: &crate::tabs::TabState,
    is_tab_muted: bool,
    bridge_tok_js: &str,
) {
    set_webview_os_muted(webview, is_tab_muted);
    let mut script = String::new();
    if let Ok(tabs_json) = serde_json::to_string(tab_state) {
        script.push_str(&format!(
            "window.__fynexo_set_tabs__ && window.__fynexo_set_tabs__({}, {}); ",
            tabs_json, bridge_tok_js
        ));
    }
    script.push_str(&format!(
        "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__({}, {});",
        if is_tab_muted { "true" } else { "false" },
        bridge_tok_js
    ));
    let _ = webview.evaluate_script(&script);
}

fn eval_on_active_and_visible(
    pool: &TabPool,
    active_id: usize,
    visible_id: Option<usize>,
    script: &str,
) {
    #[cfg(target_os = "android")]
    {
        if let Some(wv) = pool.active_or_visible_webview(active_id) {
            let _ = wv.evaluate_script(script);
        }
        let _ = visible_id;
    }
    #[cfg(not(target_os = "android"))]
    {
    if let Some(wv) = pool.get_webview(active_id) {
        let _ = wv.evaluate_script(script);
    }
    if let Some(vid) = visible_id {
        if vid != active_id {
            if let Some(vis) = pool.get_webview(vid) {
                let _ = vis.evaluate_script(script);
            }
        }
    }
    }
}

/// Serialize the lightweight, secret-redacted `HudBootPayload` for `hud_webview`
/// (avoiding full `RuntimePayload` clones, workspace disk reads, and unredacted secrets).
fn serialize_hud_for_win(
    state: &AppState,
    win_incognito: bool,
) -> Result<String, serde_json::Error> {
    if win_incognito && !state.config.incognito {
        let mut cfg = state.config.redacted_for_external();
        cfg.incognito = true;
        let active_theme = state
            .resolve_active_theme_ref()
            .cloned()
            .unwrap_or_default();
        let enabled_rules: Vec<&crate::config::SiteRule> =
            state.site_rules.iter().filter(|r| r.enabled).collect();
        let history_slice = &state.userdata.history[..state.userdata.history.len().min(25)];
        let searches_slice =
            &state.userdata.recent_searches[..state.userdata.recent_searches.len().min(20)];
        let chrome_extensions: Vec<crate::chrome_ext::HudChromeExtension> = state
            .chrome_extensions
            .iter()
            .map(crate::chrome_ext::HudChromeExtension::from)
            .collect();
        let ui_downloads = state.downloads_for_ui();
        let slim = crate::config::HudBootPayload {
            config: &cfg,
            styles: &state.styles,
            active_theme: &active_theme,
            keybinds: &state.keybinds,
            enabled_rules,
            bookmarks: &state.userdata.bookmarks,
            history: history_slice,
            recent_searches: searches_slice,
            tabs: None,
            mode_themes: crate::config::collect_mode_themes(&cfg, &state.themes),
            downloads: &ui_downloads[..ui_downloads.len().min(30)],
            chrome_extensions,
            chrome_ext_engine_active: state.boot_chrome_ext_enabled,
            site_permissions: &state.site_permissions.origins,
            profiles: &state.profiles,
            active_profile_id: &state.active_profile_id,
            shared_tabs: &state.userdata.shared_tabs,
            reading_list: &state.userdata.reading_list,
            adblock_whitelist: &state.adblock.whitelisted_domains,
            site_blacklist: &state.adblock.site_blacklist,
        };
        serde_json::to_string(&slim)
    } else {
        state.hud_json_with_tabs(None)
    }
}

/// Only send full `RuntimePayload` to internal Fynexo pages; external websites receive stripped `HudBootPayload`.
/// When a secondary window is opened in InPrivate mode, `incognito` is reflected in that window's payload only.
fn serialize_runtime_for_win(
    state: &AppState,
    active_url: &str,
    win_incognito: bool,
) -> Result<String, serde_json::Error> {
    if security::is_internal_origin(active_url) {
        let is_settings_page = self::url::normalize_logical_url(active_url) == "fynexo://settings";
        let mut p = state.payload();
        if !is_settings_page {
            p.config = p.config.redacted_for_external();
        }
        if win_incognito && !p.config.incognito {
            p.config.incognito = true;
        }
        serde_json::to_string(&p)
    } else if win_incognito && !state.config.incognito {
        let mut cfg = state.config.redacted_for_external();
        cfg.incognito = true;
        let active_theme = state
            .resolve_active_theme_ref()
            .cloned()
            .unwrap_or_default();
        let enabled_rules: Vec<&crate::config::SiteRule> =
            state.site_rules.iter().filter(|r| r.enabled).collect();
        #[cfg(target_os = "windows")]
        {
            let slim = crate::config::ContentBootPayload {
                config: &cfg,
                active_theme: &active_theme,
                keybinds: &state.keybinds,
                enabled_rules,
                reader: &state.styles.reader,
                scrollbar_style: &state.styles.tokens.scrollbar_style,
                animation_speed: state.styles.tokens.animation_speed,
                adblock_whitelist: &state.adblock.whitelisted_domains,
                popup_allowed: &state.adblock.popup_allowed_domains,
                tabs: None,
            };
            serde_json::to_string(&slim)
        }
        #[cfg(not(target_os = "windows"))]
        {
            let history_slice = &state.userdata.history[..state.userdata.history.len().min(25)];
            let searches_slice =
                &state.userdata.recent_searches[..state.userdata.recent_searches.len().min(20)];
            let chrome_extensions: Vec<HudChromeExtension> = state
                .chrome_extensions
                .iter()
                .map(HudChromeExtension::from)
                .collect();
            let ui_downloads = state.downloads_for_ui();
            let slim = crate::config::HudBootPayload {
                config: &cfg,
                styles: &state.styles,
                active_theme: &active_theme,
                keybinds: &state.keybinds,
                enabled_rules,
                bookmarks: &state.userdata.bookmarks,
                history: history_slice,
                recent_searches: searches_slice,
                tabs: None,
                mode_themes: crate::config::collect_mode_themes(&cfg, &state.themes),
                downloads: &ui_downloads,
                chrome_extensions,
                chrome_ext_engine_active: state.boot_chrome_ext_enabled,
                site_permissions: &state.site_permissions.origins,
                profiles: &state.profiles,
                active_profile_id: &state.active_profile_id,
                shared_tabs: &state.userdata.shared_tabs,
                reading_list: &state.userdata.reading_list,
                adblock_whitelist: &state.adblock.whitelisted_domains,
                site_blacklist: &state.adblock.site_blacklist,
            };
            serde_json::to_string(&slim)
        }
    } else {
        #[cfg(target_os = "windows")]
        {
            state.content_json_with_tabs(None)
        }
        #[cfg(not(target_os = "windows"))]
        {
            state.hud_json()
        }
    }
}

#[cfg(not(target_os = "android"))]
fn sync_foreground_env(
    webview: &wry::WebView,
    state: &AppState,
    is_fullscreen: bool,
    bridge_tok_js: &str,
    push_runtime_for_url: Option<&str>,
    win_incognito: bool,
) {
    let url_for_zoom = push_runtime_for_url.unwrap_or("");
    let zoom_factor = if url_for_zoom.is_empty() {
        state.config.default_zoom.clamp(0.5, 2.5)
    } else {
        effective_zoom_for_url(state, url_for_zoom)
    };
    let _ = webview.zoom(zoom_factor);

    #[cfg(target_os = "windows")]
    {
        adblock::sync_windows_custom_filters(webview, &state.adblock);
        let ua = state.config.resolved_user_agent();
        adblock::apply_windows_user_agent(webview, ua.as_deref());
    }

    let mut scripts = String::new();
    if let Some(url) = push_runtime_for_url {
        if let Ok(rt_json) = serialize_runtime_for_win(state, url, win_incognito) {
            scripts.push_str(&format!(
                "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {}); ",
                rt_json, bridge_tok_js
            ));
        }
    }
    scripts.push_str(&format!(
        "window.__fynexo_set_fullscreen__ && window.__fynexo_set_fullscreen__({}, {});",
        if is_fullscreen { "true" } else { "false" },
        bridge_tok_js
    ));
    let _ = webview.evaluate_script(&scripts);
}

fn nav_state_js(webview: &wry::WebView, bridge_tok_js: &str) -> String {
    // On Android, MainActivity's FynexoWebViewClient pushes canGoBack/canGoForward directly
    // from the UI thread (onPageStarted / onPageFinished / doUpdateVisitedHistory) so we never
    // block the tao event loop waiting on wry's bounded(8) MainPipe channel.
    #[cfg(target_os = "android")]
    {
        let _ = (webview, bridge_tok_js);
        String::new()
    }
    #[cfg(not(target_os = "android"))]
    {
        let can_back = webview.can_go_back().unwrap_or(false);
        let can_fwd = webview.can_go_forward().unwrap_or(false);
        format!(
            "window.__fynexo_set_nav_state__ && window.__fynexo_set_nav_state__({}, {}, {});",
            if can_back { "true" } else { "false" },
            if can_fwd { "true" } else { "false" },
            bridge_tok_js
        )
    }
}

fn navigate_webview_history(bw: &BrowserWindow, forward: bool, bridge_tok_js: &str) {
    let Some(fg) = bw.pool.get_webview(bw.active_tab_id) else {
        return;
    };
    #[cfg(target_os = "android")]
    {
        // Throttle rapid Rust-side back/forward calls to protect wry's bounded(8) Android MainPipe.
        static LAST_ANDROID_HIST_NAV: Mutex<Option<std::time::Instant>> = Mutex::new(None);
        if let Ok(mut guard) = LAST_ANDROID_HIST_NAV.lock() {
            let now = std::time::Instant::now();
            if guard
                .map(|prev| now.duration_since(prev) < std::time::Duration::from_millis(220))
                .unwrap_or(false)
            {
                return;
            }
            *guard = Some(now);
        }
        let ok = if forward {
            fg.go_forward().is_ok()
        } else {
            fg.go_back().is_ok()
        };
        if !ok {
            let script = format!(
                "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                bridge_tok_js
            );
            bw.eval_hud_and_tabs(&script);
        }
    }
    #[cfg(not(target_os = "android"))]
    {
        let can_nav = if forward {
            fg.can_go_forward().unwrap_or(false)
        } else {
            fg.can_go_back().unwrap_or(false)
        };
        let ok = can_nav
            && if forward {
                fg.go_forward().is_ok()
            } else {
                fg.go_back().is_ok()
            };
        if !ok {
            let script = format!(
                "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {}); {}",
                bridge_tok_js,
                nav_state_js(fg, bridge_tok_js)
            );
            bw.eval_hud_and_tabs(&script);
        }
    }
}
