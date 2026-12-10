//! Offline 3-layer 18+ / private-site history filter.
//!
//! Runs 100% locally with zero network lookups:
//! 1. **Web Standard RTA Meta Tag**: `<meta name="rating" content="RTA-5042-...|adult|mature|18+">`.
//! 2. **O(1) Adult TLD & Domain Set**: Dedicated adult TLDs (`.xxx`, `.adult`, `.porn`, `.sex`, `.sexy`)
//!    and a curated `HashSet` of mainstream adult root domains (matched by label suffix, zero substring
//!    false positives on medical/educational/geographic domains like `essex.ac.uk` or `mayoclinic.org`).
//! 3. **User Custom Private Domains**: `AppConfig.private_history_domains`, always respected even when
//!    the automatic 18+ filter toggle is turned off.

use std::collections::HashSet;
use std::sync::OnceLock;

use super::app::AppConfig;

static ADULT_DOMAIN_SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
static VERIFIED_ADULT_SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
static GAMBLING_DOMAIN_SET: OnceLock<HashSet<&'static str>> = OnceLock::new();

const ADULT_TLDS: &[&str] = &["xxx", "adult", "porn", "sex", "sexy", "cam", "cams"];
const GAMBLING_TLDS: &[&str] = &["bet", "casino", "poker", "bingo", "lotto"];

/// Curated mainstream, established HTTPS 18+ platforms allowed under `"moderate"`
/// (Verified Only) content filter mode while unverified adult sites & all gambling sites are blocked.
pub const VERIFIED_ADULT_DOMAINS: &[&str] = &[
    "pornhub.com",
    "xvideos.com",
    "xhamster.com",
    "onlyfans.com",
    "fansly.com",
    "dlsite.com",
    "dmm.co.jp",
    "fanza.co.jp",
    "e-hentai.org",
    "exhentai.org",
    "nhentai.net",
    "danbooru.donmai.us",
    "gelbooru.com",
    "hanime.tv",
    "fakku.net",
    "chaturbate.com",
    "redgifs.com",
    "literotica.com",
    "javdb.com",
    "javlibrary.com",
    "missav.ws",
    "missav.ai",
    "rule34.xxx",
    "e621.net",
    "furaffinity.net",
    "nutaku.net",
    "f95zone.to",
];

/// Curated gambling, online casino, sportsbook, and betting domains (always blocked in
/// `"moderate"` and `"strict"` content filter modes).
pub const CURATED_GAMBLING_DOMAINS: &[&str] = &[
    "stake.com",
    "stake.us",
    "bet365.com",
    "bet365.es",
    "1xbet.com",
    "22bet.com",
    "betway.com",
    "draftkings.com",
    "fanduel.com",
    "pokerstars.com",
    "888casino.com",
    "888poker.com",
    "888sport.com",
    "williamhill.com",
    "ladbrokes.com",
    "bwin.com",
    "unibet.com",
    "pinnacle.com",
    "bovada.lv",
    "roobet.com",
    "bc.game",
    "rollbit.com",
    "duelbits.com",
    "cloudbet.com",
    "betfair.com",
    "paddypower.com",
    "skybet.com",
    "coral.co.uk",
    "betmgm.com",
    "caesars.com",
    "bodog.eu",
    "mybookie.ag",
    "betonline.ag",
    "sportsbet.com.au",
    "tab.com.au",
    "188bet.com",
    "dafabet.com",
    "fun88.com",
    "w88.com",
    "m88.com",
    "sbobet.com",
    "vbet.com",
    "melbet.com",
    "mostbet.com",
    "parimatch.com",
    "betwinner.com",
    "linebet.com",
    "megapari.com",
    "1win.pro",
    "1win.com",
    "casumo.com",
    "leovegas.com",
    "mrgreen.com",
    "rizk.com",
    "bitstarz.com",
    "7bitcasino.com",
    "fortunejack.com",
    "mbitcasino.io",
    "vulkanvegas.com",
    "ggpoker.com",
    "partypoker.com",
    "betsson.com",
    "betsafe.com",
    "nordicbet.com",
    "betclic.com",
    "winamax.fr",
    "marathonbet.com",
    "fonbet.com",
    "leon.bet",
    "pin-up.casino",
    "pin-up.bet",
    "k8.io",
    "shuffle.com",
    "gamdom.com",
    "csgoroll.com",
    "csgoempire.com",
    "clash.gg",
    "rainbet.com",
    "metaspins.com",
    "wild.io",
    "jackbit.com",
    "sportsbet.io",
    "bitcasino.io",
];

const CURATED_ADULT_DOMAINS: &[&str] = &[
    // Major adult video platforms
    "pornhub.com",
    "pornhubpremium.com",
    "xvideos.com",
    "xvideos2.com",
    "xnxx.com",
    "xnxx2.com",
    "xhamster.com",
    "xhamster2.com",
    "xhamster3.com",
    "xhamster42.com",
    "redtube.com",
    "youporn.com",
    "tube8.com",
    "spankbang.com",
    "eporner.com",
    "txxx.com",
    "beeg.com",
    "hqporner.com",
    "motherless.com",
    "tnaflix.com",
    "drtuber.com",
    "porntrex.com",
    "youjizz.com",
    "jizzbunker.com",
    "thumbzilla.com",
    "sunporno.com",
    "pornone.com",
    "pornhat.com",
    "porndoe.com",
    "porndig.com",
    "porntube.com",
    "anyporn.com",
    "vporn.com",
    "nuvid.com",
    "keezmovies.com",
    "extremetube.com",
    "slutload.com",
    "daftsex.com",
    "ixxx.com",
    "fuq.com",
    "fapello.com",
    "erome.com",
    "redgifs.com",
    "thisvid.com",
    "heavy-r.com",
    "efukt.com",
    "sxyprn.com",
    "vjav.com",
    "javhd.com",
    "javbus.com",
    "javdb.com",
    "javlibrary.com",
    "javmost.com",
    "javfree.me",
    "javguru.com",
    "jav.guru",
    "missav.com",
    "missav.ws",
    "missav.ai",
    "jable.tv",
    "netflav.com",
    "supjav.com",
    "avgle.com",
    "18av.mm-cg.com",
    "91porn.com",
    "91porny.com",
    "madou.club",
    "51cg1.com",
    "t66y.com",
    "sehuatang.org",
    "south-plus.net",
    "north-plus.net",
    "level-plus.net",
    "sis001.com",
    "dmm.co.jp",
    "fanza.co.jp",
    "fc2ppvdb.com",
    "caribbeancom.com",
    "1pondo.tv",
    "tokyo-hot.com",
    "heyzo.com",
    // Studios / subscription / creator adult sites
    "onlyfans.com",
    "fansly.com",
    "manyvids.com",
    "clips4sale.com",
    "iwantclips.com",
    "brazzers.com",
    "bangbros.com",
    "realitykings.com",
    "naughtyamerica.com",
    "vixen.com",
    "blacked.com",
    "tushy.com",
    "deeper.com",
    "mofos.com",
    "digitalplayground.com",
    "twistys.com",
    "evilangel.com",
    "kink.com",
    "adulttime.com",
    "metart.com",
    "hegre.com",
    "playboyplus.com",
    // Live cam platforms
    "chaturbate.com",
    "stripchat.com",
    "bongacams.com",
    "livejasmin.com",
    "cam4.com",
    "myfreecams.com",
    "camsoda.com",
    "flirt4free.com",
    "imlive.com",
    "jerkmate.com",
    "camwhores.tv",
    // Hentai / doujin / NSFW art & games
    "nhentai.net",
    "nhentai.to",
    "e-hentai.org",
    "exhentai.org",
    "hitomi.la",
    "hentaihaven.xxx",
    "hentaihaven.red",
    "hanime.tv",
    "hanime1.me",
    "hentai.tv",
    "hentaimama.io",
    "hentaifox.com",
    "hentainexus.com",
    "hentai2read.com",
    "wnacg.com",
    "wnacg.org",
    "18comic.vip",
    "18comic.org",
    "jmcomic.me",
    "imhentai.xxx",
    "tsumino.com",
    "pururin.to",
    "fakku.net",
    "irodoricomics.com",
    "rule34.xxx",
    "rule34.paheal.net",
    "rule34video.com",
    "gelbooru.com",
    "danbooru.donmai.us",
    "yande.re",
    "sankakucomplex.com",
    "e621.net",
    "furaffinity.net",
    "kemono.su",
    "kemono.party",
    "coomer.su",
    "coomer.party",
    "f95zone.to",
    "nutaku.net",
    "dlsite.com",
    "erogamescape.dyndns.org",
    "literotica.com",
    "asstr.org",
    "fetlife.com",
    "sex.com",
    "porn.com",
    "pornpics.com",
    "imagefap.com",
    "luscious.net",
    "8muses.com",
    "multporn.net",
];

fn adult_domains() -> &'static HashSet<&'static str> {
    ADULT_DOMAIN_SET.get_or_init(|| CURATED_ADULT_DOMAINS.iter().copied().collect())
}

fn verified_adult_domains() -> &'static HashSet<&'static str> {
    VERIFIED_ADULT_SET.get_or_init(|| VERIFIED_ADULT_DOMAINS.iter().copied().collect())
}

fn gambling_domains() -> &'static HashSet<&'static str> {
    GAMBLING_DOMAIN_SET.get_or_init(|| CURATED_GAMBLING_DOMAINS.iter().copied().collect())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ContentCategory {
    Safe,
    VerifiedAdult,
    UnverifiedAdult,
    Gambling,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ContentAccessDecision {
    Allow,
    BlockBlacklist,
    BlockGambling,
    BlockAdultUnverified,
    BlockAdultStrict,
}

impl ContentAccessDecision {
    pub fn is_blocked(self) -> bool {
        !matches!(self, Self::Allow)
    }

    pub fn reason_code(self) -> &'static str {
        match self {
            Self::Allow => "",
            Self::BlockBlacklist => "blacklist",
            Self::BlockGambling => "gambling",
            Self::BlockAdultUnverified => "adult_unverified",
            Self::BlockAdultStrict => "adult_strict",
        }
    }
}

fn domain_set_contains_host(host: &str, set: &HashSet<&'static str>) -> bool {
    let mut current = host;
    loop {
        if set.contains(current) {
            return true;
        }
        match current.find('.') {
            Some(dot) => {
                let next = &current[dot + 1..];
                if !next.contains('.') {
                    break;
                }
                current = next;
            }
            None => break,
        }
    }
    false
}

fn owned_set_contains_host(host: &str, set: &HashSet<String>) -> bool {
    if set.is_empty() || host.is_empty() {
        return false;
    }
    let mut current = host;
    loop {
        if set.contains(current) {
            return true;
        }
        match current.find('.') {
            Some(dot) => {
                let next = &current[dot + 1..];
                if !next.contains('.') {
                    break;
                }
                current = next;
            }
            None => break,
        }
    }
    false
}

fn host_matches_gambling_heuristic(host: &str) -> bool {
    if let Some(tld) = host.rsplit('.').next() {
        if GAMBLING_TLDS.contains(&tld) {
            return true;
        }
    }
    if domain_set_contains_host(host, gambling_domains()) {
        return true;
    }
    // Check individual DNS labels for unmistakable gambling keywords (never matches "alphabet" or "better").
    for label in host.split('.') {
        if label.is_empty() {
            continue;
        }
        const STRONG_GAMBLING_SUBSTR: &[&str] = &[
            "casino",
            "gambling",
            "sportsbook",
            "baccarat",
            "roulette",
            "jackpot",
            "slotmachine",
            "onlinebet",
            "betting",
            "bocai",
            "duchang",
            "qipai",
            "xiazhu",
            "kaiyun",
            "leyubet",
        ];
        if STRONG_GAMBLING_SUBSTR.iter().any(|kw| label.contains(kw)) {
            return true;
        }
        // Match numeric betting brand patterns like "bet365", "bet88", "188bet", "1xbet", "bet999", "win888"
        if let Some(rest) = label.strip_prefix("bet") {
            if !rest.is_empty() && rest.bytes().all(|b| b.is_ascii_digit()) {
                return true;
            }
        }
        if let Some(prefix) = label.strip_suffix("bet") {
            if !prefix.is_empty()
                && prefix.bytes().any(|b| b.is_ascii_digit())
                && prefix.bytes().all(|b| b.is_ascii_alphanumeric())
            {
                return true;
            }
        }
        if let Some(rest) = label.strip_prefix("slots") {
            if rest.is_empty() || rest.bytes().all(|b| b.is_ascii_digit()) {
                return true;
            }
        }
    }
    false
}

fn host_matches_unverified_adult_heuristic(host: &str) -> bool {
    // Check DNS labels for unmistakable explicit adult brand/trap tokens (zero false positives
    // on geographic/academic/medical words like essex, sussex, scunthorpe, mayoclinic, etc.).
    const STRONG_ADULT_SUBSTR: &[&str] = &[
        "porn",
        "hentai",
        "xvideo",
        "xnxx",
        "xhamster",
        "javhd",
        "javbus",
        "javfree",
        "javmost",
        "sexcam",
        "camgirl",
        "livecam",
        "stripchat",
        "chaturbate",
        "bongacams",
        "adultvideo",
        "nsfw",
        "erotic",
        "sexvideo",
        "sexhd",
        "fuck",
        "milf",
        "shemale",
        "blowjob",
        "handjob",
        "creampie",
        "gangbang",
        "nudevideo",
        "freeuse",
        "camwhore",
        "booru",
    ];
    for label in host.split('.') {
        if label.is_empty() {
            continue;
        }
        if STRONG_ADULT_SUBSTR.iter().any(|kw| label.contains(kw)) {
            return true;
        }
        // Exact label match for "xxx" or "r18"
        if matches!(label, "xxx" | "r18" | "18av" | "av18" | "sexgames") {
            return true;
        }
    }
    false
}

/// Classifies a normalized lowercase hostname into Safe / VerifiedAdult / UnverifiedAdult / Gambling.
pub fn classify_content_category(host: &str) -> ContentCategory {
    let clean = host.trim().to_ascii_lowercase();
    let clean = clean.trim_end_matches('.');
    if clean.is_empty() || clean == "localhost" || clean == "fynexo.localhost" {
        return ContentCategory::Safe;
    }
    if host_matches_gambling_heuristic(clean) {
        return ContentCategory::Gambling;
    }
    if domain_set_contains_host(clean, verified_adult_domains()) {
        return ContentCategory::VerifiedAdult;
    }
    if host_is_builtin_adult(clean) || host_matches_unverified_adult_heuristic(clean) {
        return ContentCategory::UnverifiedAdult;
    }
    ContentCategory::Safe
}

/// Evaluates whether a URL may be visited under the active Site Blacklist, Content Safety Filter,
/// and optional community Gambling / Adult subscription domain sets.
/// - `site_blacklist` ALWAYS takes highest priority (completely blocks access regardless of mode).
/// - `content_filter_mode`:
///   - `"off"`: unrestricted (allows all 18+ and gambling sites).
///   - `"moderate"` (default): blocks gambling (built-in + subscribed) & unverified 18+ sites
///     (built-in + subscribed + RTA meta); allows safe sites, built-in verified 18+ platforms,
///     and user `content_allowlist`.
///   - `"strict"`: blocks ALL 18+ (verified + unverified + subscribed + RTA meta) and ALL gambling sites.
pub fn evaluate_site_access_with_lists(
    url: &str,
    nsfw_meta: bool,
    content_filter_mode: &str,
    site_blacklist: &HashSet<String>,
    content_allowlist: &HashSet<String>,
    sub_gambling: &HashSet<String>,
    sub_adult: &HashSet<String>,
) -> ContentAccessDecision {
    let Some(host) = extract_host(url) else {
        return ContentAccessDecision::Allow;
    };
    if host == "fynexo.localhost" || host == "localhost" || host == "127.0.0.1" {
        return ContentAccessDecision::Allow;
    }

    // 1. User Site Blacklist always wins — completely blocks access.
    if owned_set_contains_host(&host, site_blacklist) {
        return ContentAccessDecision::BlockBlacklist;
    }

    // 2. Content Safety Filter
    let mode = AppConfig::normalize_content_filter_mode(content_filter_mode);
    if mode == "off" {
        return ContentAccessDecision::Allow;
    }

    let cat = classify_content_category(&host);
    let in_sub_gambling = owned_set_contains_host(&host, sub_gambling);
    let in_sub_adult = owned_set_contains_host(&host, sub_adult);

    match mode {
        "strict" => {
            if matches!(cat, ContentCategory::Gambling) || in_sub_gambling {
                ContentAccessDecision::BlockGambling
            } else if matches!(
                cat,
                ContentCategory::VerifiedAdult | ContentCategory::UnverifiedAdult
            ) || in_sub_adult
                || nsfw_meta
            {
                ContentAccessDecision::BlockAdultStrict
            } else {
                ContentAccessDecision::Allow
            }
        }
        _ => {
            // "moderate" (default): user allowlist & verified 18+ platforms take priority over community adult lists;
            // gambling (built-in or subscribed) and unverified 18+ (built-in, subscribed, or RTA meta) are blocked.
            if owned_set_contains_host(&host, content_allowlist) {
                return ContentAccessDecision::Allow;
            }
            if matches!(cat, ContentCategory::Gambling) || in_sub_gambling {
                return ContentAccessDecision::BlockGambling;
            }
            if matches!(cat, ContentCategory::VerifiedAdult) {
                return ContentAccessDecision::Allow;
            }
            if matches!(cat, ContentCategory::UnverifiedAdult) || in_sub_adult || nsfw_meta {
                ContentAccessDecision::BlockAdultUnverified
            } else {
                ContentAccessDecision::Allow
            }
        }
    }
}

/// Convenience wrapper for `evaluate_site_access_with_lists` without external subscription sets.
pub fn evaluate_site_access(
    url: &str,
    nsfw_meta: bool,
    content_filter_mode: &str,
    site_blacklist: &HashSet<String>,
    content_allowlist: &HashSet<String>,
) -> ContentAccessDecision {
    let empty = HashSet::new();
    evaluate_site_access_with_lists(
        url,
        nsfw_meta,
        content_filter_mode,
        site_blacklist,
        content_allowlist,
        &empty,
        &empty,
    )
}

/// Normalize a user-supplied domain rule (strips scheme, path, port, leading `*.` / `.` / `www.`).
pub fn normalize_domain_pattern(raw: &str) -> String {
    let trimmed = raw.trim().to_ascii_lowercase();
    if trimmed.is_empty() || trimmed.len() > 253 {
        return String::new();
    }
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or(&trimmed);
    let authority = without_scheme
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("")
        .rsplit('@')
        .next()
        .unwrap_or("");
    let host_only = authority.split(':').next().unwrap_or("");
    let stripped = host_only
        .trim_start_matches("*.")
        .trim_start_matches('.')
        .trim_end_matches('.');
    let clean = stripped.strip_prefix("www.").unwrap_or(stripped);
    if clean.is_empty()
        || !clean.contains('.')
        || !clean
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-')
    {
        return String::new();
    }
    clean.to_string()
}

/// Sanitize and deduplicate a list of user-configured private history domains.
pub fn sanitize_private_domains(domains: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for raw in domains {
        let norm = normalize_domain_pattern(raw);
        if !norm.is_empty() && seen.insert(norm.clone()) {
            out.push(norm);
            if out.len() >= 256 {
                break;
            }
        }
    }
    out
}

/// Extract lowercase host from an `http://` or `https://` URL without lowercasing the entire URL.
pub fn extract_host(url: &str) -> Option<String> {
    let trimmed = url.trim();
    let rest = if trimmed.len() >= 8 && trimmed.as_bytes()[..8].eq_ignore_ascii_case(b"https://") {
        &trimmed[8..]
    } else if trimmed.len() >= 7 && trimmed.as_bytes()[..7].eq_ignore_ascii_case(b"http://") {
        &trimmed[7..]
    } else {
        return None;
    };
    let authority = rest.split(['/', '\\', '?', '#']).next()?;
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host = if host_port.starts_with('[') {
        host_port
            .split(']')
            .next()
            .unwrap_or("")
            .trim_start_matches('[')
    } else {
        host_port.split(':').next().unwrap_or("")
    };
    let clean = host.trim_end_matches('.');
    if clean.is_empty() {
        None
    } else {
        Some(clean.to_ascii_lowercase())
    }
}

/// Returns true when `host` equals `domain` or is a subdomain of `domain`.
#[inline]
pub fn host_matches_domain(host: &str, domain: &str) -> bool {
    if host == domain {
        return true;
    }
    if let Some(prefix) = host.strip_suffix(domain) {
        prefix.ends_with('.')
    } else {
        false
    }
}

fn host_is_builtin_adult(host: &str) -> bool {
    if let Some(tld) = host.rsplit('.').next() {
        if ADULT_TLDS.contains(&tld) {
            return true;
        }
    }
    let set = adult_domains();
    // Walk label suffixes (e.g. "m.jp.pornhub.com" -> "jp.pornhub.com" -> "pornhub.com")
    let mut current = host;
    loop {
        if set.contains(current) {
            return true;
        }
        match current.find('.') {
            Some(dot) => {
                let next = &current[dot + 1..];
                if !next.contains('.') {
                    break;
                }
                current = next;
            }
            None => break,
        }
    }
    false
}

/// Returns true if a page should be excluded from history, recent visits, closed-tab stack,
/// and (optionally) session persistence.
pub fn should_skip_history(url: &str, title: &str, nsfw_meta: bool, cfg: &AppConfig) -> bool {
    let Some(host) = extract_host(url) else {
        return false;
    };
    if host == "fynexo.localhost" || host == "localhost" {
        return false;
    }

    // Layer 3: User-configured private domains (always honored regardless of 18+ toggle)
    for raw_pat in &cfg.private_history_domains {
        let pat = normalize_domain_pattern(raw_pat);
        if !pat.is_empty() && host_matches_domain(&host, &pat) {
            return true;
        }
    }

    if !cfg.filter_nsfw_history {
        return false;
    }

    // Layer 1: Standard RTA / adult rating meta tag reported by content script
    if nsfw_meta {
        return true;
    }

    // Layer 2: Dedicated adult TLD + curated root domain HashSet
    if host_is_builtin_adult(&host) {
        return true;
    }

    // Layer 2.5: Unambiguous explicit 18+ title keywords on non-reference domains
    // (catches obscure/new adult sites that omit RTA meta tags and aren't in the curated domain list)
    const SAFE_REFERENCE_DOMAINS: &[&str] = &[
        "wikipedia.org",
        "wiktionary.org",
        "github.com",
        "gitlab.com",
        "stackoverflow.com",
        "docs.rs",
        "developer.mozilla.org",
        "britannica.com",
        "mayoclinic.org",
        "nih.gov",
        "who.int",
        "bbc.com",
        "bbc.co.uk",
        "reuters.com",
        "nytimes.com",
    ];
    let is_reference = SAFE_REFERENCE_DOMAINS
        .iter()
        .any(|d| host_matches_domain(&host, d));
    !is_reference && is_nsfw_search_query(title)
}

/// Convenience helper for checking stored history URLs (without live DOM meta tag).
pub fn should_skip_history_url(url: &str, cfg: &AppConfig) -> bool {
    should_skip_history(url, "", false, cfg)
}

/// Returns true if a search query contains unambiguous explicit 18+ terms so it isn't saved
/// into `recent_searches` when `filter_nsfw_history` is enabled.
pub fn is_nsfw_search_query(query: &str) -> bool {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();

    // Unambiguous CJK explicit terms
    const CJK_EXPLICIT: &[&str] = &[
        "色情",
        "成人视频",
        "成人影片",
        "成人漫画",
        "成人动漫",
        "成人网站",
        "里番",
        "黃片",
        "黄片",
        "毛片",
        "av女优",
        "av女優",
        "无码",
        "無碼",
        "禁漫",
        "本子漫画",
        "福利姬",
        "约炮",
        "エロ動画",
        "エロ漫画",
        "アダルトビデオ",
    ];
    if CJK_EXPLICIT.iter().any(|kw| lower.contains(kw)) {
        return true;
    }

    // ASCII whole-token check (avoids false positives on substrings like "essex" or "adult education")
    const ASCII_TOKENS: &[&str] = &[
        "porn",
        "pornhub",
        "xvideos",
        "xnxx",
        "xhamster",
        "redtube",
        "youporn",
        "spankbang",
        "hentai",
        "nhentai",
        "exhentai",
        "hanime",
        "rule34",
        "nsfw",
        "r18",
        "18+",
        "onlyfans",
        "fansly",
        "chaturbate",
        "stripchat",
        "missav",
        "javhd",
        "javbus",
        "javdb",
        "jable",
        "91porn",
        "brazzers",
        "milf",
        "bdsm",
        "erotica",
        "xxx",
    ];

    for tok in lower.split(|c: char| !c.is_ascii_alphanumeric() && c != '+') {
        if !tok.is_empty() && ASCII_TOKENS.contains(&tok) {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rta_meta_triggers_filter_on_unknown_domain() {
        let cfg = AppConfig::default();
        assert!(cfg.filter_nsfw_history);
        assert!(should_skip_history(
            "https://obscure-indie-site.example/gallery",
            "Gallery",
            true,
            &cfg
        ));
        assert!(!should_skip_history(
            "https://obscure-indie-site.example/gallery",
            "Gallery",
            false,
            &cfg
        ));
        assert!(should_skip_history(
            "https://unknown-random-domain.example/",
            "MeetSweetMeet: The only porn source you need",
            false,
            &cfg
        ));
        assert!(!should_skip_history(
            "https://en.wikipedia.org/wiki/Pornography",
            "Pornography - Wikipedia",
            false,
            &cfg
        ));
    }

    #[test]
    fn adult_tlds_and_curated_domains_match_subdomains() {
        let cfg = AppConfig::default();
        for u in [
            "https://example.xxx/page",
            "https://portal.adult/",
            "https://sub.site.porn/watch",
            "https://www.pornhub.com/view_video.php?viewkey=1",
            "https://m.xvideos.com/video123",
            "https://nhentai.net/g/12345/",
            "https://chaturbate.com/room/",
            "https://onlyfans.com/creator",
        ] {
            assert!(should_skip_history(u, "", false, &cfg), "expected skip for {u}");
        }
    }

    #[test]
    fn normal_medical_academic_and_geographic_sites_are_never_false_positives() {
        let cfg = AppConfig::default();
        for u in [
            "https://en.wikipedia.org/wiki/Essex",
            "https://www.sussex.ac.uk/study",
            "https://www.mayoclinic.org/diseases-conditions/breast-cancer",
            "https://www.nhs.uk/live-well/sexual-health/",
            "https://github.com/horizoralabs/fynexo",
            "https://www.bbc.com/news/world",
            "https://docs.rs/serde/latest/serde/",
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "fynexo://settings",
            "http://fynexo.localhost/newtab",
        ] {
            assert!(!should_skip_history(u, "Normal", false, &cfg), "false positive on {u}");
        }
    }

    #[test]
    fn custom_private_domains_work_even_when_nsfw_toggle_disabled() {
        let cfg = AppConfig {
            filter_nsfw_history: false,
            private_history_domains: vec![
                "https://www.MyPrivateForum.org/path".to_string(),
                "*.bank.example.com".to_string(),
            ],
            ..Default::default()
        };
        // Automatic 18+ filter is off
        assert!(!should_skip_history("https://www.pornhub.com/", "", true, &cfg));
        // Explicit user private domains are still protected
        assert!(should_skip_history("https://sub.myprivateforum.org/thread/1", "", false, &cfg));
        assert!(should_skip_history("https://login.bank.example.com/", "", false, &cfg));
        assert!(!should_skip_history("https://notbank.example.com/", "", false, &cfg));
    }

    #[test]
    fn nsfw_search_query_avoids_false_positives() {
        assert!(is_nsfw_search_query("pornhub hd"));
        assert!(is_nsfw_search_query("nhentai tag"));
        assert!(is_nsfw_search_query("里番 推荐"));
        assert!(is_nsfw_search_query("18+ anime"));
        assert!(!is_nsfw_search_query("adult education courses"));
        assert!(!is_nsfw_search_query("sex education wikipedia"));
        assert!(!is_nsfw_search_query("essex university"));
        assert!(!is_nsfw_search_query("rust async tokio"));
    }

    #[test]
    fn sanitize_private_domains_cleans_and_deduplicates() {
        let res = sanitize_private_domains(&[
            " https://WWW.Example.com/abc ".to_string(),
            "*.example.com".to_string(),
            "invalid".to_string(),
            "bad domain.com".to_string(),
            "sub.test.org:8443".to_string(),
        ]);
        assert_eq!(res, vec!["example.com".to_string(), "sub.test.org".to_string()]);
    }

    #[test]
    fn content_filter_moderate_allows_verified_and_blocks_gambling_and_unverified_adult() {
        let bl = HashSet::new();
        let mut allow = HashSet::new();
        allow.insert("custom-nsfw.example".to_string());

        // Safe sites (including edge words like alphabet, better, essex, sussex) -> Allow
        for safe_u in [
            "https://github.com/horizoralabs/fynexo",
            "https://alphabet.com/",
            "https://better.com/",
            "https://www.essex.ac.uk/",
            "https://www.sussex.ac.uk/",
            "https://www.mayoclinic.org/",
            "https://www.youtube.com/watch?v=123",
        ] {
            assert_eq!(
                evaluate_site_access(safe_u, false, "moderate", &bl, &allow),
                ContentAccessDecision::Allow,
                "false positive on {safe_u}"
            );
        }

        // Gambling sites -> always blocked in moderate
        for gamb_u in [
            "https://stake.com/casino",
            "https://www.bet365.com/",
            "https://lucky.casino/slots",
            "https://win.bet/sports",
            "https://188bet.example.com/",
            "https://my-supercasino.org/",
        ] {
            assert_eq!(
                evaluate_site_access(gamb_u, false, "moderate", &bl, &allow),
                ContentAccessDecision::BlockGambling,
                "expected gambling block for {gamb_u}"
            );
        }

        // Verified 18+ platforms -> allowed in moderate
        for ver_u in [
            "https://www.pornhub.com/",
            "https://www.dlsite.com/home/",
            "https://nhentai.net/g/1/",
        ] {
            assert_eq!(
                evaluate_site_access(ver_u, false, "moderate", &bl, &allow),
                ContentAccessDecision::Allow,
                "verified 18+ should be allowed in moderate: {ver_u}"
            );
        }

        // Unverified 18+ sites & RTA meta -> blocked in moderate
        for unver_u in [
            "https://sketchy-trap.xxx/watch",
            "https://91porn.com/index.php",
            "https://free-javhd-pop.xyz/",
        ] {
            assert_eq!(
                evaluate_site_access(unver_u, false, "moderate", &bl, &allow),
                ContentAccessDecision::BlockAdultUnverified,
                "unverified 18+ should be blocked in moderate: {unver_u}"
            );
        }
        assert_eq!(
            evaluate_site_access("https://unknown-indie.example/", true, "moderate", &bl, &allow),
            ContentAccessDecision::BlockAdultUnverified
        );
        // User content allowlist permits domain in moderate
        assert_eq!(
            evaluate_site_access("https://custom-nsfw.example/gallery", true, "moderate", &bl, &allow),
            ContentAccessDecision::Allow
        );
    }

    #[test]
    fn content_filter_strict_blocks_all_adult_and_gambling() {
        let bl = HashSet::new();
        let mut allow = HashSet::new();
        allow.insert("pornhub.com".to_string());

        assert_eq!(
            evaluate_site_access("https://www.pornhub.com/", false, "strict", &bl, &allow),
            ContentAccessDecision::BlockAdultStrict
        );
        assert_eq!(
            evaluate_site_access("https://www.dlsite.com/", false, "strict", &bl, &allow),
            ContentAccessDecision::BlockAdultStrict
        );
        assert_eq!(
            evaluate_site_access("https://sketchy.xxx/", false, "strict", &bl, &allow),
            ContentAccessDecision::BlockAdultStrict
        );
        assert_eq!(
            evaluate_site_access("https://unknown-site.example/", true, "strict", &bl, &allow),
            ContentAccessDecision::BlockAdultStrict
        );
        assert_eq!(
            evaluate_site_access("https://bet365.com/", false, "strict", &bl, &allow),
            ContentAccessDecision::BlockGambling
        );
        assert_eq!(
            evaluate_site_access("https://docs.rs/", false, "strict", &bl, &allow),
            ContentAccessDecision::Allow
        );
    }

    #[test]
    fn content_filter_off_and_site_blacklist_precedence() {
        let mut bl = HashSet::new();
        bl.insert("blocked-forever.example".to_string());
        let allow = HashSet::new();

        // Mode off allows adult and gambling
        assert_eq!(
            evaluate_site_access("https://bet365.com/", false, "off", &bl, &allow),
            ContentAccessDecision::Allow
        );
        assert_eq!(
            evaluate_site_access("https://sketchy.xxx/", true, "off", &bl, &allow),
            ContentAccessDecision::Allow
        );
        // Site Blacklist ALWAYS blocks even in "off" mode and matches subdomains
        assert_eq!(
            evaluate_site_access("https://sub.blocked-forever.example/page", false, "off", &bl, &allow),
            ContentAccessDecision::BlockBlacklist
        );
    }

    #[test]
    fn community_gambling_and_adult_lists_integrate_with_moderate_and_strict() {
        let bl = HashSet::new();
        let allow = HashSet::new();
        let mut sub_gambling = HashSet::new();
        sub_gambling.insert("xk928a.top".to_string());
        let mut sub_adult = HashSet::new();
        sub_adult.insert("z8812q.xyz".to_string());
        sub_adult.insert("pornhub.com".to_string()); // overlaps with verified 18+

        // Gibberish community gambling domain blocked in moderate & strict, allowed in off
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://www.xk928a.top/lobby",
                false,
                "moderate",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::BlockGambling
        );
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://www.xk928a.top/lobby",
                false,
                "strict",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::BlockGambling
        );
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://www.xk928a.top/lobby",
                false,
                "off",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::Allow
        );

        // Gibberish community adult domain blocked in moderate & strict
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://z8812q.xyz/video",
                false,
                "moderate",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::BlockAdultUnverified
        );
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://z8812q.xyz/video",
                false,
                "strict",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::BlockAdultStrict
        );

        // Verified 18+ platform remains ALLOWED in moderate even when listed in community NSFW list,
        // and remains BLOCKED in strict
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://www.pornhub.com/",
                false,
                "moderate",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::Allow
        );
        assert_eq!(
            evaluate_site_access_with_lists(
                "https://www.pornhub.com/",
                false,
                "strict",
                &bl,
                &allow,
                &sub_gambling,
                &sub_adult
            ),
            ContentAccessDecision::BlockAdultStrict
        );
    }
}
