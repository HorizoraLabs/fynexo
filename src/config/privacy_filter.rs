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

const ADULT_TLDS: &[&str] = &["xxx", "adult", "porn", "sex", "sexy"];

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

/// Extract lowercase host from an `http://` or `https://` URL.
pub fn extract_host(url: &str) -> Option<String> {
    let trimmed = url.trim();
    let lower = trimmed.to_ascii_lowercase();
    let rest = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))?;
    let authority = rest.split(['/', '?', '#']).next()?;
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
        Some(clean.to_string())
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
pub fn should_skip_history(url: &str, _title: &str, nsfw_meta: bool, cfg: &AppConfig) -> bool {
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
    host_is_builtin_adult(&host)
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
        let mut cfg = AppConfig::default();
        cfg.filter_nsfw_history = false;
        cfg.private_history_domains = vec![
            "https://www.MyPrivateForum.org/path".to_string(),
            "*.bank.example.com".to_string(),
        ];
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
}
