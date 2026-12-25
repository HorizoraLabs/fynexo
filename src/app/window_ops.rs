//! Layout computation, DevTools docking, Split View geometry, and HUD script
//! dispatch helpers for `BrowserWindow`.

#[cfg(target_os = "windows")]
use std::collections::HashSet;
#[cfg(target_os = "windows")]
use wry::{MemoryUsageLevel, WebViewExtWindows};

#[cfg(target_os = "windows")]
use crate::util::LockExt;

#[cfg(target_os = "windows")]
use super::cdp;
#[cfg(target_os = "windows")]
use super::responsive::{responsive_network_id, responsive_scheme_id};
#[cfg(target_os = "windows")]
use super::webview::{
    apply_hud_window_region, bring_hud_to_top, compute_content_bounds, compute_frame_cutout,
    estimate_initial_regions, logical_regions_to_physical, place_behind_hud, sync_webview_bounds,
    sync_webview_bounds_rect,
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
    pub(super) fn effective_split_tree(&self) -> Option<super::split_tree::SplitNode> {
        let tree = self.split_tree.as_ref()?;
        if !tree.contains(self.active_tab_id) {
            return None;
        }
        let pruned = tree.clone().prune_to_valid(&|tid| self.pool.contains(tid))?;
        if pruned.leaf_count() >= 2 {
            Some(pruned)
        } else {
            None
        }
    }

    #[cfg(target_os = "windows")]
    pub(super) fn split_group_tabs(&self) -> Vec<usize> {
        self.split_tree
            .as_ref()
            .filter(|t| t.leaf_count() >= 2)
            .map(|t| t.leaf_ids())
            .unwrap_or_default()
    }

    #[cfg(target_os = "windows")]
    pub(super) fn has_active_split(&self) -> bool {
        self.effective_split_tree().is_some()
    }

    #[cfg(target_os = "windows")]
    pub(super) fn is_tab_in_active_split(&self, tid: usize) -> bool {
        self.effective_split_tree()
            .is_some_and(|t| t.contains(tid))
    }

    #[cfg(target_os = "windows")]
    pub(super) fn split_pane_layout(&self) -> Vec<(usize, ContentBounds)> {
        let Some(tree) = self.effective_split_tree() else {
            return Vec::new();
        };
        let (cb, _) = self.devtools_layout_metrics();
        let sf = self.window.scale_factor().max(0.1);
        let gap = (6.0 * sf).round().max(4.0) as u32;
        let min_pane = (110.0 * sf).round().max(64.0) as u32;
        tree.compute_layout(cb, gap, min_pane)
    }

    #[cfg(target_os = "windows")]
    pub(super) fn pane_bounds_for_tab(&self, tab_id: usize) -> ContentBounds {
        for (tid, b) in self.split_pane_layout() {
            if tid == tab_id {
                return b;
            }
        }
        self.primary_content_bounds()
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
        let layout = self.split_pane_layout();
        if let Some((_, b)) = layout.iter().find(|(id, _)| *id == self.active_tab_id) {
            *b
        } else if let Some((_, b)) = layout.first() {
            *b
        } else {
            self.responsive_viewport_metrics(self.devtools_layout_metrics().0).0
        }
    }

    #[cfg(target_os = "windows")]
    pub(super) fn sync_split_hud_state(&self, bridge_tok_js: &str) {
        let eff_tree = self.effective_split_tree();
        let active_tabs = eff_tree
            .as_ref()
            .map(|t| t.leaf_ids())
            .unwrap_or_default();
        let group_tabs = self.split_group_tabs();
        let legacy_sid = active_tabs
            .iter()
            .copied()
            .find(|&tid| tid != self.active_tab_id)
            .unwrap_or(0);
        let ratio = eff_tree.as_ref().map(|t| t.root_ratio()).unwrap_or(0.5);
        let active_json = serde_json::to_string(&active_tabs).unwrap_or_else(|_| "[]".to_string());
        let group_json = serde_json::to_string(&group_tabs).unwrap_or_else(|_| "[]".to_string());
        let tree_json = match eff_tree {
            Some(ref tree) => serde_json::to_string(tree).unwrap_or_else(|_| "null".to_string()),
            None => "null".to_string(),
        };
        let script = format!(
            "window.__fynexo_set_split_state__ && window.__fynexo_set_split_state__({}, {:.4}, {}, {}, {}, {});",
            legacy_sid, ratio, active_json, group_json, tree_json, bridge_tok_js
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
        let focus_tab = self.should_focus_content();
        #[cfg(target_os = "windows")]
        {
            let layout = self.split_pane_layout();
            if layout.len() >= 2 && layout.iter().any(|(tid, _)| *tid == id) {
                self.pool
                    .show_split_panes(&layout, id, Some(&self.hud_webview), focus_tab);
                return;
            }
            self.pool.hide_extra_visible_tabs();
            let cbounds = self.primary_content_bounds();
            self.pool
                .reveal_tab(id, cbounds, Some(&self.hud_webview), focus_tab, bridge_tok_js);
        }
        #[cfg(not(target_os = "windows"))]
        {
            let cbounds = self.content_bounds_val();
            self.pool
                .reveal_tab(id, cbounds, None, focus_tab, bridge_tok_js);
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
        let frame_cutout = if self.window.fullscreen().is_none() {
            compute_frame_cutout(self.content_bounds, sf, self.hud_frame_radius)
        } else {
            None
        };
        let side_web_cutout = self.side_web_bounds.map(|b| {
            let r = if frame_cutout.is_some() && self.hud_frame_radius > 0.5 {
                let border_px = sf.floor().max(1.0) as i32;
                ((self.hud_frame_radius * sf).round() as i32 - border_px).max(1)
            } else {
                0
            };
            super::webview::HudRegionRect {
                x: b.x,
                y: b.y,
                w: b.width as i32,
                h: b.height as i32,
                r,
            }
        });
        if phys != self.last_applied_phys_regions
            || frame_cutout != self.last_applied_frame_cutout
            || side_web_cutout != self.last_applied_side_web_cutout
            || self.hud_chrome_count != self.last_applied_chrome_count
            || size_changed
        {
            apply_hud_window_region(
                &self.hud_webview,
                &phys,
                self.hud_chrome_count,
                sz.width,
                sz.height,
                frame_cutout,
                side_web_cutout,
            );
            self.last_applied_phys_regions = phys;
            self.last_applied_frame_cutout = frame_cutout;
            self.last_applied_side_web_cutout = side_web_cutout;
            self.last_applied_chrome_count = self.hud_chrome_count;
        }
        let effective_tree = self.effective_split_tree();
        let effective_split = effective_tree
            .as_ref()
            .map(|t| t.leaf_ids())
            .unwrap_or_default();
        let has_split = effective_split.len() >= 2;
        let split_key: Vec<u64> = effective_tree
            .as_ref()
            .map(|t| t.layout_signature())
            .unwrap_or_default();
        let (eff_page_bounds, dt_bounds_opt) = self.devtools_layout_metrics();
        let (target_page_bounds, eff_resp_scale, companion_opt) = if has_split {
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
            && !has_split;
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
        let current_extra_mismatch = if has_split {
            effective_split.iter().any(|&tid| !self.pool.is_visible_tab(tid))
                || (self.pool.extra_visible_ids().len() + 1 != effective_split.len())
        } else {
            !self.pool.extra_visible_ids().is_empty()
        };
        let split_changed = split_key != self.last_applied_split || current_extra_mismatch;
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
            if let Some(ref sp_wv) = self.side_web_webview {
                let vis = self.side_web_bounds.is_some();
                let _ = sp_wv.set_visible(vis);
                if vis {
                    place_behind_hud(sp_wv, &self.hud_webview);
                }
            }
        }
        if bounds_changed || split_changed || dt_changed || resp_changed {
            if let Some(ref peek_wv) = self.peek_webview {
                sync_webview_bounds_rect(peek_wv, self.peek_card_bounds());
            }
            if let (Some(ref sp_wv), Some(sp_b)) = (&self.side_web_webview, self.side_web_bounds) {
                sync_webview_bounds_rect(sp_wv, sp_b);
            }
            if has_split {
                let layout = self.split_pane_layout();
                self.pool.show_split_panes(
                    &layout,
                    self.active_tab_id,
                    Some(&self.hud_webview),
                    false,
                );
                self.pool.resize_split_panes(&layout);
            } else {
                self.pool.hide_extra_visible_tabs();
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

    /// Transitions all window WebViews to low-memory tier, suspends quiet background tabs,
    /// and releases the recycled `about:blank` controller when minimized.
    #[cfg(target_os = "windows")]
    pub(super) fn enter_minimized_low_memory(&mut self) {
        self.pool.set_all_memory_low();
        let _ = self.hud_webview.set_memory_usage_level(MemoryUsageLevel::Low);
        if let Some(ref comp) = self.responsive_companion_webview {
            let _ = comp.set_memory_usage_level(MemoryUsageLevel::Low);
        }
        if let Some(ref peek) = self.peek_webview {
            let _ = peek.set_memory_usage_level(MemoryUsageLevel::Low);
        }
        if let Some(ref sp_wv) = self.side_web_webview {
            let _ = sp_wv.set_memory_usage_level(MemoryUsageLevel::Low);
        }
        let tabs = self.tab_manager.lock_safe().tabs.clone();
        let protected: HashSet<usize> = self.auto_reload_tabs.keys().copied().collect();
        let _ = self.pool.suspend_quiet_background_tabs(
            &tabs,
            self.active_tab_id,
            std::time::Duration::ZERO,
            &protected,
            &self.loading_tabs,
        );
        let _ = self.pool.release_idle_webview();
    }

    /// Restores foreground WebViews to normal memory tier and resumes them after unminimizing.
    #[cfg(target_os = "windows")]
    pub(super) fn restore_from_minimized(&mut self) {
        let _ = self
            .hud_webview
            .set_memory_usage_level(MemoryUsageLevel::Normal);
        if let Some(ref comp) = self.responsive_companion_webview {
            let _ = comp.set_memory_usage_level(MemoryUsageLevel::Normal);
        }
        if let Some(ref peek) = self.peek_webview {
            let _ = peek.set_memory_usage_level(MemoryUsageLevel::Normal);
        }
        if let Some(ref sp_wv) = self.side_web_webview {
            let _ = sp_wv.set_memory_usage_level(MemoryUsageLevel::Normal);
        }
        self.pool.restore_visible_webviews();
    }
}
