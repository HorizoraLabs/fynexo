use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU8, AtomicUsize, Ordering};
use std::sync::{Arc, LazyLock, RwLock};
use std::time::SystemTime;

use crate::config::{
    data_dir, display_path_preferring_local, now_unix_secs, synced_json_mtime, synced_json_path,
    synced_json_save,
};

static ADBLOCK_ENABLED: AtomicBool = AtomicBool::new(true);
static POPUP_BLOCKER_ENABLED: AtomicBool = AtomicBool::new(true);
static STRICT_THIRD_PARTY_ENABLED: AtomicBool = AtomicBool::new(true);
static CLEAN_URLS_ENABLED: AtomicBool = AtomicBool::new(true);
/// 0 = off (unrestricted), 1 = moderate (default: verified 18+ + allowlist, block gambling & unverified 18+), 2 = strict (safe only)
static CONTENT_FILTER_MODE: AtomicU8 = AtomicU8::new(1);
static BLOCKED_COUNT: AtomicUsize = AtomicUsize::new(0);

/// Built-in curated safe third-party CDN, media, font, auth, captcha, and payment root domains.
/// Used by Allowlist-First Shield (`adblock_strict_third_party`) so normal websites keep full
/// functionality while unknown/rotating third-party ad/popunder/tracker scripts & fetches are
/// blocked by default without requiring the user to maintain a blocklist.
pub const SAFE_THIRD_PARTY_DOMAINS: &[&str] = &[
    // Google / YouTube / Fonts / Captcha (note: ad endpoints like youtube.com/pagead/* & doubleclick.net are still blocked first)
    "google.com",
    "youtube.com",
    "gstatic.com",
    "googleapis.com",
    "googleusercontent.com",
    "ggpht.com",
    "ytimg.com",
    "googlevideo.com",
    "youtube-nocookie.com",
    "recaptcha.net",
    "gvt1.com",
    "gvt2.com",
    "firebaseapp.com",
    "firebasestorage.googleapis.com",
    // GitHub / GitLab / Dev CDNs
    "github.com",
    "githubassets.com",
    "githubusercontent.com",
    "gitlab-static.net",
    "jsdelivr.net",
    "unpkg.com",
    "esm.sh",
    "esm.run",
    "skypack.dev",
    "cdnjs.cloudflare.com",
    "cloudflare.com",
    "challenges.cloudflare.com",
    "hcaptcha.com",
    "bootstrapcdn.com",
    "fontawesome.com",
    "jquery.com",
    "tailwindcss.com",
    "bootcdn.net",
    "staticfile.org",
    "loli.net",
    "npmmirror.com",
    // Cloud storage & global CDNs
    "cloudfront.net",
    "amazonaws.com",
    "akamaized.net",
    "akamaihd.net",
    "akamai.net",
    "fastly.net",
    "fastlylb.net",
    "azureedge.net",
    "msecnd.net",
    "aspnetcdn.com",
    "windows.net",
    "b-cdn.net",
    "bunny.net",
    "imgix.net",
    "cloudinary.com",
    "kxcdn.net",
    "stackpathcdn.com",
    "edgecastcdn.net",
    "hwcdn.net",
    "r2.dev",
    "digitaloceanspaces.com",
    "pages.dev",
    "vercel.app",
    "netlify.app",
    // Major platforms & social media assets
    "fbcdn.net",
    "cdninstagram.com",
    "twimg.com",
    "redd.it",
    "redditstatic.com",
    "redditmedia.com",
    "wikimedia.org",
    "wikipedia.org",
    "vimeocdn.com",
    "vimeo.com",
    "nflxvideo.net",
    "nflxext.com",
    "nflximg.net",
    "scdn.co",
    "spotifycdn.com",
    "discordapp.com",
    "discordapp.net",
    "discord.gg",
    "steamstatic.com",
    "steamcontent.com",
    "twitchcdn.net",
    "jtvnw.net",
    "ttvnw.net",
    "mzstatic.com",
    "apple.com",
    "cdn-apple.com",
    "icloud.com",
    "s-microsoft.com",
    "office.net",
    "live.com",
    "microsoft.com",
    "microsoftonline.com",
    "gravatar.com",
    "imgur.com",
    "wp.com",
    "wordpress.com",
    "typekit.net",
    "shopifycdn.com",
    "squarespace-cdn.com",
    "wixstatic.com",
    "website-files.com",
    "algolia.net",
    "algolianet.com",
    "mapbox.com",
    "openstreetmap.org",
    "slack-edge.com",
    "slack-imgs.com",
    "atl-paas.net",
    "atlassian.net",
    // Auth & Payments
    "stripe.com",
    "stripecdn.com",
    "paypal.com",
    "paypalobjects.com",
    "alipayobjects.com",
    "alipay.com",
    "auth0.com",
    "clerk.accounts.dev",
    "okta.com",
    "appleid.apple.com",
    // CJK / APAC major platform asset CDNs
    "bilibili.com",
    "qq.com",
    "hdslb.com",
    "bilivideo.com",
    "bilivideo.cn",
    "biliapi.net",
    "biliapi.com",
    "alicdn.com",
    "aliyuncs.com",
    "tbcdn.cn",
    "taobaocdn.com",
    "gtimg.com",
    "qpic.cn",
    "myqcloud.com",
    "qcloud.com",
    "bdstatic.com",
    "bcebos.com",
    "byteimg.com",
    "bytecdn.cn",
    "pstatp.com",
    "douyinpic.com",
    "douyinvod.com",
    "tiktokcdn.com",
    "tiktokv.com",
    "muscdn.com",
    "sinaimg.cn",
    "weibocdn.com",
    "zhimg.com",
    "xhscdn.com",
    "126.net",
    "127.net",
    "360buyimg.com",
    "pddpic.com",
    "meituan.net",
    "dpfile.com",
    "doubanio.com",
    "csdnimg.cn",
    "cnblogscdn.com",
    "qiniucdn.com",
    "qnssl.com",
    "upyun.com",
    "ksyun.com",
    "pximg.net",
    "nimg.jp",
    "yimg.com",
    "pstatic.net",
    "kakaocdn.net",
    "daumcdn.net",
    "line-scdn.net",
    "media-amazon.com",
    "images-amazon.com",
    "ebayimg.com",
    "ebaystatic.com",
    "dmcdn.net",
    "mozilla.net",
    "mozilla.org",
];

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

fn default_sub_kind() -> String {
    "adblock".to_string()
}

pub fn normalize_subscription_kind(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "gambling" | "bet" => "gambling",
        "adult" | "nsfw" | "18+" => "adult",
        _ => "adblock",
    }
}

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
    /// Subscription category: `"adblock"` (default) | `"gambling"` | `"adult"`.
    #[serde(default = "default_sub_kind")]
    pub kind: String,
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
            kind: "adblock".to_string(),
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
            kind: "adblock".to_string(),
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
            kind: "adblock".to_string(),
        },
        AdblockSubscription {
            id: "easylist_china".to_string(),
            name: "EasyList China".to_string(),
            url: "https://easylist-downloads.adblockplus.org/easylistchina.txt".to_string(),
            enabled: false,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
            kind: "adblock".to_string(),
        },
        AdblockSubscription {
            id: "hagezi_gambling".to_string(),
            name: "HaGeZi Gambling Blocklist".to_string(),
            url: "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/domains/gambling.mini.txt".to_string(),
            enabled: true,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
            kind: "gambling".to_string(),
        },
        AdblockSubscription {
            id: "hagezi_nsfw".to_string(),
            name: "HaGeZi NSFW / 18+ Blocklist".to_string(),
            url: "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/domains/nsfw.txt".to_string(),
            enabled: true,
            rule_count: 0,
            cosmetic_count: 0,
            last_updated: 0,
            last_error: String::new(),
            builtin: true,
            kind: "adult".to_string(),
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
    /// Sites trusted to open popups / new windows freely.
    #[serde(default)]
    pub popup_allowed_domains: Vec<String>,
    /// Site Blacklist: domains completely blocked from visiting/accessing at all.
    #[serde(default)]
    pub site_blacklist: Vec<String>,
    /// Extra 18+ domains allowed under `"moderate"` (Verified Only) content filter mode.
    #[serde(default)]
    pub content_filter_allowlist: Vec<String>,
}

impl Default for AdblockConfig {
    fn default() -> Self {
        Self {
            custom_blocked_domains: Vec::new(),
            whitelisted_domains: Vec::new(),
            cosmetic_rules: Vec::new(),
            subscriptions: default_adblock_subscriptions(),
            popup_allowed_domains: Vec::new(),
            site_blacklist: Vec::new(),
            content_filter_allowlist: Vec::new(),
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

        let mut clean_popup = Vec::with_capacity(self.popup_allowed_domains.len());
        for d in &self.popup_allowed_domains {
            if let Some(norm) = normalize_domain_entry(d) {
                if !clean_popup.contains(&norm) {
                    clean_popup.push(norm);
                }
            }
        }
        self.popup_allowed_domains = clean_popup;

        let mut clean_blacklist = Vec::with_capacity(self.site_blacklist.len());
        for d in &self.site_blacklist {
            if let Some(norm) = normalize_domain_entry(d) {
                if !clean_blacklist.contains(&norm) {
                    clean_blacklist.push(norm);
                }
            }
        }
        self.site_blacklist = clean_blacklist;

        let mut clean_content_allow = Vec::with_capacity(self.content_filter_allowlist.len());
        for d in &self.content_filter_allowlist {
            if let Some(norm) = normalize_domain_entry(d) {
                if !clean_content_allow.contains(&norm) {
                    clean_content_allow.push(norm);
                }
            }
        }
        self.content_filter_allowlist = clean_content_allow;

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
            for s in &mut self.subscriptions {
                s.kind = normalize_subscription_kind(&s.kind).to_string();
                match s.id.as_str() {
                    "peter_lowe" | "easylist" | "easyprivacy" => {
                        s.builtin = true;
                    }
                    "easylist_china" => {
                        s.builtin = true;
                        s.name = "EasyList China".to_string();
                    }
                    "hagezi_gambling" => {
                        s.builtin = true;
                        s.name = "HaGeZi Gambling Blocklist".to_string();
                        if s.url.contains("cdn.jsdelivr.net/gh/hagezi/") {
                            s.url = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/domains/gambling.mini.txt".to_string();
                            s.last_error.clear();
                            s.last_updated = 0;
                        }
                    }
                    "hagezi_nsfw" => {
                        s.builtin = true;
                        s.name = "HaGeZi NSFW / 18+ Blocklist".to_string();
                        if s.url.contains("cdn.jsdelivr.net/gh/hagezi/") {
                            s.url = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/domains/nsfw.txt".to_string();
                            s.last_error.clear();
                            s.last_updated = 0;
                        }
                    }
                    _ => {}
                }
            }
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
                    let had_legacy_jsdelivr = cfg
                        .subscriptions
                        .iter()
                        .any(|s| s.url.contains("cdn.jsdelivr.net/gh/hagezi/"));
                    cfg.sanitize();
                    if had_legacy_jsdelivr {
                        cfg.save();
                    }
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

#[derive(Default)]
struct CompiledSubscriptions {
    sub_blocked: HashSet<String>,
    sub_exceptions: HashSet<String>,
    sub_gambling: HashSet<String>,
    sub_adult: HashSet<String>,
    sub_domain_cosmetic: HashMap<String, Vec<String>>,
    sub_cosmetic_exceptions: HashMap<String, HashSet<String>>,
}

#[derive(Default, Clone)]
struct DynamicAdblockState {
    custom_blocked: HashSet<String>,
    whitelisted: HashSet<String>,
    popup_allowed: HashSet<String>,
    site_blacklist: HashSet<String>,
    content_filter_allowlist: HashSet<String>,
    subs: Arc<CompiledSubscriptions>,
    user_domain_cosmetic: HashMap<String, Vec<String>>,
    user_global_cosmetic: Vec<String>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct BlockedHostItem {
    pub host: String,
    pub count: usize,
    pub reason: String,
}

type PageBlockedMap = HashMap<String, (u64, Vec<BlockedHostItem>)>;

static PAGE_BLOCKED_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
static PAGE_BLOCKED_HOSTS: LazyLock<RwLock<PageBlockedMap>> =
    LazyLock::new(|| RwLock::new(HashMap::new()));

/// Records a blocked subresource host against the active tab's page host so the Shield popover
/// can inspect and allow individual false-positive third-party domains with 1 click.
pub fn record_blocked_for_page(page_host: &str, req_host: &str, reason: &str) {
    let page = page_host
        .trim()
        .to_ascii_lowercase()
        .trim_start_matches("www.")
        .to_string();
    let target = req_host
        .trim()
        .to_ascii_lowercase()
        .trim_start_matches("www.")
        .to_string();
    if page.is_empty()
        || target.is_empty()
        || page.starts_with("fynexo.")
        || is_local_dev_host(&page)
    {
        return;
    }
    let seq = PAGE_BLOCKED_SEQ.fetch_add(1, Ordering::Relaxed);
    if let Ok(mut map) = PAGE_BLOCKED_HOSTS.write() {
        if map.len() >= 32 && !map.contains_key(&page) {
            if let Some(lru_key) = map
                .iter()
                .min_by_key(|(_, (s, _))| *s)
                .map(|(k, _)| k.clone())
            {
                map.remove(&lru_key);
            }
        }
        let (last_seq, entries) = map.entry(page).or_insert_with(|| (seq, Vec::new()));
        *last_seq = seq;
        if let Some(existing) = entries.iter_mut().find(|e| e.host == target) {
            existing.count = existing.count.saturating_add(1);
            if reason == "blacklist" || (reason == "ad" && existing.reason == "3p") {
                existing.reason = reason.to_string();
            }
        } else if entries.len() < 24 {
            entries.push(BlockedHostItem {
                host: target,
                count: 1,
                reason: reason.to_string(),
            });
        }
    }
}

/// Returns up to 12 recently blocked third-party/ad hosts on `page_host`, sorted by hit count desc.
pub fn get_blocked_hosts_for_page(page_host: &str) -> Vec<BlockedHostItem> {
    let page = page_host
        .trim()
        .to_ascii_lowercase()
        .trim_start_matches("www.")
        .to_string();
    if page.is_empty() {
        return Vec::new();
    }
    let mut list = PAGE_BLOCKED_HOSTS
        .read()
        .ok()
        .and_then(|map| map.get(&page).map(|(_, v)| v.clone()))
        .unwrap_or_default();
    list.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.host.cmp(&b.host)));
    list.truncate(12);
    list
}

/// Clears recorded blocked hosts for a page (e.g. after whitelisting or reloading).
pub fn clear_blocked_hosts_for_page(page_host: &str) {
    let page = page_host
        .trim()
        .to_ascii_lowercase()
        .trim_start_matches("www.")
        .to_string();
    if page.is_empty() {
        return;
    }
    if let Ok(mut map) = PAGE_BLOCKED_HOSTS.write() {
        map.remove(&page);
    }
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
        // Pure domain exception rule: @@||example.com^ (skip path-scoped or $domain=-scoped rules
        // so EasyList site-specific exceptions like `@@||googlesyndication.com/pagead/...$domain=foo.com`
        // never globally whitelist entire ad networks).
        if let Some(rest) = line.strip_prefix("@@||") {
            if let Some((before_caret, after_caret)) = rest.split_once('^') {
                if !before_caret.contains('/')
                    && !before_caret.contains('*')
                    && (after_caret.is_empty()
                        || (after_caret.starts_with('$')
                            && !after_caret.contains("domain=")
                            && !after_caret.contains("badfilter")))
                {
                    if let Some(norm) = normalize_domain_entry(before_caret) {
                        out.exception_domains.insert(norm);
                    }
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
            continue;
        }
        // Plain one-domain-per-line format (HaGeZi / OISD `domains/*.txt`): `casino-xyz.top`
        if !line.contains([' ', '\t', '/', '*', '$', '^', '@', '#', '!', '|']) {
            if let Some(norm) = normalize_domain_entry(line) {
                out.blocked_domains.insert(norm);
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

static SAFE_THIRD_PARTY_SET: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    let mut set = HashSet::with_capacity(SAFE_THIRD_PARTY_DOMAINS.len() * 2);
    for &d in SAFE_THIRD_PARTY_DOMAINS {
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
pub fn set_popup_blocker_enabled(enabled: bool) {
    POPUP_BLOCKER_ENABLED.store(enabled, Ordering::Relaxed);
}

#[inline]
pub fn is_popup_blocker_enabled() -> bool {
    POPUP_BLOCKER_ENABLED.load(Ordering::Relaxed)
}

#[inline]
pub fn set_strict_third_party_enabled(enabled: bool) {
    let prev = STRICT_THIRD_PARTY_ENABLED.swap(enabled, Ordering::AcqRel);
    if prev != enabled {
        ADBLOCK_FILTER_GEN.fetch_add(1, Ordering::AcqRel);
    }
}

#[inline]
pub fn is_strict_third_party_enabled() -> bool {
    STRICT_THIRD_PARTY_ENABLED.load(Ordering::Relaxed)
}

#[inline]
pub fn set_content_filter_mode(mode: &str) {
    let code = match crate::config::AppConfig::normalize_content_filter_mode(mode) {
        "off" => 0,
        "strict" => 2,
        _ => 1,
    };
    CONTENT_FILTER_MODE.store(code, Ordering::Relaxed);
}

#[inline]
pub fn content_filter_mode() -> &'static str {
    match CONTENT_FILTER_MODE.load(Ordering::Relaxed) {
        0 => "off",
        2 => "strict",
        _ => "moderate",
    }
}

#[inline]
pub fn is_clean_urls_enabled() -> bool {
    CLEAN_URLS_ENABLED.load(Ordering::Relaxed)
}

#[inline]
pub fn set_clean_urls_enabled(enabled: bool) {
    CLEAN_URLS_ENABLED.store(enabled, Ordering::Relaxed);
}

/// Syncs all shield/filter policy flags & proxy settings from `AppConfig` into lock-free state.
pub fn sync_policy_from_config(cfg: &crate::config::AppConfig) {
    set_enabled(cfg.adblock);
    set_popup_blocker_enabled(cfg.popup_blocker);
    set_strict_third_party_enabled(cfg.adblock_strict_third_party);
    set_clean_urls_enabled(cfg.clean_urls);
    set_content_filter_mode(&cfg.content_filter_mode);
    crate::app::sync::set_app_proxy(&cfg.proxy_mode, &cfg.proxy_server);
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

type SubscriptionCacheEntry = (Vec<(String, String, u64)>, Arc<CompiledSubscriptions>);

static SUBSCRIPTION_CACHE: LazyLock<std::sync::Mutex<SubscriptionCacheEntry>> =
    LazyLock::new(|| std::sync::Mutex::new((Vec::new(), Arc::new(CompiledSubscriptions::default()))));

fn load_or_reuse_subscriptions(cfg: &AdblockConfig) -> Arc<CompiledSubscriptions> {
    let mut sig: Vec<(String, String, u64)> = Vec::new();
    for sub in &cfg.subscriptions {
        if !sub.enabled {
            continue;
        }
        let cache = AdblockConfig::subscription_cache_path(&sub.id);
        let mtime = fs::metadata(&cache)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
            .map(|d| d.as_secs().wrapping_mul(1_000_000_000).wrapping_add(d.subsec_nanos() as u64))
            .unwrap_or(0);
        if mtime != 0 {
            sig.push((
                sub.id.clone(),
                normalize_subscription_kind(&sub.kind).to_string(),
                mtime,
            ));
        }
    }
    if let Ok(guard) = SUBSCRIPTION_CACHE.lock() {
        if guard.0 == sig {
            return Arc::clone(&guard.1);
        }
    }

    let mut sub_blocked = HashSet::new();
    let mut sub_exceptions = HashSet::new();
    let mut sub_gambling = HashSet::new();
    let mut sub_adult = HashSet::new();
    let mut sub_domain_cosmetic: HashMap<String, Vec<String>> = HashMap::new();
    let mut sub_cosmetic_exceptions: HashMap<String, HashSet<String>> = HashMap::new();

    for sub in &cfg.subscriptions {
        if !sub.enabled {
            continue;
        }
        let cache = AdblockConfig::subscription_cache_path(&sub.id);
        if let Ok(raw) = fs::read_to_string(&cache) {
            let parsed = parse_filter_list_text(&raw);
            match normalize_subscription_kind(&sub.kind) {
                "gambling" => {
                    sub_gambling.extend(parsed.blocked_domains);
                }
                "adult" => {
                    sub_adult.extend(parsed.blocked_domains);
                }
                _ => {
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
        }
    }

    let compiled = Arc::new(CompiledSubscriptions {
        sub_blocked,
        sub_exceptions,
        sub_gambling,
        sub_adult,
        sub_domain_cosmetic,
        sub_cosmetic_exceptions,
    });
    if let Ok(mut guard) = SUBSCRIPTION_CACHE.lock() {
        guard.0 = sig;
        guard.1 = Arc::clone(&compiled);
    }
    compiled
}

pub fn sync_dynamic_lists(cfg: &AdblockConfig) {
    let subs = load_or_reuse_subscriptions(cfg);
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
        let popup_allowed: HashSet<String> = cfg
            .popup_allowed_domains
            .iter()
            .filter_map(|d| normalize_domain_entry(d))
            .collect();
        let site_blacklist: HashSet<String> = cfg
            .site_blacklist
            .iter()
            .filter_map(|d| normalize_domain_entry(d))
            .collect();
        let content_filter_allowlist: HashSet<String> = cfg
            .content_filter_allowlist
            .iter()
            .filter_map(|d| normalize_domain_entry(d))
            .collect();

        let has_subs = !subs.sub_blocked.is_empty();
        HAS_SUBSCRIPTION_DOMAINS.store(has_subs, Ordering::Relaxed);
        HAS_DYNAMIC_RULES.store(
            !custom_blocked.is_empty()
                || !whitelisted.is_empty()
                || !popup_allowed.is_empty()
                || !site_blacklist.is_empty()
                || !content_filter_allowlist.is_empty()
                || has_subs,
            Ordering::Relaxed,
        );
        *guard = Arc::new(DynamicAdblockState {
            custom_blocked,
            whitelisted,
            popup_allowed,
            site_blacklist,
            content_filter_allowlist,
            subs,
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
    if clean.is_empty() || clean.starts_with("fynexo.") || is_local_dev_host(&clean) {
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
        if let Some(ex_set) = snap.subs.sub_cosmetic_exceptions.get(cur) {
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
        if let Some(s_list) = snap.subs.sub_domain_cosmetic.get(cur) {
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
            type SubFetchResult = (String, Result<(usize, usize), String>);
            let mut results: Vec<SubFetchResult> = Vec::new();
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

/// Zero-allocation host extractor from an HTTP(S) URL (handles IPv6 brackets like `[::1]:8080`).
pub fn extract_host(url: &str) -> Option<&str> {
    let rest = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))?;
    let authority = rest.split(['/', '\\', '?', '#']).next()?;
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host = if let Some(after_open) = host_port.strip_prefix('[') {
        after_open.split(']').next().unwrap_or("")
    } else {
        host_port.split(':').next().unwrap_or(host_port)
    }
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

pub fn is_local_dev_host(raw_host: &str) -> bool {
    let h = raw_host.trim().trim_end_matches('.').to_ascii_lowercase();
    if h.is_empty() || h == "fynexo.localhost" {
        return false;
    }
    if h == "localhost"
        || h == "0.0.0.0"
        || h == "::1"
        || h == "[::1]"
        || h.ends_with(".localhost")
        || h.ends_with(".local")
        || h.ends_with(".test")
    {
        return true;
    }
    if h.starts_with("127.") || h.starts_with("10.") || h.starts_with("192.168.") {
        return true;
    }
    if let Some(rest) = h.strip_prefix("172.") {
        if let Some(second) = rest.split('.').next().and_then(|s| s.parse::<u8>().ok()) {
            if (16..=31).contains(&second) {
                return true;
            }
        }
    }
    false
}

/// Hierarchical domain lookup checking whitelist first, then static + custom blocklists.
/// When `page_host` is `Some(host)`, whitelist evaluation is scoped strictly to that tab's
/// host rather than the process-wide `active_page_host`, eliminating cross-tab/cross-window
/// whitelist races.
pub fn is_blocked_host_for_page(host: &str, page_host: Option<&str>) -> bool {
    if host.is_empty() || host.starts_with("fynexo.") || is_local_dev_host(host) {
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
            } else if !snap.subs.sub_blocked.is_empty()
                && !matches_domain_set(lower, &snap.subs.sub_exceptions)
                && matches_domain_set(lower, &snap.subs.sub_blocked)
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

static MULTI_PART_SUFFIX_SET: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    const MULTI_PART_SUFFIXES: &[&str] = &[
        "co.uk", "org.uk", "ac.uk", "gov.uk", "co.jp", "ne.jp", "or.jp", "ac.jp", "co.kr",
        "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "com.tw", "org.tw", "com.hk",
        "com.au", "net.au", "org.au", "com.br", "com.sg", "com.my", "co.nz", "co.in",
        "com.mx", "com.tr", "com.ua", "com.vn", "co.th", "co.id", "co.za", "com.ar",
        "github.io", "gitlab.io", "pages.dev", "vercel.app", "netlify.app", "web.app",
    ];
    let mut set = HashSet::with_capacity(MULTI_PART_SUFFIXES.len() * 2);
    for &s in MULTI_PART_SUFFIXES {
        set.insert(s);
    }
    set
});

#[cfg(target_os = "windows")]
fn is_static_ad_domain(lower_host: &str) -> bool {
    let mut cur = lower_host;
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

/// Extracts the registrable domain (`eTLD+1`, handling common 2-label public suffixes like `.co.uk`,
/// `.com.cn`, `.co.jp`, `.github.io`, `.pages.dev`) for reliable same-site vs third-party checks.
pub fn registrable_domain(raw_host: &str) -> &str {
    let host = raw_host.trim().trim_end_matches('.');
    if host.is_empty() {
        return host;
    }
    let Some(last_dot) = host.rfind('.') else {
        return host;
    };
    // IPv4 literal — compare exact host
    if host.bytes().all(|b| b.is_ascii_digit() || b == b'.') {
        return host;
    }
    let Some(prev_dot) = host[..last_dot].rfind('.') else {
        return host;
    };
    let last2 = &host[prev_dot + 1..];
    let is_multi = if last2.bytes().all(|b| !b.is_ascii_uppercase()) {
        MULTI_PART_SUFFIX_SET.contains(last2)
    } else {
        let lower = last2.to_ascii_lowercase();
        MULTI_PART_SUFFIX_SET.contains(lower.as_str())
    };
    if is_multi {
        match host[..prev_dot].rfind('.') {
            Some(third_dot) => &host[third_dot + 1..],
            None => host,
        }
    } else {
        last2
    }
}

/// Returns true when two hosts share the same registrable site (`eTLD+1`).
pub fn is_same_site(host_a: &str, host_b: &str) -> bool {
    let a = host_a.trim().trim_end_matches('.');
    let b = host_b.trim().trim_end_matches('.');
    if a.is_empty() || b.is_empty() {
        return false;
    }
    registrable_domain(a).eq_ignore_ascii_case(registrable_domain(b))
}

fn is_safe_third_party_host(lower_host: &str) -> bool {
    let mut cur = lower_host;
    loop {
        if SAFE_THIRD_PARTY_SET.contains(cur) {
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

/// Returns true when `page_host` is exempt from adblock (internal/localhost or user whitelist).
pub fn is_page_whitelisted(page_host: &str) -> bool {
    let clean = page_host.trim().to_ascii_lowercase();
    if clean.is_empty() || clean.starts_with("fynexo.") || is_local_dev_host(&clean) {
        return true;
    }
    if let Ok(guard) = DYNAMIC_ADBLOCK.read() {
        matches_domain_set(&clean, &guard.whitelisted)
    } else {
        false
    }
}

/// Returns true when `page_host` is trusted to open popups / new windows freely.
pub fn is_popup_allowed_for_host(page_host: &str) -> bool {
    let clean = page_host.trim().to_ascii_lowercase();
    if clean.is_empty() || clean.starts_with("fynexo.") || is_local_dev_host(&clean) {
        return true;
    }
    if let Ok(guard) = DYNAMIC_ADBLOCK.read() {
        matches_domain_set(&clean, &guard.popup_allowed)
            || matches_domain_set(&clean, &guard.whitelisted)
    } else {
        false
    }
}

/// Returns true when `host` is in the user's Site Blacklist (completely inaccessible).
pub fn is_site_blacklisted(host: &str) -> bool {
    let clean = host.trim().to_ascii_lowercase();
    if clean.is_empty() || clean.starts_with("fynexo.") || is_local_dev_host(&clean) {
        return false;
    }
    if let Ok(guard) = DYNAMIC_ADBLOCK.read() {
        matches_domain_set(&clean, &guard.site_blacklist)
    } else {
        false
    }
}

/// Evaluates whether navigating to `url` is allowed under the Site Blacklist, Content Safety Filter,
/// and any subscribed community Gambling / Adult domain lists.
pub fn check_navigation_access(
    url: &str,
    nsfw_meta: bool,
) -> crate::config::ContentAccessDecision {
    let mode = content_filter_mode();
    let snap = DYNAMIC_ADBLOCK.read().ok().map(|g| Arc::clone(&*g));
    if let Some(s) = snap {
        crate::config::evaluate_site_access_with_lists(
            url,
            nsfw_meta,
            mode,
            &s.site_blacklist,
            &s.content_filter_allowlist,
            &s.subs.sub_gambling,
            &s.subs.sub_adult,
        )
    } else {
        let empty = HashSet::new();
        crate::config::evaluate_site_access(url, nsfw_meta, mode, &empty, &empty)
    }
}

/// Allowlist-First Shield check for third-party subresources (`SCRIPT`, `XHR`, `FETCH`, `PING`, `OTHER`).
/// When `adblock` AND `adblock_strict_third_party` are enabled, blocks any third-party host that is
/// NOT same-site as `page_host`, NOT in the built-in Safe CDN/Infrastructure Allowlist, and NOT in
/// the user's `whitelisted_domains`.
pub fn should_block_third_party_subresource(url: &str, page_host: &str) -> bool {
    if !is_enabled() || !is_strict_third_party_enabled() {
        return false;
    }
    let page_lower = page_host.trim().to_ascii_lowercase();
    if page_lower.is_empty()
        || page_lower.starts_with("fynexo.")
        || is_local_dev_host(&page_lower)
    {
        return false;
    }
    let Some(req_host) = extract_host(url) else {
        return false;
    };
    let req_lower = req_host.to_ascii_lowercase();
    if req_lower.is_empty()
        || req_lower.starts_with("fynexo.")
        || is_local_dev_host(&req_lower)
    {
        return false;
    }
    // Same-site first-party resource -> allowed (known ad paths already handled by should_block_url_for_page)
    if is_same_site(&req_lower, &page_lower) {
        return false;
    }
    // User whitelist (either current page OR target 3rd-party host) -> allowed
    if let Ok(guard) = DYNAMIC_ADBLOCK.read() {
        if !guard.whitelisted.is_empty()
            && (matches_domain_set(&page_lower, &guard.whitelisted)
                || matches_domain_set(&req_lower, &guard.whitelisted))
        {
            return false;
        }
    }
    // Built-in safe CDN / auth / payment / platform asset host -> allowed
    if is_safe_third_party_host(&req_lower) {
        return false;
    }
    // Unknown third-party script/XHR/fetch/ping -> BLOCKED by default!
    true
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
        for domain in &cfg.site_blacklist {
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
        // Register targeted sub-resource wildcards when subscription domain lists OR
        // Allowlist-First Strict 3rd-Party Shield are active (skips DOCUMENT/MEDIA/FONT/STYLESHEET
        // so top-level navigation and media streams pay zero IPC cost).
        if has_subscription_domains() || is_strict_third_party_enabled() {
            for ctx in [
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING,
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_OTHER,
            ] {
                let _ = core_wv.AddWebResourceRequestedFilter(w!("*://*/*"), ctx);
            }
            if has_subscription_domains() {
                let _ = core_wv.AddWebResourceRequestedFilter(
                    w!("*://*/*"),
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE,
                );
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
                use webview2_com::Microsoft::Web::WebView2::Win32::{
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_OTHER,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
                };
                let Some(args) = args else {
                    return Ok(());
                };
                let req = args.Request()?;
                let mut uri_pwstr = PWSTR::null();
                req.Uri(&mut uri_pwstr)?;
                let uri = take_pwstr(uri_pwstr);

                let Some(raw_req_host) = extract_host(&uri) else {
                    return Ok(());
                };
                let req_lower = raw_req_host.to_ascii_lowercase();
                if req_lower.is_empty()
                    || req_lower.starts_with("fynexo.")
                    || is_local_dev_host(&req_lower)
                {
                    return Ok(());
                }

                // Single lock acquisition for all blacklist / whitelist / subscription / 3rd-party checks
                let dyn_snap = DYNAMIC_ADBLOCK.read().ok().map(|g| Arc::clone(&*g));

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

                let same_site = !tab_host.is_empty() && is_same_site(&req_lower, &tab_host);
                let safe_cdn = !same_site && is_safe_third_party_host(&req_lower);

                // 1. User Site Blacklist & Content Filter block subresources too (even if adblock is paused).
                // Skip expensive 46-keyword heuristics on same-site or curated safe CDN subresources
                // while still honoring explicit user Site Blacklist & subscribed lists.
                let access_blocked = if let Some(ref s) = dyn_snap {
                    if !s.site_blacklist.is_empty() && matches_domain_set(&req_lower, &s.site_blacklist) {
                        true
                    } else if same_site || safe_cdn {
                        let mode = content_filter_mode();
                        let allowlisted = mode != "strict"
                            && matches_domain_set(&req_lower, &s.content_filter_allowlist);
                        mode != "off"
                            && !allowlisted
                            && (matches_domain_set(&req_lower, &s.subs.sub_gambling)
                                || (mode == "strict" && matches_domain_set(&req_lower, &s.subs.sub_adult)))
                    } else {
                        crate::config::evaluate_site_access_with_lists(
                            &uri,
                            false,
                            content_filter_mode(),
                            &s.site_blacklist,
                            &s.content_filter_allowlist,
                            &s.subs.sub_gambling,
                            &s.subs.sub_adult,
                        )
                        .is_blocked()
                    }
                } else {
                    false
                };
                if access_blocked {
                    record_block();
                    if let Ok(resp) = env.CreateWebResourceResponse(
                        None,
                        403,
                        w!("Forbidden"),
                        w!("Cache-Control: no-store"),
                    ) {
                        let _ = args.SetResponse(&resp);
                    }
                    return Ok(());
                }

                if !is_enabled() {
                    return Ok(());
                }

                let page_is_internal = tab_host.is_empty()
                    || tab_host.starts_with("fynexo.")
                    || is_local_dev_host(&tab_host);
                let is_whitelisted = if let Some(ref s) = dyn_snap {
                    !s.whitelisted.is_empty()
                        && (matches_domain_set(&tab_host, &s.whitelisted)
                            || matches_domain_set(&req_lower, &s.whitelisted))
                } else {
                    false
                };

                let mut block_reason: Option<&'static str> = None;
                if !is_whitelisted {
                    let known_ad = if let Some(ref s) = dyn_snap {
                        if matches_domain_set(&req_lower, &s.custom_blocked) {
                            true
                        } else if !s.subs.sub_blocked.is_empty()
                            && !matches_domain_set(&req_lower, &s.subs.sub_exceptions)
                            && matches_domain_set(&req_lower, &s.subs.sub_blocked)
                        {
                            let eff_clean = tab_host.trim_start_matches("www.");
                            let req_clean = req_lower.trim_start_matches("www.");
                            eff_clean.is_empty() || eff_clean != req_clean
                        } else {
                            false
                        }
                    } else {
                        false
                    } || is_static_ad_domain(&req_lower)
                        || is_youtube_first_party_ad_url(&req_lower, &uri);

                    if known_ad {
                        block_reason = Some("ad");
                    } else if is_strict_third_party_enabled()
                        && !page_is_internal
                        && !same_site
                        && !safe_cdn
                    {
                        let mut res_ctx = COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL;
                        if args.ResourceContext(&mut res_ctx).is_ok() {
                            let is_strict_ctx = res_ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT
                                || res_ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST
                                || res_ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH
                                || res_ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING
                                || res_ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_OTHER;
                            if is_strict_ctx {
                                block_reason = Some("3p");
                            }
                        }
                    }
                }

                if let Some(reason) = block_reason {
                    record_block();
                    record_blocked_for_page(&tab_host, &req_lower, reason);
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

/// Applies true Chromium CDP viewport, touch, network throttling, and color-scheme
/// emulation for Responsive Design Mode.
#[cfg(target_os = "windows")]
#[allow(clippy::too_many_arguments)]
pub fn apply_windows_responsive_emulation(
    webview: &wry::WebView,
    width: u32,
    height: u32,
    dpr: f64,
    mobile: bool,
    scale: f64,
    network: &str,
    color_scheme: &str,
) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let w_clamped = width.clamp(240, 3840);
    let h_clamped = height.clamp(240, 2160);
    let dpr_clamped = if dpr.is_finite() { dpr.clamp(1.0, 3.0) } else { 1.0 };
    let scale_clamped = if scale.is_finite() { scale.clamp(0.15, 2.0) } else { 1.0 };

    let metrics_json = serde_json::json!({
        "width": w_clamped,
        "height": h_clamped,
        "deviceScaleFactor": dpr_clamped,
        "mobile": mobile,
        "scale": scale_clamped,
        "screenWidth": w_clamped,
        "screenHeight": h_clamped,
        "positionX": 0,
        "positionY": 0,
    })
    .to_string();

    let touch_json = serde_json::json!({
        "enabled": mobile,
        "maxTouchPoints": if mobile { 5 } else { 1 },
    })
    .to_string();

    let mouse_touch_json = serde_json::json!({
        "enabled": mobile,
        "configuration": if mobile { "mobile" } else { "desktop" },
    })
    .to_string();

    let media_json = match color_scheme {
        "light" => r#"{"features":[{"name":"prefers-color-scheme","value":"light"}]}"#.to_string(),
        "dark" => r#"{"features":[{"name":"prefers-color-scheme","value":"dark"}]}"#.to_string(),
        _ => r#"{"features":[]}"#.to_string(),
    };

    let net_json = match network {
        "fast4g" => serde_json::json!({
            "offline": false,
            "latency": 40,
            "downloadThroughput": 1200000,
            "uploadThroughput": 400000,
            "connectionType": "cellular4g",
        })
        .to_string(),
        "slow3g" => serde_json::json!({
            "offline": false,
            "latency": 400,
            "downloadThroughput": 50000,
            "uploadThroughput": 25000,
            "connectionType": "cellular3g",
        })
        .to_string(),
        "offline" => serde_json::json!({
            "offline": true,
            "latency": 0,
            "downloadThroughput": 0,
            "uploadThroughput": 0,
            "connectionType": "none",
        })
        .to_string(),
        _ => serde_json::json!({
            "offline": false,
            "latency": 0,
            "downloadThroughput": -1,
            "uploadThroughput": -1,
        })
        .to_string(),
    };

    let core_wv = webview.webview();
    unsafe {
        let h1 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p1 = HSTRING::from(metrics_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setDeviceMetricsOverride"), &p1, &h1);

        let h2 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p2 = HSTRING::from(touch_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setTouchEmulationEnabled"), &p2, &h2);

        let h3 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p3 = HSTRING::from(mouse_touch_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmitTouchEventsForMouse"), &p3, &h3);

        let h4 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p4 = HSTRING::from(media_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmulatedMedia"), &p4, &h4);

        let h5 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p5 = HSTRING::from("{}");
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.enable"), &p5, &h5);

        let h6 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p6 = HSTRING::from(net_json);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.emulateNetworkConditions"), &p6, &h6);
    }
}

/// Clears Chromium CDP viewport, touch, media, and network emulation when exiting Responsive Mode.
#[cfg(target_os = "windows")]
pub fn clear_windows_responsive_emulation(webview: &wry::WebView) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    unsafe {
        let h1 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p1 = HSTRING::from("{}");
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.clearDeviceMetricsOverride"), &p1, &h1);

        let h2 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p2 = HSTRING::from(r#"{"enabled":false}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setTouchEmulationEnabled"), &p2, &h2);

        let h3 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p3 = HSTRING::from(r#"{"enabled":false,"configuration":"desktop"}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmitTouchEventsForMouse"), &p3, &h3);

        let h4 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p4 = HSTRING::from(r#"{"features":[]}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Emulation.setEmulatedMedia"), &p4, &h4);

        let h5 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p5 = HSTRING::from(
            r#"{"offline":false,"latency":0,"downloadThroughput":-1,"uploadThroughput":-1}"#,
        );
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.emulateNetworkConditions"), &p5, &h5);
    }
}

/// Performs a true Chromium CDP hard reload (`Page.reload({ ignoreCache: true })`),
/// optionally clearing site cache, service workers, and storage for the active origin first.
#[cfg(target_os = "windows")]
pub fn hard_reload_windows_webview(
    webview: &wry::WebView,
    clear_site_data: bool,
    page_url: Option<&str>,
) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::{w, HSTRING};
    use wry::WebViewExtWindows;

    let core_wv = webview.webview();
    let origin_opt = page_url.and_then(|u| {
        let lower = u.trim().to_ascii_lowercase();
        let scheme_end = if lower.starts_with("https://") {
            8
        } else if lower.starts_with("http://") {
            7
        } else {
            return None;
        };
        let rest = &u.trim()[scheme_end..];
        let auth_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
        let auth = &rest[..auth_end];
        if auth.is_empty() {
            return None;
        }
        Some(format!("{}{}", &lower[..scheme_end], auth))
    });

    unsafe {
        if clear_site_data {
            let h_cache = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let p_empty = HSTRING::from("{}");
            let _ = core_wv.CallDevToolsProtocolMethod(w!("Network.clearBrowserCache"), &p_empty, &h_cache);

            if let Some(origin) = origin_opt {
                let clear_json = serde_json::json!({
                    "origin": origin,
                    "storageTypes": "appcache,cache_storage,cookies,indexeddb,local_storage,service_workers,websql",
                })
                .to_string();
                let core_cb = core_wv.clone();
                let h_clear = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |_, _| {
                    let h_rel = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
                    let p_rel = HSTRING::from(r#"{"ignoreCache":true}"#);
                    let _ = core_cb.CallDevToolsProtocolMethod(w!("Page.reload"), &p_rel, &h_rel);
                    Ok(())
                }));
                let p_clear = HSTRING::from(clear_json);
                let _ = core_wv.CallDevToolsProtocolMethod(w!("Storage.clearDataForOrigin"), &p_clear, &h_clear);
                return;
            }
        }

        let h_rel = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
        let p_rel = HSTRING::from(r#"{"ignoreCache":true}"#);
        let _ = core_wv.CallDevToolsProtocolMethod(w!("Page.reload"), &p_rel, &h_rel);
    }
}

/// Checks if a URI belongs strictly to a local/private development host
/// (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`, or RFC1918 LAN IPv4).
/// Public domains MUST NEVER match.
#[cfg(target_os = "windows")]
fn is_local_dev_cert_uri(uri: &str) -> bool {
    let trimmed = uri.trim();
    let rest = if let Some(r) = trimmed.strip_prefix("https://") {
        r
    } else if let Some(r) = trimmed.strip_prefix("wss://") {
        r
    } else {
        return false;
    };
    let auth = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host_part = if let Some(b) = auth.strip_prefix('[') {
        b.split(']').next().unwrap_or("")
    } else {
        auth.split(':').next().unwrap_or("")
    };
    let h = host_part.to_ascii_lowercase();
    if h.is_empty() || h == "fynexo.localhost" {
        return false;
    }
    if h == "localhost" || h == "::1" || h.ends_with(".localhost") || h.ends_with(".local") {
        return true;
    }
    if let Ok(ip) = h.parse::<std::net::Ipv4Addr>() {
        return ip.is_loopback() || ip.is_private();
    }
    false
}

/// Attaches a Windows WebView2 `ServerCertificateErrorDetected` handler that ONLY allows
/// self-signed HTTPS certificates on local dev hosts (`localhost` / LAN IPv4) when the
/// user explicitly enables `allow_insecure_localhost`. Public sites always enforce strict TLS.
#[cfg(target_os = "windows")]
pub fn attach_windows_local_cert_handler(
    webview: &wry::WebView,
    app_state: std::sync::Arc<std::sync::Mutex<crate::app::AppState>>,
    proxy: tao::event_loop::EventLoopProxy<crate::app::UserEvent>,
) {
    use std::sync::atomic::{AtomicU64, Ordering};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_14, COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW,
        COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_DEFAULT,
    };
    use webview2_com::{take_pwstr, ServerCertificateErrorDetectedEventHandler};
    use windows::core::{Interface, PWSTR};
    use wry::WebViewExtWindows;

    static LAST_LOCAL_CERT_TOAST_SEC: AtomicU64 = AtomicU64::new(0);

    let core_wv = webview.webview();
    let Ok(wv14) = core_wv.cast::<ICoreWebView2_14>() else {
        return;
    };
    let handler = ServerCertificateErrorDetectedEventHandler::create(Box::new(move |_, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut uri_pw = PWSTR::null();
        let uri = unsafe {
            if args.RequestUri(&mut uri_pw).is_ok() {
                take_pwstr(uri_pw)
            } else {
                String::new()
            }
        };
        if is_local_dev_cert_uri(&uri) {
            let (allow, zh) = match app_state.lock() {
                Ok(st) => (st.config.allow_insecure_localhost, st.config.language == "zh"),
                Err(_) => (false, false),
            };
            if allow {
                unsafe {
                    let _ = args.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_ALWAYS_ALLOW);
                }
                return Ok(());
            } else {
                let now = crate::config::now_unix_secs();
                let prev = LAST_LOCAL_CERT_TOAST_SEC.load(Ordering::Relaxed);
                if now.saturating_sub(prev) >= 5 {
                    LAST_LOCAL_CERT_TOAST_SEC.store(now, Ordering::Relaxed);
                    let _ = proxy.send_event(crate::app::UserEvent::Toast(if zh {
                        "检测到本地自签名 HTTPS 证书：可在地址栏站点信息中开启「信任本地自签名证书」".to_string()
                    } else {
                        "Local self-signed HTTPS blocked: enable 'Trust local self-signed HTTPS' in Site Info".to_string()
                    }));
                }
            }
        }
        unsafe {
            let _ = args.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_DEFAULT);
        }
        Ok(())
    }));

    let mut token = 0i64;
    unsafe {
        let _ = wv14.add_ServerCertificateErrorDetected(&handler, &mut token);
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
    if ctrl && shift && !alt && (vk == b'R' as u32 || vk == 0x74) {
        return Some("hard_reload".to_string());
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
    if ctrl && shift && !alt && vk == b'M' as u32 {
        return Some("responsive_mode".to_string());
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

    #[test]
    fn allowlist_first_blocks_unknown_third_party_but_allows_same_site_cdn_and_whitelist() {
        set_enabled(true);
        set_strict_third_party_enabled(true);
        let cfg = AdblockConfig {
            whitelisted_domains: vec!["trusted-blog.example".to_string()],
            ..Default::default()
        };
        sync_dynamic_lists(&cfg);

        // Unknown rotating 3rd-party ad script -> BLOCKED by default!
        assert!(should_block_third_party_subresource(
            "https://rotator-9821.xyz/popunder.js",
            "free-mp3-dl.example"
        ));
        // Same-site subdomain -> ALLOWED
        assert!(!should_block_third_party_subresource(
            "https://api.free-mp3-dl.example/convert.js",
            "www.free-mp3-dl.example"
        ));
        // Multi-part suffix same-site vs cross-site
        assert!(!should_block_third_party_subresource(
            "https://cdn.shop.co.uk/app.js",
            "www.shop.co.uk"
        ));
        assert!(should_block_third_party_subresource(
            "https://evil-ads.co.uk/track.js",
            "www.shop.co.uk"
        ));
        // Verified safe CDNs -> ALLOWED
        assert!(!should_block_third_party_subresource(
            "https://cdn.jsdelivr.net/npm/vue/dist/vue.global.js",
            "free-mp3-dl.example"
        ));
        assert!(!should_block_third_party_subresource(
            "https://www.gstatic.com/recaptcha/releases/api.js",
            "free-mp3-dl.example"
        ));
        assert!(!should_block_third_party_subresource(
            "https://s1.hdslb.com/bfs/static/app.js",
            "www.bilibili.com"
        ));
        // User-whitelisted page -> ALLOWED
        assert!(!should_block_third_party_subresource(
            "https://rotator-9821.xyz/widget.js",
            "trusted-blog.example"
        ));

        // Reset global state cleanly
        sync_dynamic_lists(&AdblockConfig::default());
    }

    #[test]
    fn parse_filter_list_text_parses_plain_domain_per_line_lists() {
        let hagezi_sample = r#"
# HaGeZi Gambling Blocklist
xk928a.top
lucky-spin88.xyz
0.0.0.0 casino-old.example
! comment line
not a domain line
"#;
        let parsed = parse_filter_list_text(hagezi_sample);
        assert!(parsed.blocked_domains.contains("xk928a.top"));
        assert!(parsed.blocked_domains.contains("lucky-spin88.xyz"));
        assert!(parsed.blocked_domains.contains("casino-old.example"));
    }

    #[test]
    fn per_page_blocked_hosts_tracker_dedups_sorts_and_clears() {
        clear_blocked_hosts_for_page("demo-page.example");
        record_blocked_for_page("www.demo-page.example", "rotator-a.xyz", "3p");
        record_blocked_for_page("demo-page.example", "rotator-b.xyz", "3p");
        record_blocked_for_page("demo-page.example", "rotator-b.xyz", "3p");
        record_blocked_for_page("demo-page.example", "doubleclick.net", "ad");

        let list = get_blocked_hosts_for_page("www.demo-page.example");
        assert_eq!(list.len(), 3);
        assert_eq!(list[0].host, "rotator-b.xyz");
        assert_eq!(list[0].count, 2);
        assert_eq!(list[0].reason, "3p");

        clear_blocked_hosts_for_page("demo-page.example");
        assert!(get_blocked_hosts_for_page("demo-page.example").is_empty());
    }

    #[test]
    fn sync_policy_from_config_updates_clean_urls_atomic() {
        let mut cfg = crate::config::AppConfig {
            clean_urls: false,
            ..Default::default()
        };
        sync_policy_from_config(&cfg);
        assert!(!is_clean_urls_enabled());

        cfg.clean_urls = true;
        sync_policy_from_config(&cfg);
        assert!(is_clean_urls_enabled());
    }
}
