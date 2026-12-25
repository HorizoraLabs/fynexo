use std::collections::{HashMap, VecDeque};
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};

#[cfg(target_os = "windows")]
use wry::{MemoryUsageLevel, WebViewExtWindows};

use crate::tabs::TabItem;

use super::webview::{ContentBounds, TabWebView};
#[cfg(target_os = "windows")]
use super::webview::{
    bring_hud_to_top, enable_clip_siblings, place_behind_hud, sync_webview_bounds_rect,
};

const PAUSE_MEDIA_JS: &str =
    "document.querySelectorAll('video, audio').forEach(el => { try { el.pause(); } catch(_) {} });";

#[cfg(target_os = "windows")]
pub(crate) fn resume_windows_webview(webview: &wry::WebView) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
    use windows::core::{Interface, BOOL};
    if let Ok(wv3) = webview.webview().cast::<ICoreWebView2_3>() {
        unsafe {
            let mut suspended = BOOL::default();
            if wv3.IsSuspended(&mut suspended).is_ok() && suspended.as_bool() {
                let _ = wv3.Resume();
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn try_suspend_windows_webview(webview: &wry::WebView) -> bool {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
    use webview2_com::TrySuspendCompletedHandler;
    use windows::core::{Interface, BOOL};
    unsafe {
        let mut visible = BOOL::default();
        if webview.controller().IsVisible(&mut visible).is_ok() && visible.as_bool() {
            return false;
        }
        let Ok(wv3) = webview.webview().cast::<ICoreWebView2_3>() else {
            return false;
        };
        let mut already = BOOL::default();
        if wv3.IsSuspended(&mut already).is_ok() && already.as_bool() {
            return false;
        }
        let handler = TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
        wv3.TrySuspend(&handler).is_ok()
    }
}

#[cfg(target_os = "windows")]
#[inline]
fn bring_webview_below_hud(webview: &wry::WebView, hud_wv: Option<&wry::WebView>) {
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    if let Some(hud) = hud_wv {
        enable_clip_siblings(hud);
        bring_hud_to_top(hud);
        place_behind_hud(webview, hud);
    } else {
        let hwnd = webview.hwnd();
        unsafe {
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_TOP),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
        }
    }
}

#[cfg(target_os = "windows")]
#[inline]
fn place_behind_visible(pending: &wry::WebView, visible: &wry::WebView) {
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, ShowWindow, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_SHOWNA,
    };
    enable_clip_siblings(visible);
    enable_clip_siblings(pending);
    let pending_hwnd = pending.hwnd();
    let visible_hwnd = visible.hwnd();
    unsafe {
        let _ = SetWindowPos(
            pending_hwnd,
            Some(visible_hwnd),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
        let _ = ShowWindow(pending_hwnd, SW_SHOWNA);
        let _ = pending.controller().SetIsVisible(true);
    }
}

/// Manages live per-tab WebViews, LRU eviction for normal tabs, a single recycled `about:blank`
/// controller, and flicker-free foreground visibility swaps.
pub struct TabPool {
    live_webviews: HashMap<usize, TabWebView>,
    lru_order: VecDeque<usize>,
    last_active_at: HashMap<usize, Instant>,
    runtime_hashes: HashMap<usize, u64>,
    adblock_gens: HashMap<usize, u64>,
    ua_hashes: HashMap<usize, u64>,
    zoom_cache: HashMap<usize, f64>,
    #[cfg(target_os = "windows")]
    mem_level_normal: std::cell::RefCell<HashMap<usize, bool>>,
    idle_webview: Option<TabWebView>,
    visible_tab_id: Option<usize>,
    extra_visible_tab_ids: Vec<usize>,
    pending_reveal: Option<(usize, u64)>,
    reveal_gen: u64,
}

impl TabPool {
    pub fn new(initial_id: usize, initial_tv: TabWebView) -> Self {
        let mut live_webviews = HashMap::new();
        live_webviews.insert(initial_id, initial_tv);
        let mut lru_order = VecDeque::new();
        lru_order.push_back(initial_id);
        let mut last_active_at = HashMap::new();
        last_active_at.insert(initial_id, Instant::now());
        Self {
            live_webviews,
            lru_order,
            last_active_at,
            runtime_hashes: HashMap::new(),
            adblock_gens: HashMap::new(),
            ua_hashes: HashMap::new(),
            zoom_cache: HashMap::new(),
            #[cfg(target_os = "windows")]
            mem_level_normal: std::cell::RefCell::new(HashMap::new()),
            idle_webview: None,
            visible_tab_id: Some(initial_id),
            extra_visible_tab_ids: Vec::new(),
            pending_reveal: None,
            reveal_gen: 0,
        }
    }

    pub fn should_push_runtime(&mut self, id: usize, hash: u64) -> bool {
        if self.runtime_hashes.get(&id).copied() == Some(hash) {
            return false;
        }
        self.runtime_hashes.insert(id, hash);
        true
    }

    pub fn clear_runtime_hash(&mut self, id: usize) {
        self.runtime_hashes.remove(&id);
        self.adblock_gens.remove(&id);
        self.ua_hashes.remove(&id);
        self.zoom_cache.remove(&id);
    }

    pub fn set_zoom_if_changed(&mut self, id: usize, zoom: f64) {
        if self
            .zoom_cache
            .get(&id)
            .is_some_and(|&prev| (prev - zoom).abs() < 0.001)
        {
            return;
        }
        if let Some(wv) = self.live_webviews.get(&id).map(|tv| &tv.webview) {
            let _ = wv.zoom(zoom);
            self.zoom_cache.insert(id, zoom);
        }
    }

    pub fn should_sync_adblock(&mut self, id: usize, gen: u64) -> bool {
        if self.adblock_gens.get(&id).copied() == Some(gen) {
            return false;
        }
        self.adblock_gens.insert(id, gen);
        true
    }

    pub fn should_sync_ua(&mut self, id: usize, ua_hash: u64) -> bool {
        if self.ua_hashes.get(&id).copied() == Some(ua_hash) {
            return false;
        }
        self.ua_hashes.insert(id, ua_hash);
        true
    }

    pub fn contains(&self, id: usize) -> bool {
        self.live_webviews.contains_key(&id)
    }

    pub fn live_ids(&self) -> Vec<usize> {
        self.live_webviews.keys().copied().collect()
    }

    pub fn live_count(&self) -> usize {
        self.live_webviews.len()
    }

    pub fn get_webview(&self, id: usize) -> Option<&wry::WebView> {
        self.live_webviews.get(&id).map(|tv| &tv.webview)
    }

    pub fn visible_id(&self) -> Option<usize> {
        self.visible_tab_id
    }

    pub fn extra_visible_ids(&self) -> &[usize] {
        &self.extra_visible_tab_ids
    }

    pub fn is_visible_tab(&self, tid: usize) -> bool {
        self.visible_tab_id == Some(tid) || self.extra_visible_tab_ids.contains(&tid)
    }

    pub fn visible_webview(&self) -> Option<&wry::WebView> {
        self.visible_tab_id
            .and_then(|vid| self.live_webviews.get(&vid))
            .map(|tv| &tv.webview)
    }

    pub fn active_or_visible_webview(&self, active_id: usize) -> Option<&wry::WebView> {
        self.get_webview(active_id).or_else(|| self.visible_webview())
    }

    pub fn pending_reveal_id(&self) -> Option<usize> {
        self.pending_reveal.map(|(id, _)| id)
    }

    pub fn pending_reveal_gen(&self, id: usize) -> Option<u64> {
        match self.pending_reveal {
            Some((pid, gen)) if pid == id => Some(gen),
            _ => None,
        }
    }

    pub fn is_pending_match(&self, id: usize, gen: u64) -> bool {
        self.pending_reveal == Some((id, gen))
    }

    pub fn set_pending_reveal(&mut self, id: usize) -> u64 {
        self.reveal_gen = self.reveal_gen.wrapping_add(1);
        self.pending_reveal = Some((id, self.reveal_gen));
        self.reveal_gen
    }

    pub fn clear_pending(&mut self) {
        if let Some((pid, _)) = self.pending_reveal.take() {
            if self.visible_tab_id != Some(pid) {
                if let Some(tv) = self.live_webviews.get(&pid) {
                    let _ = tv.webview.set_visible(false);
                }
            }
        }
    }

    /// Shows `id` behind the currently visible WebView (without focus or visual bleed) so WebView2
    /// can composite its first frame before swapping to the foreground.
    pub fn prepare_pending_behind(&self, id: usize, bounds: ContentBounds) {
        #[cfg(target_os = "windows")]
        {
            if let (Some(pending_tv), Some(vis_wv)) =
                (self.live_webviews.get(&id), self.visible_webview())
            {
                resume_windows_webview(&pending_tv.webview);
                let _ = pending_tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
                sync_webview_bounds_rect(&pending_tv.webview, bounds);
                place_behind_visible(&pending_tv.webview, vis_wv);
            }
        }
        #[cfg(not(target_os = "windows"))]
        let _ = (id, bounds);
    }

    pub fn resize_all(&self, bounds: ContentBounds) {
        #[cfg(target_os = "windows")]
        {
            // Only resize the visible and pending-reveal WebViews immediately so drag-resizing
            // never forces hidden background renderers to relayout; cached tabs sync on reveal.
            if let Some(vis) = self.visible_webview() {
                sync_webview_bounds_rect(vis, bounds);
            }
            if let Some((pid, _)) = self.pending_reveal {
                if self.visible_tab_id != Some(pid) {
                    if let Some(pending_tv) = self.live_webviews.get(&pid) {
                        sync_webview_bounds_rect(&pending_tv.webview, bounds);
                    }
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        let _ = bounds;
    }

    #[cfg(target_os = "windows")]
    pub fn show_split_panes(
        &mut self,
        panes: &[(usize, ContentBounds)],
        active_id: usize,
        hud_wv: Option<&wry::WebView>,
        focus_active: bool,
    ) {
        if panes.is_empty() {
            self.hide_extra_visible_tabs();
            return;
        }
        let target_ids: Vec<usize> = panes.iter().map(|(id, _)| *id).collect();
        let primary_id = if target_ids.contains(&active_id) {
            active_id
        } else {
            target_ids[0]
        };
        if let Some(pid) = self.pending_reveal_id() {
            if target_ids.contains(&pid) {
                self.pending_reveal = None;
            } else {
                self.clear_pending();
            }
        }
        let now = Instant::now();
        for &(tid, bounds) in panes {
            if let Some(tv) = self.live_webviews.get(&tid) {
                resume_windows_webview(&tv.webview);
                let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
                self.mem_level_normal.borrow_mut().insert(tid, true);
                enable_clip_siblings(&tv.webview);
                sync_webview_bounds_rect(&tv.webview, bounds);
                bring_webview_below_hud(&tv.webview, hud_wv);
                let _ = tv.webview.set_visible(true);
            }
        }
        for (&other_id, other_tv) in &self.live_webviews {
            if !target_ids.contains(&other_id) {
                let _ = other_tv.webview.set_visible(false);
            }
        }
        self.visible_tab_id = Some(primary_id);
        self.extra_visible_tab_ids = target_ids
            .iter()
            .copied()
            .filter(|&id| id != primary_id)
            .collect();
        for &tid in &target_ids {
            self.last_active_at.insert(tid, now);
            self.touch_lru(tid);
        }
        if focus_active {
            if let Some(tv) = self.live_webviews.get(&primary_id) {
                let _ = tv.webview.focus();
            }
        }
    }

    #[cfg(target_os = "windows")]
    pub fn hide_extra_visible_tabs(&mut self) {
        let extras = std::mem::take(&mut self.extra_visible_tab_ids);
        for tid in extras {
            if Some(tid) != self.visible_tab_id {
                if let Some(tv) = self.live_webviews.get(&tid) {
                    let _ = tv.webview.set_visible(false);
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    pub fn resize_split_panes(&self, panes: &[(usize, ContentBounds)]) {
        for &(tid, bounds) in panes {
            if let Some(tv) = self.live_webviews.get(&tid) {
                sync_webview_bounds_rect(&tv.webview, bounds);
            }
        }
    }

    #[cfg(target_os = "windows")]
    pub fn restore_visible_webviews(&self) {
        let mut ids: Vec<usize> = Vec::with_capacity(1 + self.extra_visible_tab_ids.len());
        if let Some(vid) = self.visible_tab_id {
            ids.push(vid);
        }
        for &eid in &self.extra_visible_tab_ids {
            if !ids.contains(&eid) {
                ids.push(eid);
            }
        }
        let mut cache = self.mem_level_normal.borrow_mut();
        for tid in ids {
            if let Some(tv) = self.live_webviews.get(&tid) {
                resume_windows_webview(&tv.webview);
                let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
                cache.insert(tid, true);
            }
        }
    }

    pub fn notify_parent_moved(&self) {
        #[cfg(target_os = "windows")]
        {
            if let Some(vis) = self.visible_webview() {
                unsafe {
                    let _ = vis.controller().NotifyParentWindowPositionChanged();
                }
            }
            for &sid in &self.extra_visible_tab_ids {
                if Some(sid) != self.visible_tab_id {
                    if let Some(sec_tv) = self.live_webviews.get(&sid) {
                        unsafe {
                            let _ = sec_tv.webview.controller().NotifyParentWindowPositionChanged();
                        }
                    }
                }
            }
        }
    }

    pub fn touch_lru(&mut self, id: usize) {
        self.lru_order.retain(|&x| x != id);
        self.lru_order.push_back(id);
        self.last_active_at.insert(id, Instant::now());
    }

    pub fn insert_live(&mut self, id: usize, tv: TabWebView) {
        self.runtime_hashes.remove(&id);
        self.adblock_gens.remove(&id);
        self.ua_hashes.remove(&id);
        self.zoom_cache.remove(&id);
        #[cfg(target_os = "windows")]
        self.mem_level_normal.borrow_mut().remove(&id);
        if let Some(prev) = self.live_webviews.insert(id, tv) {
            self.recycle_or_drop(prev);
        }
        self.touch_lru(id);
    }

    pub fn take_idle_for(&mut self, new_tab_id: usize, want_incognito: bool) -> Option<TabWebView> {
        if want_incognito {
            return None;
        }
        let tv = self.idle_webview.take()?;
        if tv.is_incognito || tv.is_container {
            return None;
        }
        #[cfg(target_os = "windows")]
        resume_windows_webview(&tv.webview);
        tv.bound_tab_id.store(new_tab_id, Ordering::Release);
        Some(tv)
    }

    /// Drops the cached `about:blank` controller to immediately reclaim its RAM when idle or minimized.
    pub fn release_idle_webview(&mut self) -> bool {
        self.idle_webview.take().is_some()
    }

    /// Android `wry` owns a single `RustWebView` per `WryActivity` (creating another replaces
    /// `setContentView`, `set_visible` is a no-op, and `MainPipe` is `bounded(8)`). Rebind the
    /// single live WebView to `new_tab_id` instead of spawning or blanking secondary instances.
    #[cfg(target_os = "android")]
    pub fn rebind_single_webview(&mut self, new_tab_id: usize) -> Option<&wry::WebView> {
        let tv = self
            .live_webviews
            .remove(&new_tab_id)
            .or_else(|| {
                let first_key = self.live_webviews.keys().next().copied()?;
                self.live_webviews.remove(&first_key)
            })
            .or_else(|| self.idle_webview.take())?;
        tv.bound_tab_id.store(new_tab_id, Ordering::Release);
        self.live_webviews.clear();
        self.lru_order.clear();
        self.last_active_at.clear();
        self.runtime_hashes.clear();
        self.adblock_gens.clear();
        self.ua_hashes.clear();
        self.pending_reveal = None;
        self.live_webviews.insert(new_tab_id, tv);
        self.lru_order.push_back(new_tab_id);
        self.last_active_at.insert(new_tab_id, Instant::now());
        self.visible_tab_id = Some(new_tab_id);
        self.get_webview(new_tab_id)
    }

    pub fn pause_media(&self, id: usize) {
        if let Some(tv) = self.live_webviews.get(&id) {
            let _ = tv.webview.evaluate_script(PAUSE_MEDIA_JS);
        }
    }

    pub fn park_inactive(&self, id: usize, keep_media: bool, bridge_tok_js: &str) {
        if let Some(tv) = self.live_webviews.get(&id) {
            let mut script = format!(
                "window.__fnx_set_background__ && window.__fnx_set_background__(true, {}); window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                bridge_tok_js, bridge_tok_js
            );
            if !keep_media {
                script.push(' ');
                script.push_str(PAUSE_MEDIA_JS);
            }
            let _ = tv.webview.evaluate_script(&script);
        }
    }

    pub fn unpark_active(&self, id: usize, bridge_tok_js: &str) {
        if let Some(tv) = self.live_webviews.get(&id) {
            #[cfg(target_os = "windows")]
            resume_windows_webview(&tv.webview);
            let script = format!(
                "window.__fnx_set_background__ && window.__fnx_set_background__(false, {}); window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
                bridge_tok_js, bridge_tok_js
            );
            let _ = tv.webview.evaluate_script(&script);
        }
    }

    /// Shows `id`'s WebView immediately behind `hud_wv` before hiding the previously visible
    /// WebView, avoiding any empty/black intermediate frame.
    pub fn reveal_tab(
        &mut self,
        id: usize,
        bounds: ContentBounds,
        hud_wv: Option<&wry::WebView>,
        focus_tab: bool,
        bridge_tok_js: &str,
    ) {
        if !self.live_webviews.contains_key(&id) {
            return;
        }
        if self.pending_reveal_id() == Some(id) {
            self.pending_reveal = None;
        } else {
            self.clear_pending();
        }
        if let Some(next_tv) = self.live_webviews.get(&id) {
            #[cfg(target_os = "windows")]
            {
                use windows::Win32::UI::WindowsAndMessaging::IsWindowVisible;
                resume_windows_webview(&next_tv.webview);
                let _ = next_tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
                self.mem_level_normal.borrow_mut().insert(id, true);
                enable_clip_siblings(&next_tv.webview);
                sync_webview_bounds_rect(&next_tv.webview, bounds);
                bring_webview_below_hud(&next_tv.webview, hud_wv);
                if unsafe { IsWindowVisible(next_tv.webview.hwnd()).as_bool() } {
                    unsafe {
                        let _ = next_tv.webview.controller().SetIsVisible(true);
                    }
                } else {
                    let _ = next_tv.webview.set_visible(true);
                }
            }
            #[cfg(not(target_os = "windows"))]
            {
                let _ = (bounds, hud_wv);
                let _ = next_tv.webview.set_visible(true);
            }
            if focus_tab {
                let _ = next_tv.webview.focus();
            }
        }
        let clear_script = format!(
            "window.__fynexo_finish_progress__ && window.__fynexo_finish_progress__(true, {});",
            bridge_tok_js
        );
        let prev_id_opt = self.visible_tab_id;
        for (&other_id, other_tv) in &self.live_webviews {
            if other_id != id && !self.extra_visible_tab_ids.contains(&other_id) {
                if prev_id_opt == Some(other_id) {
                    let _ = other_tv.webview.evaluate_script(&clear_script);
                }
                let _ = other_tv.webview.set_visible(false);
            }
        }
        if let Some(prev_id) = prev_id_opt {
            if prev_id != id {
                self.last_active_at.insert(prev_id, Instant::now());
            }
        }
        self.visible_tab_id = Some(id);
        self.last_active_at.insert(id, Instant::now());
    }

    fn recycle_or_drop(&mut self, tv: TabWebView) {
        #[cfg(target_os = "windows")]
        resume_windows_webview(&tv.webview);
        let _ = tv.webview.evaluate_script(PAUSE_MEDIA_JS);
        tv.bound_tab_id.store(0, Ordering::Release);
        let _ = tv.webview.set_visible(false);
        // Never recycle incognito/private WebViews into the shared idle pool (avoids leaking
        // back/forward stack or session state into subsequent normal tabs).
        if !tv.is_incognito && !tv.is_container && self.idle_webview.is_none() {
            #[cfg(target_os = "windows")]
            {
                let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Low);
            }
            let _ = tv.webview.load_url("about:blank");
            self.idle_webview = Some(tv);
        }
    }

    pub fn evict_excess_normal_tabs(
        &mut self,
        tabs: &[TabItem],
        active_id: usize,
        max_cached_normal: usize,
        protected_ids: &std::collections::HashSet<usize>,
    ) -> usize {
        #[cfg(target_os = "android")]
        {
            let _ = (tabs, active_id, max_cached_normal, protected_ids);
            0
        }
        #[cfg(not(target_os = "android"))]
        {
        let visible_id = self.visible_tab_id;
        let extra_visible = self.extra_visible_tab_ids.clone();
        let pending_id = self.pending_reveal_id();
        let is_bg = |tid: usize| {
            protected_ids.contains(&tid) || tabs.iter().any(|t| t.id == tid && t.background_play)
        };
        let limit = max_cached_normal.max(1);

        let mut cached_normal = self
            .live_webviews
            .keys()
            .filter(|&&tid| !is_bg(tid))
            .count();
        let mut evicted = 0usize;

        while cached_normal > limit {
            let victim_pos = self.lru_order.iter().position(|&tid| {
                self.live_webviews.contains_key(&tid)
                    && tid != active_id
                    && visible_id != Some(tid)
                    && !extra_visible.contains(&tid)
                    && pending_id != Some(tid)
                    && !is_bg(tid)
            });
            let Some(pos) = victim_pos else {
                break;
            };
            if let Some(victim_id) = self.lru_order.remove(pos) {
                self.last_active_at.remove(&victim_id);
                self.runtime_hashes.remove(&victim_id);
                self.adblock_gens.remove(&victim_id);
                self.ua_hashes.remove(&victim_id);
                self.zoom_cache.remove(&victim_id);
                #[cfg(target_os = "windows")]
                self.mem_level_normal.borrow_mut().remove(&victim_id);
                if let Some(tv) = self.live_webviews.remove(&victim_id) {
                    self.recycle_or_drop(tv);
                    cached_normal -= 1;
                    evicted += 1;
                }
            }
        }
        evicted
        }
    }

    /// Puts idle background tabs that exceed `max_idle` to sleep to reclaim RAM automatically.
    pub fn sleep_idle_tabs(
        &mut self,
        tabs: &[TabItem],
        active_id: usize,
        max_idle: Duration,
        protected_ids: &std::collections::HashSet<usize>,
    ) -> usize {
        #[cfg(target_os = "android")]
        {
            let _ = (tabs, active_id, max_idle, protected_ids);
            0
        }
        #[cfg(not(target_os = "android"))]
        {
        if max_idle.is_zero() {
            return 0;
        }
        let now = Instant::now();
        let visible_id = self.visible_tab_id;
        let pending_id = self.pending_reveal_id();
        let victims: Vec<usize> = self
            .live_webviews
            .keys()
            .copied()
            .filter(|&tid| {
                if tid == active_id
                    || visible_id == Some(tid)
                    || self.extra_visible_tab_ids.contains(&tid)
                    || pending_id == Some(tid)
                    || protected_ids.contains(&tid)
                {
                    return false;
                }
                if tabs
                    .iter()
                    .any(|t| t.id == tid && (t.pinned || t.background_play || t.playing_audio))
                {
                    return false;
                }
                self.last_active_at
                    .get(&tid)
                    .map(|t| now.duration_since(*t) >= max_idle)
                    .unwrap_or(false)
            })
            .collect();
        let mut slept = 0usize;
        for tid in victims {
            self.lru_order.retain(|&x| x != tid);
            self.last_active_at.remove(&tid);
            self.runtime_hashes.remove(&tid);
            self.adblock_gens.remove(&tid);
            self.ua_hashes.remove(&tid);
            self.zoom_cache.remove(&tid);
            #[cfg(target_os = "windows")]
            self.mem_level_normal.borrow_mut().remove(&tid);
            if let Some(tv) = self.live_webviews.remove(&tid) {
                self.recycle_or_drop(tv);
                slept += 1;
            }
        }
        slept
        }
    }

    /// Evicts a single non-visible background tab WebView to free RAM immediately.
    pub fn evict_tab(&mut self, tid: usize) -> bool {
        #[cfg(target_os = "android")]
        {
            let _ = tid;
            false
        }
        #[cfg(not(target_os = "android"))]
        {
            self.lru_order.retain(|&x| x != tid);
            self.last_active_at.remove(&tid);
            self.runtime_hashes.remove(&tid);
            self.adblock_gens.remove(&tid);
            self.ua_hashes.remove(&tid);
            self.zoom_cache.remove(&tid);
            #[cfg(target_os = "windows")]
            self.mem_level_normal.borrow_mut().remove(&tid);
            if self.visible_tab_id == Some(tid) {
                self.visible_tab_id = None;
            }
            self.extra_visible_tab_ids.retain(|&x| x != tid);
            if self.pending_reveal_id() == Some(tid) {
                self.pending_reveal = None;
            }
            if let Some(tv) = self.live_webviews.remove(&tid) {
                self.recycle_or_drop(tv);
                true
            } else {
                false
            }
        }
    }

    /// Keeps only the most recent `hot_limit` tabs at `MemoryUsageLevel::Normal` (hot frame buffer)
    /// when `efficiency_mode` is enabled, cooling older cached WebViews to `MemoryUsageLevel::Low`.
    pub fn apply_memory_tiers(&self, active_id: usize, hot_limit: usize, efficiency_mode: bool) {
        #[cfg(target_os = "windows")]
        {
            if !efficiency_mode {
                let mut cache = self.mem_level_normal.borrow_mut();
                for (&tid, tv) in &self.live_webviews {
                    resume_windows_webview(&tv.webview);
                    if cache.get(&tid).copied() != Some(true) {
                        let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Normal);
                        cache.insert(tid, true);
                    }
                }
                return;
            }
            let target_hot = hot_limit.max(1);
            let mut hot_ids: Vec<usize> = Vec::with_capacity(target_hot + 1);
            if active_id != 0 && self.live_webviews.contains_key(&active_id) {
                hot_ids.push(active_id);
            }
            if let Some(vid) = self.visible_tab_id {
                if !hot_ids.contains(&vid) && self.live_webviews.contains_key(&vid) {
                    hot_ids.push(vid);
                }
            }
            for &sid in &self.extra_visible_tab_ids {
                if !hot_ids.contains(&sid) && self.live_webviews.contains_key(&sid) {
                    hot_ids.push(sid);
                }
            }
            if let Some(pid) = self.pending_reveal_id() {
                if !hot_ids.contains(&pid) && self.live_webviews.contains_key(&pid) {
                    hot_ids.push(pid);
                }
            }
            for &tid in self.lru_order.iter().rev() {
                if hot_ids.len() >= target_hot {
                    break;
                }
                if !hot_ids.contains(&tid) && self.live_webviews.contains_key(&tid) {
                    hot_ids.push(tid);
                }
            }
            let mut cache = self.mem_level_normal.borrow_mut();
            for (&tid, tv) in &self.live_webviews {
                let want_normal = hot_ids.contains(&tid);
                if cache.get(&tid).copied() != Some(want_normal) {
                    let level = if want_normal {
                        MemoryUsageLevel::Normal
                    } else {
                        MemoryUsageLevel::Low
                    };
                    let _ = tv.webview.set_memory_usage_level(level);
                    cache.insert(tid, want_normal);
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = (active_id, hot_limit, efficiency_mode);
        }
    }

    /// Suspends hidden background tabs via native WebView2 `ICoreWebView2_3::TrySuspend` so their
    /// JS timers and renderer working set shrink dramatically without losing DOM state; tabs are
    /// resumed seamlessly on reveal. Never suspends active, visible, split, loading, audio, or
    /// background-play/auto-reload tabs.
    pub fn suspend_quiet_background_tabs(
        &self,
        tabs: &[TabItem],
        active_id: usize,
        min_idle: Duration,
        protected_ids: &std::collections::HashSet<usize>,
        loading_ids: &std::collections::HashSet<usize>,
    ) -> usize {
        #[cfg(target_os = "windows")]
        {
            let now = Instant::now();
            let visible_id = self.visible_tab_id;
            let pending_id = self.pending_reveal_id();
            let cache = self.mem_level_normal.borrow();
            let mut count = 0usize;
            for (&tid, tv) in &self.live_webviews {
                if tid == active_id
                    || visible_id == Some(tid)
                    || self.extra_visible_tab_ids.contains(&tid)
                    || pending_id == Some(tid)
                    || protected_ids.contains(&tid)
                    || loading_ids.contains(&tid)
                {
                    continue;
                }
                // Respect the user's hot-tier budget (only freeze tabs already cooled to Low tier).
                if cache.get(&tid).copied() == Some(true) {
                    continue;
                }
                if tabs
                    .iter()
                    .any(|t| t.id == tid && (t.background_play || t.playing_audio))
                {
                    continue;
                }
                if !min_idle.is_zero() {
                    let idle_enough = self
                        .last_active_at
                        .get(&tid)
                        .map(|t| now.duration_since(*t) >= min_idle)
                        .unwrap_or(false);
                    if !idle_enough {
                        continue;
                    }
                }
                if try_suspend_windows_webview(&tv.webview) {
                    count += 1;
                }
            }
            count
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = (tabs, active_id, min_idle, protected_ids, loading_ids);
            0
        }
    }

    pub fn prune_closed_tabs(&mut self, tabs: &[TabItem]) {
        #[cfg(target_os = "android")]
        {
            let _ = tabs;
        }
        #[cfg(not(target_os = "android"))]
        {
        let dead_ids: Vec<usize> = self
            .live_webviews
            .keys()
            .copied()
            .filter(|tid| !tabs.iter().any(|t| t.id == *tid))
            .collect();
        for tid in dead_ids {
            self.lru_order.retain(|&x| x != tid);
            self.last_active_at.remove(&tid);
            self.runtime_hashes.remove(&tid);
            self.adblock_gens.remove(&tid);
            self.ua_hashes.remove(&tid);
            self.zoom_cache.remove(&tid);
            #[cfg(target_os = "windows")]
            self.mem_level_normal.borrow_mut().remove(&tid);
            if self.visible_tab_id == Some(tid) {
                self.visible_tab_id = None;
            }
            self.extra_visible_tab_ids.retain(|&x| x != tid);
            if self.pending_reveal_id() == Some(tid) {
                self.pending_reveal = None;
            }
            if let Some(tv) = self.live_webviews.remove(&tid) {
                self.recycle_or_drop(tv);
            }
        }
        }
    }

    pub fn reset_all(&mut self) {
        #[cfg(target_os = "android")]
        {
            self.pending_reveal = None;
            self.runtime_hashes.clear();
        }
        #[cfg(not(target_os = "android"))]
        {
        self.visible_tab_id = None;
        self.extra_visible_tab_ids.clear();
        self.pending_reveal = None;
        self.lru_order.clear();
        self.last_active_at.clear();
        self.runtime_hashes.clear();
        self.adblock_gens.clear();
        self.ua_hashes.clear();
        self.zoom_cache.clear();
        #[cfg(target_os = "windows")]
        self.mem_level_normal.borrow_mut().clear();
        let drained: Vec<TabWebView> = self.live_webviews.drain().map(|(_, tv)| tv).collect();
        for tv in drained {
            self.recycle_or_drop(tv);
        }
        }
    }

    pub fn clear_all(&mut self) {
        self.visible_tab_id = None;
        self.extra_visible_tab_ids.clear();
        self.pending_reveal = None;
        self.lru_order.clear();
        self.last_active_at.clear();
        self.runtime_hashes.clear();
        self.adblock_gens.clear();
        self.ua_hashes.clear();
        self.zoom_cache.clear();
        #[cfg(target_os = "windows")]
        self.mem_level_normal.borrow_mut().clear();
        self.live_webviews.clear();
        self.idle_webview = None;
    }

    pub fn drop_crashed(&mut self, tab_id: usize) {
        self.lru_order.retain(|&x| x != tab_id);
        self.last_active_at.remove(&tab_id);
        self.runtime_hashes.remove(&tab_id);
        self.adblock_gens.remove(&tab_id);
        self.ua_hashes.remove(&tab_id);
        self.zoom_cache.remove(&tab_id);
        #[cfg(target_os = "windows")]
        self.mem_level_normal.borrow_mut().remove(&tab_id);
        if self.visible_tab_id == Some(tab_id) {
            self.visible_tab_id = None;
        }
        self.extra_visible_tab_ids.retain(|&x| x != tab_id);
        if self.pending_reveal_id() == Some(tab_id) {
            self.pending_reveal = None;
        }
        if let Some(tv) = self.live_webviews.remove(&tab_id) {
            tv.bound_tab_id.store(0, std::sync::atomic::Ordering::Release);
            drop(tv);
        }
    }

    pub fn all_webviews(&self) -> impl Iterator<Item = &wry::WebView> {
        self.live_webviews.values().map(|tv| &tv.webview)
    }

    #[cfg(target_os = "windows")]
    pub fn set_all_memory_low(&self) {
        let mut cache = self.mem_level_normal.borrow_mut();
        for (&tid, tv) in &self.live_webviews {
            let _ = tv.webview.set_memory_usage_level(MemoryUsageLevel::Low);
            cache.insert(tid, false);
        }
        if let Some(ref idle) = self.idle_webview {
            let _ = idle.webview.set_memory_usage_level(MemoryUsageLevel::Low);
        }
    }

    #[cfg(target_os = "windows")]
    pub fn mark_memory_normal(&self, id: usize) {
        self.mem_level_normal.borrow_mut().insert(id, true);
    }

    pub fn is_memory_normal(&self, id: usize) -> bool {
        #[cfg(target_os = "windows")]
        {
            self.mem_level_normal
                .borrow()
                .get(&id)
                .copied()
                .unwrap_or(true)
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = id;
            true
        }
    }
}
