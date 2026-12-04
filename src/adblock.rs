use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, LazyLock, RwLock};
use std::time::SystemTime;

use crate::config::{
    data_dir, display_path_preferring_local, now_unix_secs, synced_json_mtime, synced_json_path,
    synced_json_save,
};

static ADBLOCK_ENABLED: AtomicBool = AtomicBool::new(true);
static BLOCKED_COUNT: AtomicUsize = AtomicUsize::new(0);

/// Curated zero-false-positive advertising, popunder, and telemetry root domains.
/// Never includes CDNs, auth providers, video streams, or font hosts.
pub const AD_DOMAINS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "google-analytics.com",
    "googletagmanager.com",
    "googletagservices.com",
    "2mdn.net",
    "adnxs.com",
    "rubiconproject.com",
    "pubmatic.com",
    "criteo.com",
    "criteo.net",
    "taboola.com",
    "outbrain.com",
    "scorecardresearch.com",
    "quantserve.com",
    "adsrvr.org",
    "moatads.com",
    "amazon-adsystem.com",
    "adform.net",
    "openx.net",
    "casalemedia.com",
    "smartadserver.com",
    "teads.tv",
    "popads.net",
    "popcash.net",
    "propellerads.com",
    "exoclick.com",
    "juicyads.com",
    "trafficjunky.net",
    "adsterra.com",
    "revcontent.com",
    "mgid.com",
    "zemanta.com",
    "sharethrough.com",
    "indexexchange.com",
    "3lift.com",
    "bidswitch.net",
    "contextweb.com",
    "lijit.com",
    "sovrn.com",
    "advertising.com",
    "ads-twitter.com",
    "adcolony.com",
    "applovin.com",
    "vungle.com",
    "chartboost.com",
    "inmobi.com",
    "flurry.com",
    "mixpanel.com",
    "hotjar.com",
    "clarity.ms",
    "nr-data.net",
    "mc.yandex.ru",
    "hm.baidu.com",
    "pos.baidu.com",
    "cpro.baidu.com",
    "eclick.baidu.com",
    "cbjs.baidu.com",
    "tanx.com",
    "mmstat.com",
    "cnzz.com",
    "umeng.com",
    "miaozhen.com",
];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
#[serde(default)]
pub struct AdblockSubscription {
    pub id: String,
    pub name: String,
    pub url: String,
    pub enabled: bool,
    pub rule_count: usize,
    pub cosmetic_count: usize,
    pub last_updated: u64,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub last_error: String,
    #[serde(default)]
    pub builtin: bool,
}

pub fn default_adblock_subscriptions() -> Vec<AdblockSubscription> {
    vec![
        AdblockSubscription {
            id: "peter_lowe".to_string(),
            name: "Peter Lowe's Ad & Tracking List".to_string(),
            url: "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext".to_string(),
            enabled: true,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
        },
        AdblockSubscription {
            id: "easylist".to_string(),
            name: "EasyList (General Ads)".to_string(),
            url: "https://easylist.to/easylist/easylist.txt".to_string(),
            enabled: false,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
        },
        AdblockSubscription {
            id: "easyprivacy".to_string(),
            name: "EasyPrivacy (Trackers)".to_string(),
            url: "https://easylist.to/easylist/easyprivacy.txt".to_string(),
            enabled: false,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
        },
        AdblockSubscription {
            id: "easylist_china".to_string(),
            name: "EasyList China (中文广告规则)".to_string(),
            url: "https://easylist-downloads.adblockplus.org/easylistchina.txt".to_string(),
            enabled: false,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
        },
    ]
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct AdblockConfig {
    pub custom_blocked_domains: Vec<String>,
    pub whitelisted_domains: Vec<String>,
    #[serde(default)]
    pub cosmetic_rules: Vec<String>,
    #[serde(default = "default_adblock_subscriptions")]
    pub subscriptions: Vec<AdblockSubscription>,
}

impl Default for AdblockConfig {
    fn default() -> Self {
        Self {
            custom_blocked_domains: Vec::new(),
            whitelisted_domains: Vec::new(),
            cosmetic_rules: Vec::new(),
            subscriptions: default_adblock_subscriptions(),
        }
    }
}

/// Validates a CSS selector used for cosmetic hiding so untrusted filter text can never break out of `<style>`.
pub fn is_safe_css_selector(sel: &str) -> bool {
    let s = sel.trim();
    if s.is_empty() || s.len() > 220 {
        return false;
    }
    if s.bytes().any(|b| b < 0x20 || b == 0x7f) {
        return false;
    }
    let lower = s.to_ascii_lowercase();
    if s.contains('{')
        || s.contains('}')
        || s.contains(';')
        || lower.contains("</")
        || lower.contains("@import")
        || lower.contains("javascript:")
        || lower.contains("expression(")
        || lower.contains("url(")
        || lower.contains(":has-text(")
        || lower.contains(":-abp-")
        || lower.contains(":xpath(")
    {
        return false;
    }
    true
}

/// Normalizes a cosmetic rule (`example.com##.ad-box` or `##.global-ad`).
pub fn sanitize_cosmetic_rule(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let (dom_part, sel_part) = trimmed.split_once("##")?;
    let sel = sel_part.trim();
    if !is_safe_css_selector(sel) {
        return None;
    }
    let dom_trimmed = dom_part.trim();
    if dom_trimmed.is_empty() {
        return Some(format!("##{}", sel));
    }
    let mut clean_domains = Vec::new();
    for piece in dom_trimmed.split(',') {
        let p = piece.trim();
        if let Some(norm) = normalize_domain_entry(p) {
            if !clean_domains.contains(&norm) {
                clean_domains.push(norm);
            }
        }
    }
    if clean_domains.is_empty() {
        return None;
    }
    Some(format!("{}##{}", clean_domains.join(","), sel))
}

pub fn normalize_domain_entry(raw: &str) -> Option<String> {
    let trimmed = raw.trim().to_ascii_lowercase();
    if trimmed.is_empty() {
        return None;
    }
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .or_else(|| trimmed.strip_prefix("*://"))
        .unwrap_or(&trimmed);
    let host_part = without_scheme
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("")
        .trim_start_matches("*.")
        .trim_start_matches("www.")
        .trim_matches('.');
    let host = host_part.split(':').next().unwrap_or("").trim();
    if host.is_empty()
        || host.len() > 253
        || !host.contains('.')
        || host.contains("..")
        || !host
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'.')
        || host
            .split('.')
            .any(|lbl| lbl.is_empty() || lbl.starts_with('-') || lbl.ends_with('-'))
    {
        None
    } else {
        Some(host.to_string())
    }
}

impl AdblockConfig {
    pub fn path() -> PathBuf {
        synced_json_path("adblock.json")
    }

    pub fn path_display() -> String {
        display_path_preferring_local("adblock.json")
    }

    pub fn mtime() -> Option<SystemTime> {
        synced_json_mtime("adblock.json")
    }

    pub fn sanitize(&mut self) {
        let mut clean_blocked = Vec::with_capacity(self.custom_blocked_domains.len());
        for d in &self.custom_blocked_domains {
            if let Some(norm) = normalize_domain_entry(d) {
                if !clean_blocked.contains(&norm) {
                    clean_blocked.push(norm);
                }
            }
        }
        self.custom_blocked_domains = clean_blocked;

        let mut clean_white = Vec::with_capacity(self.whitelisted_domains.len());
        for d in &self.whitelisted_domains {
            if let Some(norm) = normalize_domain_entry(d) {
                if !clean_white.contains(&norm) {
                    clean_white.push(norm);
                }
            }
        }
        self.whitelisted_domains = clean_white;

        let mut clean_cosmetic = Vec::with_capacity(self.cosmetic_rules.len());
        for r in &self.cosmetic_rules {
            if let Some(norm) = sanitize_cosmetic_rule(r) {
                if !clean_cosmetic.contains(&norm) {
                    clean_cosmetic.push(norm);
                }
            }
        }
        self.cosmetic_rules = clean_cosmetic;

        // Ensure built-in preset subscriptions are always present while preserving user toggles & custom lists
        if self.subscriptions.is_empty() {
            self.subscriptions = default_adblock_subscriptions();
        } else {
            let defaults = default_adblock_subscriptions();
            for def in defaults {
                if !self.subscriptions.iter().any(|s| s.id == def.id) {
                    self.subscriptions.push(def);
                }
            }
            self.subscriptions
                .retain(|s| !s.id.trim().is_empty() && s.url.trim().starts_with("https://"));
        }
    }

    pub fn add_cosmetic_rule(&mut self, host: &str, selector: &str) -> Option<String> {
        let raw = if host.trim().is_empty() {
            format!("##{}", selector.trim())
        } else {
            format!("{}##{}", host.trim(), selector.trim())
        };
        let norm = sanitize_cosmetic_rule(&raw)?;
        if !self.cosmetic_rules.contains(&norm) {
            self.cosmetic_rules.insert(0, norm.clone());
            self.save();
        }
        Some(norm)
    }

    pub fn remove_cosmetic_rule(&mut self, rule: &str) -> bool {
        let prev = self.cosmetic_rules.len();
        self.cosmetic_rules.retain(|r| r != rule);
        if self.cosmetic_rules.len() != prev {
            self.save();
            true
        } else {
            false
        }
    }

    pub fn subscriptions_dir() -> PathBuf {
        let dir = data_dir().join("adblock_lists");
        let _ = fs::create_dir_all(&dir);
        dir
    }

    pub fn subscription_cache_path(id: &str) -> PathBuf {
        let safe_id: String = id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
            .take(48)
            .collect();
        let name = if safe_id.is_empty() {
            "custom".to_string()
        } else {
            safe_id
        };
        Self::subscriptions_dir().join(format!("{}.txt", name))
    }

    pub fn load() -> Self {
        let p = Self::path();
        if p.exists() {
            if let Ok(raw) = fs::read_to_string(&p) {
                if let Ok(mut cfg) = serde_json::from_str::<AdblockConfig>(&raw) {
                    cfg.sanitize();
                    return cfg;
                }
            }
        }
        let default_cfg = Self::default();
        default_cfg.save();
        default_cfg
    }

    pub fn save(&self) {
        let mut normalized = self.clone();
        normalized.sanitize();
        if let Ok(json) = serde_json::to_string_pretty(&normalized) {
            synced_json_save("adblock.json", &json);
        }
    }
}

#[derive(Default, Clone)]
struct DynamicAdblockState {
    custom_blocked: HashSet<String>,
    whitelisted: HashSet<String>,
    sub_blocked: HashSet<String>,
    sub_exceptions: HashSet<String>,
    sub_domain_cosmetic: HashMap<String, Vec<String>>,
    sub_cosmetic_exceptions: HashMap<String, HashSet<String>>,
    user_domain_cosmetic: HashMap<String, Vec<String>>,
    user_global_cosmetic: Vec<String>,
}

static ACTIVE_PAGE_HOST: LazyLock<RwLock<String>> = LazyLock::new(|| RwLock::new(String::new()));
static ADBLOCK_FILTER_GEN: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

pub fn filter_generation() -> u64 {
    ADBLOCK_FILTER_GEN.load(Ordering::Acquire)
}

#[derive(Default, Debug)]
pub struct ParsedFilterList {
    pub blocked_domains: HashSet<String>,
    pub exception_domains: HashSet<String>,
    pub domain_cosmetic: HashMap<String, Vec<String>>,
    pub cosmetic_exceptions: HashMap<String, HashSet<String>>,
}

/// Parses Adblock Plus / uBlock Origin / Hosts filter lists into fast domain + cosmetic sets.
pub fn parse_filter_list_text(text: &str) -> ParsedFilterList {
    let mut out = ParsedFilterList::default();
    for raw_line in text.lines() {
        let line = raw_line.trim();
        if line.is_empty()
            || line.starts_with('!')
            || line.starts_with('[')
            || line.starts_with('#') && !line.starts_with("##")
        {
            continue;
        }
        // Cosmetic exception rule: domain#@#selector
        if let Some((doms, sel)) = line.split_once("#@#") {
            let sel = sel.trim();
            if !doms.trim().is_empty() && is_safe_css_selector(sel) {
                for d in doms.split(',') {
                    if let Some(norm) = normalize_domain_entry(d) {
                        out.cosmetic_exceptions
                            .entry(norm)
                            .or_default()
                            .insert(sel.to_string());
                    }
                }
            }
            continue;
        }
        // Domain-scoped cosmetic hiding rule: domain##selector (skip noisy un-scoped globals from huge lists)
        if let Some((doms, sel)) = line.split_once("##") {
            let doms = doms.trim();
            let sel = sel.trim();
            if !doms.is_empty() && !doms.contains('~') && is_safe_css_selector(sel) {
                for d in doms.split(',') {
                    if let Some(norm) = normalize_domain_entry(d) {
                        let list = out.domain_cosmetic.entry(norm).or_default();
                        if list.len() < 40 && !list.iter().any(|s| s == sel) {
                            list.push(sel.to_string());
                        }
                    }
                }
            }
            continue;
        }
        // Exception domain rule: @@||example.com^
        if let Some(rest) = line.strip_prefix("@@||") {
            let domain_part = rest.split(['^', '/', '$']).next().unwrap_or("");
            if !domain_part.contains('*') {
                if let Some(norm) = normalize_domain_entry(domain_part) {
                    out.exception_domains.insert(norm);
                }
            }
            continue;
        }
        // Pure domain network block rule: ||ads.example.com^ (optionally with $third-party etc., skipping complex path rules)
        if let Some(rest) = line.strip_prefix("||") {
            if let Some((before_caret, after_caret)) = rest.split_once('^') {
                if !before_caret.contains('/')
                    && !before_caret.contains('*')
                    && (after_caret.is_empty()
                        || after_caret.starts_with('$')
                            && !after_caret.contains("domain=")
                            && !after_caret.contains("badfilter"))
                {
                    if let Some(norm) = normalize_domain_entry(before_caret) {
                        out.blocked_domains.insert(norm);
                    }
                }
            }
            continue;
        }
        // Hosts format: `0.0.0.0 ad.example.com` or `127.0.0.1 tracker.example.com`
        if line.starts_with("0.0.0.0") || line.starts_with("127.0.0.1") {
            let mut parts = line.split_whitespace();
            let _ip = parts.next();
            if let Some(host_tok) = parts.next() {
                if host_tok != "localhost" && !host_tok.starts_with('#') {
                    if let Some(norm) = normalize_domain_entry(host_tok) {
                        out.blocked_domains.insert(norm);
                    }
                }
            }
        }
    }
    out
}

static AD_DOMAIN_SET: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    let mut set = HashSet::with_capacity(AD_DOMAINS.len() * 2);
    for &d in AD_DOMAINS {
        set.insert(d);
    }
    set
});

static DYNAMIC_ADBLOCK: LazyLock<RwLock<Arc<DynamicAdblockState>>> =
    LazyLock::new(|| RwLock::new(Arc::new(DynamicAdblockState::default())));
static HAS_DYNAMIC_RULES: AtomicBool = AtomicBool::new(false);
static HAS_SUBSCRIPTION_DOMAINS: AtomicBool = AtomicBool::new(false);

pub fn has_subscription_domains() -> bool {
    HAS_SUBSCRIPTION_DOMAINS.load(Ordering::Relaxed)
}

#[inline]
pub fn set_enabled(enabled: bool) {
    ADBLOCK_ENABLED.store(enabled, Ordering::Relaxed);
}

#[inline]
pub fn is_enabled() -> bool {
    ADBLOCK_ENABLED.load(Ordering::Relaxed)
}

#[inline]
pub fn blocked_count() -> usize {
    BLOCKED_COUNT.load(Ordering::Relaxed)
}

#[inline]
pub fn record_block() {
    BLOCKED_COUNT.fetch_add(1, Ordering::Relaxed);
}

fn compile_user_cosmetic(
    rules: &[String],
) -> (HashMap<String, Vec<String>>, Vec<String>) {
    let mut by_host: HashMap<String, Vec<String>> = HashMap::new();
    let mut global = Vec::new();
    for raw in rules {
        let Some(norm) = sanitize_cosmetic_rule(raw) else {
            continue;
        };
        let Some((doms, sel)) = norm.split_once("##") else {
            continue;
        };
        if doms.is_empty() {
            if !global.iter().any(|s| s == sel) {
                global.push(sel.to_string());
            }
        } else {
            for d in doms.split(',') {
                if let Some(h) = normalize_domain_entry(d) {
                    let list = by_host.entry(h).or_default();
                    if !list.iter().any(|s| s == sel) {
                        list.push(sel.to_string());
                    }
                }
            }
        }
    }
    (by_host, global)
}

pub fn sync_dynamic_lists(cfg: &AdblockConfig) {
    let mut sub_blocked = HashSet::new();
    let mut sub_exceptions = HashSet::new();
    let mut sub_domain_cosmetic: HashMap<String, Vec<String>> = HashMap::new();
    let mut sub_cosmetic_exceptions: HashMap<String, HashSet<String>> = HashMap::new();

    for sub in &cfg.subscriptions {
        if !sub.enabled {
            continue;
        }
        let cache = AdblockConfig::subscription_cache_path(&sub.id);
        if let Ok(raw) = fs::read_to_string(&cache) {
            let parsed = parse_filter_list_text(&raw);
            sub_blocked.extend(parsed.blocked_domains);
            sub_exceptions.extend(parsed.exception_domains);
            for (h, sels) in parsed.domain_cosmetic {
                let entry = sub_domain_cosmetic.entry(h).or_default();
                for s in sels {
                    if entry.len() < 60 && !entry.iter().any(|x| x == &s) {
                        entry.push(s);
                    }
                }
            }
            for (h, ex) in parsed.cosmetic_exceptions {
                sub_cosmetic_exceptions.entry(h).or_default().extend(ex);
            }
        }
    }

    let (user_domain_cosmetic, user_global_cosmetic) = compile_user_cosmetic(&cfg.cosmetic_rules);

    if let Ok(mut guard) = DYNAMIC_ADBLOCK.write() {
        let custom_blocked: HashSet<String> = cfg
            .custom_blocked_domains
            .iter()
            .filter_map(|d| normalize_domain_entry(d))
            .collect();
        let whitelisted: HashSet<String> = cfg
            .whitelisted_domains
            .iter()
            .filter_map(|d| normalize_domain_entry(d))
            .collect();

        let has_subs = !sub_blocked.is_empty();
        HAS_SUBSCRIPTION_DOMAINS.store(has_subs, Ordering::Relaxed);
        HAS_DYNAMIC_RULES.store(
            !custom_blocked.is_empty() || !whitelisted.is_empty() || has_subs,
            Ordering::Relaxed,
        );
        *guard = Arc::new(DynamicAdblockState {
            custom_blocked,
            whitelisted,
            sub_blocked,
            sub_exceptions,
            sub_domain_cosmetic,
            sub_cosmetic_exceptions,
            user_domain_cosmetic,
            user_global_cosmetic,
        });
        ADBLOCK_FILTER_GEN.fetch_add(1, Ordering::AcqRel);
    }
}

/// Builds a validated cosmetic-hiding CSS string for a given page host.
/// Returns empty string when adblock is disabled or the host is whitelisted.
pub fn cosmetic_css_for_host(raw_host: &str) -> String {
    if !is_enabled() {
        return String::new();
    }
    let clean = raw_host
        .trim()
        .to_ascii_lowercase()
        .trim_start_matches("www.")
        .trim_end_matches('.')
        .to_string();
    if clean.is_empty() || clean == "localhost" || clean.starts_with("fynexo.") {
        return String::new();
    }
    let Some(snap) = DYNAMIC_ADBLOCK.read().ok().map(|g| Arc::clone(&*g)) else {
        return String::new();
    };
    if matches_domain_set(&clean, &snap.whitelisted) {
        return String::new();
    }

    let mut selectors: Vec<String> = Vec::new();
    let mut exceptions: HashSet<&str> = HashSet::new();

    // Collect exceptions & domain-specific rules for exact host and parent domains
    let mut cur = clean.as_str();
    loop {
        if let Some(ex_set) = snap.sub_cosmetic_exceptions.get(cur) {
            for e in ex_set {
                exceptions.insert(e.as_str());
            }
        }
        if let Some(u_list) = snap.user_domain_cosmetic.get(cur) {
            for sel in u_list {
                if !selectors.iter().any(|s| s == sel) {
                    selectors.push(sel.clone());
                }
            }
        }
        if let Some(s_list) = snap.sub_domain_cosmetic.get(cur) {
            for sel in s_list {
                if selectors.len() >= 120 {
                    break;
                }
                if !exceptions.contains(sel.as_str()) && !selectors.iter().any(|s| s == sel) {
                    selectors.push(sel.clone());
                }
            }
        }
        match cur.find('.') {
            Some(idx) => {
                cur = &cur[idx + 1..];
                if !cur.contains('.') {
                    break;
                }
            }
            None => break,
        }
    }

    for sel in &snap.user_global_cosmetic {
        if !exceptions.contains(sel.as_str()) && !selectors.iter().any(|s| s == sel) {
            selectors.push(sel.clone());
        }
    }

    if selectors.is_empty() {
        return String::new();
    }
    format!(
        "{}{{display:none!important;visibility:hidden!important;}}",
        selectors.join(",")
    )
}

/// Download & refresh all enabled filter list subscriptions in a background thread.
pub fn spawn_update_subscriptions(
    app_state: std::sync::Arc<std::sync::Mutex<crate::app::AppState>>,
    proxy: tao::event_loop::EventLoopProxy<crate::app::UserEvent>,
    only_stale: bool,
    silent: bool,
) {
    use crate::util::LockExt;
    let (subs_to_fetch, zh) = {
        let st = app_state.lock_safe();
        let now = now_unix_secs();
        let list: Vec<AdblockSubscription> = st
            .adblock
            .subscriptions
            .iter()
            .filter(|s| {
                s.enabled
                    && s.url.starts_with("https://")
                    && (!only_stale
                        || s.last_updated == 0
                        || now.saturating_sub(s.last_updated) >= 24 * 3600
                        || !AdblockConfig::subscription_cache_path(&s.id).exists())
            })
            .cloned()
            .collect();
        (list, crate::i18n::is_zh_locale(&st.config.language))
    };

    if subs_to_fetch.is_empty() {
        if !silent {
            let _ = proxy.send_event(crate::app::UserEvent::Toast(if zh {
                "没有已启用的广告规则订阅需要更新".to_string()
            } else {
                "No enabled adblock subscriptions to update".to_string()
            }));
        }
        return;
    }

    #[cfg(target_os = "windows")]
    {
        std::thread::spawn(move || {
            let mut updated_count = 0usize;
            let mut total_rules = 0usize;
            let mut results: Vec<(String, Result<(usize, usize), String>)> = Vec::new();
            for sub in subs_to_fetch {
                match crate::app::sync::https_get_bytes(&sub.url, 8 * 1024 * 1024) {
                    Ok(bytes) => {
                        let text = String::from_utf8_lossy(&bytes);
                        let parsed = parse_filter_list_text(&text);
                        let net_cnt = parsed.blocked_domains.len();
                        let cos_cnt: usize = parsed.domain_cosmetic.values().map(|v| v.len()).sum();
                        let cache_path = AdblockConfig::subscription_cache_path(&sub.id);
                        let _ = crate::util::atomic_write(&cache_path, text.as_bytes());
                        updated_count += 1;
                        total_rules += net_cnt + cos_cnt;
                        results.push((sub.id, Ok((net_cnt, cos_cnt))));
                    }
                    Err(e) => {
                        results.push((sub.id, Err(e)));
                    }
                }
            }
            let now = now_unix_secs();
            {
                let mut st = app_state.lock_safe();
                for (id, res) in &results {
                    if let Some(sub) = st.adblock.subscriptions.iter_mut().find(|s| &s.id == id) {
                        match res {
                            Ok((net_cnt, cos_cnt)) => {
                                sub.rule_count = *net_cnt;
                                sub.cosmetic_count = *cos_cnt;
                                sub.last_updated = now;
                                sub.last_error.clear();
                            }
                            Err(err) => {
                                sub.last_error = err.clone();
                            }
                        }
                    }
                }
                st.adblock.save();
                st.adblock_mtime = AdblockConfig::mtime();
                sync_dynamic_lists(&st.adblock);
            }
            let msg = if updated_count > 0 {
                if zh {
                    format!(
                        "已更新 {} 个广告规则订阅（共 {} 条规则）",
                        updated_count, total_rules
                    )
                } else {
                    format!(
                        "Updated {} adblock subscription(s) ({} rules)",
                        updated_count, total_rules
                    )
                }
            } else if zh {
                "广告规则订阅更新失败，请检查网络连接".to_string()
            } else {
                "Adblock subscription update failed — check network connection".to_string()
            };
            let _ = proxy.send_event(crate::app::UserEvent::AdblockListsUpdated {
                ok: updated_count > 0,
                silent,
                message: msg,
            });
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app_state, subs_to_fetch);
        if !silent {
            let _ = proxy.send_event(crate::app::UserEvent::Toast(if zh {
                "在线规则订阅下载目前仅支持桌面端，自定义屏蔽规则已同步生效".to_string()
            } else {
                "Online filter list downloads are desktop-only; custom rules are active".to_string()
            }));
        }
    }
}

pub fn set_active_page_url(url: &str) {
    let host = extract_host(url)
        .map(|h| h.to_ascii_lowercase())
        .unwrap_or_default();
    if let Ok(guard) = ACTIVE_PAGE_HOST.read() {
        if *guard == host {
            return;
        }
    }
    if let Ok(mut guard) = ACTIVE_PAGE_HOST.write() {
        *guard = host;
    }
}

/// Zero-allocation host extractor from an HTTP(S) URL.
pub fn extract_host(url: &str) -> Option<&str> {
    let rest = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))?;
    let authority = rest.split(['/', '?', '#']).next()?;
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host = host_port
        .split(':')
        .next()
        .unwrap_or(host_port)
        .trim_end_matches('.');
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

#[inline]
fn matches_domain_set(lower_host: &str, set: &HashSet<String>) -> bool {
    if set.is_empty() || lower_host.is_empty() {
        return false;
    }
    let mut cur = lower_host;
    loop {
        if set.contains(cur) {
            return true;
        }
        match cur.find('.') {
            Some(idx) => {
                cur = &cur[idx + 1..];
                if !cur.contains('.') {
                    break;
                }
            }
            None => break,
        }
    }
    false
}

/// Hierarchical domain lookup checking whitelist first, then static + custom blocklists.
/// When `page_host` is `Some(host)`, whitelist evaluation is scoped strictly to that tab's
/// host rather than the process-wide `active_page_host`, eliminating cross-tab/cross-window
/// whitelist races.
pub fn is_blocked_host_for_page(host: &str, page_host: Option<&str>) -> bool {
    if host.is_empty() || host.starts_with("fynexo.") || host == "localhost" {
        return false;
    }

    let lower_cow: std::borrow::Cow<'_, str> = if host.bytes().all(|b| !b.is_ascii_uppercase()) {
        std::borrow::Cow::Borrowed(host)
    } else {
        std::borrow::Cow::Owned(host.to_ascii_lowercase())
    };
    let lower = lower_cow.as_ref();

    let custom_matched = if HAS_DYNAMIC_RULES.load(Ordering::Relaxed) {
        let snapshot = DYNAMIC_ADBLOCK.read().ok().map(|guard| Arc::clone(&*guard));
        if let Some(snap) = snapshot {
            let fallback_host = if page_host.is_none() {
                ACTIVE_PAGE_HOST.read().ok().map(|g| g.clone()).unwrap_or_default()
            } else {
                String::new()
            };
            let effective_page_host = page_host.unwrap_or(&fallback_host);
            if !snap.whitelisted.is_empty()
                && (matches_domain_set(effective_page_host, &snap.whitelisted)
                    || matches_domain_set(lower, &snap.whitelisted))
            {
                return false;
            }
            if matches_domain_set(lower, &snap.custom_blocked) {
                true
            } else if !snap.sub_blocked.is_empty()
                && !matches_domain_set(lower, &snap.sub_exceptions)
                && matches_domain_set(lower, &snap.sub_blocked)
            {
                // Avoid blocking the exact top-level site the user intentionally navigated to
                let eff_clean = effective_page_host.trim_start_matches("www.");
                let req_clean = lower.trim_start_matches("www.");
                eff_clean.is_empty() || eff_clean != req_clean
            } else {
                false
            }
        } else {
            false
        }
    } else {
        false
    };

    if custom_matched {
        return true;
    }

    let mut cur = lower;
    loop {
        if AD_DOMAIN_SET.contains(cur) {
            return true;
        }
        match cur.find('.') {
            Some(idx) => {
                cur = &cur[idx + 1..];
                if !cur.contains('.') {
                    break;
                }
            }
            None => break,
        }
    }
    false
}

/// Hierarchical domain lookup using the global active page host fallback.
pub fn is_blocked_host(host: &str) -> bool {
    is_blocked_host_for_page(host, None)
}

/// Detects unmistakable first-party YouTube ad-serving/ad-telemetry URLs on `*.youtube.com`
/// (never touches `googlevideo.com` media streams, `/youtubei/v1/player`, or watchtime pings).
pub fn is_youtube_first_party_ad_url(lower_host: &str, url: &str) -> bool {
    if lower_host != "youtube.com" && !lower_host.ends_with(".youtube.com") {
        return false;
    }
    let after_scheme = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))
        .unwrap_or(url);
    let Some(slash_idx) = after_scheme.find('/') else {
        return false;
    };
    let path_and_query = after_scheme[slash_idx..].to_ascii_lowercase();
    path_and_query.starts_with("/pagead/")
        || path_and_query.starts_with("/api/stats/ads")
        || path_and_query.starts_with("/ptracking")
        || path_and_query.starts_with("/get_midroll_info")
        || path_and_query.starts_with("/ad_data_204")
}

#[inline]
pub fn should_block_url_for_page(url: &str, page_host: Option<&str>) -> bool {
    if !is_enabled() {
        return false;
    }
    match extract_host(url) {
        Some(host) => {
            if is_blocked_host_for_page(host, page_host) {
                return true;
            }
            let lower = host.to_ascii_lowercase();
            if is_youtube_first_party_ad_url(&lower, url) {
                if HAS_DYNAMIC_RULES.load(Ordering::Relaxed) {
                    if let Some(snap) = DYNAMIC_ADBLOCK.read().ok().map(|g| Arc::clone(&*g)) {
                        let fallback_host = if page_host.is_none() {
                            ACTIVE_PAGE_HOST.read().ok().map(|g| g.clone()).unwrap_or_default()
                        } else {
                            String::new()
                        };
                        let eff_page = page_host.unwrap_or(&fallback_host);
                        if !snap.whitelisted.is_empty()
                            && (matches_domain_set(eff_page, &snap.whitelisted)
                                || matches_domain_set(&lower, &snap.whitelisted))
                        {
                            return false;
                        }
                    }
                }
                return true;
            }
            false
        }
        None => false,
    }
}

#[inline]
pub fn should_block_url(url: &str) -> bool {
    should_block_url_for_page(url, None)
}

#[cfg(target_os = "windows")]
pub fn sync_windows_custom_filters(webview: &wry::WebView, cfg: &AdblockConfig) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_OTHER,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
    };
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        for domain in &cfg.custom_blocked_domains {
            if let Some(clean) = normalize_domain_entry(domain) {
                let sub_pattern = HSTRING::from(format!("*://*.{}/*", clean));
                let root_pattern = HSTRING::from(format!("*://{}/*", clean));
                let _ = core_wv.AddWebResourceRequestedFilter(
                    &sub_pattern,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                );
                let _ = core_wv.AddWebResourceRequestedFilter(
                    &root_pattern,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                );
            }
        }
        // When subscription domain lists are active, register a targeted sub-resource wildcard
        // (skipping DOCUMENT, MEDIA, FONT, STYLESHEET so page navigation & video streams pay zero IPC cost).
        if has_subscription_domains() {
            for ctx in [
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_OTHER,
            ] {
                let _ = core_wv.AddWebResourceRequestedFilter(w!("*://*/*"), ctx);
            }
        }
    }
}

#[cfg(target_os = "windows")]
pub fn attach_windows_adblock(
    webview: &wry::WebView,
    cfg: &AdblockConfig,
    page_host: Arc<RwLock<String>>,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL;
    use webview2_com::{take_pwstr, WebResourceRequestedEventHandler};
    use windows::core::{w, HSTRING, PWSTR};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    let env = webview.environment();

    unsafe {
        for &domain in AD_DOMAINS {
            let sub_pattern = HSTRING::from(format!("*://*.{}/*", domain));
            let root_pattern = HSTRING::from(format!("*://{}/*", domain));
            let _ = core_wv.AddWebResourceRequestedFilter(
                &sub_pattern,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
            );
            let _ = core_wv.AddWebResourceRequestedFilter(
                &root_pattern,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
            );
        }
        // Register YouTube first-party ad endpoints directly so WebView2 routes them to our handler
        for yt_pat in [
            w!("*://*.youtube.com/pagead/*"),
            w!("*://*.youtube.com/api/stats/ads*"),
            w!("*://*.youtube.com/ptracking*"),
            w!("*://*.youtube.com/get_midroll_info*"),
            w!("*://*.youtube.com/ad_data_204*"),
        ] {
            let _ = core_wv.AddWebResourceRequestedFilter(
                yt_pat,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
            );
        }
    }

    sync_windows_custom_filters(webview, cfg);

    unsafe {
        let mut token: i64 = 0;
        let _ = core_wv.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                if !is_enabled() {
                    return Ok(());
                }
                let Some(args) = args else {
                    return Ok(());
                };
                let req = args.Request()?;
                let mut uri_pwstr = PWSTR::null();
                req.Uri(&mut uri_pwstr)?;
                let uri = take_pwstr(uri_pwstr);

                let mut tab_host = page_host
                    .read()
                    .ok()
                    .map(|g| g.clone())
                    .unwrap_or_default();
                if tab_host.is_empty() {
                    if let Some(wv_ref) = sender.as_ref() {
                        let mut src_pwstr = PWSTR::null();
                        if wv_ref.Source(&mut src_pwstr).is_ok() {
                            let src = take_pwstr(src_pwstr);
                            if let Some(h) = extract_host(&src) {
                                tab_host = h.to_ascii_lowercase();
                            }
                        }
                    }
                }

                if should_block_url_for_page(&uri, Some(&tab_host)) {
                    record_block();
                    if let Ok(resp) = env.CreateWebResourceResponse(
                        None,
                        204,
                        w!("No Content"),
                        w!("Cache-Control: max-age=3600"),
                    ) {
                        let _ = args.SetResponse(&resp);
                    }
                }
                Ok(())
            })),
            &mut token,
        );
    }
}

/// Builds the Chrome DevTools Protocol `Emulation.setUserAgentOverride` JSON payload so
/// Chromium Client Hints (`Sec-CH-UA*`, `navigator.userAgentData`, `navigator.platform`)
/// stay consistent with the configured User-Agent string (or resets them when `None`).
pub fn cdp_user_agent_override_params(custom_ua: Option<&str>) -> String {
    let Some(raw) = custom_ua.map(str::trim).filter(|s| !s.is_empty()) else {
        return r#"{"userAgent":""}"#.to_string();
    };
    let lower = raw.to_ascii_lowercase();
    let is_android = lower.contains("android");
    let is_ios = lower.contains("iphone") || lower.contains("ipad") || lower.contains("ipod");
    let is_mobile = is_android || is_ios || lower.contains("mobile");
    let is_macos = !is_ios && (lower.contains("mac os x") || lower.contains("macintosh"));
    let is_linux = !is_android && lower.contains("linux");

    let chrome_full = raw
        .split_whitespace()
        .find_map(|tok| tok.strip_prefix("Chrome/").or_else(|| tok.strip_prefix("CriOS/")))
        .filter(|v| !v.is_empty() && v.chars().all(|c| c.is_ascii_digit() || c == '.'))
        .unwrap_or("134.0.0.0");
    let chrome_major = chrome_full.split('.').next().unwrap_or("134");

    let (ch_platform, ch_platform_ver, nav_platform, arch, bitness, model) = if is_android {
        let ver = raw
            .split("Android ")
            .nth(1)
            .and_then(|rest| rest.split([';', ')']).next())
            .map(str::trim)
            .filter(|v| !v.is_empty() && v.chars().all(|c| c.is_ascii_digit() || c == '.'))
            .map(|v| {
                if v.contains('.') {
                    v.to_string()
                } else {
                    format!("{v}.0.0")
                }
            })
            .unwrap_or_else(|| "14.0.0".to_string());
        let dev_model = if lower.contains("pixel 8") {
            "Pixel 8"
        } else {
            ""
        };
        ("Android", ver, "Linux armv8l", "", "", dev_model)
    } else if is_ios {
        ("iOS", "17.0.0".to_string(), "iPhone", "", "", "")
    } else if is_macos {
        ("macOS", "14.5.0".to_string(), "MacIntel", "arm", "64", "")
    } else if is_linux {
        ("Linux", "6.8.0".to_string(), "Linux x86_64", "x86", "64", "")
    } else {
        ("Windows", "15.0.0".to_string(), "Win32", "x86", "64", "")
    };

    serde_json::json!({
        "userAgent": raw,
        "platform": nav_platform,
        "userAgentMetadata": {
            "brands": [
                { "brand": "Not:A-Brand", "version": "24" },
                { "brand": "Chromium", "version": chrome_major },
                { "brand": "Google Chrome", "version": chrome_major }
            ],
            "fullVersionList": [
                { "brand": "Not:A-Brand", "version": "24.0.0.0" },
                { "brand": "Chromium", "version": chrome_full },
                { "brand": "Google Chrome", "version": chrome_full }
            ],
            "fullVersion": chrome_full,
            "platform": ch_platform,
            "platformVersion": ch_platform_ver,
            "architecture": arch,
            "model": model,
            "mobile": is_mobile,
            "bitness": bitness,
            "wow64": false
        }
    })
    .to_string()
}

#[cfg(target_os = "windows")]
static DEFAULT_WINDOWS_UA: LazyLock<RwLock<Option<String>>> = LazyLock::new(|| RwLock::new(None));

#[cfg(target_os = "windows")]
pub fn capture_default_windows_ua(webview: &wry::WebView) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings2;
    use windows::core::Interface;
    use wry::WebViewExtWindows;

    if DEFAULT_WINDOWS_UA.read().ok().and_then(|g| g.clone()).is_some() {
        return;
    }
    let core_wv = webview.webview();
    unsafe {
        if let Ok(settings) = core_wv.Settings() {
            if let Ok(settings2) = settings.cast::<ICoreWebView2Settings2>() {
                let mut pw = windows::core::PWSTR::null();
                if settings2.UserAgent(&mut pw).is_ok() {
                    let orig = webview2_com::take_pwstr(pw);
                    if !orig.is_empty()
                        && orig != crate::config::DESKTOP_CHROME_UA
                        && orig != crate::config::MOBILE_CHROME_UA
                    {
                        if let Ok(mut g) = DEFAULT_WINDOWS_UA.write() {
                            *g = Some(orig);
                        }
                    }
                }
            }
        }
    }
}

#[cfg(target_os = "windows")]
pub fn apply_windows_user_agent(webview: &wry::WebView, custom_ua: Option<&str>) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings2;
    use windows::core::{w, Interface, HSTRING};
    use wry::WebViewExtWindows;

    capture_default_windows_ua(webview);

    let core_wv = webview.webview();
    unsafe {
        if let Ok(settings) = core_wv.Settings() {
            if let Ok(settings2) = settings.cast::<ICoreWebView2Settings2>() {
                let target_ua = match custom_ua {
                    Some(ua) if !ua.trim().is_empty() => ua.to_string(),
                    _ => DEFAULT_WINDOWS_UA
                        .read()
                        .ok()
                        .and_then(|g| g.clone())
                        .unwrap_or_default(),
                };
                let h = HSTRING::from(target_ua);
                let _ = settings2.SetUserAgent(&h);
            }
        }

        // Synchronize Chromium Client Hints (Sec-CH-UA*, navigator.userAgentData, navigator.platform)
        let cdp_params = HSTRING::from(cdp_user_agent_override_params(custom_ua));
        let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let _ = core_wv.CallDevToolsProtocolMethod(
            w!("Emulation.setUserAgentOverride"),
            &cdp_params,
            &handler,
        );
    }
}

#[cfg(target_os = "windows")]
pub fn apply_windows_autofill(
    webview: &wry::WebView,
    password_autosave: bool,
    general_autofill: bool,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings4;
    use windows::core::Interface;
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        if let Ok(settings) = core_wv.Settings() {
            if let Ok(settings4) = settings.cast::<ICoreWebView2Settings4>() {
                let _ = settings4.SetIsPasswordAutosaveEnabled(password_autosave);
                let _ = settings4.SetIsGeneralAutofillEnabled(general_autofill);
            }
        }
    }
}

#[cfg(target_os = "windows")]
pub fn apply_windows_devtools(webview: &wry::WebView, enabled: bool) {
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        if let Ok(settings) = core_wv.Settings() {
            let _ = settings.SetAreDevToolsEnabled(enabled);
        }
    }
}

#[cfg(target_os = "windows")]
fn vk_matches_key_name(vk: u32, key_name: &str) -> bool {
    match key_name {
        "tab" => vk == 0x09,
        "escape" | "esc" => vk == 0x1B,
        "pageup" => vk == 0x21,
        "pagedown" => vk == 0x22,
        "home" => vk == 0x24,
        "arrowleft" | "left" => vk == 0x25,
        "arrowup" | "up" => vk == 0x26,
        "arrowright" | "right" => vk == 0x27,
        "arrowdown" | "down" => vk == 0x28,
        "delete" | "del" => vk == 0x2E,
        "backspace" => vk == 0x08,
        "," | "comma" => vk == 0xBC,
        "=" | "+" | "plus" | "equal" => vk == 0xBB || vk == 0x6B,
        "-" | "_" | "minus" => vk == 0xBD || vk == 0x6D,
        "0" => vk == 0x30 || vk == 0x60,
        "f1" => vk == 0x70,
        "f2" => vk == 0x71,
        "f3" => vk == 0x72,
        "f4" => vk == 0x73,
        "f5" => vk == 0x74,
        "f6" => vk == 0x75,
        "f7" => vk == 0x76,
        "f8" => vk == 0x77,
        "f9" => vk == 0x78,
        "f10" => vk == 0x79,
        "f11" => vk == 0x7A,
        "f12" => vk == 0x7B,
        other if other.len() == 1 => {
            let b = other.as_bytes()[0].to_ascii_uppercase();
            if b.is_ascii_alphanumeric() {
                vk == (b as u32)
            } else {
                false
            }
        }
        _ => false,
    }
}

#[cfg(target_os = "windows")]
fn match_vk_combo(combo: &str, vk: u32, ctrl: bool, shift: bool, alt: bool) -> bool {
    let parts: Vec<String> = combo
        .split('+')
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.is_empty() {
        return false;
    }
    let want_ctrl = parts.iter().any(|p| p == "ctrl" || p == "cmd" || p == "meta");
    let want_shift = parts.iter().any(|p| p == "shift");
    let want_alt = parts.iter().any(|p| p == "alt");
    let Some(key_part) = parts.last() else {
        return false;
    };
    ctrl == want_ctrl && shift == want_shift && alt == want_alt && vk_matches_key_name(vk, key_part)
}

#[cfg(target_os = "windows")]
fn resolve_windows_accelerator_action(
    kb: &crate::config::KeybindsConfig,
    vk: u32,
    ctrl: bool,
    shift: bool,
    alt: bool,
) -> Option<String> {
    if match_vk_combo(&kb.omnibox, vk, ctrl, shift, alt)
        || (alt && !ctrl && !shift && vk == b'D' as u32)
        || (!ctrl && !shift && !alt && vk == 0x75) // F6
    {
        return Some("open_omnibox".to_string());
    }
    if (ctrl && !alt && !shift && vk == b'K' as u32)
        || (ctrl && shift && !alt && vk == b'P' as u32)
    {
        return Some("open_command_palette".to_string());
    }
    if match_vk_combo(&kb.reopen_closed_tab, vk, ctrl, shift, alt) {
        return Some("reopen_closed_tab".to_string());
    }
    if match_vk_combo(&kb.new_incognito_window, vk, ctrl, shift, alt) {
        return Some("new_incognito_window".to_string());
    }
    if match_vk_combo(&kb.new_window, vk, ctrl, shift, alt) {
        return Some("new_window".to_string());
    }
    if ctrl && shift && !alt && vk == b'W' as u32 {
        return Some("close_window".to_string());
    }
    if match_vk_combo(&kb.new_tab, vk, ctrl, shift, alt) {
        return Some("new_tab".to_string());
    }
    if match_vk_combo(&kb.close_tab, vk, ctrl, shift, alt)
        || (ctrl && !shift && !alt && vk == 0x73) // Ctrl+F4
    {
        return Some("close_tab".to_string());
    }
    if match_vk_combo(&kb.prev_tab, vk, ctrl, shift, alt)
        || (ctrl && !shift && !alt && vk == 0x21) // Ctrl+PageUp
    {
        return Some("prev_tab".to_string());
    }
    if match_vk_combo(&kb.next_tab, vk, ctrl, shift, alt)
        || (ctrl && !shift && !alt && vk == 0x22) // Ctrl+PageDown
    {
        return Some("next_tab".to_string());
    }
    if alt && !ctrl && !shift && vk == 0x24 {
        return Some("go_home".to_string());
    }
    if match_vk_combo(&kb.reload, vk, ctrl, shift, alt)
        || (!ctrl && !shift && !alt && vk == 0x74) // F5
    {
        return Some("reload".to_string());
    }
    if match_vk_combo(&kb.go_back, vk, ctrl, shift, alt) {
        return Some("go_back".to_string());
    }
    if match_vk_combo(&kb.go_forward, vk, ctrl, shift, alt) {
        return Some("go_forward".to_string());
    }
    if match_vk_combo(&kb.boss_key, vk, ctrl, shift, alt) {
        return Some("boss_key".to_string());
    }
    if match_vk_combo(&kb.fullscreen, vk, ctrl, shift, alt) {
        return Some("fullscreen".to_string());
    }
    if match_vk_combo(&kb.preferences, vk, ctrl, shift, alt) {
        return Some("open_preferences".to_string());
    }
    if match_vk_combo(&kb.devtools, vk, ctrl, shift, alt)
        || (ctrl && shift && !alt && vk == b'I' as u32)
    {
        return Some("devtools".to_string());
    }
    if match_vk_combo(&kb.dev_drawer, vk, ctrl, shift, alt) {
        return Some("dev_drawer".to_string());
    }
    if match_vk_combo(&kb.zoom_in, vk, ctrl, shift, alt) {
        return Some("zoom_in".to_string());
    }
    if match_vk_combo(&kb.zoom_out, vk, ctrl, shift, alt) {
        return Some("zoom_out".to_string());
    }
    if match_vk_combo(&kb.zoom_reset, vk, ctrl, shift, alt) {
        return Some("zoom_reset".to_string());
    }
    if ctrl && !shift && !alt && vk == b'H' as u32 {
        return Some("open_history".to_string());
    }
    if ctrl && !shift && !alt && vk == b'J' as u32 {
        return Some("toggle_downloads".to_string());
    }
    if ctrl && shift && !alt && vk == b'O' as u32 {
        return Some("open_bookmarks".to_string());
    }
    if ctrl && !shift && !alt && (0x31..=0x39).contains(&vk) {
        return Some(format!("tab_index:{}", vk - 0x30));
    }
    None
}

/// Attaches a native WebView2 `AcceleratorKeyPressed` hook so core browser shortcuts
/// work reliably even when keyboard focus is trapped inside cross-origin iframes or PDF viewers.
#[cfg(target_os = "windows")]
pub fn attach_windows_accelerators(
    webview: &wry::WebView,
    win_id: usize,
    app_state: std::sync::Arc<std::sync::Mutex<crate::app::AppState>>,
    tab_manager: std::sync::Arc<std::sync::Mutex<crate::tabs::TabManager>>,
    proxy: tao::event_loop::EventLoopProxy<crate::app::UserEvent>,
) {
    use crate::util::LockExt;
    use webview2_com::AcceleratorKeyPressedEventHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN, COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};
    use wry::WebViewExtWindows;

    let controller = webview.controller();
    unsafe {
        let mut token = 0i64;
        let handler = AcceleratorKeyPressedEventHandler::create(Box::new(move |_ctrl, args_opt| {
            let Some(args) = args_opt else {
                return Ok(());
            };
            let mut kind = Default::default();
            if args.KeyEventKind(&mut kind).is_err() {
                return Ok(());
            }
            if kind != COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN
                && kind != COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN
            {
                return Ok(());
            }
            let mut vk: u32 = 0;
            if args.VirtualKey(&mut vk).is_err() || vk == 0 {
                return Ok(());
            }
            let ctrl = GetKeyState(VK_CONTROL.0 as i32) < 0;
            let shift = GetKeyState(VK_SHIFT.0 as i32) < 0;
            let alt = GetKeyState(VK_MENU.0 as i32) < 0;
            // Fast-path: plain typing keys (no Ctrl/Alt and not a Function key F1..F24) skip mutex locks.
            if !ctrl && !alt && !(0x70..=0x87).contains(&vk) {
                return Ok(());
            }
            // Never interfere while the user is on fynexo://settings (e.g. recording custom keybinds).
            if tab_manager.lock_safe().active_url() == "fynexo://settings" {
                return Ok(());
            }
            let action = {
                let st = app_state.lock_safe();
                resolve_windows_accelerator_action(&st.keybinds, vk, ctrl, shift, alt)
            };
            if let Some(action) = action {
                let _ = args.SetHandled(true);
                let _ = proxy.send_event(crate::app::UserEvent::NativeAccelerator {
                    win_id,
                    action,
                });
            }
            Ok(())
        }));
        let _ = controller.add_AcceleratorKeyPressed(&handler, &mut token);
    }
}

#[cfg(target_os = "windows")]
pub fn apply_windows_color_scheme(webview: &wry::WebView, prefer_dark: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_13, COREWEBVIEW2_PREFERRED_COLOR_SCHEME_DARK,
        COREWEBVIEW2_PREFERRED_COLOR_SCHEME_LIGHT,
    };
    use windows::core::Interface;
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        if let Ok(wv13) = core_wv.cast::<ICoreWebView2_13>() {
            if let Ok(profile) = wv13.Profile() {
                let scheme = if prefer_dark {
                    COREWEBVIEW2_PREFERRED_COLOR_SCHEME_DARK
                } else {
                    COREWEBVIEW2_PREFERRED_COLOR_SCHEME_LIGHT
                };
                let _ = profile.SetPreferredColorScheme(scheme);
            }
        }
    }
}

#[cfg(target_os = "windows")]
pub fn attach_windows_resilience(
    webview: &wry::WebView,
    password_autosave: bool,
    general_autofill: bool,
    win_id: usize,
    tab_id: Arc<AtomicUsize>,
    proxy: tao::event_loop::EventLoopProxy<crate::app::events::UserEvent>,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PROCESS_FAILED_KIND, COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE,
    };
    use webview2_com::ProcessFailedEventHandler;
    use wry::WebViewExtWindows;

    apply_windows_autofill(webview, password_autosave, general_autofill);

    let core_wv = webview.webview();
    unsafe {
        let mut token: i64 = 0;
        let _ = core_wv.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(move |_, args| {
                let tid = tab_id.load(Ordering::Acquire);
                if tid == 0 {
                    return Ok(());
                }
                let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
                if let Some(a) = args {
                    let _ = a.ProcessFailedKind(&mut kind);
                }
                let unresponsive =
                    kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE;
                if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                    || kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED
                    || unresponsive
                {
                    let _ = proxy.send_event(crate::app::events::UserEvent::RendererCrashed {
                        win_id,
                        tab_id: tid,
                        unresponsive,
                    });
                }
                Ok(())
            })),
            &mut token,
        );
    }
}

#[cfg(target_os = "windows")]
pub fn launch_external_scheme_windows(url: &str) -> bool {
    use windows::core::{w, HSTRING};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    if url.len() > 2048 || url.bytes().any(|b| b < 0x20 || b == 0x7f) {
        return false;
    }

    let lower = url.to_ascii_lowercase();
    let is_safe_external =
        lower.starts_with("mailto:") || lower.starts_with("tel:") || lower.starts_with("sms:");

    if !is_safe_external {
        return false;
    }

    let target = HSTRING::from(url);
    unsafe {
        let res = ShellExecuteW(
            Some(HWND::default()),
            w!("open"),
            &target,
            None,
            None,
            SW_SHOWNORMAL,
        );
        (res.0 as isize) > 32
    }
}

#[cfg(target_os = "windows")]
pub fn open_folder_in_explorer(path: &std::path::Path) {
    use windows::core::{w, HSTRING};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let _ = std::fs::create_dir_all(path);
    let target = HSTRING::from(path.as_os_str());
    unsafe {
        let _ = ShellExecuteW(
            Some(HWND::default()),
            w!("open"),
            &target,
            None,
            None,
            SW_SHOWNORMAL,
        );
    }
}

/// Returns `true` when the filename lacks a safe extension or looks like an executable/script/shortcut.
pub fn is_dangerous_download_filename(raw_name: &str) -> bool {
    let trimmed = raw_name.trim().trim_end_matches(['.', ' ']);
    let ext = std::path::Path::new(trimmed)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if ext.is_empty() {
        return true;
    }
    matches!(
        ext.as_str(),
        "exe"
            | "msi"
            | "msp"
            | "bat"
            | "cmd"
            | "com"
            | "scr"
            | "pif"
            | "ps1"
            | "psm1"
            | "vbs"
            | "vbe"
            | "js"
            | "jse"
            | "wsf"
            | "wsh"
            | "hta"
            | "lnk"
            | "url"
            | "reg"
            | "dll"
            | "cpl"
            | "inf"
            | "jar"
            | "py"
            | "sh"
            | "chm"
            | "scf"
    )
}

#[cfg(target_os = "windows")]
pub fn open_download_path(full: &std::path::Path) -> bool {
    use windows::core::{w, HSTRING};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    if !full.is_file() {
        return false;
    }
    let fname = full
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("");
    if is_dangerous_download_filename(fname) {
        let select_arg = HSTRING::from(format!("/select,\"{}\"", full.display()));
        unsafe {
            let res = ShellExecuteW(
                Some(HWND::default()),
                w!("open"),
                w!("explorer.exe"),
                &select_arg,
                None,
                SW_SHOWNORMAL,
            );
            return (res.0 as isize) > 32;
        }
    }
    let target = HSTRING::from(full.as_os_str());
    unsafe {
        let res = ShellExecuteW(
            Some(HWND::default()),
            w!("open"),
            &target,
            None,
            None,
            SW_SHOWNORMAL,
        );
        (res.0 as isize) > 32
    }
}

#[cfg(target_os = "windows")]
pub fn reveal_download_path(full: &std::path::Path, fallback_root: &std::path::Path) -> bool {
    use windows::core::{w, HSTRING};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    if !full.is_file() {
        open_folder_in_explorer(fallback_root);
        return false;
    }
    let select_arg = HSTRING::from(format!("/select,\"{}\"", full.display()));
    unsafe {
        let res = ShellExecuteW(
            Some(HWND::default()),
            w!("open"),
            w!("explorer.exe"),
            &select_arg,
            None,
            SW_SHOWNORMAL,
        );
        (res.0 as isize) > 32
    }
}

#[cfg(target_os = "windows")]
pub fn open_download_file(downloads_root: &std::path::Path, raw_name: &str) -> bool {
    let clean = raw_name.trim();
    if clean.is_empty()
        || clean.contains('/')
        || clean.contains('\\')
        || clean.contains("..")
    {
        return false;
    }
    let Some(file_only) = std::path::Path::new(clean).file_name() else {
        return false;
    };
    open_download_path(&downloads_root.join(file_only))
}

#[cfg(target_os = "windows")]
pub fn reveal_download_in_explorer(downloads_root: &std::path::Path, raw_name: &str) -> bool {
    let clean = raw_name.trim();
    if clean.is_empty()
        || clean.contains('/')
        || clean.contains('\\')
        || clean.contains("..")
    {
        return false;
    }
    let Some(file_only) = std::path::Path::new(clean).file_name() else {
        return false;
    };
    reveal_download_path(&downloads_root.join(file_only), downloads_root)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn domain_entries_are_normalised() {
        assert_eq!(normalize_domain_entry("  HTTPS://WWW.Ads.Example.com/path?x=1 ").as_deref(), Some("ads.example.com"));
        assert_eq!(normalize_domain_entry("*.tracker.net").as_deref(), Some("tracker.net"));
        assert_eq!(normalize_domain_entry("host.io:8080/a").as_deref(), Some("host.io"));
        assert_eq!(normalize_domain_entry("*://cdn.example.org#frag").as_deref(), Some("cdn.example.org"));
    }

    #[test]
    fn invalid_domain_entries_are_rejected() {
        assert_eq!(normalize_domain_entry(""), None);
        assert_eq!(normalize_domain_entry("   "), None);
        assert_eq!(normalize_domain_entry("localhost"), None);
        assert_eq!(normalize_domain_entry("has space.com"), None);
        assert_eq!(normalize_domain_entry("bad..domain.com"), None);
        assert_eq!(normalize_domain_entry("-bad.example.com"), None);
        assert_eq!(normalize_domain_entry("bad\"quote.com"), None);
        assert_eq!(normalize_domain_entry("bad*wild.com"), None);
    }

    #[test]
    fn sanitize_dedups_and_cleans_lists() {
        let mut cfg = AdblockConfig {
            custom_blocked_domains: vec!["Ads.com".into(), "https://ads.com/x".into(), "bad".into()],
            whitelisted_domains: vec!["*.ok.org".into(), "ok.org".into()],
            ..Default::default()
        };
        cfg.sanitize();
        assert_eq!(cfg.custom_blocked_domains, vec!["ads.com".to_string()]);
        assert_eq!(cfg.whitelisted_domains, vec!["ok.org".to_string()]);
    }

    #[test]
    fn dangerous_download_extensions_are_flagged() {
        for bad in [
            "setup.exe",
            "SCRIPT.BAT",
            "payload.exe.",
            "run.ps1 ",
            "helper.js",
            "shortcut.lnk",
            "installer.msi",
            "noext",
        ] {
            assert!(is_dangerous_download_filename(bad), "expected dangerous: {bad}");
        }
        for safe in [
            "report.pdf",
            "photo.png",
            "fynexo_rules.json",
            "notes.txt",
            "archive.zip",
            "clip.mp4",
        ] {
            assert!(!is_dangerous_download_filename(safe), "expected safe: {safe}");
        }
    }

    #[test]
    fn per_tab_whitelist_does_not_leak_across_tabs() {
        let cfg = AdblockConfig {
            custom_blocked_domains: vec!["tracker.custom.example".into()],
            whitelisted_domains: vec!["friendly.example".into()],
            ..Default::default()
        };
        sync_dynamic_lists(&cfg);
        set_active_page_url("https://friendly.example/article");

        // Tab on the whitelisted host bypasses adblock
        assert!(!is_blocked_host_for_page(
            "ads.doubleclick.net",
            Some("friendly.example")
        ));
        // Concurrent tab on a different host MUST still block ads even while global active_page_host is whitelisted
        assert!(is_blocked_host_for_page(
            "ads.doubleclick.net",
            Some("other.example")
        ));
        assert!(is_blocked_host_for_page(
            "sub.tracker.custom.example",
            Some("other.example")
        ));
    }

    #[test]
    fn cdp_user_agent_override_syncs_client_hints_metadata() {
        let reset: serde_json::Value =
            serde_json::from_str(&cdp_user_agent_override_params(None)).unwrap();
        assert_eq!(reset["userAgent"], "");
        assert!(reset.get("userAgentMetadata").is_none());

        let mob: serde_json::Value = serde_json::from_str(&cdp_user_agent_override_params(Some(
            crate::config::MOBILE_CHROME_UA,
        )))
        .unwrap();
        assert_eq!(mob["platform"], "Linux armv8l");
        assert_eq!(mob["userAgentMetadata"]["mobile"], true);
        assert_eq!(mob["userAgentMetadata"]["platform"], "Android");
        assert_eq!(mob["userAgentMetadata"]["platformVersion"], "14.0.0");
        assert_eq!(mob["userAgentMetadata"]["model"], "Pixel 8");

        let desk: serde_json::Value = serde_json::from_str(&cdp_user_agent_override_params(Some(
            crate::config::DESKTOP_CHROME_UA,
        )))
        .unwrap();
        assert_eq!(desk["platform"], "Win32");
        assert_eq!(desk["userAgentMetadata"]["mobile"], false);
        assert_eq!(desk["userAgentMetadata"]["platform"], "Windows");
    }

    #[test]
    fn youtube_first_party_ad_urls_are_blocked_without_breaking_playback() {
        assert!(is_youtube_first_party_ad_url(
            "m.youtube.com",
            "https://m.youtube.com/pagead/adview?ai=1"
        ));
        assert!(is_youtube_first_party_ad_url(
            "www.youtube.com",
            "https://www.youtube.com/api/stats/ads?ns=yt"
        ));
        assert!(is_youtube_first_party_ad_url(
            "m.youtube.com",
            "https://m.youtube.com/get_midroll_info?v=abc"
        ));
        assert!(!is_youtube_first_party_ad_url(
            "m.youtube.com",
            "https://m.youtube.com/watch?v=dQw4w9WgXcQ"
        ));
        assert!(!is_youtube_first_party_ad_url(
            "m.youtube.com",
            "https://m.youtube.com/youtubei/v1/player"
        ));
        assert!(!is_youtube_first_party_ad_url(
            "rr1---sn.googlevideo.com",
            "https://rr1---sn.googlevideo.com/videoplayback?id=1"
        ));
    }

    #[test]
    fn filter_list_parser_extracts_domains_exceptions_and_safe_cosmetics() {
        let list = r#"
! Title: Sample List
||ads.example.com^
||tracker.test.org^$third-party
@@||safe.example.com^
0.0.0.0 pop.badhost.net
news.example.com##.promo-banner
news.example.com#@#.keep-me
news.example.com##div{background:url(evil)}
"#;
        let parsed = parse_filter_list_text(list);
        assert!(parsed.blocked_domains.contains("ads.example.com"));
        assert!(parsed.blocked_domains.contains("tracker.test.org"));
        assert!(parsed.blocked_domains.contains("pop.badhost.net"));
        assert!(parsed.exception_domains.contains("safe.example.com"));
        let cos = parsed.domain_cosmetic.get("news.example.com").unwrap();
        assert_eq!(cos, &vec![".promo-banner".to_string()]);
        assert!(parsed
            .cosmetic_exceptions
            .get("news.example.com")
            .unwrap()
            .contains(".keep-me"));
    }

    #[test]
    fn cosmetic_rule_sanitizer_rejects_css_injection() {
        assert_eq!(
            sanitize_cosmetic_rule("Example.com##.ad-float"),
            Some("example.com##.ad-float".to_string())
        );
        assert!(sanitize_cosmetic_rule("example.com##.x{display:block}").is_none());
        assert!(sanitize_cosmetic_rule("example.com##</style><script>").is_none());
        assert!(sanitize_cosmetic_rule("example.com##body { url(http://x) }").is_none());
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn windows_accelerator_matcher_resolves_custom_and_standard_combos() {
        let kb = crate::config::KeybindsConfig::default();
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'L' as u32, true, false, false),
            Some("open_omnibox".to_string())
        );
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'N' as u32, true, true, false),
            Some("new_incognito_window".to_string())
        );
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'W' as u32, true, true, false),
            Some("close_window".to_string())
        );
        assert_eq!(
            resolve_windows_accelerator_action(&kb, 0x7A, false, false, false), // VK_F11
            Some("fullscreen".to_string())
        );
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'3' as u32, true, false, false),
            Some("tab_index:3".to_string())
        );
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'H' as u32, false, true, true),
            Some("boss_key".to_string())
        );
        // Normal typing without modifiers should not be intercepted
        assert_eq!(
            resolve_windows_accelerator_action(&kb, b'A' as u32, false, false, false),
            None
        );
    }
}
