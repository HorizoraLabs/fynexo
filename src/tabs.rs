use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

use crate::config::data_dir;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct TabGroup {
    pub id: String,
    pub title: String,
    pub color: String,
    #[serde(default)]
    pub collapsed: bool,
}

fn is_false(v: &bool) -> bool {
    !*v
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TabNavEntry {
    pub url: String,
    pub title: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TabItem {
    pub id: usize,
    pub title: String,
    pub url: String,
    pub is_active: bool,
    #[serde(default)]
    pub scroll_y: f64,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub background_play: bool,
    #[serde(default)]
    pub muted: bool,
    #[serde(default)]
    pub playing_audio: bool,
    #[serde(default)]
    pub suspended: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub group_id: String,
    #[serde(default, skip_serializing_if = "is_false")]
    pub private_ephemeral: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub container: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub nav_history: Vec<TabNavEntry>,
    #[serde(default)]
    pub nav_index: usize,
}

/// Strictly normalizes a Multi-Account Container ID so it is safe as a folder name.
pub fn normalize_container_id(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "work" => "work".to_string(),
        "personal" => "personal".to_string(),
        "dev" => "dev".to_string(),
        "shopping" => "shopping".to_string(),
        _ => String::new(),
    }
}

impl TabItem {
    fn seed_history(&mut self) {
        if self.nav_history.is_empty() && !self.url.trim().is_empty() {
            self.nav_history.push(TabNavEntry {
                url: self.url.clone(),
                title: self.title.clone(),
            });
            self.nav_index = 0;
        } else if !self.nav_history.is_empty() {
            self.nav_index = self.nav_index.min(self.nav_history.len() - 1);
        }
    }

    fn record_nav_url(&mut self, url: &str) {
        self.seed_history();
        let norm_new = crate::config::normalize_url_key(url);
        if let Some(cur) = self.nav_history.get(self.nav_index) {
            if crate::config::normalize_url_key(&cur.url).eq_ignore_ascii_case(norm_new) {
                return;
            }
        }
        if self.nav_index > 0 {
            if let Some(prev) = self.nav_history.get(self.nav_index - 1) {
                if crate::config::normalize_url_key(&prev.url).eq_ignore_ascii_case(norm_new) {
                    self.nav_index -= 1;
                    return;
                }
            }
        }
        if let Some(next) = self.nav_history.get(self.nav_index + 1) {
            if crate::config::normalize_url_key(&next.url).eq_ignore_ascii_case(norm_new) {
                self.nav_index += 1;
                return;
            }
        }
        if self.nav_index + 1 < self.nav_history.len() {
            self.nav_history.truncate(self.nav_index + 1);
        }
        self.nav_history.push(TabNavEntry {
            url: url.to_string(),
            title: initial_title_for(url),
        });
        if self.nav_history.len() > 30 {
            let excess = self.nav_history.len() - 30;
            self.nav_history.drain(0..excess);
        }
        self.nav_index = self.nav_history.len().saturating_sub(1);
    }

    fn sync_current_nav_title(&mut self) {
        self.seed_history();
        if let Some(cur) = self.nav_history.get_mut(self.nav_index) {
            cur.title = self.title.clone();
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WorkspaceSnapshot {
    pub name: String,
    pub tabs: Vec<TabItem>,
    pub active_id: usize,
    pub updated_at: u64,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub groups: Vec<TabGroup>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ClosedTabEntry {
    pub title: String,
    pub url: String,
    #[serde(skip)]
    pub scroll_y: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TabState {
    pub tabs: Vec<TabItem>,
    pub active_id: usize,
    #[serde(default)]
    pub closed_count: usize,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub closed_tabs: Vec<ClosedTabEntry>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub groups: Vec<TabGroup>,
}

pub struct TabManager {
    pub tabs: Vec<TabItem>,
    pub groups: Vec<TabGroup>,
    pub active_id: usize,
    counter: usize,
    closed_tabs: Vec<ClosedTabEntry>,
    incognito: bool,
    persist_session: bool,
    filter_nsfw_session: bool,
    new_tab_position: String,
    close_tab_focus: String,
    tab_mru: Vec<usize>,
}

fn normalize_group_color(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "purple" | "emerald" | "amber" | "rose" | "cyan" | "blue" => {
            raw.trim().to_ascii_lowercase()
        }
        _ => "blue".to_string(),
    }
}

#[inline]
fn initial_title_for(url: &str) -> String {
    if url.starts_with("fynexo://newtab") {
        "Start page".to_string()
    } else if url.starts_with("fynexo://settings") {
        "Preferences".to_string()
    } else if url.starts_with("fynexo://history") {
        "History".to_string()
    } else if url.starts_with("fynexo://bookmarks") {
        "Bookmarks".to_string()
    } else if url.starts_with("fynexo://downloads") {
        "Downloads".to_string()
    } else if url.starts_with("fynexo://notes") {
        "Notes".to_string()
    } else if let Some(rest) = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))
    {
        let raw_host = rest
            .split(['/', '?', '#'])
            .next()
            .unwrap_or("")
            .split(':')
            .next()
            .unwrap_or("");
        let host = raw_host.strip_prefix("www.").unwrap_or(raw_host);
        if !host.is_empty() {
            host.to_string()
        } else {
            "New tab".to_string()
        }
    } else {
        "New tab".to_string()
    }
}

impl TabManager {
    pub fn session_path() -> PathBuf {
        data_dir().join("fynexo_session.json")
    }

    pub fn new(homepage: &str, incognito: bool) -> Self {
        Self::new_with_urls(&[homepage.to_string()], incognito)
    }

    pub fn new_with_urls(urls: &[String], incognito: bool) -> Self {
        let cleaned: Vec<&str> = urls
            .iter()
            .map(|u| u.trim())
            .filter(|u| !u.is_empty())
            .collect();
        let list: Vec<&str> = if cleaned.is_empty() {
            vec!["fynexo://newtab"]
        } else {
            cleaned
        };
        let tabs: Vec<TabItem> = list
            .iter()
            .enumerate()
            .map(|(idx, u)| {
                let title = initial_title_for(u);
                TabItem {
                    id: idx + 1,
                    title: title.clone(),
                    url: (*u).to_string(),
                    is_active: idx == 0,
                    scroll_y: 0.0,
                    pinned: false,
                    background_play: false,
                    muted: false,
                    playing_audio: false,
                    suspended: idx != 0,
                    group_id: String::new(),
                    private_ephemeral: false,
                    nav_history: vec![TabNavEntry {
                        url: (*u).to_string(),
                        title,
                    }],
                    nav_index: 0,
                    container: String::new(),
                }
            })
            .collect();
        let counter = tabs.len();
        Self {
            tabs,
            groups: Vec::new(),
            active_id: 1,
            counter,
            closed_tabs: Vec::new(),
            incognito,
            persist_session: true,
            filter_nsfw_session: true,
            new_tab_position: "end".to_string(),
            close_tab_focus: "right".to_string(),
            tab_mru: vec![1],
        }
    }

    pub fn load_or_new(homepage: &str, restore_session: bool, incognito: bool) -> Self {
        if restore_session {
            let path = Self::session_path();
            if path.exists() {
                if let Ok(raw) = fs::read_to_string(&path) {
                    if let Ok(mut state) = serde_json::from_str::<TabState>(&raw) {
                        state.tabs.retain(|t| !t.private_ephemeral);
                        if !state.tabs.is_empty() {
                            let max_id = state.tabs.iter().map(|t| t.id).max().unwrap_or(1);
                            let active_exists = state.tabs.iter().any(|t| t.id == state.active_id);
                            if !active_exists {
                                state.active_id = state.tabs.last().map(|t| t.id).unwrap_or(1);
                            }
                            for t in &mut state.tabs {
                                t.is_active = t.id == state.active_id;
                                t.playing_audio = false;
                                t.suspended = t.id != state.active_id;
                            }
                            state.tabs.sort_by_key(|t| !t.pinned);
                            let mut mgr = Self {
                                tabs: state.tabs,
                                groups: state.groups,
                                active_id: state.active_id,
                                counter: max_id.max(1),
                                closed_tabs: Vec::new(),
                                incognito,
                                persist_session: true,
                                filter_nsfw_session: true,
                                new_tab_position: "end".to_string(),
                                close_tab_focus: "right".to_string(),
                                tab_mru: vec![state.active_id],
                            };
                            mgr.prune_empty_groups();
                            return mgr;
                        }
                    }
                }
            }
        }
        let fresh = Self::new(homepage, incognito);
        fresh.save();
        fresh
    }

    pub fn set_incognito(&mut self, incognito: bool) {
        self.incognito = incognito;
    }

    pub fn is_incognito(&self) -> bool {
        self.incognito
    }

    pub fn set_persist_session(&mut self, persist: bool) {
        self.persist_session = persist;
    }

    pub fn set_filter_nsfw_session(&mut self, enabled: bool) {
        if self.filter_nsfw_session != enabled {
            self.filter_nsfw_session = enabled;
            self.save();
        }
    }

    pub fn set_tab_behavior(&mut self, new_pos: &str, close_focus: &str) {
        self.new_tab_position = if new_pos.trim().eq_ignore_ascii_case("after_active") {
            "after_active".to_string()
        } else {
            "end".to_string()
        };
        self.close_tab_focus = match close_focus.trim().to_ascii_lowercase().as_str() {
            "left" => "left".to_string(),
            "mru" => "mru".to_string(),
            _ => "right".to_string(),
        };
    }

    fn touch_mru(&mut self, id: usize) {
        self.tab_mru.retain(|&x| x != id);
        self.tab_mru.push(id);
        if self.tab_mru.len() > 64 {
            let excess = self.tab_mru.len() - 64;
            self.tab_mru.drain(0..excess);
        }
    }

    pub fn set_tab_private_ephemeral(&mut self, id: usize, ephemeral: bool) -> bool {
        if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
            if t.private_ephemeral != ephemeral {
                t.private_ephemeral = ephemeral;
                self.save();
                return true;
            }
        }
        false
    }

    pub fn persistable_state(&self) -> TabState {
        let mut tabs: Vec<TabItem> = self
            .tabs
            .iter()
            .filter(|t| !t.private_ephemeral)
            .cloned()
            .collect();
        if tabs.is_empty() {
            tabs.push(TabItem {
                id: 1,
                title: initial_title_for("fynexo://newtab"),
                url: "fynexo://newtab".to_string(),
                is_active: true,
                scroll_y: 0.0,
                pinned: false,
                background_play: false,
                muted: false,
                playing_audio: false,
                suspended: false,
                group_id: String::new(),
                private_ephemeral: false,
                container: String::new(),
                nav_history: Vec::new(),
                nav_index: 0,
            });
        }
        let active_id = if tabs.iter().any(|t| t.id == self.active_id) {
            self.active_id
        } else {
            tabs.last().map(|t| t.id).unwrap_or(1)
        };
        for t in &mut tabs {
            t.is_active = t.id == active_id;
            t.nav_history.clear();
            t.nav_index = 0;
        }
        let valid_groups: Vec<TabGroup> = self
            .groups
            .iter()
            .filter(|g| tabs.iter().any(|t| t.group_id == g.id))
            .cloned()
            .collect();
        TabState {
            tabs,
            active_id,
            closed_count: self.closed_tabs.len(),
            closed_tabs: Vec::new(),
            groups: valid_groups,
        }
    }

    pub fn save(&self) {
        if self.incognito || !self.persist_session {
            return;
        }
        let state = self.persistable_state();
        if let Ok(json) = serde_json::to_string(&state) {
            crate::util::schedule_atomic_write(
                Self::session_path(),
                json.into_bytes(),
                std::time::Duration::from_millis(350),
            );
        }
    }

    pub fn get_state(&self) -> TabState {
        let mut recent = self.closed_tabs.clone();
        recent.reverse(); // Newest closed tab first for UI display
        TabState {
            tabs: self.tabs.clone(),
            active_id: self.active_id,
            closed_count: self.closed_tabs.len(),
            closed_tabs: recent,
            groups: self.groups.clone(),
        }
    }

    fn prune_empty_groups(&mut self) {
        let valid_ids: Vec<String> = self
            .groups
            .iter()
            .filter(|g| self.tabs.iter().any(|t| !t.pinned && t.group_id == g.id))
            .map(|g| g.id.clone())
            .collect();
        self.groups.retain(|g| valid_ids.contains(&g.id));
        for t in &mut self.tabs {
            if t.pinned || (!t.group_id.is_empty() && !valid_ids.contains(&t.group_id)) {
                t.group_id.clear();
            }
        }
    }

    fn cluster_group_tabs(&mut self, gid: &str) {
        if gid.is_empty() {
            return;
        }
        let Some(first_pos) = self.tabs.iter().position(|t| t.group_id == gid) else {
            return;
        };
        let mut grouped = Vec::new();
        let mut rest = Vec::with_capacity(self.tabs.len());
        for t in self.tabs.drain(..) {
            if t.group_id == gid {
                grouped.push(t);
            } else {
                rest.push(t);
            }
        }
        let insert_at = first_pos.min(rest.len());
        for (i, t) in grouped.into_iter().enumerate() {
            rest.insert(insert_at + i, t);
        }
        self.tabs = rest;
        self.tabs.sort_by_key(|t| !t.pinned);
    }

    pub fn create_tab_group(&mut self, tab_id: usize, title: &str, color: &str) -> Option<String> {
        let tab = self.tabs.iter_mut().find(|t| t.id == tab_id && !t.pinned)?;
        let gid = format!("grp-{}", crate::config::now_unix_secs().wrapping_add(self.counter as u64 + 1));
        self.counter += 1;
        let clean_title = title.trim().chars().take(28).collect::<String>();
        let group = TabGroup {
            id: gid.clone(),
            title: if clean_title.is_empty() {
                "Group".to_string()
            } else {
                clean_title
            },
            color: normalize_group_color(color),
            collapsed: false,
        };
        tab.group_id = gid.clone();
        self.groups.push(group);
        self.prune_empty_groups();
        self.save();
        Some(gid)
    }

    pub fn set_tab_group(&mut self, tab_id: usize, group_id: Option<&str>) -> bool {
        let target_gid = group_id.unwrap_or("").trim().to_string();
        if !target_gid.is_empty() && !self.groups.iter().any(|g| g.id == target_gid) {
            return false;
        }
        let Some(tab) = self.tabs.iter_mut().find(|t| t.id == tab_id && !t.pinned) else {
            return false;
        };
        if tab.group_id == target_gid {
            return false;
        }
        tab.group_id = target_gid.clone();
        if !target_gid.is_empty() {
            self.cluster_group_tabs(&target_gid);
        }
        self.prune_empty_groups();
        self.save();
        true
    }

    pub fn update_tab_group(&mut self, group_id: &str, title: Option<&str>, color: Option<&str>) -> bool {
        let Some(g) = self.groups.iter_mut().find(|g| g.id == group_id) else {
            return false;
        };
        if let Some(t) = title {
            let clean: String = t.trim().chars().take(28).collect();
            if !clean.is_empty() {
                g.title = clean;
            }
        }
        if let Some(c) = color {
            g.color = normalize_group_color(c);
        }
        self.save();
        true
    }

    pub fn toggle_group_collapsed(&mut self, group_id: &str) -> bool {
        let Some(g) = self.groups.iter_mut().find(|g| g.id == group_id) else {
            return false;
        };
        g.collapsed = !g.collapsed;
        self.save();
        true
    }

    pub fn ungroup_tabs(&mut self, group_id: &str) -> bool {
        let had = self.groups.iter().any(|g| g.id == group_id);
        if !had {
            return false;
        }
        for t in &mut self.tabs {
            if t.group_id == group_id {
                t.group_id.clear();
            }
        }
        self.groups.retain(|g| g.id != group_id);
        self.save();
        true
    }

    pub fn close_group_tabs(&mut self, group_id: &str, default_url: &str) -> Option<String> {
        let ids: Vec<usize> = self
            .tabs
            .iter()
            .filter(|t| t.group_id == group_id && !t.pinned)
            .map(|t| t.id)
            .collect();
        if ids.is_empty() {
            return None;
        }
        let mut last_switch = None;
        for tid in ids {
            if let Ok(Some(u)) = self.close_tab(tid, default_url, false) {
                last_switch = Some(u);
            }
        }
        self.prune_empty_groups();
        last_switch
    }

    pub fn active_url(&self) -> String {
        self.tabs
            .iter()
            .find(|t| t.id == self.active_id)
            .map(|t| t.url.clone())
            .unwrap_or_else(|| "fynexo://newtab".to_string())
    }

    pub fn url_and_scroll_for(&self, id: usize) -> (String, f64) {
        self.tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| (t.url.clone(), t.scroll_y))
            .unwrap_or_else(|| ("fynexo://newtab".to_string(), 0.0))
    }

    pub fn tab_meta(&self, id: usize) -> Option<(bool, bool)> {
        self.tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| (t.background_play, t.muted))
    }

    pub fn is_tab_private_ephemeral(&self, id: usize) -> bool {
        self.tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| t.private_ephemeral)
            .unwrap_or(false)
    }

    pub fn close_private_tabs(&mut self, default_url: &str) -> (usize, String, usize) {
        let before = self.tabs.len();
        self.tabs.retain(|t| !t.private_ephemeral);
        let removed = before.saturating_sub(self.tabs.len());
        self.tab_mru
            .retain(|id| self.tabs.iter().any(|t| t.id == *id));
        self.prune_empty_groups();
        if self.tabs.is_empty() {
            let (id, u) = self.new_tab(default_url);
            return (id, u, removed);
        }
        if !self.tabs.iter().any(|t| t.id == self.active_id) {
            let next_id = self
                .tab_mru
                .iter()
                .rev()
                .copied()
                .find(|id| self.tabs.iter().any(|t| t.id == *id))
                .or_else(|| self.tabs.last().map(|t| t.id))
                .unwrap_or(0);
            self.active_id = next_id;
            for t in &mut self.tabs {
                t.is_active = t.id == next_id;
            }
            if next_id > 0 {
                self.touch_mru(next_id);
            }
        }
        self.save();
        let active_url = self.active_url();
        (self.active_id, active_url, removed)
    }

    pub fn new_tab(&mut self, url: &str) -> (usize, String) {
        self.new_tab_with_options(url, true, false)
    }

    pub fn new_tab_in_container(&mut self, url: &str, container: &str) -> (usize, String) {
        let (id, final_url) = self.new_tab_with_options(url, true, false);
        let norm = normalize_container_id(container);
        if !norm.is_empty() {
            if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
                t.container = norm;
            }
            self.save();
        }
        (id, final_url)
    }

    pub fn set_tab_container(&mut self, id: usize, container: &str) {
        let norm = normalize_container_id(container);
        if norm.is_empty() {
            return;
        }
        if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
            if t.container != norm {
                t.container = norm;
                self.save();
            }
        }
    }

    pub fn tab_container(&self, id: usize) -> String {
        self.tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| normalize_container_id(&t.container))
            .unwrap_or_default()
    }

    pub fn new_tab_with_focus(&mut self, url: &str, activate: bool) -> (usize, String) {
        self.new_tab_with_options(url, activate, false)
    }

    pub fn new_tab_with_options(
        &mut self,
        url: &str,
        activate: bool,
        private_ephemeral: bool,
    ) -> (usize, String) {
        self.counter += 1;
        let id = self.counter;
        if activate {
            for t in &mut self.tabs {
                t.is_active = false;
            }
        }
        let init_title = initial_title_for(url);
        let item = TabItem {
            id,
            title: init_title.clone(),
            url: url.to_string(),
            is_active: activate,
            scroll_y: 0.0,
            pinned: false,
            background_play: false,
            muted: false,
            playing_audio: false,
            suspended: !activate,
            group_id: String::new(),
            private_ephemeral,
            nav_history: vec![TabNavEntry {
                url: url.to_string(),
                title: init_title,
            }],
            nav_index: 0,
            container: String::new(),
        };
        if activate {
            if self.new_tab_position == "after_active" {
                let first_unpinned = self.tabs.iter().position(|t| !t.pinned).unwrap_or(self.tabs.len());
                let insert_pos = self
                    .tabs
                    .iter()
                    .position(|t| t.id == self.active_id)
                    .map(|idx| (idx + 1).max(first_unpinned))
                    .unwrap_or(self.tabs.len());
                self.tabs.insert(insert_pos, item);
            } else {
                self.tabs.push(item);
            }
            self.active_id = id;
            self.touch_mru(id);
        } else {
            let first_unpinned = self.tabs.iter().position(|t| !t.pinned).unwrap_or(self.tabs.len());
            let insert_pos = self
                .tabs
                .iter()
                .position(|t| t.id == self.active_id)
                .map(|idx| (idx + 1).max(first_unpinned))
                .unwrap_or(self.tabs.len());
            self.tabs.insert(insert_pos, item);
        }
        self.save();
        (id, url.to_string())
    }

    pub fn reorder_tab(&mut self, from_id: usize, to_id: usize) -> bool {
        self.reorder_tab_with_edge(from_id, to_id, None)
    }

    pub fn reorder_tab_with_edge(
        &mut self,
        from_id: usize,
        to_id: usize,
        edge: Option<&str>,
    ) -> bool {
        if from_id == to_id {
            return false;
        }
        let Some(from_idx) = self.tabs.iter().position(|t| t.id == from_id) else {
            return false;
        };
        let Some(to_idx) = self.tabs.iter().position(|t| t.id == to_id) else {
            return false;
        };
        if self.tabs[from_idx].pinned != self.tabs[to_idx].pinned {
            return false;
        }
        let target_group = self.tabs[to_idx].group_id.clone();
        let mut item = self.tabs.remove(from_idx);
        let adj_to = if from_idx < to_idx {
            to_idx - 1
        } else {
            to_idx
        };
        let insert_idx = match edge {
            Some("before") => adj_to,
            Some("after") => (adj_to + 1).min(self.tabs.len()),
            _ => to_idx.min(self.tabs.len()),
        };
        // Keep tab groups visually contiguous when dragging across groups
        if !item.pinned && item.group_id != target_group {
            item.group_id = target_group;
        }
        self.tabs.insert(insert_idx, item);
        self.prune_empty_groups();
        self.save();
        insert_idx != from_idx
    }

    /// Move an existing tab (e.g. freshly migrated from another window) to a target index
    /// while respecting the pinned/unpinned boundary.
    pub fn move_tab_to_index(&mut self, tab_id: usize, target_index: usize) -> bool {
        let Some(from_idx) = self.tabs.iter().position(|t| t.id == tab_id) else {
            return false;
        };
        let pinned = self.tabs[from_idx].pinned;
        let pinned_count = self.tabs.iter().filter(|t| t.pinned).count();
        let (min_idx, max_idx) = if pinned {
            (0, pinned_count.saturating_sub(1))
        } else {
            (pinned_count, self.tabs.len().saturating_sub(1))
        };
        let clamped = target_index.clamp(min_idx, max_idx);
        if clamped == from_idx {
            return false;
        }
        let item = self.tabs.remove(from_idx);
        self.tabs.insert(clamped, item);
        self.save();
        true
    }

    pub fn sync_suspended_flags(&mut self, live_ids: &[usize]) {
        for t in &mut self.tabs {
            t.suspended = !live_ids.contains(&t.id);
            if t.suspended {
                t.playing_audio = false;
            }
        }
    }

    pub fn toggle_pin_tab(&mut self, id: usize) -> Option<bool> {
        let new_pinned = {
            let tab = self.tabs.iter_mut().find(|t| t.id == id)?;
            tab.pinned = !tab.pinned;
            if tab.pinned {
                tab.group_id.clear();
            }
            tab.pinned
        };
        self.tabs.sort_by_key(|t| !t.pinned);
        self.prune_empty_groups();
        self.save();
        Some(new_pinned)
    }

    pub fn switch_tab(&mut self, id: usize) -> Option<String> {
        if self.tabs.iter().any(|t| t.id == id) {
            for t in &mut self.tabs {
                t.is_active = t.id == id;
            }
            self.active_id = id;
            self.touch_mru(id);
            self.save();
            Some(self.active_url())
        } else {
            None
        }
    }

    pub fn find_tab_by_logical_url(&self, logical_url: &str) -> Option<usize> {
        if let Some(active) = self.tabs.iter().find(|t| t.id == self.active_id) {
            if crate::app::url::normalize_logical_url(&active.url) == logical_url {
                return Some(active.id);
            }
        }
        self.tabs
            .iter()
            .find(|t| crate::app::url::normalize_logical_url(&t.url) == logical_url)
            .map(|t| t.id)
    }

    fn push_closed(&mut self, item: &TabItem) {
        if self.incognito || item.private_ephemeral {
            return;
        }
        let u = item.url.trim();
        if u.is_empty()
            || u == "about:blank"
            || u.starts_with("fynexo://newtab")
            || u.starts_with("fynexo://settings")
            || u.starts_with("fynexo://history")
            || u.starts_with("fynexo://bookmarks")
            || u.starts_with("fynexo://downloads")
            || u.starts_with("fynexo://notes")
        {
            return;
        }
        self.closed_tabs.push(ClosedTabEntry {
            title: item.title.clone(),
            url: u.to_string(),
            scroll_y: item.scroll_y,
        });
        if self.closed_tabs.len() > 12 {
            self.closed_tabs.remove(0);
        }
    }

    pub fn reopen_closed_tab(&mut self) -> Option<(String, f64)> {
        self.reopen_closed_tab_at(0)
    }

    /// Reopen a closed tab by its 0-based index from newest (`0` = most recently closed).
    pub fn reopen_closed_tab_at(&mut self, index_from_newest: usize) -> Option<(String, f64)> {
        let len = self.closed_tabs.len();
        if len == 0 || index_from_newest >= len {
            return None;
        }
        let vec_idx = len - 1 - index_from_newest;
        let entry = self.closed_tabs.remove(vec_idx);
        self.counter += 1;
        let id = self.counter;
        for t in &mut self.tabs {
            t.is_active = false;
        }
        let reopened_title = entry.title;
        self.tabs.push(TabItem {
            id,
            title: reopened_title.clone(),
            url: entry.url.clone(),
            is_active: true,
            scroll_y: entry.scroll_y,
            pinned: false,
            background_play: false,
            muted: false,
            playing_audio: false,
            suspended: false,
            group_id: String::new(),
            private_ephemeral: false,
            nav_history: vec![TabNavEntry {
                url: entry.url.clone(),
                title: reopened_title,
            }],
            nav_index: 0,
            container: String::new(),
        });
        self.active_id = id;
        self.touch_mru(id);
        self.save();
        Some((entry.url, entry.scroll_y))
    }

    pub fn duplicate_tab(&mut self, id: usize) -> Option<(usize, String)> {
        let (pos, target) = self.tabs.iter().enumerate().find(|(_, t)| t.id == id)?;
        let clone_item = target.clone();
        self.counter += 1;
        let new_id = self.counter;
        for t in &mut self.tabs {
            t.is_active = false;
        }
        let new_tab = TabItem {
            id: new_id,
            title: clone_item.title.clone(),
            url: clone_item.url.clone(),
            is_active: true,
            scroll_y: clone_item.scroll_y,
            pinned: false,
            background_play: clone_item.background_play,
            muted: clone_item.muted,
            playing_audio: false,
            suspended: false,
            group_id: clone_item.group_id,
            private_ephemeral: clone_item.private_ephemeral,
            nav_history: vec![TabNavEntry {
                url: clone_item.url.clone(),
                title: clone_item.title,
            }],
            nav_index: 0,
            container: clone_item.container,
        };
        let first_unpinned = self.tabs.iter().position(|t| !t.pinned).unwrap_or(self.tabs.len());
        let insert_pos = (pos + 1).max(first_unpinned).min(self.tabs.len());
        self.tabs.insert(insert_pos, new_tab);
        self.active_id = new_id;
        self.touch_mru(new_id);
        self.save();
        Some((new_id, clone_item.url))
    }

    pub fn close_other_tabs(&mut self, keep_id: usize, default_url: &str) -> Option<String> {
        if !self.tabs.iter().any(|t| t.id == keep_id) {
            return None;
        }
        let prev_active_id = self.active_id;
        let to_close: Vec<usize> = self.tabs.iter()
            .filter(|t| t.id != keep_id && !t.pinned)
            .map(|t| t.id)
            .collect();
        for id in to_close {
            let _ = self.close_tab(id, default_url, true);
        }
        if self.active_id != keep_id {
            self.switch_tab(keep_id)
        } else if self.active_id != prev_active_id {
            Some(self.active_url())
        } else {
            None
        }
    }

    pub fn close_tabs_to_right(&mut self, from_id: usize, default_url: &str) -> Option<String> {
        let pos = self.tabs.iter().position(|t| t.id == from_id)?;
        let prev_active_id = self.active_id;
        let to_close: Vec<usize> = self.tabs.iter()
            .skip(pos + 1)
            .filter(|t| !t.pinned)
            .map(|t| t.id)
            .collect();
        for id in to_close {
            let _ = self.close_tab(id, default_url, true);
        }
        if !self.tabs.iter().any(|t| t.id == self.active_id) {
            self.switch_tab(from_id)
        } else if self.active_id != prev_active_id {
            Some(self.active_url())
        } else {
            None
        }
    }

    pub fn close_all_tabs(&mut self, default_url: &str) -> String {
        let snapshots = self.tabs.clone();
        for t in &snapshots {
            self.push_closed(t);
        }
        self.tabs.clear();
        self.groups.clear();
        self.counter += 1;
        let id = self.counter;
        let reset_title = initial_title_for(default_url);
        self.tabs.push(TabItem {
            id,
            title: reset_title.clone(),
            url: default_url.to_string(),
            is_active: true,
            scroll_y: 0.0,
            pinned: false,
            background_play: false,
            muted: false,
            playing_audio: false,
            suspended: false,
            group_id: String::new(),
            private_ephemeral: false,
            nav_history: vec![TabNavEntry {
                url: default_url.to_string(),
                title: reset_title,
            }],
            nav_index: 0,
            container: String::new(),
        });
        self.active_id = id;
        self.tab_mru.clear();
        self.touch_mru(id);
        self.save();
        default_url.to_string()
    }

    pub fn close_tab(
        &mut self,
        id: usize,
        default_url: &str,
        force_unpin: bool,
    ) -> Result<Option<String>, &'static str> {
        self.close_tab_inner(id, default_url, force_unpin, true)
    }

    pub fn remove_tab_without_history(
        &mut self,
        id: usize,
        default_url: &str,
    ) -> Result<Option<String>, &'static str> {
        self.close_tab_inner(id, default_url, true, false)
    }

    fn close_tab_inner(
        &mut self,
        id: usize,
        default_url: &str,
        force_unpin: bool,
        record_closed: bool,
    ) -> Result<Option<String>, &'static str> {
        if let Some(target) = self.tabs.iter().find(|t| t.id == id) {
            if target.pinned && !force_unpin {
                return Err("Tab is pinned — right-click or tap pin to unpin first");
            }
            if record_closed {
                let snapshot = target.clone();
                self.push_closed(&snapshot);
            }
        } else {
            return Ok(None);
        }

        if self.tabs.len() <= 1 {
            if let Some(t) = self.tabs.first_mut() {
                t.title = initial_title_for(default_url);
                t.url = default_url.to_string();
                t.scroll_y = 0.0;
                t.pinned = false;
                t.background_play = false;
                t.muted = false;
                t.playing_audio = false;
                t.group_id.clear();
                t.private_ephemeral = false;
                t.nav_history = vec![TabNavEntry {
                    url: default_url.to_string(),
                    title: t.title.clone(),
                }];
                t.nav_index = 0;
                self.groups.clear();
                self.save();
                return Ok(Some(default_url.to_string()));
            }
            return Ok(None);
        }

        let was_active = self.active_id == id;
        let pos = self.tabs.iter().position(|t| t.id == id);
        self.tabs.retain(|t| t.id != id);
        self.tab_mru.retain(|&x| x != id);
        self.prune_empty_groups();

        let res = if was_active {
            let next_idx = if self.close_tab_focus == "mru" {
                self.tab_mru
                    .iter()
                    .rev()
                    .find_map(|&mid| self.tabs.iter().position(|t| t.id == mid))
                    .unwrap_or_else(|| match pos {
                        Some(idx) if idx < self.tabs.len() => idx,
                        _ => self.tabs.len() - 1,
                    })
            } else if self.close_tab_focus == "left" {
                match pos {
                    Some(idx) if idx > 0 => (idx - 1).min(self.tabs.len() - 1),
                    _ => 0,
                }
            } else {
                match pos {
                    Some(idx) if idx < self.tabs.len() => idx,
                    _ => self.tabs.len() - 1,
                }
            };
            if let Some(next) = self.tabs.get_mut(next_idx) {
                next.is_active = true;
                self.active_id = next.id;
                let nid = next.id;
                let nurl = next.url.clone();
                self.touch_mru(nid);
                Some(nurl)
            } else {
                None
            }
        } else {
            None
        };
        self.save();
        Ok(res)
    }

    pub fn update_tab_info(&mut self, id: usize, title: Option<&str>, url: Option<&str>) -> bool {
        self.update_tab_info_with_ephemeral(id, title, url, false)
    }

    pub fn update_tab_info_with_ephemeral(
        &mut self,
        id: usize,
        title: Option<&str>,
        url: Option<&str>,
        ephemeral: bool,
    ) -> bool {
        let mut changed = false;
        if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
            if let Some(url) = url {
                let trimmed = url.trim();
                if !trimmed.is_empty() && t.url != trimmed {
                    let prev_url_is_internal = t.url.starts_with("fynexo://")
                        || t.url.starts_with("http://fynexo.localhost");
                    t.url.clear();
                    t.url.push_str(trimmed);
                    t.scroll_y = 0.0;
                    t.playing_audio = false;
                    let next_is_internal = trimmed.starts_with("fynexo://")
                        || trimmed.starts_with("http://fynexo.localhost");
                    if next_is_internal {
                        t.muted = false;
                    }
                    if title.is_none()
                        && (next_is_internal
                            || prev_url_is_internal
                            || matches!(
                                t.title.as_str(),
                                "Start page"
                                    | "New tab"
                                    | "Preferences"
                                    | "History"
                                    | "Bookmarks"
                                    | "Downloads"
                                    | "Notes"
                            ))
                    {
                        t.title = initial_title_for(trimmed);
                    }
                    t.private_ephemeral = ephemeral;
                    t.record_nav_url(trimmed);
                    changed = true;
                } else if ephemeral && !t.private_ephemeral {
                    t.private_ephemeral = true;
                    changed = true;
                }
            }
            if let Some(title) = title {
                let trimmed = title.trim();
                if !trimmed.is_empty() && t.title != trimmed {
                    t.title.clear();
                    t.title.push_str(trimmed);
                    t.sync_current_nav_title();
                    changed = true;
                }
            }
        }
        if changed {
            self.save();
        }
        changed
    }

    pub fn jump_tab_history(&mut self, id: usize, offset: i32) -> Option<String> {
        let t = self.tabs.iter_mut().find(|t| t.id == id)?;
        t.seed_history();
        if t.nav_history.is_empty() || offset == 0 {
            return None;
        }
        let target_i = (t.nav_index as isize) + (offset as isize);
        if target_i < 0 || (target_i as usize) >= t.nav_history.len() {
            return None;
        }
        let idx = target_i as usize;
        t.nav_index = idx;
        let entry = t.nav_history[idx].clone();
        t.url = entry.url.clone();
        if !entry.title.trim().is_empty() {
            t.title = entry.title;
        }
        self.save();
        Some(entry.url)
    }

    pub fn update_tab_scroll(&mut self, id: usize, scroll_y: f64) -> bool {
        let clamped = if scroll_y.is_finite() && scroll_y >= 0.0 {
            scroll_y
        } else {
            0.0
        };
        if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
            if (t.scroll_y - clamped).abs() > 24.0 {
                t.scroll_y = clamped;
                return true;
            }
        }
        false
    }

    pub fn update_active_scroll(&mut self, scroll_y: f64) -> bool {
        self.update_tab_scroll(self.active_id, scroll_y)
    }

    pub fn toggle_background_play(&mut self, id: usize) -> Option<bool> {
        let t = self.tabs.iter_mut().find(|t| t.id == id)?;
        t.background_play = !t.background_play;
        let state = t.background_play;
        self.save();
        Some(state)
    }

    pub fn toggle_mute_tab(&mut self, id: usize) -> Option<bool> {
        let t = self.tabs.iter_mut().find(|t| t.id == id)?;
        t.muted = !t.muted;
        let state = t.muted;
        self.save();
        Some(state)
    }

    pub fn set_tab_muted(&mut self, id: usize, muted: bool) -> Option<bool> {
        let t = self.tabs.iter_mut().find(|t| t.id == id)?;
        t.muted = muted;
        self.save();
        Some(muted)
    }

    pub fn set_tab_playing_audio(&mut self, id: usize, playing: bool) -> bool {
        if let Some(t) = self.tabs.iter_mut().find(|t| t.id == id) {
            if t.playing_audio != playing {
                t.playing_audio = playing;
                return true;
            }
        }
        false
    }

    pub fn workspaces_path() -> PathBuf {
        data_dir().join("fynexo_workspaces.json")
    }

    pub fn list_workspaces() -> Vec<WorkspaceSnapshot> {
        let path = Self::workspaces_path();
        if path.exists() {
            if let Ok(raw) = fs::read_to_string(&path) {
                if let Ok(list) = serde_json::from_str::<Vec<WorkspaceSnapshot>>(&raw) {
                    return list;
                }
            }
        }
        Vec::new()
    }

    pub fn save_workspace(&self, name: &str) {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return;
        }
        let mut list = Self::list_workspaces();
        list.retain(|w| w.name != trimmed);
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        let snap_state = self.persistable_state();
        list.insert(
            0,
            WorkspaceSnapshot {
                name: trimmed.to_string(),
                tabs: snap_state.tabs,
                active_id: snap_state.active_id,
                updated_at: now,
                groups: snap_state.groups,
            },
        );
        if let Ok(json) = serde_json::to_string_pretty(&list) {
            let _ = crate::util::atomic_write(Self::workspaces_path(), json);
        }
    }

    pub fn load_workspace(&mut self, name: &str) -> Option<String> {
        let list = Self::list_workspaces();
        let target = list.into_iter().find(|w| w.name == name)?;
        if target.tabs.is_empty() {
            return None;
        }
        self.tabs = target.tabs;
        self.groups = target.groups;
        let valid_group_ids: std::collections::HashSet<&str> =
            self.groups.iter().map(|g| g.id.as_str()).collect();
        for t in &mut self.tabs {
            t.playing_audio = false;
            t.suspended = t.id != target.active_id;
            t.is_active = t.id == target.active_id;
            if !t.group_id.is_empty() && !valid_group_ids.contains(t.group_id.as_str()) {
                t.group_id.clear();
            }
        }
        self.active_id = if self.tabs.iter().any(|t| t.id == target.active_id) {
            target.active_id
        } else {
            self.tabs[0].id
        };
        self.prune_empty_groups();
        self.tab_mru.clear();
        self.touch_mru(self.active_id);
        let max_id = self.tabs.iter().map(|t| t.id).max().unwrap_or(1);
        self.counter = max_id.max(self.counter);
        self.save();
        Some(self.active_url())
    }

    pub fn delete_workspace(name: &str) -> bool {
        let mut list = Self::list_workspaces();
        let before_len = list.len();
        list.retain(|w| w.name != name);
        if list.len() < before_len {
            if let Ok(json) = serde_json::to_string_pretty(&list) {
                let _ = crate::util::atomic_write(Self::workspaces_path(), json);
                return true;
            }
        }
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOME: &str = "fynexo://newtab";

    #[test]
    fn workspace_save_list_load_delete_roundtrip() {
        let mut m = mgr_with(&["https://a.test/", "https://b.test/"]);
        let name = "__unit_test_ws__";
        TabManager::delete_workspace(name);
        m.save_workspace(name);
        let list = TabManager::list_workspaces();
        let snap = list.iter().find(|w| w.name == name).expect("saved");
        assert_eq!(snap.tabs.len(), m.tabs.len());
        m.new_tab("https://c.test/");
        assert!(m.load_workspace(name).is_some());
        assert_eq!(m.tabs.len(), snap.tabs.len());
        assert!(TabManager::delete_workspace(name));
        assert!(!TabManager::delete_workspace(name));
        assert!(TabManager::list_workspaces().iter().all(|w| w.name != name));
    }
    /// Every test runs against an isolated temp data dir so the real session file is never touched.
    fn mgr_with(urls: &[&str]) -> TabManager {
        crate::util::isolate_data_dir();
        let mut m = TabManager::new(HOME, false);
        for u in urls {
            m.new_tab(u);
        }
        m
    }

    #[test]
    fn closing_active_tab_activates_right_neighbour() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]); // ids 1,2,3
        m.switch_tab(2);
        let res = m.close_tab(2, HOME, false).unwrap();
        assert_eq!(res.as_deref(), Some("https://b.com"));
        assert_eq!(m.active_id, 3);
        assert_eq!(m.tabs.iter().filter(|t| t.is_active).count(), 1);
    }

    #[test]
    fn closing_last_active_tab_activates_left_neighbour() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        assert_eq!(m.active_id, 3);
        m.close_tab(3, HOME, false).unwrap();
        assert_eq!(m.active_id, 2);
    }

    #[test]
    fn closing_inactive_tab_keeps_active() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        let res = m.close_tab(1, HOME, false).unwrap();
        assert_eq!(res, None);
        assert_eq!(m.active_id, 3);
    }

    #[test]
    fn closing_only_tab_resets_to_default_url() {
        crate::util::isolate_data_dir();
        let mut m = TabManager::new("https://example.com", false);
        let res = m.close_tab(1, HOME, false).unwrap();
        assert_eq!(res.as_deref(), Some(HOME));
        assert_eq!(m.tabs.len(), 1);
        assert_eq!(m.tabs[0].url, HOME);
    }

    #[test]
    fn pinned_tab_cannot_be_closed_without_force() {
        let mut m = mgr_with(&["https://a.com"]);
        assert_eq!(m.toggle_pin_tab(2), Some(true));
        assert!(m.close_tab(2, HOME, false).is_err());
        assert!(m.close_tab(2, HOME, true).is_ok());
    }

    #[test]
    fn pinned_tabs_sort_to_front() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        m.toggle_pin_tab(3);
        assert_eq!(m.tabs[0].id, 3);
    }

    #[test]
    fn incognito_does_not_record_closed_tabs() {
        crate::util::isolate_data_dir();
        let mut m = TabManager::new(HOME, true);
        m.new_tab("https://a.com");
        m.new_tab("https://b.com");
        m.close_tab(3, HOME, false).unwrap();
        assert!(m.reopen_closed_tab().is_none());
    }

    #[test]
    fn reopen_restores_url_and_scroll() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        m.update_active_scroll(480.0);
        m.close_tab(3, HOME, false).unwrap();
        let (url, scroll) = m.reopen_closed_tab().expect("closed tab entry");
        assert_eq!(url, "https://b.com");
        assert!((scroll - 480.0).abs() < f64::EPSILON);
        assert_eq!(m.tabs.last().unwrap().url, "https://b.com");
    }

    #[test]
    fn internal_pages_are_not_recorded_as_closed() {
        let mut m = mgr_with(&["fynexo://settings", "https://a.com"]);
        m.close_tab(2, HOME, false).unwrap();
        assert!(m.reopen_closed_tab().is_none());
    }

    #[test]
    fn closed_stack_is_capped_at_twelve() {
        let mut m = mgr_with(&[]);
        for i in 0..20 {
            m.new_tab(&format!("https://site{}.com", i));
        }
        let ids: Vec<usize> = m.tabs.iter().map(|t| t.id).skip(1).collect();
        for id in ids {
            let _ = m.close_tab(id, HOME, false);
        }
        assert_eq!(m.get_state().closed_count, 12);
    }

    #[test]
    fn targeted_tab_updates_do_not_clobber_active_tab() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        assert_eq!(m.active_id, 3);
        assert!(m.update_tab_info(2, Some("Site A"), Some("https://a.com/v2")));
        assert!(m.update_tab_scroll(2, 320.0));
        assert_eq!(m.active_url(), "https://b.com");
        assert_eq!(m.url_and_scroll_for(2), ("https://a.com/v2".to_string(), 320.0));
    }

    #[test]
    fn background_new_tab_keeps_active_focus_and_reorders_within_group() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        let cur = m.active_id;
        let (bg_id, _) = m.new_tab_with_focus("https://bg.com", false);
        assert_eq!(m.active_id, cur);
        assert!(m.tabs.iter().find(|t| t.id == bg_id).unwrap().suspended);
        assert!(m.reorder_tab(bg_id, 1));
        assert_eq!(m.tabs[0].id, bg_id);
        m.toggle_pin_tab(1);
        assert!(!m.reorder_tab(bg_id, 1));
    }

    #[test]
    fn close_other_tabs_on_inactive_tab_returns_switch_url() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        assert_eq!(m.active_id, 3);
        let nav = m.close_other_tabs(2, HOME);
        assert_eq!(nav.as_deref(), Some("https://a.com"));
        assert_eq!(m.active_id, 2);
        assert_eq!(m.tabs.len(), 1);
    }

    #[test]
    fn close_tabs_to_right_when_active_closed_returns_switch_url() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        assert_eq!(m.active_id, 3);
        let nav = m.close_tabs_to_right(1, HOME);
        assert_eq!(nav.as_deref(), Some(HOME));
        assert_eq!(m.active_id, 1);
        assert_eq!(m.tabs.len(), 1);
    }

    #[test]
    fn external_urls_default_to_domain_instead_of_new_tab() {
        let mut m = mgr_with(&[]);
        let (bg_id, _) = m.new_tab_with_focus("https://www.youtube.com/watch?v=abc", false);
        let tab = m.tabs.iter().find(|t| t.id == bg_id).unwrap();
        assert_eq!(tab.title, "youtube.com");
    }

    #[test]
    fn find_tab_by_logical_url_reuses_existing_settings_tab() {
        let mut m = mgr_with(&["https://a.com"]);
        assert_eq!(m.find_tab_by_logical_url("fynexo://settings"), None);

        let (settings_id, _) = m.new_tab("fynexo://settings");
        assert_eq!(m.find_tab_by_logical_url("fynexo://settings"), Some(settings_id));

        let (other_id, _) = m.new_tab("https://b.com");
        assert_eq!(m.active_id, other_id);
        assert_eq!(m.find_tab_by_logical_url("fynexo://settings"), Some(settings_id));
    }

    #[test]
    fn private_ephemeral_tab_skips_closed_stack_and_session_persistence() {
        let mut m = mgr_with(&["https://normal.example/", "https://private.xxx/"]);
        let priv_id = m.active_id;
        assert!(m.set_tab_private_ephemeral(priv_id, true));

        // Excluded from persistable session when filter_nsfw_session is enabled (default)
        let persisted = m.persistable_state();
        assert!(persisted.tabs.iter().all(|t| t.id != priv_id));
        assert!(persisted.tabs.iter().any(|t| t.url == "https://normal.example/"));

        // Closing ephemeral tab does NOT push it onto Ctrl+Shift+T closed stack
        m.close_tab(priv_id, HOME, false).unwrap();
        assert!(m.reopen_closed_tab().is_none());
    }

    #[test]
    fn custom_tab_open_position_and_close_focus_strategies_work() {
        let mut m = mgr_with(&["https://a.com", "https://b.com", "https://c.com"]);
        let id_a = m.tabs[0].id;
        let id_b = m.tabs[1].id;
        let id_c = m.tabs[2].id;

        // Open new active tab directly after active tab
        m.set_tab_behavior("after_active", "left");
        m.switch_tab(id_a);
        let (id_d, _) = m.new_tab("https://d.com");
        assert_eq!(m.tabs[1].id, id_d);

        // Closing active tab with "left" focus activates left neighbour (id_a)
        m.close_tab(id_d, HOME, false).unwrap();
        assert_eq!(m.active_id, id_a);

        // MRU close focus returns to the previously visited tab (id_c -> id_b -> close id_b -> id_c)
        m.set_tab_behavior("end", "mru");
        m.switch_tab(id_c);
        m.switch_tab(id_b);
        m.close_tab(id_b, HOME, false).unwrap();
        assert_eq!(m.active_id, id_c);
    }

    #[test]
    fn new_with_urls_preserves_exact_startup_order_and_active_first() {
        let urls = vec![
            "https://a.example".to_string(),
            "https://b.example".to_string(),
            "https://c.example".to_string(),
            "https://d.example".to_string(),
        ];
        let m = TabManager::new_with_urls(&urls, false);
        let got: Vec<&str> = m.tabs.iter().map(|t| t.url.as_str()).collect();
        assert_eq!(
            got,
            vec![
                "https://a.example",
                "https://b.example",
                "https://c.example",
                "https://d.example",
            ]
        );
        assert_eq!(m.active_id, m.tabs[0].id);
        assert!(m.tabs[0].is_active && !m.tabs[0].suspended);
        assert!(m.tabs[1..].iter().all(|t| !t.is_active && t.suspended));
    }

    #[test]
    fn workspace_roundtrip_preserves_tab_groups_and_resets_suspended() {
        let mut m = mgr_with(&["https://docs.rs", "https://crates.io"]);
        let t2 = m.tabs[1].id;
        let t3 = m.tabs[2].id;
        let gid = m.create_tab_group(t2, "Rust", "blue").expect("group created");
        assert!(m.set_tab_group(t3, Some(&gid)));
        let ws = "__unit_test_ws_groups__";
        TabManager::delete_workspace(ws);
        m.save_workspace(ws);

        m.close_all_tabs(HOME);
        assert!(m.groups.is_empty());

        assert!(m.load_workspace(ws).is_some());
        assert_eq!(m.groups.len(), 1);
        assert_eq!(m.groups[0].title, "Rust");
        assert!(m.tabs.iter().filter(|t| t.group_id == gid).count() == 2);
        assert!(m.tabs.iter().all(|t| t.is_active == (t.id == m.active_id)));
        assert!(m.tabs.iter().all(|t| t.suspended == (t.id != m.active_id)));
        let _ = TabManager::delete_workspace(ws);
    }

    #[test]
    fn pinned_tabs_stay_at_front_on_new_and_duplicate() {
        let mut m = mgr_with(&["https://a.com", "https://b.com"]);
        let pin_id = m.tabs[1].id;
        m.toggle_pin_tab(pin_id);
        m.set_tab_behavior("after_active", "right");
        m.switch_tab(pin_id);
        let (new_id, _) = m.new_tab("https://c.com");
        assert!(m.tabs[0].pinned);
        assert_eq!(m.tabs[0].id, pin_id);
        assert_eq!(m.tabs[1].id, new_id);

        let (dup_id, _) = m.duplicate_tab(pin_id).expect("dup");
        assert!(m.tabs[0].pinned);
        assert_eq!(m.tabs[0].id, pin_id);
        assert_eq!(m.tabs[1].id, dup_id);
    }

    #[test]
    fn navigating_from_start_page_replaces_stale_title_when_title_missing() {
        let mut m = TabManager::new(HOME, false);
        let id = m.active_id;
        assert_eq!(m.tabs[0].title, "Start page");
        assert!(m.update_tab_info(id, None, Some("https://www.github.com/horizoralabs")));
        assert_eq!(m.tabs[0].url, "https://www.github.com/horizoralabs");
        assert_eq!(m.tabs[0].title, "github.com");
    }
}
