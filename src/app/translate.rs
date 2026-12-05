//! CORS-free in-place page translation backend.
//!
//! Accepts batches of short text segments from the active webpage, translates them
//! asynchronously on a background thread via Google Translate's lightweight JSON endpoint
//! (with in-memory caching & safe chunking), and returns the translated strings to the page
//! for bilingual or in-place replacement without ever leaving or reloading the page.

use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use tao::event_loop::EventLoopProxy;

use super::events::UserEvent;
#[cfg(target_os = "windows")]
use super::suggest::percent_encode_query;

const MAX_CACHE_ENTRIES: usize = 1024;
const MAX_BATCH_ITEMS: usize = 36;
const MAX_SEGMENT_CHARS: usize = 600;
#[cfg(target_os = "windows")]
const MAX_TRANSLATE_BODY_BYTES: usize = 256 * 1024;
const MAX_ENCODED_QUERY_BYTES: usize = 1550;

fn encoded_query_len(text: &str) -> usize {
    let mut n = 0usize;
    for &b in text.as_bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            n += 1;
        } else {
            n += 3;
        }
    }
    n
}

#[cfg(target_os = "windows")]
fn split_text_for_query_budget(text: &str, max_encoded: usize) -> Vec<String> {
    if encoded_query_len(text) <= max_encoded {
        return vec![text.to_string()];
    }
    let mut parts: Vec<String> = Vec::new();
    let mut cur = String::new();
    let mut cur_enc = 0usize;
    for ch in text.chars() {
        let mut buf = [0u8; 4];
        let s = ch.encode_utf8(&mut buf);
        let ch_enc = encoded_query_len(s);
        if !cur.is_empty() && cur_enc + ch_enc > max_encoded {
            parts.push(std::mem::take(&mut cur));
            cur_enc = 0;
        }
        cur.push(ch);
        cur_enc += ch_enc;
    }
    if !cur.is_empty() {
        parts.push(cur);
    }
    parts
}

static TRANSLATE_CACHE: LazyLock<Mutex<HashMap<(String, String), String>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

/// Normalize user-requested translation target language to an allowlisted ISO code.
pub fn normalize_target_lang(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "zh" | "zh-cn" | "zh-hans" => "zh-CN",
        "zh-tw" | "zh-hant" => "zh-TW",
        "en" | "en-us" | "en-gb" => "en",
        "ja" | "jp" => "ja",
        "ko" | "kr" => "ko",
        "fr" => "fr",
        "de" => "de",
        "es" => "es",
        "ru" => "ru",
        "pt" | "pt-br" => "pt",
        "it" => "it",
        "nl" => "nl",
        "pl" => "pl",
        "vi" => "vi",
        "th" => "th",
        "id" => "id",
        "ar" => "ar",
        "tr" => "tr",
        "uk" => "uk",
        "sv" => "sv",
        "hi" => "hi",
        _ => "zh-CN",
    }
}

/// Parse Youdao translate JSON (`{"translateResult":[[{"tgt":"..."}]]}`).
pub fn parse_youdao_translate_json(bytes: &[u8]) -> Option<String> {
    let val: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    let groups = val.get("translateResult")?.as_array()?;
    let mut lines: Vec<String> = Vec::new();
    for grp in groups {
        let mut line = String::new();
        if let Some(arr) = grp.as_array() {
            for seg in arr {
                if let Some(tgt) = seg.get("tgt").and_then(|v| v.as_str()) {
                    line.push_str(tgt);
                }
            }
        }
        if !line.is_empty() {
            lines.push(line);
        }
    }
    if lines.is_empty() {
        None
    } else {
        Some(lines.join("\n"))
    }
}

/// Parse Bing / Edge Cognitive Translator JSON (`[{"translations":[{"text":"..."}]}]`).
pub fn parse_bing_translate_json(bytes: &[u8]) -> Option<String> {
    let val: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    let text = val.get(0)?.get("translations")?.get(0)?.get("text")?.as_str()?;
    if text.is_empty() {
        None
    } else {
        Some(text.to_string())
    }
}

/// Parse Google Translate `translate_a/single` JSON payload (`[[["translated","orig",...],...],...]`).
pub fn parse_google_translate_json(bytes: &[u8]) -> Option<String> {
    let val: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    let sentences = val.get(0)?.as_array()?;
    let mut out = String::new();
    for item in sentences {
        if let Some(part) = item.get(0).and_then(|v| v.as_str()) {
            out.push_str(part);
        }
    }
    if out.is_empty() {
        None
    } else {
        Some(out)
    }
}

#[cfg(target_os = "windows")]
static BING_AUTH_TOKEN: LazyLock<Mutex<(String, std::time::Instant)>> =
    LazyLock::new(|| Mutex::new((String::new(), std::time::Instant::now())));

#[cfg(target_os = "windows")]
fn wininet_simple_get(url: &str) -> Result<Vec<u8>, String> {
    use std::ffi::c_void;
    use windows::core::HSTRING;
    use windows::Win32::Networking::WinInet::{
        HttpQueryInfoW, InternetCloseHandle, InternetOpenUrlW, InternetReadFile,
        InternetSetOptionW, HTTP_QUERY_FLAG_NUMBER, HTTP_QUERY_STATUS_CODE,
        INTERNET_FLAG_NO_CACHE_WRITE, INTERNET_FLAG_NO_COOKIES, INTERNET_FLAG_RELOAD,
        INTERNET_FLAG_SECURE, INTERNET_OPTION_CONNECT_TIMEOUT, INTERNET_OPTION_RECEIVE_TIMEOUT,
        INTERNET_OPTION_SEND_TIMEOUT,
    };

    unsafe {
        let h_net = super::sync::open_wininet_handle(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
        );
        if h_net.is_null() {
            return Err("WinInet initialization failed".to_string());
        }
        let timeout_ms: u32 = 8000;
        let opt_ptr = (&timeout_ms as *const u32).cast::<c_void>();
        let opt_len = std::mem::size_of::<u32>() as u32;
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_CONNECT_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_RECEIVE_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_SEND_TIMEOUT, Some(opt_ptr), opt_len);

        let url_hs = HSTRING::from(url);
        let h_url = InternetOpenUrlW(
            h_net,
            &url_hs,
            None,
            INTERNET_FLAG_RELOAD
                | INTERNET_FLAG_SECURE
                | INTERNET_FLAG_NO_COOKIES
                | INTERNET_FLAG_NO_CACHE_WRITE,
            None,
        );
        if h_url.is_null() {
            let _ = InternetCloseHandle(h_net);
            return Err("Translation endpoint unreachable".to_string());
        }
        let mut status_code: u32 = 0;
        let mut status_len: u32 = std::mem::size_of::<u32>() as u32;
        let q_ok = HttpQueryInfoW(
            h_url,
            HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
            Some((&mut status_code as *mut u32).cast::<c_void>()),
            &mut status_len,
            None,
        )
        .is_ok();
        if q_ok && status_code != 200 {
            let _ = InternetCloseHandle(h_url);
            let _ = InternetCloseHandle(h_net);
            return Err(format!("HTTP {}", status_code));
        }

        let mut out = Vec::with_capacity(4096);
        let mut buf = [0u8; 4096];
        loop {
            let mut read: u32 = 0;
            if InternetReadFile(h_url, buf.as_mut_ptr().cast::<c_void>(), buf.len() as u32, &mut read).is_err() {
                let _ = InternetCloseHandle(h_url);
                let _ = InternetCloseHandle(h_net);
                return Err("Network read error".to_string());
            }
            if read == 0 {
                break;
            }
            if out.len().saturating_add(read as usize) > MAX_TRANSLATE_BODY_BYTES {
                let _ = InternetCloseHandle(h_url);
                let _ = InternetCloseHandle(h_net);
                return Err("Response too large".to_string());
            }
            out.extend_from_slice(&buf[..read as usize]);
        }
        let _ = InternetCloseHandle(h_url);
        let _ = InternetCloseHandle(h_net);
        Ok(out)
    }
}

#[cfg(target_os = "windows")]
fn wininet_bing_translate(target_lang: &str, text: &str) -> Result<String, String> {
    use std::ffi::c_void;
    use windows::core::HSTRING;
    use windows::Win32::Networking::WinInet::{
        HttpOpenRequestW, HttpQueryInfoW, HttpSendRequestW, InternetCloseHandle, InternetConnectW,
        InternetReadFile, InternetSetOptionW, HTTP_QUERY_FLAG_NUMBER, HTTP_QUERY_STATUS_CODE,
        INTERNET_FLAG_NO_CACHE_WRITE, INTERNET_FLAG_NO_COOKIES, INTERNET_FLAG_RELOAD,
        INTERNET_FLAG_SECURE, INTERNET_OPTION_CONNECT_TIMEOUT, INTERNET_OPTION_RECEIVE_TIMEOUT,
        INTERNET_OPTION_SEND_TIMEOUT, INTERNET_SERVICE_HTTP,
    };

    let token = {
        let guard = BING_AUTH_TOKEN.lock().map_err(|_| "lock".to_string())?;
        if !guard.0.is_empty() && guard.1.elapsed() < std::time::Duration::from_secs(420) {
            guard.0.clone()
        } else {
            drop(guard);
            let raw = wininet_simple_get("https://edge.microsoft.com/translate/auth")?;
            let tok = String::from_utf8(raw)
                .map_err(|_| "Invalid auth token".to_string())?
                .trim()
                .to_string();
            if tok.is_empty() {
                return Err("Empty Bing auth token".to_string());
            }
            if let Ok(mut g) = BING_AUTH_TOKEN.lock() {
                *g = (tok.clone(), std::time::Instant::now());
            }
            tok
        }
    };

    let bing_lang = match target_lang {
        "zh-CN" => "zh-Hans",
        "zh-TW" => "zh-Hant",
        other => other,
    };
    let path = format!("/translate?from=&to={}&api-version=3.0", bing_lang);
    let body_bytes = serde_json::to_vec(&serde_json::json!([{ "Text": text }]))
        .map_err(|e| e.to_string())?;
    let hdrs = format!(
        "Authorization: Bearer {}\r\nContent-Type: application/json; charset=utf-8\r\n",
        token
    );
    let hdr_u16: Vec<u16> = hdrs.encode_utf16().collect();

    unsafe {
        let h_net = super::sync::open_wininet_handle("FynexoTranslate/1.0");
        if h_net.is_null() {
            return Err("WinInet init failed".to_string());
        }
        let timeout_ms: u32 = 8000;
        let opt_ptr = (&timeout_ms as *const u32).cast::<c_void>();
        let opt_len = std::mem::size_of::<u32>() as u32;
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_CONNECT_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_RECEIVE_TIMEOUT, Some(opt_ptr), opt_len);
        let _ = InternetSetOptionW(Some(h_net), INTERNET_OPTION_SEND_TIMEOUT, Some(opt_ptr), opt_len);

        let host_hs = HSTRING::from("api-edge.cognitive.microsofttranslator.com");
        let h_conn = InternetConnectW(h_net, &host_hs, 443, None, None, INTERNET_SERVICE_HTTP, 0, Some(0));
        if h_conn.is_null() {
            let _ = InternetCloseHandle(h_net);
            return Err("Bing translate unreachable".to_string());
        }
        let verb_hs = HSTRING::from("POST");
        let path_hs = HSTRING::from(path.as_str());
        let h_req = HttpOpenRequestW(
            h_conn,
            &verb_hs,
            &path_hs,
            None,
            None,
            None,
            INTERNET_FLAG_SECURE | INTERNET_FLAG_RELOAD | INTERNET_FLAG_NO_CACHE_WRITE | INTERNET_FLAG_NO_COOKIES,
            Some(0),
        );
        if h_req.is_null() {
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
            return Err("Bing request failed".to_string());
        }
        let sent = HttpSendRequestW(
            h_req,
            Some(hdr_u16.as_slice()),
            Some(body_bytes.as_ptr().cast::<c_void>()),
            body_bytes.len() as u32,
        );
        if sent.is_err() {
            let _ = InternetCloseHandle(h_req);
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
            return Err("Bing send failed".to_string());
        }
        let mut status: u32 = 0;
        let mut st_len = std::mem::size_of::<u32>() as u32;
        let _ = HttpQueryInfoW(
            h_req,
            HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
            Some((&mut status as *mut u32).cast::<c_void>()),
            &mut st_len,
            None,
        );
        if status != 200 {
            if status == 401 {
                if let Ok(mut g) = BING_AUTH_TOKEN.lock() {
                    g.0.clear();
                }
            }
            let _ = InternetCloseHandle(h_req);
            let _ = InternetCloseHandle(h_conn);
            let _ = InternetCloseHandle(h_net);
            return Err(format!("Bing HTTP {}", status));
        }
        let mut out = Vec::with_capacity(4096);
        let mut buf = [0u8; 4096];
        loop {
            let mut read: u32 = 0;
            if InternetReadFile(h_req, buf.as_mut_ptr().cast::<c_void>(), buf.len() as u32, &mut read).is_err() || read == 0 {
                break;
            }
            if out.len().saturating_add(read as usize) > MAX_TRANSLATE_BODY_BYTES {
                break;
            }
            out.extend_from_slice(&buf[..read as usize]);
        }
        let _ = InternetCloseHandle(h_req);
        let _ = InternetCloseHandle(h_conn);
        let _ = InternetCloseHandle(h_net);
        parse_bing_translate_json(&out).ok_or_else(|| "Invalid Bing translation response".to_string())
    }
}

#[cfg(target_os = "windows")]
fn wininet_youdao_translate(target_lang: &str, text: &str) -> Result<String, String> {
    // Youdao free endpoint reliably handles AUTO -> zh-CN / en; fall back to Google for other targets
    if !matches!(target_lang, "zh-CN" | "en") {
        return Err("Youdao fallback".to_string());
    }
    let yd_type = if target_lang == "en" { "ZH_CN2EN" } else { "AUTO" };
    let url = format!(
        "https://fanyi.youdao.com/translate?&doctype=json&type={}&i={}",
        yd_type,
        percent_encode_query(text)
    );
    let out = wininet_simple_get(&url)?;
    parse_youdao_translate_json(&out).ok_or_else(|| "Invalid Youdao response".to_string())
}

#[cfg(target_os = "windows")]
fn wininet_translate_text(provider: &str, target_lang: &str, text: &str) -> Result<String, String> {
    let pieces = split_text_for_query_budget(text, MAX_ENCODED_QUERY_BYTES);
    if pieces.len() > 1 {
        let mut combined = String::new();
        for piece in pieces {
            let tr = wininet_translate_single_request(provider, target_lang, &piece)?;
            combined.push_str(&tr);
        }
        return Ok(combined);
    }
    wininet_translate_single_request(provider, target_lang, text)
}

#[cfg(target_os = "windows")]
fn wininet_translate_single_request(provider: &str, target_lang: &str, text: &str) -> Result<String, String> {
    match provider {
        "bing" => {
            if let Ok(tr) = wininet_bing_translate(target_lang, text) {
                return Ok(tr);
            }
        }
        "youdao" => {
            if let Ok(tr) = wininet_youdao_translate(target_lang, text) {
                return Ok(tr);
            }
        }
        _ => {}
    }
    let url = format!(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={}&dt=t&q={}",
        target_lang,
        percent_encode_query(text)
    );
    let out = wininet_simple_get(&url)?;
    parse_google_translate_json(&out).ok_or_else(|| "Invalid translation response".to_string())
}

#[cfg(not(target_os = "windows"))]
fn wininet_translate_text(_provider: &str, _target_lang: &str, _text: &str) -> Result<String, String> {
    Err("Native in-place translation is currently available on Windows desktop".to_string())
}

fn cache_get(cache_key: &str, text: &str) -> Option<String> {
    TRANSLATE_CACHE
        .lock()
        .ok()
        .and_then(|g| g.get(&(cache_key.to_string(), text.to_string())).cloned())
}

fn cache_put(cache_key: &str, orig: &str, translated: &str) {
    if let Ok(mut g) = TRANSLATE_CACHE.lock() {
        if g.len() >= MAX_CACHE_ENTRIES {
            // Evict ~25% of entries instead of wiping the entire warm cache at once.
            let drop_keys: Vec<(String, String)> = g.keys().take(MAX_CACHE_ENTRIES / 4).cloned().collect();
            for k in drop_keys {
                g.remove(&k);
            }
        }
        g.insert((cache_key.to_string(), orig.to_string()), translated.to_string());
    }
}

/// Spawn a background worker to translate a batch of `(id, text)` segments and emit
/// `UserEvent::TranslateResult` back to the requesting tab.
pub fn spawn_translate_batch(
    win_id: usize,
    tab_id: usize,
    req_id: u64,
    raw_provider: &str,
    raw_target_lang: &str,
    raw_items: Vec<(u32, String)>,
    proxy: EventLoopProxy<UserEvent>,
) {
    let provider = crate::config::AppConfig::normalize_translate_provider(raw_provider).to_string();
    let target_lang = normalize_target_lang(raw_target_lang).to_string();
    let cache_ns = format!("{}:{}", provider, target_lang);
    let cleaned: Vec<(u32, String)> = raw_items
        .into_iter()
        .take(MAX_BATCH_ITEMS)
        .filter_map(|(id, text)| {
            let trimmed: String = text
                .replace(['\r', '\n'], " ")
                .trim()
                .chars()
                .take(MAX_SEGMENT_CHARS)
                .collect();
            if trimmed.is_empty() {
                None
            } else {
                Some((id, trimmed))
            }
        })
        .collect();

    if cleaned.is_empty() {
        return;
    }

    std::thread::spawn(move || {
        let mut results: Vec<(u32, String)> = Vec::with_capacity(cleaned.len());
        let mut uncached: Vec<(u32, String)> = Vec::new();

        for (id, txt) in cleaned {
            if let Some(hit) = cache_get(&cache_ns, &txt) {
                results.push((id, hit));
            } else {
                uncached.push((id, txt));
            }
        }

        let mut last_err: Option<String> = None;

        // Pack uncached segments by actual percent-encoded URL budget (<= MAX_ENCODED_QUERY_BYTES)
        // so CJK batches never exceed WinInet's 2083-char URL limit while minimizing round-trips.
        let mut idx = 0usize;
        while idx < uncached.len() {
            let mut chunk: Vec<(u32, String)> = Vec::new();
            let mut est_enc_len = 0usize;
            while idx < uncached.len() {
                let seg_enc_len = encoded_query_len(&uncached[idx].1) + 3;
                if !chunk.is_empty()
                    && (est_enc_len + seg_enc_len > MAX_ENCODED_QUERY_BYTES || chunk.len() >= 10)
                {
                    break;
                }
                est_enc_len += seg_enc_len;
                chunk.push(uncached[idx].clone());
                idx += 1;
            }

            let joined = chunk
                .iter()
                .map(|(_, s)| s.as_str())
                .collect::<Vec<_>>()
                .join("\n");

            match wininet_translate_text(&provider, &target_lang, &joined) {
                Ok(tr_all) => {
                    let lines: Vec<&str> = tr_all.lines().collect();
                    if lines.len() == chunk.len() {
                        for ((id, orig), tr_line) in chunk.iter().zip(lines) {
                            let clean = tr_line.trim().to_string();
                            if !clean.is_empty() {
                                cache_put(&cache_ns, orig, &clean);
                                results.push((*id, clean));
                            }
                        }
                    } else {
                        for (id, orig) in chunk {
                            match wininet_translate_text(&provider, &target_lang, &orig) {
                                Ok(single) => {
                                    let clean = single.trim().to_string();
                                    if !clean.is_empty() {
                                        cache_put(&cache_ns, &orig, &clean);
                                        results.push((id, clean));
                                    }
                                }
                                Err(e) => {
                                    last_err = Some(e);
                                }
                            }
                        }
                    }
                }
                Err(e) => {
                    last_err = Some(e);
                    break;
                }
            }
        }

        let _ = proxy.send_event(UserEvent::TranslateResult {
            win_id,
            tab_id,
            req_id,
            target_lang,
            items: results,
            error: last_err,
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_target_lang_handles_aliases() {
        assert_eq!(normalize_target_lang("zh"), "zh-CN");
        assert_eq!(normalize_target_lang("zh-TW"), "zh-TW");
        assert_eq!(normalize_target_lang("EN"), "en");
        assert_eq!(normalize_target_lang("jp"), "ja");
        assert_eq!(normalize_target_lang("unknown"), "zh-CN");
    }

    #[test]
    fn parse_google_translate_json_joins_segments() {
        let sample = r#"[[["你好，","Hello, ",null,null,10],["世界","world",null,null,10]],null,"en"]"#.as_bytes();
        assert_eq!(
            parse_google_translate_json(sample),
            Some("你好，世界".to_string())
        );
    }

    #[test]
    fn parse_bing_and_youdao_translate_json_work() {
        let bing_sample = r#"[{"translations":[{"text":"你好世界","to":"zh-Hans"}]}]"#.as_bytes();
        assert_eq!(
            parse_bing_translate_json(bing_sample),
            Some("你好世界".to_string())
        );
        let youdao_sample = r#"{"type":"EN2ZH_CN","errorCode":0,"translateResult":[[{"src":"Hello","tgt":"你好"},{"src":" world","tgt":"世界"}]]}"#.as_bytes();
        assert_eq!(
            parse_youdao_translate_json(youdao_sample),
            Some("你好世界".to_string())
        );
        assert_eq!(normalize_target_lang("uk"), "uk");
        assert_eq!(normalize_target_lang("tr"), "tr");
        assert_eq!(normalize_target_lang("nl"), "nl");
    }
}
