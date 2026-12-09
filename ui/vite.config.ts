import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const PAGE = (process.env.VITE_PAGE || 'newtab').trim();

const DEV_MOCK_BOOT = {
  config: {
    theme: 'dark',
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
    topbar: { layout: 'deck', bookmarks_bar: 'always' },
    tabs: {},
    address_bar: {},
    newtab: { show_clock: true, use_24h_clock: true, show_greeting: true, show_shortcuts: true, show_history: true, content_align: 'center', shortcut_icon_style: 'favicon' },
    settings_page: { full_width: true },
    tokens: {},
  },
  active_theme: {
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
    tab_active: '#272c39',
    tab_inactive: 'transparent',
  },
  themes: [],
  bookmarks: [
    { title: 'Google', url: 'https://www.google.com' },
    { title: 'GitHub', url: 'https://github.com' },
    { title: 'YouTube', url: 'https://www.youtube.com' },
    { title: 'Bilibili', url: 'https://www.bilibili.com' },
  ],
  history: [
    { title: 'GitHub', url: 'https://github.com', visited_at: Math.floor(Date.now() / 1000) - 120 },
  ],
  recent_searches: ['rust webview2', 'tailwindcss v4'],
  downloads: [
    { id: 1, name: 'fynexo-v0.1.0-setup.exe', status: 'completed', bytes_received: 18432000, total_bytes: 18432000, speed_bps: 0, saved_path: 'C:\\Users\\Demo\\Downloads\\fynexo-v0.1.0-setup.exe', url: 'https://example.com/setup.exe', updated_at: Math.floor(Date.now() / 1000) - 60 },
  ],
  blocked_ads: 128,
};

const RUNTIME_FONTS_STYLE = `<style>
@import url("/user-fonts.css");
@font-face{font-family:"Inter Variable";src:url("/fonts/inter-latin.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap;}
@font-face{font-family:"JetBrains Mono";src:url("/fonts/jetbrains-mono-latin.woff2") format("woff2");font-weight:100 800;font-style:normal;font-display:swap;}
</style>`;

function fynexoHtmlPlaceholdersPlugin(): Plugin {
  return {
    name: 'fynexo-html-placeholders',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server) {
          return html
            .replace('</head>', `${RUNTIME_FONTS_STYLE}\n</head>`)
            .replace(/__FNX_PLATFORM__/g, 'desktop')
            .replace(/__FNX_IPC_TOKEN_JSON__/g, '"dev-ipc-token"')
            .replace(/__FNX_BRIDGE_TOKEN_JSON__/g, '"dev-bridge-token"')
            .replace(/__FNX_SUPABASE_JSON__/g, '{}')
            .replace(/__FNX_BOOT_JSON__/g, JSON.stringify(DEV_MOCK_BOOT));
        }
        return html;
      },
    },
  };
}

function fynexoRuntimeFontsPostPlugin(): Plugin {
  return {
    name: 'fynexo-runtime-fonts-post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.server) return html;
        return html.replace('</head>', `${RUNTIME_FONTS_STYLE}\n</head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), fynexoHtmlPlaceholdersPlugin(), viteSingleFile({ removeViteModuleLoader: true }), fynexoRuntimeFontsPostPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'es2022',
    minify: 'esbuild',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    rollupOptions: {
      input: path.resolve(__dirname, `entries/${PAGE}.html`),
    },
  },
});
