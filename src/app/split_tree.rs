//! Binary split-tree layout for flexible multi-pane Split View (up to 4 panes).
//!
//! Supports arbitrary combinations of horizontal (left|right) and vertical
//! (top/bottom) splits: 2x2 grids, 1+2 / 2+1 layouts (top 1 bottom 2, left 1
//! right 2, etc.), 3-column / 3-row strips, and per-seam resize ratios.

#[cfg(target_os = "windows")]
use super::webview::ContentBounds;

pub const MAX_SPLIT_PANES: usize = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SplitAxis {
    /// Children placed side-by-side (`first` on left, `second` on right).
    Horizontal,
    /// Children stacked vertically (`first` on top, `second` on bottom).
    Vertical,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum SplitNode {
    Leaf {
        tab_id: usize,
    },
    Split {
        id: u32,
        axis: SplitAxis,
        ratio: f64,
        first: Box<SplitNode>,
        second: Box<SplitNode>,
    },
}

impl SplitNode {
    pub fn pair(
        first_tab: usize,
        second_tab: usize,
        axis: SplitAxis,
        next_id: &mut u32,
    ) -> Self {
        let id = *next_id;
        *next_id = next_id.wrapping_add(1).max(1);
        SplitNode::Split {
            id,
            axis,
            ratio: 0.5,
            first: Box::new(SplitNode::Leaf { tab_id: first_tab }),
            second: Box::new(SplitNode::Leaf { tab_id: second_tab }),
        }
    }

    pub fn leaf_ids(&self) -> Vec<usize> {
        let mut out = Vec::with_capacity(MAX_SPLIT_PANES);
        self.collect_leaves(&mut out);
        out
    }

    fn collect_leaves(&self, out: &mut Vec<usize>) {
        match self {
            SplitNode::Leaf { tab_id } => out.push(*tab_id),
            SplitNode::Split { first, second, .. } => {
                first.collect_leaves(out);
                second.collect_leaves(out);
            }
        }
    }

    pub fn leaf_count(&self) -> usize {
        match self {
            SplitNode::Leaf { .. } => 1,
            SplitNode::Split { first, second, .. } => first.leaf_count() + second.leaf_count(),
        }
    }

    pub fn contains(&self, target: usize) -> bool {
        match self {
            SplitNode::Leaf { tab_id } => *tab_id == target,
            SplitNode::Split { first, second, .. } => {
                first.contains(target) || second.contains(target)
            }
        }
    }

    /// Remove `target` leaf and collapse its parent split into the remaining sibling.
    /// Returns `None` if removing `target` empties the entire tree.
    pub fn remove_tab(self, target: usize) -> Option<SplitNode> {
        match self {
            SplitNode::Leaf { tab_id } => {
                if tab_id == target {
                    None
                } else {
                    Some(SplitNode::Leaf { tab_id })
                }
            }
            SplitNode::Split {
                id,
                axis,
                ratio,
                first,
                second,
            } => {
                let left = first.remove_tab(target);
                let right = second.remove_tab(target);
                match (left, right) {
                    (Some(l), Some(r)) => Some(SplitNode::Split {
                        id,
                        axis,
                        ratio,
                        first: Box::new(l),
                        second: Box::new(r),
                    }),
                    (Some(only), None) | (None, Some(only)) => Some(only),
                    (None, None) => None,
                }
            }
        }
    }

    /// Keep only leaves satisfying `keep`, collapsing single-child splits.
    pub fn prune_to_valid<F>(self, keep: &F) -> Option<SplitNode>
    where
        F: Fn(usize) -> bool,
    {
        match self {
            SplitNode::Leaf { tab_id } => {
                if keep(tab_id) {
                    Some(SplitNode::Leaf { tab_id })
                } else {
                    None
                }
            }
            SplitNode::Split {
                id,
                axis,
                ratio,
                first,
                second,
            } => {
                let left = first.prune_to_valid(keep);
                let right = second.prune_to_valid(keep);
                match (left, right) {
                    (Some(l), Some(r)) => Some(SplitNode::Split {
                        id,
                        axis,
                        ratio,
                        first: Box::new(l),
                        second: Box::new(r),
                    }),
                    (Some(only), None) | (None, Some(only)) => Some(only),
                    (None, None) => None,
                }
            }
        }
    }

    /// Split the leaf `target_tab_id` into two panes with `new_tab_id` placed on `side`
    /// (`"left"`, `"right"`, `"top"`, or `"bottom"`).
    pub fn split_leaf(
        &mut self,
        target_tab_id: usize,
        new_tab_id: usize,
        side: &str,
        next_id: &mut u32,
    ) -> bool {
        match self {
            SplitNode::Leaf { tab_id } => {
                if *tab_id != target_tab_id {
                    return false;
                }
                let (axis, place_first) = match side {
                    "left" => (SplitAxis::Horizontal, true),
                    "top" => (SplitAxis::Vertical, true),
                    "bottom" => (SplitAxis::Vertical, false),
                    _ => (SplitAxis::Horizontal, false),
                };
                let (first_tab, second_tab) = if place_first {
                    (new_tab_id, target_tab_id)
                } else {
                    (target_tab_id, new_tab_id)
                };
                *self = SplitNode::pair(first_tab, second_tab, axis, next_id);
                true
            }
            SplitNode::Split { first, second, .. } => {
                first.split_leaf(target_tab_id, new_tab_id, side, next_id)
                    || second.split_leaf(target_tab_id, new_tab_id, side, next_id)
            }
        }
    }

    /// Add a tab cleanly via menu/button ("Add to Split View"):
    /// - 2 panes -> splits the rightmost/bottommost pane along the same axis (3 cols / 3 rows)
    /// - 3 panes -> splits the largest-share pane along the perpendicular axis (2x2 / 1+2+1)
    pub fn add_tab_auto(&mut self, new_tab_id: usize, next_id: &mut u32) -> bool {
        if self.leaf_count() >= MAX_SPLIT_PANES || self.contains(new_tab_id) {
            return false;
        }
        // Pick the leaf with the shallowest depth (largest area) — rightmost on tie.
        let (target_id, parent_axis) = self.shallowest_leaf(0, SplitAxis::Horizontal);
        let side = if self.leaf_count() == 2 {
            match parent_axis {
                SplitAxis::Horizontal => "right",
                SplitAxis::Vertical => "bottom",
            }
        } else {
            match parent_axis {
                SplitAxis::Horizontal => "bottom",
                SplitAxis::Vertical => "right",
            }
        };
        self.split_leaf(target_id, new_tab_id, side, next_id)
    }

    fn shallowest_leaf(&self, depth: usize, current_axis: SplitAxis) -> (usize, SplitAxis) {
        match self {
            SplitNode::Leaf { tab_id } => (*tab_id, current_axis),
            SplitNode::Split {
                axis,
                first,
                second,
                ..
            } => {
                let d1 = first.min_depth();
                let d2 = second.min_depth();
                if d2 <= d1 {
                    second.shallowest_leaf(depth + 1, *axis)
                } else {
                    first.shallowest_leaf(depth + 1, *axis)
                }
            }
        }
    }

    fn min_depth(&self) -> usize {
        match self {
            SplitNode::Leaf { .. } => 0,
            SplitNode::Split { first, second, .. } => 1 + first.min_depth().min(second.min_depth()),
        }
    }

    pub fn set_ratio(&mut self, node_id: u32, ratio: f64) -> bool {
        match self {
            SplitNode::Leaf { .. } => false,
            SplitNode::Split {
                id,
                ratio: r,
                first,
                second,
                ..
            } => {
                if *id == node_id {
                    *r = ratio.clamp(0.15, 0.85);
                    return true;
                }
                first.set_ratio(node_id, ratio) || second.set_ratio(node_id, ratio)
            }
        }
    }

    /// Fallback for legacy callers that only pass `ratio` without a `node_id`.
    pub fn set_root_ratio(&mut self, ratio: f64) -> bool {
        if let SplitNode::Split { ratio: r, .. } = self {
            *r = ratio.clamp(0.15, 0.85);
            true
        } else {
            false
        }
    }

    pub fn root_ratio(&self) -> f64 {
        match self {
            SplitNode::Split { ratio, .. } => ratio.clamp(0.15, 0.85),
            SplitNode::Leaf { .. } => 0.5,
        }
    }

    /// Rotate all leaf tab IDs left by 1 while keeping the split tree geometry intact.
    pub fn rotate_leaves(&mut self) {
        let mut ids = self.leaf_ids();
        if ids.len() < 2 {
            return;
        }
        ids.rotate_left(1);
        let mut iter = ids.into_iter();
        self.assign_leaves(&mut iter);
    }

    fn assign_leaves(&mut self, iter: &mut impl Iterator<Item = usize>) {
        match self {
            SplitNode::Leaf { tab_id } => {
                if let Some(next) = iter.next() {
                    *tab_id = next;
                }
            }
            SplitNode::Split { first, second, .. } => {
                first.assign_leaves(iter);
                second.assign_leaves(iter);
            }
        }
    }

    /// Compact deterministic signature used to detect layout changes.
    pub fn layout_signature(&self) -> Vec<u64> {
        let mut sig = Vec::new();
        self.write_signature(&mut sig);
        sig
    }

    fn write_signature(&self, out: &mut Vec<u64>) {
        match self {
            SplitNode::Leaf { tab_id } => {
                out.push(0);
                out.push(*tab_id as u64);
            }
            SplitNode::Split {
                id,
                axis,
                ratio,
                first,
                second,
            } => {
                out.push(if *axis == SplitAxis::Horizontal { 1 } else { 2 });
                out.push(*id as u64);
                out.push((ratio.clamp(0.15, 0.85) * 1000.0).round() as u64);
                first.write_signature(out);
                second.write_signature(out);
            }
        }
    }

    #[cfg(target_os = "windows")]
    pub fn compute_layout(
        &self,
        bounds: ContentBounds,
        gap: u32,
        min_pane_px: u32,
    ) -> Vec<(usize, ContentBounds)> {
        let mut out = Vec::with_capacity(MAX_SPLIT_PANES);
        self.collect_layout(bounds, gap, min_pane_px, &mut out);
        out
    }

    #[cfg(target_os = "windows")]
    fn collect_layout(
        &self,
        bounds: ContentBounds,
        gap: u32,
        min_pane_px: u32,
        out: &mut Vec<(usize, ContentBounds)>,
    ) {
        match self {
            SplitNode::Leaf { tab_id } => out.push((*tab_id, bounds)),
            SplitNode::Split {
                axis,
                ratio,
                first,
                second,
                ..
            } => {
                let r = ratio.clamp(0.15, 0.85);
                match axis {
                    SplitAxis::Horizontal => {
                        if bounds.width <= gap + 2 {
                            first.collect_layout(bounds, gap, min_pane_px, out);
                            second.collect_layout(bounds, gap, min_pane_px, out);
                            return;
                        }
                        let avail = bounds.width.saturating_sub(gap);
                        let min_s = min_pane_px.min(avail / 2).max(1);
                        let max_s = avail.saturating_sub(min_s).max(min_s);
                        let first_w = ((avail as f64) * r)
                            .round()
                            .clamp(min_s as f64, max_s as f64)
                            as u32;
                        let second_w = avail.saturating_sub(first_w).max(1);
                        let b1 = ContentBounds {
                            x: bounds.x,
                            y: bounds.y,
                            width: first_w,
                            height: bounds.height,
                        };
                        let b2 = ContentBounds {
                            x: bounds.x + (first_w + gap) as i32,
                            y: bounds.y,
                            width: second_w,
                            height: bounds.height,
                        };
                        first.collect_layout(b1, gap, min_pane_px, out);
                        second.collect_layout(b2, gap, min_pane_px, out);
                    }
                    SplitAxis::Vertical => {
                        if bounds.height <= gap + 2 {
                            first.collect_layout(bounds, gap, min_pane_px, out);
                            second.collect_layout(bounds, gap, min_pane_px, out);
                            return;
                        }
                        let avail = bounds.height.saturating_sub(gap);
                        let min_s = min_pane_px.min(avail / 2).max(1);
                        let max_s = avail.saturating_sub(min_s).max(min_s);
                        let first_h = ((avail as f64) * r)
                            .round()
                            .clamp(min_s as f64, max_s as f64)
                            as u32;
                        let second_h = avail.saturating_sub(first_h).max(1);
                        let b1 = ContentBounds {
                            x: bounds.x,
                            y: bounds.y,
                            width: bounds.width,
                            height: first_h,
                        };
                        let b2 = ContentBounds {
                            x: bounds.x,
                            y: bounds.y + (first_h + gap) as i32,
                            width: bounds.width,
                            height: second_h,
                        };
                        first.collect_layout(b1, gap, min_pane_px, out);
                        second.collect_layout(b2, gap, min_pane_px, out);
                    }
                }
            }
        }
    }
}
