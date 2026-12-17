import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

export const DEV_BUILTIN_THEMES = [
  {
    id: 'dark',
    name: 'Obsidian',
    author: 'Fynexo',
    description: 'Graphite studio deck & luminous iris',
    builtin: true,
    colors: {
      bg: '#111318',
      panel: '#1f232d',
      surface: '#181b22',
      elevated: '#292e3b',
      border: '#2e3444',
      border_hover: '#434b61',
      fg: '#dfe3ec',
      secondary: '#b4bccb',
      muted: '#8d96ab',
      accent: '#818cf8',
      accent_bg: '#22274a',
      hover: '#252a36',
      tab_active: '#1f232d',
      tab_inactive: 'transparent',
    },
  },
  {
    id: 'oled',
    name: 'Carbon',
    author: 'Fynexo',
    description: 'Deep pitch tray & matte carbon deck',
    builtin: true,
    colors: {
      bg: '#09090b',
      panel: '#1c1c20',
      surface: '#141417',
      elevated: '#28282e',
      border: '#2e2e36',
      border_hover: '#42424d',
      fg: '#ededf0',
      secondary: '#b8b8c2',
      muted: '#898996',
      accent: '#38bdf8',
      accent_bg: '#142a38',
      hover: '#25252b',
      tab_active: '#1c1c20',
      tab_inactive: 'transparent',
    },
  },
  {
    id: 'nord',
    name: 'Fjord',
    author: 'Fynexo',
    description: 'Arctic slate tray & soft nordic deck',
    builtin: true,
    colors: {
      bg: '#1b1f27',
      panel: '#2b303c',
      surface: '#232832',
      elevated: '#373e4d',
      border: '#3b4252',
      border_hover: '#4c566a',
      fg: '#eceff4',
      secondary: '#c8d0e0',
      muted: '#96a0b4',
      accent: '#88c0d0',
      accent_bg: '#263642',
      hover: '#343b49',
      tab_active: '#2b303c',
      tab_inactive: 'transparent',
    },
  },
  {
    id: 'light',
    name: 'Alabaster',
    author: 'Fynexo',
    description: 'Crisp cool stone tray & daylight paper',
    builtin: true,
    colors: {
      bg: '#e4e6eb',
      panel: '#f7f8fa',
      surface: '#eef0f4',
      elevated: '#ffffff',
      border: '#d4d7df',
      border_hover: '#b7bcc8',
      fg: '#18181b',
      secondary: '#444652',
      muted: '#595c69',
      accent: '#4f46e5',
      accent_bg: '#e6e8ff',
      hover: '#e9ebf0',
      tab_active: '#f7f8fa',
      tab_inactive: 'transparent',
    },
  },
  {
    id: 'sand',
    name: 'Sand',
    author: 'Fynexo',
    description: 'Warm parchment tray & low-glare cream deck',
    builtin: true,
    colors: {
      bg: '#e4dfd5',
      panel: '#f9f6f0',
      surface: '#efeae1',
      elevated: '#ffffff',
      border: '#d5cec1',
      border_hover: '#bdb4a3',
      fg: '#1f1b16',
      secondary: '#4b4338',
      muted: '#5f5649',
      accent: '#b45309',
      accent_bg: '#f5e6d3',
      hover: '#ece6db',
      tab_active: '#f9f6f0',
      tab_inactive: 'transparent',
    },
  },
];

const NOW_SEC = Math.floor(Date.now() / 1000);

export const DEV_MOCK_BOOT = {
  app_version: '0.1.0',
  themes_dir: 'C:\\Users\\Demo\\AppData\\Roaming\\Fynexo\\themes',
  config: {
    theme: 'dark',
    theme_schedule_mode: 'system',
    day_theme: 'light',
    night_theme: 'dark',
    language: 'en',
    search_engine: 'google',
    homepage: 'fynexo://newtab',
    default_zoom: 1.0,
    confirm_window_close: true,
    onboarding_completed: true,
    adblock: true,
    https_first: true,
    force_dark: false,
    incognito: false,
    restore_session: true,
    user_agent_mode: 'default',
    window_mode: 'multi',
    perf_preset: 'balanced',
    efficiency_mode: true,
    auto_trim_ram: true,
    tab_sleep_minutes: 15,
    hw_accel: true,
    parallel_downloads: true,
    download_threads: 8,
    active_mode: 'auto',
    mode_profiles: [
      { id: 'dev', name: 'Developer', icon: 'code', auto_domains: ['github.com', 'localhost'] },
      { id: 'media', name: 'Media & Cinema', icon: 'film', auto_domains: ['youtube.com', 'bilibili.com'] },
    ],
    search_engines: [
      { id: 'google', name: 'Google', url: 'https://www.google.com/search?q={query}' },
      { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q={query}' },
      { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={query}' },
      { id: 'baidu', name: 'Baidu', url: 'https://www.baidu.com/s?wd={query}' },
    ],
    bangs: [
      { trigger: '!gh', name: 'GitHub', url: 'https://github.com/search?q={query}' },
      { trigger: '!yt', name: 'YouTube', url: 'https://www.youtube.com/results?search_query={query}' },
      { trigger: '!b', name: 'Bilibili', url: 'https://search.bilibili.com/all?keyword={query}' },
      { trigger: '!w', name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search={query}' },
    ],
  },
  styles: {
    colors: { use_custom_colors: false },
    topbar: {
      visible_on_desktop: true,
      layout: 'deck',
      titlebar_height: '40px',
      height: '38px',
      bookmarks_bar: 'newtab',
      vertical_width: '216px',
      vertical_side: 'left',
      vertical_auto_expand: false,
      auto_hide: false,
      dock_position: 'top',
      show_copy_btn: false,
      show_star_btn: true,
      show_shield_btn: true,
      show_downloads_btn: true,
      toolbar_items: ['shield', 'downloads', 'sidepanel'],
    },
    tabs: {
      height: '32px',
      width: '204px',
      min_width: '88px',
      close_on_hover_only: true,
    },
    address_bar: {
      mode: 'inline',
      position: 'center',
      height: '29px',
      border_radius: '8px',
      font_size: '12.5px',
    },
    newtab: {
      show_clock: true,
      use_24h_clock: true,
      show_greeting: true,
      show_shortcuts: true,
      show_history: true,
      content_align: 'center',
      shortcut_icon_style: 'favicon',
    },
    settings_page: { full_width: true },
    tokens: {
      font_size_scale: 1.0,
      radius_scale: 1.0,
      window_controls_style: 'windows',
      window_controls_position: 'right',
    },
  },
  active_theme: DEV_BUILTIN_THEMES[0].colors,
  themes: DEV_BUILTIN_THEMES,
  tabs: {
    active_id: 3,
    closed_count: 1,
    groups: [
      { id: 'grp-dev', title: 'Workspace', color: 'blue', collapsed: false },
    ],
    tabs: [
      { id: 1, title: 'GitHub', url: 'https://github.com/horizoralabs/fynexo', is_active: false, pinned: true },
      { id: 2, title: 'YouTube', url: 'https://www.youtube.com', is_active: false, pinned: true },
      { id: 3, title: 'Start page', url: 'fynexo://newtab', is_active: true },
      { id: 4, title: 'Lo-Fi Radio — YouTube', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', is_active: false, playing_audio: true },
      { id: 5, title: 'Tailwind CSS v4 Docs', url: 'https://tailwindcss.com/docs', is_active: false, group_id: 'grp-dev' },
      { id: 6, title: 'Rust Standard Library', url: 'https://doc.rust-lang.org/std/', is_active: false, group_id: 'grp-dev', suspended: true },
    ],
  },
  bookmarks: [
    { title: 'Google', url: 'https://www.google.com' },
    { title: 'GitHub', url: 'https://github.com' },
    { title: 'YouTube', url: 'https://www.youtube.com' },
    { title: 'Bilibili', url: 'https://www.bilibili.com' },
    { title: 'Tailwind CSS', url: 'https://tailwindcss.com', folder: 'Dev' },
    { title: 'MDN Web Docs', url: 'https://developer.mozilla.org', folder: 'Dev' },
  ],
  history: [
    { title: 'Fynexo Repository — GitHub', url: 'https://github.com/horizoralabs/fynexo', visited_at: NOW_SEC - 120 },
    { title: 'Tailwind CSS v4 Documentation', url: 'https://tailwindcss.com/docs', visited_at: NOW_SEC - 900 },
    { title: 'YouTube', url: 'https://www.youtube.com', visited_at: NOW_SEC - 3600 },
  ],
  recent_searches: ['rust webview2', 'tailwindcss v4', 'fynexo browser'],
  reading_list: [
    { title: 'Modern Minimalist Browser Chrome Notes', url: 'https://example.com/design-notes', added_at: NOW_SEC - 1800 },
  ],
  downloads: [
    {
      id: 1,
      name: 'fynexo-v0.1.0-setup.exe',
      status: 'completed',
      bytes_received: 18432000,
      total_bytes: 18432000,
      speed_bps: 0,
      saved_path: 'C:\\Users\\Demo\\Downloads\\fynexo-v0.1.0-setup.exe',
      url: 'https://example.com/setup.exe',
      updated_at: NOW_SEC - 60,
    },
  ],
  profiles: [
    { id: 'default', name: 'Personal', avatar_color: '#818cf8' },
    { id: 'work', name: 'Work', avatar_color: '#34d399' },
  ],
  active_profile_id: 'default',
  adblock_config: {
    enabled: true,
    cosmetic_filtering: true,
    block_popups: true,
    subscriptions: [
      { id: 'peter-lowe', name: "Peter Lowe's Ad & Tracking List", url: 'https://pgl.yoyo.org/adservers/serverlist.php', enabled: true, rule_count: 3580, last_updated: NOW_SEC - 3000 },
      { id: 'easylist', name: 'EasyList (General Ads)', url: 'https://easylist.to/easylist/easylist.txt', enabled: true, rule_count: 42100, last_updated: NOW_SEC - 3000 },
    ],
  },
  blocked_ads: 128,
};

const PREVIEW_PAGES = [
  { id: 'hud', title: 'Desktop HUD', subtitle: 'Topbar, Vertical Sidebar, Omnibox, Popovers & Side Panel', path: '/entries/hud.html' },
  { id: 'newtab', title: 'Start Page', subtitle: 'Clock, Search, Shortcuts & Recent Activity', path: '/entries/newtab.html' },
  { id: 'settings', title: 'Preferences', subtitle: 'Appearance, Layout & Style Studio, Browsing, Shield', path: '/entries/settings.html' },
  { id: 'bookmarks', title: 'Bookmarks', subtitle: 'Bookmark Library & Folder Manager', path: '/entries/bookmarks.html' },
  { id: 'history', title: 'History', subtitle: 'Grouped Browsing History & Search', path: '/entries/history.html' },
  { id: 'downloads', title: 'Downloads', subtitle: 'Download Queue & File History', path: '/entries/downloads.html' },
  { id: 'blocked', title: 'Blocked Page', subtitle: 'Safety & Adblock Interstitial Page', path: '/entries/blocked.html' },
];

function renderLauncherHtml(highlightedPage: string): string {
  const cards = PREVIEW_PAGES.map((p) => {
    const active = p.id === highlightedPage;
    return `<a class="card${active ? ' active' : ''}" href="${p.path}">
      <div class="row">
        <span class="title">${p.title}</span>
        <span class="badge">${p.id}</span>
      </div>
      <div class="sub">${p.subtitle}</div>
    </a>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Fynexo UI Live Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: "Inter Variable", system-ui, -apple-system, sans-serif;
      background: #111318;
      color: #dfe3ec;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 20px;
    }
    .wrap { width: 100%; max-width: 780px; }
    h1 { margin: 0 0 6px; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
    .lead { margin: 0 0 24px; color: #8d96ab; font-size: 13.5px; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
    .card {
      display: flex; flex-direction: column; gap: 6px;
      padding: 16px; border-radius: 10px;
      background: #181b22; border: 1px solid rgba(223,227,236,0.08);
      text-decoration: none; color: inherit;
      transition: border-color .15s, background .15s, transform .15s;
    }
    .card:hover { background: #1f232d; border-color: rgba(129,140,248,0.45); transform: translateY(-1px); }
    .card.active { border-color: #818cf8; background: #1c2030; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .title { font-size: 14px; font-weight: 600; }
    .badge {
      font-family: "JetBrains Mono", monospace; font-size: 11px;
      color: #818cf8; background: rgba(129,140,248,0.14);
      padding: 2px 7px; border-radius: 999px;
    }
    .sub { font-size: 12px; color: #8d96ab; line-height: 1.45; }
    .tip {
      margin-top: 20px; font-size: 12px; color: #8d96ab;
      padding: 10px 14px; border-radius: 8px;
      background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
    }
    code { font-family: "JetBrains Mono", monospace; color: #c7d2fe; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Fynexo UI Live Preview</h1>
    <p class="lead">Pick any surface below to preview with Vite HMR. Edits to <code>ui/src/**</code> update instantly without rebuilding Rust.</p>
    <div class="grid">${cards}</div>
    <div class="tip">Tip: On the HUD page, use the floating <strong>Dev Preview</strong> bar at the bottom-right to switch Deck / Vertical / Compact layout, themes, language, and bookmarks bar live.</div>
  </div>
</body>
</html>`;
}

function buildDevMockBridgeScript(): string {
  return `(function () {
  if (window.__FNX_DEV_BRIDGE_READY__) return;
  window.__FNX_DEV_BRIDGE_READY__ = true;

  var bridgeTok = window.__FNX_BRIDGE_TOKEN__ || 'dev-bridge-token';
  var boot = window.__FNX_BOOT__ || {};
  if (!boot.config) boot.config = {};
  if (!boot.styles) boot.styles = {};
  if (!boot.styles.topbar) boot.styles.topbar = { layout: 'deck', bookmarks_bar: 'always' };
  if (!boot.tabs) boot.tabs = { active_id: 1, closed_count: 0, groups: [], tabs: [] };
  if (!Array.isArray(boot.bookmarks)) boot.bookmarks = [];
  if (!Array.isArray(boot.themes)) boot.themes = [];

  var isHud = document.documentElement.getAttribute('data-fynexo-hud-shell') === '1';
  var nextTabId = 100;
  var DEV_PREF_KEY = '__fnx_dev_preview_prefs__';

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function findTheme(id) {
    for (var i = 0; i < boot.themes.length; i++) {
      if (boot.themes[i].id === id) return boot.themes[i];
    }
    return boot.themes[0] || null;
  }

  function saveDevPrefs() {
    try {
      sessionStorage.setItem(DEV_PREF_KEY, JSON.stringify({
        theme: boot.config.theme,
        language: boot.config.language,
        layout: boot.styles.topbar && boot.styles.topbar.layout,
        bookmarks_bar: boot.styles.topbar && boot.styles.topbar.bookmarks_bar,
      }));
    } catch (_) {}
  }

  // Restore saved dev preview prefs before React mounts so theme/lang persist across HMR reloads & page switches
  try {
    var savedRaw = sessionStorage.getItem(DEV_PREF_KEY);
    if (savedRaw) {
      var saved = JSON.parse(savedRaw);
      if (saved && saved.theme) {
        var restoredTheme = findTheme(saved.theme);
        if (restoredTheme) {
          boot.config.theme = restoredTheme.id;
          boot.active_theme = clone(restoredTheme.colors);
        }
      }
      if (saved && saved.language) boot.config.language = saved.language;
      if (saved && saved.layout) boot.styles.topbar.layout = saved.layout;
      if (saved && saved.bookmarks_bar) boot.styles.topbar.bookmarks_bar = saved.bookmarks_bar;
      window.__FNX_BOOT__ = boot;
    }
  } catch (_) {}

  function pushRuntime(toastMsg, needsReloadOnStatic) {
    saveDevPrefs();
    window.__FNX_BOOT__ = boot;
    var pushed = false;
    if (typeof window.__fynexo_set_runtime__ === 'function') {
      window.__fynexo_set_runtime__(clone(boot), bridgeTok);
      pushed = true;
    }
    if (typeof window.__fynexo_on_settings_runtime__ === 'function') {
      window.__fynexo_on_settings_runtime__(clone(boot));
      pushed = true;
    }
    if (toastMsg && typeof window.__fynexo_toast__ === 'function') {
      window.__fynexo_toast__(toastMsg, bridgeTok);
    }
    syncDevChrome();
    if (!pushed && needsReloadOnStatic) {
      window.location.reload();
    }
  }

  function pushTabs() {
    window.__FNX_BOOT__ = boot;
    if (typeof window.__fynexo_set_tabs__ === 'function') {
      window.__fynexo_set_tabs__(clone(boot.tabs), bridgeTok);
    }
    syncDevChrome();
  }

  function setActiveTab(id) {
    var list = boot.tabs.tabs || [];
    var found = false;
    for (var i = 0; i < list.length; i++) {
      list[i].is_active = list[i].id === id;
      if (list[i].is_active) found = true;
    }
    if (!found && list.length > 0) {
      list[0].is_active = true;
      id = list[0].id;
    }
    boot.tabs.active_id = id;
    pushTabs();
  }

  function titleFromUrl(url) {
    if (!url || url === 'fynexo://newtab') return 'Start page';
    if (url === 'fynexo://settings') return 'Preferences';
    if (url === 'fynexo://bookmarks') return 'Bookmarks';
    if (url === 'fynexo://history') return 'History';
    if (url === 'fynexo://downloads') return 'Downloads';
    try {
      return new URL(url).hostname.replace(/^www\\./, '') || url;
    } catch (_) {
      return url;
    }
  }

  window.ipc = {
    postMessage: function (raw) {
      var msg;
      try { msg = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return; }
      if (!msg || !msg.type) return;
      var t = String(msg.type);

      if (t === 'SYNC_HUD_LAYOUT') return;

      if (t === 'SWITCH_TAB') {
        setActiveTab(Number(msg.id));
        return;
      }
      if (t === 'NEW_TAB') {
        var url = msg.url ? String(msg.url) : 'fynexo://newtab';
        var tab = { id: ++nextTabId, title: titleFromUrl(url), url: url, is_active: true };
        boot.tabs.tabs.push(tab);
        setActiveTab(tab.id);
        return;
      }
      if (t === 'CLOSE_TAB') {
        var cid = Number(msg.id);
        var idx = boot.tabs.tabs.findIndex(function (x) { return x.id === cid; });
        if (idx >= 0) {
          boot.tabs.tabs.splice(idx, 1);
          boot.tabs.closed_count = (boot.tabs.closed_count || 0) + 1;
        }
        if (boot.tabs.tabs.length === 0) {
          boot.tabs.tabs.push({ id: ++nextTabId, title: 'Start page', url: 'fynexo://newtab', is_active: true });
        }
        var next = boot.tabs.tabs[Math.min(idx, boot.tabs.tabs.length - 1)] || boot.tabs.tabs[0];
        setActiveTab(next.id);
        return;
      }
      if (t === 'PIN_TAB') {
        var pTab = boot.tabs.tabs.find(function (x) { return x.id === Number(msg.id); });
        if (pTab) { pTab.pinned = !pTab.pinned; pushTabs(); }
        return;
      }
      if (t === 'MUTE_TAB') {
        var mTab = boot.tabs.tabs.find(function (x) { return x.id === Number(msg.id); });
        if (mTab) { mTab.muted = !mTab.muted; pushTabs(); }
        return;
      }
      if (t === 'DUPLICATE_TAB') {
        var dTab = boot.tabs.tabs.find(function (x) { return x.id === Number(msg.id); });
        if (dTab) {
          var copy = clone(dTab);
          copy.id = ++nextTabId;
          copy.pinned = false;
          boot.tabs.tabs.push(copy);
          setActiveTab(copy.id);
        }
        return;
      }
      if (t === 'NAVIGATE' && msg.url) {
        var active = boot.tabs.tabs.find(function (x) { return x.id === boot.tabs.active_id; });
        if (active) {
          active.url = String(msg.url);
          active.title = titleFromUrl(active.url);
          pushTabs();
        }
        return;
      }
      if (t === 'PATCH_HUD_PREFS') {
        if (!boot.styles.topbar) boot.styles.topbar = {};
        if (msg.topbar_layout !== undefined) boot.styles.topbar.layout = msg.topbar_layout;
        ['layout', 'bookmarks_bar', 'dock_position', 'vertical_side', 'vertical_auto_expand', 'auto_hide'].forEach(function (k) {
          if (msg[k] !== undefined) boot.styles.topbar[k] = msg[k];
        });
        if (msg.side_panel_side !== undefined) boot.config.side_panel_side = msg.side_panel_side;
        pushRuntime();
        return;
      }
      if (t === 'SET_THEME' || t === 'APPLY_THEME') {
        var tid = String(msg.theme || msg.id || 'dark');
        var found = findTheme(tid);
        if (found) {
          boot.config.theme = found.id;
          boot.active_theme = clone(found.colors);
          if (boot.styles.colors) boot.styles.colors.use_custom_colors = false;
          pushRuntime('Theme: ' + found.name);
        }
        return;
      }
      if (t === 'IMPORT_THEME_JSON' && msg.json) {
        try {
          var parsedTheme = JSON.parse(String(msg.json));
          if (parsedTheme && parsedTheme.id && parsedTheme.colors) {
            parsedTheme.builtin = false;
            var existingIdx = boot.themes.findIndex(function (x) { return x.id === parsedTheme.id; });
            if (existingIdx >= 0) boot.themes[existingIdx] = parsedTheme;
            else boot.themes.push(parsedTheme);
            boot.config.theme = parsedTheme.id;
            boot.config.theme_schedule_mode = 'manual';
            boot.active_theme = clone(parsedTheme.colors);
            if (boot.styles.colors) boot.styles.colors.use_custom_colors = false;
            pushRuntime('Saved theme: ' + (parsedTheme.name || parsedTheme.id));
          }
        } catch (_) {}
        return;
      }
      if (t === 'DELETE_THEME' && msg.id) {
        boot.themes = boot.themes.filter(function (x) { return x.id !== msg.id || x.builtin; });
        if (boot.config.theme === msg.id) {
          var fallback = boot.themes[0];
          if (fallback) {
            boot.config.theme = fallback.id;
            boot.active_theme = clone(fallback.colors);
          }
        }
        pushRuntime();
        return;
      }
      if (t === 'SAVE_CONFIG' || t === 'UPDATE_CONFIG') {
        var patch = msg.config && typeof msg.config === 'object' ? msg.config : msg;
        Object.keys(patch).forEach(function (k) {
          if (k === 'type' || k === '__t') return;
          boot.config[k] = patch[k];
        });
        if (patch.theme) {
          var th = findTheme(String(patch.theme));
          if (th) boot.active_theme = clone(th.colors);
        }
        pushRuntime();
        return;
      }
      if (t === 'SAVE_STYLES' || t === 'UPDATE_STYLES') {
        var sp = msg.styles && typeof msg.styles === 'object' ? msg.styles : null;
        if (sp) {
          boot.styles = Object.assign({}, boot.styles, sp);
          pushRuntime();
        }
        return;
      }
      if (t === 'ADD_BOOKMARK' && msg.url) {
        boot.bookmarks.push({ title: String(msg.title || titleFromUrl(String(msg.url))), url: String(msg.url), folder: msg.folder || undefined });
        pushRuntime('Bookmarked (dev preview)');
        return;
      }
      if (t === 'REMOVE_BOOKMARK' && msg.url) {
        boot.bookmarks = boot.bookmarks.filter(function (b) { return b.url !== msg.url; });
        pushRuntime('Removed bookmark (dev preview)');
        return;
      }
      if (t === 'TOGGLE_ADBLOCK') {
        boot.config.adblock = !boot.config.adblock;
        pushRuntime(boot.config.adblock ? 'Shield enabled' : 'Shield paused');
        return;
      }
      if (t === 'TOGGLE_FORCE_DARK') {
        boot.config.force_dark = !boot.config.force_dark;
        pushRuntime(boot.config.force_dark ? 'Force Dark on' : 'Force Dark off');
        return;
      }
      if (t === 'GET_RESOURCE_USAGE') {
        var perf = { ram_mb: 142, process_count: 4, tab_count: boot.tabs.tabs.length, sleeping_tabs: 1, active_tabs: Math.max(1, boot.tabs.tabs.length - 1) };
        if (typeof window.__fynexo_on_settings_perf__ === 'function') window.__fynexo_on_settings_perf__(perf);
        if (typeof window.__fynexo_on_resource_stats__ === 'function') window.__fynexo_on_resource_stats__(perf, bridgeTok);
        return;
      }
      if (t === 'GET_TAB_PREVIEW') {
        var tid = Number(msg.id) || 0;
        var found = (boot.tabs && boot.tabs.tabs || []).find(function (x) { return x.id === tid; });
        var isSleep = Boolean(found && found.suspended);
        var tier = isSleep ? 'sleeping' : (found && found.is_active ? 'active' : 'low');
        if (typeof window.__fynexo_on_tab_preview__ === 'function') {
          window.__fynexo_on_tab_preview__({
            tab_id: tid,
            image_data_url: null,
            ram_mb: isSleep ? 0 : (tier === 'active' ? 68.4 : 29.2),
            total_ram_mb: 142,
            live_tabs: 2,
            tier: tier,
            suspended: isSleep,
          }, bridgeTok);
        }
        return;
      }
      if (t === 'VAULT_LIST') {
        if (typeof window.__fynexo_on_vault_list__ === 'function') {
          window.__fynexo_on_vault_list__([
            { id: 'v1', origin: 'https://github.com', host: 'github.com', username: 'dev@fynexo.app', title: 'GitHub' },
          ], []);
        }
        return;
      }
      console.info('[fynexo dev preview ipc]', msg);
    }
  };

  var backdropUrlEl = null;
  var layoutBtns = {};
  var themeSelectEl = null;
  var langBtnEl = null;
  var bmBtnEl = null;

  function syncDevChrome() {
    if (backdropUrlEl) {
      var act = (boot.tabs.tabs || []).find(function (x) { return x.id === boot.tabs.active_id; });
      backdropUrlEl.textContent = act ? (act.title + '  ·  ' + act.url) : 'Start page  ·  fynexo://newtab';
    }
    var curLayout = String((boot.styles.topbar && boot.styles.topbar.layout) || 'deck');
    Object.keys(layoutBtns).forEach(function (k) {
      var b = layoutBtns[k];
      if (!b) return;
      b.style.background = k === curLayout ? 'var(--fnx-accent, #818cf8)' : 'transparent';
      b.style.color = k === curLayout ? 'var(--fnx-on-accent, #ffffff)' : 'var(--fnx-secondary, #b4bccb)';
    });
    if (themeSelectEl && boot.config.theme) {
      themeSelectEl.value = boot.config.theme;
    }
    if (langBtnEl) {
      var zh = String(boot.config.language || 'en').toLowerCase().indexOf('zh') === 0;
      langBtnEl.textContent = zh ? '中文' : 'EN';
    }
    if (bmBtnEl) {
      var bmMode = String((boot.styles.topbar && boot.styles.topbar.bookmarks_bar) || 'newtab');
      bmBtnEl.textContent = bmMode === 'always' ? 'Bar: Always' : bmMode === 'newtab' ? 'Bar: NewTab' : 'Bar: Off';
    }
  }

  function mountDevOverlay() {
    if (isHud) {
      var bg = document.createElement('div');
      bg.id = '__fnx_dev_backdrop__';
      bg.style.cssText = 'position:fixed;inset:0;z-index:-1;background:var(--fnx-bg,#111318);display:flex;align-items:center;justify-content:center;pointer-events:none;';
      var card = document.createElement('div');
      card.style.cssText = 'padding:18px 24px;border-radius:12px;border:1px dashed var(--fnx-border,#2e3444);background:var(--fnx-surface,#181b22);text-align:center;max-width:460px;opacity:.75;';
      var heading = document.createElement('div');
      heading.textContent = 'Simulated WebView Viewport';
      heading.style.cssText = 'font-size:13px;font-weight:600;color:var(--fnx-fg,#dfe3ec);margin-bottom:4px;font-family:Inter Variable,system-ui,sans-serif;';
      backdropUrlEl = document.createElement('div');
      backdropUrlEl.style.cssText = 'font-size:11.5px;color:var(--fnx-muted,#8d96ab);font-family:JetBrains Mono,monospace;word-break:break-all;';
      card.appendChild(heading);
      card.appendChild(backdropUrlEl);
      bg.appendChild(card);
      document.body.appendChild(bg);
    }

    var bar = document.createElement('div');
    bar.id = '__fnx_dev_toolbar__';
    bar.setAttribute('data-hud-region', 'passive');
    bar.style.cssText = [
      'position:fixed',
      'right:14px',
      'bottom:14px',
      'z-index:2147483000',
      'display:flex',
      'align-items:center',
      'gap:6px',
      'padding:5px 8px',
      'border-radius:10px',
      'background:color-mix(in srgb, var(--fnx-panel, #1f232d) 92%, transparent)',
      'border:1px solid var(--fnx-border, #2e3444)',
      'box-shadow:0 8px 24px rgba(0,0,0,0.32)',
      'backdrop-filter:blur(10px)',
      'font-family:"Inter Variable",system-ui,sans-serif',
      'font-size:11.5px',
      'color:var(--fnx-fg, #dfe3ec)',
    ].join(';');

    function mkBtn(label, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'border:none;background:transparent;color:var(--fnx-secondary,#b4bccb);padding:3px 7px;border-radius:6px;cursor:pointer;font-size:11.5px;font-family:inherit;line-height:1.3;';
      b.addEventListener('click', onClick);
      return b;
    }

    var homeLink = document.createElement('a');
    homeLink.href = '/';
    homeLink.textContent = 'Pages';
    homeLink.style.cssText = 'text-decoration:none;color:var(--fnx-accent,#818cf8);font-weight:600;padding:3px 6px;border-radius:6px;';
    bar.appendChild(homeLink);

    if (isHud) {
      var sep1 = document.createElement('span');
      sep1.style.cssText = 'width:1px;height:14px;background:var(--fnx-border,#2e3444);';
      bar.appendChild(sep1);

      ['deck', 'vertical', 'compact'].forEach(function (mode) {
        var label = mode === 'deck' ? 'Deck' : mode === 'vertical' ? 'Vertical' : 'Compact';
        var btn = mkBtn(label, function () {
          boot.styles.topbar.layout = mode;
          pushRuntime();
        });
        layoutBtns[mode] = btn;
        bar.appendChild(btn);
      });

      bmBtnEl = mkBtn('Bar: NewTab', function () {
        var cur = String(boot.styles.topbar.bookmarks_bar || 'newtab');
        boot.styles.topbar.bookmarks_bar = cur === 'newtab' ? 'always' : cur === 'always' ? 'hidden' : 'newtab';
        pushRuntime();
      });
      bar.appendChild(bmBtnEl);
    }

    var sep2 = document.createElement('span');
    sep2.style.cssText = 'width:1px;height:14px;background:var(--fnx-border,#2e3444);';
    bar.appendChild(sep2);

    themeSelectEl = document.createElement('select');
    themeSelectEl.style.cssText = 'background:var(--fnx-surface,#181b22);color:var(--fnx-fg,#dfe3ec);border:1px solid var(--fnx-border,#2e3444);border-radius:6px;padding:2px 6px;font-size:11.5px;font-family:inherit;cursor:pointer;';
    boot.themes.forEach(function (th) {
      var opt = document.createElement('option');
      opt.value = th.id;
      opt.textContent = th.name;
      themeSelectEl.appendChild(opt);
    });
    themeSelectEl.addEventListener('change', function () {
      var th = findTheme(themeSelectEl.value);
      if (th) {
        boot.config.theme = th.id;
        boot.active_theme = clone(th.colors);
        if (boot.styles.colors) boot.styles.colors.use_custom_colors = false;
        pushRuntime(undefined, true);
      }
    });
    bar.appendChild(themeSelectEl);

    langBtnEl = mkBtn('EN', function () {
      var isZh = String(boot.config.language || 'en').toLowerCase().indexOf('zh') === 0;
      boot.config.language = isZh ? 'en' : 'zh-CN';
      pushRuntime(undefined, true);
    });
    bar.appendChild(langBtnEl);

    var hideBtn = mkBtn('×', function () {
      bar.style.display = 'none';
    });
    hideBtn.title = 'Hide dev bar until reload';
    bar.appendChild(hideBtn);

    document.body.appendChild(bar);
    syncDevChrome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDevOverlay);
  } else {
    mountDevOverlay();
  }
})();
`;
}

function loadSharedUiDefaults(repoRoot: string): {
  topbar: Record<string, unknown>;
  tabs: Record<string, unknown>;
  address_bar: Record<string, unknown>;
  tokens: Record<string, unknown>;
} {
  const defaultsPath = path.resolve(repoRoot, 'ui', 'src', 'lib', 'defaults.json');
  return JSON.parse(fs.readFileSync(defaultsPath, 'utf8'));
}

function buildDevMockBoot(repoRoot: string) {
  const d = loadSharedUiDefaults(repoRoot);
  return {
    ...DEV_MOCK_BOOT,
    styles: {
      ...DEV_MOCK_BOOT.styles,
      topbar: {
        visible_on_desktop: true,
        ...d.topbar,
        // Leave dimensions empty just like Rust ComponentStyles::default() so editing defaults.json hot-reloads via HMR!
        height: '',
        titlebar_height: '',
        vertical_width: '',
        vertical_auto_expand: false,
        auto_hide: false,
      },
      tabs: {
        ...d.tabs,
        height: '',
        width: '',
        min_width: '',
      },
      address_bar: {
        ...d.address_bar,
        height: '',
      },
      tokens: {
        ...d.tokens,
      },
    },
  };
}

export function createFynexoDevPreviewPlugin(page: string, repoRoot: string): Plugin {
  const fontsDir = path.resolve(repoRoot, 'assets', 'fonts');

  return {
    name: 'fynexo-html-placeholders',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '/').split('?')[0];

        if (urlPath === '/' || urlPath === '/index.html') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(renderLauncherHtml(page));
          return;
        }

        if (urlPath === '/dev-mock-bridge.js') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.end(buildDevMockBridgeScript());
          return;
        }

        if (urlPath === '/dev-fonts.css') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/css; charset=utf-8');
          res.end([
            '@font-face{font-family:"Inter Variable";src:url("/fonts/inter-latin.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap;}',
            '@font-face{font-family:"JetBrains Mono";src:url("/fonts/jetbrains-mono-latin.woff2") format("woff2");font-weight:100 800;font-style:normal;font-display:swap;}',
          ].join('\n'));
          return;
        }

        if (urlPath === '/user-fonts.css') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/css; charset=utf-8');
          res.end('/* dev preview placeholder */');
          return;
        }

        if (urlPath.startsWith('/fonts/')) {
          const filename = path.basename(urlPath);
          const fontFile = path.join(fontsDir, filename);
          if (fs.existsSync(fontFile)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', filename.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream');
            fs.createReadStream(fontFile).pipe(res);
            return;
          }
        }

        next();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server) {
          return html
            .replace('</head>', `  <link rel="stylesheet" href="/dev-fonts.css" />\n  <script src="/dev-mock-bridge.js"></script>\n</head>`)
            .replace(/__FNX_PLATFORM__/g, 'desktop')
            .replace(/__FNX_IPC_TOKEN_JSON__/g, '"dev-ipc-token"')
            .replace(/__FNX_BRIDGE_TOKEN_JSON__/g, '"dev-bridge-token"')
            .replace(/__FNX_SUPABASE_JSON__/g, '{}')
            .replace(/__FNX_BOOT_JSON__/g, JSON.stringify(buildDevMockBoot(repoRoot)));
        }
        return html;
      },
    },
  };
}
