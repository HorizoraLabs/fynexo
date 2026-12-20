//! Layout computation, DevTools docking, Split View geometry, and HUD script
//! dispatch helpers for `BrowserWindow`.

#[cfg(target_os = "windows")]
use super::cdp;
#[cfg(target_os = "windows")]
use super::responsive::{responsive_network_id, responsive_scheme_id};
#[cfg(target_os = "windows")]
use super::webview::{
    apply_hud_window_region, bring_hud_to_top, compute_content_bounds, estimate_initial_regions,
    logical_regions_to_physical, place_behind_hud, sync_webview_bounds, sync_webview_bounds_rect,
};
use super::webview::ContentBounds;
use super::{eval_on_active_and_visible, BrowserWindow};

impl BrowserWindow {
    #[cfg(target_os = "windows")]
    pub(super) fn devtools_layout_metrics(&self) -> (ContentBounds, Option<ContentBounds>) {
        let cb = self.content_bounds;
        if !self.devtools_open || self.window.fullscreen().is_some() {
            return (cb, None);
        }
        let sf = self.window.scale_factor().max(0.1);
        let gap = (4.0 * sf).round().max(1.0) as u32;
        let header_h = (28.0 * sf).round().max(1.0) as u32;
        let ratio = self.devtools_ratio.clamp(0.20, 0.72);

        if self.devtools_dock_side == "bottom" {
            let min_dt = (180.0 * sf).round() as u32;
            let min_page = (160.0 * sf).round() as u32;
            let max_dt = cb.height.saturating_sub(gap + 1).max(1);
            let dt_h = if cb.height <= min_dt + min_page + gap {
                let small_reserve = (60.0 * sf).round() as u32;
                let upper = cb.height.saturating_sub(header_h + gap + small_reserve).max(header_h + 1);
                ((cb.height as f64) * 0.45)
                    .round()
                    .max((140.0 * sf).round())
                    .min(upper as f64)
                    .max(header_h as f64 + 1.0) as u32
            } else {
                ((cb.height as f64) * ratio)
                    .round()
                    .clamp(min_dt as f64, (cb.height.saturating_sub(min_page + gap)) as f64)
                    as u32
            }
            .min(max_dt);
            let page_h = cb.height.saturating_sub(dt_h + gap).max(1);
            let page = ContentBounds {
                x: cb.x,
                y: cb.y,
                width: cb.width,
                height: page_h,
            };
            let dt_wv = ContentBounds {
                x: cb.x,
                y: cb.y + (page_h + gap + header_h) as i32,
                width: cb.width.max(1),
                height: dt_h.saturating_sub(header_h).max(1),
            };
            (page, Some(dt_wv))
        } else {
            let min_dt = (260.0 * sf).round() as u32;
            let min_page = (220.0 * sf).round() as u32;
            let max_dt = cb.width.saturating_sub(gap + 1).max(1);
            let dt_w = if cb.width <= min_dt + min_page + gap {
                let small_reserve = (80.0 * sf).round() as u32;
                let min_small = (120.0 * sf).round();
                let upper = cb.width.saturating_sub(gap + small_reserve).max(min_small as u32);
                ((cb.width as f64) * 0.45)
                    .round()
                    .max((180.0 * sf).round())
                    .min(upper as f64)
                    .max(min_small) as u32
            } else {
                ((cb.width as f64) * ratio)
                    .round()
                    .clamp(min_dt as f64, (cb.width.saturating_sub(min_page + gap)) as f64)
                    as u32
            }
            .min(max_dt);
            let page_w = cb.width.saturating_sub(dt_w + gap).max(1);
            let page = ContentBounds {
                x: cb.x,
                y: cb.y,
                width: page_w,
                height: cb.height,
            };
            let dt_wv = ContentBounds {
                x: cb.x + (page_w + gap) as i32,
                y: cb.y + header_h as i32,
                width: dt_w.max(1),
                height: cb.height.saturating_sub(header_h).max(1),
            };
            (page, Some(dt_wv))
        }
    }

    #[cfg(target_os = "windows")]
    pub(super) fn split_pane_bounds(&self) -> (ContentBounds, ContentBounds) {
        let (cb, _) = self.devtools_layout_metrics();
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
    pub(super) fn effective_split_tab_id(&self) -> Option<usize> {
        self.split_tab_id
            .filter(|&sid| sid != self.active_tab_id && self.pool.contains(sid))
    }

    pub(super) fn ensure_visible_from_tray(&mut self) {
        if let Some(handle) = self.tray_handle.take() {
            handle.dismiss();
        }
        self.window.set_visible(true);
        self.window.set_minimized(false);
        self.window.set_focus();
    }

    #[cfg(target_os = "windows")]
    pub(super) fn primary_content_bounds(&self) -> ContentBounds {
        if self.effective_split_tab_id().is_some() {
            self.split_pane_bounds().0
        } else {
            self.responsive_viewport_metrics(self.devtools_layout_metrics().0).0
        }
    }

    #[cfg(target_os = "windows")]
    pub(super) fn sync_split_hud_state(&self, bridge_tok_js: &str) {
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

    #[cfg(target_os = "windows")]
    pub(super) fn sync_devtools_hud_state(&self, bridge_tok_js: &str) {
        let side_js = if self.devtools_dock_side == "bottom" {
            "\"bottom\""
        } else {
            "\"right\""
        };
        let ratio = self.devtools_ratio.clamp(0.20, 0.72);
        let script = format!(
            "window.__fynexo_set_devtools_state__ && window.__fynexo_set_devtools_state__({}, {}, {:.4}, {});",
            if self.devtools_open { "true" } else { "false" },
            side_js,
            ratio,
            bridge_tok_js
        );
        let _ = self.hud_webview.evaluate_script(&script);
    }

    pub(super) fn reveal_tab_safe(&mut self, id: usize, bridge_tok_js: &str) {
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
    pub(super) fn content_bounds_val(&self) -> ContentBounds {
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
    pub(super) fn should_focus_content(&self) -> bool {
        #[cfg(target_os = "windows")]
        {
            !self.hud_has_overlay
        }
        #[cfg(not(target_os = "windows"))]
        {
            true
        }
    }

    pub(super) fn eval_hud(&self, script: &str) {
        #[cfg(target_os = "windows")]
        {
            let _ = self.hud_webview.evaluate_script(script);
        }
        #[cfg(not(target_os = "windows"))]
        {
            eval_on_active_and_visible(&self.pool, self.active_tab_id, self.pool.visible_id(), script);
        }
    }

    pub(super) fn eval_hud_and_tabs(&self, script: &str) {
        #[cfg(target_os = "windows")]
        {
            let _ = self.hud_webview.evaluate_script(script);
        }
        eval_on_active_and_visible(&self.pool, self.active_tab_id, self.pool.visible_id(), script);
    }

    pub(super) fn sync_hud_loading_state(&self, immediate: bool, bridge_tok_js: &str) {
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
    pub(super) fn recompute_dual_layout(&mut self) {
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
        let effective_split_id = self.effective_split_tab_id();
        let split_key = (effective_split_id, (self.split_ratio * 1000.0).round() as u32);
        let (eff_page_bounds, dt_bounds_opt) = self.devtools_layout_metrics();
        let (target_page_bounds, eff_resp_scale, companion_opt) = if effective_split_id.is_some() {
            (eff_page_bounds, 1.0, None)
        } else {
            self.responsive_viewport_metrics(eff_page_bounds)
        };
        let dt_side_id: u8 = if self.devtools_dock_side == "bottom" { 1 } else { 0 };
        let dt_visible = self.devtools_open && self.window.fullscreen().is_none();
        let dt_key = (
            dt_visible,
            dt_side_id,
            (self.devtools_ratio * 1000.0).round() as u32,
            self.devtools_webview.is_some(),
            (sf * 100.0).round() as u32,
        );
        let resp_visible = self.responsive.active
            && self.window.fullscreen().is_none()
            && effective_split_id.is_none();
        let net_id = responsive_network_id(&self.responsive.network);
        let scheme_id = responsive_scheme_id(&self.responsive.color_scheme);
        let resp_key = (
            resp_visible,
            self.responsive.width,
            self.responsive.height,
            (self.responsive.dpr * 100.0).round() as u32,
            self.responsive.mobile,
            (self.responsive.zoom * 1000.0).round() as u32,
            (eff_resp_scale * 1000.0).round() as u32,
            net_id,
            scheme_id,
            self.responsive.dual_view,
        );
        let bounds_changed = self.content_bounds != self.last_applied_content_bounds;
        let split_changed = split_key != self.last_applied_split
            || self.pool.secondary_visible_id() != effective_split_id;
        let dt_changed = dt_key != self.last_applied_devtools;
        let resp_changed = resp_key != self.last_applied_responsive;
        if size_changed || split_changed || dt_changed || resp_changed {
            bring_hud_to_top(&self.hud_webview);
            if let Some(vis) = self.pool.visible_webview() {
                place_behind_hud(vis, &self.hud_webview);
            }
            if let Some(ref dt_wv) = self.devtools_webview {
                let _ = dt_wv.set_visible(dt_visible);
                if dt_visible {
                    place_behind_hud(dt_wv, &self.hud_webview);
                }
            }
            if let Some(ref comp_wv) = self.responsive_companion_webview {
                let comp_vis = companion_opt.is_some();
                let _ = comp_wv.set_visible(comp_vis);
                if comp_vis {
                    place_behind_hud(comp_wv, &self.hud_webview);
                }
            }
            if let Some(ref peek_wv) = self.peek_webview {
                let _ = peek_wv.set_visible(true);
                place_behind_hud(peek_wv, &self.hud_webview);
            }
        }
        if bounds_changed || split_changed || dt_changed || resp_changed {
            if let Some(ref peek_wv) = self.peek_webview {
                sync_webview_bounds_rect(peek_wv, self.peek_card_bounds());
            }
            if let Some(sid) = effective_split_id {
                let (left_b, right_b) = self.split_pane_bounds();
                self.pool
                    .show_secondary_tab(sid, right_b, Some(&self.hud_webview));
                self.pool.resize_split(left_b, right_b);
            } else {
                self.pool.hide_secondary_tab();
                self.pool.resize_all(target_page_bounds);
            }
            if let (Some(ref dt_wv), Some(dt_b)) = (&self.devtools_webview, dt_bounds_opt) {
                sync_webview_bounds_rect(dt_wv, dt_b);
            }
            if let (Some(ref comp_wv), Some((comp_b, comp_scale))) =
                (&self.responsive_companion_webview, companion_opt)
            {
                sync_webview_bounds_rect(comp_wv, comp_b);
                let csig = ((comp_scale * 1000.0).round() as u32, net_id, scheme_id);
                if self.last_companion_emulated_sig != Some(csig) {
                    cdp::apply_windows_responsive_emulation(
                        comp_wv,
                        1280,
                        800,
                        1.0,
                        false,
                        comp_scale,
                        &self.responsive.network,
                        &self.responsive.color_scheme,
                    );
                    self.last_companion_emulated_sig = Some(csig);
                }
            }
            self.last_applied_content_bounds = self.content_bounds;
            self.last_applied_split = split_key;
            self.last_applied_devtools = dt_key;
            self.last_applied_responsive = resp_key;
        }
        self.sync_responsive_cdp(eff_resp_scale, false);
    }
}
