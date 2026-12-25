pub mod cdp;
pub mod devtools;
pub mod dl_accel;
pub mod downloads;
pub mod events;
pub mod importer;
pub mod ipc;
pub mod memory;
pub mod os_integration;
pub mod responsive;
pub mod scheduler;
pub mod security;
pub mod site_data;
pub mod split_tree;
pub mod state;
pub mod suggest;
pub mod sync;
pub mod tab_pool;
pub mod tls_info;
pub mod translate;
pub mod url;
pub mod webapps;
pub mod webview;
pub mod window_ops;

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
use crate::chrome_ext;
use crate::config::data_dir;
use crate::tabs::TabManager;
use crate::util::LockExt;

use self::events::HudInsetLogical;
#[cfg(target_os = "windows")]
use self::events::HudRegionRectLogical;
#[cfg(target_os = "windows")]
use self::memory::{
    force_empty_working_set_with_roots, get_process_tree_memory_with_kinds,
};
#[cfg(not(target_os = "windows"))]
use self::memory::get_process_tree_memory_with_kinds;
use self::scheduler::RevealScheduler;
use self::tab_pool::TabPool;
use self::url::{is_internal_url, to_webview_url};
#[cfg(target_os = "windows")]
use self::webview::{
    bring_hud_to_top, build_hud_webview, is_hud_taking_focus, place_behind_hud,
    sync_webview_bounds, sync_webview_bounds_rect, HudRegionRect,
};
use self::webview::{
    build_extension_popup_webview, build_tab_webview, compute_content_bounds,
    effective_zoom_for_url, estimate_initial_inset, ContentBounds, TabLaunch,
};

struct BossKeySnapshot {
    prev_active_tab_id: usize,
    #[cfg(target_os = "windows")]
    prev_split_tree: Option<split_tree::SplitNode>,
    decoy_tab_id: usize,
    created_decoy_tab: bool,
    muted_by_boss: Vec<usize>,
}

pub(super) struct WebContexts {
    pub(super) default: WebContext,
    pub(super) containers: HashMap<String, WebContext>,
}

impl WebContexts {
    fn new(default: WebContext) -> Self {
        Self {
            default,
            containers: HashMap::new(),
        }
    }

    pub(super) fn for_container(&mut self, container: &str) -> &mut WebContext {
        if container.is_empty() {
            &mut self.default
        } else {
            let c_dir = data_dir().join("containers").join(container);
            self.containers
                .entry(container.to_string())
                .or_insert_with(|| WebContext::new(Some(c_dir)))
        }
    }
}

#[cfg(target_os = "windows")]
use responsive::ResponsiveState;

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
    hud_frame_radius: f64,
    #[cfg(target_os = "windows")]
    hud_has_overlay: bool,
    #[cfg(target_os = "windows")]
    hud_layout_synced: bool,
    #[cfg(target_os = "windows")]
    content_bounds: ContentBounds,
    #[cfg(target_os = "windows")]
    split_tree: Option<split_tree::SplitNode>,
    #[cfg(target_os = "windows")]
    split_next_id: u32,
    #[cfg(target_os = "windows")]
    devtools_webview: Option<wry::WebView>,
    #[cfg(target_os = "windows")]
    devtools_open: bool,
    #[cfg(target_os = "windows")]
    devtools_dock_side: String,
    #[cfg(target_os = "windows")]
    devtools_ratio: f64,
    #[cfg(target_os = "windows")]
    devtools_attached_tab: usize,
    #[cfg(target_os = "windows")]
    devtools_loaded_url: String,
    #[cfg(target_os = "windows")]
    responsive: ResponsiveState,
    #[cfg(target_os = "windows")]
    responsive_emulated_tab: usize,
    #[cfg(target_os = "windows")]
    responsive_companion_webview: Option<wry::WebView>,
    #[cfg(target_os = "windows")]
    responsive_companion_url: String,
    #[cfg(target_os = "windows")]
    hud_chrome_count: usize,
    #[cfg(target_os = "windows")]
    last_applied_chrome_count: usize,
    #[cfg(target_os = "windows")]
    last_hud_size: (u32, u32),
    #[cfg(target_os = "windows")]
    last_applied_phys_regions: Vec<HudRegionRect>,
    #[cfg(target_os = "windows")]
    last_applied_frame_cutout: Option<HudRegionRect>,
    #[cfg(target_os = "windows")]
    last_applied_side_web_cutout: Option<HudRegionRect>,
    #[cfg(target_os = "windows")]
    last_applied_content_bounds: ContentBounds,
    #[cfg(target_os = "windows")]
    last_applied_split: Vec<u64>,
    #[cfg(target_os = "windows")]
    last_applied_devtools: (bool, u8, u32, bool, u32),
    #[cfg(target_os = "windows")]
    last_applied_responsive: (bool, u32, u32, u32, bool, u32, u32, u8, u8, bool),
    #[cfg(target_os = "windows")]
    last_emulated_sig: Option<(usize, u32, u32, u32, bool, u32, u8, u8)>,
    #[cfg(target_os = "windows")]
    last_companion_emulated_sig: Option<(u32, u8, u8)>,
    #[cfg(target_os = "windows")]
    last_backdrop_sig: Option<(String, bool)>,
    #[cfg(target_os = "windows")]
    last_hud_runtime_hash: u64,
    app_mode: Option<crate::config::WebAppItem>,
    always_on_top: bool,
    window_opacity: f64,
    tray_handle: Option<os_integration::TrayIconHandle>,
    #[cfg(target_os = "windows")]
    peek_webview: Option<wry::WebView>,
    #[cfg(target_os = "windows")]
    peek_url: String,
    #[cfg(target_os = "windows")]
    side_web_webview: Option<wry::WebView>,
    #[cfg(target_os = "windows")]
    side_web_url: String,
    #[cfg(target_os = "windows")]
    side_web_mobile_ua: bool,
    #[cfg(target_os = "windows")]
    side_web_bounds: Option<ContentBounds>,
    auto_reload_tabs: HashMap<usize, (u64, u64)>,
    auto_reload_gen: u64,
    incognito_window: bool,
    tab_manager: Arc<Mutex<TabManager>>,
    pool: TabPool,
    active_tab_id: usize,
    loading_tabs: HashSet<usize>,
    tab_previews: HashMap<usize, (String, std::time::Instant)>,
    pending_preview_tab: Option<usize>,
    was_minimized: bool,
    last_maximize_time: std::time::Instant,
    boss_key_state: Option<BossKeySnapshot>,
    #[cfg(target_os = "android")]
    last_android_tab_sync_at: Option<std::time::Instant>,
}

#[allow(clippy::too_many_arguments)]
fn spawn_browser_window(
    win_id: usize,
    restore_primary: bool,
    start_url: Option<String>,
    start_container: Option<String>,
    incognito_window: bool,
    app_mode: Option<crate::config::WebAppItem>,
    cascade_index: usize,
    event_loop_target: &EventLoopWindowTarget<UserEvent>,
    web_context: &mut WebContexts,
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
    let is_app = app_mode.is_some();
    let effective_incog = if is_app { false } else { global_incog || incognito_window };
    let init_target = app_mode
        .as_ref()
        .map(|a| a.url.clone())
        .or(start_url)
        .unwrap_or_else(|| homepage.clone());

    let (startup_mode, startup_urls, new_tab_pos, close_tab_focus) = {
        let st = app_state.lock_safe();
        (
            st.config.startup_mode.clone(),
            st.config.startup_urls.clone(),
            st.config.new_tab_position.clone(),
            st.config.close_tab_focus.clone(),
        )
    };
    let mut tm = if restore_primary && !is_app {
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
    tm.set_persist_session(restore_primary && !incognito_window && !is_app);
    if let Some(ref c) = start_container {
        let aid = tm.active_id;
        tm.set_tab_container(aid, c);
    }
    let tab_manager = Arc::new(Mutex::new(tm));

    let title: String = if let Some(ref app) = app_mode {
        app.name.clone()
    } else if incognito_window {
        "Fynexo · Private".to_string()
    } else {
        "Fynexo".to_string()
    };

    let win_icon = app_mode
        .as_ref()
        .and_then(|a| webapps::build_webapp_window_icon(&a.origin))
        .or_else(os_integration::create_app_window_icon);

    let init_bg_rgba = {
        let st = app_state.lock_safe();
        if st.prefers_dark_color_scheme() {
            (12, 13, 17, 255)
        } else {
            (245, 245, 247, 255)
        }
    };

    #[allow(unused_mut)]
    let mut win_builder = WindowBuilder::new()
        .with_title(&title)
        .with_window_icon(win_icon)
        .with_background_color(init_bg_rgba);
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let (init_w, init_h) = if is_app { (1120.0, 760.0) } else { (1280.0, 840.0) };
        win_builder = win_builder
            .with_decorations(false)
            .with_resizable(true)
            .with_inner_size(tao::dpi::LogicalSize::new(init_w, init_h));
        if cascade_index == 0 && !is_app {
            win_builder = win_builder.with_maximized(true);
        } else {
            let offset = 48.0 + ((cascade_index % 6) as f64) * 28.0;
            win_builder = win_builder.with_position(tao::dpi::LogicalPosition::new(offset, offset));
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let _ = cascade_index;

    let window = win_builder.build(event_loop_target)?;
    let (initial_active_id, active_logical, initial_muted, initial_container) = {
        let tm_guard = tab_manager.lock_safe();
        let aid = tm_guard.active_id;
        let muted = tm_guard.tab_meta(aid).map(|(_, m)| m).unwrap_or(false);
        let container = tm_guard.tab_container(aid);
        (aid, tm_guard.active_url(), muted, container)
    };
    adblock::set_active_page_url(&active_logical);

    let (init_inset, init_backdrop, init_dark) = {
        let mut st = app_state.lock_safe();
        let _ = st.reload_if_changed();
        let inset = if is_app {
            HudInsetLogical {
                top: 36.0,
                left: 0.0,
                right: 0.0,
                bottom: 0.0,
            }
        } else {
            estimate_initial_inset(&st, &active_logical, false)
        };
        (
            inset,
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
        &mut web_context.default,
        win_id,
        incognito_window,
        init_inset,
        app_state,
        &tab_manager,
        event_proxy,
    )?;

    let initial_webview = build_tab_webview(
        &window,
        web_context.for_container(&initial_container),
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
        hud_frame_radius: if init_inset.bottom >= 2.0 {
            webview::DEFAULT_FRAME_RADIUS
        } else {
            0.0
        },
        #[cfg(target_os = "windows")]
        hud_has_overlay: false,
        #[cfg(target_os = "windows")]
        hud_layout_synced: false,
        #[cfg(target_os = "windows")]
        content_bounds: init_content_bounds,
        #[cfg(target_os = "windows")]
        split_tree: None,
        #[cfg(target_os = "windows")]
        split_next_id: 1,
        #[cfg(target_os = "windows")]
        devtools_webview: None,
        #[cfg(target_os = "windows")]
        devtools_open: false,
        #[cfg(target_os = "windows")]
        devtools_dock_side: {
            let st = app_state.lock_safe();
            crate::config::AppConfig::normalize_devtools_dock_side(&st.config.devtools_dock_side)
                .to_string()
        },
        #[cfg(target_os = "windows")]
        devtools_ratio: app_state.lock_safe().config.devtools_size_ratio.clamp(0.20, 0.72),
        #[cfg(target_os = "windows")]
        devtools_attached_tab: 0,
        #[cfg(target_os = "windows")]
        devtools_loaded_url: String::new(),
        #[cfg(target_os = "windows")]
        responsive: ResponsiveState::default(),
        #[cfg(target_os = "windows")]
        responsive_emulated_tab: 0,
        #[cfg(target_os = "windows")]
        responsive_companion_webview: None,
        #[cfg(target_os = "windows")]
        responsive_companion_url: String::new(),
        #[cfg(target_os = "windows")]
        hud_chrome_count: 4,
        #[cfg(target_os = "windows")]
        last_applied_chrome_count: 0,
        #[cfg(target_os = "windows")]
        last_hud_size: (0, 0),
        #[cfg(target_os = "windows")]
        last_applied_phys_regions: Vec::new(),
        #[cfg(target_os = "windows")]
        last_applied_frame_cutout: None,
        #[cfg(target_os = "windows")]
        last_applied_side_web_cutout: None,
        #[cfg(target_os = "windows")]
        last_applied_content_bounds: ContentBounds::default(),
        #[cfg(target_os = "windows")]
        last_applied_split: Vec::new(),
        #[cfg(target_os = "windows")]
        last_applied_devtools: (false, 0, 380, false, 100),
        #[cfg(target_os = "windows")]
        last_applied_responsive: (false, 390, 844, 200, true, 0, 1000, 0, 0, false),
        #[cfg(target_os = "windows")]
        last_emulated_sig: None,
        #[cfg(target_os = "windows")]
        last_companion_emulated_sig: None,
        #[cfg(target_os = "windows")]
        last_backdrop_sig: None,
        #[cfg(target_os = "windows")]
        last_hud_runtime_hash: 0,
        app_mode,
        always_on_top: false,
        window_opacity: 1.0,
        tray_handle: None,
        #[cfg(target_os = "windows")]
        peek_webview: None,
        #[cfg(target_os = "windows")]
        peek_url: String::new(),
        #[cfg(target_os = "windows")]
        side_web_webview: None,
        #[cfg(target_os = "windows")]
        side_web_url: String::new(),
        #[cfg(target_os = "windows")]
        side_web_mobile_ua: true,
        #[cfg(target_os = "windows")]
        side_web_bounds: None,
        auto_reload_tabs: HashMap::new(),
        auto_reload_gen: 0,
        incognito_window,
        tab_manager,
        pool,
        active_tab_id: initial_active_id,
        loading_tabs: HashSet::new(),
        tab_previews: HashMap::new(),
        pending_preview_tab: None,
        was_minimized: false,
        last_maximize_time: std::time::Instant::now(),
        boss_key_state: None,
        #[cfg(target_os = "android")]
        last_android_tab_sync_at: None,
    })
}

fn detect_local_lan_ipv4() -> Option<String> {
    use std::net::{IpAddr, UdpSocket};
    // UDP connect() queries the OS routing table with zero network packets sent.
    for probe in ["8.8.8.8:80", "1.1.1.1:80", "192.168.1.1:80", "10.0.0.1:80"] {
        if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
            if sock.connect(probe).is_ok() {
                if let Ok(addr) = sock.local_addr() {
                    if let IpAddr::V4(v4) = addr.ip() {
                        if !v4.is_loopback() && !v4.is_link_local() && !v4.is_unspecified() {
                            return Some(v4.to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

fn parse_cli_launch_app_id() -> Option<String> {
    let mut expect_app = false;
    for arg in std::env::args().skip(1) {
        if expect_app {
            let clean = arg.trim();
            if !clean.is_empty() && !clean.starts_with("--") {
                return Some(clean.to_string());
            }
            expect_app = false;
            continue;
        }
        if arg == "--app" {
            expect_app = true;
            continue;
        }
        if let Some(rest) = arg.strip_prefix("--app=") {
            let clean = rest.trim();
            if !clean.is_empty() {
                return Some(clean.to_string());
            }
        }
    }
    None
}

fn parse_cli_launch_url() -> Option<String> {
    let mut skip_next = false;
    for arg in std::env::args().skip(1) {
        if skip_next {
            skip_next = false;
            continue;
        }
        if arg == "--profile" || arg == "--app" {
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
    let cli_launch_app_id = parse_cli_launch_app_id();
    let cli_launch_url = parse_cli_launch_url();
    let active_prof = crate::config::active_profile_id();
    let pipe_forward_arg: Option<String> = if let Some(ref app_id) = cli_launch_app_id {
        Some(format!("__APP__:{}", app_id))
    } else {
        cli_launch_url.clone()
    };
    if os_integration::try_forward_to_running_instance(active_prof, pipe_forward_arg.as_deref()) {
        return Ok(());
    }
    let app_state = Arc::new(Mutex::new(AppState::load()));
    let initial_app_mode = cli_launch_app_id
        .as_deref()
        .and_then(|id| app_state.lock_safe().userdata.find_web_app(id));
    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let event_proxy: EventLoopProxy<UserEvent> = event_loop.create_proxy();
    os_integration::start_single_instance_listener(active_prof, event_proxy.clone());
    let webview_profile_dir = data_dir().join("webview_profile");
    #[cfg(target_os = "windows")]
    {
        let st = app_state.lock_safe();
        webview::sync_windows_doh_local_state(
            &webview_profile_dir,
            &st.boot_doh_mode,
            &st.boot_doh_custom_url,
        );
    }
    let mut web_context = WebContexts::new(WebContext::new(Some(webview_profile_dir)));
    #[cfg(target_os = "windows")]
    let mut devtools_web_context: Option<WebContext> = None;

    let primary_win = spawn_browser_window(
        1,
        cli_launch_url.is_none() && initial_app_mode.is_none(),
        cli_launch_url,
        None,
        false,
        initial_app_mode,
        0,
        &event_loop,
        &mut web_context,
        &app_state,
        &event_proxy,
    )?;

    let startup_exts = {
        let st = app_state.lock_safe();
        if st.boot_chrome_ext_enabled {
            Some(st.chrome_extensions.clone())
        } else {
            None
        }
    };
    if let Some(exts) = startup_exts {
        if let Some(wv) = primary_win.pool.visible_webview() {
            chrome_ext::windows_bridge::sync_all_extensions(wv, exts, event_proxy.clone());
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
                chrome_count,
                has_overlay,
                frame_radius,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.hud_inset = inset;
                    bw.hud_regions_logical = regions;
                    bw.hud_chrome_count = chrome_count;
                    bw.hud_has_overlay = has_overlay;
                    bw.hud_frame_radius = frame_radius;
                    bw.hud_layout_synced = true;
                    bw.recompute_dual_layout();
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, inset, regions, chrome_count, has_overlay, frame_radius);
            }
            Event::UserEvent(UserEvent::SyncSideWebPanel {
                win_id,
                open,
                url,
                x,
                y,
                w,
                h,
                mobile_ua,
                reload,
                nav,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    const SIDE_MOBILE_UA: &str = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
                    let valid = open
                        && w >= 40.0
                        && h >= 40.0
                        && security::is_safe_external_http_url(&url);
                    if !valid {
                        if let Some(ref sp_wv) = bw.side_web_webview {
                            let _ = sp_wv.set_visible(false);
                        }
                        if bw.side_web_bounds.is_some() {
                            bw.side_web_bounds = None;
                            bw.recompute_dual_layout();
                        }
                    } else {
                        let sf = bw.window.scale_factor().max(0.1);
                        let sz = bw.window.inner_size();
                        // Inset via ceil(left/top) + floor(right/bottom) so the native WebView2
                        // and HRGN cutout never bleed over the 1px CSS border of side-panel-drawer.
                        let px = (x * sf)
                            .ceil()
                            .clamp(0.0, (sz.width.saturating_sub(1)) as f64) as i32;
                        let py = (y * sf)
                            .ceil()
                            .clamp(0.0, (sz.height.saturating_sub(1)) as f64) as i32;
                        let px2 = ((x + w) * sf)
                            .floor()
                            .clamp((px + 1) as f64, sz.width as f64) as i32;
                        let py2 = ((y + h) * sf)
                            .floor()
                            .clamp((py + 1) as f64, sz.height as f64) as i32;
                        let pw = (px2 - px).max(1) as u32;
                        let ph = (py2 - py).max(1) as u32;
                        let bounds = webview::ContentBounds {
                            x: px,
                            y: py,
                            width: pw,
                            height: ph,
                        };
                        let mut created = false;
                        if bw.side_web_webview.is_none() {
                            let tab_incog = bw.incognito_window
                                || bw.tab_manager.lock_safe().is_incognito();
                            if let Ok(wv) = webview::build_responsive_companion_webview(
                                &bw.window,
                                &mut web_context.default,
                                win_id,
                                &url,
                                bounds,
                                tab_incog,
                                false,
                                &state_for_event,
                                &event_proxy_for_run,
                            ) {
                                adblock::apply_windows_user_agent(
                                    &wv,
                                    if mobile_ua { Some(SIDE_MOBILE_UA) } else { None },
                                );
                                place_behind_hud(&wv, &bw.hud_webview);
                                bring_hud_to_top(&bw.hud_webview);
                                bw.side_web_webview = Some(wv);
                                bw.side_web_url = url.clone();
                                bw.side_web_mobile_ua = mobile_ua;
                                created = true;
                            }
                        }
                        if let Some(ref sp_wv) = bw.side_web_webview {
                            if !created && bw.side_web_mobile_ua != mobile_ua {
                                bw.side_web_mobile_ua = mobile_ua;
                                adblock::apply_windows_user_agent(
                                    sp_wv,
                                    if mobile_ua { Some(SIDE_MOBILE_UA) } else { None },
                                );
                                let _ = sp_wv.load_url(&url);
                                bw.side_web_url = url.clone();
                            } else if !created && (bw.side_web_url != url || reload) {
                                bw.side_web_url = url.clone();
                                let _ = sp_wv.load_url(&url);
                            }
                            if nav == "back" {
                                let _ = sp_wv.evaluate_script("try{history.back();}catch(_){}");
                            } else if nav == "forward" {
                                let _ = sp_wv.evaluate_script("try{history.forward();}catch(_){}");
                            }
                            let _ = sp_wv.set_visible(true);
                            place_behind_hud(sp_wv, &bw.hud_webview);
                            bring_hud_to_top(&bw.hud_webview);
                            webview::sync_webview_bounds_rect(sp_wv, bounds);
                        }
                        let changed = bw.side_web_bounds != Some(bounds);
                        bw.side_web_bounds = Some(bounds);
                        if changed || created {
                            bw.recompute_dual_layout();
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, open, url, x, y, w, h, mobile_ua, reload, nav);
            }
            Event::UserEvent(UserEvent::HoverLinkUrl { win_id, url }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(url_js) = serde_json::to_string(&url) {
                        let script = format!(
                            "window.__fynexo_set_hover_link__ && window.__fynexo_set_hover_link__({}, {});",
                            url_js, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, url);
            }
            Event::UserEvent(UserEvent::FindInPage {
                win_id,
                query,
                step,
                case_sensitive,
                close,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let active_url = {
                        let tm = bw.tab_manager.lock_safe();
                        tm.tabs
                            .iter()
                            .find(|t| t.id == bw.active_tab_id)
                            .map(|t| t.url.clone())
                            .unwrap_or_default()
                    };
                    if let Some(wv) = bw.pool.active_or_visible_webview(bw.active_tab_id) {
                        if is_internal_url(&active_url) {
                            let q_js = serde_json::to_string(&query)
                                .unwrap_or_else(|_| "\"\"".to_string());
                            let script = format!(
                                r#"(function(){{
var q={q},st={st},cs={cs},cl={cl};
var S=window.__fnx_int_find__||(window.__fnx_int_find__={{r:[],i:-1,q:'',cs:false}});
function clr(){{S.r=[];S.i=-1;S.q='';try{{if(CSS.highlights){{CSS.highlights.delete('fynexo-find');CSS.highlights.delete('fynexo-find-active');}}}}catch(_){{}}}}
function rep(c,t){{try{{window.ipc&&window.ipc.postMessage(JSON.stringify({{type:'HUD_FIND_RESULT',current:c,total:t}}));}}catch(_){{}}}}
if(cl||!q||!document.body){{clr();rep(0,0);return;}}
if(st&&q===S.q&&cs===S.cs&&S.r.length){{
  var ni=((S.i<0?0:S.i)+st+S.r.length)%S.r.length;
  var cand=S.r[ni];
  if(cand&&cand.startContainer&&cand.startContainer.isConnected){{
    S.i=ni;
    try{{if(CSS.highlights)CSS.highlights.set('fynexo-find-active',new Highlight(cand));var rc=cand.getBoundingClientRect();if(rc.top<40||rc.bottom>window.innerHeight-40)window.scrollBy({{top:rc.top-window.innerHeight/3,behavior:'smooth'}});}}catch(_){{}}
    rep(S.i+1,S.r.length);return;
  }}
}}
var pi=S.i;clr();S.q=q;S.cs=cs;
var nd=cs?q:q.toLowerCase();
try{{
  var wk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var n;
  while((n=wk.nextNode())){{
    if(!n.nodeValue)continue;var p=n.parentElement;
    if(!p||/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT)$/i.test(p.tagName))continue;
    var hy=cs?n.nodeValue:n.nodeValue.toLowerCase(),pos=0;
    while((pos=hy.indexOf(nd,pos))!==-1){{
      var rg=document.createRange();rg.setStart(n,pos);rg.setEnd(n,pos+q.length);S.r.push(rg);pos+=q.length;if(S.r.length>=600)break;
    }}
    if(S.r.length>=600)break;
  }}
}}catch(_){{}}
if(!S.r.length){{rep(0,0);return;}}
S.i=st?((pi<0?0:pi)+st+S.r.length)%S.r.length:0;
try{{
  if(CSS.highlights){{CSS.highlights.set('fynexo-find',new Highlight(...S.r));CSS.highlights.set('fynexo-find-active',new Highlight(S.r[S.i]));}}
  var rc=S.r[S.i].getBoundingClientRect();if(rc.top<40||rc.bottom>window.innerHeight-40)window.scrollBy({{top:rc.top-window.innerHeight/3,behavior:'smooth'}});
}}catch(_){{}}
rep(S.i+1,S.r.length);
}})();"#,
                                q = q_js,
                                st = step,
                                cs = if case_sensitive { "true" } else { "false" },
                                cl = if close { "true" } else { "false" },
                            );
                            let _ = wv.evaluate_script(&script);
                        } else if let Ok(pay_json) = serde_json::to_string(&serde_json::json!({
                            "query": query,
                            "step": step,
                            "case_sensitive": case_sensitive,
                            "close": close,
                        })) {
                            let script = format!(
                                "window.__fynexo_content_action__ && window.__fynexo_content_action__(\"hud_find\", {}, {});",
                                pay_json, bridge_tok_js
                            );
                            let _ = wv.evaluate_script(&script);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::FindInPageResult {
                win_id,
                current,
                total,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get(&win_id) {
                    let script = format!(
                        "window.__fynexo_set_find_result__ && window.__fynexo_set_find_result__({{\"current\":{},\"total\":{}}}, {});",
                        current, total, bridge_tok_js
                    );
                    bw.eval_hud(&script);
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, current, total);
            }
            Event::UserEvent(UserEvent::BatchTabsAction {
                win_id,
                ids,
                action,
                group_name,
                group_color,
                group_id,
                folder,
            }) => {
                let (default_url, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.config.homepage.clone(),
                        crate::util::is_zh_lang(&st.config.language),
                    )
                };
                if let Some(bw) = windows.get_mut(&win_id) {
                    match action.as_str() {
                        "close" => {
                            let mut next_nav: Option<(usize, String)> = None;
                            for tid in ids {
                                bw.loading_tabs.remove(&tid);
                                bw.pool.evict_tab(tid);
                                let mut tm = bw.tab_manager.lock_safe();
                                if let Ok(Some(u)) = tm.close_tab(tid, &default_url, true) {
                                    next_nav = Some((tm.active_id, u));
                                }
                            }
                            if let Some((aid, u)) = next_nav {
                                let _ = event_proxy_for_run.send_event(UserEvent::SwitchTab {
                                    win_id,
                                    id: aid,
                                    url: u,
                                });
                            }
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                        "pin" | "unpin" => {
                            let want_pin = action == "pin";
                            let mut tm = bw.tab_manager.lock_safe();
                            for tid in ids {
                                let cur_pin = tm
                                    .tabs
                                    .iter()
                                    .find(|t| t.id == tid)
                                    .map(|t| t.pinned)
                                    .unwrap_or(false);
                                if cur_pin != want_pin {
                                    let _ = tm.toggle_pin_tab(tid);
                                }
                            }
                            drop(tm);
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                        "mute" | "unmute" => {
                            let want_mute = action == "mute";
                            for &tid in &ids {
                                bw.tab_manager.lock_safe().set_tab_muted(tid, want_mute);
                                if let Some(wv) = bw.pool.get_webview(tid) {
                                    set_webview_os_muted(wv, want_mute);
                                }
                            }
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                        "group" => {
                            let mut tm = bw.tab_manager.lock_safe();
                            let target_gid = if let Some(gid) = group_id.filter(|s| !s.is_empty()) {
                                Some(gid)
                            } else if let Some(&first_tid) = ids.first() {
                                let title = group_name.as_deref().unwrap_or(if zh { "分组" } else { "Group" });
                                let color = group_color.as_deref().unwrap_or("blue");
                                tm.create_tab_group(first_tid, title, color)
                            } else {
                                None
                            };
                            if let Some(ref gid) = target_gid {
                                for tid in ids {
                                    let _ = tm.set_tab_group(tid, Some(gid.as_str()));
                                }
                            }
                            drop(tm);
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        }
                        "reload_all" => {
                            let tids: Vec<usize> = if ids.is_empty() {
                                bw.tab_manager.lock_safe().tabs.iter().map(|t| t.id).collect()
                            } else {
                                ids
                            };
                            for tid in tids {
                                if let Some(wv) = bw.pool.get_webview(tid) {
                                    let _ = wv.evaluate_script("try{location.reload();}catch(_){}");
                                }
                            }
                        }
                        "bookmark" | "bookmark_all" => {
                            let items: Vec<(String, String)> = {
                                let tm = bw.tab_manager.lock_safe();
                                tm.tabs
                                    .iter()
                                    .filter(|t| {
                                        (action == "bookmark_all" || ids.contains(&t.id))
                                            && security::is_safe_external_http_url(&t.url)
                                    })
                                    .map(|t| (t.title.clone(), t.url.clone()))
                                    .collect()
                            };
                            let target_folder = folder
                                .as_deref()
                                .map(str::trim)
                                .filter(|s| !s.is_empty())
                                .unwrap_or(if zh { "标签页收藏" } else { "Saved Tabs" });
                            let mut added = 0usize;
                            {
                                let mut st = state_for_event.lock_safe();
                                for (title, url) in &items {
                                    if st
                                        .userdata
                                        .add_bookmark_in_folder(title, url, target_folder, &[])
                                    {
                                        added += 1;
                                    }
                                }
                                if added > 0 {
                                    st.sync_dirty_since = Some(std::time::Instant::now());
                                }
                            }
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                            let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                                format!("已收藏 {} 个标签页到「{}」", added, target_folder)
                            } else {
                                format!("Bookmarked {} tab(s) to \"{}\"", added, target_folder)
                            }));
                        }
                        _ => {}
                    }
                }
            }
            Event::UserEvent(UserEvent::MoveTabToOtherWindow {
                from_win_id,
                tab_id,
            }) => {
                let target_opt = windows.get(&from_win_id).and_then(|from_bw| {
                    let from_incog = from_bw.tab_manager.lock_safe().is_incognito();
                    windows
                        .iter()
                        .find(|(&wid, bw)| {
                            wid != from_win_id
                                && bw.app_mode.is_none()
                                && bw.tab_manager.lock_safe().is_incognito() == from_incog
                        })
                        .map(|(&wid, _)| wid)
                });
                if let Some(to_win_id) = target_opt {
                    let _ = event_proxy_for_run.send_event(UserEvent::MoveTabToWindow {
                        from_win_id,
                        tab_id,
                        to_win_id,
                        insert_frac: None,
                    });
                } else {
                    let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        "没有可合并的其他同类窗口".to_string()
                    } else {
                        "No other matching window to move tab into".to_string()
                    }));
                }
            }
            Event::UserEvent(UserEvent::ShowPageContextMenu {
                win_id,
                tab_id,
                x_phys,
                y_phys,
                target,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get(&win_id) {
                    use windows::Win32::Foundation::POINT;
                    use windows::Win32::Graphics::Gdi::ScreenToClient;
                    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
                    use wry::WebViewExtWindows;

                    let sf = bw.window.scale_factor().max(0.1);
                    let win_sz = bw.window.inner_size();
                    let mut cursor_pt = POINT::default();
                    let got_cursor = unsafe {
                        GetCursorPos(&mut cursor_pt).is_ok()
                            && ScreenToClient(bw.hud_webview.hwnd(), &mut cursor_pt).as_bool()
                            && cursor_pt.x >= 0
                            && cursor_pt.y >= 0
                            && cursor_pt.x <= win_sz.width as i32
                            && cursor_pt.y <= win_sz.height as i32
                    };
                    let (x_logical, y_logical) = if got_cursor {
                        (
                            (cursor_pt.x as f64 / sf).round(),
                            (cursor_pt.y as f64 / sf).round(),
                        )
                    } else {
                        let pane = bw.pane_bounds_for_tab(tab_id);
                        (
                            ((pane.x + x_phys) as f64 / sf).round(),
                            ((pane.y + y_phys) as f64 / sf).round(),
                        )
                    };
                    let mut payload = target;
                    if let Some(obj) = payload.as_object_mut() {
                        obj.insert("tab_id".to_string(), serde_json::json!(tab_id));
                        obj.insert("x".to_string(), serde_json::json!(x_logical));
                        obj.insert("y".to_string(), serde_json::json!(y_logical));
                    }
                    if let Ok(json_str) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_on_page_context_menu__ && window.__fynexo_on_page_context_menu__({}, {});",
                            json_str, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id, x_phys, y_phys, target);
            }
            Event::UserEvent(UserEvent::ContentAction {
                win_id,
                action,
                payload,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if action == "open_find" {
                        #[cfg(target_os = "windows")]
                        {
                            let _ = bw.hud_webview.focus();
                            let script = format!(
                                "window.__fynexo_hud_action__ && window.__fynexo_hud_action__(\"open_find\", {});",
                                bridge_tok_js
                            );
                            bw.eval_hud(&script);
                        }
                    } else if action == "set_modal_scrim" {
                        if let (Ok(act_json), Ok(pay_json)) = (
                            serde_json::to_string(&action),
                            serde_json::to_string(&payload),
                        ) {
                            let script = format!(
                                "window.__fynexo_content_action__ && window.__fynexo_content_action__({}, {}, {});",
                                act_json, pay_json, bridge_tok_js
                            );
                            for wv in bw.pool.all_webviews() {
                                let _ = wv.evaluate_script(&script);
                            }
                        }
                    } else if action == "set_split_drop_zone" {
                        let target_tid = payload
                            .get("target_tab_id")
                            .and_then(|v| v.as_u64())
                            .map(|n| n as usize)
                            .unwrap_or(0);
                        let clear_js = format!(
                            "window.__fynexo_content_action__ && window.__fynexo_content_action__(\"set_split_drop_zone\", {{\"active\":false}}, {});",
                            bridge_tok_js
                        );
                        if target_tid == 0 {
                            for wv in bw.pool.all_webviews() {
                                let _ = wv.evaluate_script(&clear_js);
                            }
                        } else {
                            let show_js = serde_json::to_string(&serde_json::json!({
                                "active": true,
                                "side": payload.get("side").and_then(|v| v.as_str()).unwrap_or("right"),
                                "label": payload.get("label").and_then(|v| v.as_str()).unwrap_or(""),
                                "accent": payload.get("accent").and_then(|v| v.as_str()).unwrap_or("#5e6ad2"),
                            }))
                            .ok()
                            .map(|p| {
                                format!(
                                    "window.__fynexo_content_action__ && window.__fynexo_content_action__(\"set_split_drop_zone\", {}, {});",
                                    p, bridge_tok_js
                                )
                            });
                            let mut vis_ids: Vec<usize> = Vec::with_capacity(4);
                            if let Some(vid) = bw.pool.visible_id() {
                                vis_ids.push(vid);
                            }
                            for &eid in bw.pool.extra_visible_ids() {
                                if !vis_ids.contains(&eid) {
                                    vis_ids.push(eid);
                                }
                            }
                            for tid in vis_ids {
                                if let Some(wv) = bw.pool.get_webview(tid) {
                                    if tid == target_tid {
                                        if let Some(ref js) = show_js {
                                            let _ = wv.evaluate_script(js);
                                        }
                                    } else {
                                        let _ = wv.evaluate_script(&clear_js);
                                    }
                                }
                            }
                        }
                    } else {
                    let target_tid = payload
                        .get("tab_id")
                        .and_then(|v| v.as_u64())
                        .map(|n| n as usize)
                        .filter(|&tid| tid > 0);
                    let wv_opt = target_tid
                        .and_then(|tid| bw.pool.get_webview(tid))
                        .or_else(|| bw.pool.active_or_visible_webview(bw.active_tab_id));
                    if let Some(wv) = wv_opt {
                        if action == "focus_content" {
                            let _ = wv.focus();
                        } else if action == "edit_cut" {
                            let _ = wv.focus();
                            let _ = wv.evaluate_script("try{document.execCommand('cut');}catch(_){}");
                        } else if action == "edit_copy" {
                            let _ = wv.focus();
                            let _ = wv.evaluate_script("try{document.execCommand('copy');}catch(_){}");
                        } else if action == "edit_select_all" {
                            let _ = wv.focus();
                            let _ = wv.evaluate_script("try{document.execCommand('selectAll');}catch(_){}");
                        } else if action == "edit_paste" {
                            let _ = wv.focus();
                            let text_opt = payload.get("text").and_then(|v| v.as_str());
                            let txt_js = match text_opt {
                                Some(s) => serde_json::to_string(s).unwrap_or_else(|_| "\"\"".to_string()),
                                None => "null".to_string(),
                            };
                            let script = format!(
                                "(function(t){{try{{var el=document.activeElement;while(el&&el.shadowRoot&&el.shadowRoot.activeElement)el=el.shadowRoot.activeElement;if(t===null){{document.execCommand('paste');return;}}if(el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA')&&!el.readOnly&&!el.disabled){{try{{if(typeof el.selectionStart==='number'){{var s=el.selectionStart,e=el.selectionEnd||s;el.setRangeText(t,s,e,'end');el.dispatchEvent(new Event('input',{{bubbles:true}}));el.dispatchEvent(new Event('change',{{bubbles:true}}));return;}}}}catch(_){{}}}}if(document.execCommand('insertText',false,t))return;document.execCommand('paste');}}catch(_){{}}}})({});",
                                txt_js
                            );
                            let _ = wv.evaluate_script(&script);
                        } else if action == "print_page" {
                            let _ = wv.focus();
                            let _ = wv.evaluate_script("try{window.print();}catch(_){}");
                        } else {
                            if matches!(
                                action.as_str(),
                                "open_find" | "start_element_picker" | "toggle_dev_drawer" | "toggle_dev_ruler"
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
            }
            Event::UserEvent(UserEvent::HudAction { win_id, action }) => {
                if let Some(bw) = windows.get(&win_id) {
                    #[cfg(target_os = "windows")]
                    if matches!(
                        action.as_str(),
                        "open_omnibox"
                            | "open_command_palette"
                            | "toggle_side_panel"
                            | "open_find"
                            | "open_tab_search"
                            | "open_history"
                            | "open_bookmarks"
                            | "open_downloads"
                            | "toggle_downloads"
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
                        bw.eval_hud(&script);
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
                            bw.eval_hud(&script);
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id, meta);
            }
            Event::UserEvent(UserEvent::NewWindow {
                url,
                incognito,
                container,
            }) => {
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
                            container,
                            incognito,
                            None,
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
                let _ = (url, incognito, container, event_loop_target, &mut next_win_id);
            }
            Event::UserEvent(UserEvent::ListOtherWindows { win_id }) => {
                let source_incog = windows
                    .get(&win_id)
                    .map(|bw| bw.tab_manager.lock_safe().is_incognito())
                    .unwrap_or(false);
                let mut list: Vec<serde_json::Value> = windows
                    .iter()
                    .filter(|(&wid, bw)| {
                        wid != win_id
                            && bw.app_mode.is_none()
                            && bw.tab_manager.lock_safe().is_incognito() == source_incog
                    })
                    .map(|(&wid, bw)| {
                        let tm = bw.tab_manager.lock_safe();
                        let active_title = tm
                            .tabs
                            .iter()
                            .find(|t| t.id == tm.active_id)
                            .map(|t| {
                                if t.title.trim().is_empty() {
                                    t.url.clone()
                                } else {
                                    t.title.clone()
                                }
                            })
                            .unwrap_or_default();
                        serde_json::json!({
                            "id": wid,
                            "tab_count": tm.tabs.len(),
                            "active_title": active_title,
                            "incognito": tm.is_incognito(),
                        })
                    })
                    .collect();
                list.sort_by_key(|v| v["id"].as_u64().unwrap_or(0));
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(json) = serde_json::to_string(&list) {
                        let script = format!(
                            "window.__fynexo_on_windows_list__ && window.__fynexo_on_windows_list__({}, {});",
                            json, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::DetachOrMoveTab {
                from_win_id,
                tab_id,
                allow_cross_window,
            }) => {
                #[cfg(not(any(target_os = "android", target_os = "ios")))]
                {
                    let Some(from_bw) = windows.get(&from_win_id) else {
                        return;
                    };
                    let (tab_url, tab_incog, tab_container, tab_count, win_incog) = {
                        let tm = from_bw.tab_manager.lock_safe();
                        let url = tm.url_and_scroll_for(tab_id).0;
                        let c = tm.tab_container(tab_id);
                        (
                            url,
                            tm.is_incognito() || tm.is_tab_private_ephemeral(tab_id),
                            if c.is_empty() { None } else { Some(c) },
                            tm.tabs.len(),
                            tm.is_incognito(),
                        )
                    };
                    if tab_url.is_empty() {
                        return;
                    }

                    // If dragged out of the window, check if the cursor landed on another
                    // Fynexo window of the same incognito mode (if so, move & optionally close source).
                    let mut drop_target_win: Option<(usize, Option<f64>)> = None;
                    if allow_cross_window && windows.len() > 1 {
                        #[cfg(target_os = "windows")]
                        {
                            use tao::platform::windows::WindowExtWindows;
                            use windows::Win32::Foundation::{HWND, POINT, RECT};
                            use windows::Win32::UI::WindowsAndMessaging::{
                                GetAncestor, GetCursorPos, GetWindowRect, IsIconic,
                                IsWindowVisible, WindowFromPoint, GA_ROOT,
                            };
                            let mut pt = POINT::default();
                            if unsafe { GetCursorPos(&mut pt) }.is_ok() {
                                // Prefer the exact topmost visible root window directly under cursor
                                // so dragging onto a non-Fynexo window covering another Fynexo window
                                // detaches normally instead of dropping into the occluded window.
                                let top_root = unsafe {
                                    let under = WindowFromPoint(pt);
                                    if !under.0.is_null() {
                                        GetAncestor(under, GA_ROOT)
                                    } else {
                                        HWND(core::ptr::null_mut())
                                    }
                                };
                                for (&cand_wid, cand_bw) in windows.iter() {
                                    if cand_wid == from_win_id {
                                        continue;
                                    }
                                    if cand_bw.tab_manager.lock_safe().is_incognito() != win_incog {
                                        continue;
                                    }
                                    let hwnd = HWND(cand_bw.window.hwnd() as *mut core::ffi::c_void);
                                    if !top_root.0.is_null() && top_root != hwnd {
                                        continue;
                                    }
                                    let visible = unsafe { IsWindowVisible(hwnd).as_bool() };
                                    let iconic = unsafe { IsIconic(hwnd).as_bool() };
                                    if !visible || iconic {
                                        continue;
                                    }
                                    let mut rect = RECT::default();
                                    if unsafe { GetWindowRect(hwnd, &mut rect) }.is_ok()
                                        && pt.x >= rect.left
                                        && pt.x <= rect.right
                                        && pt.y >= rect.top
                                        && pt.y <= rect.bottom
                                    {
                                        let w = (rect.right - rect.left).max(1) as f64;
                                        let sf = cand_bw.window.scale_factor().max(0.1);
                                        let top_bar_px = (cand_bw.hud_inset.top.max(48.0) * sf).round() as i32;
                                        let insert_frac = if pt.y <= rect.top + top_bar_px + 24 {
                                            Some(((pt.x - rect.left) as f64 / w).clamp(0.0, 1.0))
                                        } else {
                                            None
                                        };
                                        drop_target_win = Some((cand_wid, insert_frac));
                                        break;
                                    }
                                }
                            }
                        }
                    }

                    if let Some((to_win_id, insert_frac)) = drop_target_win {
                        let _ = event_proxy_for_run.send_event(UserEvent::MoveTabToWindow {
                            from_win_id,
                            tab_id,
                            to_win_id,
                            insert_frac,
                        });
                        return;
                    }

                    // Dropped on empty desktop (or triggered via context menu "Detach to New Window")
                    if tab_count <= 1 {
                        if !allow_cross_window {
                            let _ = event_proxy_for_run.send_event(UserEvent::NewWindow {
                                url: Some(tab_url),
                                incognito: tab_incog,
                                container: tab_container,
                            });
                        }
                        return;
                    }

                    let default_url = state_for_event.lock_safe().config.homepage.clone();
                    if let Some(from_bw) = windows.get_mut(&from_win_id) {
                        from_bw.loading_tabs.remove(&tab_id);
                        #[cfg(target_os = "windows")]
                        if let Some(tree) = from_bw.split_tree.take() {
                            if let Some(next_tree) = tree.remove_tab(tab_id).filter(|t| t.leaf_count() >= 2) {
                                from_bw.split_tree = Some(next_tree);
                            } else {
                                from_bw.pool.hide_extra_visible_tabs();
                            }
                            from_bw.recompute_dual_layout();
                            from_bw.sync_split_hud_state(&bridge_tok_js);
                        }
                        let outcome = from_bw
                            .tab_manager
                            .lock_safe()
                            .close_tab(tab_id, &default_url, true);
                        from_bw.pool.evict_tab(tab_id);
                        if let Ok(Some(next_url)) = outcome {
                            let next_id = from_bw.tab_manager.lock_safe().active_id;
                            if next_id != tab_id {
                                perform_switch_tab(
                                    from_bw,
                                    next_id,
                                    &next_url,
                                    &mut web_context,
                                    &state_for_event,
                                    &reveal_scheduler,
                                    &bridge_tok_js,
                                );
                            }
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(from_win_id));
                    }
                    let _ = event_proxy_for_run.send_event(UserEvent::NewWindow {
                        url: Some(tab_url),
                        incognito: tab_incog,
                        container: tab_container,
                    });
                }
                #[cfg(any(target_os = "android", target_os = "ios"))]
                let _ = (from_win_id, tab_id, allow_cross_window);
            }
            Event::UserEvent(UserEvent::MoveTabToWindow {
                from_win_id,
                tab_id,
                to_win_id,
                insert_frac,
            }) => {
                let same_incog = windows
                    .get(&from_win_id)
                    .zip(windows.get(&to_win_id))
                    .map(|(a, b)| {
                        a.tab_manager.lock_safe().is_incognito()
                            == b.tab_manager.lock_safe().is_incognito()
                    })
                    .unwrap_or(false);
                if from_win_id != to_win_id && same_incog {
                    let (
                        tab_url,
                        tab_title,
                        tab_pinned,
                        tab_muted,
                        tab_private,
                        tab_bg_play,
                        tab_container,
                        from_last_tab,
                        default_url,
                        zh,
                    ) = {
                        let st = state_for_event.lock_safe();
                        let def_url = st.config.homepage.clone();
                        let zh = crate::i18n::is_zh_locale(&st.config.language);
                        drop(st);
                        let bw = windows.get(&from_win_id).unwrap();
                        let tm = bw.tab_manager.lock_safe();
                        let found = tm.tabs.iter().find(|t| t.id == tab_id);
                        (
                            found.map(|t| t.url.clone()).unwrap_or_default(),
                            found.map(|t| t.title.clone()).unwrap_or_default(),
                            found.map(|t| t.pinned).unwrap_or(false),
                            found.map(|t| t.muted).unwrap_or(false),
                            found.map(|t| t.private_ephemeral).unwrap_or(false),
                            found.map(|t| t.background_play).unwrap_or(false),
                            tm.tab_container(tab_id),
                            tm.tabs.len() <= 1,
                            def_url,
                            zh,
                        )
                    };
                    if !tab_url.is_empty() {
                        let (new_id, nav_url) = {
                            let target_bw = windows.get(&to_win_id).unwrap();
                            let mut tm = target_bw.tab_manager.lock_safe();
                            let (nid, nurl) = tm.new_tab_with_options(&tab_url, true, tab_private);
                            if !tab_container.is_empty() {
                                tm.set_tab_container(nid, &tab_container);
                            }
                            if !tab_title.trim().is_empty() {
                                tm.update_tab_info_with_ephemeral(
                                    nid,
                                    Some(&tab_title),
                                    None,
                                    tab_private,
                                );
                            }
                            if tab_pinned {
                                tm.toggle_pin_tab(nid);
                            }
                            if tab_muted {
                                tm.toggle_mute_tab(nid);
                            }
                            if tab_bg_play {
                                tm.toggle_background_play(nid);
                            }
                            if let Some(frac) = insert_frac {
                                let pinned_count = tm.tabs.iter().filter(|t| t.pinned).count();
                                let regular_count = tm.tabs.len().saturating_sub(pinned_count);
                                if !tab_pinned && regular_count > 1 {
                                    let rel = ((frac * (regular_count as f64)).floor() as usize)
                                        .min(regular_count.saturating_sub(1));
                                    tm.move_tab_to_index(nid, pinned_count + rel);
                                }
                            }
                            (nid, nurl)
                        };
                        if let Some(target_bw) = windows.get_mut(&to_win_id) {
                            perform_switch_tab(
                                target_bw,
                                new_id,
                                &nav_url,
                                &mut web_context,
                                &state_for_event,
                                &reveal_scheduler,
                                &bridge_tok_js,
                            );
                            if tab_muted {
                                if let Some(wv) = target_bw.pool.get_webview(new_id) {
                                    set_webview_os_muted(wv, true);
                                }
                            }
                            #[cfg(not(any(target_os = "android", target_os = "ios")))]
                            target_bw.window.set_focus();
                            focused_win_id = to_win_id;
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(to_win_id));

                        let should_close_from = from_last_tab && windows.len() > 1;
                        if let Some(from_bw) = windows.get_mut(&from_win_id) {
                            from_bw.loading_tabs.remove(&tab_id);
                            #[cfg(target_os = "windows")]
                            if from_bw.split_tree.as_ref().is_some_and(|t| t.contains(tab_id)) {
                                if let Some(tree) = from_bw.split_tree.take() {
                                    if let Some(next_tree) =
                                        tree.remove_tab(tab_id).filter(|t| t.leaf_count() >= 2)
                                    {
                                        from_bw.split_tree = Some(next_tree);
                                    } else {
                                        from_bw.pool.hide_extra_visible_tabs();
                                    }
                                }
                                from_bw.recompute_dual_layout();
                                from_bw.sync_split_hud_state(&bridge_tok_js);
                            }
                            let outcome = from_bw
                                .tab_manager
                                .lock_safe()
                                .remove_tab_without_history(tab_id, &default_url);
                            from_bw.pool.evict_tab(tab_id);
                            if !should_close_from {
                                if let Ok(Some(next_url)) = outcome {
                                    let next_id = from_bw.tab_manager.lock_safe().active_id;
                                    perform_switch_tab(
                                        from_bw,
                                        next_id,
                                        &next_url,
                                        &mut web_context,
                                        &state_for_event,
                                        &reveal_scheduler,
                                        &bridge_tok_js,
                                    );
                                }
                                let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(from_win_id));
                            }
                        }
                        if should_close_from {
                            close_browser_window(
                                from_win_id,
                                &mut windows,
                                &mut win_by_tao_id,
                                &mut focused_win_id,
                                control_flow,
                            );
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                            format!("已将标签页移至窗口 #{}", to_win_id)
                        } else {
                            format!("Moved tab to Window #{}", to_win_id)
                        }));
                    }
                }
            }
            Event::UserEvent(UserEvent::SleepTab { win_id, tab_id }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    #[cfg(target_os = "windows")]
                    let is_split = bw.is_tab_in_active_split(tab_id);
                    #[cfg(not(target_os = "windows"))]
                    let is_split = false;
                    let is_visible_or_pending = bw.pool.visible_id() == Some(tab_id)
                        || bw.pool.pending_reveal_id() == Some(tab_id);
                    if bw.active_tab_id != tab_id && !is_split && !is_visible_or_pending {
                        let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                        bw.loading_tabs.remove(&tab_id);
                        let existed = bw.pool.evict_tab(tab_id);
                        let live_ids = bw.pool.live_ids();
                        {
                            let mut tm = bw.tab_manager.lock_safe();
                            if let Some(t) = tm.tabs.iter_mut().find(|t| t.id == tab_id) {
                                t.background_play = false;
                            }
                            tm.sync_suspended_flags(&live_ids);
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        let _ = event_proxy_for_run.send_event(UserEvent::RequestResourceUsage(win_id));
                        if existed {
                            let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                                "已休眠该标签页以释放内存".to_string()
                            } else {
                                "Tab put to sleep to free RAM".to_string()
                            }));
                        }
                    }
                }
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
                        #[cfg(target_os = "windows")]
                        if bw.responsive.active && bw.responsive.dual_view {
                            bw.sync_responsive_companion(
                                &mut web_context,
                                &state_for_event,
                                &event_proxy_for_run,
                            );
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SwitchTab { win_id, id, url }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    #[cfg(target_os = "windows")]
                    {
                        let prev_id = bw.active_tab_id;
                        if prev_id != 0 && prev_id != id {
                            if let Some(prev_wv) = bw.pool.get_webview(prev_id) {
                                site_data::capture_tab_preview_jpeg(
                                    prev_wv,
                                    win_id,
                                    prev_id,
                                    event_proxy_for_run.clone(),
                                );
                            }
                        }
                    }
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
                        bw.split_tree = None;
                        bw.devtools_attached_tab = 0;
                        bw.devtools_loaded_url.clear();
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
                    let is_visible_split = bw.is_tab_in_active_split(id);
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
                        if let Some(prev_tree) = snap.prev_split_tree {
                            let valid_tree = {
                                let tm = bw.tab_manager.lock_safe();
                                prev_tree.prune_to_valid(&|id| tm.tabs.iter().any(|t| t.id == id))
                            };
                            if let Some(tree) = valid_tree.filter(|t| t.leaf_count() >= 2) {
                                bw.split_tree = Some(tree);
                                ensure_split_tabs_live(
                                    bw,
                                    &mut web_context,
                                    &state_for_event,
                                    &reveal_scheduler,
                                );
                                bw.recompute_dual_layout();
                                bw.sync_split_hud_state(&bridge_tok_js);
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
                        let prev_split_tree = bw.split_tree.take();
                        #[cfg(target_os = "windows")]
                        if prev_split_tree.is_some() {
                            bw.pool.hide_extra_visible_tabs();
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
                            #[cfg(target_os = "windows")]
                            prev_split_tree,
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
                                bw.eval_hud(&script);
                                bw.sync_split_hud_state(&bridge_tok_js);
                                bw.sync_devtools_hud_state(&bridge_tok_js);
                                bw.sync_responsive_hud_state(&bridge_tok_js);
                                bw.sync_app_mode_hud_state(&bridge_tok_js);
                                bw.sync_window_pin_hud_state(&bridge_tok_js);
                                bw.sync_link_peek_hud_state(&bridge_tok_js);
                                bw.sync_auto_reload_hud_state(&bridge_tok_js);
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
                                    if bw.responsive.active {
                                        let (_, eff_scale, _) = bw.responsive_viewport_metrics(
                                            bw.devtools_layout_metrics().0,
                                        );
                                        bw.sync_responsive_cdp(eff_scale, true);
                                        if bw.responsive.dual_view {
                                            bw.sync_responsive_companion(
                                                &mut web_context,
                                                &state_for_event,
                                                &event_proxy_for_run,
                                            );
                                        }
                                    }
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
                                bw.eval_hud(&script);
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
                            bw.window.set_background_color(Some(tab_bg));
                            for wv in bw.pool.all_webviews() {
                                crate::adblock::apply_windows_color_scheme(wv, sync_prefer_dark);
                                let _ = wv.set_background_color(tab_bg);
                            }
                            if let Some(ref dt_wv) = bw.devtools_webview {
                                crate::adblock::apply_windows_color_scheme(dt_wv, sync_prefer_dark);
                                let _ = dt_wv.set_background_color(tab_bg);
                            }
                            if let Some(ref comp_wv) = bw.responsive_companion_webview {
                                crate::adblock::apply_windows_color_scheme(comp_wv, sync_prefer_dark);
                                let _ = comp_wv.set_background_color(tab_bg);
                            }
                            if let Some(ref peek_wv) = bw.peek_webview {
                                crate::adblock::apply_windows_color_scheme(peek_wv, sync_prefer_dark);
                                let _ = peek_wv.set_background_color(tab_bg);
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
                    bw.tab_previews
                        .retain(|tid, _| current_tabs.iter().any(|t| t.id == *tid));
                    let closed_auto_ids: Vec<usize> = bw
                        .auto_reload_tabs
                        .keys()
                        .copied()
                        .filter(|tid| !current_tabs.iter().any(|t| t.id == *tid))
                        .collect();
                    if !closed_auto_ids.is_empty() {
                        for tid in closed_auto_ids {
                            bw.auto_reload_tabs.remove(&tid);
                            reveal_scheduler.cancel_auto_reload(win_id, tid);
                        }
                        #[cfg(target_os = "windows")]
                        bw.sync_auto_reload_hud_state(&bridge_tok_js);
                    }
                    #[cfg(target_os = "windows")]
                    if let Some(tree) = bw.split_tree.take() {
                        let prev_len = tree.leaf_count();
                        let pruned = tree
                            .prune_to_valid(&|id| current_tabs.iter().any(|t| t.id == id))
                            .filter(|t| t.leaf_count() >= 2);
                        let next_len = pruned.as_ref().map(|t| t.leaf_count()).unwrap_or(0);
                        bw.split_tree = pruned;
                        if next_len != prev_len {
                            if bw.split_tree.is_none() {
                                bw.pool.hide_extra_visible_tabs();
                            }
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
                            if let Some(h) = adblock::extract_host(&url) {
                                let norm_h = h.to_ascii_lowercase();
                                adblock::clear_blocked_hosts_for_page(&norm_h);
                                let _ = event_proxy_for_run.send_event(
                                    UserEvent::PageBlockedHostsResult {
                                        win_id,
                                        host: norm_h,
                                        items: Vec::new(),
                                    },
                                );
                            }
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
                    #[cfg(target_os = "windows")]
                    if tab_id == bw.active_tab_id && bw.responsive.active && bw.responsive.dual_view {
                        bw.sync_responsive_companion(
                            &mut web_context,
                            &state_for_event,
                            &event_proxy_for_run,
                        );
                    }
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
            Event::UserEvent(UserEvent::DownloadSaveDialogFinished {
                dialog_id,
                chosen_path,
            }) => {
                downloads::handle_download_save_dialog_finished(
                    dialog_id,
                    chosen_path,
                    event_proxy_for_run.clone(),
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
                    let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                    if let Some(explicit_id) = tab_id {
                        if bw.split_tree.as_ref().is_some_and(|t| t.contains(explicit_id)) {
                            if let Some(tree) = bw.split_tree.take() {
                                if let Some(next) =
                                    tree.remove_tab(explicit_id).filter(|t| t.leaf_count() >= 2)
                                {
                                    bw.split_tree = Some(next);
                                } else {
                                    bw.pool.hide_extra_visible_tabs();
                                }
                            }
                            bw.recompute_dual_layout();
                            bw.sync_split_hud_state(&bridge_tok_js);
                            let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                        } else if explicit_id != bw.active_tab_id {
                            let mut changed = false;
                            if let Some(ref mut tree) = bw.split_tree {
                                if tree.contains(bw.active_tab_id) {
                                    if tree.leaf_count() >= split_tree::MAX_SPLIT_PANES {
                                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(
                                            if zh {
                                                "分屏最多支持同时显示 4 个页面".to_string()
                                            } else {
                                                "Split view supports up to 4 panes".to_string()
                                            },
                                        ));
                                    } else {
                                        changed = tree.add_tab_auto(explicit_id, &mut bw.split_next_id);
                                    }
                                } else {
                                    bw.split_tree = Some(split_tree::SplitNode::pair(
                                        bw.active_tab_id,
                                        explicit_id,
                                        split_tree::SplitAxis::Horizontal,
                                        &mut bw.split_next_id,
                                    ));
                                    changed = true;
                                }
                            } else {
                                bw.split_tree = Some(split_tree::SplitNode::pair(
                                    bw.active_tab_id,
                                    explicit_id,
                                    split_tree::SplitAxis::Horizontal,
                                    &mut bw.split_next_id,
                                ));
                                changed = true;
                            }
                            if changed && bw.split_tree.is_some() {
                                ensure_split_tabs_live(
                                    bw,
                                    &mut web_context,
                                    &state_for_event,
                                    &reveal_scheduler,
                                );
                                if bw.responsive.active {
                                    bw.responsive.active = false;
                                    bw.responsive_companion_webview = None;
                                    bw.responsive_companion_url.clear();
                                    bw.last_companion_emulated_sig = None;
                                    bw.sync_responsive_hud_state(&bridge_tok_js);
                                }
                                bw.close_link_peek(&bridge_tok_js);
                                bw.recompute_dual_layout();
                                bw.sync_split_hud_state(&bridge_tok_js);
                                let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                            }
                        }
                    } else if bw.has_active_split() {
                        bw.split_tree = None;
                        bw.pool.hide_extra_visible_tabs();
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                    } else {
                        let target_sid = {
                            let tm = bw.tab_manager.lock_safe();
                            tm.tabs
                                .iter()
                                .find(|t| t.id != bw.active_tab_id)
                                .map(|t| t.id)
                        }
                        .unwrap_or_else(|| {
                            let hp = state_for_event.lock_safe().config.homepage.clone();
                            bw.tab_manager.lock_safe().new_tab_with_focus(&hp, false).0
                        });
                        bw.split_tree = Some(split_tree::SplitNode::pair(
                            bw.active_tab_id,
                            target_sid,
                            split_tree::SplitAxis::Horizontal,
                            &mut bw.split_next_id,
                        ));
                        ensure_split_tabs_live(
                            bw,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                        );
                        if bw.responsive.active {
                            bw.responsive.active = false;
                            bw.responsive_companion_webview = None;
                            bw.responsive_companion_url.clear();
                            bw.last_companion_emulated_sig = None;
                            bw.sync_responsive_hud_state(&bridge_tok_js);
                        }
                        bw.close_link_peek(&bridge_tok_js);
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id);
            }
            Event::UserEvent(UserEvent::SplitDropTab {
                win_id,
                source_tab_id,
                target_tab_id,
                side,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if source_tab_id == target_tab_id {
                        return;
                    }
                    let (src_exists, tgt_exists, src_url) = {
                        let tm = bw.tab_manager.lock_safe();
                        let s = tm.tabs.iter().find(|t| t.id == source_tab_id);
                        let t = tm.tabs.iter().any(|t| t.id == target_tab_id);
                        (s.is_some(), t, s.map(|x| x.url.clone()).unwrap_or_default())
                    };
                    if !src_exists || !tgt_exists {
                        return;
                    }
                    let zh = crate::i18n::is_zh_locale(&state_for_event.lock_safe().config.language);
                    let side_str = side.as_str();
                    let make_pair = |next_id: &mut u32| -> split_tree::SplitNode {
                        let (axis, place_first) = match side_str {
                            "left" => (split_tree::SplitAxis::Horizontal, true),
                            "top" => (split_tree::SplitAxis::Vertical, true),
                            "bottom" => (split_tree::SplitAxis::Vertical, false),
                            _ => (split_tree::SplitAxis::Horizontal, false),
                        };
                        if place_first {
                            split_tree::SplitNode::pair(source_tab_id, target_tab_id, axis, next_id)
                        } else {
                            split_tree::SplitNode::pair(target_tab_id, source_tab_id, axis, next_id)
                        }
                    };

                    if let Some(existing) = bw.split_tree.take() {
                        if existing.contains(target_tab_id) {
                            let already_in = existing.contains(source_tab_id);
                            if !already_in && existing.leaf_count() >= split_tree::MAX_SPLIT_PANES {
                                bw.split_tree = Some(existing);
                                let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                                    "分屏最多支持同时显示 4 个页面".to_string()
                                } else {
                                    "Split view supports up to 4 panes".to_string()
                                }));
                                return;
                            }
                            let mut base = if already_in {
                                existing.remove_tab(source_tab_id).unwrap_or(split_tree::SplitNode::Leaf {
                                    tab_id: target_tab_id,
                                })
                            } else {
                                existing
                            };
                            if !base.split_leaf(
                                target_tab_id,
                                source_tab_id,
                                side_str,
                                &mut bw.split_next_id,
                            ) {
                                base = make_pair(&mut bw.split_next_id);
                            }
                            bw.split_tree = Some(base);
                        } else {
                            bw.split_tree = Some(make_pair(&mut bw.split_next_id));
                        }
                    } else {
                        bw.split_tree = Some(make_pair(&mut bw.split_next_id));
                    }

                    if bw.responsive.active {
                        bw.responsive.active = false;
                        bw.responsive_companion_webview = None;
                        bw.responsive_companion_url.clear();
                        bw.last_companion_emulated_sig = None;
                        bw.sync_responsive_hud_state(&bridge_tok_js);
                    }
                    bw.close_link_peek(&bridge_tok_js);

                    ensure_split_tabs_live(
                        bw,
                        &mut web_context,
                        &state_for_event,
                        &reveal_scheduler,
                    );
                    if bw.active_tab_id != source_tab_id {
                        let _ = bw.tab_manager.lock_safe().switch_tab(source_tab_id);
                        perform_switch_tab(
                            bw,
                            source_tab_id,
                            &src_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                    }
                    bw.recompute_dual_layout();
                    bw.sync_split_hud_state(&bridge_tok_js);
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, source_tab_id, target_tab_id, side);
            }
            Event::UserEvent(UserEvent::RemoveSplitTab { win_id, tab_id }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.split_tree.as_ref().is_some_and(|t| t.contains(tab_id)) {
                        if let Some(tree) = bw.split_tree.take() {
                            if let Some(next) =
                                tree.remove_tab(tab_id).filter(|t| t.leaf_count() >= 2)
                            {
                                bw.split_tree = Some(next);
                            } else {
                                bw.pool.hide_extra_visible_tabs();
                            }
                        }
                        bw.recompute_dual_layout();
                        bw.sync_split_hud_state(&bridge_tok_js);
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, tab_id);
            }
            Event::UserEvent(UserEvent::SetSplitRatio {
                win_id,
                node_id,
                ratio,
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if let Some(ref mut tree) = bw.split_tree {
                        let updated = match node_id {
                            Some(nid) => tree.set_ratio(nid, ratio),
                            None => tree.set_root_ratio(ratio),
                        };
                        if updated {
                            let layout = bw.split_pane_layout();
                            bw.pool.resize_split_panes(&layout);
                            bw.sync_split_hud_state(&bridge_tok_js);
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, node_id, ratio);
            }
            Event::UserEvent(UserEvent::SwapSplitPanes(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if let Some(ref mut tree) = bw.split_tree {
                        if tree.leaf_count() >= 2 {
                            tree.rotate_leaves();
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
                    if bw.split_tree.is_some() {
                        bw.split_tree = None;
                        bw.pool.hide_extra_visible_tabs();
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
                decrypted_vault,
            }) => {
                let mut follow_up_push: Option<(
                    sync::SyncTargetConfig,
                    sync::CloudSyncBundle,
                    Option<(crate::config::PasswordVault, String)>,
                    bool,
                )> = None;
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
                            if !bundle.notes.is_empty() {
                                st.userdata.merge_notes(&bundle.notes);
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

                            // End-to-end encrypted cloud password vault merge (already decrypted off the UI thread)
                            if let Some(vault_res) = decrypted_vault {
                                if st.config.sync_vault {
                                    match vault_res {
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
                            } else if let Some(enc_blob) = bundle.encrypted_vault {
                                // Fallback (e.g. Android callback): decrypt off the UI thread if not pre-decrypted.
                                if st.config.sync_vault
                                    && !st.config.sync_vault_passphrase.trim().is_empty()
                                {
                                    let pass = st.config.sync_vault_passphrase.clone();
                                    let st_bg = Arc::clone(&state_for_event);
                                    let proxy_bg = event_proxy_for_run.clone();
                                    std::thread::spawn(move || {
                                        match crate::config::PasswordVault::decrypt_from_cloud(
                                            &enc_blob, &pass,
                                        ) {
                                            Ok(remote_vault) => {
                                                let _ = st_bg.lock_safe().vault.merge_from(&remote_vault);
                                                let _ = proxy_bg.send_event(UserEvent::SyncConfig);
                                            }
                                            Err(_) => {
                                                let _ = proxy_bg.send_event(UserEvent::Toast(if zh {
                                                    "云端密码库解密失败：请检查「密码库同步主密码」是否与其他设备一致".to_string()
                                                } else {
                                                    "Cloud vault decrypt failed: check that your E2EE sync passphrase matches other devices".to_string()
                                                }));
                                            }
                                        }
                                    });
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
                                let merged_bundle = sync::CloudSyncBundle::build_plain(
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
                                    sync::vault_encryption_snapshot(&st.config, &st.vault);
                                follow_up_push = Some((sc, merged_bundle, vault_enc, zh));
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
                if let Some((sc, b, vault_enc, zh)) = follow_up_push {
                    sync::spawn_cloud_sync_push_with_vault(
                        sc,
                        b,
                        vault_enc,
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
            Event::UserEvent(UserEvent::AutofillProfileMatches { win_id, profiles }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(p_json) = serde_json::to_string(&profiles) {
                        let script = format!(
                            "window.__fynexo_autofill_profiles__ && window.__fynexo_autofill_profiles__({}, {});",
                            p_json, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
                }
            }
            Event::UserEvent(UserEvent::AutofillProfileActiveTab { win_id, profile }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Some(wv) = bw.pool.get_webview(bw.active_tab_id) {
                        if let Ok(p_json) = serde_json::to_string(&profile) {
                            let script = format!(
                                "window.__fynexo_content_action__ && window.__fynexo_content_action__('autofill_profile', {}, {});",
                                p_json, bridge_tok_js
                            );
                            let _ = wv.evaluate_script(&script);
                        }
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
                let target_wid = windows
                    .get(&focused_win_id)
                    .filter(|bw| bw.app_mode.is_none())
                    .map(|_| focused_win_id)
                    .or_else(|| {
                        windows
                            .iter()
                            .find(|(_, bw)| bw.app_mode.is_none())
                            .map(|(&wid, _)| wid)
                    })
                    .or_else(|| {
                        if windows.contains_key(&focused_win_id) {
                            Some(focused_win_id)
                        } else {
                            windows.keys().next().copied()
                        }
                    });
                if let Some(actual_wid) = target_wid {
                    if let Some(bw) = windows.get_mut(&actual_wid) {
                        bw.ensure_visible_from_tray();
                        focused_win_id = actual_wid;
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
                            bw.close_link_peek(&bridge_tok_js);
                            bw.hud_inset = HudInsetLogical::default();
                            bw.hud_regions_logical.clear();
                            bw.hud_frame_radius = 0.0;
                            bw.hud_has_overlay = false;
                            bw.recompute_dual_layout();
                        } else {
                            if bw.app_mode.is_some() {
                                bw.hud_inset = HudInsetLogical {
                                    top: 36.0,
                                    left: 0.0,
                                    right: 0.0,
                                    bottom: 0.0,
                                };
                                bw.hud_frame_radius = 0.0;
                            } else {
                                let active_url = bw
                                    .tab_manager
                                    .lock_safe()
                                    .url_and_scroll_for(bw.active_tab_id)
                                    .0;
                                let st = state_for_event.lock_safe();
                                bw.hud_inset = estimate_initial_inset(&st, &active_url, false);
                                bw.hud_frame_radius = if bw.hud_inset.bottom >= 2.0 {
                                    webview::DEFAULT_FRAME_RADIUS
                                } else {
                                    0.0
                                };
                                drop(st);
                            }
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
            Event::UserEvent(UserEvent::ApplyZoom(factor)) => {
                let global_incog = state_for_event.lock_safe().config.incognito;
                for (&wid, bw) in windows.iter_mut() {
                    let live_ids = bw.pool.live_ids();
                    let (is_win_incog, tab_infos): (bool, Vec<(usize, String, bool)>) = {
                        let tm = bw.tab_manager.lock_safe();
                        let incog = tm.is_incognito();
                        let list = live_ids
                            .into_iter()
                            .map(|tid| {
                                let url = tm.url_and_scroll_for(tid).0;
                                let ephem = tm.is_tab_private_ephemeral(tid);
                                (tid, url, ephem)
                            })
                            .collect();
                        (incog, list)
                    };
                    let tab_zooms: Vec<(usize, f64)> = {
                        let st = state_for_event.lock_safe();
                        tab_infos
                            .iter()
                            .map(|(tid, url, ephem)| {
                                let is_priv = global_incog || is_win_incog || *ephem;
                                let z = if is_priv && wid == focused_win_id && *tid == bw.active_tab_id {
                                    factor.clamp(0.5, 2.5)
                                } else {
                                    effective_zoom_for_url(&st, url)
                                };
                                (*tid, z)
                            })
                            .collect()
                    };
                    for (tid, z) in tab_zooms {
                        bw.pool.set_zoom_if_changed(tid, z);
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
                #[cfg(target_os = "android")]
                {
                    crate::util::flush_pending_writes();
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
                        #[cfg(target_os = "windows")]
                        if bw.devtools_attached_tab == tab_id {
                            bw.devtools_attached_tab = 0;
                            bw.devtools_loaded_url.clear();
                        }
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
                #[cfg(target_os = "windows")]
                let mut should_trim = false;
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.window.set_minimized(true);
                    #[cfg(target_os = "windows")]
                    {
                        let (eff, trim) = {
                            let st = state_for_event.lock_safe();
                            (st.config.efficiency_mode, st.config.auto_trim_ram)
                        };
                        if eff {
                            bw.enter_minimized_low_memory();
                        }
                        should_trim = trim;
                    }
                }
                #[cfg(target_os = "windows")]
                if should_trim {
                    let browser_pids = collect_webview_browser_pids(&windows);
                    spawn_debounced_working_set_trim(browser_pids);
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
                    | "open_history" | "open_bookmarks"
                    | "toggle_side_panel" | "open_find" | "open_preferences" => {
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
                            bw.eval_hud(&script);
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
                            if let Some(bw) = windows.get_mut(&win_id) {
                                if bw.window.is_minimized() {
                                    bw.window.set_minimized(false);
                                }
                                bw.window.set_focus();
                                let _ = bw.hud_webview.focus();
                                bw.recompute_dual_layout();
                                let ipc_tok_js = serde_json::to_string(security::ipc_token())
                                    .unwrap_or_else(|_| "\"\"".to_string());
                                let script = format!(
                                    "if(typeof window.__fynexo_request_window_close__==='function'){{window.__fynexo_request_window_close__({0});}}else if(window.ipc&&typeof window.ipc.postMessage==='function'){{window.ipc.postMessage(JSON.stringify({{type:'WINDOW_CLOSE',__t:{1}}}));}}",
                                    bridge_tok_js, ipc_tok_js
                                );
                                bw.eval_hud(&script);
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
                    "hard_reload" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::HardReload {
                            win_id,
                            clear_site_data: false,
                        });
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
                        if dt_mode.eq_ignore_ascii_case("drawer") {
                            let _ = event_proxy_for_run.send_event(UserEvent::ContentAction {
                                win_id,
                                action: "toggle_dev_drawer".to_string(),
                                payload: serde_json::json!({}),
                            });
                        } else if dt_mode.eq_ignore_ascii_case("window") {
                            let _ = event_proxy_for_run.send_event(UserEvent::OpenDevtools {
                                win_id,
                                force_open: true,
                                force_window: true,
                            });
                        } else {
                            let _ = event_proxy_for_run.send_event(UserEvent::OpenDevtools {
                                win_id,
                                force_open: false,
                                force_window: false,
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
                    "responsive_mode" => {
                        let _ = event_proxy_for_run.send_event(UserEvent::ToggleResponsiveMode {
                            win_id,
                            explicit: None,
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
            Event::UserEvent(UserEvent::JumpTabHistory { win_id, offset }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let active_id = bw.active_tab_id;
                    let target_url = bw
                        .tab_manager
                        .lock_safe()
                        .jump_tab_history(active_id, offset);
                    if let Some(wv) = bw.pool.get_webview(active_id) {
                        // Prefer native browser history traversal so WebView2's Forward stack stays intact.
                        let script = format!("window.history.go({});", offset);
                        let _ = wv.evaluate_script(&script);
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    } else if let Some(url) = target_url {
                        perform_switch_tab(
                            bw,
                            active_id,
                            &url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
            }
            Event::UserEvent(UserEvent::MediaControl {
                win_id,
                tab_id,
                action,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    if action == "mute" {
                        let next_muted = {
                            let mut tm = bw.tab_manager.lock_safe();
                            let cur = tm.tab_meta(tab_id).map(|(_, m)| m).unwrap_or(false);
                            tm.set_tab_muted(tab_id, !cur);
                            !cur
                        };
                        if let Some(wv) = bw.pool.get_webview(tab_id) {
                            set_webview_os_muted(wv, next_muted);
                            let js = format!(
                                "window.__fnx_set_tab_muted__ && window.__fnx_set_tab_muted__({}, {});",
                                if next_muted { "true" } else { "false" },
                                bridge_tok_js
                            );
                            let _ = wv.evaluate_script(&js);
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    } else {
                        // Picture-in-Picture requires a visible active WebView in Chromium/WebView2.
                        if action == "pip" && tab_id != bw.active_tab_id {
                            let target_url_opt = bw.tab_manager.lock_safe().switch_tab(tab_id);
                            if let Some(target_url) = target_url_opt {
                                perform_switch_tab(
                                    bw,
                                    tab_id,
                                    &target_url,
                                    &mut web_context,
                                    &state_for_event,
                                    &reveal_scheduler,
                                    &bridge_tok_js,
                                );
                                let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                            }
                        }
                        if let Some(wv) = bw.pool.get_webview(tab_id) {
                            let ca = if action == "pip" {
                                "toggle_pip"
                            } else {
                                "media_play_pause"
                            };
                            let act_js = serde_json::to_string(ca)
                                .unwrap_or_else(|_| "\"media_play_pause\"".to_string());
                            let js = format!(
                                "window.__fynexo_content_action__ && window.__fynexo_content_action__({}, {{}}, {});",
                                act_js, bridge_tok_js
                            );
                            let _ = wv.evaluate_script(&js);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::OpenDroppedFiles { win_id, paths }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let mut opened_any = false;
                    let mut last_opened: Option<(usize, String)> = None;
                    for p in paths.iter().take(8) {
                        if let Some(file_url) = os_integration::parse_dropped_file_path(p) {
                            let (tid, nav_url) = bw
                                .tab_manager
                                .lock_safe()
                                .new_tab_with_options(&file_url, true, false);
                            last_opened = Some((tid, nav_url));
                            opened_any = true;
                        }
                    }
                    if let Some((tid, nav_url)) = last_opened {
                        perform_switch_tab(
                            bw,
                            tid,
                            &nav_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    } else if !opened_any {
                        let zh =
                            crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(
                            crate::util::i18n(
                                zh,
                                "暂不支持直接打开此文件类型",
                                "File type cannot be previewed directly",
                            )
                            .to_string(),
                        ));
                    }
                }
            }
            Event::UserEvent(UserEvent::QueryTlsCert { win_id, url }) => {
                tls_info::spawn_query_tls_cert(win_id, url, event_proxy_for_run.clone());
            }
            Event::UserEvent(UserEvent::QueryLanIp(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    let lan_ip = detect_local_lan_ipv4();
                    let ip_json = serde_json::to_string(&lan_ip).unwrap_or_else(|_| "null".to_string());
                    let js = format!(
                        "window.__fynexo_on_lan_ip__ && window.__fynexo_on_lan_ip__({}, {});",
                        ip_json, bridge_tok_js
                    );
                    bw.eval_hud(&js);
                }
            }
            Event::UserEvent(UserEvent::TlsCertReady { win_id, info }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(json) = serde_json::to_string(&info) {
                        let js = format!(
                            "window.__fynexo_on_tls_cert__ && window.__fynexo_on_tls_cert__({}, {});",
                            json, bridge_tok_js
                        );
                        bw.eval_hud(&js);
                    }
                }
            }
            Event::UserEvent(UserEvent::CheckBookmarksHealth { win_id }) => {
                let urls: Vec<String> = state_for_event
                    .lock_safe()
                    .userdata
                    .bookmarks
                    .iter()
                    .map(|b| b.url.clone())
                    .collect();
                tls_info::spawn_check_bookmarks_health(win_id, urls, event_proxy_for_run.clone());
            }
            Event::UserEvent(UserEvent::BookmarksHealthResult { win_id, results }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(json) = serde_json::to_string(&results) {
                        // Deliver ONLY to live internal `fynexo://bookmarks` tabs (never external sites,
                        // and never pass `bridge_tok_js` into content webviews).
                        let bm_tab_ids: Vec<usize> = {
                            let tm = bw.tab_manager.lock_safe();
                            tm.tabs
                                .iter()
                                .filter(|t| {
                                    self::url::normalize_logical_url(&t.url)
                                        .starts_with("fynexo://bookmarks")
                                })
                                .map(|t| t.id)
                                .collect()
                        };
                        let js = format!(
                            "window.__fynexo_on_bookmarks_health__ && window.__fynexo_on_bookmarks_health__({});",
                            json
                        );
                        for tid in bm_tab_ids {
                            if let Some(wv) = bw.pool.get_webview(tid) {
                                let _ = wv.evaluate_script(&js);
                            }
                        }
                    }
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
                    #[cfg(target_os = "windows")]
                    if let Some(ref comp) = bw.responsive_companion_webview {
                        let _ = comp.reload();
                    }
                }
            }
            Event::UserEvent(UserEvent::StopLoading(win_id)) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.loading_tabs.remove(&bw.active_tab_id);
                    #[cfg(not(target_os = "android"))]
                    bw.sync_hud_loading_state(true, &bridge_tok_js);
                    if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                        #[cfg(target_os = "windows")]
                        {
                            use wry::WebViewExtWindows;
                            unsafe {
                                let _ = fg.webview().Stop();
                            }
                        }
                        #[cfg(not(target_os = "windows"))]
                        {
                            let _ = fg.evaluate_script("try{window.stop();}catch(_){}");
                        }
                    }
                    #[cfg(target_os = "windows")]
                    if let Some(ref comp) = bw.responsive_companion_webview {
                        use wry::WebViewExtWindows;
                        unsafe {
                            let _ = comp.webview().Stop();
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::TabAudioStateChanged {
                win_id,
                tab_id,
                playing,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    let changed = {
                        let mut tm = bw.tab_manager.lock_safe();
                        let tab_url = tm.url_and_scroll_for(tab_id).0;
                        let effective_playing = playing && !security::is_internal_origin(&tab_url);
                        tm.set_tab_playing_audio(tab_id, effective_playing)
                    };
                    if changed {
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
            }
            Event::UserEvent(UserEvent::HardReload {
                win_id,
                clear_site_data,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.pool.clear_runtime_hash(bw.active_tab_id);
                    let active_url = bw
                        .tab_manager
                        .lock_safe()
                        .url_and_scroll_for(bw.active_tab_id)
                        .0;
                    if !is_internal_url(&active_url) {
                        bw.loading_tabs.insert(bw.active_tab_id);
                        #[cfg(not(target_os = "android"))]
                        bw.sync_hud_loading_state(false, &bridge_tok_js);
                    }
                    #[cfg(target_os = "windows")]
                    {
                        if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                            cdp::hard_reload_windows_webview(
                                fg,
                                clear_site_data,
                                Some(&active_url),
                            );
                        }
                        if let Some(ref comp) = bw.responsive_companion_webview {
                            cdp::hard_reload_windows_webview(
                                comp,
                                clear_site_data,
                                Some(&active_url),
                            );
                        }
                        let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                        let msg = if clear_site_data {
                            if zh {
                                "已清空该站缓存与 Service Worker 并硬刷新"
                            } else {
                                "Emptied site cache & Service Workers and hard reloaded"
                            }
                        } else if zh {
                            "已忽略缓存强制刷新 (Ctrl+Shift+R)"
                        } else {
                            "Hard reloaded bypassing cache (Ctrl+Shift+R)"
                        };
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(msg.to_string()));
                    }
                    #[cfg(not(target_os = "windows"))]
                    {
                        let _ = clear_site_data;
                        if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                            let _ = fg.reload();
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::CaptureViewportScreenshot(win_id)) => {
                if let Some(bw) = windows.get(&win_id) {
                    let (dl_dir, zh) = {
                        let st = state_for_event.lock_safe();
                        (
                            crate::config::resolved_downloads_dir(&st.config.downloads_dir),
                            crate::util::is_zh_lang(&st.config.language),
                        )
                    };
                    let page_url = bw
                        .tab_manager
                        .lock_safe()
                        .url_and_scroll_for(bw.active_tab_id)
                        .0;
                    #[cfg(target_os = "windows")]
                    let (vw, vh) = if bw.responsive.active {
                        (bw.responsive.width, bw.responsive.height)
                    } else {
                        let sz = bw.window.inner_size();
                        let sf = bw.window.scale_factor().max(0.1);
                        (
                            ((sz.width as f64) / sf).round() as u32,
                            ((sz.height as f64) / sf).round() as u32,
                        )
                    };
                    #[cfg(not(target_os = "windows"))]
                    let (vw, vh) = (1280u32, 720u32);
                    if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                        site_data::capture_viewport_screenshot(
                            fg,
                            dl_dir,
                            page_url,
                            vw,
                            vh,
                            event_proxy_for_run.clone(),
                            zh,
                        );
                    }
                }
            }
            Event::UserEvent(UserEvent::OpenDevtools {
                win_id,
                force_open,
                force_window,
            }) => {
                #[cfg(target_os = "windows")]
                {
                    let (dt_mode, cdp_port, zh) = {
                        let st = state_for_event.lock_safe();
                        (
                            st.config.devtools_mode.clone(),
                            st.boot_cdp_port,
                            crate::util::is_zh_lang(&st.config.language),
                        )
                    };
                    let mut check_drop_dt_ctx = false;
                    if let Some(bw) = windows.get_mut(&win_id) {
                        if force_window || dt_mode.eq_ignore_ascii_case("window") {
                            if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                                fg.open_devtools();
                            }
                        } else if dt_mode.eq_ignore_ascii_case("drawer") && !force_open {
                            let _ = event_proxy_for_run.send_event(UserEvent::ContentAction {
                                win_id,
                                action: "toggle_dev_drawer".to_string(),
                                payload: serde_json::json!({}),
                            });
                        } else if bw.devtools_open && !force_open {
                            bw.devtools_open = false;
                            bw.devtools_webview = None;
                            bw.devtools_attached_tab = 0;
                            bw.devtools_loaded_url.clear();
                            bw.recompute_dual_layout();
                            bw.sync_devtools_hud_state(&bridge_tok_js);
                            check_drop_dt_ctx = true;
                        } else if cdp_port == 0 {
                            if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                                fg.open_devtools();
                            }
                            let _ = event_proxy_for_run.send_event(UserEvent::Toast(
                                crate::util::i18n(
                                    zh,
                                    "内嵌开发者工具需要重启 Fynexo 生效，已临时打开独立窗口",
                                    "Restart Fynexo to enable docked DevTools (opened separate window)",
                                )
                                .to_string(),
                            ));
                        } else {
                            let active_id = bw.active_tab_id;
                            if bw.pool.get_webview(active_id).is_some() {
                                let active_url = {
                                    let raw = bw.tab_manager.lock_safe().url_and_scroll_for(active_id).0;
                                    to_webview_url(&raw)
                                };
                                bw.devtools_open = true;
                                bw.devtools_attached_tab = active_id;
                                bw.recompute_dual_layout();
                                bw.sync_devtools_hud_state(&bridge_tok_js);
                                if let Some(fg) = bw.pool.get_webview(active_id) {
                                    devtools::query_cdp_target_for_webview(
                                        fg,
                                        cdp_port,
                                        active_url,
                                        win_id,
                                        active_id,
                                        event_proxy_for_run.clone(),
                                    );
                                }
                            }
                        }
                    }
                    if check_drop_dt_ctx && !windows.values().any(|w| w.devtools_webview.is_some()) {
                        devtools_web_context = None;
                    }
                }
                #[cfg(all(not(target_os = "windows"), not(target_os = "android")))]
                {
                    let _ = (force_open, force_window);
                    if let Some(bw) = windows.get(&win_id) {
                        if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                            fg.open_devtools();
                        }
                    }
                }
                #[cfg(target_os = "android")]
                {
                    let _ = (force_open, force_window);
                    let _ = event_proxy_for_run.send_event(UserEvent::ContentAction {
                        win_id,
                        action: "toggle_dev_drawer".to_string(),
                        payload: serde_json::json!({}),
                    });
                }
            }
            Event::UserEvent(UserEvent::CloseDevtools(win_id)) => {
                #[cfg(target_os = "windows")]
                {
                    if let Some(bw) = windows.get_mut(&win_id) {
                        if bw.devtools_open || bw.devtools_webview.is_some() {
                            bw.devtools_open = false;
                            bw.devtools_webview = None;
                            bw.devtools_attached_tab = 0;
                            bw.devtools_loaded_url.clear();
                            bw.recompute_dual_layout();
                            bw.sync_devtools_hud_state(&bridge_tok_js);
                        }
                    }
                    if !windows.values().any(|w| w.devtools_webview.is_some()) {
                        devtools_web_context = None;
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::SetDevtoolsDock { win_id, side }) => {
                #[cfg(target_os = "windows")]
                {
                    let norm = crate::config::AppConfig::normalize_devtools_dock_side(&side).to_string();
                    if let Some(bw) = windows.get_mut(&win_id) {
                        bw.devtools_dock_side = norm;
                        bw.recompute_dual_layout();
                        bw.sync_devtools_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, side);
            }
            Event::UserEvent(UserEvent::SetDevtoolsRatio {
                win_id,
                ratio,
                commit,
            }) => {
                #[cfg(target_os = "windows")]
                {
                    let clamped = ratio.clamp(0.20, 0.72);
                    if commit {
                        let mut st = state_for_event.lock_safe();
                        st.config.devtools_size_ratio = clamped;
                        st.config.save();
                    }
                    if let Some(bw) = windows.get_mut(&win_id) {
                        bw.devtools_ratio = clamped;
                        bw.recompute_dual_layout();
                        if commit {
                            bw.sync_devtools_hud_state(&bridge_tok_js);
                        }
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, ratio, commit);
            }
            #[cfg(target_os = "windows")]
            Event::UserEvent(UserEvent::DockedDevtoolsTargetReady {
                win_id,
                tab_id,
                frontend_url,
            }) => {
                let (cdp_port, prefer_dark) = {
                    let st = state_for_event.lock_safe();
                    (st.boot_cdp_port, st.prefers_dark_color_scheme())
                };
                if let Some(bw) = windows.get_mut(&win_id) {
                    if !bw.devtools_open || bw.active_tab_id != tab_id {
                        return;
                    }
                    if let Some(url) = frontend_url {
                        let (_, dt_bounds_opt) = bw.devtools_layout_metrics();
                        let bounds = dt_bounds_opt.unwrap_or(bw.content_bounds);
                        if let Some(ref dt_wv) = bw.devtools_webview {
                            if bw.devtools_loaded_url != url {
                                let _ = dt_wv.load_url(&url);
                                bw.devtools_loaded_url = url;
                            }
                            sync_webview_bounds_rect(dt_wv, bounds);
                            place_behind_hud(dt_wv, &bw.hud_webview);
                            bring_hud_to_top(&bw.hud_webview);
                        } else {
                            let dt_ctx = devtools_web_context.get_or_insert_with(|| {
                                WebContext::new(Some(data_dir().join("devtools_webview_profile")))
                            });
                            match devtools::build_docked_devtools_webview(
                                &bw.window,
                                dt_ctx,
                                &url,
                                bounds,
                                cdp_port,
                                prefer_dark,
                                &event_proxy_for_run,
                                win_id,
                            ) {
                                Ok(dt_wv) => {
                                    crate::adblock::apply_windows_color_scheme(&dt_wv, prefer_dark);
                                    place_behind_hud(&dt_wv, &bw.hud_webview);
                                    bring_hud_to_top(&bw.hud_webview);
                                    bw.devtools_loaded_url = url;
                                    bw.devtools_webview = Some(dt_wv);
                                    bw.recompute_dual_layout();
                                }
                                Err(e) => {
                                    eprintln!("[Fynexo] Failed to build docked DevTools webview: {:?}", e);
                                    bw.devtools_open = false;
                                    bw.devtools_attached_tab = 0;
                                    bw.recompute_dual_layout();
                                    bw.sync_devtools_hud_state(&bridge_tok_js);
                                    if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                                        fg.open_devtools();
                                    }
                                }
                            }
                        }
                    } else {
                        bw.devtools_open = false;
                        bw.devtools_webview = None;
                        bw.devtools_attached_tab = 0;
                        bw.devtools_loaded_url.clear();
                        bw.recompute_dual_layout();
                        bw.sync_devtools_hud_state(&bridge_tok_js);
                        if let Some(fg) = bw.pool.get_webview(bw.active_tab_id) {
                            fg.open_devtools();
                        }
                    }
                }
                if !windows.values().any(|w| w.devtools_webview.is_some()) {
                    devtools_web_context = None;
                }
            }
            Event::UserEvent(UserEvent::ToggleResponsiveMode { win_id, explicit }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    let next_active = explicit.unwrap_or(!bw.responsive.active);
                    bw.responsive.active = next_active;
                    if next_active {
                        bw.close_link_peek(&bridge_tok_js);
                    }
                    if next_active && bw.split_tree.is_some() {
                        bw.split_tree = None;
                        bw.pool.hide_extra_visible_tabs();
                        bw.sync_split_hud_state(&bridge_tok_js);
                    }
                    bw.recompute_dual_layout();
                    bw.sync_responsive_companion(&mut web_context, &state_for_event, &event_proxy_for_run);
                    if !next_active {
                        bw.sync_responsive_cdp(1.0, true);
                    }
                    bw.sync_responsive_hud_state(&bridge_tok_js);
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, explicit);
            }
            Event::UserEvent(UserEvent::SetResponsiveMode {
                win_id,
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
            }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.responsive.active = active;
                    bw.responsive.width = width.clamp(240, 3840);
                    bw.responsive.height = height.clamp(240, 2160);
                    bw.responsive.dpr = if dpr.is_finite() { dpr.clamp(1.0, 3.0) } else { 2.0 };
                    bw.responsive.mobile = mobile;
                    bw.responsive.zoom = if zoom.is_finite() { zoom.clamp(0.0, 2.0) } else { 0.0 };
                    if !preset.is_empty() {
                        bw.responsive.preset = preset;
                    }
                    bw.responsive.network = network;
                    bw.responsive.color_scheme = color_scheme;
                    bw.responsive.dual_view = dual_view;
                    if active {
                        bw.close_link_peek(&bridge_tok_js);
                    }
                    if active && bw.split_tree.is_some() {
                        bw.split_tree = None;
                        bw.pool.hide_extra_visible_tabs();
                        bw.sync_split_hud_state(&bridge_tok_js);
                    }
                    bw.recompute_dual_layout();
                    bw.sync_responsive_companion(&mut web_context, &state_for_event, &event_proxy_for_run);
                    if !active {
                        bw.sync_responsive_cdp(1.0, true);
                    }
                    bw.sync_responsive_hud_state(&bridge_tok_js);
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (
                    win_id,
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
                );
            }
            Event::UserEvent(UserEvent::InstallWebApp {
                win_id: _,
                name,
                url,
                create_desktop,
                create_start_menu,
                icon_png_b64,
                launch_now,
            }) => {
                if !security::is_safe_external_http_url(&url) {
                    let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        "仅支持将 HTTP / HTTPS 网页安装为应用".to_string()
                    } else {
                        "Only HTTP / HTTPS pages can be installed as Web Apps".to_string()
                    }));
                } else {
                    let (zh, active_prof, installed) = {
                        let mut st = state_for_event.lock_safe();
                        let zh = crate::util::is_zh_lang(&st.config.language);
                        let prof = st.active_profile_id.clone();
                        let item = st.userdata.upsert_web_app(&name, &url, String::new());
                        (zh, prof, item)
                    };
                    if let Some((mut app, prev_name)) = installed {
                        if let Some(old_name) = prev_name {
                            webapps::remove_webapp_shortcuts(&old_name, "");
                        }
                        let ico_path = crate::config::UserData::web_apps_icons_dir()
                            .join(format!("{}.ico", app.id));
                        if webapps::write_webapp_ico(
                            &ico_path,
                            &app.origin,
                            icon_png_b64.as_deref(),
                        )
                        .is_ok()
                        {
                            app.icon_path = ico_path.to_string_lossy().to_string();
                            let mut st = state_for_event.lock_safe();
                            let _ = st.userdata.upsert_web_app(&app.name, &app.url, app.icon_path.clone());
                        }
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                        if launch_now {
                            let _ = event_proxy_for_run.send_event(UserEvent::LaunchWebApp {
                                id: app.id.clone(),
                            });
                        }
                        let bg_proxy = event_proxy_for_run.clone();
                        let app_id_bg = app.id.clone();
                        let app_name_bg = app.name.clone();
                        std::thread::spawn(move || {
                            let (made_desk, made_start) = webapps::create_webapp_shortcuts(
                                &app_id_bg,
                                &app_name_bg,
                                &ico_path,
                                &active_prof,
                                create_desktop,
                                create_start_menu,
                            );
                            let msg = if zh {
                                if made_desk || made_start {
                                    format!("已安装应用「{}」并创建系统快捷方式", app_name_bg)
                                } else {
                                    format!("已安装应用「{}」", app_name_bg)
                                }
                            } else if made_desk || made_start {
                                format!("Installed \"{}\" with OS shortcuts", app_name_bg)
                            } else {
                                format!("Installed \"{}\"", app_name_bg)
                            };
                            let _ = bg_proxy.send_event(UserEvent::Toast(msg));
                        });
                    }
                }
            }
            Event::UserEvent(UserEvent::LaunchWebApp { id }) => {
                #[cfg(not(any(target_os = "android", target_os = "ios")))]
                {
                    let existing_wid = windows
                        .iter()
                        .find(|(_, bw)| bw.app_mode.as_ref().is_some_and(|a| a.id == id))
                        .map(|(&wid, _)| wid);
                    if let Some(wid) = existing_wid {
                        if let Some(bw) = windows.get_mut(&wid) {
                            bw.ensure_visible_from_tray();
                            focused_win_id = wid;
                        }
                    } else {
                        // Drop the AppState mutex guard before spawn_browser_window locks AppState again.
                        let app_opt = { state_for_event.lock_safe().userdata.find_web_app(&id) };
                        if let Some(app) = app_opt {
                            let new_wid = next_win_id;
                            next_win_id = next_win_id.saturating_add(1);
                            let cascade = windows.len();
                            match spawn_browser_window(
                                new_wid,
                                false,
                                Some(app.url.clone()),
                                None,
                                false,
                                Some(app),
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
                                    eprintln!("[Fynexo] Failed to launch Web App {}: {:?}", id, e);
                                }
                            }
                        }
                    }
                }
                #[cfg(any(target_os = "android", target_os = "ios"))]
                let _ = id;
            }
            Event::UserEvent(UserEvent::UninstallWebApp { id }) => {
                let (removed, zh) = {
                    let mut st = state_for_event.lock_safe();
                    let zh = crate::util::is_zh_lang(&st.config.language);
                    (st.userdata.remove_web_app(&id), zh)
                };
                if let Some(app) = removed {
                    webapps::remove_webapp_shortcuts(&app.name, &app.icon_path);
                    let app_wids: Vec<usize> = windows
                        .iter()
                        .filter(|(_, bw)| bw.app_mode.as_ref().is_some_and(|a| a.id == id))
                        .map(|(&wid, _)| wid)
                        .collect();
                    for wid in app_wids {
                        if windows.len() > 1 {
                            close_browser_window(
                                wid,
                                &mut windows,
                                &mut win_by_tao_id,
                                &mut focused_win_id,
                                control_flow,
                            );
                        } else if let Some(bw) = windows.get_mut(&wid) {
                            bw.app_mode = None;
                            bw.window.set_title("Fynexo");
                            bw.window
                                .set_window_icon(os_integration::create_app_window_icon());
                            bw.tab_manager
                                .lock_safe()
                                .set_persist_session(!bw.incognito_window);
                            #[cfg(target_os = "windows")]
                            {
                                let active_url = bw
                                    .tab_manager
                                    .lock_safe()
                                    .url_and_scroll_for(bw.active_tab_id)
                                    .0;
                                let st = state_for_event.lock_safe();
                                bw.hud_inset = estimate_initial_inset(&st, &active_url, false);
                                bw.hud_frame_radius = if bw.hud_inset.bottom >= 2.0 {
                                    webview::DEFAULT_FRAME_RADIUS
                                } else {
                                    0.0
                                };
                                drop(st);
                                bw.hud_layout_synced = false;
                                bw.recompute_dual_layout();
                                bw.sync_app_mode_hud_state(&bridge_tok_js);
                            }
                        }
                    }
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncConfig);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                        format!("已卸载应用「{}」并移除快捷方式", app.name)
                    } else {
                        format!("Uninstalled \"{}\" and removed shortcuts", app.name)
                    }));
                }
            }
            Event::UserEvent(UserEvent::RecreateWebAppShortcut { id }) => {
                let (app_opt, prof, zh) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.userdata.find_web_app(&id),
                        st.active_profile_id.clone(),
                        crate::util::is_zh_lang(&st.config.language),
                    )
                };
                if let Some(app) = app_opt {
                    let ico_path = if !app.icon_path.is_empty() {
                        std::path::PathBuf::from(&app.icon_path)
                    } else {
                        crate::config::UserData::web_apps_icons_dir().join(format!("{}.ico", app.id))
                    };
                    let bg_proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        if !ico_path.is_file() {
                            let _ = webapps::write_webapp_ico(&ico_path, &app.origin, None);
                        }
                        let (desk, start) = webapps::create_webapp_shortcuts(
                            &app.id,
                            &app.name,
                            &ico_path,
                            &prof,
                            true,
                            true,
                        );
                        let _ = bg_proxy.send_event(UserEvent::Toast(if desk || start {
                            if zh {
                                format!("已重新创建「{}」的桌面与开始菜单快捷方式", app.name)
                            } else {
                                format!("Recreated Desktop & Start Menu shortcuts for \"{}\"", app.name)
                            }
                        } else if zh {
                            "创建快捷方式失败".to_string()
                        } else {
                            "Failed to create shortcuts".to_string()
                        }));
                    });
                }
            }
            Event::UserEvent(UserEvent::OpenAppInBrowser { win_id, url }) => {
                let target_url = if security::is_safe_navigation_target(&url) {
                    url::normalize_logical_url(&url)
                } else {
                    windows
                        .get(&win_id)
                        .map(|bw| bw.tab_manager.lock_safe().active_url())
                        .unwrap_or_else(|| "fynexo://newtab".to_string())
                };
                let regular_wid = windows
                    .iter()
                    .find(|(_, bw)| bw.app_mode.is_none())
                    .map(|(&wid, _)| wid);
                if let Some(rwid) = regular_wid {
                    if let Some(bw) = windows.get_mut(&rwid) {
                        let (new_id, _) = {
                            let mut tm = bw.tab_manager.lock_safe();
                            tm.new_tab(&target_url)
                        };
                        perform_switch_tab(
                            bw,
                            new_id,
                            &target_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        bw.ensure_visible_from_tray();
                        focused_win_id = rwid;
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(rwid));
                    }
                } else {
                    #[cfg(not(any(target_os = "android", target_os = "ios")))]
                    {
                        let new_wid = next_win_id;
                        next_win_id = next_win_id.saturating_add(1);
                        let cascade = windows.len();
                        if let Ok(bw) = spawn_browser_window(
                            new_wid,
                            false,
                            Some(target_url),
                            None,
                            false,
                            None,
                            cascade,
                            event_loop_target,
                            &mut web_context,
                            &state_for_event,
                            &event_proxy_for_run,
                        ) {
                            win_by_tao_id.insert(bw.window.id(), new_wid);
                            bw.window.set_focus();
                            windows.insert(new_wid, bw);
                            focused_win_id = new_wid;
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::SetWindowAlwaysOnTop { win_id, enabled }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.always_on_top = enabled;
                    bw.window.set_always_on_top(enabled);
                    #[cfg(target_os = "windows")]
                    bw.sync_window_pin_hud_state(&bridge_tok_js);
                    let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                    let _ = event_proxy_for_run.send_event(UserEvent::Toast(if enabled {
                        if zh {
                            "窗口已置顶悬浮".to_string()
                        } else {
                            "Window pinned on top".to_string()
                        }
                    } else if zh {
                        "已取消窗口置顶".to_string()
                    } else {
                        "Window unpinned".to_string()
                    }));
                }
            }
            Event::UserEvent(UserEvent::SetWindowOpacity { win_id, opacity }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let clamped = if opacity.is_finite() {
                        opacity.clamp(0.45, 1.0)
                    } else {
                        1.0
                    };
                    bw.window_opacity = clamped;
                    os_integration::set_window_opacity(&bw.window, clamped);
                    if clamped >= 0.99 {
                        let (bd, dark) = {
                            let st = state_for_event.lock_safe();
                            (
                                st.styles.tokens.window_backdrop.clone(),
                                st.prefers_dark_color_scheme(),
                            )
                        };
                        os_integration::apply_window_backdrop(&bw.window, &bd, dark);
                    }
                    #[cfg(target_os = "windows")]
                    bw.sync_window_pin_hud_state(&bridge_tok_js);
                }
            }
            Event::UserEvent(UserEvent::MinimizeToTray(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    let tip = if let Some(ref app) = bw.app_mode {
                        format!("{} (Fynexo App)", app.name)
                    } else {
                        "Fynexo Browser".to_string()
                    };
                    if let Some(prev) = bw.tray_handle.take() {
                        prev.dismiss();
                    }
                    if let Some(handle) = os_integration::show_window_tray_icon(
                        win_id,
                        &tip,
                        event_proxy_for_run.clone(),
                    ) {
                        bw.tray_handle = Some(handle);
                    } else {
                        bw.window.set_minimized(true);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            #[cfg(target_os = "windows")]
            Event::UserEvent(UserEvent::TrayIconReady { win_id, ok }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    if ok {
                        if bw.tray_handle.is_some() {
                            bw.window.set_visible(false);
                        }
                    } else {
                        if let Some(prev) = bw.tray_handle.take() {
                            prev.dismiss();
                        }
                        bw.window.set_minimized(true);
                    }
                }
            }
            Event::UserEvent(UserEvent::RestoreFromTray(win_id)) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.ensure_visible_from_tray();
                    focused_win_id = win_id;
                }
            }
            Event::UserEvent(UserEvent::OpenLinkPeek { win_id, url }) => {
                #[cfg(target_os = "windows")]
                if security::is_safe_external_http_url(&url) {
                    if let Some(bw) = windows.get_mut(&win_id) {
                        let bounds = bw.peek_card_bounds();
                        let (tab_incog, tab_container) = {
                            let tm = bw.tab_manager.lock_safe();
                            (
                                bw.incognito_window
                                    || tm.is_incognito()
                                    || tm.is_tab_private_ephemeral(bw.active_tab_id),
                                tm.tab_container(bw.active_tab_id),
                            )
                        };
                        // Recreate peek WebView so incognito/container isolation always matches the active tab.
                        bw.peek_webview = None;
                        if let Ok(wv) = webview::build_responsive_companion_webview(
                            &bw.window,
                            web_context.for_container(&tab_container),
                            win_id,
                            &url,
                            bounds,
                            tab_incog,
                            true,
                            &state_for_event,
                            &event_proxy_for_run,
                        ) {
                            place_behind_hud(&wv, &bw.hud_webview);
                            bring_hud_to_top(&bw.hud_webview);
                            bw.peek_webview = Some(wv);
                            bw.peek_url = url;
                        }
                        bw.sync_link_peek_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, url);
            }
            Event::UserEvent(UserEvent::UpdatePeekUrl { win_id, url }) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.peek_webview.is_some()
                        && security::is_safe_external_http_url(&url)
                        && bw.peek_url != url
                    {
                        bw.peek_url = url;
                        bw.sync_link_peek_hud_state(&bridge_tok_js);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (win_id, url);
            }
            Event::UserEvent(UserEvent::ClearLocalCertExceptions) => {
                #[cfg(target_os = "windows")]
                for bw in windows.values() {
                    for wv in bw.pool.all_webviews() {
                        cdp::clear_windows_local_cert_exceptions(wv);
                    }
                    if let Some(ref comp_wv) = bw.responsive_companion_webview {
                        cdp::clear_windows_local_cert_exceptions(comp_wv);
                    }
                    if let Some(ref peek_wv) = bw.peek_webview {
                        cdp::clear_windows_local_cert_exceptions(peek_wv);
                    }
                    if let Some(ref sp_wv) = bw.side_web_webview {
                        cdp::clear_windows_local_cert_exceptions(sp_wv);
                    }
                }
            }
            Event::UserEvent(UserEvent::CloseLinkPeek(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.peek_webview = None;
                    bw.peek_url.clear();
                    bw.sync_link_peek_hud_state(&bridge_tok_js);
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::PromoteLinkPeek(win_id)) => {
                #[cfg(target_os = "windows")]
                if let Some(bw) = windows.get_mut(&win_id) {
                    let target_url = bw.peek_url.clone();
                    bw.peek_webview = None;
                    bw.peek_url.clear();
                    bw.sync_link_peek_hud_state(&bridge_tok_js);
                    if !target_url.is_empty() && security::is_safe_navigation_target(&target_url) {
                        let (new_id, final_url) = {
                            let mut tm = bw.tab_manager.lock_safe();
                            tm.new_tab(&target_url)
                        };
                        perform_switch_tab(
                            bw,
                            new_id,
                            &final_url,
                            &mut web_context,
                            &state_for_event,
                            &reveal_scheduler,
                            &bridge_tok_js,
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = win_id;
            }
            Event::UserEvent(UserEvent::SetTabAutoReload {
                win_id,
                tab_id,
                interval_secs,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let zh = crate::util::is_zh_lang(&state_for_event.lock_safe().config.language);
                    if interval_secs == 0 {
                        bw.auto_reload_tabs.remove(&tab_id);
                        reveal_scheduler.cancel_auto_reload(win_id, tab_id);
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                            "已关闭标签页自动刷新".to_string()
                        } else {
                            "Disabled tab auto-reload".to_string()
                        }));
                    } else {
                        let clamped = interval_secs.clamp(5, 3600);
                        bw.auto_reload_gen = bw.auto_reload_gen.wrapping_add(1);
                        let gen = bw.auto_reload_gen;
                        bw.auto_reload_tabs.insert(tab_id, (clamped, gen));
                        reveal_scheduler.schedule_auto_reload(
                            win_id,
                            tab_id,
                            gen,
                            std::time::Duration::from_secs(clamped),
                        );
                        let _ = event_proxy_for_run.send_event(UserEvent::Toast(if zh {
                            format!("已开启每 {} 秒自动刷新", clamped)
                        } else {
                            format!("Auto-reloading tab every {}s", clamped)
                        }));
                    }
                    #[cfg(target_os = "windows")]
                    bw.sync_auto_reload_hud_state(&bridge_tok_js);
                }
            }
            Event::UserEvent(UserEvent::TickAutoReload { win_id, tab_id, gen }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let entry_opt = bw.auto_reload_tabs.get(&tab_id).copied();
                    let tab_exists = bw
                        .tab_manager
                        .lock_safe()
                        .tabs
                        .iter()
                        .any(|t| t.id == tab_id);
                    if let (Some((secs, cur_gen)), true) = (entry_opt, tab_exists) {
                        if cur_gen != gen {
                            return;
                        }
                        if let Some(wv) = bw.pool.get_webview(tab_id) {
                            let _ = wv.reload();
                        }
                        reveal_scheduler.schedule_auto_reload(
                            win_id,
                            tab_id,
                            gen,
                            std::time::Duration::from_secs(secs),
                        );
                    } else if entry_opt.is_some_and(|(_, cur_gen)| cur_gen == gen) {
                        bw.auto_reload_tabs.remove(&tab_id);
                        reveal_scheduler.cancel_auto_reload(win_id, tab_id);
                        #[cfg(target_os = "windows")]
                        bw.sync_auto_reload_hud_state(&bridge_tok_js);
                    }
                }
            }
            Event::UserEvent(UserEvent::NewContainerTab {
                win_id,
                container,
                url,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    let target = url.unwrap_or_else(|| {
                        state_for_event.lock_safe().config.homepage.clone()
                    });
                    let norm_c = crate::tabs::normalize_container_id(&container);
                    let (new_id, final_url) = {
                        let mut tm = bw.tab_manager.lock_safe();
                        tm.new_tab_in_container(&target, &norm_c)
                    };
                    perform_switch_tab(
                        bw,
                        new_id,
                        &final_url,
                        &mut web_context,
                        &state_for_event,
                        &reveal_scheduler,
                        &bridge_tok_js,
                    );
                    let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(win_id));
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
                    let (browser_pids, pid_kinds, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            &pid_kinds,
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
            Event::UserEvent(UserEvent::RequestTabPreview { win_id, tab_id }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    bw.pending_preview_tab = Some(tab_id);
                    let is_live = bw.pool.contains(tab_id);
                    #[cfg(target_os = "windows")]
                    let is_split = bw.is_tab_in_active_split(tab_id);
                    #[cfg(not(target_os = "windows"))]
                    let is_split = false;
                    let is_active = bw.active_tab_id == tab_id || is_split;
                    let is_normal = is_live && bw.pool.is_memory_normal(tab_id);
                    let is_suspended = !is_live
                        || bw
                            .tab_manager
                            .lock_safe()
                            .tabs
                            .iter()
                            .find(|t| t.id == tab_id)
                            .map(|t| t.suspended)
                            .unwrap_or(false);
                    let tier = if is_suspended || !is_live {
                        "sleeping"
                    } else if is_active {
                        "active"
                    } else if is_normal {
                        "hot"
                    } else {
                        "low"
                    };

                    let cached = bw.tab_previews.get(&tab_id).cloned();
                    let need_fresh_capture = is_live
                        && (cached.is_none()
                            || (is_active
                                && cached
                                    .as_ref()
                                    .is_some_and(|(_, ts)| ts.elapsed().as_secs() >= 3)));
                    #[cfg(target_os = "windows")]
                    if need_fresh_capture {
                        if let Some(wv) = bw.pool.get_webview(tab_id) {
                            site_data::capture_tab_preview_jpeg(
                                wv,
                                win_id,
                                tab_id,
                                event_proxy_for_run.clone(),
                            );
                        }
                    }
                    #[cfg(not(target_os = "windows"))]
                    let _ = need_fresh_capture;

                    let cached_img = cached.map(|(url, _)| url);
                    let (browser_pids, pid_kinds, live_tabs, _, _) =
                        collect_resource_snapshot_inputs(&windows);

                    // Compute weighted per-tab share of live WebView2 renderer processes
                    let mut total_weight: f64 = 0.0;
                    for w in windows.values() {
                        for lid in w.pool.live_ids() {
                            #[cfg(target_os = "windows")]
                            let w_split = w.is_tab_in_active_split(lid);
                            #[cfg(not(target_os = "windows"))]
                            let w_split = false;
                            let w_active = w.active_tab_id == lid || w_split;
                            total_weight += if w_active || w.pool.is_memory_normal(lid) {
                                1.0
                            } else {
                                0.45
                            };
                        }
                    }
                    let this_weight = match tier {
                        "sleeping" => 0.0,
                        "low" => 0.45,
                        _ => 1.0,
                    };
                    let tier_str = tier.to_string();
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let snap = get_process_tree_memory_with_kinds(&browser_pids, &pid_kinds);
                        let est_tab_mb = if this_weight <= 0.0 || total_weight <= 0.0 {
                            0.0
                        } else {
                            let attributable = if snap.renderer_mb > 1.0 {
                                snap.renderer_mb
                            } else {
                                (snap.webview_mb - 45.0).max(snap.webview_mb * 0.55)
                            };
                            ((attributable * (this_weight / total_weight)).max(6.0) * 10.0)
                                .round()
                                / 10.0
                        };
                        let payload = serde_json::json!({
                            "tab_id": tab_id,
                            "image_data_url": cached_img,
                            "ram_mb": est_tab_mb,
                            "total_ram_mb": (snap.total_mb * 10.0).round() / 10.0,
                            "live_tabs": live_tabs,
                            "tier": tier_str,
                            "suspended": tier_str == "sleeping",
                        });
                        let _ = proxy.send_event(UserEvent::TabPreviewReady {
                            win_id,
                            tab_id,
                            payload,
                        });
                    });
                }
            }
            Event::UserEvent(UserEvent::TabPreviewCaptured {
                win_id,
                tab_id,
                data_url,
            }) => {
                if let Some(bw) = windows.get_mut(&win_id) {
                    if bw.tab_previews.len() >= 24 && !bw.tab_previews.contains_key(&tab_id) {
                        if let Some(oldest_id) = bw
                            .tab_previews
                            .iter()
                            .min_by_key(|(_, (_, ts))| *ts)
                            .map(|(&k, _)| k)
                        {
                            bw.tab_previews.remove(&oldest_id);
                        }
                    }
                    bw.tab_previews
                        .insert(tab_id, (data_url.clone(), std::time::Instant::now()));
                    if bw.pending_preview_tab == Some(tab_id) {
                        let payload = serde_json::json!({
                            "tab_id": tab_id,
                            "image_data_url": data_url,
                        });
                        if let Ok(json_str) = serde_json::to_string(&payload) {
                            let script = format!(
                                "window.__fynexo_on_tab_preview__ && window.__fynexo_on_tab_preview__({}, {});",
                                json_str, bridge_tok_js
                            );
                            bw.eval_hud(&script);
                        }
                    }
                }
            }
            Event::UserEvent(UserEvent::TabPreviewReady {
                win_id,
                tab_id: _,
                payload,
            }) => {
                if let Some(bw) = windows.get(&win_id) {
                    if let Ok(json_str) = serde_json::to_string(&payload) {
                        let script = format!(
                            "window.__fynexo_on_tab_preview__ && window.__fynexo_on_tab_preview__({}, {});",
                            json_str, bridge_tok_js
                        );
                        bw.eval_hud(&script);
                    }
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
                        for bw in windows.values_mut() {
                            bw.pool.set_all_memory_low();
                            let tabs = bw.tab_manager.lock_safe().tabs.clone();
                            let protected: HashSet<usize> =
                                bw.auto_reload_tabs.keys().copied().collect();
                            let _ = bw.pool.suspend_quiet_background_tabs(
                                &tabs,
                                bw.active_tab_id,
                                std::time::Duration::ZERO,
                                &protected,
                                &bw.loading_tabs,
                            );
                            let _ = bw.pool.release_idle_webview();
                        }
                    }
                    if let Some(bw) = windows.get(&win_id) {
                        bw.pool.restore_visible_webviews();
                    }
                    let (browser_pids, pid_kinds, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let _ = force_empty_working_set_with_roots(&browser_pids);
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            &pid_kinds,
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
                    let (browser_pids, pid_kinds, live_tabs, total_tabs, window_count) =
                        collect_resource_snapshot_inputs(&windows);
                    let proxy = event_proxy_for_run.clone();
                    std::thread::spawn(move || {
                        let stats_json = compute_resource_stats_json(
                            &browser_pids,
                            &pid_kinds,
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
                let (sleep_mins, eff, auto_trim) = {
                    let st = state_for_event.lock_safe();
                    (
                        st.config.tab_sleep_minutes,
                        st.config.efficiency_mode,
                        st.config.auto_trim_ram,
                    )
                };
                let mut any_reclaimed = false;
                let win_ids: Vec<usize> = windows.keys().copied().collect();
                for wid in win_ids {
                    if let Some(bw) = windows.get_mut(&wid) {
                        let tabs = bw.tab_manager.lock_safe().tabs.clone();
                        let protected: HashSet<usize> =
                            bw.auto_reload_tabs.keys().copied().collect();
                        if sleep_mins > 0 {
                            let timeout = std::time::Duration::from_secs((sleep_mins as u64) * 60);
                            let slept =
                                bw.pool
                                    .sleep_idle_tabs(&tabs, bw.active_tab_id, timeout, &protected);
                            if slept > 0 {
                                any_reclaimed = true;
                                let live_ids = bw.pool.live_ids();
                                bw.loading_tabs.retain(|tid| live_ids.contains(tid));
                                bw.tab_manager.lock_safe().sync_suspended_flags(&live_ids);
                                let _ = event_proxy_for_run.send_event(UserEvent::SyncTabs(wid));
                            }
                            if bw.pool.release_idle_webview() {
                                any_reclaimed = true;
                            }
                        }
                        if eff {
                            let suspended = bw.pool.suspend_quiet_background_tabs(
                                &tabs,
                                bw.active_tab_id,
                                std::time::Duration::from_secs(20),
                                &protected,
                                &bw.loading_tabs,
                            );
                            if suspended > 0 {
                                any_reclaimed = true;
                            }
                        }
                    }
                }
                #[cfg(target_os = "windows")]
                {
                    if devtools_web_context.is_some()
                        && !windows.values().any(|w| w.devtools_webview.is_some())
                    {
                        devtools_web_context = None;
                    }
                    if any_reclaimed && auto_trim {
                        let browser_pids = collect_webview_browser_pids(&windows);
                        spawn_debounced_working_set_trim(browser_pids);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                let _ = (any_reclaimed, auto_trim);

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
                            let vault_pass = sync::vault_decryption_passphrase(&st.config);
                            Some((sc, vault_pass, zh))
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                };
                if let Some((sc, vault_pass, zh)) = auto_sync_job {
                    sync::spawn_cloud_sync_pull_ex(
                        sc,
                        vault_pass,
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
                    let entry_for_rm = entry.clone();
                    std::thread::spawn(move || {
                        chrome_ext::remove_extension_files(&entry_for_rm);
                    });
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
                            &mut web_context.default,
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
                    #[cfg(target_os = "windows")]
                    let mut should_trim_on_min = false;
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
                                    bw.enter_minimized_low_memory();
                                }
                                should_trim_on_min = trim;
                            }
                        } else {
                            #[cfg(target_os = "windows")]
                            {
                                bw.recompute_dual_layout();
                                if bw.responsive.active
                                    && bw.responsive.dual_view
                                    && bw.responsive_companion_webview.is_none()
                                {
                                    bw.sync_responsive_companion(
                                        &mut web_context,
                                        &state_for_event,
                                        &event_proxy_for_run,
                                    );
                                }
                            }
                            #[cfg(not(target_os = "windows"))]
                            {
                                bw.pool.resize_all(ContentBounds::default());
                            }
                            if bw.was_minimized {
                                bw.was_minimized = false;
                                #[cfg(target_os = "windows")]
                                bw.restore_from_minimized();
                            }
                        }
                    }
                    #[cfg(target_os = "windows")]
                    if should_trim_on_min {
                        let browser_pids = collect_webview_browser_pids(&windows);
                        spawn_debounced_working_set_trim(browser_pids);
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
                            if let Some(ref dt_wv) = bw.devtools_webview {
                                let _ = dt_wv.controller().NotifyParentWindowPositionChanged();
                            }
                            if let Some(ref comp_wv) = bw.responsive_companion_webview {
                                let _ = comp_wv.controller().NotifyParentWindowPositionChanged();
                            }
                            if let Some(ref peek_wv) = bw.peek_webview {
                                let _ = peek_wv.controller().NotifyParentWindowPositionChanged();
                            }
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
                        #[cfg(target_os = "windows")]
                        let _ = bw.hud_webview.set_memory_usage_level(MemoryUsageLevel::Normal);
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
                                b.window.set_background_color(Some(tab_bg));
                                for wv in b.pool.all_webviews() {
                                    adblock::apply_windows_color_scheme(wv, focus_prefer_dark);
                                    let _ = wv.set_background_color(tab_bg);
                                }
                                if let Some(ref dt_wv) = b.devtools_webview {
                                    adblock::apply_windows_color_scheme(dt_wv, focus_prefer_dark);
                                    let _ = dt_wv.set_background_color(tab_bg);
                                }
                                if let Some(ref comp_wv) = b.responsive_companion_webview {
                                    adblock::apply_windows_color_scheme(comp_wv, focus_prefer_dark);
                                    let _ = comp_wv.set_background_color(tab_bg);
                                }
                                if let Some(ref peek_wv) = b.peek_webview {
                                    adblock::apply_windows_color_scheme(peek_wv, focus_prefer_dark);
                                    let _ = peek_wv.set_background_color(tab_bg);
                                }
                            }
                            #[cfg(target_os = "windows")]
                            let (adblock_snap, hud_json_res, page_json_res, zoom_f) = {
                                let st = state_for_event.lock_safe();
                                (
                                    st.adblock.clone(),
                                    serialize_hud_for_win(&st, b.incognito_window),
                                    serialize_runtime_for_win(&st, &aurl, b.incognito_window),
                                    effective_zoom_for_url(&st, &aurl),
                                )
                            };
                            #[cfg(target_os = "windows")]
                            for wv in b.pool.all_webviews() {
                                adblock::sync_windows_custom_filters(wv, &adblock_snap);
                            }
                            #[cfg(not(target_os = "windows"))]
                            let (hud_json_res, page_json_res, zoom_f) = {
                                let st = state_for_event.lock_safe();
                                (
                                    serialize_hud_for_win(&st, b.incognito_window),
                                    serialize_runtime_for_win(&st, &aurl, b.incognito_window),
                                    effective_zoom_for_url(&st, &aurl),
                                )
                            };
                            #[cfg(target_os = "windows")]
                            if let Ok(hjson) = hud_json_res {
                                let h = crate::util::fnv1a_hash64(hjson.as_bytes());
                                if h != b.last_hud_runtime_hash {
                                    let hscript = format!(
                                        "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {});",
                                        hjson, bridge_tok_js
                                    );
                                    let _ = b.hud_webview.evaluate_script(&hscript);
                                    b.last_hud_runtime_hash = h;
                                }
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
                            if let Some(bw) = windows.get_mut(&wid) {
                                #[cfg(target_os = "windows")]
                                {
                                    if bw.window.is_minimized() {
                                        bw.window.set_minimized(false);
                                    }
                                    bw.window.set_focus();
                                    let _ = bw.hud_webview.focus();
                                    bw.recompute_dual_layout();
                                    let script = format!(
                                        "window.__fynexo_request_window_close__ && window.__fynexo_request_window_close__({});",
                                        bridge_tok_js
                                    );
                                    bw.eval_hud(&script);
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
            } => {
                // Enqueue async tab-session writes without blocking the UI thread on Condvar::wait.
                for bw in windows.values() {
                    bw.tab_manager.lock_safe().save();
                }
            }
            Event::LoopDestroyed => {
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
    web_context: &mut WebContexts,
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
                &mut web_context.default,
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
    #[cfg(target_os = "windows")]
    {
        bw.close_link_peek(bridge_tok_js);
        let clear_hover = format!(
            "window.__fynexo_set_hover_link__ && window.__fynexo_set_hover_link__(\"\", {});",
            bridge_tok_js
        );
        bw.eval_hud(&clear_hover);
    }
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
        let old_is_split_visible = bw
            .split_tree
            .as_ref()
            .is_some_and(|t| t.contains(old_id) && t.contains(id));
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
    #[cfg(target_os = "windows")]
    if bw.split_tree.is_some() {
        if bw.split_tree.as_ref().is_some_and(|t| t.contains(id)) {
            ensure_split_tabs_live(bw, web_context, app_state, reveal_scheduler);
        }
        bw.sync_split_hud_state(bridge_tok_js);
    }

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
            #[cfg(target_os = "windows")]
            let (zoom_factor, ab_snap, ua_snap) = {
                let st = app_state.lock_safe();
                (
                    effective_zoom_for_url(&st, url),
                    if need_adblock {
                        Some(st.adblock.clone())
                    } else {
                        None
                    },
                    if need_ua {
                        Some(st.config.resolved_user_agent())
                    } else {
                        None
                    },
                )
            };
            #[cfg(not(target_os = "windows"))]
            let zoom_factor = {
                let _ = (need_adblock, need_ua);
                let st = app_state.lock_safe();
                effective_zoom_for_url(&st, url)
            };

            let _ = wv.zoom(zoom_factor);
            #[cfg(target_os = "windows")]
            {
                if let Some(ref ab) = ab_snap {
                    adblock::sync_windows_custom_filters(wv, ab);
                }
                if let Some(ref ua) = ua_snap {
                    adblock::apply_windows_user_agent(wv, ua.as_deref());
                }
            }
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
        let tab_container = bw.tab_manager.lock_safe().tab_container(id);
        let idle_opt = if tab_container.is_empty() {
            bw.pool.take_idle_for(id, want_incog)
        } else {
            None
        };
        if let Some(tv) = idle_opt {
            #[cfg(target_os = "windows")]
            {
                let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
            }
            sync_foreground_env(
                &tv.webview,
                app_state,
                url,
                bw.window.fullscreen().is_some(),
                bridge_tok_js,
                None,
                bw.incognito_window,
            );
            let _ = tv.webview.load_url(&target);
            bw.pool.insert_live(id, tv);
        } else {
            let effective_ctx = web_context.for_container(&tab_container);
            match build_tab_webview(
                &bw.window,
                effective_ctx,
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
    #[cfg(target_os = "windows")]
    if bw.responsive.active || bw.responsive_emulated_tab != 0 {
        let (_, eff_scale, _) = bw.responsive_viewport_metrics(bw.devtools_layout_metrics().0);
        bw.sync_responsive_cdp(eff_scale, false);
        if bw.responsive.active && bw.responsive.dual_view {
            bw.sync_responsive_companion(web_context, app_state, reveal_scheduler.proxy());
        }
    }
    #[cfg(target_os = "windows")]
    if bw.devtools_open && bw.devtools_attached_tab != id {
        let cdp_port = app_state.lock_safe().boot_cdp_port;
        if cdp_port > 0 {
            if let Some(fg) = bw.pool.get_webview(id) {
                bw.devtools_attached_tab = id;
                let fallback_url = to_webview_url(url);
                devtools::query_cdp_target_for_webview(
                    fg,
                    cdp_port,
                    fallback_url,
                    bw.win_id,
                    id,
                    reveal_scheduler.proxy().clone(),
                );
            }
        }
    }
    }
}

#[cfg(target_os = "windows")]
fn ensure_split_tabs_live(
    bw: &mut BrowserWindow,
    web_context: &mut WebContexts,
    app_state: &Arc<Mutex<AppState>>,
    reveal_scheduler: &RevealScheduler,
) {
    let ids: Vec<usize> = bw
        .split_tree
        .as_ref()
        .map(|t| t.leaf_ids())
        .unwrap_or_default();
    if ids.len() < 2 {
        return;
    }
    let fallback_bounds = bw.primary_content_bounds();
    for tid in ids {
        if bw.pool.contains(tid) {
            continue;
        }
        let (tab_url, split_container) = {
            let tm = bw.tab_manager.lock_safe();
            (tm.url_and_scroll_for(tid).0, tm.tab_container(tid))
        };
        let phys = to_webview_url(&tab_url);
        if let Ok(new_tv) = build_tab_webview(
            &bw.window,
            web_context.for_container(&split_container),
            TabLaunch {
                win_id: bw.win_id,
                tab_id: tid,
                url: &phys,
                visible: true,
                init_bounds: fallback_bounds,
            },
            app_state,
            &bw.tab_manager,
            reveal_scheduler.proxy(),
        ) {
            bw.pool.insert_live(tid, new_tv);
        }
    }
}

fn apply_pool_policy(bw: &mut BrowserWindow, app_state: &Arc<Mutex<AppState>>) {
    let (limits, eff) = {
        let st = app_state.lock_safe();
        (st.config.tab_cache_limits(), st.config.efficiency_mode)
    };
    let tabs = bw.tab_manager.lock_safe().tabs.clone();
    #[allow(unused_mut)]
    let mut protected: HashSet<usize> = bw.auto_reload_tabs.keys().copied().collect();
    #[cfg(target_os = "windows")]
    if let Some(ref tree) = bw.split_tree {
        for tid in tree.leaf_ids() {
            protected.insert(tid);
        }
    }
    let _ = bw.pool.evict_excess_normal_tabs(
        &tabs,
        bw.active_tab_id,
        limits.max_cached_normal,
        &protected,
    );
    bw.pool
        .apply_memory_tiers(bw.active_tab_id, limits.hot_normal_count, eff);
    if limits.max_cached_normal <= 2 {
        let _ = bw.pool.release_idle_webview();
    }
    let live_ids = bw.pool.live_ids();
    bw.loading_tabs.retain(|tid| live_ids.contains(tid));
    bw.tab_manager.lock_safe().sync_suspended_flags(&live_ids);
}

#[cfg(target_os = "windows")]
fn spawn_debounced_working_set_trim(browser_pids: Vec<u32>) {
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
        std::thread::spawn(move || {
            let _ = force_empty_working_set_with_roots(&browser_pids);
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

#[cfg(target_os = "windows")]
fn collect_webview_process_kinds(windows: &HashMap<usize, BrowserWindow>) -> Vec<(u32, String)> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Environment8, ICoreWebView2_2, COREWEBVIEW2_PROCESS_KIND_BROWSER,
        COREWEBVIEW2_PROCESS_KIND_GPU, COREWEBVIEW2_PROCESS_KIND_PPAPI_BROKER,
        COREWEBVIEW2_PROCESS_KIND_PPAPI_PLUGIN, COREWEBVIEW2_PROCESS_KIND_RENDERER,
        COREWEBVIEW2_PROCESS_KIND_SANDBOX_HELPER, COREWEBVIEW2_PROCESS_KIND_UTILITY,
    };
    use windows::core::Interface;

    let mut out: Vec<(u32, String)> = Vec::new();
    let mut seen_pids: std::collections::HashSet<u32> = std::collections::HashSet::new();
    let mut seen_envs: std::collections::HashSet<u32> = std::collections::HashSet::new();

    let mut inspect_wv = |wv: &wry::WebView| {
        let mut bpid: u32 = 0;
        if unsafe { wv.webview().BrowserProcessId(&mut bpid) }.is_err() || bpid == 0 {
            return;
        }
        if !seen_envs.insert(bpid) {
            return;
        }
        let Ok(wv2) = wv.webview().cast::<ICoreWebView2_2>() else {
            return;
        };
        let Ok(env) = (unsafe { wv2.Environment() }) else {
            return;
        };
        let Ok(env8) = env.cast::<ICoreWebView2Environment8>() else {
            return;
        };
        let Ok(infos) = (unsafe { env8.GetProcessInfos() }) else {
            return;
        };
        let mut count: u32 = 0;
        if unsafe { infos.Count(&mut count) }.is_err() {
            return;
        }
        for i in 0..count {
            if let Ok(info) = unsafe { infos.GetValueAtIndex(i) } {
                let mut pid: i32 = 0;
                let mut kind = COREWEBVIEW2_PROCESS_KIND_BROWSER;
                if unsafe { info.ProcessId(&mut pid) }.is_ok()
                    && unsafe { info.Kind(&mut kind) }.is_ok()
                    && pid > 0
                {
                    let pid_u = pid as u32;
                    if seen_pids.insert(pid_u) {
                        let label = match kind {
                            COREWEBVIEW2_PROCESS_KIND_BROWSER => "browser",
                            COREWEBVIEW2_PROCESS_KIND_RENDERER => "renderer",
                            COREWEBVIEW2_PROCESS_KIND_GPU => "gpu",
                            COREWEBVIEW2_PROCESS_KIND_UTILITY => "utility",
                            COREWEBVIEW2_PROCESS_KIND_SANDBOX_HELPER => "sandbox",
                            COREWEBVIEW2_PROCESS_KIND_PPAPI_PLUGIN
                            | COREWEBVIEW2_PROCESS_KIND_PPAPI_BROKER => "plugin",
                            _ => "webview",
                        };
                        out.push((pid_u, label.to_string()));
                    }
                }
            }
        }
    };

    for bw in windows.values() {
        inspect_wv(&bw.hud_webview);
        for wv in bw.pool.all_webviews() {
            inspect_wv(wv);
        }
    }
    out
}

fn collect_resource_snapshot_inputs(
    windows: &HashMap<usize, BrowserWindow>,
) -> (Vec<u32>, Vec<(u32, String)>, usize, usize, usize) {
    #[cfg(target_os = "windows")]
    let browser_pids = collect_webview_browser_pids(windows);
    #[cfg(not(target_os = "windows"))]
    let browser_pids: Vec<u32> = Vec::new();
    #[cfg(target_os = "windows")]
    let pid_kinds = collect_webview_process_kinds(windows);
    #[cfg(not(target_os = "windows"))]
    let pid_kinds: Vec<(u32, String)> = Vec::new();
    let mut live_tabs: usize = 0;
    let mut total_tabs: usize = 0;
    for bw in windows.values() {
        live_tabs += bw.pool.live_count();
        total_tabs += bw.tab_manager.lock_safe().tabs.len();
    }
    (browser_pids, pid_kinds, live_tabs, total_tabs, windows.len())
}

fn compute_resource_stats_json(
    browser_pids: &[u32],
    pid_kinds: &[(u32, String)],
    live_tabs: usize,
    total_tabs: usize,
    window_count: usize,
) -> serde_json::Value {
    let snap = get_process_tree_memory_with_kinds(browser_pids, pid_kinds);
    serde_json::json!({
        "host_mb": (snap.host_mb * 10.0).round() / 10.0,
        "webview_mb": (snap.webview_mb * 10.0).round() / 10.0,
        "total_mb": (snap.total_mb * 10.0).round() / 10.0,
        "commit_mb": (snap.commit_mb * 10.0).round() / 10.0,
        "browser_mb": (snap.browser_mb * 10.0).round() / 10.0,
        "renderer_mb": (snap.renderer_mb * 10.0).round() / 10.0,
        "gpu_mb": (snap.gpu_mb * 10.0).round() / 10.0,
        "utility_mb": (snap.utility_mb * 10.0).round() / 10.0,
        "process_count": snap.process_count,
        "processes": snap.processes,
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
    state.hud_json_with_overrides(None, win_incognito && !state.config.incognito)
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
        #[cfg(target_os = "windows")]
        {
            let mut cfg = state.config.redacted_for_external();
            cfg.incognito = true;
            let active_theme = state
                .resolve_active_theme_ref()
                .cloned()
                .unwrap_or_default();
            let enabled_rules: Vec<&crate::config::SiteRule> =
                state.site_rules.iter().filter(|r| r.enabled).collect();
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
            state.hud_json_with_overrides(None, true)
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
    app_state: &Arc<Mutex<AppState>>,
    zoom_url: &str,
    is_fullscreen: bool,
    bridge_tok_js: &str,
    push_runtime_for_url: Option<&str>,
    win_incognito: bool,
) {
    // Snapshot needed state and drop the AppState lock BEFORE invoking any
    // out-of-process WebView2 COM methods (which can re-enter STA callbacks).
    #[cfg(target_os = "windows")]
    let (zoom_factor, ab_snap, ua_snap, rt_json_opt) = {
        let state = app_state.lock_safe();
        let url_for_zoom = if !zoom_url.is_empty() {
            zoom_url
        } else {
            push_runtime_for_url.unwrap_or("")
        };
        let z = if url_for_zoom.is_empty() {
            state.config.default_zoom.clamp(0.5, 2.5)
        } else {
            effective_zoom_for_url(&state, url_for_zoom)
        };
        let rt = push_runtime_for_url
            .and_then(|u| serialize_runtime_for_win(&state, u, win_incognito).ok());
        (z, state.adblock.clone(), state.config.resolved_user_agent(), rt)
    };
    #[cfg(not(target_os = "windows"))]
    let (zoom_factor, rt_json_opt) = {
        let state = app_state.lock_safe();
        let url_for_zoom = if !zoom_url.is_empty() {
            zoom_url
        } else {
            push_runtime_for_url.unwrap_or("")
        };
        let z = if url_for_zoom.is_empty() {
            state.config.default_zoom.clamp(0.5, 2.5)
        } else {
            effective_zoom_for_url(&state, url_for_zoom)
        };
        let rt = push_runtime_for_url
            .and_then(|u| serialize_runtime_for_win(&state, u, win_incognito).ok());
        (z, rt)
    };

    let _ = webview.zoom(zoom_factor);

    #[cfg(target_os = "windows")]
    {
        adblock::sync_windows_custom_filters(webview, &ab_snap);
        adblock::apply_windows_user_agent(webview, ua_snap.as_deref());
    }

    let mut scripts = String::new();
    if let Some(rt_json) = rt_json_opt {
        scripts.push_str(&format!(
            "window.__fynexo_set_runtime__ && window.__fynexo_set_runtime__({}, {}); ",
            rt_json, bridge_tok_js
        ));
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
