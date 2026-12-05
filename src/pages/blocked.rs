use crate::config::ThemeColors;

fn escape_html(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

fn percent_encode(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len() + 16);
    for b in raw.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

fn percent_decode(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let h1 = (bytes[i + 1] as char).to_digit(16);
            let h2 = (bytes[i + 2] as char).to_digit(16);
            if let (Some(a), Some(b)) = (h1, h2) {
                out.push(((a << 4) | b) as u8);
                i += 3;
                continue;
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn build_blocked_url(reason: &str, host: &str, target_url: &str) -> String {
    let safe_reason = match reason {
        "blacklist" | "gambling" | "adult_unverified" | "adult_strict" => reason,
        _ => "blacklist",
    };
    let clean_host = host.trim().chars().take(253).collect::<String>();
    let clean_target = target_url.trim().chars().take(1024).collect::<String>();
    format!(
        "fynexo://blocked?reason={}&host={}&target={}",
        safe_reason,
        percent_encode(&clean_host),
        percent_encode(&clean_target)
    )
}

pub fn parse_blocked_query(query: &str) -> (String, String, String) {
    let mut reason = "blacklist".to_string();
    let mut host = String::new();
    let mut target = String::new();
    for pair in query.trim_start_matches('?').split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            match k {
                "reason" => reason = percent_decode(v),
                "host" => host = percent_decode(v),
                "target" => target = percent_decode(v),
                _ => {}
            }
        }
    }
    let clean_reason = match reason.as_str() {
        "blacklist" | "gambling" | "adult_unverified" | "adult_strict" => reason,
        _ => "blacklist".to_string(),
    };
    (clean_reason, host, target)
}

pub fn blocked_html(
    reason: &str,
    host: &str,
    target_url: &str,
    theme: &ThemeColors,
    zh: bool,
    pin_locked: bool,
) -> String {
    let safe_host = if host.trim().is_empty() {
        if zh { "未知域名" } else { "Unknown host" }
    } else {
        host.trim()
    };
    let esc_host = escape_html(safe_host);

    let (badge, title, desc, accent_color, allow_action) = match reason {
        "gambling" => (
            if zh { "内容过滤 · 赌博与高风险站点" } else { "Content Filter · Gambling Blocked" },
            if zh { "已拦截赌博或高风险网站" } else { "Gambling & high-risk site blocked" },
            if zh {
                "Fynexo 内容安全过滤器已阻止访问此赌博/博彩类站点。如需调整策略，可在设置中更改内容过滤等级。"
            } else {
                "Fynexo Content Safety Filter blocked access to this gambling/betting website. You can adjust filter rules in Settings."
            },
            "#ef4444",
            "",
        ),
        "adult_unverified" => (
            if zh { "内容过滤 · 默认模式（仅已验证 18+）" } else { "Content Filter · Moderate (Verified Only)" },
            if zh { "已拦截未验证的 18+ 网站" } else { "Unverified 18+ site blocked" },
            if zh {
                "当前内容过滤为「显示少数（默认）」模式，仅放行安全网站、已验证的主流 18+ 平台以及你的过滤白名单。如果确认此站点安全，可将其加入过滤白名单。"
            } else {
                "Content Filter is set to Moderate (default), allowing safe sites, verified mainstream 18+ platforms, and your allowlist. If you trust this site, you can add it to your allowlist."
            },
            "#f59e0b",
            "allow_content",
        ),
        "adult_strict" => (
            if zh { "内容过滤 · 完全禁用 18+" } else { "Content Filter · Strict (Safe Only)" },
            if zh { "严格模式已拦截此 18+ 网站" } else { "18+ site blocked by Strict Filter" },
            if zh {
                "当前内容过滤为「完全禁用（仅限安全网站）」模式，所有 18+ 及赌博网站均不可访问。如需修改，请前往设置。"
            } else {
                "Content Filter is set to Strict (Safe Sites Only). All 18+ and gambling websites are blocked. Change this mode in Settings if needed."
            },
            "#ef4444",
            "",
        ),
        _ => (
            if zh { "站点黑名单 · 完全禁止访问" } else { "Site Blacklist · Access Denied" },
            if zh { "此网站已被加入黑名单" } else { "This website is on your Blacklist" },
            if zh {
                "该域名位于你的 Fynexo 站点黑名单中，已彻底阻断页面加载与子资源请求。"
            } else {
                "This domain is on your Fynexo Site Blacklist. Both page navigation and background requests are completely blocked."
            },
            "#ef4444",
            "remove_blacklist",
        ),
    };

    let page_title = if zh {
        format!("已拦截访问 · {} · Fynexo", esc_host)
    } else {
        format!("Blocked · {} · Fynexo", esc_host)
    };
    let btn_home = if zh { "返回起始页" } else { "Back to Start Page" };
    let btn_back = if zh { "返回上一页" } else { "Go Back" };
    let btn_settings = if zh { "管理过滤与黑名单" } else { "Manage Shield & Filter" };
    let btn_allow_content = if zh {
        "加入过滤白名单并继续访问"
    } else {
        "Add to Allowlist & Continue"
    };
    let btn_remove_bl = if zh {
        "从黑名单移除并访问"
    } else {
        "Remove from Blacklist"
    };

    let safe_target_json = if crate::app::security::is_safe_external_http_url(target_url) {
        crate::util::json_for_html_script(&target_url)
    } else {
        "\"\"".to_string()
    };
    let safe_host_json = crate::util::json_for_html_script(&safe_host);

    let extra_btn_html = if pin_locked {
        format!(
            r#"<div class="pin-note">{}</div>"#,
            if zh {
                "已启用安全过滤 PIN 锁：如需修改白名单或解除黑名单，请前往设置验证 PIN 后操作。"
            } else {
                "Shield PIN lock is active. Verify your PIN in Settings to modify filters or blacklist."
            }
        )
    } else {
        match allow_action {
            "allow_content" => format!(
                r#"<button type="button" class="btn warn" id="btnBypass">{}</button>"#,
                btn_allow_content
            ),
            "remove_blacklist" => format!(
                r#"<button type="button" class="btn ghost" id="btnRemoveBl">{}</button>"#,
                btn_remove_bl
            ),
            _ => String::new(),
        }
    };

    format!(
        r##"<!DOCTYPE html>
<html lang="{lang}" data-fynexo-internal="blocked">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{page_title}</title>
<style>
  *,*::before,*::after{{box-sizing:border-box}}
  body{{
    margin:0;min-height:100vh;
    background:{bg};color:{fg};
    font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI","Segoe UI",Roboto,sans-serif;
    display:flex;align-items:center;justify-content:center;padding:28px;
  }}
  .card{{
    width:100%;max-width:480px;
    background:{surface};
    border:1px solid {border};
    border-top:2px solid {accent_color};
    border-radius:14px;
    padding:26px 28px;
    box-shadow:0 18px 48px rgba(0,0,0,0.32);
    display:flex;flex-direction:column;gap:14px;
  }}
  .top-row{{display:flex;align-items:center;gap:12px}}
  .icon-box{{
    width:40px;height:40px;border-radius:10px;flex-shrink:0;
    display:flex;align-items:center;justify-content:center;
    background:color-mix(in srgb, {accent_color} 15%, transparent);
    border:1px solid color-mix(in srgb, {accent_color} 35%, transparent);
    color:{accent_color};
  }}
  .badge{{
    display:inline-flex;align-items:center;
    font-size:11.5px;font-weight:600;
    color:{accent_color};
    background:color-mix(in srgb, {accent_color} 13%, transparent);
    border:1px solid color-mix(in srgb, {accent_color} 28%, transparent);
    border-radius:6px;padding:3px 9px;letter-spacing:.01em;
  }}
  h1{{margin:2px 0 0;font-size:19px;font-weight:650;letter-spacing:-.015em;color:{fg};line-height:1.35}}
  .host-pill{{
    font-family:"JetBrains Mono",ui-monospace,Consolas,monospace;
    font-size:12.5px;color:{fg};
    background:{panel};border:1px solid {border};
    border-radius:8px;padding:8px 12px;
    word-break:break-all;
  }}
  p{{margin:0;font-size:13.5px;line-height:1.6;color:{muted}}}
  .actions{{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}}
  .btn{{
    height:34px;padding:0 14px;border-radius:8px;
    border:1px solid {border};background:{panel};color:{fg};
    font-size:13px;font-weight:500;text-decoration:none;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;gap:6px;
    transition:background 120ms ease,border-color 120ms ease,opacity 120ms ease;
  }}
  .btn:hover{{border-color:{accent};background:color-mix(in srgb, {accent} 12%, {panel})}}
  .btn.primary{{background:{accent};border-color:{accent};color:#fff}}
  .btn.primary:hover{{opacity:.92;background:{accent}}}
  .btn.warn{{
    border-color:color-mix(in srgb, #f59e0b 45%, {border});
    color:#f59e0b;
    background:color-mix(in srgb, #f59e0b 10%, transparent);
  }}
  .btn.warn:hover{{background:color-mix(in srgb, #f59e0b 18%, transparent)}}
  .btn.ghost{{opacity:.85}}
  .btn.ghost:hover{{opacity:1}}
  .pin-note{{
    width:100%;margin-top:4px;font-size:12px;line-height:1.5;
    color:{muted};background:{panel};border:1px solid {border};
    border-radius:8px;padding:8px 11px;
  }}
</style>
</head>
<body>
  <main class="card">
    <div class="top-row">
      <div class="icon-box" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <line x1="9" y1="9" x2="15" y2="15"/>
          <line x1="15" y1="9" x2="9" y2="15"/>
        </svg>
      </div>
      <span class="badge">{badge}</span>
    </div>
    <h1>{title}</h1>
    <div class="host-pill">{esc_host}</div>
    <p>{desc}</p>
    <div class="actions">
      <button type="button" class="btn primary" id="btnGoBack">{btn_back}</button>
      <a class="btn" href="fynexo://newtab">{btn_home}</a>
      <a class="btn" href="fynexo://settings#sec-rules">{btn_settings}</a>
      {extra_btn_html}
    </div>
  </main>
  <script>
  (function () {{
    const host = {safe_host_json};
    const targetUrl = {safe_target_json};
    const post = (msg) => {{
      try {{
        if (window.ipc && typeof window.ipc.postMessage === 'function') {{
          window.ipc.postMessage(JSON.stringify(msg));
        }}
      }} catch (_) {{}}
    }};
    const btnGoBack = document.getElementById('btnGoBack');
    if (btnGoBack) {{
      btnGoBack.addEventListener('click', () => {{
        if (window.history.length > 1) {{
          window.history.back();
        }} else {{
          post({{ type: 'NAVIGATE', url: 'fynexo://newtab' }});
        }}
      }});
    }}
    const btnBypass = document.getElementById('btnBypass');
    if (btnBypass) {{
      btnBypass.addEventListener('click', () => {{
        btnBypass.disabled = true;
        btnBypass.style.opacity = '0.55';
        post({{ type: 'SHIELD_ADD_CONTENT_ALLOW', host: host, url: targetUrl }});
      }});
    }}
    const btnRemoveBl = document.getElementById('btnRemoveBl');
    if (btnRemoveBl) {{
      btnRemoveBl.addEventListener('click', () => {{
        btnRemoveBl.disabled = true;
        btnRemoveBl.style.opacity = '0.55';
        post({{ type: 'SHIELD_REMOVE_BLACKLIST', host: host, url: targetUrl }});
      }});
    }}
  }})();
  </script>
</body>
</html>"##,
        lang = if zh { "zh-CN" } else { "en" },
        page_title = page_title,
        bg = theme.bg,
        fg = theme.fg,
        surface = theme.surface,
        panel = theme.panel,
        border = theme.border,
        muted = theme.muted,
        accent = theme.accent,
        accent_color = accent_color,
        badge = badge,
        title = title,
        esc_host = esc_host,
        desc = desc,
        btn_back = btn_back,
        btn_home = btn_home,
        btn_settings = btn_settings,
        extra_btn_html = extra_btn_html,
        safe_host_json = safe_host_json,
        safe_target_json = safe_target_json,
    )
}
