//! Responsive Design Mode (single & dual-viewport), Link Peek card bounds,
//! and HUD state synchronization helpers for `BrowserWindow`.

#[cfg(target_os = "windows")]
use std::collections::HashMap;
#[cfg(target_os = "windows")]
use std::sync::{Arc, Mutex};
#[cfg(target_os = "windows")]
use tao::event_loop::EventLoopProxy;

#[cfg(target_os = "windows")]
use crate::util::LockExt;

#[cfg(target_os = "windows")]
use super::cdp;
#[cfg(target_os = "windows")]
use super::events::UserEvent;
#[cfg(target_os = "windows")]
use super::state::AppState;
#[cfg(target_os = "windows")]
use super::url::to_webview_url;
#[cfg(target_os = "windows")]
use super::webview::{
    bring_hud_to_top, build_responsive_companion_webview, place_behind_hud,
    sync_webview_bounds_rect, ContentBounds,
};
#[cfg(target_os = "windows")]
use super::{BrowserWindow, WebContexts};

#[cfg(target_os = "windows")]
#[derive(Debug, Clone)]
pub(super) struct ResponsiveState {
    pub(super) active: bool,
    pub(super) width: u32,
    pub(super) height: u32,
    pub(super) dpr: f64,
    pub(super) mobile: bool,
    pub(super) zoom: f64,
    pub(super) preset: String,
    pub(super) network: String,
    pub(super) color_scheme: String,
    pub(super) dual_view: bool,
}

#[cfg(target_os = "windows")]
impl Default for ResponsiveState {
    fn default() -> Self {
        Self {
            active: false,
            width: 390,
            height: 844,
            dpr: 2.0,
            mobile: true,
            zoom: 0.0,
            preset: "iphone15".to_string(),
            network: "none".to_string(),
            color_scheme: "auto".to_string(),
            dual_view: false,
        }
    }
}

#[cfg(target_os = "windows")]
pub(super) fn responsive_network_id(s: &str) -> u8 {
    match s {
        "fast4g" => 1,
        "slow3g" => 2,
        "offline" => 3,
        _ => 0,
    }
}

#[cfg(target_os = "windows")]
pub(super) fn responsive_scheme_id(s: &str) -> u8 {
    match s {
        "light" => 1,
        "dark" => 2,
        _ => 0,
    }
}

#[cfg(target_os = "windows")]
impl BrowserWindow {
    pub(super) fn responsive_viewport_metrics(
        &self,
        page: ContentBounds,
    ) -> (ContentBounds, f64, Option<(ContentBounds, f64)>) {
        if !self.responsive.active
            || self.window.fullscreen().is_some()
            || self.effective_split_tab_id().is_some()
        {
            return (page, 1.0, None);
        }
        let sf = self.window.scale_factor().max(0.1);
        let area_w = (page.width as f64) / sf;
        let area_h = (page.height as f64) / sf;
        let bar_h = 40.0_f64;
        let stage_w = area_w.max(120.0);
        let stage_h = (area_h - bar_h).max(80.0);

        let rw = self.responsive.width.clamp(240, 3840) as f64;
        let rh = self.responsive.height.clamp(240, 2160) as f64;

        let to_phys = |off_x_log: f64, off_y_log: f64, w_log: f64, h_log: f64| -> ContentBounds {
            let phys_off_x = (off_x_log * sf).round() as i32;
            let phys_off_y = (off_y_log * sf).round() as i32;
            let phys_w = ((w_log * sf).round().max(1.0) as u32)
                .min(page.width.saturating_sub(phys_off_x.max(0) as u32).max(1));
            let phys_h = ((h_log * sf).round().max(1.0) as u32)
                .min(page.height.saturating_sub(phys_off_y.max(0) as u32).max(1));
            ContentBounds {
                x: page.x + phys_off_x,
                y: page.y + phys_off_y,
                width: phys_w,
                height: phys_h,
            }
        };

        if self.responsive.dual_view && stage_w >= 540.0 {
            let pad_x = 20.0_f64;
            let pad_top = 26.0_f64;
            let pad_bot = 16.0_f64;
            let mid_gap = 20.0_f64;
            let usable_w = (stage_w - pad_x * 2.0 - mid_gap).max(200.0);
            let usable_h = (stage_h - pad_top - pad_bot).max(120.0);
            let left_slot_w =
                (usable_w * 0.34).round().clamp(160.0, (usable_w - 180.0).max(160.0));
            let right_slot_w = (usable_w - left_slot_w).max(160.0);

            let left_scale = (left_slot_w / rw).min(usable_h / rh).min(1.0).clamp(0.15, 1.0);
            let left_w = (rw * left_scale).round().clamp(120.0, left_slot_w);
            let left_h = (rh * left_scale).round().clamp(120.0, usable_h);
            let left_x = pad_x + ((left_slot_w - left_w) / 2.0).floor().max(0.0);
            let left_y = bar_h + pad_top + ((usable_h - left_h) / 2.0).floor().max(0.0);

            let dw = 1280.0_f64;
            let dh = 800.0_f64;
            let right_scale = (right_slot_w / dw).min(usable_h / dh).min(1.0).clamp(0.15, 1.0);
            let right_w = (dw * right_scale).round().clamp(160.0, right_slot_w);
            let right_h = (dh * right_scale).round().clamp(120.0, usable_h);
            let right_x =
                pad_x + left_slot_w + mid_gap + ((right_slot_w - right_w) / 2.0).floor().max(0.0);
            let right_y = bar_h + pad_top + ((usable_h - right_h) / 2.0).floor().max(0.0);

            return (
                to_phys(left_x, left_y, left_w, left_h),
                left_scale,
                Some((to_phys(right_x, right_y, right_w, right_h), right_scale)),
            );
        }

        let pad_x = if stage_w > 320.0 { 28.0 } else { 14.0 };
        let pad_y = if stage_h > 260.0 { 22.0 } else { 12.0 };
        let avail_w = (stage_w - pad_x * 2.0).max(120.0);
        let avail_h = (stage_h - pad_y * 2.0).max(120.0);

        let max_fit = (avail_w / rw).min(avail_h / rh);
        let eff_scale = if self.responsive.zoom <= 0.001 {
            max_fit.min(1.0).clamp(0.15, 1.0)
        } else {
            self.responsive.zoom.min(max_fit).clamp(0.15, 2.0)
        };
        let frame_w_log = (rw * eff_scale).round().clamp(120.0, avail_w);
        let frame_h_log = (rh * eff_scale).round().clamp(120.0, avail_h);
        let frame_off_x_log = ((stage_w - frame_w_log) / 2.0).floor().max(0.0);
        let frame_off_y_log = bar_h + ((stage_h - frame_h_log) / 2.0).floor().max(0.0);

        (
            to_phys(frame_off_x_log, frame_off_y_log, frame_w_log, frame_h_log),
            eff_scale,
            None,
        )
    }

    pub(super) fn sync_responsive_cdp(&mut self, eff_scale: f64, force: bool) {
        let should_emulate = self.responsive.active
            && self.window.fullscreen().is_none()
            && self.effective_split_tab_id().is_none();

        if self.responsive_emulated_tab != 0
            && (!should_emulate || self.responsive_emulated_tab != self.active_tab_id)
        {
            if let Some(old_wv) = self.pool.get_webview(self.responsive_emulated_tab) {
                cdp::clear_windows_responsive_emulation(old_wv);
            }
            self.responsive_emulated_tab = 0;
            self.last_emulated_sig = None;
        }

        let net_id = responsive_network_id(&self.responsive.network);
        let scheme_id = responsive_scheme_id(&self.responsive.color_scheme);

        if should_emulate {
            let sig = (
                self.active_tab_id,
                self.responsive.width,
                self.responsive.height,
                (self.responsive.dpr * 100.0).round() as u32,
                self.responsive.mobile,
                (eff_scale * 1000.0).round() as u32,
                net_id,
                scheme_id,
            );
            if force || self.last_emulated_sig != Some(sig) {
                if let Some(wv) = self.pool.get_webview(self.active_tab_id) {
                    cdp::apply_windows_responsive_emulation(
                        wv,
                        self.responsive.width,
                        self.responsive.height,
                        self.responsive.dpr,
                        self.responsive.mobile,
                        eff_scale,
                        &self.responsive.network,
                        &self.responsive.color_scheme,
                    );
                    self.responsive_emulated_tab = self.active_tab_id;
                    self.last_emulated_sig = Some(sig);
                }
            }
        } else if force && self.active_tab_id != 0 {
            if let Some(wv) = self.pool.get_webview(self.active_tab_id) {
                cdp::clear_windows_responsive_emulation(wv);
            }
            self.last_emulated_sig = None;
        }
    }

    pub(super) fn sync_responsive_companion(
        &mut self,
        web_contexts: &mut WebContexts,
        app_state: &Arc<Mutex<AppState>>,
        event_proxy: &EventLoopProxy<UserEvent>,
    ) {
        let (eff_page_bounds, _) = self.devtools_layout_metrics();
        let (_, _, companion_opt) = if self.effective_split_tab_id().is_some() {
            (eff_page_bounds, 1.0, None)
        } else {
            self.responsive_viewport_metrics(eff_page_bounds)
        };
        let Some((right_bounds, right_scale)) = companion_opt else {
            if self.responsive_companion_webview.is_some() {
                self.responsive_companion_webview = None;
                self.responsive_companion_url.clear();
                self.last_companion_emulated_sig = None;
            }
            return;
        };

        let (active_url, tab_incog, tab_container) = {
            let tm = self.tab_manager.lock_safe();
            (
                tm.url_and_scroll_for(self.active_tab_id).0,
                self.incognito_window
                    || tm.is_incognito()
                    || tm.is_tab_private_ephemeral(self.active_tab_id),
                tm.tab_container(self.active_tab_id),
            )
        };
        let phys_url = to_webview_url(&active_url);

        if self.responsive_companion_webview.is_none() {
            let eff_ctx = web_contexts.for_container(&tab_container);
            if let Ok(wv) = build_responsive_companion_webview(
                &self.window,
                eff_ctx,
                self.win_id,
                &phys_url,
                right_bounds,
                tab_incog,
                false,
                app_state,
                event_proxy,
            ) {
                place_behind_hud(&wv, &self.hud_webview);
                bring_hud_to_top(&self.hud_webview);
                self.responsive_companion_url = phys_url;
                self.responsive_companion_webview = Some(wv);
                self.last_companion_emulated_sig = None;
            }
        } else if let Some(ref wv) = self.responsive_companion_webview {
            if self.responsive_companion_url != phys_url && !phys_url.is_empty() {
                let _ = wv.load_url(&phys_url);
                self.responsive_companion_url = phys_url;
                self.last_companion_emulated_sig = None;
            }
            sync_webview_bounds_rect(wv, right_bounds);
            let _ = wv.set_visible(true);
            place_behind_hud(wv, &self.hud_webview);
        }

        if let Some(ref wv) = self.responsive_companion_webview {
            let sig = (
                (right_scale * 1000.0).round() as u32,
                responsive_network_id(&self.responsive.network),
                responsive_scheme_id(&self.responsive.color_scheme),
            );
            if self.last_companion_emulated_sig != Some(sig) {
                cdp::apply_windows_responsive_emulation(
                    wv,
                    1280,
                    800,
                    1.0,
                    false,
                    right_scale,
                    &self.responsive.network,
                    &self.responsive.color_scheme,
                );
                self.last_companion_emulated_sig = Some(sig);
            }
        }
    }

    pub(super) fn sync_responsive_hud_state(&self, bridge_tok_js: &str) {
        let payload = serde_json::json!({
            "active": self.responsive.active,
            "width": self.responsive.width,
            "height": self.responsive.height,
            "dpr": self.responsive.dpr,
            "mobile": self.responsive.mobile,
            "zoom": self.responsive.zoom,
            "preset": self.responsive.preset,
            "network": self.responsive.network,
            "color_scheme": self.responsive.color_scheme,
            "dual_view": self.responsive.dual_view,
        });
        if let Ok(json_str) = serde_json::to_string(&payload) {
            let script = format!(
                "window.__fynexo_set_responsive_state__ && window.__fynexo_set_responsive_state__({}, {});",
                json_str, bridge_tok_js
            );
            let _ = self.hud_webview.evaluate_script(&script);
        }
    }

    pub(super) fn sync_app_mode_hud_state(&self, bridge_tok_js: &str) {
        let json_str = match &self.app_mode {
            Some(app) => serde_json::to_string(app).unwrap_or_else(|_| "null".to_string()),
            None => "null".to_string(),
        };
        let script = format!(
            "window.__fynexo_set_app_mode__ && window.__fynexo_set_app_mode__({}, {});",
            json_str, bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    pub(super) fn sync_window_pin_hud_state(&self, bridge_tok_js: &str) {
        let script = format!(
            "window.__fynexo_set_window_pin__ && window.__fynexo_set_window_pin__({}, {:.2}, {});",
            if self.always_on_top { "true" } else { "false" },
            self.window_opacity.clamp(0.45, 1.0),
            bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    pub(super) fn sync_link_peek_hud_state(&self, bridge_tok_js: &str) {
        let url_js = if self.peek_webview.is_some() && !self.peek_url.is_empty() {
            serde_json::to_string(&self.peek_url).unwrap_or_else(|_| "null".to_string())
        } else {
            "null".to_string()
        };
        let script = format!(
            "window.__fynexo_set_link_peek__ && window.__fynexo_set_link_peek__({}, {});",
            url_js, bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    pub(super) fn close_link_peek(&mut self, bridge_tok_js: &str) {
        if self.peek_webview.is_some() || !self.peek_url.is_empty() {
            self.peek_webview = None;
            self.peek_url.clear();
            self.sync_link_peek_hud_state(bridge_tok_js);
        }
    }

    pub(super) fn sync_auto_reload_hud_state(&self, bridge_tok_js: &str) {
        let flat: HashMap<usize, u64> = self
            .auto_reload_tabs
            .iter()
            .map(|(&k, &(secs, _))| (k, secs))
            .collect();
        let map_json = serde_json::to_string(&flat).unwrap_or_else(|_| "{}".to_string());
        let script = format!(
            "window.__fynexo_set_auto_reload__ && window.__fynexo_set_auto_reload__({}, {});",
            map_json, bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    pub(super) fn peek_card_bounds(&self) -> ContentBounds {
        let cb = self.content_bounds;
        let sf = self.window.scale_factor().max(0.1);
        let area_w = (cb.width as f64) / sf;
        let area_h = (cb.height as f64) / sf;
        let card_w = (area_w * 0.78)
            .round()
            .clamp(320.0, 960.0)
            .min((area_w - 32.0).max(200.0));
        let card_h = (area_h * 0.78)
            .round()
            .clamp(280.0, 680.0)
            .min((area_h - 32.0).max(200.0));
        let header_h = 40.0_f64;
        let off_x = ((area_w - card_w) / 2.0).floor().max(0.0);
        let off_y = ((area_h - card_h) / 2.0).floor().max(0.0) + header_h;
        let body_h = (card_h - header_h).max(120.0);

        ContentBounds {
            x: cb.x + (off_x * sf).round() as i32,
            y: cb.y + (off_y * sf).round() as i32,
            width: (card_w * sf).round().max(1.0) as u32,
            height: (body_h * sf).round().max(1.0) as u32,
        }
    }
}
